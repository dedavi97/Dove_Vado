# Status report · Dove_Volo

Aggiornato il 31 dicembre 2026.

**Versione:** 0.7.2. Il sito è online su [dedavi97.github.io/Dove_Volo](https://dedavi97.github.io/Dove_Volo/). Si costruisce un viaggio in più tappe con voli e treni diretti e lo si chiude a casa o lì vicino, con chilometri, tempi e statistiche.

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

**Dati attuali:** 628 aeroporti e 18.269 rotte visibili: 11.299 attive, 6.851 stagionali e 119 annunciate, ferme al 1° novembre. Treni del 29 dicembre, rielaborati il 31: 57.182 collegamenti diretti.

**Prossimo passo:** Davide sceglie la prossima cosa grossa tra viaggi salvati (BACKLOG #50), autobus (#28), export (#39) e spostamenti a mano (#46). Il cambio del nome (#25) è per ultimo, con la 1.0.

**Cosa serve da Davide:** aggiornare i dati quando serve con `Aggiorna_Dati.bat`: non si aggiornano da soli.

**Rischi principali:** i dati di omaxim possono fermarsi all'improvviso; scanner e sito reggono già il caso senza frequenze. Molti orari dei treni passano da Transitous e hanno una scadenza: vanno aggiornati ogni tanto. Se il file dei treni manca, il sito funziona con i soli aerei.
