"""Raggruppa gli aeroporti per citta': una tappa del giro e' una citta', non un aeroporto.

Gli aeroporti venduti con lo stesso nome stanno insieme (Malpensa e Linate sono "Milan"). GeoNames da' il punto sulla
mappa e un codice che non cambia. Un aeroporto puo' valere per due citta': Bergamo e' Bergamo, ma anche Milano.
Queste scelte stanno in dati/correzioni_citta.json, scritto a mano: qui si legge e basta.
"""
import csv
import io
import json
import re
import unicodedata
import zipfile
from collections import Counter, defaultdict

from .area import PAESI_AREA
from .costruisci import km_tra

TIPO_CORREZIONI = "dove_vado_correzioni_citta"
VERSIONE_CORREZIONI = 1
FONTE_GEONAMES = {"nome": "GeoNames", "url": "https://www.geonames.org/", "licenza": "CC BY 4.0"}
MASSIMO_KM = 120  # oltre, una citta' con lo stesso nome e' un'altra


def semplice(nome):
    nome = unicodedata.normalize("NFKD", nome or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z]+", " ", nome).strip()


def leggi_geonames(percorso):
    """{nome semplice: [citta']} dalle citta' con piu' di 15.000 abitanti, con tutti i nomi in tutte le lingue."""
    per_nome = defaultdict(list)
    with zipfile.ZipFile(percorso) as z:
        testo = io.TextIOWrapper(z.open("cities15000.txt"), encoding="utf-8")
        for r in csv.reader(testo, delimiter="\t", quoting=csv.QUOTE_NONE):
            if r[7] in ("PPLX", "PPLH", "PPLQ", "PPLW"):  # quartieri e luoghi abbandonati
                continue
            voce = {"id": f"g{r[0]}", "paese": r[8], "lat": float(r[4]), "lon": float(r[5]), "abitanti": int(r[14])}
            for nome in {semplice(n) for n in (r[1], r[2], *r[3].split(","))} - {""}:
                per_nome[nome].append(voce)
    return per_nome


def leggi_correzioni(percorso):
    """{aeroporto: [citta']}. Un file sbagliato ferma tutto: meglio che perdere le scelte in silenzio."""
    if not percorso.exists():
        return {}
    try:
        dati = json.loads(percorso.read_text(encoding="utf-8"))
        if dati["tipo"] != TIPO_CORREZIONI or dati["versione_formato"] != VERSIONE_CORREZIONI:
            raise ValueError("tipo o versione non validi")
        for codice, nomi in dati["aeroporti"].items():
            if not isinstance(nomi, list) or not all(isinstance(n, str) and semplice(n) for n in nomi):
                raise ValueError(f"{codice}: serve un elenco di nomi di citta'")
    except (ValueError, KeyError, TypeError, AttributeError) as errore:
        raise ValueError(f"{percorso.name} non si legge: {errore}") from errore
    return dati["aeroporti"]


def _cerca(per_nome, nomi, aeroporto, stesso_paese=False):
    """La citta' piu' grande con uno di questi nomi, abbastanza vicina all'aeroporto."""
    vicine = [v for n in nomi for v in per_nome.get(n, ())
              if km_tra(v, aeroporto) <= MASSIMO_KM and (not stesso_paese or v["paese"] == aeroporto["paese"])]
    return max(vicine, key=lambda v: v["abitanti"], default=None)


def _trova_tutte(codice, aeroporto, per_nome, correzioni, avvisi):
    """[(citta' di GeoNames o None, nome da mostrare, True se scelta a mano)]"""
    if codice in correzioni:
        scelte = []
        for nome in correzioni[codice]:
            voce = _cerca(per_nome, [semplice(nome)], aeroporto, stesso_paese=True)
            if voce:
                scelte.append((voce, nome, True))
            else:
                avvisi.append(f"Correzioni citta': per {codice} non trovo {nome!r} entro {MASSIMO_KM} km, la salto.")
        if scelte or not correzioni[codice]:
            return scelte or [(None, aeroporto["citta"], False)]
    pezzi = [semplice(p) for p in re.split(r"[/,(]", aeroporto["citta"])]
    return [(_cerca(per_nome, [p for p in pezzi if p], aeroporto), aeroporto["citta"], False)]


def raggruppa(aeroporti, per_nome, correzioni, avvisi):
    """{codice citta': {nome, paese, lat, lon, aeroporti}}. Ogni aeroporto sta in almeno una citta'."""
    gruppi, sole = {}, defaultdict(list)
    for codice, aeroporto in sorted(aeroporti.items()):
        for voce, nome, a_mano in _trova_tutte(codice, aeroporto, per_nome, correzioni, avvisi):
            if voce is None:  # isole e centri piccoli: l'aeroporto fa citta' da solo
                sole[nome or aeroporto["nome"], aeroporto["paese"]].append(codice)
                continue
            gruppo = gruppi.setdefault(voce["id"], {"voce": voce, "nomi": Counter(), "a_mano": [], "aeroporti": []})
            gruppo["aeroporti"].append(codice)
            if a_mano:
                gruppo["a_mano"].append(nome)
            else:
                gruppo["nomi"][nome] += 1
    citta = {}
    for ident, g in gruppi.items():
        paese = g["voce"]["paese"]
        citta[ident] = {"nome": g["nomi"].most_common(1)[0][0] if g["nomi"] else g["a_mano"][0],
                        "paese": paese if paese in PAESI_AREA or paese == "RU" else aeroporti[g["aeroporti"][0]]["paese"],
                        "lat": round(g["voce"]["lat"], 4), "lon": round(g["voce"]["lon"], 4), "aeroporti": g["aeroporti"]}
    for (nome, paese), codici in sole.items():
        primo = aeroporti[codici[0]]
        citta[f"a{codici[0]}"] = {"nome": nome, "paese": paese, "lat": primo["lat"], "lon": primo["lon"], "aeroporti": codici}
    return dict(sorted(citta.items()))


def conserva(aeroporti, precedenti):
    """Senza GeoNames: restano le citta' di prima e gli aeroporti nuovi fanno citta' da soli."""
    citta = {}
    for ident, c in (precedenti or {}).items():
        rimasti = [a for a in c["aeroporti"] if a in aeroporti]
        if rimasti:
            citta[ident] = {**c, "aeroporti": rimasti}
    messi = {a for c in citta.values() for a in c["aeroporti"]}
    nuovi = {k: v for k, v in aeroporti.items() if k not in messi}
    citta.update({k: v for k, v in raggruppa(nuovi, {}, {}, []).items() if k not in citta})
    return dict(sorted(citta.items()))


def aggiungi_citta(dati, geonames, correzioni, precedenti, oggi, avvisi):
    """Mette la sezione citta' nel contenuto del file dati. geonames: percorso del file, o None se non disponibile."""
    if geonames:
        dati["citta"] = raggruppa(dati["aeroporti"], leggi_geonames(geonames), correzioni, avvisi)
    else:
        dati["citta"] = conserva(dati["aeroporti"], precedenti)
    ignoti = sorted(set(correzioni) - set(dati["aeroporti"]))
    if ignoti:
        avvisi.append("Correzioni citta': aeroporti che non sono nei dati: " + ", ".join(ignoti))
    altre = [f for f in dati["fonti"] if f["nome"] != FONTE_GEONAMES["nome"]]
    dati["fonti"] = altre + [{**FONTE_GEONAMES, "data": oggi.isoformat()}]


def elenco_citta(dati):
    """Le citta' con piu' aeroporti e gli aeroporti che valgono per piu' citta', per il controllo a occhio."""
    righe = [f"{len(dati['aeroporti'])} aeroporti in {len(dati['citta'])} citta'.", "", "Citta' con piu' aeroporti:"]
    righe += [f"  {c['nome']}: {', '.join(c['aeroporti'])}"
              for c in sorted(dati["citta"].values(), key=lambda c: c["nome"]) if len(c["aeroporti"]) > 1]
    di = defaultdict(list)
    for c in dati["citta"].values():
        for a in c["aeroporti"]:
            di[a].append(c["nome"])
    righe += ["", "Aeroporti che valgono per piu' citta':"]
    righe += [f"  {a}: {' e '.join(sorted(n))}" for a, n in sorted(di.items()) if len(n) > 1]
    return "\n".join(righe)
