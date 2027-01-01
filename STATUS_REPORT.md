# Status report · Dove_Vado

Aggiornato il 1° gennaio 2027.

**Versione:** 1.0.0, pronta e non ancora pubblicata. Il sito sarà online su [dedavi97.github.io/Dove_Vado](https://dedavi97.github.io/Dove_Vado/). Si costruisce un viaggio in più tappe con voli, treni, autobus e traghetti diretti e lo si chiude a casa o lì vicino, con chilometri, tempi e statistiche.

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

**In corso:** aggiornamento automatico (#54), sul ramo `feature/aggiornamento-automatico`: scritto e in prova su GitHub. L'avvio del lunedì è spento finché Davide non dà l'ok.

**Prossimi, nell'ordine:** pubblicare la 1.0 "Dove Vado" (#25), dal passo 3 di [CAMBIO_NOME.md](CAMBIO_NOME.md).

**Cosa serve da Davide:** aggiornare i dati quando serve con `Aggiorna_Dati.bat`: non si aggiornano da soli.

**Rischi principali:** i dati di omaxim possono fermarsi all'improvviso; scanner e sito reggono già il caso senza frequenze. Molti orari dei treni passano da Transitous e hanno una scadenza: vanno aggiornati ogni tanto. Se il file dei treni manca, il sito funziona con i soli aerei.
