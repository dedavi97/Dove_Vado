# Status report · Dove_Volo

Aggiornato il 31 dicembre 2026.

**Versione:** 0.7.0, online su [dedavi97.github.io/Dove_Volo](https://dedavi97.github.io/Dove_Volo/). Si costruisce un viaggio in più tappe con voli e treni diretti e lo si chiude a casa o lì vicino, con chilometri, tempi e statistiche.

| Tappa | Stato |
|---|---|
| Da 0.1.0 a 0.6.0 · Voli | Fatte |
| Treni 1 · Test delle fonti | Fatta, verdetto "Va" |
| Treni 2 · Città | Fatta: 628 aeroporti in 607 città |
| Treni 3 · Scanner | Fatta: 2.456 luoghi, 57.503 collegamenti diretti, 47 fonti, 0,6 MB compressi |
| Treni 4 · Aerei e treni insieme, viaggio al centro | Fatta |
| Treni 5 · Torna a casa e "Ultima tappa" | Fatta |
| Unione in `main` | Fatta con la 0.7.0, su richiesta di Davide |
| Treni 6 · Rifiniture | In corso: manca la prova su un telefono vero |

**Dati attuali:** 628 aeroporti, di cui 423 con la settimana completa, e 18.654 rotte: 11.378 attive, 7.157 stagionali e 119 annunciate. Il file dei voli pesa circa 4,8 MB, poco più di 0,3 MB compressi.

**Prossimi passi, nell'ordine:**
1. Davide prova il sito su un telefono vero (BACKLOG #14 e #22), poi si corregge ciò che emerge.
2. Cambio del nome del progetto senza perdere nulla (BACKLOG #25): il nome nuovo lo sceglie Davide.
3. Poi il resto del backlog: viaggi salvati nel browser (#50), export (#39), autobus (#28), spostamenti a mano (#46).

**Cosa serve da Davide, oltre alla prova:**
- controllare le rotte di Torino (BACKLOG #1), che non blocca nulla;
- aggiornare i dati quando serve con `Aggiorna_Dati.bat`: non si aggiornano da soli.

**Rischi principali:** i dati di omaxim possono fermarsi all'improvviso; scanner e sito reggono già il caso senza frequenze. Molti orari dei treni passano da Transitous e hanno una scadenza: vanno aggiornati ogni tanto. Se il file dei treni manca, il sito funziona con i soli aerei.
