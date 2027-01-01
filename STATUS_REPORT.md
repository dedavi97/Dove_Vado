# Status report · Dove_Vado

Aggiornato il 1° gennaio 2027.

**Versione:** 1.0.1. Il sito è online su [dedavi97.github.io/Dove_Vado](https://dedavi97.github.io/Dove_Vado/). Si costruisce un viaggio in più tappe con voli, treni, autobus e traghetti diretti e lo si chiude a casa o lì vicino, con chilometri, tempi e statistiche.

| Tappa | Stato |
|---|---|
| Da 0.1.0 a 0.6.0 · Voli | Fatte |
| Treni 1 · Test delle fonti | Fatta, verdetto "Va" |
| Treni 2 · Città | Fatta: 628 aeroporti in 607 città |
| Treni 3 · Scanner | Fatta: 2.456 luoghi, 47 fonti, 0,6 MB compressi |
| Treni 4 · Aerei e treni insieme, viaggio al centro | Fatta |
| Treni 5 · Torna a casa e "Ultima tappa" | Fatta |
| Unione in `main` | Fatta con la 0.7.0, su richiesta di Davide |
| Treni 6 · Rifiniture | Fatta: prova sul telefono di Davide, nulla da segnalare |
| Autobus | Fatta con la 0.8.0: 70 fonti, 2.242 città, 52.634 collegamenti. Dati non controllati a campione, per scelta di Davide: c'è un avviso nel sito |
| Traghetti | Fatta con la 0.9.0: 274 luoghi, 1.079 collegamenti, 14 fonti |
| Spostamenti a mano | Fatti con la 0.10.0 |

**Dati attuali:** 638 aeroporti e 18.543 rotte visibili: 11.191 attive, 7.198 stagionali e 154 annunciate, al 31 dicembre. Settimana completa per 246 aeroporti: a omaxim mancano delle giornate. Treni del 31 dicembre: 57.408 collegamenti diretti.

**Fatti il 31 dicembre:** "Tutti" in partenza (0.11.0) e viaggi salvati (0.12.0), provati da Davide.

**Da provare:** Condividi (#39), online: manca la prova di Davide da un telefono vero, soprattutto con più immagini insieme.

**In corso:** aggiornamento automatico (#54), sul ramo `feature/aggiornamento-automatico`: acceso con la 1.0.0. La prova del 1° gennaio è riuscita per tutti e quattro i mezzi; la prima pubblicazione vera, avviata a mano lo stesso giorno, pure, ma senza Wikipedia: corretto con la 1.0.1. Resta da vedere il primo lunedì.

**Prossimi, nell'ordine:** controllare l'aggiornamento di lunedì 4 gennaio (#54), poi niente di deciso.

**Cosa serve da Davide:** leggere l'email di GitHub se un aggiornamento del lunedì viene fermato.

**Rischi principali:** i dati di omaxim possono fermarsi all'improvviso; scanner e sito reggono già il caso senza frequenze. Molti orari dei treni passano da Transitous e hanno una scadenza: vanno aggiornati ogni tanto. Se il file dei treni manca, il sito funziona con i soli aerei.
