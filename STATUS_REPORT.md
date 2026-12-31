# Status report · Dove_Volo

Aggiornato il 31 dicembre 2026.

**Versione:** online la 0.8.0, in prova la 0.9.0 con i traghetti. Il sito è online su [dedavi97.github.io/Dove_Volo](https://dedavi97.github.io/Dove_Volo/). Si costruisce un viaggio in più tappe con voli, treni e autobus diretti e lo si chiude a casa o lì vicino, con chilometri, tempi e statistiche.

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
| Traghetti | Pronti sul ramo `feature/traghetti` (0.9.0-traghetti.2), da pubblicare con l'ok di Davide: 274 luoghi, 1.079 collegamenti, 14 fonti |

**Dati attuali:** 628 aeroporti e 18.269 rotte visibili: 11.299 attive, 6.851 stagionali e 119 annunciate, ferme al 1° novembre. Treni del 29 dicembre, rielaborati il 31: 57.293 collegamenti diretti.

**In corso:** traghetti (BACKLOG #55), manca solo la pubblicazione. Poi, nell'ordine: spostamenti a mano (#46), viaggi salvati (#50), export (#39), aggiornamento automatico (#54), nome nuovo e 1.0 (#25).

**Cosa serve da Davide:** l'ok a pubblicare i traghetti; aggiornare i dati quando serve con `Aggiorna_Dati.bat`: non si aggiornano da soli.

**Rischi principali:** i dati di omaxim possono fermarsi all'improvviso; scanner e sito reggono già il caso senza frequenze. Molti orari dei treni passano da Transitous e hanno una scadenza: vanno aggiornati ogni tanto. Se il file dei treni manca, il sito funziona con i soli aerei.
