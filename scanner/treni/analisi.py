"""Dai treni estratti ricava le coppie di città collegate senza cambiare."""
import re
from collections import Counter, defaultdict

from .luoghi import km

# In inverno: differenza da UTC in minuti. Il periodo di prova è tutto in orario invernale.
FUSI = {"UTC": 0, "Europe/London": 0, "Europe/Lisbon": 0, "Europe/Dublin": 0, "Europe/Istanbul": 180,
        "Asia/Tbilisi": 240, "Asia/Yerevan": 240, "Europe/Minsk": 180}
ORIENTALI = "Sofia Bucharest Athens Helsinki Tallinn Riga Vilnius Kyiv Chisinau".split()
FUSI.update({f"Europe/{c}": 120 for c in ORIENTALI})

SIGLE = re.compile(
    r"^(ICE|ICN|ICD|ICL|ICS|IC|ECE|ECD|EC|EN|NJ|RJX|RJ|TGV|OUIGO|INTERCITES|LYRIA|AVE|AVLO|INTERCITY|INTERNACIONAL|TRENHOTEL|"
    r"EUROMED|ALVIA|EIC|EIP|TLK|MP|FLX|SC|LEO|LE|WS|WB|ES|THA|EUROSTAR|EUROCITY|NIGHTJET|GOVOLTA|AP|FR|FA|FB|EXP|SYLT|EX|"
    r"IR|IR-N|MV|RX|RRR|ITALO|RAILJET|EURONIGHT|EXPRESS|INTERNATI|МБВ|БВ|ЕВ|NACHTTREIN)(?![A-Z])", re.I)
SUBURBANI = re.compile(r"^S-?\d")


def e_lunga(fonte, linea, num, servizio, km_tot, soste):
    """Alta velocità, intercity, internazionali e notturni. Dove la fonte non lo dice, decide la forma del viaggio."""
    tipo, sigla, *_ = linea
    if servizio:  # Francia: il servizio è scritto e affidabile
        return "TER" not in servizio
    if tipo in (101, 102, 105):
        return True
    if tipo == 103:
        return sigla != "P"  # in Belgio "P" sono i treni dei pendolari
    if tipo == 109 or SUBURBANI.match(sigla):
        return False
    if SIGLE.match(sigla) or SIGLE.match(num):
        return True
    return km_tot >= 150 and km_tot / max(1, soste - 1) >= 15


def corse_pronte(estratto, citta_di, centro_di):
    """Corse con orari in UTC, città e km progressivi. Una fermata: [città, arriva, parte, sale, scende, km, distanza dal centro]."""
    fonte, stazioni = estratto["id"], estratto["stazioni"]
    prosegue = defaultdict(dict)
    for a, b, giorni in estratto.get("prosegue", ()):
        prosegue[a][fonte, b] = giorni
    for posto, (linea, num, maschera, passi, servizio) in enumerate(estratto["corse"]):
        dati = estratto["linee"][linea]
        if servizio.startswith(("Car", "Navette")):  # autobus segnati come treni nel file SNCF
            yield None
            continue
        fuso = FUSI.get(dati[4], 60)
        fermate, progressivo, prima = [], 0.0, None
        for s, arriva, parte, sale, scende in passi:
            _, lat, lon = stazioni[s]
            if lat is not None:
                if prima:
                    progressivo += km(*prima, lat, lon)
                prima = (lat, lon)
            fermate.append([citta_di.get((fonte, s)), arriva and arriva - fuso, parte and parte - fuso, sale, scende,
                            progressivo if lat is not None else None, centro_di.get((fonte, s), 99)])
        yield {"fonte": fonte, "num": num, "sigla": dati[1] or servizio, "azienda": dati[3], "maschera": maschera,
               "id": (fonte, posto), "prosegue": prosegue.get(posto, {}), "fermate": fermate, "km": progressivo,
               "lunga": e_lunga(fonte, dati, num, servizio, progressivo, len(passi))}


def coppie_di(corsa, tieni=None):
    """Tutte le (partenza, arrivo) che si possono davvero comprare su un treno.

    Se un treno ferma più volte nella stessa città vale la stazione più centrale dove si può salire (o scendere):
    Amsterdam Centraal, non Schiphol.
    """
    f = corsa["fermate"]
    sali, scendi = {}, {}
    for i, x in enumerate(f):
        c = x[0]
        if c is None or tieni is not None and not corsa["lunga"] and c not in tieni:
            continue
        for si_puo, scelte in ((x[3], sali), (x[4], scendi)):
            if si_puo and (c not in scelte or x[6] < f[scelte[c]][6]):
                scelte[c] = i
    for da, i in sali.items():
        if i == len(f) - 1:
            continue
        for a, j in scendi.items():
            if a == da or j <= i:
                continue
            parte, arriva = f[i][2], f[j][1]
            durata = arriva - parte if parte is not None and arriva is not None else None
            if durata is not None and durata <= 0:
                durata = None  # orario sbagliato nella fonte: vuoto, mai zero
            lungo = f[j][5] - f[i][5] if f[j][5] is not None and f[i][5] is not None else None
            yield da, a, parte, durata, lungo


def cifre(testo):
    trovate = re.findall(r"\d{2,}", testo or "")
    return trovate[-1].lstrip("0") if trovate else ""


def _stesso_treno(a, b, i, spost):
    """A finisce dove B passa (fermata i di B, orari di B spostati di `spost` minuti). Sono lo stesso treno?

    Prudenza: un collegamento inventato è peggio di uno perso.
    """
    fine, f = a["fermate"][-1], b["fermate"][i]
    na, nb = cifre(a["num"]), cifre(b["num"])
    if a["fonte"] == b["fonte"]:  # ÖBB spezza i suoi treni al Brennero e a Tarvisio, con lo stesso numero
        return "numero" if i == 0 and len(na) >= 2 and a["num"] == b["num"] else None
    if na and nb:
        return "numero" if na == nb and len(na) >= 2 else None
    # Senza numeri servono arrivo e almeno due fermate precedenti con la stessa ora, al minuto.
    if i < 2 or f[1] is None or abs(f[1] + spost - fine[1]) > 1:
        return None
    ore = {(h[0], h[2] + spost) for h in b["fermate"][:i] if h[0] and h[2] is not None}
    uguali = [g[0] for g in a["fermate"][:-1] if g[0] and g[2] is not None and any((g[0], g[2] + d) in ore for d in (-1, 0, 1))]
    # Dentro una citta' sola non basta: a Copenaghen due treni opposti si incrociano agli stessi minuti in piu' stazioni.
    return "orario" if len(uguali) >= 2 and set(uguali) - {fine[0]} else None


SOSTA = 30  # minuti al confine
SOSTA_STESSO_TRENO = 60  # stessa fonte e stesso numero, o proseguimento dichiarato: a Tarvisio alcuni Venezia-Vienna fermano 36 minuti


def ricuci(corse, giri=3):
    """Unisce i treni spezzati al confine. Restituisce le corse intere in più, a catena fino a tre volte."""
    passaggi = defaultdict(list)
    for c in corse:
        if c["lunga"]:
            for i, f in enumerate(c["fermate"][:-1]):
                if f[0] and f[2] is not None:
                    passaggi[f[0], f[2] % 1440 // 30].append((c, i))
    tutte, viste = [], set()
    attuali = [c for c in corse if c["lunga"]]
    for _ in range(giri):
        nuove = []
        for a in attuali:
            fine = a["fermate"][-1]
            if fine[0] is None or fine[1] is None:
                continue
            citta_a = {f[0] for f in a["fermate"]}
            casella = fine[1] % 1440 // 30
            for b, i in [x for k in range(3) for x in passaggi.get((fine[0], (casella + k) % 48), ())]:
                f = b["fermate"][i]
                giorni = round((fine[1] - f[2]) / 1440)
                spost = giorni * 1440
                dichiarato = a.get("prosegue", {}).get(b.get("id"), 0) if i == 0 else 0  # lo dice la fonte
                stesso = a["fonte"] == b["fonte"] and a["num"] == b["num"]
                sosta = SOSTA_STESSO_TRENO if dichiarato or stesso else SOSTA
                if not 0 <= f[2] + spost - fine[1] <= sosta or b is a:
                    continue
                resto = b["fermate"][i + 1:]
                if any(x[0] in citta_a for x in resto) and a["fonte"] == b["fonte"] or all(x[0] in citta_a for x in resto):
                    continue
                maschera = a["maschera"] & (b["maschera"] >> -giorni if giorni < 0 else b["maschera"] << giorni)
                prova = maschera and _stesso_treno(a, b, i, spost)
                if not prova and maschera & dichiarato:
                    maschera, prova = maschera & dichiarato, "dichiarato"
                if not prova:
                    continue
                chiave = (tuple(x[0] for x in a["fermate"]), tuple(x[0] for x in resto), fine[1] % 1440, maschera)
                if chiave in viste:
                    continue
                viste.add(chiave)
                unite = [list(x) for x in a["fermate"]]
                unite[-1][2], unite[-1][3] = f[2] + spost, f[3]
                for x in resto:
                    unite.append([x[0], None if x[1] is None else x[1] + spost, None if x[2] is None else x[2] + spost, x[3], x[4],
                                  None if None in (x[5], f[5], fine[5]) else fine[5] + x[5] - f[5], x[6]])
                # Resta la fonte di B: la catena continua da lì.
                nuove.append({**a, "fonte": b["fonte"], "num": b["num"], "maschera": maschera, "fermate": unite,
                              "id": b.get("id"), "prosegue": b.get("prosegue", {}),
                              "km": unite[-1][5] or 0, "prova": prova, "pezzi": a.get("pezzi", (a["fonte"],)) + (b["fonte"],)})
        tutte += nuove
        attuali = nuove
    return tutte


def raccogli(corse, tieni=None, vietata=None):
    """{(da, a): {ora di partenza: [durata, giorni, km, fonte, sigla, azienda]}}. Lo stesso treno in due fonti conta una volta.

    vietata(corsa, da, a): vero se quella tratta non si puo' comprare su quella corsa.
    """
    coppie = defaultdict(dict)
    for c in corse:
        for da, a, parte, durata, lungo in coppie_di(c, tieni):
            if vietata and vietata(c, da, a):
                continue
            ora = (parte % 1440) // 5 if parte is not None else -1
            gia = coppie[da, a]
            # Due orologi di due fonti possono cadere in caselle vicine
            ora = next((o for o in (ora, ora - 1, ora + 1) if o in gia and durata and gia[o][0] and abs(gia[o][0] - durata) <= 10), ora)
            if ora in gia:
                gia[ora][1] |= c["maschera"]
                gia[ora][3].update(c.get("pezzi", (c["fonte"],)))
                if gia[ora][0] is None:
                    gia[ora][0] = durata
            else:
                gia[ora] = [durata, c["maschera"], lungo, set(c.get("pezzi", (c["fonte"],))), c["sigla"], c["azienda"], c["lunga"]]
    return coppie
