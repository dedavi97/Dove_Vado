# Backlog · Dove_Volo

Ogni punto ha un numero fisso. Peso: P piccolo, M medio, G grande.

## Aperti

In ordine di lavoro, deciso da Davide il 31 dicembre 2026.

| N. | Data | Area | Tipo | Stato | Peso | Descrizione |
|---|---|---|---|---|---|---|
| 39 | 2026-12-29 | Sito | Funzione | Fatto nella 0.14.0, da provare sul telefono | M | Export dell'itinerario: un'immagine con mappa, itinerario e totali, oppure solo mappa, lista, statistiche o testo. Le liste lunghe si dividono in più immagini. Richiesta di Davide. |
| 54 | 2026-12-31 | Dati | Funzione | Aperto, prima della 1.0 | M | Aggiornamento automatico dei dati, senza avviare `Aggiorna_Dati.bat`. Da decidere dove gira e cosa fare quando i dati calano di colpo, visto che oggi conferma Davide. Richiesta di Davide. |
| 58 | 2026-12-31 | Sito | Funzione | Da decidere con Davide | M | Arrivando in un aeroporto si riparte solo da quello: da Orly 126 mete, con Charles de Gaulle sarebbero 182. L'altro si sceglie già, ma dietro "Filtri". Le tappe sono città e non scali, quindi potrebbero contare tutti gli aeroporti della città. Attenzione: a Davide i doppioni in lista non piacciono, e 86 mete partono da tutti e due. Segnalato da Davide. |
| 25 | 2026-12-29 | Progetto | Decisione | Per ultimo, con la 1.0 | M | Cambiare nome al progetto senza perdere nulla, chiesto da Davide: ultima cosa prima di pubblicare la 1.0. Il nome lo sceglie Davide. Dove compare oggi e a cosa stare attenti:<br>- repo GitHub: rinominandolo GitHub rimanda da solo dal vecchio indirizzo, ma quello del sito (`dedavi97.github.io/Dove_Volo`) cambia e il vecchio smette di funzionare;<br>- cartella sul PC di casa e di lavoro: i file solo locali e la cache dei treni (1,7 GB) vanno spostati con lei, e la memoria di Claude Code è legata al percorso;<br>- `index.html`, README, documenti, `.bat`, User-Agent dello scanner;<br>- `dove_volo_impostazioni` in `sito/logica.js` e `dove_volo_viaggi` in `sito/viaggi.js`, più l'indirizzo in `sito/condividi.js`: si cambia e basta: prima della 1.0 non serve conservare ciò che è salvato nei browser (Davide);<br>- `dove_volo_dati`, `dove_volo_treni` e `dove_volo_correzioni_citta`, i tipi dei file, e il nome `dati/dove_volo.json`: si cambiano insieme in scanner, sito e test, oppure si lasciano. |

## Da parte

Poco utili adesso, secondo Davide (31 dicembre 2026). Restano qui per non perderli.

| N. | Data | Area | Tipo | Stato | Peso | Descrizione |
|---|---|---|---|---|---|---|
| 23 | 2026-12-29 | Treni | Miglioria | Aperto | M | Treni spezzati al confine: restano pezzi non ricuciti (Venezia-Vienna è salita da 17 a 26 giorni su 28 nella 0.7.0-treni.5) e treni contati due volte quando le fonti hanno orari diversi. Dalla 0.7.2 si uniscono anche quelli che la fonte dichiara. Praga-Villach resta in un verso solo. |
| 34 | 2026-12-29 | Treni | Verifica | Aperto | P | Vienna-Milano non c'è in nessuna delle fonti controllate (Austria, Trenitalia, Trenord, Svizzera, DELFI, Italo). Non confermato se nel 2027 il notturno circoli: da riguardare al prossimo aggiornamento. |
| 29 | 2026-12-29 | Dati | Verifica | Aperto | P | Aeroporti che oggi fanno città da soli ma servono una città vicina: Hahn (Francoforte), Shannon (Limerick), Billund, East Midlands. Da rivedere con i treni in `dati/correzioni_citta.json`. |
| 15 | 2026-11-01 | Dati | Miglioria | Aperto | P | Rotte normali su Wikipedia da aeroporti che omaxim non vede mai (circa 340 nell'ultima prova): oggi sono escluse, perché senza conferma possono essere vecchie. Si perdono alcune rotte vere di aeroporti piccoli. |
| 16 | 2026-11-01 | Dati | Miglioria | Aperto | P | Filtro "voli sospesi" di Wikipedia: scarta anche pagine con sospensioni parziali (LED, MSQ, DME, LGG...), che perdono solo le stagionali da Wikipedia. Restano alcune stagionali ucraine (11) da pagine che non lo dichiarano. |
| 10 | 2026-11-01 | Dati | Miglioria | Aperto | P | Completare a mano i nomi delle compagnie senza nome. Nel file attuale: ATV, B0, DCT, FNA, GPX, HBR, TOM. |
| 13 | 2026-11-01 | Sito | Miglioria | Aperto | P | Allungare l'elenco dei nomi italiani in `sito/logica.js`: oggi copre le città principali, le altre restano come nei dati. |
| 24 | 2026-12-29 | Progetto | Decisione | In discussione | - | Rapporto con Dove_Arrivo. |
| 26 | 2026-12-29 | Sito | Decisione | In discussione | G | Revamp grafico. In parte già fatto con le 0.7.0-treni.17 e 18 (48, 49): da vedere se serve altro dopo la prova su telefono. |

## Chiusi

| N. | Data | Area | Tipo | Stato | Peso | Descrizione |
|---|---|---|---|---|---|---|
| 50 | 2026-12-31 | Sito | Funzione | Chiuso in 0.12.0 | M | Salvare i viaggi nel browser, senza account, e riprenderli dopo aver chiuso la pagina. Quanti se ne vuole, senza scadenza, con nome proposto e modificabile; una tratta sparita dai dati si segnala. Richiesta di Davide. |
| 57 | 2026-12-31 | Sito | Funzione | Chiuso in 0.11.0 | P | "Tutti" in partenza: aeroporti, stazioni, fermate e porti insieme sulla mappa. Richiesta di Davide. |
| 56 | 2026-12-31 | Dati | Correzione | Chiuso in 0.10.3 | P | Dopo l'aggiornamento del 31 dicembre 612 aeroporti su 638 avevano la settimana incompleta, perché a omaxim mancavano due martedì. Ora si guarda fino a 42 giorni indietro, e lo scanner avvisa se succede di nuovo. |
| 46 | 2026-12-31 | Sito | Funzione | Chiuso in 0.10.0 | G | Spostamenti scritti a mano: noleggio, passaggio, autobus privato, bici, qualunque cosa. Si arriva solo in un luogo già noto (aeroporto, città o porto); durata e km sono facoltativi. Idea di Davide. |
| 55 | 2026-12-31 | Progetto | Funzione | Chiuso in 0.9.0 | G | Traghetti grandi o internazionali, come Tallinn-Helsinki: quarto mezzo, sul ramo `feature/traghetti`. Orari veri da 13 fonti (Baltico, Norvegia, Grecia, Scozia, Manica, Corsica, Toremar, Fred. Olsen, Polonia-Svezia); per le altre rotte OpenStreetMap, senza giorni. Baleària esclusa: il suo file è scaduto a marzo 2025. Idea di Davide. |
| 28 | 2026-12-29 | Progetto | Funzione | Chiuso in 0.8.0 | G | Autobus a lunga percorrenza. Tappa 1 fatta: le fonti ci sono (FlixBus Europa e Turchia, BlaBlaCar, ALSA e alcuni orari nazionali), 1.708 città e 48.302 collegamenti, 40.294 senza un treno diretto. Tappa 2 fatta: scanner e `dati/autobus.json`; dopo la ricerca in tutti i cataloghi europei 70 fonti, 2.242 città e 52.634 collegamenti. Mancano ancora Ecolines, RegioJet internazionale, i KTEL greci e il Caucaso. Tappa 3 fatta (0.8.0-autobus.4): il sito, con la soglia sugli abitanti. Pubblicata senza controllo a campione dei dati, con un avviso nel sito (scelta di Davide). |
| 51 | 2026-12-31 | Treni | Correzione | Chiuso in 0.7.2 | P | Collegamenti inventati attorno a Copenaghen: 333 coppie, 212 tra Danimarca e Svezia e 121 dentro la Svezia, per esempio Esbjerg-Karlskrona. Lo scanner unisce due treni diversi che si incrociano nelle stazioni di Copenaghen agli stessi minuti. Ora le fermate uguali devono stare in almeno due città diverse. Insieme: 983 collegamenti contati troppo rari, e i treni che cambiano numero. Trovato con il 36. |
| 52 | 2026-12-31 | Dati | Decisione | Chiuso in 0.7.2 | P | 332 voli stagionali in un verso solo, noti soltanto da Wikipedia: quasi certamente vecchi o charter, per esempio Creta-Anversa. Nascosti finché non compare il ritorno o non li vede omaxim. Trovato con il 36. |
| 1 | 2026-11-01 | Dati | Verifica | Chiuso il 31 dicembre 2026 | P | Controllare le rotte di Torino nell'allegato del report sul PC di casa. Fatto da Davide, tutto a posto. |
| 53 | 2026-12-31 | Sito | Miglioria | Chiuso in 0.7.1 | P | Novità più corte: versioni di prova riunite nella 0.7.0, una riga apribile per versione. Richiesta di Davide. |
| 36 | 2026-12-29 | Dati | Verifica | Chiuso il 31 dicembre 2026 | M | Collegamenti in un verso solo, segnalati da Davide. Voli, 503: 332 stagionali noti solo da Wikipedia sono quasi certamente vecchi (nell'orario estivo compare il 5% delle stagionali di Wikipedia in un verso solo, contro l'89% di quelle a due versi). Treni, 2.310: 1.660 dentro un paese, quasi tutti treni che al ritorno fanno altre fermate; 279 con il ritorno troppo raro per la lista; 95 inventati; il resto tra paesi diversi, misto. Da qui 51, 52 e la nota al 23. |
| 22 | 2026-12-29 | Treni | Funzione | Chiuso il 31 dicembre 2026 | M | Tappa 6, rifiniture: unione in `main` con la 0.7.0 e prova su telefono fatta da Davide, nulla da segnalare. |
| 14 | 2026-11-01 | Sito | Verifica | Chiuso il 31 dicembre 2026 | P | Prova su un telefono vero, fatta da Davide: nulla da segnalare. |
| 49 | 2026-12-31 | Sito | Miglioria | Chiuso in 0.7.0-treni.18 | M | "Ricomincia" accanto a "Torna a casa" e barra in alto ridotta: il viaggio sta tutto nel pannello, da PC mappa a tutta altezza. Richiesta di Davide. |
| 48 | 2026-12-31 | Sito | Miglioria | Chiuso in 0.7.0-treni.17 | M | Schermata riordinata: la domanda fa da titolo, comandi su due righe, itinerario a una riga per tratta, mete subito in vista da telefono. Richiesta di Davide. |
| 47 | 2026-12-31 | Sito | Miglioria | Chiuso in 0.7.0-treni.17 | P | Spostamento tra aeroporto e stazione segnato solo tra città diverse, con un'opzione per vederlo sempre. Dubbio di Davide. |
| 45 | 2026-12-31 | Sito | Funzione | Chiuso in 0.7.0-treni.16 | M | Filtro "Ultima tappa": solo mete da cui poi c'è un diretto per casa o vicino, al posto del gruppo "Con una tappa in mezzo". Richiesta di Davide. |
| 44 | 2026-12-31 | Sito | Miglioria | Chiuso in 0.7.0-treni.15 | P | Barra di scorrimento sottile. Richiesta di Davide. |
| 43 | 2026-12-31 | Sito | Miglioria | Chiuso in 0.7.0-treni.14 | P | Ritorni con una tappa leggibili a colpo d'occhio, in lista e sulla mappa. Richiesta di Davide. |
| 21 | 2026-12-29 | Treni | Funzione | Chiuso in 0.7.0-treni.13 | M | Tappa 5, "Torna a casa" con quattro gruppi: volo diretto, treno diretto, vicino a casa, con una tappa in mezzo. |
| 17 | 2026-11-01 | Sito | Funzione | Chiuso in 0.7.0-treni.13 | M | Ritorno con una tappa in mezzo: i posti raggiungibili dall'ultima tappa che hanno un collegamento diretto verso casa o entro il raggio, in aereo e in treno. Richiesta di Davide. |
| 33 | 2026-12-29 | Sito | Funzione | Chiuso in 0.7.0-treni.12 | M | Statistiche del viaggio nel riepilogo: tempo e km per mezzo, paesi, città, tratta più lunga e più rara, spostamenti. Richiesta di Davide. |
| 42 | 2026-12-31 | Sito | Funzione | Chiuso in 0.7.0-treni.11 | M | In Opzioni le scelte prima implicite: distanza tra stazione e aeroporto, luogo proposto, treni rari, ordine, mezzo ricordato, nomi e stazioni sulla mappa. Richiesta di Davide. |
| 41 | 2026-12-31 | Sito | Miglioria | Chiuso in 0.7.0-treni.10 | P | Punti azzurri e rosa chiari al posto del grigio, che si confondeva con i nomi. Richiesta di Davide. |
| 37 | 2026-12-29 | Sito | Miglioria | Chiuso in 0.7.0-treni.9 | M | Mappa più riconoscibile: nomi di paesi e città in italiano, che aumentano ingrandendo, senza servizi esterni. Richiesta di Davide. |
| 40 | 2026-12-29 | Sito | Miglioria | Chiuso in 0.7.0-treni.8 | P | Aggiungendo una tappa lo zoom della mappa resta quello attuale. Richiesta di Davide. |
| 38 | 2026-12-29 | Sito | Miglioria | Chiuso in 0.7.0-treni.7 | M | Richieste di Davide: scelta aerei o treni sempre in vista, durata massima in Opzioni, aspetto diverso ma stesse informazioni per i due mezzi, omino al posto di "per conto tuo". |
| 32 | 2026-12-29 | Sito | Funzione | Chiuso in 0.7.0-treni.6 | G | Sito centrato sul viaggio: itinerario in verticale, tappe come città, una lista sola per aerei e treni, filtri chiusi. Da provare. Comprende in parte il 26. |
| 35 | 2026-12-29 | Treni | Correzione | Chiuso in 0.7.0-treni.4 | P | Togliendo una tappa il sito metteva un treno mai scelto. Ora chiede. Insieme: partenza da una stazione, Ricomincia visibile, treni rari nascosti. |
| 20 | 2026-12-29 | Treni | Funzione | Chiuso in 0.7.0-treni.3 | G | Tappa 4, selettore Aereo / Treno e percorso misto. |
| 30 | 2026-12-29 | Treni | Decisione | Chiuso in 0.7.0-treni.3 | M | Aeroporti singoli, e luoghi vicini in elenco con la distanza: 50 km, allargabile. La città con cui l'aeroporto è venduto c'è sempre. |
| 27 | 2026-12-29 | Treni | Funzione | Chiuso in 0.7.0-treni.3 | P | Filtro sulla durata del treno, all'inizio fino a 6 ore. |
| 31 | 2026-12-29 | Treni | Miglioria | Chiuso in 0.7.0-treni.3 | P | Nomi italiani per le città solo di treno. Le meno note restano come nei dati, vedi 13. |
| 19 | 2026-12-29 | Treni | Funzione | Chiuso in 0.7.0-treni.2 | G | Tappa 3, scanner treni: tutte le fonti usabili e citate, file dati separato, riepilogo delle differenze, `Aggiorna_Dati.bat` esteso. |
| 18 | 2026-12-29 | Treni | Funzione | Chiuso in 0.7.0-treni.1 | G | Tappa 2, città: aeroporti raggruppati per città, correzioni manuali, tappe per città. Ancora solo aerei. |
| 8 | 2026-11-01 | Scanner e sito | Funzione | Chiuso in 0.6.0 | G | Stagionali: Wikipedia + storico nello scanner, stato `annunciata`, prova del file con OurAirports + Wikipedia. |
| 9 | 2026-11-01 | Sito | Funzione | Chiuso in 0.5.0 | M | Impostazioni, Aiuto, Informazioni con fonti e changelog. Anticipato su richiesta di Davide, insieme a barra compatta, totali e nomi degli aeroporti. |
| 7 | 2026-11-01 | Sito | Funzione | Chiuso in 0.4.0 | M | Chiudi il giro: raggio, ritorni, riepilogo. |
| 6 | 2026-11-01 | Sito | Funzione | Chiuso in 0.3.0 | M | Multi-tratta: catena di tappe, aggiungi e togli tappe. |
| 5 | 2026-11-01 | Sito | Funzione | Chiuso in 0.2.0 | G | Sito base: mappa scura Leaflet, scelta partenza, archi, lista, filtri, legenda, versione visibile. |
| 12 | 2026-11-01 | Sito | Funzione | Chiuso in 0.2.0 | P | Ricerca con i nomi italiani: si può cercare "Torino" e "Milano". |
| 3 | 2026-11-01 | Scanner | Funzione | Chiuso in 0.1.0 | G | Scanner: giornate di omaxim + OurAirports, settimana ricostruita, filtro area, storico dal 4 ottobre, JSON nel formato aggiornato, `Aggiorna_Dati.bat`, con test. |
| 4 | 2026-11-01 | Scanner | Funzione | Chiuso in 0.1.0 | P | Unire `MLH` a `BSL`: sono lo stesso aeroporto. |
| 11 | 2026-11-01 | Scanner | Funzione | Chiuso in 0.1.0 | P | Togliere le rotte in elicottero: `type` = `heliport` in OurAirports più `AEI` e `VIF`. |
| 2 | 2026-11-01 | Dati | Decisione | Chiuso | P | Elicotteri: Davide ha deciso di toglierli tutti, Ceuta (JCU) compresa. Il lavoro è al punto 11. |
