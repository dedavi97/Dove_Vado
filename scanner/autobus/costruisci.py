"""Dagli orari scaricati al contenuto del file degli autobus. Il formato e' quello dei treni."""
import json
import re
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path

from ..area import nell_area
from ..treni import analisi, leggi_gtfs
from ..treni.costruisci import FONTI as FONTI_TRENI
from ..treni.costruisci import descrivi_citta, descrivi_fonti, numera_fonti, riassumi
from ..treni.file_treni import TIPO_AUTOBUS, VERSIONE_FORMATO
from ..treni.luoghi import Luoghi, km

FONTI = Path(__file__).resolve().parent / "fonti.json"
LINEE_NOTE = Path(__file__).resolve().parent / "linee_note.json"
TIPI = {3, 700, 701, 702, 703, *range(200, 210)}  # autobus e pullman
CORSA_MINIMA = 80  # km: gli orari nazionali contengono anche gli autobus di paese
ESTENSIONE_MINIMA = 50  # km: filtro grossolano gia' in lettura, per non tenere in memoria gli autobus di citta'
MASSIMA_VELOCITA = 110  # km/h in linea d'aria: oltre, l'orario nella fonte e' sbagliato
# Qui un autobus internazionale puo' vendere anche tratte interne (regolamento 1073/2009). Altrove no: in Svizzera e' vietato.
TRATTE_INTERNE = set("AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK NO IS LI".split())


GIORNI_CONTROLLO = 180  # dopo quanto una linea scritta a mano va ricontrollata
# La stessa azienda ha nomi diversi da un file all'altro.
NOMI = {"AS Lux Express Estonia": "Lux Express", "Lux Express Latvia SIA": "Lux Express", "FlixBus-eu": "FlixBus",
        "FlixBus-gb": "FlixBus", "FlixBus-tr": "FlixBus"}


def leggi_fonti():
    """Una fonte con "da_treni" usa il file nazionale gia' scaricato per i treni, con la sua licenza."""
    treni = {f["id"]: f for f in json.loads(FONTI_TRENI.read_text(encoding="utf-8"))}
    return [{**treni[f["da_treni"]], **f} if "da_treni" in f else f for f in json.loads(FONTI.read_text(encoding="utf-8"))]


def leggi_linee_note():
    return json.loads(LINEE_NOTE.read_text(encoding="utf-8"))


def aggiungi_linee_note(note, luoghi, mete, aziende, usate, oggi, avvisi):
    """Aziende che non pubblicano gli orari, ma le cui linee sono scritte in una fonte citata: ne' durata ne' giorni."""
    for n in note:
        if (oggi - date.fromisoformat(n["controllata"])).days > GIORNI_CONTROLLO:
            avvisi.append(f"{n['nome']}: linee controllate a mano il {n['controllata']}, da ricontrollare.")
        usate.add(n["id"])
        azienda = aziende.setdefault(n["azienda"], len(aziende))
        for una, altra in n["linee"]:
            for da, a in ((una, altra), (altra, una)):
                riga = next((r for r in mete[da] if r[0] == a), None)
                if riga is None:
                    x, y = luoghi.voci[da], luoghi.voci[a]
                    mete[da].append([a, None, None, round(km(x["lat"], x["lon"], y["lat"], y["lon"])), [azienda], [n["id"]], None])
                    mete[da].sort(key=lambda r: r[0])
                else:
                    riga[4] += [azienda] if azienda not in riga[4] else []
                    riga[5].append(n["id"])


def _orario_corto(estratto):
    """BlaBlaCar pubblica una settimana per volta: si sa che l'autobus c'e', non ogni quanto passa."""
    giorni = (date.fromisoformat(estratto["al"]) - date.fromisoformat(estratto["inizio"])).days + 1
    return giorni < leggi_gtfs.GIORNI


def costruisci(estratti, fonti, geonames, dati_voli, inizio, oggi, scaricato, avvisi, note=()):
    luoghi = Luoghi(geonames, dati_voli)
    paese_fonte = {f["id"]: f["paese"] for f in fonti}
    citta_di, centro_di = {}, {}
    for i, e in estratti.items():
        for s, (nome, lat, lon) in e["stazioni"].items():
            if lat is not None and (lat, lon) != (-1, -1):
                c = citta_di[i, s] = luoghi.di_stazione(nome, lat, lon, paese_fonte[i])
                centro_di[i, s] = km(lat, lon, luoghi.voci[c]["lat"], luoghi.voci[c]["lon"])

    def sulla_mappa(c):
        return luoghi.da_mostrare(c) and (luoghi.voci[c]["paese"] == "MC" or nell_area(luoghi.voci[c]["paese"], luoghi.voci[c]["lon"]))

    corse = []
    # Gli autobus che sostituiscono i treni durante i lavori non sono linee vere.
    fuori = {f["id"]: re.compile(f["escludi"]) for f in fonti if "escludi" in f}
    nome_unico = {f["id"]: f["azienda"] for f in fonti if "azienda" in f}  # dove il file scrive la linea al posto dell'azienda
    for i, e in estratti.items():
        for c in analisi.corse_pronte(e, citta_di, centro_di):
            if c and c["km"] >= CORSA_MINIMA and not (i in fuori and fuori[i].search(c["azienda"])):
                c["azienda"] = nome_unico.get(i) or NOMI.get(c["azienda"], c["azienda"])
                # Una fermata in un paesino non dice il paese in modo sicuro: contano solo le citta' vere.
                c["paesi"] = {luoghi.voci[f[0]]["paese"] for f in c["fermate"] if f[0] and luoghi.da_mostrare(f[0])}
                corse.append(c)

    def vietata(corsa, da, a):
        paese = luoghi.voci[da]["paese"]
        return (not sulla_mappa(da) or not sulla_mappa(a)
                or paese == luoghi.voci[a]["paese"] and paese not in TRATTE_INTERNE and len(corsa["paesi"]) > 1)

    corte = {i for i, e in estratti.items() if e["al"] and _orario_corto(e)}
    aziende, mete, usate = {}, defaultdict(list), set()
    for (da, a), autobus in sorted(analisi.raccogli(corse, vietata=vietata).items()):
        veloce, frequente, lungo, di_chi, da_dove, giorni = riassumi(autobus, aziende, MASSIMA_VELOCITA)
        sicuri = 0
        for corsa in autobus.values():
            if not corsa[3] <= corte:
                sicuri |= corsa[1]
        usate.update(da_dove)
        mete[da].append([a, veloce, frequente, lungo, di_chi, da_dove, sicuri.bit_count() or None])
    aggiungi_linee_note(note, luoghi, mete, aziende, usate, oggi, avvisi)
    estratti = {**estratti, **{n["id"]: {"al": None} for n in note}}
    scaricato = {**scaricato, **{n["id"]: n["controllata"] for n in note}}
    fonti = [*fonti, *({**n, "url": n["pagina"]} for n in note)]
    elenco = numera_fonti(mete, fonti, usate, estratti, oggi, avvisi)
    servite = sorted(set(mete) | {r[0] for righe in mete.values() for r in righe})
    con_autobus = {luoghi.voci[c]["paese"] for c in servite}
    paesi = {a["paese"] for a in dati_voli["aeroporti"].values()} | {c["paese"] for c in dati_voli["citta"].values()}
    return {
        "tipo": TIPO_AUTOBUS, "versione_formato": VERSIONE_FORMATO, "aggiornato": oggi.isoformat(),
        "periodo": {"dal": inizio.isoformat(), "giorni": leggi_gtfs.GIORNI},
        "fonti": descrivi_fonti(elenco, estratti, scaricato), "aziende": list(aziende),
        # Nessuna fonte copre tutti gli autobus di un paese: "buona" sarebbe una promessa.
        "copertura": {p: "parziale" if p in con_autobus else "assente" for p in sorted(paesi)},
        "citta": descrivi_citta(luoghi, servite), "mete": {c: mete[c] for c in sorted(mete)},
    }
