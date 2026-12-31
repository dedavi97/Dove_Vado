"""Scarica gli orari dei treni nella cache. Server diversi in parallelo, un file per volta per ogni server.

Se il server dice che il file non e' cambiato non lo riscarica. Se qualcosa va storto resta l'ultima copia.
"""
import gzip
import json
import shutil
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor

ERRORI_DI_FILA = 3  # poi il server e' fermo: aspettare un minuto per ogni suo file non serve
UA = "gtfs-source-test/0.1 (personal, non-commercial)"


def _info(percorso):
    try:
        return json.loads(percorso.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def scarica(fonte, cartella, oggi):
    """Restituisce (messaggio, avviso): uno dei due, o nessuno se il file e' gia' di oggi."""
    percorso = cartella / f"{fonte['id']}.zip"
    file_info = cartella / f"{fonte['id']}.info.json"
    vecchia = _info(file_info) if percorso.exists() else {}
    if vecchia.get("scaricato") == oggi.isoformat():
        return None, None
    # Digitraffic (Finlandia) risponde solo se si accettano risposte compresse.
    intestazioni = {"User-Agent": UA, "Accept-Encoding": "gzip"}
    if vecchia.get("etag"):
        intestazioni["If-None-Match"] = vecchia["etag"]
    elif vecchia.get("last_modified"):
        intestazioni["If-Modified-Since"] = vecchia["last_modified"]
    provvisorio, inizio = cartella / f"{fonte['id']}.parziale", time.time()
    try:
        with urllib.request.urlopen(urllib.request.Request(fonte["url"], headers=intestazioni), timeout=60) as r:
            with open(provvisorio, "wb") as f:
                shutil.copyfileobj(gzip.open(r) if r.headers.get("Content-Encoding") == "gzip" else r, f, 1 << 20)
            segni = {"etag": r.headers.get("ETag"), "last_modified": r.headers.get("Last-Modified")}
        if not zipfile.is_zipfile(provvisorio):
            raise ValueError("la risposta non e' un file zip")
        provvisorio.replace(percorso)
    except Exception as errore:  # qualsiasi guasto di una fonte non deve fermare le altre
        provvisorio.unlink(missing_ok=True)
        if isinstance(errore, urllib.error.HTTPError) and errore.code == 304:
            file_info.write_text(json.dumps({**vecchia, "scaricato": oggi.isoformat()}), encoding="utf-8")
            return f"{fonte['nome']}: non e' cambiato", None
        resto = f"uso la copia del {vecchia.get('scaricato', 'passato')}" if percorso.exists() else "nessuna copia da usare"
        return None, f"{fonte['nome']}: non scaricato ({errore}), {resto}."
    file_info.write_text(json.dumps({"scaricato": oggi.isoformat(), **segni}), encoding="utf-8")
    return f"{fonte['nome']}: {percorso.stat().st_size / 1e6:.1f} MB in {time.time() - inizio:.0f} s", None


def scarica_tutto(fonti, cartella, oggi, avvisi):
    cartella.mkdir(parents=True, exist_ok=True)
    per_server = defaultdict(list)
    for fonte in fonti:
        per_server[urllib.parse.urlsplit(fonte["url"]).netloc].append(fonte)

    def server(elenco):
        di_fila = 0
        for i, fonte in enumerate(elenco):
            if di_fila == ERRORI_DI_FILA:
                senza = [f["nome"] for f in elenco[i:] if not (cartella / f"{f['id']}.zip").exists()]
                avvisi.append(f"{urllib.parse.urlsplit(fonte['url']).netloc} non risponde: per altre {len(elenco) - i} fonti uso la copia che c'e'"
                              + (f", ma non c'e' per {', '.join(senza)}." if senza else "."))
                break
            messaggio, avviso = scarica(fonte, cartella, oggi)
            if messaggio:
                print(f"  {messaggio}", flush=True)
            if avviso:
                avvisi.append(avviso)
            di_fila = di_fila + 1 if avviso else 0

    with ThreadPoolExecutor(12) as gruppo:
        list(gruppo.map(server, per_server.values()))


def date_scaricamento(fonti, cartella):
    return {f["id"]: _info(cartella / f"{f['id']}.info.json").get("scaricato") for f in fonti}
