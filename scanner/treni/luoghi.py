"""Dice a quale citta' appartiene una stazione.

Le citta' vengono da GeoNames (oltre 15.000 abitanti) e hanno gli stessi codici della sezione `citta` del file dei voli.
Una citta' grande ha un raggio piu' ampio e assorbe i comuni attaccati: Torino circa 7,5 km, Parigi circa 11.
"""
import csv
import io
import math
import zipfile
from collections import defaultdict

RAGGIO_AEROPORTO = 3.0  # una stazione cosi' vicina a un aeroporto, e fuori dalle citta', e' la sua stazione
RAGGIO_DENTRO_AEROPORTO = 1.5  # qui e' la sua stazione anche se il comune accanto arriva fin li'
RAGGIO_CENTRO_PICCOLO = 10.0  # per i centri senza una citta' da 15.000 abitanti ma con un aeroporto
RAGGIO_STESSO_PAESE = 1.5


def km(a, b, c, d):
    p = math.pi / 180
    h = math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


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


def _da_geonames(percorso):
    with zipfile.ZipFile(percorso) as z:
        testo = io.TextIOWrapper(z.open("cities15000.txt"), encoding="utf-8")
        for r in csv.reader(testo, delimiter="\t", quoting=csv.QUOTE_NONE):
            lat, lon = float(r[4]), float(r[5])
            if r[7] in ("PPLX", "PPLH", "PPLQ", "PPLW") or not (27 < lat < 72 and -32 < lon < 62):
                continue
            yield {"id": f"g{r[0]}", "nome": r[1], "paese": r[8], "lat": lat, "lon": lon, "abitanti": int(r[14])}


class Luoghi:
    def __init__(self, geonames, dati_voli):
        con_aeroporto = dati_voli["citta"]
        self.voci, self.griglia, self.piccole, self.con_aeroporto = {}, Griglia(), Griglia(), set(con_aeroporto)
        for v in sorted(_da_geonames(geonames), key=lambda v: -v["abitanti"]):
            assorbita = any(d < g["raggio"] and g["abitanti"] > 5 * v["abitanti"] and g["paese"] == v["paese"]
                            for d, g in self.griglia.vicini(v["lat"], v["lon"], 30))
            if assorbita and v["id"] not in con_aeroporto:
                continue
            v["raggio"] = 1 + 0.007 * math.sqrt(v["abitanti"])
            self.voci[v["id"]] = v
            self.griglia.aggiungi(v["lat"], v["lon"], v)
        self.aeroporti, self.centri_piccoli = Griglia(), Griglia()
        for ident, c in con_aeroporto.items():
            voce = self.voci.setdefault(ident, {"id": ident, "abitanti": 0, **{k: c[k] for k in ("paese", "lat", "lon")}})
            voce["nome"] = c["nome"]
            for codice in c["aeroporti"]:
                a = dati_voli["aeroporti"][codice]
                if voce["abitanti"] == 0:
                    self.centri_piccoli.aggiungi(a["lat"], a["lon"], ident)
        for codice, a in dati_voli["aeroporti"].items():
            di = [i for i, c in con_aeroporto.items() if codice in c["aeroporti"]]
            if all(self.voci[i]["abitanti"] for i in di):
                self.aeroporti.aggiungi(a["lat"], a["lon"], (codice, a, di))

    def di_stazione(self, nome, lat, lon, paese=None):
        """Codice della citta'. Lontano da tutte, la stazione fa citta' da sola.

        La stazione di un aeroporto fuori citta' e' un luogo a parte ("x" + IATA): contarla come Parigi
        darebbe a Parigi i treni, piu' brevi, che partono da Charles de Gaulle.
        """
        dentro = [(d / c["raggio"], c["id"]) for d, c in self.griglia.vicini(lat, lon, 25) if d <= c["raggio"]]
        presso = min(self.aeroporti.vicini(lat, lon, RAGGIO_AEROPORTO), key=lambda x: x[0], default=None)
        if presso and (not dentro or presso[0] <= RAGGIO_DENTRO_AEROPORTO and min(dentro)[1] not in presso[1][2]):
            codice, a, _ = presso[1]
            ident = f"x{codice}"
            self.voci.setdefault(ident, {"id": ident, "nome": a["nome"], "paese": a["paese"], "lat": a["lat"], "lon": a["lon"],
                                         "abitanti": 0, "aeroporto": codice})
            return ident
        if dentro:
            return min(dentro)[1]
        centro = min(self.centri_piccoli.vicini(lat, lon, RAGGIO_CENTRO_PICCOLO), default=None)
        if centro:
            return centro[1]
        # Lo stesso paesino puo' avere nomi e coordinate un po' diversi in due fonti.
        vicina = min(self.piccole.vicini(lat, lon, RAGGIO_STESSO_PAESE), default=None)
        if vicina:
            return vicina[1]
        ident = f"s{lat:.3f}_{lon:.3f}"
        self.voci[ident] = {"id": ident, "nome": nome, "lat": lat, "lon": lon, "paese": paese, "abitanti": 0}
        self.piccole.aggiungi(lat, lon, ident)
        return ident

    def da_mostrare(self, ident):
        """Fuori i centri sotto i 15.000 abitanti senza aeroporto (scelta di Davide, in prova)."""
        return ident[0] == "x" or ident in self.con_aeroporto or self.voci[ident]["abitanti"] > 0
