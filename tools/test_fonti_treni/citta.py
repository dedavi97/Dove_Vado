"""Raggruppa aeroporti e stazioni per città. Regola di prova: si decide con Davide dopo il report.

Le città vengono da GeoNames (oltre 15.000 abitanti). Una città grande ha un raggio più ampio
e assorbe i comuni attaccati: Torino circa 7,5 km, Parigi circa 11.
"""
import csv
import io
import json
import math
import re
import unicodedata
import zipfile
from collections import defaultdict

RAGGIO_AEROPORTO = 3.0  # una stazione così vicina a un aeroporto è la sua stazione


def km(a, b, c, d):
    p = math.pi / 180
    h = math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def semplice(nome):
    nome = unicodedata.normalize("NFKD", nome).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z]+", " ", nome).strip()


class Griglia:
    """Trova in fretta i punti vicini."""

    def __init__(self, passo=0.5):
        self.passo, self.celle = passo, defaultdict(list)

    def aggiungi(self, lat, lon, valore):
        self.celle[int(lat // self.passo), int(lon // self.passo)].append((lat, lon, valore))

    def vicini(self, lat, lon, raggio):
        dlat = int(raggio / 111 / self.passo) + 1
        dlon = int(raggio / (111 * max(0.15, math.cos(math.radians(lat)))) / self.passo) + 1
        i, j = int(lat // self.passo), int(lon // self.passo)
        for a in range(i - dlat, i + dlat + 1):
            for b in range(j - dlon, j + dlon + 1):
                for la, lo, v in self.celle.get((a, b), ()):
                    d = km(lat, lon, la, lo)
                    if d <= raggio:
                        yield d, v


class Citta:
    def __init__(self, geonames, file_voli, logica_js):
        voci = []
        with zipfile.ZipFile(geonames) as z:
            testo = io.TextIOWrapper(z.open("cities15000.txt"), encoding="utf-8")
            for r in csv.reader(testo, delimiter="\t", quoting=csv.QUOTE_NONE):
                lat, lon = float(r[4]), float(r[5])
                if r[7] in ("PPLX", "PPLH", "PPLQ", "PPLW") or not (27 < lat < 72 and -32 < lon < 62):
                    continue
                pop = int(r[14])
                voci.append({"id": r[0], "nome": r[1], "nomi": {semplice(n) for n in [r[1], r[2], *r[3].split(",")]} - {""},
                             "lat": lat, "lon": lon, "paese": r[8], "pop": pop, "raggio": 1 + 0.007 * math.sqrt(pop)})
        voci.sort(key=lambda v: -v["pop"])
        self.voci, self.griglia, self.piccole = {}, Griglia(), Griglia()
        for v in voci:
            if any(d < g["raggio"] and g["pop"] > 5 * v["pop"] and g["paese"] == v["paese"]
                   for d, g in self.griglia.vicini(v["lat"], v["lon"], 30)):
                continue
            self.voci[v["id"]] = v
            self.griglia.aggiungi(v["lat"], v["lon"], v)
        blocco = re.search(r"NOMI_ITALIANI\s*=\s*\{(.*?)\n\};?", logica_js.read_text(encoding="utf-8"), re.S)
        self.italiani = {semplice(k.split(',')[0]): v for k, v in (re.findall(r"""["']?([^"'\n:{},]+)["']?\s*:\s*["']([^"'\n]+)["']""", blocco[1]) if blocco else ())}
        self._aeroporti(json.loads(file_voli.read_text(encoding="utf-8")))

    def _aeroporti(self, dati):
        """Ogni aeroporto con rotte attive va alla città scritta nei dati dei voli, se si trova."""
        attivi = {r[k] for r in dati["rotte"] if r["stato"] == "attiva" for k in ("da", "a")}
        self.aeroporti, self.senza, self.dubbi = {}, [], []
        self.vicino_aeroporto = Griglia()
        for codice in sorted(attivi):
            a = dati["aeroporti"][codice]
            vicine = sorted(self.griglia.vicini(a["lat"], a["lon"], 120), key=lambda x: x[0] / x[1]["raggio"])
            pezzi = {semplice(p) for p in re.split(r"[/,(]", a["citta"])} - {""}
            stesse = [x for x in vicine if pezzi & x[1]["nomi"]]
            entro = [x for x in vicine if x[0] <= 30]
            scelta = max(stesse, key=lambda x: x[1]["pop"]) if stesse else entro[0] if entro else None
            if scelta is None:
                self.senza.append((codice, a["citta"], a["paese"]))
                continue
            distanza, c = scelta
            self.aeroporti[codice] = c["id"]
            self.vicino_aeroporto.aggiungi(a["lat"], a["lon"], c["id"])
            altra = min((x for x in vicine if x[1]["pop"] >= 50000), key=lambda x: x[0], default=None)
            if altra and altra[1]["id"] != c["id"] and (distanza > 20 and altra[0] < distanza * 0.6):
                self.dubbi.append((codice, a["citta"], c["id"], round(distanza), altra[1]["id"], round(altra[0])))
            elif distanza > 50:
                self.dubbi.append((codice, a["citta"], c["id"], round(distanza), None, None))
            elif not stesse:
                self.dubbi.append((codice, a["citta"], c["id"], round(distanza), "nome", None))

    def nome(self, ident):
        n = self.voci[ident]["nome"]
        return self.italiani.get(semplice(n), n)

    def di_stazione(self, nome, lat, lon, paese=None):
        """Città di una stazione. Lontano da ogni città la stazione fa città da sola."""
        presso = min(self.vicino_aeroporto.vicini(lat, lon, RAGGIO_AEROPORTO), default=None, key=lambda x: x[0])
        if presso:
            return presso[1]
        dentro = [(d / c["raggio"], c["id"]) for d, c in self.griglia.vicini(lat, lon, 25) if d <= c["raggio"]]
        if dentro:
            return min(dentro)[1]
        # Lo stesso paesino può avere nomi e coordinate un po' diversi in due fonti: entro 1,5 km è lo stesso.
        vicina = min(self.piccole.vicini(lat, lon, 1.5), default=None, key=lambda x: x[0])
        if vicina:
            return vicina[1]
        ident = f"s{lat:.3f}_{lon:.3f}"
        # Vicino a un confine la città più vicina può essere dell'altro stato: si preferisce il paese della fonte.
        vicine = sorted(self.griglia.vicini(lat, lon, 80), key=lambda x: x[0]) or [(0, {"paese": "??"})]
        grande = next((x for x in vicine if x[1]["paese"] == paese and x[0] < 4 * vicine[0][0]), vicine[0])
        self.voci[ident] = {"id": ident, "nome": nome.title() if nome.isupper() else nome, "lat": lat, "lon": lon,
                            "paese": grande[1]["paese"], "pop": 0}
        self.piccole.aggiungi(lat, lon, ident)
        return ident
