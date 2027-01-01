"""Dove_Vado - treni, Tappa 1: test delle fonti. Scrive docs/REPORT_FONTI_TRENI.md.

    python test_fonti_treni.py             usa i file già scaricati, se ci sono
    python test_fonti_treni.py --aggiorna  riscarica tutto (circa 1,6 GB)

Solo libreria standard. Non tocca né il sito né dati/dove_vado.json.
Le parti a parole stanno in note_report_treni.md: dove c'è {{nome}} lo script mette la tabella.
"""
import gzip
import json
import re
import statistics
import sys
import time
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from datetime import date
from pathlib import Path

BASE = Path(__file__).resolve().parent
RADICE = BASE.parent.parent
sys.path[:0] = [str(BASE), str(RADICE)]  # serve con python -I

from citta import Citta, km  # noqa: E402
from scanner.treni import analisi, leggi_gtfs, scarica  # noqa: E402

DATI = RADICE / "cache" / "treni"  # la stessa cache dello scanner
ESTRATTI = DATI / "estratti"
REPORT = RADICE / "docs" / "REPORT_FONTI_TRENI.md"
INIZIO = date(2027, 1, 11)  # quattro settimane intere, dopo le feste e prima della chiusura dell'8 febbraio
AREA = ("IT FR DE CH AT ES BE NL LU PT GB IE DK SE NO FI IS EE LV LT PL CZ SK HU SI HR BA RS ME MK XK AL BG RO GR CY MT "
        "TR MD UA BY RU GE AM AZ LI").split()
NOMI = dict(zip(AREA, ("Italia,Francia,Germania,Svizzera,Austria,Spagna,Belgio,Paesi Bassi,Lussemburgo,Portogallo,Gran Bretagna,"
    "Irlanda,Danimarca,Svezia,Norvegia,Finlandia,Islanda,Estonia,Lettonia,Lituania,Polonia,Cechia,Slovacchia,Ungheria,Slovenia,"
    "Croazia,Bosnia,Serbia,Montenegro,Macedonia del Nord,Kosovo,Albania,Bulgaria,Romania,Grecia,Cipro,Malta,Turchia,Moldavia,"
    "Ucraina,Bielorussia,Russia europea,Georgia,Armenia,Azerbaigian,Liechtenstein").split(",")))
SENZA_FERROVIA = {"IS", "CY", "MT"}
# Dove la formula inganna, il verdetto è deciso a mano. Il motivo è nel report.
VERDETTI = {"ES": "Va", "SK": "Va", "RS": "Non va", "AM": "Va", "LI": "Va"}
CONTROLLI = [("Turin", "Paris"), ("Turin", "Rome"), ("Turin", "Naples"), ("Milan", "Zürich"), ("Venice", "Vienna"),
             ("Verona", "Munich"), ("Paris", "Brussels"), ("Paris", "London"), ("Brussels", "Amsterdam"),
             ("Paris", "Barcelona"), ("Berlin", "Prague"), ("Vienna", "Budapest"),
             ("Rome", "Vienna"), ("Budapest", "Bucharest"), ("Madrid", "Lisbon")]
CAMPIONI = ["Turin", "Milan", "Paris", "Brussels", "London", "Vienna", "Prague", "Barcelona", "Bucharest", "Tbilisi"]


def estrai(ident):
    uscita = ESTRATTI / f"{ident}.json"
    zip_ = DATI / f"{ident}.zip"
    if uscita.exists() and uscita.stat().st_mtime > zip_.stat().st_mtime:
        with open(uscita, encoding="utf-8") as f:
            testa = f.read(200)
        if f'"versione":{leggi_gtfs.VERSIONE},' in testa and f'"inizio_chiesto":"{INIZIO}"' in testa:
            return None
    try:
        return leggi_gtfs.leggi(ident, zip_, uscita, INIZIO)
    except Exception as errore:
        return f"ERRORE {ident}: {type(errore).__name__} {errore}"


def ore(minuti):
    return "" if minuti is None else f"{int(minuti) // 60}h{int(minuti) % 60:02}"


def tabella(testata, righe):
    return "\n".join(["| " + " | ".join(testata) + " |", "|" + "---|" * len(testata),
                      *("| " + " | ".join(str(c) for c in r) + " |" for r in righe)])


def peso(oggetto):
    grezzo = json.dumps(oggetto, ensure_ascii=False, separators=(",", ":")).encode()
    return len(grezzo), len(gzip.compress(grezzo, 9))


def mb(n):
    return f"{n / 1e6:.2f}".replace(".", ",") + " MB"


def riassumi(treni):
    """Da tutti i treni di una coppia: durata mediana e minima, km, treni al giorno, giorni con almeno un treno."""
    durate = [t[0] for t in treni.values() if t[0]]
    lunghezze = [t[2] for t in treni.values() if t[2] is not None]
    giorni = 0
    for t in treni.values():
        giorni |= t[1]
    return {"durata": round(statistics.median(durate)) if durate else None, "minima": min(durate, default=None),
            "km": round(statistics.median(lunghezze)) if lunghezze else None,
            "al_giorno": sum(t[1].bit_count() for t in treni.values()) / leggi_gtfs.GIORNI,
            "giorni": giorni.bit_count(), "fonti": set().union(*(t[3] for t in treni.values())),
            "lunga": any(t[6] for t in treni.values())}


def strada_b(corse, tieni):
    """Linee come sequenze di città. Si scartano quelle che non aggiungono nessuna coppia nuova."""
    linee = defaultdict(list)
    for c in corse:
        passi, viste = [], set()
        for f in c["fermate"]:
            if f[0] in tieni and f[0] not in viste and None not in (f[1], f[2], f[5]):
                viste.add(f[0])
                passi.append((f[0], f[3] + 2 * f[4], f[1], f[5]))
        if len(passi) > 1:
            linee[tuple((p[0], p[1]) for p in passi)].append((passi, c["maschera"].bit_count()))
    coperte, tenute = set(), []
    for chiave, casi in sorted(linee.items(), key=lambda x: (-len(x[0]), -sum(g for _, g in x[1]))):
        nuove = {(a, b) for i, (a, s) in enumerate(chiave) if s & 1 for b, t in chiave[i + 1:] if t & 2}
        if nuove <= coperte:
            continue
        coperte |= nuove
        primo = casi[0][0]
        minuti = [round(statistics.median(p[i][2] - p[0][2] for p, _ in casi)) for i in range(len(primo))]
        tenute.append([[a for a, _ in chiave], minuti, [round(p[3] - primo[0][3]) for p in primo]])
    return tenute


def principale():
    inizio = time.time()

    def passo(testo):
        print(f"[{time.time() - inizio:4.0f} s] {testo}", flush=True)

    fonti = json.loads((RADICE / "scanner" / "treni" / "fonti.json").read_text(encoding="utf-8"))
    avvisi = []
    scarica.scarica_tutto([f for f in fonti if "--aggiorna" in sys.argv or not (DATI / f"{f['id']}.zip").exists()],
                          DATI, date.today(), avvisi)
    print("\n".join(avvisi))
    ESTRATTI.mkdir(parents=True, exist_ok=True)
    presenti = [f for f in fonti if (DATI / f"{f['id']}.zip").exists()]
    con_peso = sorted((f["id"] for f in presenti), key=lambda i: -(DATI / f"{i}.zip").stat().st_size)
    with ProcessPoolExecutor(6) as gruppo:
        for esito in gruppo.map(estrai, con_peso):
            if esito:
                passo(esito)

    citta = Citta(RADICE / "cache" / "cities15000.zip", RADICE / "dati" / "dove_vado.json", RADICE / "sito" / "logica.js")
    estratti = {f["id"]: json.loads((ESTRATTI / f"{f['id']}.json").read_text(encoding="utf-8"))
                for f in presenti if not f.get("confronto") and (ESTRATTI / f"{f['id']}.json").exists()}
    citta_di, centro_di = {}, {}
    paese_fonte = {f["id"]: f["paese"] for f in fonti}
    for i, e in estratti.items():
        for s, (nome, lat, lon) in e["stazioni"].items():
            if lat is not None:
                c = citta_di[i, s] = citta.di_stazione(nome, lat, lon, paese_fonte[i])
                centro_di[i, s] = km(lat, lon, citta.voci[c]["lat"], citta.voci[c]["lon"])
    passo(f"{len(citta_di)} stazioni messe in {len(set(citta_di.values()))} città")
    corse, autobus, zero = [], Counter(), 0
    for i, e in estratti.items():
        for c in analisi.corse_pronte(e, citta_di, centro_di):
            if c is None:
                autobus[i] += 1
            else:
                corse.append(c)
    lunghe = [c for c in corse if c["lunga"]]
    intere = analisi.ricuci(corse)
    passo(f"{len(corse)} corse, {len(lunghe)} a lunga percorrenza, {len(intere)} ricucite al confine")

    aeree = set(citta.aeroporti.values())
    di_treno = {f[0] for c in lunghe for f in c["fermate"] if f[0]}
    base = aeree | di_treno
    grandi = {c for c in base if c in aeree or citta.voci[c]["pop"] >= 15000}
    coppie = {k: riassumi(v) for k, v in analisi.raccogli(corse + intere, base).items()}
    senza_ricucire = set(analisi.raccogli(lunghe, base))
    passo(f"{len(coppie)} coppie di città")
    paese = lambda c: citta.voci[c]["paese"]  # noqa: E731
    perse = [k for k, v in coppie.items() if v["lunga"] and k not in senza_ricucire]

    per_nome = {}
    for v in sorted(citta.voci.values(), key=lambda v: v["pop"]):
        per_nome[v["nome"]] = v["id"]
    blocchi = {}

    # 1. Paesi
    servite = {f[0] for c in corse for f in c["fermate"] if f[0]}
    righe = []
    for p in AREA:
        sue = [f for f in fonti if f["paese"] == p and not f.get("confronto")]
        es = [estratti[f["id"]] for f in sue if f["id"] in estratti and estratti[f["id"]]["corse"]]
        cento = [v for v in citta.voci.values() if v["paese"] == p and v["pop"] >= 100000 and not (p == "RU" and v["lon"] >= 60)]
        ok = [v for v in cento if v["id"] in servite]
        quota = len(ok) / len(cento) if cento else (1 if es else 0)
        nl = sum(c["lunga"] for c in corse if any(c["fonte"] == f["id"] for f in sue))
        nr = sum(not c["lunga"] for c in corse if any(c["fonte"] == f["id"] for f in sue))
        inter = len({frozenset(k) for k in coppie if (paese(k[0]) == p) != (paese(k[1]) == p)})
        if p in SENZA_FERROVIA:
            giudizio = "Senza ferrovie"
        elif p in VERDETTI:
            giudizio = VERDETTI[p]
        elif not es:
            giudizio = "Non va"
        else:
            giudizio = "Va" if quota >= 0.8 and nl + nr >= 20 else "Zoppica" if quota >= 0.3 else "Non va"
        righe.append((NOMI[p], ", ".join(f"[{f['nome']}]({f['pagina']})" for f in sue) or "nessuna trovata",
                      "; ".join(dict.fromkeys(f["licenza"] for f in sue)),
                      "<br>".join(f"{e['dal']} / {e['al']}" for e in es), "; ".join(dict.fromkeys(f["registrazione"] for f in sue)),
                      nl or "0", nr or "0", inter, f"{len(ok)}/{len(cento)}", f"**{giudizio}**"))
    blocchi["paesi"] = tabella(["Paese", "Fonte", "Licenza", "Date coperte", "Registrazione all'origine", "Corse lunghe",
                               "Corse regionali", "Coppie internazionali", "Città da 100.000 abitanti servite", "Verdetto"], righe)
    blocchi["verdetti"] = "; ".join(f"{k}: {n}" for k, n in Counter(r[-1].strip("*") for r in righe).most_common())
    altre = [f for f in fonti if f.get("confronto")]
    blocchi["confronto"] = ", ".join(f"{f['nome']} ({f['licenza']})" for f in altre)

    # 2. Durate e km
    n = len(coppie)
    vuote = {q: sum(v[q] is None for v in coppie.values()) for q in ("durata", "km")}
    blocchi["riempimento"] = (f"Su {n} coppie di città (andata e ritorno contate a parte) la durata manca in {vuote['durata']} "
                              f"e i km in {vuote['km']}")

    # 3. Controlli
    righe = []
    for a, b in CONTROLLI:
        for x, y in ((a, b), (b, a)):
            v = coppie.get((per_nome[x], per_nome[y]))
            nome = f"{citta.nome(per_nome[x])} > {citta.nome(per_nome[y])}"
            righe.append((nome, "sì", ", ".join(sorted(v["fonti"])), ore(v["minima"]), ore(v["durata"]), v["km"],
                          f"{v['al_giorno']:.1f}".replace(".", ","), f"{v['giorni']}/28") if v else (nome, "**no**", *[""] * 6))
    blocchi["controlli"] = tabella(["Collegamento", "Trovato", "Fonti", "Durata minima", "Durata mediana", "Km circa",
                                   "Treni al giorno", "Giorni con treno"], righe)

    # 4. Campioni
    pezzi = []
    mete = defaultdict(list)
    for (a, b), v in coppie.items():
        mete[a].append((b, v))
    for nome in CAMPIONI:
        ident = per_nome[nome]
        lunghe_, corte = [x for x in mete[ident] if x[1]["lunga"]], [x for x in mete[ident] if not x[1]["lunga"]]
        testo = [f"### {citta.nome(ident)}", "", f"{len(lunghe_)} mete con treni a lunga percorrenza, più {len(corte)} solo con regionali. "
                 "Qui solo le prime, nei centri sopra i 50.000 abitanti o con aeroporto.", ""]
        gruppi = defaultdict(list)
        for b, v in lunghe_:
            if b in aeree or citta.voci[b]["pop"] >= 50000:
                gruppi[paese(b)].append((citta.nome(b), ore(v["durata"])))
        for p, elenco in sorted(gruppi.items(), key=lambda x: (x[0] != paese(ident), NOMI.get(x[0], x[0]))):
            testo.append(f"- **{NOMI.get(p, p)}** ({len(elenco)}): " + ", ".join(f"{a} {d}".strip() for a, d in sorted(elenco)))
        pezzi.append("\n".join(testo))
    blocchi["campioni"] = "\n\n".join(pezzi)

    # 5. Città
    blocchi["citta"] = tabella(["Misura", "Numero"], [
        ("Città con la regola del §3", len(base)), ("di cui con aeroporto attivo", len(aeree)),
        ("di cui solo di treno", len(di_treno - aeree)), ("solo di treno, sotto i 15.000 abitanti", len(base - grandi)),
        ("Città se si tolgono quelle piccole senza aeroporto", len(grandi)),
        ("Città con aeroporto e con treni", len(aeree & servite)),
        ("Aeroporti attivi assegnati a una città", len(citta.aeroporti)),
        ("Aeroporti attivi senza una città da 15.000 abitanti entro 30 km", len(citta.senza))])
    blocchi["senza_citta"] = ", ".join(f"{c} ({n_}, {p})" for c, n_, p in citta.senza)
    blocchi["dubbi_lontani"] = tabella(["Aeroporto", "Città proposta", "Distanza", "Città più vicina", "Distanza"], [
        (c, citta.nome(x), f"{d} km", citta.nome(y) if y else "", f"{e} km" if e else "")
        for c, _, x, d, y, e in citta.dubbi if y != "nome"])
    blocchi["dubbi_nome"] = ", ".join(f"{c} ({t} > {citta.nome(x)})" for c, t, x, _, y, _ in citta.dubbi if y == "nome")

    # 6. Peso
    righe = []
    for nome, insieme in (("Regola del §3", base), ("Senza i centri sotto i 15.000 abitanti privi di aeroporto", grandi)):
        numeri = {c: i for i, c in enumerate(sorted(insieme))}
        anagrafe = [[citta.nome(c), paese(c), round(citta.voci[c]["lat"], 3), round(citta.voci[c]["lon"], 3)] for c in sorted(insieme)]
        a = [[numeri[x], numeri[y], v["durata"], v["km"], round(v["al_giorno"], 1)] for (x, y), v in coppie.items()
             if x in insieme and y in insieme]
        b = [[[numeri[x] for x in l[0]], *l[1:]] for l in strada_b(corse + intere, insieme)]
        for strada, dati in (("A, coppie", a), ("B, linee", b)):
            grezzo, compresso = peso({"citta": anagrafe, "dati": dati})
            righe.append((nome, strada, len(insieme), len(dati), mb(grezzo), mb(compresso)))
    blocchi["peso"] = tabella(["Città comprese", "Strada", "Città", "Righe", "File", "Compresso"], righe)
    b = [r[5] for r in righe if r[1].startswith("B")]
    blocchi["peso_b"] = f"{b[1]} e {b[0]}"
    scaricati = sum((DATI / f"{i}.zip").stat().st_size for i in estratti)
    blocchi["scaricati"] = f"{scaricati / 1e6:.0f} MB per {len(estratti)} fonti"
    passo("pesi calcolati")

    # 7. Problemi
    conti = Counter()
    for e in estratti.values():
        conti.update(e["conti"])
    cucite = Counter("+".join(dict.fromkeys(c["pezzi"])) for c in intere)
    blocchi["problemi"] = tabella(["Cosa", "Quanto"], [
        ("Corse esaminate", conti["corse"]), ("Corse con fermate dove si può solo salire o solo scendere", conti["corse con fermate a senso unico"]),
        ("Corse che passano la mezzanotte (orari oltre le 24)", conti["corse oltre le 24"]),
        ("Autobus segnati come treni, tolti", sum(autobus.values())),
        ("Stazioni senza coordinate", conti["stazioni senza coordinate"]), ("Fermate senza orario", conti["fermate senza orario"]),
        ("Corse intere ricostruite unendo pezzi", len(intere)),
        ("Coppie a lunga percorrenza che esistono solo grazie alla ricucitura", len(perse)),
        ("di cui internazionali", sum(paese(a) != paese(b) for a, b in perse)),
        ("Coppie trovate in più fonti, contate una volta", sum(len(v["fonti"]) > 1 for v in coppie.values())),
        ("Coppie presenti in un solo verso", sum((b, a) not in coppie for a, b in coppie))])
    blocchi["cucite"] = ", ".join(f"{k} ({v})" for k, v in cucite.most_common(12))
    blocchi["perse"] = ", ".join(f"{citta.nome(a)}-{citta.nome(b)}" for a, b in sorted(
        perse, key=lambda k: -min(citta.voci[k[0]]["pop"], citta.voci[k[1]]["pop"]))[:30:2])
    fuori = [e for e in estratti.values() if e["inizio"] != e["inizio_chiesto"] and e["corse"]]
    blocchi["periodo"] = ", ".join(f"{e['id']} dal {e['inizio']}" for e in fuori) or "nessuna"
    blocchi["tempo"] = f"{time.time() - inizio:.0f} secondi"
    blocchi["data"] = date.today().isoformat()

    note = BASE / "note_report_treni.md"
    testo = note.read_text(encoding="utf-8") if note.exists() else "\n\n".join(f"## {k}\n\n{{{{{k}}}}}" for k in blocchi)
    testo = re.sub(r"\{\{(\w+)\}\}", lambda m: str(blocchi[m[1]]), testo)
    REPORT.parent.mkdir(exist_ok=True)
    REPORT.write_text(testo, encoding="utf-8", newline="\n")
    passo(f"scritto {REPORT}")


if __name__ == "__main__":
    principale()
