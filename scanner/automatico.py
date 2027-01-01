"""L'aggiornamento senza domande: decide al posto di Davide se i dati nuovi si possono pubblicare.

Un mezzo che perde troppo resta con i dati di prima, gli altri si aggiornano. Le soglie vengono dagli aggiornamenti passati:
i cambi veri non hanno mai superato il 7%, il giorno in cui a omaxim mancavano due martedi' gli aeroporti completi sono scesi del 94%.
"""
import os
from collections import Counter

CALO_MASSIMO = 0.10  # collegamenti di un mezzo, in tutto
CALO_PAESE = 0.50  # collegamenti che partono da un paese: nel totale non si vedrebbe
PAESE_MINIMO = 100  # sotto, bastano poche linee per dimezzare
CALO_SETTIMANE = 0.30  # aeroporti con la settimana completa


def _voli_per_paese(dati):
    return Counter(dati["aeroporti"][r["da"]]["paese"] for r in dati["rotte"] if r["stato"] == "attiva")


def _terra_per_paese(dati):
    return Counter(dati["citta"][da]["paese"] for da, mete in dati["mete"].items() for _ in mete)


def _cali(prima, dopo, cosa):
    motivi, tutti, ora = [], sum(prima.values()), sum(dopo.values())
    if ora < tutti * (1 - CALO_MASSIMO):
        motivi.append(f"{cosa} scendono da {tutti} a {ora} (-{100 * (1 - ora / tutti):.0f}%)")
    for paese, quanti in sorted(prima.items()):
        if quanti >= PAESE_MINIMO and dopo[paese] < quanti * (1 - CALO_PAESE):
            motivi.append(f"{paese} scende da {quanti} a {dopo[paese]}")
    return motivi


def motivi_voli(precedente, nuovi):
    """Perche' non pubblicare i voli. Elenco vuoto: si pubblica."""
    if precedente is None:
        return []
    frequenze = [sum(1 for r in d["rotte"] for c in r["compagnie"] if c["voli_sett"]) for d in (precedente, nuovi)]
    if frequenze[0] and not frequenze[1]:
        return ["mancano le frequenze: i file giornalieri di omaxim non sono arrivati"]
    motivi = _cali(_voli_per_paese(precedente), _voli_per_paese(nuovi), "le rotte attive")
    prima, dopo = (sum(1 for a in d["aeroporti"].values() if a["settimana_completa"]) for d in (precedente, nuovi))
    if dopo < prima * (1 - CALO_SETTIMANE):
        motivi.append(f"gli aeroporti con la settimana completa scendono da {prima} a {dopo}: a omaxim mancano delle giornate")
    return motivi


def motivi_terra(precedente, nuovi):
    """Lo stesso per treni, autobus e traghetti."""
    return [] if precedente is None else _cali(_terra_per_paese(precedente), _terra_per_paese(nuovi), "i collegamenti")


def racconta(esiti):
    """`esiti`: {mezzo: [motivi]}, vuoto se aggiornato. Il testo per la pagina di GitHub e per chi legge a video."""
    righe = []
    for mezzo, motivi in esiti.items():
        righe.append(f"{mezzo}: " + (f"NON aggiornati, restano i dati di prima. {'; '.join(motivi)}." if motivi else "aggiornati."))
    return righe


def avvisa_github(esiti, avvisi=()):
    """Su GitHub scrive il risultato in cima alla pagina dell'esecuzione. Altrove non fa niente."""
    if not os.environ.get("GITHUB_ACTIONS"):
        return
    for (mezzo, motivi), riga in zip(esiti.items(), racconta(esiti)):
        print(f"::{'error' if motivi else 'notice'} title={mezzo}::{riga}")
    for avviso in avvisi:
        print(f"::warning title=Wikipedia::{avviso}")
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write("## Aggiornamento dei dati\n\n" + "".join(f"- {r}\n" for r in [*racconta(esiti), *avvisi]))
