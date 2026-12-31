"""Legge un file GTFS e ne tiene solo i treni, nel periodo di prova.

GTFS è il formato standard degli orari: un file zip con alcune tabelle di testo.
Il risultato è un file piccolo in dati_scaricati/estratti/, così le prove successive sono veloci.
"""
import csv
import io
import json
import math
import zipfile
from collections import Counter, defaultdict
from datetime import date, timedelta
from pathlib import Path

VERSIONE = 4  # cambiala quando cambia il contenuto degli estratti
GIORNI = 28
SETTIMANA = "monday tuesday wednesday thursday friday saturday sunday".split()
# Tipi di treno del GTFS, base ed estesi. Fuori: bus (3, 7xx, 2xx), metro, tram, funicolari, navette d'auto (104).
NOMI_TIPI = {2: "treno", 100: "treno", 101: "alta velocità", 102: "lunga percorrenza", 103: "interregionale",
             105: "notturno", 106: "regionale", 107: "turistico", 108: "navetta", 109: "suburbano",
             110: "sostitutivo", 111: "speciale", 114: "lunga percorrenza", 117: "aggiuntivo"}
TRENI = set(NOMI_TIPI) - {110}


def righe(z, nome):
    trovato = next((n for n in z.namelist() if n.split("/")[-1] == nome), None)
    if trovato is None:
        return iter(())
    lettore = csv.DictReader(io.TextIOWrapper(z.open(trovato), encoding="utf-8-sig", errors="replace", newline=""))
    lettore.fieldnames = [c.strip() for c in lettore.fieldnames or []]  # Renfe mette spazi nelle intestazioni
    return ({c: (v or "").strip() for c, v in r.items() if isinstance(c, str)} for r in lettore)


def data(testo):
    testo = testo.strip()
    return date(int(testo[:4]), int(testo[4:6]), int(testo[6:8]))


def minuti(testo):
    """'26:30:00' > 1590. Oltre le 24 vuol dire il giorno dopo. Vuoto se manca."""
    parti = (testo or "").strip().split(":")
    if len(parti) < 2:
        return None
    return int(parti[0]) * 60 + int(parti[1])


def numero(testo):
    try:
        return round(float(testo), 5)
    except (TypeError, ValueError):
        return None


def calendario(z, inizio):
    """{servizio: maschera dei 28 giorni}, più il primo e l'ultimo giorno coperti dal file."""
    periodi, eccezioni = [], []
    for r in righe(z, "calendar.txt"):
        giorni = [r[g].strip() == "1" for g in SETTIMANA]
        if any(giorni):
            periodi.append((r["service_id"], giorni, data(r["start_date"]), data(r["end_date"])))
    for r in righe(z, "calendar_dates.txt"):
        eccezioni.append((r["service_id"], data(r["date"]), r["exception_type"].strip() == "1"))
    estremi = [p[2] for p in periodi] + [p[3] for p in periodi] + [e[1] for e in eccezioni if e[2]]
    if not estremi:
        return {}, None, None, inizio
    primo, ultimo = min(estremi), max(estremi)

    def maschere(da):
        m = defaultdict(int)
        for servizio, giorni, dal, al in periodi:
            for i in range(GIORNI):
                g = da + timedelta(i)
                if dal <= g <= al and giorni[g.weekday()]:
                    m[servizio] |= 1 << i
        for servizio, g, aggiunto in eccezioni:
            i = (g - da).days
            if 0 <= i < GIORNI:
                m[servizio] = m[servizio] | 1 << i if aggiunto else m[servizio] & ~(1 << i)
        return {s: v for s, v in m.items() if v}

    # Se il file non arriva alla fine del periodo di prova, si usano le sue ultime 4 settimane
    # allineate al lunedì: meglio un periodo diverso, dichiarato, che un periodo monco.
    da = inizio
    if ultimo < inizio + timedelta(GIORNI - 1) or primo > inizio:
        da = max(primo, ultimo - timedelta(GIORNI - 1)) if ultimo < inizio + timedelta(GIORNI - 1) else primo
        da -= timedelta(da.weekday())
    return maschere(da), primo, ultimo, da


def _orari(z, corse):
    """Le righe di stop_times.txt, con la posizione delle colonne."""
    nome = next(n for n in z.namelist() if n.split("/")[-1] == "stop_times.txt")
    testo = io.TextIOWrapper(z.open(nome), encoding="utf-8-sig", errors="replace", newline="")
    col = {c.strip(): i for i, c in enumerate(next(csv.reader([next(testo)])))}
    # I file nazionali hanno decine di milioni di righe di bus: si scartano prima di leggerle per intero.
    # Non si può fare se l'identificativo stesso contiene virgole o virgolette, come in Estonia.
    if col["trip_id"] == 0 and not any("," in v or '"' in v for v in corse):
        testo = (riga for riga in testo if riga.partition(",")[0].strip('"') in corse)
    return csv.reader(testo), col


def _estese(z, corse, minima):
    """Solo le corse che si allontanano di almeno `minima` km: gli autobus di città riempirebbero la memoria."""
    dove = {r["stop_id"]: (numero(r["stop_lat"]), numero(r["stop_lon"])) for r in righe(z, "stops.txt")}
    lettore, col = _orari(z, corse)
    iv, ist = col["trip_id"], col["stop_id"]
    limiti = {}
    for r in lettore:
        lat, lon = dove.get(r[ist], (None, None)) if r and r[iv] in corse else (None, None)
        if lat is None or lon is None or (abs(lat) < 1 and abs(lon) < 1):
            continue
        x = limiti.get(r[iv])
        if x is None:
            limiti[r[iv]] = [lat, lat, lon, lon]
        else:
            if lat < x[0]:
                x[0] = lat
            elif lat > x[1]:
                x[1] = lat
            if lon < x[2]:
                x[2] = lon
            elif lon > x[3]:
                x[3] = lon
    return {v: corse[v] for v, (s, n, o, e) in limiti.items()
            if math.hypot((n - s) * 111.2, (e - o) * 111.2 * math.cos(math.radians((n + s) / 2))) >= minima}


def leggi(id_fonte, percorso, uscita, inizio, tipi=TRENI, estensione=None):
    z = zipfile.ZipFile(percorso)
    conti = Counter()
    servizi, primo, ultimo, da = calendario(z, inizio)

    aziende = {r.get("agency_id") or "": (r["agency_name"], r["agency_timezone"]) for r in righe(z, "agency.txt")}
    unica = next(iter(aziende.values())) if aziende else ("", "")
    linee = {}
    for r in righe(z, "routes.txt"):
        tipo = int(r["route_type"] or -1)
        if tipo not in tipi:
            conti["linee non treno"] += 1
            continue
        azienda = aziende.get(r.get("agency_id") or "", unica)
        linee[r["route_id"]] = [tipo, (r.get("route_short_name") or "").strip(),
                                (r.get("route_long_name") or "").strip(), azienda[0], azienda[1]]

    corse = {}
    for r in righe(z, "trips.txt"):
        if r["route_id"] not in linee:
            continue
        if r["service_id"] not in servizi:
            conti["corse fuori periodo"] += 1
            continue
        destinazione = (r.get("trip_headsign") or "").strip()
        num = (r.get("trip_short_name") or "").strip() or (destinazione if destinazione.isdigit() else "")
        corse[r["trip_id"]] = [r["route_id"], num,
                               servizi[r["service_id"]]]

    if estensione:
        corse = _estese(z, corse, estensione)
    fermate = defaultdict(list)
    lettore, col = _orari(z, corse)
    iv, ia, ip, ist, iseq = (col[c] for c in ("trip_id", "arrival_time", "departure_time", "stop_id", "stop_sequence"))
    isali, iscendi = col.get("pickup_type"), col.get("drop_off_type")
    if id_fonte == "es-renfe":  # Renfe riempie i campi di spazi; per gli altri il controllo sarebbe solo lento
        lettore = ([v.strip() for v in r] for r in lettore)
    for r in lettore:
        if r and r[iv] in corse:
            a, p = minuti(r[ia]), minuti(r[ip])
            fermate[r[iv]].append((int(r[iseq]), r[ist], a if a is not None else p, p if p is not None else a,
                                   int(isali is None or r[isali] != "1"), int(iscendi is None or r[iscendi] != "1")))

    usate = {f[1] for elenco in fermate.values() for f in elenco}
    tutte = {}
    for r in righe(z, "stops.txt"):
        tutte[r["stop_id"]] = (r["stop_name"], numero(r["stop_lat"]), numero(r["stop_lon"]), r.get("parent_station") or "")
    stazioni, codice = {}, {}
    for s in usate:
        madre = tutte[s][3] if s in tutte else ""
        capo = madre if madre in tutte else s
        codice[s] = capo
        n, lat, lon, _ = tutte.get(capo, (capo, None, None, ""))
        if lat is None or (abs(lat) < 1 and abs(lon) < 1):
            conti["stazioni senza coordinate"] += 1
            lat = lon = None
        stazioni[capo] = [n, lat, lon]

    # Corse uguali in giorni diversi diventano una sola, con i giorni sommati.
    uniche, chiave_di = {}, {}
    for viaggio, elenco in fermate.items():
        elenco.sort()
        linea, num, maschera = corse[viaggio]
        # SNCF scrive il servizio nel codice della fermata: "StopPoint:OCETGV INOUI-87686006"
        servizio = ""
        if elenco[0][1].startswith("StopPoint:OCE"):
            servizio = elenco[0][1][13:].rpartition("-")[0]
        passi = tuple((codice[f[1]], *f[2:]) for f in elenco)
        if len(passi) < 2:
            continue
        conti["corse"] += 1
        conti["corse oltre le 24"] += any((p[2] or 0) >= 1440 for p in passi)
        conti["corse con fermate a senso unico"] += any(
            (not p[3] and i < len(passi) - 1) or (not p[4] and i > 0) for i, p in enumerate(passi))
        conti["fermate senza orario"] += sum(p[1] is None for p in passi)
        chiave = (linea, num, passi, servizio)
        uniche[chiave] = uniche.get(chiave, 0) | maschera
        chiave_di[viaggio] = chiave
    posto = {k: i for i, k in enumerate(uniche)}
    prosegue = defaultdict(int)
    for r in righe(z, "transfers.txt"):
        # Tipo 4: chi e' a bordo resta seduto, il treno prosegue come un'altra corsa, magari con un altro numero.
        a, b = chiave_di.get(r.get("from_trip_id")), chiave_di.get(r.get("to_trip_id"))
        if r.get("transfer_type") == "4" and a and b and a != b:
            giorni = servizi.get(r["service_id"], 0) if r.get("service_id") else (1 << GIORNI) - 1
            prosegue[posto[a], posto[b]] |= giorni & corse[r["from_trip_id"]][2]
    risultato = {
        "versione": VERSIONE, "id": id_fonte, "inizio_chiesto": inizio.isoformat(),
        **({"estensione": estensione} if estensione else {}), "inizio": da.isoformat(),
        "dal": primo and primo.isoformat(), "al": ultimo and ultimo.isoformat(),
        "conti": dict(conti), "stazioni": stazioni, "linee": linee,
        "corse": [[k[0], k[1], m, k[2], k[3]] for k, m in uniche.items()],
        "prosegue": [[a, b, m] for (a, b), m in prosegue.items() if m],
    }
    provvisorio = Path(uscita).with_suffix(".parziale")
    provvisorio.write_text(json.dumps(risultato, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    provvisorio.replace(uscita)
    return f"{id_fonte:14} {len(uniche):6} corse {len(stazioni):6} stazioni, dal {primo} al {ultimo}, usato da {da}"
