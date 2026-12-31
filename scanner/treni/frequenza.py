"""Ogni quanto passa un collegamento, contando solo i giorni che la fonte copre davvero.

Alcuni file finiscono prima delle quattro settimane: Renfe ne ha due. Contando i giorni vuoti come "non passa",
un treno quotidiano risultava a giorni alterni.
"""
from .leggi_gtfs import GIORNI

SETTIMANE = GIORNI // 7
QUOTA_COPERTA = 0.25  # un giorno e' coperto se ha almeno un quarto delle corse del suo miglior giorno uguale
MINIMO_COPERTI = 10  # con meno giorni si sa che la corsa c'e', non ogni quanto passa


def giorni_coperti(estratto):
    """Maschera dei giorni in cui il file ha davvero l'orario. Ogni giorno si confronta con gli stessi giorni della settimana."""
    corse = [0] * GIORNI
    for _, _, maschera, *_ in estratto["corse"]:
        for i in range(GIORNI):
            corse[i] += maschera >> i & 1
    migliori = [max(corse[g::7]) for g in range(7)]
    buoni = [i for i in range(GIORNI) if corse[i] and corse[i] >= QUOTA_COPERTA * migliori[i % 7]]
    # Un giorno in cui non parte mai nulla, dentro il periodo coperto, e' uno zero vero: VD Express non viaggia ogni giorno.
    buoni += [i for i in range(GIORNI) if buoni and not migliori[i % 7] and buoni[0] < i < buoni[-1]]
    return sum(1 << i for i in buoni)


def _stima(maschera, coperti, minimo):
    """Giorni su 28, riportati a quattro settimane. Vuoto se la fonte copre troppo poco."""
    if coperti.bit_count() < minimo:
        return None
    totale = 0
    for g in range(7):
        giorni = [i for i in range(g, GIORNI, 7) if coperti >> i & 1]
        if not giorni:
            return None
        totale += SETTIMANE * sum(maschera >> i & 1 for i in giorni) / len(giorni)
    return max(1, round(totale))


def giorni_su_28(corse, coperti, a_tratti=()):
    """corse: [(maschera, fonti)]. Vale la fonte che ne vede di piu'. Vuoto se nessuna copre abbastanza.

    a_tratti: fonti che pubblicano ogni linea per un periodo suo. Li' i giorni dopo l'ultima corsa non contano.
    """
    corse, stime, intere = list(corse), [], 0
    for fonte in {f for _, fonti in corse for f in fonti}:
        maschera = 0
        for m, fonti in corse:
            maschera |= m if fonte in fonti else 0
        buoni, minimo = coperti[fonte], MINIMO_COPERTI
        if buoni.bit_count() == GIORNI and fonte not in a_tratti:
            intere |= maschera
        if fonte in a_tratti:
            buoni &= (1 << -(-maschera.bit_length() // 7) * 7) - 1
            minimo = 7
        stime.append(_stima(maschera, buoni, minimo))
    return max([s for s in stime if s] + ([intere.bit_count()] if intere else []), default=None)
