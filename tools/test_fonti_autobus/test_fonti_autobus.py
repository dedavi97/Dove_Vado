"""Autobus a lunga percorrenza, Tappa 1: quali fonti aperte ci sono e quanto aggiungono a voli e treni.

Scrive docs/REPORT_FONTI_AUTOBUS.md, che resta sul PC. Non tocca i dati del sito.
"""
import json
import sys
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from datetime import date
from pathlib import Path

QUI = Path(__file__).resolve().parent
RADICE = QUI.parents[1]
sys.path.insert(0, str(RADICE))

from scanner.area import nell_area  # noqa: E402
from scanner.fonti import Scaricatore  # noqa: E402
from scanner.treni import analisi, leggi_gtfs  # noqa: E402
from scanner.treni.costruisci import periodo_di_prova  # noqa: E402
from scanner.treni.luoghi import Luoghi, km  # noqa: E402
from scanner.treni.scarica import scarica_tutto  # noqa: E402

CACHE = RADICE / "cache" / "autobus"
REPORT = RADICE / "docs" / "REPORT_FONTI_AUTOBUS.md"
AUTOBUS = {3, 700, 701, 702, 703, *range(200, 210)}
CORSA_MINIMA = 80  # km: gli orari nazionali contengono anche gli autobus di paese
MINIMO_GIORNI = 4  # su 28, come per i treni


def estrai(lavoro):
    ident, inizio = lavoro
    leggi_gtfs.TRENI = AUTOBUS
    uscita = CACHE / "estratti" / f"{ident}.json"
    archivio = CACHE / f"{ident}.zip"
    if uscita.exists() and uscita.stat().st_mtime > archivio.stat().st_mtime and f'"inizio_chiesto":"{inizio}"' in uscita.read_text(encoding="utf-8")[:300]:
        return None
    try:
        leggi_gtfs.leggi(ident, archivio, uscita, inizio)
    except Exception as errore:  # una fonte rovinata non ferma le altre
        uscita.unlink(missing_ok=True)
        return f"{ident}: illeggibile ({type(errore).__name__}: {errore})"
    return None


def tabella(testata, righe):
    return ["| " + " | ".join(testata) + " |", "|" + "---|" * len(testata), *("| " + " | ".join(str(c) for c in r) + " |" for r in righe), ""]


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    fonti = json.loads((QUI / "fonti.json").read_text(encoding="utf-8"))
    (CACHE / "estratti").mkdir(parents=True, exist_ok=True)
    oggi, avvisi = date.today(), []
    if "--aggiorna" in sys.argv or any(not (CACHE / f"{f['id']}.zip").exists() for f in fonti):
        scarica_tutto([f for f in fonti if "--aggiorna" in sys.argv or not (CACHE / f"{f['id']}.zip").exists()], CACHE, oggi, avvisi)
    presenti = [f for f in fonti if (CACHE / f"{f['id']}.zip").exists()]
    inizio = periodo_di_prova(oggi)
    grandi = sorted(presenti, key=lambda f: -(CACHE / f"{f['id']}.zip").stat().st_size)
    with ProcessPoolExecutor(5) as gruppo:
        avvisi += filter(None, gruppo.map(estrai, [(f["id"], inizio) for f in grandi]))

    voli = json.loads((RADICE / "dati" / "dove_vado.json").read_text(encoding="utf-8"))
    treni = json.loads((RADICE / "dati" / "treni.json").read_text(encoding="utf-8"))
    luoghi = Luoghi(Scaricatore(RADICE / "cache", "locale").geonames(avvisi), voli)
    in_treno = {(da, r[0]) for da, mete in treni["mete"].items() for r in mete if r[6] >= MINIMO_GIORNI}
    citta_di = defaultdict(set)
    for ident, c in voli["citta"].items():
        for a in c["aeroporti"]:
            citta_di[a].add(ident)
    in_volo = {(x, y) for r in voli["rotte"] if r["stato"] == "attiva" for x in citta_di[r["da"]] for y in citta_di[r["a"]]}

    tutte, per_fonte, righe, veloci = {}, {}, [], Counter()
    for f in presenti:
        percorso = CACHE / "estratti" / f"{f['id']}.json"
        if not percorso.exists():
            continue
        e = json.loads(percorso.read_text(encoding="utf-8"))
        dove, centro = {}, {}
        for s, (nome, lat, lon) in e["stazioni"].items():
            if lat is not None:
                c = dove[f["id"], s] = luoghi.di_stazione(nome, lat, lon, f["paese"])
                centro[f["id"], s] = km(lat, lon, luoghi.voci[c]["lat"], luoghi.voci[c]["lon"])
        giorni, durata = defaultdict(int), {}
        corse = 0
        for corsa in analisi.corse_pronte(e, dove, centro):
            if not corsa or corsa["km"] < CORSA_MINIMA:
                continue
            corse += 1
            corsa["lunga"] = True
            for da, a, _, minuti, lungo in analisi.coppie_di(corsa):
                vd, va = luoghi.voci[da], luoghi.voci[a]
                if not (luoghi.da_mostrare(da) and luoghi.da_mostrare(a) and nell_area(vd["paese"], vd["lon"]) and nell_area(va["paese"], va["lon"])):
                    continue
                if minuti and lungo and lungo / minuti * 60 > 130:
                    veloci[f["nome"]] += 1
                    continue
                giorni[da, a] |= corsa["maschera"]
                if minuti:
                    durata[da, a] = min(minuti, durata.get((da, a), 9999))
        # Un orario di una settimana sola non puo' arrivare a 4 giorni su 28: basta che ci sia.
        coperti = max((m.bit_length() for m in giorni.values()), default=0)
        minimo = MINIMO_GIORNI if coperti > 21 else 1
        buone = {k: m.bit_count() for k, m in giorni.items() if m.bit_count() >= minimo}
        per_fonte[f["id"]] = buone
        solo_sue = len(buone.keys() - tutte.keys())
        for k, n in buone.items():
            tutte[k] = max(n, tutte.get(k, 0))
        citta = {x for k in buone for x in k}
        righe.append((f["nome"], corse, len(citta), len(buone), solo_sue, f"{e['al']}", f["licenza"]))

    pr = lambda i: luoghi.voci[i]["paese"]  # noqa: E731
    citta = {x for k in tutte for x in k}
    con_treno = {x for k in in_treno for x in k}
    nuove = tutte.keys() - in_treno
    paesi = []
    for p in sorted({pr(c) for c in citta}):
        sue = [k for k in tutte if p in (pr(k[0]), pr(k[1]))]
        paesi.append((p, treni["copertura"].get(p, "-"), sum(pr(c) == p for c in citta), len(sue), sum(k not in in_treno for k in sue)))
    paesi.sort(key=lambda r: -r[4])
    senza = sorted({p for p, v in ((a["paese"], a) for a in voli["aeroporti"].values())} - {p[0] for p in paesi})
    testo = [
        "# Autobus: test delle fonti", "", f"{oggi.isoformat()}, periodo dal {inizio.isoformat()} per 28 giorni.", "",
        "## In numeri", "",
        *tabella(("Cosa", "Quanto"), [
            ("Città collegate", len(citta)), ("di cui senza treni diretti nei dati", len(citta - con_treno)),
            ("Collegamenti diretti", len(tutte)), ("di cui senza un treno diretto", len(nuove)),
            ("di cui senza treno né volo diretto", len(nuove - in_volo)),
            ("Tra paesi diversi", sum(pr(a) != pr(b) for a, b in tutte)),
            ("In un verso solo", sum((b, a) not in tutte for a, b in tutte)),
        ]),
        "## Fonti", "", *tabella(("Fonte", "Corse", "Città", "Collegamenti", "Che le precedenti non hanno", "Valido fino al", "Licenza"), righe),
        "## Paesi", "", *tabella(("Paese", "Dati dei treni", "Città", "Collegamenti", "Senza treno"), paesi),
        f"Senza autobus nei dati: {', '.join(senza) or 'nessuno'}.", "",
        *(["Avvisi: " + "; ".join(avvisi), ""] if avvisi else []),
        *([f"Corse scartate perché troppo veloci: {dict(veloci)}", ""] if veloci else []),
    ]
    REPORT.parent.mkdir(exist_ok=True)
    REPORT.write_text("\n".join(testo), encoding="utf-8")
    print("\n".join(testo))
    (CACHE / "coppie.json").write_text(json.dumps({
        "tutte": [[a, b, n] for (a, b), n in tutte.items()],
        "fonti": {i: [list(k) for k in v] for i, v in per_fonte.items()},
        "nomi": {c: (luoghi.voci[c]["nome"], pr(c), luoghi.voci[c]["abitanti"]) for c in citta}}, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
