"""Aggiorna i dati: scansione, riepilogo, domanda, pubblicazione dei soli file dati.

    python -m scanner                  uso normale, chiede conferma prima di pubblicare
    python -m scanner --prova FILE     scrive il risultato in FILE, senza toccare git
    python -m scanner --senza-omaxim   produce un file senza frequenze
    python -m scanner --senza-wikipedia  salta Wikipedia
    python -m scanner --solo-treni     aggiorna solo i treni, i voli restano come sono
    python -m scanner --solo-citta     rifa' solo i gruppi di aeroporti, senza scaricare le rotte
"""
import argparse
import sys
from datetime import date
from pathlib import Path

from . import RADICE, versione
from .area import leggi_aeroporti
from .citta import aggiungi_citta, elenco_citta, leggi_correzioni
from .costruisci import costruisci, importa_storico
from .dati_file import leggi, scrivi
from .differenze import riepilogo
from .fonti import ERRORI_RETE, Scaricatore
from .pubblica import motivo_blocco, pubblica
from .treni import costruisci as treni
from .treni import file_treni
from .treni.differenze import riepilogo as riepilogo_treni
from .treni.scarica import date_scaricamento, scarica_tutto
from .wikipedia import Wikipedia, carica_con_cache

FILE_DATI = RADICE / "dati" / "dove_volo.json"
FILE_TRENI = RADICE / "dati" / "treni.json"
FILE_CORREZIONI = RADICE / "dati" / "correzioni_citta.json"
CACHE = RADICE / "cache"
GIORNI_OMAXIM_FERMO = 14


def prepara(scaricatore, precedente, oggi, senza_omaxim=False, senza_wikipedia=False, correzioni=None):
    """Scarica le fonti e costruisce il nuovo contenuto. Restituisce (dati, avvisi)."""
    avvisi = []
    area, conosciuti = leggi_aeroporti(scaricatore.aeroporti(avvisi))
    giornate = None if senza_omaxim else scaricatore.giornate(avvisi)
    if giornate:
        ultima = max(g["date"] for g in giornate)
        fermo = (oggi - date.fromisoformat(ultima)).days
        if fermo > GIORNI_OMAXIM_FERMO:
            avvisi.append(f"L'ultima giornata di omaxim e' del {ultima}: sembra ferma da {fermo} giorni. "
                          "Se resta cosi', valuta --senza-omaxim.")
    storico = None
    if precedente is None:
        file_storico = scaricatore.storico(avvisi)
        if file_storico:
            storico = importa_storico(file_storico, area)
    rotte_wiki = None
    if not senza_wikipedia:
        rotte_wiki = carica_con_cache(Wikipedia(scaricatore.leggi), area, oggi, scaricatore.cache, avvisi)
    dati, altri = costruisci(area, conosciuti, giornate, precedente, storico, oggi, rotte_wiki)
    aggiungi_citta(dati, scaricatore.geonames(avvisi), correzioni or {}, (precedente or {}).get("citta"), oggi, avvisi)
    return dati, avvisi + altri


def prepara_treni(cartella, geonames, dati_voli, oggi, scarica=scarica_tutto):
    """Scarica gli orari e costruisce il file dei treni. Restituisce (dati, avvisi); dati e' None se non c'e' nulla."""
    avvisi, fonti, inizio = [], treni.leggi_fonti(), treni.periodo_di_prova(oggi)
    scarica(fonti, cartella, oggi, avvisi)
    print("Leggo gli orari e cerco i collegamenti diretti...", flush=True)
    estratti = treni.estrai_tutto(cartella, fonti, inizio, avvisi)
    if not any(e["corse"] for e in estratti.values()):
        return None, avvisi
    return treni.costruisci(estratti, fonti, geonames, dati_voli, inizio, oggi,
                            date_scaricamento(fonti, cartella), avvisi), avvisi


def aggiorna_treni(dati_voli, scaricatore, oggi):
    """Prepara i treni e mostra il riepilogo. Se non riesce restituisce None e i treni di prima restano validi."""
    avvisi = []
    geonames = scaricatore.geonames(avvisi)
    if geonames is None or not dati_voli.get("citta"):
        print("Treni non aggiornati: manca l'elenco delle citta'. Restano quelli di prima.")
        return None
    print("Scarico gli orari dei treni (la prima volta circa 1,3 GB)...")
    dati, avvisi = prepara_treni(CACHE / "treni", geonames, dati_voli, oggi)
    if dati is None or not dati["mete"]:
        print("Treni non aggiornati: nessun orario leggibile. Restano quelli di prima.")
        return None
    print()
    print(riepilogo_treni(file_treni.leggi(FILE_TRENI), dati, avvisi))
    print()
    return dati


def rifai_citta(scaricatore, percorso, correzioni, oggi):
    """Rifa' solo i gruppi di aeroporti nel file dati che c'e' gia'."""
    dati = leggi(percorso)
    if dati is None:
        print("Il file dati non c'e' ancora: prima serve Aggiorna_Dati.bat.")
        return 1
    avvisi = []
    aggiungi_citta(dati, scaricatore.geonames(avvisi), correzioni, dati.get("citta"), oggi, avvisi)
    scrivi(dati, percorso)
    print(elenco_citta(dati))
    for avviso in avvisi:
        print(f"ATTENZIONE: {avviso}")
    print()
    print("Fatto: apri il sito con Apri_Sito.bat per vedere il risultato. Niente e' stato pubblicato.")
    return 0


def chiedi_conferma(domanda="Pubblico? S/N: "):
    try:
        return input(domanda).strip().upper() == "S"
    except EOFError:
        return False


def _chiedi_e_pubblica(da_scrivere, oggi):
    """da_scrivere: {percorso: (funzione che scrive, contenuto)}. Senza una S non cambia nessun file."""
    if not chiedi_conferma():
        print("Non pubblico: i dati restano com'erano.")
        return 0
    for percorso, (scrive, contenuto) in da_scrivere.items():
        scrive(contenuto, percorso)
    riuscito, messaggio = pubblica(RADICE, list(da_scrivere), oggi.isoformat())
    print(messaggio)
    return 0 if riuscito else 1


def main(argv=None):
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(prog="scanner", description="Aggiorna i dati di Dove_Volo")
    parser.add_argument("--prova", type=Path, help="scrive qui il risultato, senza pubblicare")
    parser.add_argument("--senza-omaxim", action="store_true", help="produce un file senza frequenze")
    parser.add_argument("--senza-wikipedia", action="store_true", help="salta Wikipedia")
    parser.add_argument("--solo-treni", action="store_true", help="aggiorna solo i treni")
    parser.add_argument("--solo-citta", action="store_true", help="rifa' solo i gruppi di aeroporti")
    args = parser.parse_args(argv)

    print(f"Dove_Volo {versione()}: aggiornamento dati")
    try:
        correzioni = leggi_correzioni(FILE_CORREZIONI)
    except ValueError as errore:
        print(f"Mi fermo prima di iniziare. {errore}")
        return 1
    if args.solo_citta:
        return rifai_citta(Scaricatore(CACHE, versione()), FILE_DATI, correzioni, date.today())
    if not args.prova:
        problema = motivo_blocco(RADICE, [FILE_DATI, FILE_TRENI])
        if problema:
            print(f"Mi fermo prima di iniziare. {problema}")
            return 1

    oggi, scaricatore = date.today(), Scaricatore(CACHE, versione())
    precedente = leggi(FILE_DATI)
    if args.solo_treni:
        if precedente is None:
            print("Il file dei voli non c'e' ancora: prima serve Aggiorna_Dati.bat.")
            return 1
        dati_treni = aggiorna_treni(precedente, scaricatore, oggi)
        if dati_treni is None:
            return 1
        if args.prova:
            file_treni.scrivi(dati_treni, args.prova)
            print(f"Prova scritta in {args.prova}")
            return 0
        return _chiedi_e_pubblica({FILE_TRENI: (file_treni.scrivi, dati_treni)}, oggi)

    print("Scarico i dati (la prima volta richiede qualche minuto)...")
    try:
        dati, avvisi = prepara(scaricatore, precedente, oggi,
                               args.senza_omaxim, args.senza_wikipedia, correzioni)
    except ERRORI_RETE as errore:
        print(f"Non riesco a scaricare gli aeroporti: {errore}")
        return 1

    print()
    print(riepilogo(precedente, dati, avvisi))
    print()
    if not dati["rotte"]:
        print("Nessuna rotta nel risultato: non scrivo nulla.")
        return 1

    if args.prova:
        scrivi(dati, args.prova)
        print(f"Prova scritta in {args.prova}")
        return 0
    da_scrivere = {FILE_DATI: (scrivi, dati)}
    if chiedi_conferma("Aggiorno anche i treni? Servono alcuni minuti. S/N: "):
        dati_treni = aggiorna_treni(dati, scaricatore, oggi)
        if dati_treni:
            da_scrivere[FILE_TRENI] = (file_treni.scrivi, dati_treni)
    return _chiedi_e_pubblica(da_scrivere, oggi)


if __name__ == "__main__":
    sys.exit(main())
