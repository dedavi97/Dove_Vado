# Status report · Dove_Volo

Aggiornato il 29 dicembre 2026.

## Sito pubblico (ramo `main`)

**Versione:** 0.6.0. Si costruisce un giro in più tappe e lo si chiude con un ritorno alla partenza o vicino, con chilometri e tempi nel riepilogo. Ci sono le schede Opzioni, Aiuto e Info, e le stagionali e annunciate vengono anche da Wikipedia. Le versioni previste dal progetto sono tutte fatte. Il sito è online su [dedavi97.github.io/Dove_Volo](https://dedavi97.github.io/Dove_Volo/).

| Tappa | Stato |
|---|---|
| 1 · Test delle fonti | Fatta |
| 2 · Setup del repo | Fatta |
| 0.1.0 · Scanner | Fatta |
| 0.2.0 · Sito base | Fatta |
| 0.3.0 · Multi-tratta | Fatta |
| 0.4.0 · Chiudi il giro | Fatta |
| 0.5.0 · Ordine, totali, schede | Fatta |
| 0.6.0 · Stagionali da Wikipedia | Fatta |

**Dati attuali:** 628 aeroporti, di cui 423 con la settimana completa, e 18.654 rotte: 11.378 attive, 7.157 stagionali e 119 annunciate. Il file pesa circa 4,8 MB, poco più di 0,3 MB compressi.

**Cosa serve da Davide:**
- provare il sito su un telefono vero (BACKLOG #14);
- controllare le rotte di Torino (BACKLOG #1), che non blocca nulla;
- aggiornare i dati quando serve con `Aggiorna_Dati.bat`: non si aggiornano da soli.

**Rischio principale del sito pubblico:** i dati di omaxim possono fermarsi all'improvviso. Scanner e sito reggono già il caso senza frequenze.

## Treni (ramo `feature/treni`)

**Versione di prova:** 0.7.0-treni.18, solo sul ramo. Il sito pubblico non è toccato da questo lavoro.

| Tappa | Stato |
|---|---|
| 1 · Test delle fonti dei treni | Fatta, verdetto "Va" |
| 2 · Città | Fatta: 628 aeroporti in 607 città. I gruppi servono ai treni; nel sito gli aeroporti sono tornati singoli con la Tappa 4 |
| 3 · Scanner treni | Fatta: 2.456 luoghi, 57.503 collegamenti diretti, 47 fonti, 0,6 MB compressi |
| 4 · Selettore Aereo / Treno | Fatta, provata da Davide. Corretti i problemi segnalati nella 0.7.0-treni.4 |
| 4 bis · Viaggio al centro | Fatto il pannello nuovo (0.7.0-treni.6), con le correzioni di Davide nella 0.7.0-treni.7. Statistiche del viaggio nella 0.7.0-treni.12. Schermata riordinata nella 0.7.0-treni.17 e nella 0.7.0-treni.18, da provare |
| 5 · Torna a casa | Fatta (0.7.0-treni.13). Nella 0.7.0-treni.16 la tappa in mezzo è diventata il filtro "Ultima tappa", come chiesto da Davide. Da provare |
| 6 · Rifiniture | Da fare |

**Cosa serve da Davide:** provare il pannello nuovo su PC e telefono. Provare "Torna a casa". Poi viene la Tappa 6, le rifiniture prima di pubblicare i treni.
