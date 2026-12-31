"""Riepilogo dei treni: cosa cambia rispetto al file precedente."""
from collections import Counter

from .file_treni import TIPO_AUTOBUS, TIPO_TRAGHETTI

MAX_ESEMPI = 10
CALO_FORTE = 0.7


def _coppie(dati):
    return {(da, r[0]): r for da, mete in dati["mete"].items() for r in mete} if dati else {}


def _per_fonte(dati):
    return Counter(dati["fonti"][i]["nome"] for mete in dati["mete"].values() for r in mete for i in r[5])


def riepilogo(precedente, nuovi, avvisi):
    """Il testo da mostrare a Davide prima della domanda."""
    dopo = _coppie(nuovi)
    nome = {TIPO_AUTOBUS: "Autobus", TIPO_TRAGHETTI: "Traghetti"}.get(nuovi["tipo"], "Treni")
    righe = [f"{nome}: {len(nuovi['citta'])} citta', {len(dopo)} collegamenti diretti, {len(nuovi['fonti'])} fonti",
             "Paesi: " + ", ".join(f"{stato} {n}" for stato, n in Counter(nuovi["copertura"].values()).most_common())]
    if precedente is None:
        righe.append(f"Primo file ({nome}): non c'e' un file precedente da confrontare.")
    else:
        prima = _coppie(precedente)
        citta = {**precedente["citta"], **nuovi["citta"]}
        # Gli esempi partono dai collegamenti tra citta' grandi: sono quelli da guardare.
        peso = lambda k: -min(citta[x]["abitanti"] or 0 for x in k)  # noqa: E731
        nuove, sparite = sorted(dopo.keys() - prima.keys(), key=peso), sorted(prima.keys() - dopo.keys(), key=peso)
        righe.append(f"Rispetto al {precedente['aggiornato']}: {len(nuove)} collegamenti nuovi, {len(sparite)} spariti")
        for cosa, elenco in (("nuovi", nuove), ("spariti", sparite)):
            if elenco:
                esempi = ", ".join(f"{citta[a]['nome']}>{citta[b]['nome']}" for a, b in elenco[:MAX_ESEMPI])
                righe.append(f"  {cosa}: {esempi}" + (f" e altri {len(elenco) - MAX_ESEMPI}" if len(elenco) > MAX_ESEMPI else ""))
        ora = _per_fonte(nuovi)
        for fonte, quanti in _per_fonte(precedente).items():
            if ora[fonte] < quanti * CALO_FORTE:
                righe.append(f"ATTENZIONE: {fonte} scende da {quanti} collegamenti a {ora[fonte]}. Controlla prima di pubblicare.")
    righe += [f"AVVISO: {a}" for a in avvisi]
    return "\n".join(righe)
