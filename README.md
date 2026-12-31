# Dove_Volo

Un sito per costruire viaggi in più tappe con **voli e treni diretti in Europa**: parti da A, voli a B, poi a C, poi torni ad A o a un aeroporto vicino. È il fratello di [Dove_Arrivo](https://github.com/dedavi97/Dove_Arrivo), che fa lo stesso con i treni regionali italiani.

**Il sito:** [dedavi97.github.io/Dove_Volo](https://dedavi97.github.io/Dove_Volo/)

**Stato:** versione 0.7.2. Si sceglie una partenza, si aggiungono tappe in aereo o in treno diretto e si torna a casa o lì vicino, con chilometri, tempi e qualche numero sul viaggio. Vedi [STATUS_REPORT.md](STATUS_REPORT.md).

## Come funziona

Un programma Python sul PC raccoglie i dati in due file JSON, uno per i voli e uno per i treni. Il sito è statico: legge quei file, senza server e senza account.

## Aprire il sito sul PC

Serve Python 3, senza installare altro. Avvia `Apri_Sito.bat`: il sito si apre nel browser. Il doppio clic su `index.html` non basta, perché i browser non gli lasciano leggere i dati.

## Fonti dei dati

| Dato | Fonte | Licenza |
|---|---|---|
| Rotte, voli a settimana, giorni | File giornalieri di [omaxim/airline-route-data](https://github.com/omaxim/airline-route-data), ricavati da flightsfrom.com | Nessuna licenza indicata |
| Aeroporti | [OurAirports](https://ourairports.com/data/) | Pubblico dominio |
| Treni | 47 orari pubblici, elencati con licenza in `scanner/treni/fonti.json`; molti attraverso [Transitous](https://transitous.org/sources/) | Diversa per ogni fonte |
| Autobus (sul ramo di prova) | 69 orari pubblici, elencati con licenza in `scanner/autobus/fonti.json`, più le linee internazionali di Lux Express da Wikipedia | Diversa per ogni fonte |
| Posizione delle città | [GeoNames](https://www.geonames.org/) | CC BY 4.0 |
| Sfondo della mappa | [Natural Earth](https://www.naturalearthdata.com/), disegnato con [Leaflet](https://leafletjs.com/) | Pubblico dominio; Leaflet BSD-2 |
| Rotte stagionali e annunciate | Pagine degli aeroporti su [Wikipedia](https://en.wikipedia.org/) | CC BY-SA |

Dove_Volo è un progetto personale, aperto e gratuito. Scarica solo file pubblici e usa l'API ufficiale di Wikipedia.

## Aggiornare i dati

Serve Python 3, senza installare altro. Avvia `Aggiorna_Dati.bat`: scarica i dati, mostra cosa cambia e chiede "Pubblico? S/N". Prima chiede anche se aggiornare i treni: la prima volta scarica circa 1,3 GB, poi solo i file cambiati. Se rispondi `S` pubblica solo `dati/dove_volo.json` e, se li hai aggiornati, i treni in `dati/treni.json`; con qualsiasi altra risposta non cambia nulla.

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
