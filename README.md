# Dove_Vado

Un sito per costruire viaggi in più tappe con **voli, treni, autobus e traghetti diretti in Europa**: parti da A, voli a B, poi a C, poi torni ad A o a un aeroporto vicino. È il fratello di [Dove_Arrivo](https://github.com/dedavi97/Dove_Arrivo), che fa lo stesso con i treni regionali italiani.

**Il sito:** [dedavi97.github.io/Dove_Vado](https://dedavi97.github.io/Dove_Vado/)

**Stato:** versione 1.0.1. Si sceglie una partenza, si aggiungono tappe in aereo, treno, autobus o traghetto diretto, o per conto proprio, e si torna a casa o lì vicino, con chilometri, tempi e qualche numero sul viaggio. I viaggi si salvano nel browser, senza account, e si condividono come immagine o testo. Vedi [STATUS_REPORT.md](STATUS_REPORT.md).

## Come funziona

Un programma Python sul PC raccoglie i dati in quattro file JSON: voli, treni, autobus e traghetti. Il sito è statico: legge quei file, senza server e senza account.

## Aprire il sito sul PC

Serve Python 3, senza installare altro. Avvia `Apri_Sito.bat`: il sito si apre nel browser. Il doppio clic su `index.html` non basta, perché i browser non gli lasciano leggere i dati.

## Fonti dei dati

| Dato | Fonte | Licenza |
|---|---|---|
| Rotte, voli a settimana, giorni | File giornalieri di [omaxim/airline-route-data](https://github.com/omaxim/airline-route-data), ricavati da flightsfrom.com | Nessuna licenza indicata |
| Aeroporti | [OurAirports](https://ourairports.com/data/) | Pubblico dominio |
| Treni | 47 orari pubblici, elencati con licenza in `scanner/treni/fonti.json`; molti attraverso [Transitous](https://transitous.org/sources/) | Diversa per ogni fonte |
| Autobus | 69 orari pubblici, elencati con licenza in `scanner/autobus/fonti.json`, più le linee internazionali di Lux Express da Wikipedia | Diversa per ogni fonte |
| Traghetti | 13 orari pubblici, elencati con licenza in `scanner/traghetti/fonti.json`, più le rotte segnate su [OpenStreetMap](https://www.openstreetmap.org/copyright) | Diversa per ogni fonte; OpenStreetMap ODbL |
| Posizione delle città | [GeoNames](https://www.geonames.org/) | CC BY 4.0 |
| Sfondo della mappa | [Natural Earth](https://www.naturalearthdata.com/), disegnato con [Leaflet](https://leafletjs.com/) | Pubblico dominio; Leaflet BSD-2 |
| Rotte stagionali e annunciate | Pagine degli aeroporti su [Wikipedia](https://en.wikipedia.org/) | CC BY-SA |

Dove_Vado è un progetto personale, aperto e gratuito. Scarica solo file pubblici e usa l'API ufficiale di Wikipedia.

## Aggiornare i dati

I dati si aggiornano da soli ogni lunedì mattina, su GitHub. Se un mezzo perde di colpo troppi collegamenti restano quelli di prima. `Aggiorna_Dati.bat` serve solo per farlo a mano.

Per aggiornare i dati serve Python 3, senza installare altro. Avvia `Aggiorna_Dati.bat`: scarica i dati, mostra cosa cambia e chiede "Pubblico? S/N". Prima chiede anche se aggiornare treni, autobus e traghetti: la prima volta scarica quasi 2 GB, poi solo i file cambiati. Se rispondi `S` pubblica solo i file dati che hai aggiornato, nella cartella `dati`; con qualsiasi altra risposta non cambia nulla.

Ogni aeroporto è legato alla sua città, anche se è lontana: Beauvais è Parigi. Per cambiare un legame, per esempio dire che un aeroporto vale per due città, modifica `dati/correzioni_citta.json` e avvia `Rifai_Citta.bat`: ci mette pochi secondi, mostra i legami e non pubblica nulla.

Per i test automatici avvia `Esegui_Test.bat`. I test del sito richiedono Node; senza Node vengono saltati e te lo dice.

Per provare il sito da solo in un Chrome invisibile, a misura di telefono e di computer, avvia `Prova_Sito.bat`: dice cosa non va e apre la cartella con le schermate.

## Provare il test delle fonti

Serve Python 3, senza installare altro. Avvia `tools/test_fonti/Test_Fonti.bat`: scarica i file e scrive i risultati in `docs/REPORT_FONTI.md`, che resta sul tuo PC e non viene caricato nel repo.

## Documenti

- [STATUS_REPORT.md](STATUS_REPORT.md): a che punto siamo
- [BACKLOG.md](BACKLOG.md): cose da fare
- [CHANGELOG.md](CHANGELOG.md): cosa cambia a ogni versione
- [CLAUDE.md](CLAUDE.md): decisioni e note tecniche
