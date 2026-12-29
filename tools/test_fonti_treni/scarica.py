"""Scarica i file delle fonti dei treni in dati_scaricati/. Solo libreria standard.

Server diversi in parallelo, un file per volta per ogni server. I file già presenti si tengono.
"""
import gzip
import json
import shutil
import sys
import time
import urllib.parse
import urllib.request
import zipfile
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from email.utils import parsedate_to_datetime
from pathlib import Path

BASE = Path(__file__).resolve().parent
DATI = BASE / "dati_scaricati"
UA = "gtfs-source-test/0.1 (personal, non-commercial)"
CITTA = {"id": "geonames", "url": "https://download.geonames.org/export/dump/cities15000.zip"}


def scarica(fonte, aggiorna):
    percorso = DATI / f"{fonte['id']}.zip"
    info = percorso.with_suffix(".info.json")
    if percorso.exists() and info.exists() and not aggiorna:
        return None
    inizio = time.time()
    provvisorio = percorso.with_suffix(".parziale")
    try:
        richiesta = urllib.request.Request(fonte["url"], headers={"User-Agent": UA, "Accept-Encoding": "gzip"})
        # Digitraffic (Finlandia) richiede risposte compresse: vanno aperte prima di salvarle.
        with urllib.request.urlopen(richiesta, timeout=60) as r, open(provvisorio, "wb") as f:
            compresso = r.headers.get("Content-Encoding") == "gzip"
            shutil.copyfileobj(gzip.open(r) if compresso else r, f, 1 << 20)
            modificato = r.headers.get("Last-Modified")
        if not zipfile.is_zipfile(provvisorio):
            raise ValueError("la risposta non è un file zip")
        provvisorio.replace(percorso)
        info.write_text(json.dumps({
            "scaricato": time.strftime("%Y-%m-%d"),
            "modificato": parsedate_to_datetime(modificato).date().isoformat() if modificato else None,
            "byte": percorso.stat().st_size, "secondi": round(time.time() - inizio, 1)}), encoding="utf-8")
        return f"ok      {fonte['id']:14} {percorso.stat().st_size / 1e6:7.1f} MB {time.time() - inizio:5.0f} s"
    except Exception as errore:
        provvisorio.unlink(missing_ok=True)
        return f"ERRORE  {fonte['id']:14} {errore}"


def scarica_tutto(fonti, aggiorna=False):
    DATI.mkdir(exist_ok=True)
    per_server = defaultdict(list)
    for fonte in [*fonti, CITTA]:
        per_server[urllib.parse.urlsplit(fonte["url"]).netloc].append(fonte)

    def server(elenco):
        for fonte in elenco:
            esito = scarica(fonte, aggiorna)
            if esito:
                print(esito, flush=True)

    with ThreadPoolExecutor(12) as gruppo:
        list(gruppo.map(server, per_server.values()))


if __name__ == "__main__":
    scarica_tutto(json.loads((BASE / "fonti.json").read_text(encoding="utf-8")), "--aggiorna" in sys.argv)
