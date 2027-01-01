"""Aggiorna i dati: scansione, riepilogo, domanda, pubblicazione dei soli file dati.

    python -m scanner                  uso normale, chiede conferma prima di pubblicare
    python -m scanner --prova FILE     scrive il risultato in FILE, senza toccare git
    python -m scanner --automatico     tutto senza domande: pubblica solo cio' che non cala troppo, lo usa GitHub
    python -m scanner --automatico --prova CARTELLA  lo stesso, ma scrive i file in CARTELLA e non pubblica
    python -m scanner --senza-omaxim   produce un file senza frequenze
    python -m scanner --senza-wikipedia  salta Wikipedia
    python -m scanner --solo-treni     aggiorna solo i treni, i voli restano come sono
    python -m scanner --solo-autobus   aggiorna solo gli autobus
    python -m scanner --solo-traghetti  aggiorna solo i traghetti
    python -m scanner --solo-citta     rifa' solo i gruppi di aeroporti, senza scaricare le rotte
"""
import argparse
import sys
from datetime import date
from pathlib import Path

from . import RADICE, versione
from .area import leggi_aeroporti
from .autobus import costruisci as autobus
from .automatico import avvisa_github, motivi_terra, motivi_voli, racconta
from .citta import aggiungi_citta, elenco_citta, leggi_correzioni
from .costruisci import costruisci, importa_storico
from .dati_file import leggi, scrivi
from .differenze import riepilogo
from .fonti import ERRORI_RETE, Scaricatore
from .pubblica import motivo_blocco, pubblica
from .traghetti import costruisci as traghetti
from .treni import costruisci as treni
from .treni import file_treni
from .treni.differenze import riepilogo as riepilogo_treni
from .treni.scarica import date_scaricamento, scarica_tutto
from .wikipedia import Wikipedia, carica_con_cache, data_lettura

FILE_DATI = RADICE / "dati" / "dove_vado.json"
FILE_TRENI = RADICE / "dati" / "treni.json"
FILE_AUTOBUS = RADICE / "dati" / "autobus.json"
FILE_TRAGHETTI = RADICE / "dati" / "traghetti.json"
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
    dati, altri = costruisci(area, conosciuti, giornate, precedente, storico, oggi, rotte_wiki,
                             data_lettura(scaricatore.cache) if rotte_wiki is not None else None)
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


def _scarica_condivise(fonti, cartella, oggi, avvisi, scarica):
    """Scarica le fonti del mezzo e i file nazionali che appartengono a un altro mezzo. Restituisce {fonte: data}."""
    sue = [f for f in fonti if "da_treni" not in f and "da_autobus" not in f]
    scarica(sue, cartella, oggi, avvisi)
    date_file = date_scaricamento(sue, cartella)
    for mezzo in ("treni", "autobus"):
        altrui = {f["id"]: {**f, "id": f[f"da_{mezzo}"]} for f in fonti if f"da_{mezzo}" in f}
        scarica(list(altrui.values()), cartella.parent / mezzo, oggi, avvisi)
        note = date_scaricamento(altrui.values(), cartella.parent / mezzo)
        date_file.update({i: note[f["id"]] for i, f in altrui.items()})
    return date_file


def prepara_autobus(cartella, geonames, dati_voli, oggi, scarica=scarica_tutto):
    """Come prepara_treni, per gli autobus."""
    avvisi, fonti, inizio = [], autobus.leggi_fonti(), treni.periodo_di_prova(oggi)
    scaricato = _scarica_condivise(fonti, cartella, oggi, avvisi, scarica)
    print("Leggo gli orari e cerco i collegamenti diretti...", flush=True)
    estratti = treni.estrai_tutto(cartella, fonti, inizio, avvisi, autobus.TIPI, autobus.ESTENSIONE_MINIMA)
    if not any(e["corse"] for e in estratti.values()):
        return None, avvisi
    return autobus.costruisci(estratti, fonti, geonames, dati_voli, inizio, oggi, scaricato, avvisi,
                              autobus.leggi_linee_note()), avvisi


def prepara_traghetti(cartella, geonames, dati_voli, oggi, scarica=scarica_tutto):
    """Come prepara_treni, per i traghetti. Gli orari si leggono due volte: nel periodo solito e a luglio."""
    avvisi, fonti, inizio = [], traghetti.leggi_fonti(), treni.periodo_di_prova(oggi)
    scaricato = _scarica_condivise(fonti, cartella, oggi, avvisi, scarica)
    print("Leggo gli orari e cerco i collegamenti diretti...", flush=True)
    estratti = treni.estrai_tutto(cartella, fonti, inizio, avvisi, traghetti.TIPI)
    if not any(e["corse"] for e in estratti.values()):
        return None, avvisi
    estate = traghetti.estrai_estate(cartella, fonti, oggi)
    return traghetti.costruisci(estratti, estate, fonti, geonames, dati_voli, inizio, oggi, scaricato, avvisi,
                                traghetti.leggi_linee_note(), traghetti.leggi_porti()), avvisi


def aggiorna_treni(dati_voli, scaricatore, oggi, nome="Treni"):
    """Prepara i treni, gli autobus o i traghetti, e mostra il riepilogo. Se non riesce restituisce None e i dati di prima restano validi."""
    avvisi = []
    geonames = scaricatore.geonames(avvisi)
    if geonames is None or not dati_voli.get("citta"):
        print(f"{nome} non aggiornati: manca l'elenco delle citta'. Restano quelli di prima.")
        return None
    if nome == "Autobus":
        print("Scarico gli orari degli autobus (la prima volta circa 2,5 GB)...")
        dati, avvisi = prepara_autobus(CACHE / "autobus", geonames, dati_voli, oggi)
        precedente = file_treni.leggi(FILE_AUTOBUS, file_treni.TIPO_AUTOBUS)
    elif nome == "Traghetti":
        print("Scarico gli orari dei traghetti...")
        dati, avvisi = prepara_traghetti(CACHE / "traghetti", geonames, dati_voli, oggi)
        precedente = file_treni.leggi(FILE_TRAGHETTI, file_treni.TIPO_TRAGHETTI)
    else:
        print("Scarico gli orari dei treni (la prima volta circa 1,3 GB)...")
        dati, avvisi = prepara_treni(CACHE / "treni", geonames, dati_voli, oggi)
        precedente = file_treni.leggi(FILE_TRENI)
    if dati is None or not dati["mete"]:
        print(f"{nome} non aggiornati: nessun orario leggibile. Restano quelli di prima.")
        return None
    print()
    print(riepilogo_treni(precedente, dati, avvisi))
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


def scrivi_autobus(dati, percorso):
    file_treni.scrivi(dati, percorso, file_treni.TIPO_AUTOBUS)


def scrivi_traghetti(dati, percorso):
    file_treni.scrivi(dati, percorso, file_treni.TIPO_TRAGHETTI)


def chiedi_conferma(domanda="Pubblico? S/N: "):
    try:
        return input(domanda).strip().upper() == "S"
    except EOFError:
        return False


TERRA = {  # nome: (file, tipo, funzione che scrive)
    "Treni": (FILE_TRENI, file_treni.TIPO, file_treni.scrivi),
    "Autobus": (FILE_AUTOBUS, file_treni.TIPO_AUTOBUS, scrivi_autobus),
    "Traghetti": (FILE_TRAGHETTI, file_treni.TIPO_TRAGHETTI, scrivi_traghetti),
}


def automatico(precedente, scaricatore, oggi, correzioni, prova=None):
    """Aggiorna tutto senza domande. Restituisce 0 se va tutto bene, 2 se qualcosa e' rimasto com'era, 1 se la pubblicazione non riesce."""
    esiti, da_scrivere, dati, avvisi = {}, {}, precedente, []
    try:
        nuovi, avvisi = prepara(scaricatore, precedente, oggi, correzioni=correzioni)
        print(riepilogo(precedente, nuovi, avvisi), flush=True)
        esiti["Voli"] = motivi_voli(precedente, nuovi) if nuovi["rotte"] else ["nessuna rotta nel risultato"]
    except ERRORI_RETE as errore:
        esiti["Voli"] = [f"non riesco a scaricare gli aeroporti: {errore}"]
    if not esiti["Voli"]:
        dati, da_scrivere[FILE_DATI] = nuovi, (scrivi, nuovi)
    for nome, (percorso, tipo, scrive) in TERRA.items():
        print(flush=True)
        nuovi = aggiorna_treni(dati, scaricatore, oggi, nome) if dati else None
        esiti[nome] = motivi_terra(file_treni.leggi(percorso, tipo), nuovi) if nuovi else ["nessun orario leggibile"]
        if not esiti[nome]:
            da_scrivere[percorso] = (scrive, nuovi)
    # Il dettaglio di GitHub non lo apre nessuno: se Wikipedia manca va detto in cima, e senza nemmeno una copia serve l'email.
    di_wikipedia = [a for a in avvisi if a.startswith(("Wikipedia non risponde", "Wikipedia non disponibile"))]
    print("\n".join(racconta(esiti) + di_wikipedia))
    avvisa_github(esiti, di_wikipedia)
    for percorso, (scrive, contenuto) in da_scrivere.items():
        scrive(contenuto, prova / percorso.name if prova else percorso)
    if prova:
        print(f"Prova scritta in {prova}")
    elif da_scrivere:
        riuscito, messaggio = pubblica(RADICE, list(da_scrivere), oggi.isoformat())
        print(messaggio)
        if not riuscito:
            return 1
    return 2 if any(esiti.values()) or any("non disponibile" in a for a in di_wikipedia) else 0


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
    parser = argparse.ArgumentParser(prog="scanner", description="Aggiorna i dati di Dove_Vado")
    parser.add_argument("--prova", type=Path, help="scrive qui il risultato, senza pubblicare")
    parser.add_argument("--automatico", action="store_true", help="aggiorna tutto senza domande")
    parser.add_argument("--senza-omaxim", action="store_true", help="produce un file senza frequenze")
    parser.add_argument("--senza-wikipedia", action="store_true", help="salta Wikipedia")
    parser.add_argument("--solo-treni", action="store_true", help="aggiorna solo i treni")
    parser.add_argument("--solo-autobus", action="store_true", help="aggiorna solo gli autobus")
    parser.add_argument("--solo-traghetti", action="store_true", help="aggiorna solo i traghetti")
    parser.add_argument("--solo-citta", action="store_true", help="rifa' solo i gruppi di aeroporti")
    args = parser.parse_args(argv)

    print(f"Dove_Vado {versione()}: aggiornamento dati")
    try:
        correzioni = leggi_correzioni(FILE_CORREZIONI)
    except ValueError as errore:
        print(f"Mi fermo prima di iniziare. {errore}")
        return 1
    if args.solo_citta:
        return rifai_citta(Scaricatore(CACHE, versione()), FILE_DATI, correzioni, date.today())
    if not args.prova:
        problema = motivo_blocco(RADICE, [FILE_DATI, FILE_TRENI, FILE_AUTOBUS, FILE_TRAGHETTI])
        if problema:
            print(f"Mi fermo prima di iniziare. {problema}")
            return 1

    oggi, scaricatore = date.today(), Scaricatore(CACHE, versione())
    precedente = leggi(FILE_DATI)
    if args.automatico:
        return automatico(precedente, scaricatore, oggi, correzioni, args.prova)
    if args.solo_treni or args.solo_autobus or args.solo_traghetti:
        nome, percorso, scrive = (("Autobus", FILE_AUTOBUS, scrivi_autobus) if args.solo_autobus
                                  else ("Traghetti", FILE_TRAGHETTI, scrivi_traghetti) if args.solo_traghetti
                                  else ("Treni", FILE_TRENI, file_treni.scrivi))
        if precedente is None:
            print("Il file dei voli non c'e' ancora: prima serve Aggiorna_Dati.bat.")
            return 1
        nuovi = aggiorna_treni(precedente, scaricatore, oggi, nome)
        if nuovi is None:
            return 1
        if args.prova:
            scrive(nuovi, args.prova)
            print(f"Prova scritta in {args.prova}")
            return 0
        return _chiedi_e_pubblica({percorso: (scrive, nuovi)}, oggi)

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
    if chiedi_conferma("Aggiorno anche gli autobus? S/N: "):
        dati_autobus = aggiorna_treni(dati, scaricatore, oggi, "Autobus")
        if dati_autobus:
            da_scrivere[FILE_AUTOBUS] = (scrivi_autobus, dati_autobus)
    if chiedi_conferma("Aggiorno anche i traghetti? S/N: "):
        dati_traghetti = aggiorna_treni(dati, scaricatore, oggi, "Traghetti")
        if dati_traghetti:
            da_scrivere[FILE_TRAGHETTI] = (scrivi_traghetti, dati_traghetti)
    return _chiedi_e_pubblica(da_scrivere, oggi)


if __name__ == "__main__":
    sys.exit(main())
