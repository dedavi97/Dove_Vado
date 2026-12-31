"""Controlla se tutte le fonti rispondono dal computer su cui gira: serve a confrontare il PC di casa con GitHub.

Di ogni file legge solo l'inizio. Server diversi in parallelo, una richiesta per volta a ogni server.
Se una fonte rifiuta lo si segna e basta: i blocchi non si aggirano.
"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

RADICE = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RADICE))

from scanner import fonti, versione  # noqa: E402
from scanner.treni.scarica import UA  # noqa: E402

INIZIO = 65536
PROVE = 2
ATTESA = 15
ERRORI_DI_FILA = 3  # poi il server e' fermo: insistere non serve e fa perdere un'ora


def elenco():
    """[(nome, indirizzo, inizio atteso del file, User-Agent)], ogni indirizzo una volta sola."""
    ua = fonti.UA.format(versione())
    wiki = "https://en.wikipedia.org/w/api.php?action=query&titles=Turin_Airport&prop=info&format=json"
    sparql = "https://query.wikidata.org/sparql?format=json&query=" + urllib.parse.quote('SELECT ?a WHERE { ?a wdt:P238 "TRN" }')
    voci = [("OurAirports", fonti.URL_AEROPORTI, b'"id"', ua), ("GeoNames", fonti.URL_GEONAMES, b"PK", ua),
            ("omaxim, elenco", fonti.URL_ELENCO_GIORNI, b"[", ua), ("omaxim, storico", fonti.URL_STORICO, b"{", ua),
            ("Wikipedia", wiki, b"{", ua), ("Wikidata", sparql, b"{", ua)]
    for mezzo in ("treni", "autobus", "traghetti"):
        for f in json.loads((RADICE / "scanner" / mezzo / "fonti.json").read_text(encoding="utf-8")):
            if f.get("url"):
                voci.append((f"{mezzo}: {f['id']}", f["url"], b"PK", UA))
    return list({v[1]: v for v in reversed(voci)}.values())[::-1]


def prova(voce):
    nome, url, atteso, ua = voce
    for tentativo in range(PROVE):
        inizio = time.time()
        try:
            richiesta = urllib.request.Request(url, headers={"User-Agent": ua, "Accept-Encoding": "gzip"})
            with urllib.request.urlopen(richiesta, timeout=ATTESA) as r:
                testa = r.read(INIZIO)
                grande = int(r.headers.get("Content-Length") or 0)
                compresso = r.headers.get("Content-Encoding") == "gzip"
            buono = testa.startswith(b"\x1f\x8b" if compresso else atteso)
            esito = "" if buono else f"contenuto inatteso: {testa[:40]!r}"
        except Exception as errore:  # una fonte che non va non deve fermare le altre
            grande, esito = 0, f"{type(errore).__name__}: {errore}"
        if not esito:
            break
        if tentativo + 1 < PROVE:
            time.sleep(5)
    return {"nome": nome, "server": urllib.parse.urlsplit(url).netloc, "errore": esito, "mb": grande / 1e6, "secondi": time.time() - inizio}


def prova_server(voci):
    esiti, di_fila = [], 0
    for voce in voci:
        if di_fila >= ERRORI_DI_FILA:
            esiti.append({"nome": voce[0], "server": urllib.parse.urlsplit(voce[1]).netloc, "errore": "non provata", "mb": 0, "secondi": 0})
            continue
        esiti.append(prova(voce))
        di_fila = di_fila + 1 if esiti[-1]["errore"] else 0
    return esiti


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    per_server = defaultdict(list)
    for voce in elenco():
        per_server[urllib.parse.urlsplit(voce[1]).netloc].append(voce)
    with ThreadPoolExecutor(12) as gruppo:
        esiti = [e for gruppo_esiti in gruppo.map(prova_server, per_server.values()) for e in gruppo_esiti]
    rotte = [e for e in esiti if e["errore"]]
    righe = [f"{len(esiti) - len(rotte)} fonti su {len(esiti)} rispondono, da {len(per_server)} server. Dimensione nota: {sum(e['mb'] for e in esiti) / 1000:.1f} GB."]
    righe += [f"NO  {e['nome']} ({e['server']}): {e['errore']}" for e in rotte if e["errore"] != "non provata"]
    for server in per_server:
        saltate = sum(e["server"] == server and e["errore"] == "non provata" for e in rotte)
        if saltate:
            righe.append(f"FERMO  {server}: dopo {ERRORI_DI_FILA} errori di fila ho saltato le altre {saltate} fonti.")
    lente = sorted((e for e in esiti if e["secondi"] > 10), key=lambda e: -e["secondi"])
    righe += [f"lenta  {e['nome']}: {e['secondi']:.0f} s" for e in lente]
    print("\n".join(righe))
    if os.environ.get("GITHUB_ACTIONS"):  # cosi' il risultato si legge nella pagina della prova
        print("::notice title=Fonti::" + "%0A".join(righe).replace("\r", ""))
    return int(any(e["errore"] == "non provata" for e in rotte))  # con un server fermo il giro completo non ha senso


if __name__ == "__main__":
    sys.exit(main())
