"""Dagli orari scaricati al contenuto del file dei traghetti. Il formato e' quello dei treni, con in piu' le linee solo estive.

Le compagnie che pubblicano gli orari sono poche. Per le altre le linee vengono da OpenStreetMap, controllate a mano
una volta e scritte in linee_note.json: si sa che la linea c'e' e quanto dura, non in quali giorni parte.
"""
import json
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path

from ..area import nell_area
from ..treni import analisi, leggi_gtfs
from ..treni.costruisci import FONTI as FONTI_TRENI
from ..treni.costruisci import descrivi_citta, descrivi_fonti, estrai_tutto, numera_fonti, riassumi
from ..treni.file_treni import TIPO_TRAGHETTI, VERSIONE_FORMATO
from ..treni.frequenza import giorni_coperti, giorni_su_28
from ..treni.luoghi import Luoghi, km
from ..autobus.costruisci import FONTI as FONTI_AUTOBUS

QUI = Path(__file__).resolve().parent
TIPI = {4, 1200, *range(1000, 1022)}  # la Norvegia usa i tipi estesi
TRATTA_MINIMA = 50  # km: fuori i traghetti brevi (Messina, i battelli di citta')
TRATTA_MINIMA_ESTERA = 15  # km: tra due paesi basta poco, altrimenti mancherebbe Dover-Calais
MASSIMA_VELOCITA = 90  # km/h in linea d'aria
RAGGIO_PORTO = 4  # km da un porto dell'elenco scritto a mano
OLTRE_LA_CITTA = 3  # il porto e' spesso appena fuori
RAGGIO_ISOLA = 13  # km: sulle isole piccole l'aeroporto e il porto stanno dalle parti opposte
MESI_ESTIVI = range(6, 10)
GIORNI_CONTROLLO = 365  # le linee dei traghetti cambiano di stagione in stagione

NOMI = {"Tallink Grupp AS": "Tallink Silja", "Caledonian MacBrayne": "CalMac", "Northlink Ferries": "NorthLink Ferries",
        "Reederei Cassen Eils GmbH": "Cassen Eils", "Toremar Toscana Regionale Marittima Spa": "Toremar",
        "Mols-Linien": "Bornholmslinjen", "POLSCA Baltic Ferries": "POLSCA", "Anek Lines": "ANEK Lines"}


def leggi_fonti():
    """Con "da_treni" o "da_autobus" si usa il file nazionale gia' scaricato, con la sua licenza."""
    note = {chiave: {f["id"]: f for f in json.loads(percorso.read_text(encoding="utf-8"))}
            for chiave, percorso in (("da_treni", FONTI_TRENI), ("da_autobus", FONTI_AUTOBUS))}
    fonti = []
    for f in json.loads((QUI / "fonti.json").read_text(encoding="utf-8")):
        madre = next((note[c][f[c]] for c in note if c in f), {})
        fonti.append({**{k: v for k, v in madre.items() if k != "da_treni"}, **f})
    return fonti


def leggi_linee_note():
    return json.loads((QUI / "linee_note.json").read_text(encoding="utf-8"))


def leggi_porti():
    return json.loads((QUI / "porti.json").read_text(encoding="utf-8"))


def primo_lunedi_di_luglio(anno):
    luglio = date(anno, 7, 1)
    return luglio + timedelta(-luglio.weekday() % 7)


def estrai_estate(cartella, fonti, oggi):
    """Gli stessi file letti a luglio: il prossimo, oppure l'ultimo passato per chi non pubblica cosi' avanti.

    Alcune linee esistono solo d'estate. Chi non ha nessuno dei due periodi non dice nulla.
    """
    prossimo = oggi.year + (oggi > primo_lunedi_di_luglio(oggi.year))
    trovati, mancano = {}, fonti
    for anno, dove in ((prossimo, "estate"), (prossimo - 1, "estate_scorsa")):
        for i, e in estrai_tutto(cartella, mancano, primo_lunedi_di_luglio(anno), [], TIPI, None, dove).items():
            if e["corse"] and date.fromisoformat(e["inizio"]).month in MESI_ESTIVI:
                trovati[i] = e
        mancano = [f for f in fonti if f["id"] not in trovati]
    return trovati


class Porti:
    """Dice a quale luogo appartiene un porto: quello scritto a mano, la citta', oppure l'isola con un aeroporto."""

    def __init__(self, luoghi, elenco):
        self.luoghi, self.elenco = luoghi, elenco
        for v in luoghi.voci.values():
            if v["paese"] == "AX":
                v["paese"] = "FI"  # GeoNames da' alle Aland un codice loro, i voli no
        for p in elenco:
            if "id" in p:
                luoghi.voci[p["id"]] = {**{k: p[k] for k in ("id", "nome", "paese", "lat", "lon")}, "abitanti": 0}

    def di(self, lat, lon):
        """Codice del luogo, oppure None se e' un porto che non conosciamo."""
        vicino = min(((km(lat, lon, p["lat"], p["lon"]), n) for n, p in enumerate(self.elenco)), default=(99, 0))
        if vicino[0] <= RAGGIO_PORTO:
            p = self.elenco[vicino[1]]
            return p.get("citta") or p["id"]
        citta = min(((d / (c["raggio"] + OLTRE_LA_CITTA), c["id"]) for d, c in self.luoghi.griglia.vicini(lat, lon, 25)), default=(9, None))
        if citta[0] <= 1:
            return citta[1]
        return min(self.luoghi.centri_piccoli.vicini(lat, lon, RAGGIO_ISOLA), default=(0, None))[1]

    def conta(self, da, a):
        """Vero se la tratta e' abbastanza lunga e sta tutta nell'area."""
        x, y = self.luoghi.voci[da], self.luoghi.voci[a]
        lunga = km(x["lat"], x["lon"], y["lat"], y["lon"])
        return (nell_area(x["paese"], x["lon"]) and nell_area(y["paese"], y["lon"])
                and lunga >= (TRATTA_MINIMA if x["paese"] == y["paese"] else TRATTA_MINIMA_ESTERA))


def _coppie(estratti, porti):
    luogo_di, centro_di = {}, {}
    for i, e in estratti.items():
        for s, (_, lat, lon) in e["stazioni"].items():
            c = porti.di(lat, lon) if lat is not None else None
            if c:
                luogo_di[i, s] = c
                centro_di[i, s] = km(lat, lon, porti.luoghi.voci[c]["lat"], porti.luoghi.voci[c]["lon"])
    corse = [c for e in estratti.values() for c in analisi.corse_pronte(e, luogo_di, centro_di) if c]
    for c in corse:
        c["azienda"] = NOMI.get(c["azienda"], c["azienda"])
    return analisi.raccogli(corse, vietata=lambda _, da, a: not porti.conta(da, a))


def aggiungi_ritorni(solo_andata, mete, aziende):
    """La linea Bergen-Kirkenes-Bergen e' nel file solo verso nord. Il ritorno tocca gli stessi porti: senza durata ne' giorni."""
    di_chi = {aziende[z] for z in solo_andata if z in aziende}
    for da, righe in list(mete.items()):
        for a, _, _, lungo, sue, da_dove, _, estiva in list(righe):
            comuni = [z for z in sue if z in di_chi]
            if comuni and not any(r[0] == da for r in mete[a]):
                mete[a].append([da, None, None, lungo, comuni, list(da_dove), None, estiva])


def aggiungi_linee_note(note, porti, mete, aziende, usate, oggi, avvisi):
    """Linee senza orario. Dove l'orario di un'altra compagnia c'e' gia' vale quello: si aggiungono solo i nomi mancanti."""
    for n in note:
        if (oggi - date.fromisoformat(n["controllata"])).days > GIORNI_CONTROLLO:
            avvisi.append(f"{n['nome']}: linee controllate a mano il {n['controllata']}, da ricontrollare.")
        for linea in n["linee"]:
            una, altra = linea["tra"]
            for da, a in ((una, altra), (altra, una)):
                di_chi = [aziende.setdefault(z, len(aziende)) for z in linea["aziende"]]
                usate.add(n["id"])
                riga = next((r for r in mete[da] if r[0] == a), None)
                if riga:
                    riga[4] += [z for z in di_chi if z not in riga[4]]
                    riga[5].append(n["id"])
                    riga[7] = riga[7] if linea.get("estiva") else 0  # vista solo a luglio, ma c'e' tutto l'anno
                    continue
                x, y = porti.luoghi.voci[da], porti.luoghi.voci[a]
                mete[da].append([a, linea["durata"], linea["durata"], round(km(x["lat"], x["lon"], y["lat"], y["lon"])),
                                 di_chi, [n["id"]], None,
                                 1 if linea.get("estiva") else 0])


def costruisci(estratti, estate, fonti, geonames, dati_voli, inizio, oggi, scaricato, avvisi, note=(), elenco_porti=()):
    luoghi = Luoghi(geonames, dati_voli)
    porti = Porti(luoghi, elenco_porti)
    coperti = {i: giorni_coperti(e) for i, e in estratti.items()}
    aziende, mete, usate = {}, defaultdict(list), set()
    adesso, luglio = _coppie(estratti, porti), _coppie(estate, porti)
    for (da, a), corse in sorted({**luglio, **adesso}.items()):
        estiva = (da, a) not in adesso
        veloce, frequente, lungo, di_chi, da_dove, _ = riassumi(corse, aziende, MASSIMA_VELOCITA)
        giorni = None if estiva else giorni_su_28([(c[1], c[3]) for c in corse.values()], coperti)
        usate.update(da_dove)
        mete[da].append([a, veloce, frequente, lungo, di_chi, da_dove, giorni, int(estiva)])
    aggiungi_ritorni([z for f in fonti for z in f.get("solo_andata", ())], mete, aziende)
    aggiungi_linee_note(note, porti, mete, aziende, usate, oggi, avvisi)
    for righe in mete.values():
        righe.sort(key=lambda r: r[0])
    estratti = {**estate, **estratti, **{n["id"]: {"al": None} for n in note}}
    scaricato = {**scaricato, **{n["id"]: n["controllata"] for n in note}}
    elenco = numera_fonti(mete, [*fonti, *({**n, "url": n["pagina"]} for n in note)], usate, estratti, oggi, avvisi)
    serviti = sorted(set(mete) | {r[0] for righe in mete.values() for r in righe})
    con_traghetti = {luoghi.voci[c]["paese"] for c in serviti}
    paesi = {a["paese"] for a in dati_voli["aeroporti"].values()} | {c["paese"] for c in dati_voli["citta"].values()} | con_traghetti
    return {
        "tipo": TIPO_TRAGHETTI, "versione_formato": VERSIONE_FORMATO, "aggiornato": oggi.isoformat(),
        "periodo": {"dal": inizio.isoformat(), "giorni": leggi_gtfs.GIORNI},
        "fonti": descrivi_fonti(elenco, estratti, scaricato), "aziende": list(aziende),
        "copertura": {p: "parziale" if p in con_traghetti else "assente" for p in sorted(paesi)},
        "citta": descrivi_citta(luoghi, serviti), "mete": {c: mete[c] for c in sorted(mete)},
    }
