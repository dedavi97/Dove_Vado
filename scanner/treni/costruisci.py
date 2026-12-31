"""Dagli orari scaricati al contenuto del file dei treni."""
import json
import statistics
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from datetime import date, timedelta
from pathlib import Path

from ..area import nell_area
from . import analisi, leggi_gtfs
from .file_treni import TIPO, VERSIONE_FORMATO
from .frequenza import giorni_coperti, giorni_su_28
from .luoghi import Luoghi, km

FONTI = Path(__file__).resolve().parent / "fonti.json"
TRANSITOUS = {"nome": "Transitous", "url": "https://transitous.org/sources/"}
SENZA_FERROVIE = ("IS", "CY", "MT", "FO", "GI", "GG", "JE", "SJ")
# Dove il file c'e' ma racconta solo una parte della rete, oppure la rete e' coperta dai vicini. Dal report della Tappa 1.
COPERTURA_A_MANO = {"GR": "parziale", "TR": "parziale", "XK": "parziale", "MD": "parziale",
                    "RS": "assente", "UA": "assente", "BY": "assente", "LI": "buona", "IM": "assente"}
MASSIMA_VELOCITA = 330  # km/h tra due fermate, in linea d'aria: oltre, l'orario nella fonte e' sbagliato
MINIMO_GIORNI = 4  # il treno piu' veloce deve passare almeno una volta a settimana
PASSO_FREQUENTE = 10
MASSIMO_AZIENDE = 3
VICINO_AEROPORTO = 15  # km
GIORNI_PREAVVISO = 21


def leggi_fonti():
    return [f for f in json.loads(FONTI.read_text(encoding="utf-8")) if not f.get("confronto")]


def periodo_di_prova(oggi):
    """Quattro settimane intere da un lunedi' vicino, saltando le feste di Natale."""
    inizio = oggi + timedelta(7 - oggi.weekday())
    fine = inizio + timedelta(27)
    natale = date(fine.year if fine.month < 12 or fine.day < 20 else fine.year + 1, 1, 6)
    if fine >= natale - timedelta(17) and inizio <= natale:
        inizio = natale + timedelta(7 - natale.weekday())
    return inizio


def _archivio(cartella, fonte):
    """Alcuni orari nazionali servono a piu' mezzi: il file resta uno, nella cartella di chi lo scarica."""
    for mezzo in ("treni", "autobus"):
        if f"da_{mezzo}" in fonte:
            return cartella.parent / mezzo / f"{fonte[f'da_{mezzo}']}.zip"
    return cartella / f"{fonte['id']}.zip"


def _estrai(uscita, ident, archivio, inizio, tipi, estensione):
    """Tiene solo i treni (o gli autobus) di un file. Se e' gia' stato fatto per lo stesso file e periodo non rifa' nulla."""
    if uscita.exists() and uscita.stat().st_mtime > archivio.stat().st_mtime:
        with open(uscita, encoding="utf-8") as f:
            testa = f.read(200)
        if f'"versione":{leggi_gtfs.VERSIONE},' in testa and f'"inizio_chiesto":"{inizio}"' in testa and (
                not estensione or f'"estensione":{estensione},' in testa):
            return None
    try:
        leggi_gtfs.leggi(ident, archivio, uscita, inizio, tipi, estensione)
        return None
    except Exception as errore:  # un file rovinato non deve fermare gli altri
        uscita.unlink(missing_ok=True)
        return f"{ident}: orario illeggibile, saltato ({type(errore).__name__}: {errore})"


def estrai_tutto(cartella, fonti, inizio, avvisi, tipi=leggi_gtfs.TRENI, estensione=None, dove="estratti"):
    """{fonte: orario ridotto ai soli tipi di mezzo chiesti}, per le fonti che ci sono."""
    (cartella / dove).mkdir(parents=True, exist_ok=True)
    archivi = {f["id"]: _archivio(cartella, f) for f in fonti}
    presenti = [i for i, a in archivi.items() if a.exists()]
    avvisi += [f"{f['nome']}: nessun file scaricato, i suoi orari mancano." for f in fonti if f["id"] not in presenti]
    presenti.sort(key=lambda i: -archivi[i].stat().st_size)
    with ProcessPoolExecutor(6) as gruppo:
        lavori = [gruppo.submit(_estrai, cartella / dove / f"{i}.json", i, archivi[i], inizio, tipi, estensione) for i in presenti]
        avvisi += filter(None, (x.result() for x in lavori))
    risultato = {}
    for f in fonti:
        percorso = cartella / dove / f"{f['id']}.json"
        if f["id"] in presenti and percorso.exists():
            risultato[f["id"]] = json.loads(percorso.read_text(encoding="utf-8"))
    return risultato


def durate(treni, massima=MASSIMA_VELOCITA):
    """(piu' veloce, piu' frequente, km del piu' veloce). I treni che passano di rado contano solo se non ce ne sono altri.

    treni: [(durata, giorni, km)]. La piu' frequente e' la moda, a caselle di 10 minuti, pesata sui giorni.
    """
    note = [t for t in treni if t[0] and not (t[2] and t[2] / t[0] * 60 > massima)]
    note = [t for t in note if t[1] >= MINIMO_GIORNI] or note
    if not note:
        lunghezze = [t[2] for t in treni if t[2]]
        return None, None, round(statistics.median(lunghezze)) or 1 if lunghezze else None
    veloce, _, lungo = min(note, key=lambda t: (t[0], -t[1]))
    pesi = Counter()
    for d, g, _ in note:
        pesi[d // PASSO_FREQUENTE] += g
    casella = min(pesi, key=lambda c: (-pesi[c], c))
    return veloce, statistics.median_low([d for d, _, _ in note if d // PASSO_FREQUENTE == casella]), max(1, round(lungo)) if lungo else None


def riassumi(treni, aziende, massima=MASSIMA_VELOCITA):
    treni = list(treni.values())
    veloce, frequente, lungo = durate([(t[0], t[1].bit_count(), t[2]) for t in treni], massima)
    giorni, di_chi, fonti = 0, Counter(), set()
    for t in treni:
        giorni |= t[1]
        fonti |= t[3]
        if t[5]:
            di_chi[t[5]] += t[1].bit_count()
    nomi = sorted(di_chi, key=lambda n: (-di_chi[n], n))[:MASSIMO_AZIENDE]
    return (veloce, frequente, lungo,
            [aziende.setdefault(n, len(aziende)) for n in nomi], sorted(fonti), giorni.bit_count())


def copertura(estratti, fonti, paesi):
    con_dati = {f["paese"] for f in fonti if estratti.get(f["id"], {}).get("corse")}
    risultato = {}
    for p in sorted(paesi):
        stato = "senza ferrovie" if p in SENZA_FERROVIE else COPERTURA_A_MANO.get(p) or "buona"
        # Una fonte sparita conta piu' del giudizio a mano, ma non per chi e' coperto dai vicini.
        risultato[p] = stato if p in con_dati or p in (*SENZA_FERROVIE, "LI") else "assente"
    return risultato


def numera_fonti(mete, fonti, usate, estratti, oggi, avvisi):
    """Le fonti usate davvero. Nelle mete mette la posizione al posto del nome, e avvisa se un orario sta per finire."""
    elenco = [f for f in fonti if f["id"] in usate]
    posto = {f["id"]: n for n, f in enumerate(elenco)}
    for righe in mete.values():
        for r in righe:
            r[5] = [posto[i] for i in r[5]]
    for f in elenco:
        fine = estratti[f["id"]]["al"]
        if fine and fine < (oggi + timedelta(GIORNI_PREAVVISO)).isoformat():
            verbo = "e' finito" if fine < oggi.isoformat() else "finisce"
            avvisi.append(f"{f['nome']}: l'orario {verbo} il {fine}.")
    return elenco


def descrivi_fonti(elenco, estratti, scaricato):
    return [{"id": f["id"], "nome": f["nome"], "paese": f["paese"], "url": f["pagina"], "licenza": f["licenza"],
             "data": scaricato.get(f["id"]), "valido_al": estratti[f["id"]]["al"],
             **({"tramite": TRANSITOUS} if "transitous.org" in f["url"] else {})} for f in elenco]


def descrivi_citta(luoghi, servite):
    voci = {c: luoghi.voci[c] for c in servite}
    return {c: {"nome": v["nome"], "paese": v["paese"], "lat": round(v["lat"], 4), "lon": round(v["lon"], 4), "abitanti": v["abitanti"] or None,
                **({"aeroporto": v["aeroporto"]} if "aeroporto" in v else {})} for c, v in voci.items()}


def costruisci(estratti, fonti, geonames, dati_voli, inizio, oggi, scaricato, avvisi):
    """Il contenuto del file dei treni. scaricato: {fonte: data dello scaricamento}."""
    luoghi = Luoghi(geonames, dati_voli)
    paese_di = {f["id"]: f["paese"] for f in fonti}
    citta_di, centro_di = {}, {}
    for i, e in estratti.items():
        for s, (nome, lat, lon) in e["stazioni"].items():
            if lat is not None:
                c = citta_di[i, s] = luoghi.di_stazione(nome, lat, lon, paese_di[i])
                centro_di[i, s] = km(lat, lon, luoghi.voci[c]["lat"], luoghi.voci[c]["lon"])
    corse = [c for e in estratti.values() for c in analisi.corse_pronte(e, citta_di, centro_di) if c]
    # Lunga percorrenza sempre; regionali solo tra citta' che sono gia' sulla mappa.
    sulla_mappa = set(luoghi.con_aeroporto) | {c for c in luoghi.voci if c[0] == "x"} | {f[0] for c in corse if c["lunga"] for f in c["fermate"] if f[0] and luoghi.da_mostrare(f[0])}
    # Le citta' accanto a un aeroporto contano anche se hanno solo regionali: da Malpensa si va in treno pure da Gallarate.
    sulla_mappa |= {v["id"] for a in dati_voli["aeroporti"].values()
                    for _, v in luoghi.griglia.vicini(a["lat"], a["lon"], VICINO_AEROPORTO)}
    coppie = analisi.raccogli(corse + analisi.ricuci(corse), sulla_mappa)

    # I treni turchi arrivano fino a Teheran: fuori area. Monaco non e' tra i paesi dei voli, ma ha la sua stazione.
    sulla_mappa = {c for c in sulla_mappa if luoghi.voci[c]["paese"] == "MC" or nell_area(luoghi.voci[c]["paese"], luoghi.voci[c]["lon"])}

    coperti = {i: giorni_coperti(e) for i, e in estratti.items()}
    a_tratti = {f["id"] for f in fonti if f.get("a_tratti")}
    aziende, mete, usate = {}, defaultdict(list), set()
    for (da, a), treni in sorted(coppie.items()):
        if da in sulla_mappa and a in sulla_mappa:
            veloce, frequente, lungo, di_chi, da_dove, giorni = riassumi(treni, aziende)
            giorni = giorni_su_28([(t[1], t[3]) for t in treni.values()], coperti, a_tratti) or giorni
            usate.update(da_dove)
            mete[da].append([a, veloce, frequente, lungo, di_chi, da_dove, giorni])
    elenco = numera_fonti(mete, fonti, usate, estratti, oggi, avvisi)
    servite = sorted(set(mete) | {r[0] for righe in mete.values() for r in righe})
    paesi = {a["paese"] for a in dati_voli["aeroporti"].values()} | {c["paese"] for c in dati_voli["citta"].values()}
    return {
        "tipo": TIPO, "versione_formato": VERSIONE_FORMATO, "aggiornato": oggi.isoformat(),
        "periodo": {"dal": inizio.isoformat(), "giorni": leggi_gtfs.GIORNI},
        "fonti": descrivi_fonti(elenco, estratti, scaricato),
        "aziende": list(aziende),
        "copertura": copertura(estratti, fonti, paesi),
        "citta": descrivi_citta(luoghi, servite),
        "mete": {c: mete[c] for c in sorted(mete)},
    }
