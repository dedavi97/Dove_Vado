"""Prepara lo sfondo della mappa: confini dei paesi e nomi di paesi e citta', da Natural Earth (pubblico dominio).

Si lancia di rado: i risultati sito/mondo.json e sito/nomi.json stanno nel repo. Dettaglio pieno nella zona delle rotte,
coordinate piu' grezze nel resto del mondo per tenere leggero il file.
"""
import json
import urllib.request
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
USCITA = RADICE / "sito" / "mondo.json"
USCITA_NOMI = RADICE / "sito" / "nomi.json"
BASE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/"
URL_PAESI = BASE + "ne_50m_admin_0_countries.geojson"
URL_CITTA = BASE + "ne_10m_populated_places.geojson"
# Nomi troppo lunghi, o italiani ma caduti in disuso (Candia): si scrive quello che si legge nella lista del sito.
NOMI_BREVI = {
    "baliato di Jersey": "Jersey", "Principato di Monaco": "Monaco", "Klagenfurt am Wörthersee": "Klagenfurt",
    "Cherbourg-Octeville": "Cherbourg", "comune di Hamar": "Hamar",
    "Friburgo": "Friburgo (Svizzera)", "Magnesia": "Manisa", "Costanza": "Constanța", "Seghedino": "Szeged",
    "Candia": "Heraklion", "Coo": "Kos", "Chio": "Chios", "Adalia": "Antalya", "Antiochia": "Antakya", "Pafo": "Paphos",
    "Volo": "Volos", "Calamata": "Kalamata", "Giannina": "Ioannina", "Trebisonda": "Trabzon", "Sinope": "Sinop", "Zara": "Zadar",
    "Alessandropoli": "Alexandroupolis", "Sinferopoli": "Simferopol", "Santiago di Compostela": "Santiago de Compostela",
    "Newcastle upon Tyne": "Newcastle", "Las Palmas de Gran Canaria": "Las Palmas", "Città di San Marino": "San Marino",
    "Gyandzha": "Gäncä", "Charkiv": "Kharkiv", "Shannon Town": "Shannon", "Londonderry/Derry": "Derry",
}
# Lat e lon della zona delle rotte, con un po' di margine: sud, ovest, nord, est.
SUD, OVEST, NORD, EST = 20, -40, 82, 80
DECIMALI_ZONA = 2
DECIMALI_RESTO = 1

# Paesi grandi come una citta': il nome del paese compare solo da vicino, o coprirebbe quelli intorno.
PAESI_CITTA = {"Città del Vaticano", "San Marino", "Monaco"}
ZOOM_PAESI_CITTA = 9


def tocca_la_zona(anello):
    lon = [p[0] for p in anello]
    lat = [p[1] for p in anello]
    return max(lon) >= OVEST and min(lon) <= EST and max(lat) >= SUD and min(lat) <= NORD


def semplifica(anello, decimali):
    """Arrotonda le coordinate e toglie i punti ripetuti."""
    punti = []
    for lon, lat, *_ in anello:
        punto = [round(lon, decimali), round(lat, decimali)]
        if not punti or punti[-1] != punto:
            punti.append(punto)
    return punti


def riduci(geojson):
    poligoni = []
    for paese in geojson["features"]:
        geometria = paese["geometry"]
        gruppi = geometria["coordinates"] if geometria["type"] == "MultiPolygon" else [geometria["coordinates"]]
        for gruppo in gruppi:
            decimali = DECIMALI_ZONA if tocca_la_zona(gruppo[0]) else DECIMALI_RESTO
            anelli = [a for a in (semplifica(anello, decimali) for anello in gruppo) if len(a) >= 4]
            if anelli:
                poligoni.append(anelli)
    return {"type": "Feature", "properties": {}, "geometry": {"type": "MultiPolygon", "coordinates": poligoni}}


def nome_breve(proprieta):
    if proprieta["NAME"] in ("Augsburg", "Dubrovnik"):
        return proprieta["NAME"]  # in italiano sarebbero Augusta e Ragusa, come due citta' siciliane
    nome = proprieta["NAME_IT"] or proprieta["NAME"]
    return NOMI_BREVI.get(nome, nome)


def raccogli_nomi(paesi, citta):
    """Paesi: [nome, lat, lon, zoom minimo, zoom massimo]. Citta': [nome, lat, lon, zoom minimo], dalla piu' importante."""
    righe_paesi = [[nome_breve(p), round(p["LABEL_Y"], 2), round(p["LABEL_X"], 2), 
                    ZOOM_PAESI_CITTA if nome_breve(p) in PAESI_CITTA else p["MIN_LABEL"], p["MAX_LABEL"]]
                   for p in (f["properties"] for f in paesi["features"])]
    nella_zona = [p for p in (f["properties"] for f in citta["features"])
                  if SUD <= p["LATITUDE"] <= NORD and OVEST <= p["LONGITUDE"] <= EST]
    nella_zona.sort(key=lambda p: (p["MIN_ZOOM"], -p["POP_MAX"], p["NAME"]))
    righe_citta = [[nome_breve(p), round(p["LATITUDE"], 2), round(p["LONGITUDE"], 2), p["MIN_ZOOM"]] for p in nella_zona]
    return {"paesi": sorted(righe_paesi, key=lambda r: (r[3], r[0])), "citta": righe_citta}


def scarica(url):
    richiesta = urllib.request.Request(url, headers={"User-Agent": "Dove_Volo (https://github.com/dedavi97/Dove_Volo)"})
    with urllib.request.urlopen(richiesta, timeout=120) as risposta:
        return json.load(risposta)


def main():
    paesi = scarica(URL_PAESI)
    risultato = riduci(paesi)
    USCITA.write_text(json.dumps(risultato, separators=(",", ":")), encoding="utf-8", newline="\n")
    print(f"Scritto {USCITA}: {len(risultato['geometry']['coordinates'])} poligoni, "
          f"{USCITA.stat().st_size / 1000:.0f} KB")
    nomi = raccogli_nomi(paesi, scarica(URL_CITTA))
    USCITA_NOMI.write_text(json.dumps(nomi, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
    print(f"Scritto {USCITA_NOMI}: {len(nomi['paesi'])} paesi, {len(nomi['citta'])} citta', "
          f"{USCITA_NOMI.stat().st_size / 1000:.0f} KB")


if __name__ == "__main__":
    main()
