# CLAUDE.md · Dove_Vado

Ponte tra il PC di casa e quello di lavoro: qui c'è tutto ciò che serve per lavorare al progetto.

**File solo sul PC di casa, mai nel repo (scelta di Davide):** `HANDOFF_Dove_Volo_v1.md`, `docs/REPORT_FONTI.md`, `tools/test_fonti/note_report.md`, `docs/REPORT_FONTI_TRENI.md`, `tools/test_fonti_treni/note_report_treni.md`, `docs/REPORT_FONTI_AUTOBUS.md`. Sono in `.gitignore`: non caricarli. Dove l'handoff non coincide con questo file, vale questo file.

## Regole di lavoro

- Davide non è uno sviluppatore: spiega ogni scelta e ogni problema in parole semplici, con esempi. Si scrive in italiano.
- Tappe piccole, una alla volta: commit dedicato, test verdi, numero di versione, report a Davide.
- **Push solo dopo conferma esplicita di Davide.**
- Se qualcosa non torna o manca, chiedi a Davide prima di inventare. Le decisioni qui sotto non si riaprono.
- SemVer: PATCH per fix e piccole modifiche, MINOR per una nuova funzione. Il numero sale a ogni commit che tocca codice eseguito, mai per sola documentazione. Prima versione di codice: `0.1.0`. Tag `vX.Y.Z` per ogni versione.
- **Dalla 1.0 i viaggi salvati e le opzioni nei browser si conservano** (Davide): se cambia il loro formato, quello vecchio va letto e convertito.
- Versione in un solo punto del codice e sempre visibile nel sito.
- A ogni versione aggiorna README, STATUS_REPORT, BACKLOG, CHANGELOG, `tests/README.md` e questo file.
- Mai `git add -A` alla cieca: controlla `git status` e committa solo i file del progetto. Niente credenziali in file o in chat.
- Tutto ciò che si avvia da riga di comando ha il suo `.bat`.

## Il progetto

Sito per costruire viaggi multi-tratta con voli, treni, autobus e traghetti diretti in Europa. Esempio: parto da Torino e la mappa mostra le mete dirette; scelgo Bucarest, poi Tbilisi; con "Ultima tappa" vedo solo le mete da cui poi si torna; "Torna a casa" mostra i ritorni a Torino o entro X km (Malpensa); alla fine il riepilogo con compagnie, giorni e statistiche. La tappa è un posto in cui si va, non uno scalo.

**Nella v1:** qualsiasi aeroporto di partenza; per ogni tratta compagnie, voli a settimana e giorni; stagionali tratteggiate, con periodo se noto; raggio di ritorno impostabile (default 150 km).

I treni sono arrivati con la 0.7.0, vedi sotto. **Fuori:** prezzi ed elicotteri. Rimandati: compatibilità dei giorni tra tratte, link condivisibile, export.

## Architettura

- **Scanner Python locale:** scarica i dati e produce **un file JSON per i voli e uno per i treni**, con tipo, versione del formato e data. Per ogni file un solo punto del codice lo legge e lo scrive.
- **Sito statico:** vanilla JS, HTML e CSS, con Leaflet. Niente framework, build o server. Pubblicato su GitHub Pages.
- **`Aggiorna_Dati.bat`:** scansione > riepilogo delle differenze col file precedente (rotte nuove, sparite, cambiate) > "Pubblico? S/N" > commit e push **dei soli file dati**.
- Noi non facciamo scraping: scarichiamo file pubblici e usiamo l'API ufficiale di Wikipedia, con User-Agent descrittivo e richieste lente.
- Le chiamate dal browser verso siti di prenotazione vengono rifiutate (CORS): i dati live richiederebbero un server, che non vogliamo.
- Blocchi anti-bot: non si aggirano mai. Se una fonte blocca, si segnala e si cerca un'alternativa aperta.
- Fonti sempre citate nel sito con la licenza, in Informazioni.

## Dove sta

- Sito: https://dedavi97.github.io/Dove_Vado/ (GitHub Pages, ramo `main`, cartella radice). Si aggiorna da solo dopo ogni push.
- Repo: https://github.com/dedavi97/Dove_Vado
- Fino alla 0.16.1 si chiamava Dove_Volo. Nel codice il nome è cambiato con la 1.0.0; i passi fuori dal codice (repo, cartelle) sono in `CAMBIO_NOME.md`. Mai creare un nuovo repo `Dove_Volo`: GitHub smetterebbe di rimandare al nuovo.
- Dove_Arrivo è un prodotto diverso: nessuna integrazione, al massimo un aspetto simile (Davide).

## Struttura

| Percorso | Cosa contiene |
|---|---|
| `VERSIONE` | L'unico punto in cui è scritta la versione: la leggono scanner e sito |
| `index.html` | La pagina del sito |
| `sito/logica.js` | Ricerca, mete, filtri, testi e nomi italiani, senza mappa né pagina: è la parte testata |
| `sito/rete.js` | Aerei, treni e autobus insieme: luoghi, da dove si riparte, mete, giro misto, ritorni e riepilogo. Testato |
| `sito/viaggi.js` | I viaggi salvati nel browser: lettura, scrittura, controlli. Testato |
| `sito/condividi.js` | Il viaggio a parole: le righe dell'itinerario, usate da pagina, immagine e testo. Testato |
| `sito/immagine.js` | Le immagini da condividere, disegnate su un canvas |
| `sito/app.js` | Mappa, lista, ricerca, pannello |
| `sito/stile.css` | Stile: i colori stanno solo qui, come variabili |
| `sito/mondo.json` | Sfondo della mappa, il mondo intero, creato da `tools/prepara_mappa.py` |
| `sito/nomi.json` | Nomi di paesi e città sulla mappa, creato dallo stesso script |
| `sito/nomi.js` | Quali nomi mostrare e dove, senza sovrapporli. Testato |
| `sito/vendor/leaflet/` | Leaflet 1.9.4, salvato nel sito con la sua licenza |
| `tools/sito_locale.py` | Il server per provare il sito, usato da `Apri_Sito.bat` |
| `dati/dove_vado.json` | Il file dati, creato alla prima pubblicazione. Il lato Python lo legge e scrive solo da `scanner/dati_file.py` |
| `dati/correzioni_citta.json` | Scelte a mano sui gruppi di aeroporti. Lo scanner lo legge e non lo scrive mai |
| `scanner/citta.py` | Raggruppa gli aeroporti per città |
| `dati/treni.json` | I collegamenti diretti in treno. Il lato Python lo legge e scrive solo da `scanner/treni/file_treni.py` |
| `scanner/treni/` | Treni: `fonti.json` (elenco e licenze), `scarica.py`, `leggi_gtfs.py`, `luoghi.py` (stazione > città), `analisi.py` (coppie e treni spezzati), `frequenza.py` (ogni quanto passa), `costruisci.py`, `differenze.py` |
| `dati/autobus.json` | I collegamenti diretti in autobus. Il lato Python lo legge e scrive solo da `scanner/treni/file_treni.py`, con tipo `dove_vado_autobus` |
| `scanner/autobus/` | Autobus: `fonti.json`, `linee_note.json` (linee scritte a mano, con fonte e data) e `costruisci.py`. Il resto lo prende da `scanner/treni/` |
| `dati/traghetti.json` | I collegamenti diretti in traghetto. Lato Python solo da `scanner/treni/file_treni.py`, con tipo `dove_vado_traghetti` |
| `scanner/traghetti/` | Traghetti: `fonti.json`, `porti.json` (porto > città), `linee_note.json` (linee di OpenStreetMap scelte a mano) e `costruisci.py`. Il resto lo prende da `scanner/treni/` |
| `scanner/compagnie.py` | Nomi delle compagnie scritti a mano e sigle doppie da unire |
| `scanner/fonti.py` | Download e cache |
| `CAMBIO_NOME.md`, `tools/cambia_nome.py` | Il cambio di nome del progetto, eseguito con la 1.0.0. Lo script si può cancellare |
| `scanner/area.py` | Aeroporti dell'area, eliporti, alias `MLH` |
| `scanner/settimana.py` | Ricostruzione della settimana |
| `scanner/costruisci.py` | Storico, stati e contenuto del file |
| `scanner/wikipedia.py` | Lettura delle pagine degli aeroporti e riassunto per rotta |
| `scanner/differenze.py` | Riepilogo delle differenze |
| `scanner/automatico.py` | L'aggiornamento senza domande: soglie, motivi e avvisi |
| `.github/workflows/aggiorna-dati.yml` | Lo avvia su GitHub: lunedì aggiorna, giovedì tiene viva la copia dei file |
| `scanner/pubblica.py` | Commit e push dei soli file dati |
| `scanner/__main__.py` | Il flusso completo |
| `cache/` | File scaricati dallo scanner, ignorati da git |
| `tools/test_fonti/` | Test delle fonti della Tappa 1: `test_fonti.py`, `Test_Fonti.bat` |
| `tools/test_fonti/dati_scaricati/` | File scaricati (156 MB), ignorati da git, riscaricabili |
| `tools/test_fonti_treni/` | Treni, Tappa 1: `citta.py` e `test_fonti_treni.py`. Il resto lo prende da `scanner/treni/`; i file scaricati (1,7 GB) sono in `cache/treni/`, ignorati da git |
| `tools/test_fonti_autobus/` | Autobus, Tappa 1: `fonti.json` e `test_fonti_autobus.py`. Usa il lettore di `scanner/treni/`; i file scaricati (400 MB) sono in `cache/autobus/` |
| `tools/test_github/` | Controlla se le fonti rispondono dal computer su cui gira. |
| `tests/` | Test del progetto, vedi `tests/README.md` |
| `tests/prova_browser.mjs` | Prova del sito in un Chrome invisibile, telefono e PC. Le schermate vanno in `tests/schermate/`, ignorate da git |

## Comandi

- Aprire il sito: `Apri_Sito.bat`.
- Sfondo della mappa: `tools\Prepara_Mappa.bat`, serve di rado.
- Aggiornare i dati: `Aggiorna_Dati.bat`. Opzioni: `--prova FILE` scrive in FILE senza toccare git, `--senza-omaxim` produce un file senza frequenze, `--solo-treni`, `--solo-autobus` e `--solo-traghetti` aggiornano solo quelli (circa un minuto a file già scaricati).
- Provare l'aggiornamento automatico: `Aggiorna_Dati.bat --automatico --prova CARTELLA`. Senza `--prova` pubblica da solo.
- Rifare i gruppi di aeroporti dopo una modifica alle correzioni: `Rifai_Citta.bat`. Non scarica le rotte e non pubblica.
- Test automatici: `Esegui_Test.bat`. Scanner e test Python usano solo la libreria standard; i test del sito richiedono Node e vengono saltati se manca.
- Prova del sito in Chrome: `Prova_Sito.bat`, circa 30 secondi. A ogni versione che tocca il sito va eseguita e le schermate vanno guardate. Opzioni: `tel`, `pc`, `--solo ritorno`.
- Test delle fonti dei treni: `tools\test_fonti_treni\Test_Fonti_Treni.bat`, circa un minuto a file già scaricati. `--aggiorna` riscarica tutto. Le parole del report stanno in `note_report_treni.md`.
- Test delle fonti degli autobus: `tools\test_fonti_autobus\Test_Fonti_Autobus.bat`, circa un minuto a file già scaricati.
- Test delle fonti: `tools\test_fonti\Test_Fonti.bat`. Aggiungi `--aggiorna` per riscaricare tutto. Usa solo la libreria standard di Python.
- Per la parte a parole del report si cambia `note_report.md`, non `docs/REPORT_FONTI.md`, che viene riscritto a ogni esecuzione. Senza `note_report.md` (PC di lavoro) lo script scrive solo le tabelle.

## Decisioni del 1° novembre 2026

1. **Fonte principale: i file giornalieri di omaxim** (`days/`), sommati da noi. Non il file settimanale, che è fermo. Noi scarichiamo solo file pubblici. Davide conosce il modo in cui omaxim ottiene i dati e ha accettato.
2. **Jonty è tolto dalle fonti:** ha la stessa origine di omaxim, quindi non è una riserva.
3. **Wikipedia fa da rete di sicurezza.**
4. **flightsfrom non si usa e non si contatta.**
5. **Il sito non dipende mai dalle frequenze.** `voli_sett` e `giorni` possono mancare: vuoti, mai zero. Senza omaxim lo scanner produce comunque un file e il sito mostra solo le compagnie.
6. **Regola stagionali:** una rotta assente adesso resta visibile come `stagionale` se Wikipedia la segna Seasonal oppure se è stata vista negli ultimi 12 mesi. Altrimenti si nasconde, ma resta nel file.
7. **Storico iniziale:** alla prima esecuzione lo scanner importa il file omaxim del 4 ottobre 2026 (orario estivo), con `vista_ultima` uguale alla sua data.
8. **Niente elicotteri:** fuori tutte le rotte da e per gli eliporti, Ceuta compresa, vedi sotto.
9. **Compagnie senza nome:** dalla 0.16.1 i nomi mancanti si scrivono in `scanner/compagnie.py`, dopo averli controllati. Quello di omaxim, se c'è, vince. Una sigla sconosciuta resta sigla.

### Come si combinano omaxim e Wikipedia (dalla 0.6.0)

Per una rotta **che non vola** nella settimana ricostruita:
- `begins` o `resumes` con data futura, nessuna compagnia normale o stagionale: `annunciata`.
- "Normale" su Wikipedia: `attiva` senza frequenze, ma solo se omaxim manca del tutto o se a quell'aeroporto mancano dei giorni. Con la settimana completa la rotta non vola. Vale anche per l'aeroporto d'arrivo: se ha la settimana completa e verso l'origine non parte niente, la rotta non è attiva (era il caso Groningen-Guernsey). Se omaxim non ha mai visto l'aeroporto non c'è conferma, quindi non entra: è una scelta prudente.
- Seasonal su Wikipedia, o vista negli ultimi 12 mesi: `stagionale`. Altrimenti `nascosta`. È `nascosta` anche una Seasonal mai vista da omaxim e senza il ritorno.

Una rotta **che vola** è sempre `attiva`; se è Seasonal ha anche `stagionale_wiki: true`. Una compagnia che vola tutto l'anno batte la stagione delle altre. I charter non contano.

Se Wikipedia non risponde si conserva ciò che c'era: `stagionale_wiki` e `periodo` restano, e gli annunci restano finché la data non passa. Il flag `--senza-wikipedia` la salta.

### Storico iniziale: due dettagli

- Il file del 4 ottobre si scarica dal suo commit preciso, non dall'ultima versione: se omaxim riparte e lo sovrascrive, lo storico iniziale non cambia.
- Quel file ha voli e giorni per rotta, non per compagnia. Le rotte importate hanno quindi solo le compagnie, con `voli_sett` e `giorni` vuoti.

## Area: Europa larga

Una rotta vale solo se **entrambi** gli aeroporti sono nell'area. Paesi inclusi (codici ISO):
- UE27, GB, IE, NO, IS, CH, LI
- Balcani: AL, BA, ME, RS, MK, XK
- MD, UA, BY
- TR (intera), GE, AM, AZ, CY
- Territori: FO, GI, IM, JE, GG, SJ
- Russia solo europea: RU con longitudine < 60° E

Canarie, Azzorre e Madeira sono già dentro ES e PT. Melilla (MLN) resta dentro. Il paese si prende da OurAirports: BON, CUR, SXM e simili, che omaxim segna come Europa, restano fuori.

### Eliporti e codici particolari

Verificati il 1° novembre 2026.

| Codice | Cos'è | Esito |
|---|---|---|
| `MLH` | EuroAirport Basilea-Mulhouse-Friburgo, ICAO `LFSB`: lo stesso aeroporto di `BSL` con un secondo codice | Da unire a `BSL` nello scanner, altrimenti sulla mappa compare due volte |
| `AEI` | Eliporto di Algeciras, che omaxim chiama "Airport". OurAirports non lo conosce | Fuori |
| `VIF` | Eliporto di Vieste. OurAirports non lo conosce | Fuori |
| `JCU` | Eliporto di Ceuta: ha solo rotte in elicottero | Fuori |
| `TQR` | Eliporto delle Tremiti | Fuori |
| `VRY` | Eliporto di Værøy | Fuori |

Regola per lo scanner: fuori ogni aeroporto con `type` = `heliport` in OurAirports, più l'elenco fisso `AEI`, `VIF`. Il controllo ha guardato tipo e nome: se ne emergono altri, si aggiungono all'elenco.

## Formato del file dati

Regola generale: `giorni` = 7 caratteri da lunedì a domenica, `1` = vola. Esempio di riferimento:

```json
{
  "tipo": "dove_vado_dati",
  "versione_formato": 1,
  "aggiornato": "2026-11-08",
  "fonti": [{"nome": "...", "url": "...", "licenza": "...", "data": "..."}],
  "compagnie": {"W6": "Wizz Air"},
  "aeroporti": {
    "TRN": {"nome": "Torino Caselle", "citta": "Torino", "paese": "IT", "lat": 45.20, "lon": 7.65,
            "settimana_dal": "2026-11-02", "settimana_completa": true}
  },
  "rotte": [
    {"da": "TRN", "a": "OTP", "stato": "attiva", "stagionale_wiki": false, "km": 1400, "durata_min": 135,
     "compagnie": [{"iata": "W6", "voli_sett": 4, "giorni": "1010101"}],
     "periodo": null, "vista_ultima": "2026-11-08", "fonte": "omaxim"}
  ]
}
```

- `stato`: `attiva` (presente nella settimana ricostruita), `stagionale` (vedi regola), `annunciata` (su Wikipedia con "begins" e data futura), `nascosta` (sparita da più di 12 mesi, oppure stagionale solo su Wikipedia e in un verso solo: resta nel file, il sito non la mostra). `nascosta` è il modo in cui si applica la regola stagionali.
- `citta` viene da omaxim, perché OurAirports dà il comune ("Ferno" per Malpensa). Si importa alla prima esecuzione e poi si conserva dal file precedente; per un aeroporto nuovo si usa OurAirports.
- `compagnie` in cima può avere un nome vuoto: il sito mostra il codice.
- Una compagnia in una rotta può avere `iata: null` e `nome`: Wikipedia dà i nomi, non i codici. Il codice c'è solo se il nome è già nell'elenco.
- `vista_ultima` è vuota per le rotte viste solo su Wikipedia (`fonte: "wikipedia"`).
- `vista_ultima` non supera mai la data di oggi, anche se le giornate di omaxim guardano una settimana avanti.
- Con `settimana_completa: false` uno `0` in `giorni` vuol dire "non visto", non "non vola".
- `stagionale_wiki` è separato da `stato`, perché una rotta può volare adesso ed essere stagionale.
- `periodo` ha `dal` e `al`, da begins, resumes ed ends.
- `km` si calcola dalle coordinate; `durata_min` è la mediana calcolata dagli orari.
- `voli_sett` e `giorni` sono per compagnia; `vista_ultima` si salva dalla 0.1.0.

## Come si ricostruisce la settimana

Per ogni aeroporto e giorno della settimana si prende la giornata più recente che lo contiene, poi si contano i voli per rotta e compagnia. Si usano solo le giornate dall'ultimo cambio d'orario (ultima domenica di marzo e di ottobre), al massimo 42; se sono meno di 7, le ultime 7.

Formato di un volo nei file giornalieri: `[meta, compagnia, numero, partenza, arrivo, fuso_partenza, fuso_arrivo]`, con i fusi in minuti. Esempio: `["FRA", "EN", "EN297", "06:00", "07:25", "60", "60"]`.

## Sito: come deve essere

Tema scuro, mobile first, font Inter (codici IATA in JetBrains Mono), touch target di almeno 44 px. Colori come variabili CSS, un colore = un significato:
- sfondo `#0E1116`, superfici `#161B22`, bordi `#2A313C`, testo `#E6EDF3`, secondario `#9AA4B2`
- blu `#4FA3FF` = rotta aerea attiva; rosa `#F07FC4` = treno; giallo `#F5E04B` = autobus; rosso `#FF3B30` = traghetto; marrone `#BD8357` = spostamento scritto a mano
- azzurro `#A9D2FF`, rosa `#F9C2E2` e giallo `#FBF2B0` chiari = aeroporti, stazioni e fermate da cui partire, o fuori raggio. Non grigi: a Davide si confondevano con i nomi delle città
- arancio `#F2A33A` tratteggiato = stagionale o annunciata
- bianco spesso = tratte già nel giro
- verde `#3DD68C` = ritorni dentro il raggio; grigio = possibili ma fuori raggio (niente linee: punto chiaro spento)

Il disegno di partenza, tre momenti nella stessa pagina. Dalla 0.7.0 la schermata è un'altra: vale "Schermata" e "Tutto nel pannello" più sotto.
1. **Partenza:** header "Dove_Vado" + versione; campo "Partenza" con ricerca per città o codice; mappa con archi dall'aeroporto scelto; legenda; pannello in basso trascinabile con "N mete dirette", filtri a pillola (Attive, Stagionali, Paese) e lista: codice, città, voli/sett, compagnie, pallini dei 7 giorni, pulsante "+". Toccare un punto sulla mappa equivale al "+".
2. **Tappe successive:** in alto la catena a pillole (TRN > OTP > "scegli tappa 3") e "Ricomincia"; mappa con il giro in bianco e gli archi dall'ultima tappa; stessa lista.
3. **Chiudi il giro:** cursore "Ritorno entro X km da [partenza]" (0-400, passo 10) con cerchio verde sulla mappa; lista dei ritorni nel raggio con distanza dalla partenza; card riepilogo con ogni tratta, compagnia e giorni. Deve essere possibile togliere una tappa.

Come è stato realizzato, oltre il disegno:
- Le rotte stagionali sono già tratteggiate perché i dati le hanno già; Wikipedia arriva con la 0.6.0.
- Sopra i 900 px di larghezza il pannello diventa una colonna a sinistra.
- **Schede:** Giro, Opzioni, Aiuto, Info. Usano l'indirizzo (`#aiuto`) così il tasto Indietro del telefono funziona. Le fonti con licenza stanno in Info; nel pannello restano la data e il rimando. Il testo di Novità viene da `CHANGELOG.md`: va scritto in parole semplici e corte, e ogni versione deve avere la sua voce, lo controlla un test. Ogni versione è un `details`, aperta solo l'ultima. Le versioni di prova di un ramo si riuniscono in quella finale.
- **Impostazioni:** in `localStorage` di quel browser. Se la memoria non c'è, valgono i valori iniziali.
- Toccare la riga di una meta la evidenzia; aggiungerla come tappa si fa col "+" o toccando il punto in mappa.
- Il giro è `stato.tappe` in `sito/app.js` (ogni tappa ha anche il mezzo, vedi sotto): la prima è la partenza, le mete si cercano dall'ultima. Si può ripassare da un aeroporto già visitato, purché non sia l'ultima tappa.
- **Togliere una tappa:** il sito non sceglie mai una tratta: le altre tappe restano e quella mancante è da scegliere (vedi sotto). Togliendo la partenza, la tappa dopo diventa partenza.
- Scegliere un aeroporto dal campo Partenza inizia un giro nuovo. Ricomincia e la ✕ del campo azzerano tutto, senza chiedere conferma; "Riprendi" rimette l'ultimo viaggio tolto.
- **Annulla il rientro** torna ad aggiungere tappe, da entrambe le fasi. Toglie il ritorno solo se era stato scelto con "Scegli" (`stato.ritornoAggiunto`); una tappa aggiunta col "+" resta. "Cambia il ritorno" invece torna alla scelta.
- **Casetta in alto (0.12.2, chiesta da Davide):** prima schermata da ovunque, come Ricomincia. Se si è già lì non azzera, o si perderebbe "Riprendi".
- Nel sito il nome si scrive "Dove Vado", con lo spazio. Repo, indirizzo e cartella sono `Dove_Vado`: nei link lo spazio non funziona, lo controlla un test.
- Con il dito niente pulsanti + e − sulla mappa: si ingrandisce con due dita.
- **Fasi del giro** (`stato.fase` in `sito/app.js`): `tappe` si aggiungono tappe, `ritorno` si sceglie come tornare, `chiuso` c'è il riepilogo. Il ritorno è l'ultima voce di `stato.tappe`.
- "Torna a casa" (`chiudiGiro`) compare da due tappe in su. Se l'ultima tappa è già la partenza (TRN > OTP > TRN) si passa subito al riepilogo.
- Togliere una tappa da un giro chiuso riporta alla scelta del ritorno; con meno di due tappe si torna ad aggiungere tappe.
- La lista dei ritorni mostra solo quelli nel raggio. Quelli fuori sono solo in mappa, grigi e non selezionabili. Le stagionali restano tratteggiate anche in verde e in grigio.
- Il raggio parte da quello delle impostazioni; se lo muovi durante la scelta vale fino a Ricomincia.
- I tempi del riepilogo sono solo a bordo, senza soste. Se manca la durata di una tratta il totale dice "almeno".
- Il riepilogo non confronta i giorni delle tratte: è rimandato alla v2 e il sito lo scrive.

Sempre raggiungibili: Impostazioni (raggio predefinito, ecc.), Aiuto, Informazioni (versione, changelog in parole semplici, fonti e licenze, data dei dati). Stati vuoti che spiegano il perché: "Da qui nessun volo diretto nell'area", "Nessun ritorno entro 150 km: prova ad allargare il raggio".

## Treni

Fatti sul ramo `feature/treni`, versioni da `0.7.0-treni.1` a `0.7.0-treni.18`, e uniti in `main` con la 0.7.0 il 31 dicembre 2026, su richiesta di Davide e prima della prova sul telefono. Per un lavoro grande si rifà così: ramo a parte, versioni con suffisso, report a ogni tappa, unione solo con l'ok di Davide.

**Decisioni di Davide (dicembre 2026):**
- Costruzione tutta manuale, tappa per tappa. Una tappa è un **aeroporto** o una **città con treni**, mai un gruppo: raggruppati o sdoppiati a Davide non piacciono.
- Passando da un mezzo all'altro si sceglie tra i luoghi vicini in elenco con la distanza: 50 km, allargabile. La città con cui l'aeroporto è venduto c'è sempre (Parigi per Beauvais, 69 km).
- Solo treni **diretti**. Orari mai mostrati. Durata e km sì, se i dati lo permettono.
- Ritorno: volo diretto, treno diretto, vicino a casa. Lo scalo è diventato "Ultima tappa".
- Stessa area dei voli, accettando zone con pochi dati.
- Fuori: prezzi, orari, proposte automatiche, treni con cambio in una tratta sola.
- Si prova senza i centri sotto i 15.000 abitanti privi di aeroporto.
- Durata: si mostra la più frequente; "il più veloce" solo se la differenza supera mezz'ora.
- Si usano tutte le fonti usabili, anche con licenza non indicata o non commerciale, citandole e tenendole separate.
- Filtro sulla durata, per togliere le mete esagerate. Di partenza nessun limite: con 6 ore un verso si vedeva e l'altro no.
- Gli autobus a lunga percorrenza sono un'idea per dopo: una cosa alla volta.
- File dati dei treni separato: se manca o è rotto, il sito funziona solo con gli aerei.

**Città (dalla 0.7.0-treni.1):**
- La sezione `citta` di `dati/dove_vado.json` ha per ogni città `nome`, `paese`, `lat`, `lon`, `aeroporti`. Il codice è `g` + numero GeoNames, oppure `a` + IATA per gli aeroporti senza una città da 15.000 abitanti con lo stesso nome. Nel sito serve solo a sapere con quale città è venduto un aeroporto, e può mancare.
- Si raggruppa per **nome** (`citta` di omaxim), mai per vicinanza: il centro più vicino a Kalymnos è in Turchia, quello più vicino all'Elba è Piombino.
- **Un aeroporto può valere per due città.** Regola nata dal dubbio di Davide su Bergamo: se accanto all'aeroporto c'è una città vera vale per tutte e due (BGY, TSF, BVA, CRL, LTN, LBC, RDO, VST); Orly è solo Parigi. Le scelte stanno in `dati/correzioni_citta.json`.
- **Se accanto non c'è una città vera** vale solo per quella che serve (0.16.1): Hahn è Francoforte, Shannon è Limerick, OGU è Ordu e Giresun. Il nome leggibile va aggiunto a `NOMI_AEROPORTI`. Ercan è rimasto da solo: con Nicosia di mezzo c'è la linea verde.
- Se `dati/dove_vado.json` arriva senza la sezione `citta`, si rifà con `Rifai_Citta.bat`.

**Sito con i treni (dalla 0.7.0-treni.3):**
- Una tappa è `{ id, mezzo, da }`: dove arrivo, con cosa, da dove parto. `da` può essere diverso dalla tappa prima (atterro a MXP, il treno parte da Milano): in mezzo c'è uno spostamento, che non si conta nei totali e si mostra solo tra città diverse.
- `id` è un codice IATA o un codice del file dei treni. La stazione di un aeroporto (`xCDG`) è lo stesso luogo dell'aeroporto (`CDG`).
- Partendo da un aeroporto e prendendo subito il treno altrove, la partenza del giro diventa quella città (`accoda` in `sito/app.js`). Partendo da una città e volando, la partenza resta la città.
- Si propone la città di vendita con più treni, non la più vicina: la stazione dentro l'aeroporto ha pochi treni e resta in elenco.
- **Il sito non inventa tratte** (segnalato da Davide): `togliTappa` lascia `mezzo: null`, `modiDiretti` elenca i collegamenti veri e sceglie l'utente. Finché c'è un buco il pannello mostra solo quella domanda.
- **"Tutti" in partenza (0.11.0, chiesto da Davide):** `luoghiDiPartenza` in `sito/rete.js`, con `stato.mezzo` vuoto. Una città con più mezzi ha un segno solo, quello del più raro: porto, poi treno, poi autobus. Colori pieni, perché quelli chiari insieme si confondono. È la scelta iniziale dalla 0.12.1 (Davide).
- Il selettore Aereo/Treno c'è solo prima della partenza. Il mezzo scelto resta anche dopo Ricomincia.
- **Viaggio al centro (dalla 0.7.0-treni.6, chiesto da Davide):** il pannello è un itinerario in verticale (`disegnaItinerario`), poi una domanda alla volta ("Dove vai da Milano?") con aerei e treni in una lista sola (`meteInsieme`). `stato.da` e `stato.punti` sono `{ aereo, treno }`, perché i due mezzi possono partire da posti diversi. Paese, stagionali e scelta di aeroporto o stazione sono dietro "Filtri"; ricerca e filtro per mezzo si azzerano a ogni tappa.
- **Aerei e treni (dalla 0.7.0-treni.7, chiesto da Davide):** aspetto diverso ma stesse informazioni negli stessi posti. Aereo tondo e blu, treno quadrato e rosa (`tessera`, `Quadrato`, `coloreMeta`). La frequenza viene da `testoFrequenza`: "voli/sett" o "giorni/sett", dove 7 vuol dire almeno 26 giorni su 28. I pallini dei giorni restano solo ai voli, perché dei treni sappiamo quanti giorni ma non quali.
- "Tutti / Aerei / Treni" è sempre in vista sopra la lista, anche nel ritorno. La durata massima dei treni sta in Opzioni, non tocca i ritorni e l'avviso dice sempre quanti treni nasconde: un limite nascosto aveva già fatto sparire Vienna-Venezia.
- **Zoom (dalla 0.7.0-treni.8, chiesto da Davide):** aggiungendo una tappa lo zoom non cambia; `portaInVista` la mette al centro solo se è fuori vista. Si inquadra tutto solo partendo dalla ricerca, tornando a casa, togliendo tappe e cambiando filtri.
- **Nomi sulla mappa (dalla 0.7.0-treni.9, chiesto da Davide):** vengono da Natural Earth, già in italiano, con lo zoom da cui mostrarli. `NOMI_BREVI` in `tools/prepara_mappa.py` li allinea a quelli della lista: Natural Earth scrive Ragusa per Dubrovnik e Candia per Heraklion. Il nome di un paese si sposta al massimo di 0,7 gradi: spostandolo di più, da telefono la Svizzera finiva in mare.
- **Torna a casa (dalla 0.7.0-treni.13):** `gruppiRitorno` in `sito/rete.js`. "Casa" è la partenza o un altro punto della stessa città (da Milano, anche Linate). I gruppi: volo diretto, treno diretto, vicino a casa. Quelli vuoti stanno in fondo, spenti, con il motivo.
- **Schermata (dalla 0.7.0-treni.17, chiesto da Davide):** la domanda è il titolo del pannello, che resta fermo; sotto scorrono itinerario, comandi (`.comandi`, fissi solo su schermo largo) e mete. `inizioPannello` decide da dove si parte: da telefono dalle mete, con l'itinerario subito sopra. Ogni tratta è un `details`, chiuso finché il viaggio non è completo; gli avvisi arancio si vedono anche da chiusa. Una sola azione piena, "Torna a casa". Prima, da telefono alla terza tappa non si vedeva nessuna meta: ogni riga nuova sopra la lista va pesata.
- **Tutto nel pannello (dalla 0.7.0-treni.18, chiesto da Davide):** in alto solo nome e schede. Il campo Partenza sta nel pannello e c'è solo prima di partire; da telefono, quando si scrive, il pannello sale (`vaiAFermata(2)`) e va abbassato prima di inquadrare la mappa (`scegliTrovato`). Sotto alla domanda "Ricomincia" e "Torna a casa" affiancati; con una tappa sola si legge "Cambia partenza". Ricomincia resta senza conferma, ma `stato.precedente` permette "Riprendi". Da 900 px in su la mappa è a tutta altezza e le altre schede coprono il pannello, non la mappa.
- **Spostamenti (dalla 0.7.0-treni.17, dubbio di Davide):** le tappe sono posti in cui si va, non scali. Quindi da Malpensa a Milano non si segna, da Trieste a Udine sì (`stessaCitta` in `sito/rete.js`, `daSegnare` in `sito/app.js`, opzione `spostamentiCitta`).
- **Ultima tappa (dalla 0.7.0-treni.16, chiesto da Davide):** non è uno scalo per tornare in fretta, ma ancora una meta, con la condizione che da lì ci sia un diretto per casa o entro il raggio. Quindi è un filtro della lista delle mete (`stato.filtri.versoCasa`, `portanoACasa`), e l'ordine non cambia mai per rapidità. Si spegne a ogni tappa aggiunta. Il ritorno verde sulla mappa c'è solo per la meta toccata: disegnandoli tutti, da Vienna erano 166 e non si leggeva niente.
- Il ritorno può partire da un posto vicino alla meta, con lo stesso limite di distanza tra stazione e aeroporto delle Opzioni. Non si riparte mai da dove si è già. Senza stagionali, nemmeno il ritorno può esserlo.
- **Statistiche (dalla 0.7.0-treni.12):** `statisticheGiro` in `sito/rete.js`, solo a viaggio completo. Tra le città contano anche i posti da cui si riparte (Udine), non la partenza. La tratta più rara si confronta in giorni a settimana; dove la frequenza manca si dice, non vale zero.
- **Niente scelte implicite (dalla 0.7.0-treni.11, chiesto da Davide):** ogni soglia o preferenza decisa da noi va in Opzioni, con il valore di oggi come partenza. L'elenco e i valori ammessi sono in `IMPOSTAZIONI_INIZIALI`, `CURSORI` e `SCELTE` di `sito/logica.js`; nella pagina basta un campo con `data-opzione`. Le scelte dello scanner non si possono cambiare dal sito, quindi sono elencate in fondo alle Opzioni: se cambiano, va aggiornato quel testo.
- Alzando il minimo dei treni rari, una tratta già nel viaggio resta (`trattaNelGiro` in `sito/rete.js`).
- Lo spostamento tra aeroporto e stazione si scrive con i km e un omino, senza "per conto tuo".
- Il nome di una tappa è la città (`nomeTappa`), la più vicina tra quelle con cui l'aeroporto è venduto: BGY si legge Bergamo.
- `modiDiretti` guarda anche gli arrivi nella stessa città: da Bucarest a Zurigo il volo arriva a ZRH e non in centro. Senza, il sito negava un volo vero.
- I treni sotto i 4 giorni su 28 stanno nel file ma il sito non li mostra (`MINIMO_GIORNI` in `sito/rete.js`, modificabile in Opzioni, vale anche per gli autobus): sono circa il 3%, per esempio Ulm-Udine 2 giorni su 28.
- Vienna-Udine è vero (Vienna-Venezia di giorno). Vienna-Milano non è in nessuna delle fonti controllate.
- Il file dei treni si carica dopo quello dei voli: se manca, il selettore non compare e resta il sito con i soli aerei.
- Il pulsante "Chiudi il giro" ora è "Torna a casa", vedi sopra.

**File dei treni (dalla 0.7.0-treni.2):**
- Si è scelta la strada A, le coppie già pronte, e non la B proposta nel report: servono la durata più veloce e quella più frequente di ogni coppia, che le linee non danno. Pesa 0,6 MB compressi.
- `mete[da]` è un elenco di `[a, più veloce, più frequente, km, [aziende], [fonti], giorni con treno su 28]`. Aziende e fonti sono posizioni negli elenchi in cima. Niente orari.
- **Più veloce o più frequente:** coincidono o quasi (entro 10 minuti) nell'86% dei casi, e differiscono di oltre mezz'ora nel 3%. Nel file ci sono tutte e due. La più frequente è a caselle di 10 minuti, pesata sui giorni.
- **La stazione di un aeroporto fuori città è un luogo a parte** (`x` + IATA, campo `aeroporto`). Contandola come la città, Parigi-Lilla dava 53 minuti invece di 65: era il treno da Charles de Gaulle.
- I treni regionali contano solo tra luoghi già sulla mappa: città con un treno a lunga percorrenza, con un aeroporto, o entro 15 km da un aeroporto (Gallarate). Senza l'ultima regola Malpensa perdeva le sue stazioni più vicine.
- `copertura` dice per ogni paese `buona`, `parziale`, `assente` o `senza ferrovie`: con `assente` il sito scrive "Dati dei treni non disponibili per questo paese".
- I codici delle città sono gli stessi dei voli, e il legame con gli aeroporti si decide nel sito.
- Il periodo è di quattro settimane e salta il Natale. Le fonti troppo corte usano le loro ultime quattro settimane.
- **Un raggio fisso intorno agli aeroporti non funziona** (misurato su 290 aeroporti): a 20 km trova la città giusta senza altre in 163 casi. Malpensa è a 40 km da Milano ma a 6 da Gallarate.

**Trappole dei dati ferroviari:**
- **Treni spezzati al confine:** anche dentro la stessa fonte (ÖBB al Brennero e a Tarvisio, con lo stesso numero). Si uniscono con numero uguale, con almeno tre fermate uguali al minuto, o se la fonte dichiara il proseguimento. Sosta massima 30 minuti, 60 se il proseguimento è dichiarato o se fonte e numero sono gli stessi (a Tarvisio alcuni fermano 36). Nel dubbio no: un collegamento inventato è peggio di uno perso.
- **Treni che si incrociano:** a Copenaghen un treno danese e uno svedese, in direzioni opposte, hanno gli stessi minuti in più stazioni della stessa città, e venivano uniti: 333 collegamenti inventati. Dalla 0.7.2 le fermate uguali devono toccare almeno un'altra città.
- **Treni che cambiano numero:** `transfers.txt` di tipo 4 dice che chi è a bordo resta seduto. Lo leggiamo dalla 0.7.2, solo se il secondo treno parte da lì. Da Praga verso Villach non è dichiarato, quindi manca.
- **File che finiscono prima delle quattro settimane** (Renfe, Grecia): i giorni si contano solo dove la fonte copre davvero e si riportano a 28, in `scanner/treni/frequenza.py`. Sotto i 10 giorni coperti la frequenza resta vuota (solo autobus). Elron ha `a_tratti` in `fonti.json`: pubblica ogni linea per un periodo suo. I cali di Italo a fine gennaio 2027 invece vengono dal suo orario.
- **Varianti dello stesso treno:** la chiave `viste` di `ricuci` deve contenere anche i giorni. Senza, si perdeva una variante e 983 collegamenti risultavano più rari del vero.
- **Numero del treno:** serve per unire i pezzi. gtfs.de non ce l'ha, DELFI sì.
- **File pubblico di ÖBB:** non ha la parte italiana del diurno Vienna-Venezia. Il file con tutti gli operatori (copia Transitous) sì.
- **SNCF:** gli autobus "Car TER" sono segnati come treni.
- **Orari GTFS:** superano le 24:00 e usano il fuso dell'azienda, non della stazione.
- **Fermate a senso unico:** `pickup_type` e `drop_off_type`.
- **Stazioni negli aeroporti:** contano come la città, ma la durata si misura dalla stazione più centrale.
- **Elron (Estonia):** gli identificativi contengono virgole, quindi le righe non si possono tagliare alla prima virgola.
- **Finlandia:** Digitraffic risponde solo se si accettano risposte compresse.
- **Transitous può fermarsi:** la sera del 31 dicembre 2026 rimandava ogni file a un suo indirizzo interno. Da lì arrivano 92 indirizzi su 127: senza una copia vecchia in cache si perderebbe mezza Europa. Dalla 0.15.0 dopo tre errori di fila `scarica.py` lascia stare quel server e usa le copie.
- **Transitous:** scaricare i file da `api.transitous.org/gtfs/`, non interrogare l'API.

## Autobus

Fatti sul ramo `feature/autobus`, uniti in `main` con la 0.8.0 il 31 dicembre 2026. Davide vuole report schematici e corti.

- **Niente controllo a campione dei dati (Davide):** al suo posto un avviso, nel riepilogo del viaggio, sotto alla lista e in Info ("Quanto sono affidabili i dati").

- **Copertura (critica di Davide su Lux Express):** la Tappa 1 guardava solo i file che avevano "autobus" nel nome. Vanno misurate le corse di almeno 80 km in **tutti** i file, compresi quelli nazionali scaricati per i treni: così sono arrivati National Express, OnniBus, Vy e Volán. Dei 771 file di Transitous controllati si è letto prima solo l'elenco delle fermate, a distanza, per non scaricare 4,5 GB.
- **`da_treni`** in `fonti.json`: usa il file nazionale in `cache/treni/`, senza riscaricarlo. **`escludi`** toglie gli autobus che sostituiscono i treni (SJ, DSB, DB). **`azienda`** dà un nome unico dove il file scrive la linea (Aragona, Valencia).
- **`ESTENSIONE_MINIMA`:** in lettura si scartano le corse che non si allontanano di 50 km, altrimenti la Germania riempie la memoria.
- **Lux Express:** gli orari internazionali non sono in nessun file aperto: quello estone risponde 403 e il sito vieta la ricerca biglietti ai programmi. Le cinque linee vengono da Wikipedia in estone, in `linee_note.json`, senza durata né giorni propri. Dopo 180 giorni lo scanner avvisa di ricontrollarle. Tartu-Riga e Riga-Klaipėda non ci sono: la prima non è confermata, la seconda è stagionale.
- **BusOne** (dati italiani): solo uso non commerciale, va citato con la fonte originale.
- **Ancora assenti:** Ecolines, RegioJet internazionale, KTEL greci, Georgia, Armenia, Azerbaigian, Russia, Malta.
- **FlixBus:** file ufficiale, ODbL, orari in UTC, valido mesi. Turchia (Kamil Koç) a parte.
- **BlaBlaCar:** il file copre solo una settimana, quindi la frequenza va lasciata vuota.
- **Orari nazionali:** contengono anche gli autobus di paese. Nel test contano solo le corse di almeno 80 km.
- **Fonti inutilizzabili:** RegioJet (coordinate a -1), A-Express (nessuna corsa nel periodo), Optima Express e Centrotrans (scadute; Centrotrans ha solo linee di Sarajevo), Estonia internazionale (contiene solo voli interni), Slovak Lines (solo Bratislava-Vienna, sotto gli 80 km), Estremadura, Avanza Huesca, Interbus e AISA in Spagna (scadute tra il 2023 e il 2025).
- **Tratte interne su corse internazionali:** i file non dicono se sono in vendita. Nell'UE sono ammesse (regolamento 1073/2009) e si tengono; fuori, per esempio Berna-Zurigo, si scartano (`TRATTE_INTERNE`).
- **`dati/autobus.json`:** stesso formato dei treni, ma i giorni su 28 possono mancare. `copertura` è solo `parziale` o `assente`: nessuna fonte ha tutti gli autobus di un paese.
- **Un verso solo:** 2.240 su 52.634, soprattutto Turchia, ALSA, VD Express e ShowMeBus. Da Atene non parte nulla: ShowMeBus ha solo l'andata dall'Albania. Il sito scrive "solo andata nei dati".
- **Autobus nel sito (0.8.0-autobus.4):** treni e autobus sono "mezzi di terra" con le stesse regole: `TERRA` in `sito/rete.js` dice file e parole, `rete.mezzi` quali ci sono, `rete.terra[mezzo]` i dati. Un mezzo nuovo si aggiunge lì. I due file si caricano insieme e ognuno può mancare. I codici delle città coincidono, quindi una città è un luogo solo.
- **Soglia sugli abitanti (Davide):** solo per gli autobus, 50.000 di partenza, opzione `abitantiAutobus`. Una meta sotto la soglia è `piccola`: nascosta, contata nell'avviso (`meteNascoste`), trovata dalla ricerca. Non vale per gli aeroporti, per la partenza e per il ritorno proprio a casa. Milano passa da 225 a 176 mete, aeroporti compresi. Il file tiene tutto.
- Autobus gialli a rombo, linea appena curva dalla parte opposta all'aereo, così non copre quella del treno. In lista si legge "Bus": "Autobus" non ci sta.
- La navetta per l'aeroporto della città in cui si è già sta in fondo alla lista (`meteInsieme`), altrimenti da Londra le prime mete erano Gatwick e Heathrow.
- In Ucraina molte linee sono di singole persone: `nomeAzienda` scrive "Operatore locale" al posto del nome.

## Traghetti

Fatti sul ramo `feature/traghetti`, uniti in `main` con la 0.9.0 il 31 dicembre 2026.

- **Quali (Davide: "non quelli brevi, roba internazionale o grossa"):** da 50 km in su, e da 15 km tra due paesi (Calais-Dover). Valori in `scanner/traghetti/costruisci.py`.
- **Orari veri** da 13 fonti. **Il resto da OpenStreetMap** (ODbL): 225 linee scelte a mano in `linee_note.json`, senza giorni e a volte senza durata. Dopo un anno lo scanner avvisa di ricontrollarle.
- **Niente controllo a campione (Davide):** basta l'avviso nel sito.
- **Ottava voce di una meta:** 1 = solo d'estate, con i giorni vuoti. Nel sito è trattata come `stagionale`. Si ottiene leggendo gli stessi file a luglio: il prossimo, o quello scorso per chi non pubblica così avanti.
- **Porti:** `porti.json` lega il porto alla città. Un porto lontano da una città ha codice `p-…`. Coordinate precise: Hoek van Holland ed Europoort si confondevano.
- **Sito:** rosso a triangolo. Viola e turchese bocciati da Davide: uno si confonde col rosa dei treni, l'altro è un altro azzurro. Un colore nuovo deve avere una tinta che sulla mappa non c'è, in lista "Nave". Il mezzo si aggiunge in `TERRA` di `sito/rete.js`. Il gruppo "Traghetto diretto" nel ritorno c'è solo se la partenza ha un porto. Nessuna soglia sugli abitanti.
- **Trappole:** Hurtigruten e Havila pubblicano solo il verso nord (`solo_andata`, il ritorno si aggiunge senza durata né giorni); Åland ha codice AX e va trattata come FI; Corsica Ferries a dicembre non ha orari; Baleària esclusa, file scaduto a marzo 2025.

## Spostamenti a mano

Dalla 0.10.0, uniti in `main` con la 0.10.1 il 31 dicembre 2026.

- La tappa è `{ id, mezzo: "mano", da, nome, durata, km }` (`MANO` e `spostamentoAMano` in `sito/rete.js`). `durata` e `km` possono essere null: senza km vale la linea d'aria, senza durata il totale dice "almeno".
- Il modulo è `#mano`, aperto se c'è `stato.mano`: allora il pannello mostra solo quello e toccare una meta in mappa sceglie l'arrivo. Si apre dalla matita, dal ritorno, da una tratta vuota e quando non c'è nessuna meta.
- **Arrivo solo tra i luoghi noti**: detto a Davide, che ha dato l'ok a pubblicare così.
- Stesso disegno degli altri mezzi (chiesto da Davide): linea bianca piena, icona marrone a esagono. Ogni mezzo ha una forma sua.

## Viaggi salvati

Dalla 0.12.0, in `main` dalla 0.12.3. Quanti se ne vuole, senza scadenza, con nome modificabile.

- In `localStorage`, chiave `dove_vado_viaggi`.
- Con il viaggio si salvano i suoi luoghi. Se i dati non li hanno più, `aggiungiLuoghi` li rimette nella rete (`salvato: true`): si disegnano, ma non si trovano nella ricerca. Va richiamata a ogni `creaRete`, quindi si passa sempre da `rifaiRete`.
- `tratteSparite` non conta i mezzi il cui file non è stato letto: non sappiamo se la tratta c'è.
- Il segnalibro è pieno solo se il viaggio è salvato così com'è (`stato.salvato`). Niente salvataggio automatico delle modifiche: si sceglie tra "Aggiorna" e "Salva come nuovo".
- "Riprendi" compare solo se il viaggio tolto con Ricomincia non era salvato.

## Più aeroporti nella stessa città

Dalla 0.16.0. Chiesto da Davide: la tappa è Parigi, non Orly.

- `aeroportiCitta` in `sito/rete.js`: quelli venduti con la stessa città, anche lontani (Beauvais). `stato.da.aereo` resta l'aeroporto principale, `stato.altri` sono gli altri.
- `unisciPartenze` fa una riga per meta, mai doppioni. Se si parte da più aeroporti la meta ha `partenze`, e "+" o "Scegli" chiede da quale (`chiediAeroporto`): il sito non decide.
- Non vale per l'aeroporto da cui inizia il viaggio, che è stato scelto. Opzione `aeroportiCitta`, e "Aerei da" nei Filtri per tenerne uno.
- "Casa" resta l'aeroporto di partenza: partendo da Orly, tornare a Charles de Gaulle è "vicino a casa".

## Condividere

Dalla 0.13.0, in `main` dalla 0.14.0. Davide ha chiesto l'immagine della lista e quella della mappa: stanno in una sola, alta e stretta, con i totali e la mappa in alto e l'itinerario sotto. Dalla 0.14.0 si può scegliere un pezzo solo (Davide): mappa, lista, statistiche o testo.

- Solo a viaggio completo. Niente PDF né calendario: senza orari servono a poco.
- L'immagine si disegna da capo, non si fotografa la pagina: è uguale da telefono e da PC. Le frasi vengono da `descriviTappa` e `descriviTratta`, le stesse dell'itinerario; forme e misure invece sono ripetute in `immagine.js`: un mezzo nuovo va aggiunto anche lì.
- Chi riceve non è chi ha fatto il viaggio: "scritto da te" diventa "scritto a mano", "Torni" diventa "Ritorno".
- **Liste lunghe (0.14.0):** oltre `ALTO_MASSIMO` si divide in più immagini (`dividiRighe`), sempre su una tappa, che si ripete in cima a quella dopo. Una sola altissima verrebbe rimpicciolita dalle app di messaggi. Da `TAPPE_FITTE` in su la mappa scrive solo nomi e icone che non si coprono.
- Negli appunti sta un'immagine sola: se sono di più, dal PC si copiano una alla volta.
- Le statistiche del pannello e dell'immagine vengono dalla stessa `righeStatistiche`.
- `INDIRIZZO` in `sito/condividi.js` è scritto a mano.
- Il telefono lascia condividere solo nell'istante del tocco: per questo l'immagine si prepara all'apertura del foglio, non al tocco su "Condividi".

## Aggiornamento automatico

Dalla 0.15.0. Acceso con la 1.0.0, con l'ok di Davide: gira su GitHub Actions ogni lunedì e pubblica su `main`. Le prove si fanno sul ramo `feature/aggiornamento-automatico`. `Aggiorna_Dati.bat` resta per farlo a mano.

- **Al posto della domanda, tre soglie** in `scanner/automatico.py`: un mezzo che perde più del 10% dei collegamenti, un paese che ne perde metà (se ne aveva almeno 100) o gli aeroporti completi che calano di oltre il 30%. Quel mezzo resta com'era, gli altri si aggiornano. I cambi veri, finora, non hanno superato il 7%.
- Se qualcosa resta com'era l'esecuzione risulta fallita apposta: così GitHub manda l'email. Il motivo è in cima alla pagina dell'esecuzione.
- Un calo vero e forte resta bloccato finché Davide non aggiorna a mano.
- **Copia dei file:** sta nella cache di GitHub, che si cancella dopo 7 giorni senza uso. Per questo c'è il giro del giovedì. Se una fonte è ferma si usa la copia.
- **Wikipedia da GitHub (1.0.1):** alla prima pubblicazione vera non ha risposto, e nessuno se n'è accorto. Ora si riprova rispettando `Retry-After`, poi vale la copia in `cache/wikipedia_<data>.json` fino a 30 giorni, con un avviso in cima alla pagina dell'esecuzione. Senza copia l'esecuzione risulta fallita, così arriva l'email. Un 403 è un rifiuto: non si insiste.
- **Il sito va rifatto a richiesta** (`pages/builds`): per i commit fatti da un'azione GitHub Pages non riparte da solo.
- `Aggiorna_Dati.bat` prende da solo i dati nuovi da GitHub, se c'è solo quello.

## Trappole

- **omaxim salta delle giornate** e tiene online solo gli ultimi 28 file. A Natale 2026 mancavano due martedì di fila: con 21 giorni restavano 26 aeroporti completi su 573 e 974 rotte attive senza un volo (le teneva in vita Wikipedia). Con 42 giorni sono 246 e 100. Le giornate vecchie si usano solo dove manca quel giorno della settimana. Lo scanner ora avvisa se le settimane complete calano di oltre il 30%.
- **Nessuna giornata di omaxim è completa.** Sommandole, nel test 426 aeroporti dell'area su 582 hanno tutti e 7 i giorni. Per gli altri i numeri sono bassi: è il motivo di `settimana_completa`.
- **Il file settimanale di omaxim è fermo al 4 ottobre 2026** e ha ancora l'orario estivo.
- **omaxim può fermarsi all'improvviso:** è il lavoro di una sola persona.
- **Wikipedia:** il modello si chiama sia `Airport-dest-list` sia `Airport destination list`. La mappa da nome pagina a codice IATA passa da Wikidata (proprietà P238).
- **Wikimedia può rispondere `maxlag`:** bisogna aspettare e riprovare, e non salvare l'errore nella cache.
- **Voli in un verso solo:** se una stagionale è nota solo da Wikipedia e solo in un verso, quasi certamente è vecchia. Dalla 0.7.2 `nascondi_solo_andata` la mette `nascosta`, finché non compare il ritorno o non la vede omaxim.
- **Wikipedia può elencare rotte morte.** La pagina di Kiev dice "voli sospesi dal 2022" e poi le elenca tutte: senza controllo erano 183 rotte ucraine attive. Per questo `leggi_pagina` scarta le pagine che lo dichiarano prima della tabella, e un test verifica che nessuna rotta ucraina sia attiva. Il filtro è prudente, vedi BACKLOG #16.
- **Richieste a Wikipedia:** una a Wikidata per tutti i codici, poi le pagine a blocchi da 20, circa due minuti. Il risultato vale per la giornata in `cache/wikipedia_<data>.json`: per rifare la lettura va cancellato.
- **Rotte assenti da aeroporti con settimana incompleta:** diventano `stagionale` anche se magari volano in un giorno che manca. Nella prima prova 180 aeroporti su 603 non hanno la settimana completa.
- **Senza omaxim** le rotte conservano lo stato precedente finché non superano i 12 mesi: non sappiamo se volano, quindi non le segniamo come sparite.
- **Il push di `Aggiorna_Dati.bat`** spinge tutto il ramo: per questo lo scanner si ferma prima di iniziare se ci sono commit non pubblicati o se GitHub è più avanti.
- **Una compagnia con due sigle:** omaxim scrive ogni volo di Hebridean due volte (DCT502 e HBR502), e quelli di Wick a volte 3B e a volte EDC. `UNITE` in `scanner/compagnie.py` le unisce; se ne spunta un'altra coppia, si aggiunge lì. Non vale per i voli in codeshare tra compagnie vere.
- **Durate sporche:** nella prima prova 4 rotte su 17.520 hanno una durata assurda rispetto ai km (es. MRV>SUI, 219 km e 1435 minuti). Vengono dalla fonte e non sono corrette.
- **Sfondo mappa:** CARTO ora chiede una chiave e stampa "API KEY REQUIRED" sulle tessere. Per questo lo sfondo è Natural Earth salvato nel sito: il mondo intero, perché a Davide una mappa tagliata ai bordi non va bene. I nomi ci sono dalla 0.7.0-treni.9.
- **`maxBounds` di Leaflet:** se i limiti sono più piccoli di ciò che si vede allo zoom minimo, Leaflet ricentra la mappa e rovina l'inquadratura, soprattutto da telefono. `LIMITI_MAPPA` deve restare larga.
- **Strati della mappa:** archi e punti usano lo stesso canvas `disegno`. Confini e nomi stanno in due riquadri sotto, `confini` e `nomi`, con `pointer-events: none`: uno strato sopra ai punti bloccherebbe i tocchi.
- **Provare i tocchi con Chrome via CDP:** `Input.synthesizeTapGesture` non genera il clic, nemmeno su un link. Si usa `Input.dispatchTouchEvent`, con `touchStart` e `touchEnd`. Prima di toccare va aspettata la fine delle animazioni: scrivendo nel campo Partenza il pannello sale, e il tocco finiva sul posto vecchio.
- **Altezza della mappa:** la catena e i suoi messaggi la cambiano senza che scatti `resize`. Prima di inquadrare va chiamato `aggiornaMisureMappa()`, altrimenti da telefono le tappe finiscono sotto il pannello.
- **Nomi nei dati:** `citta` è in inglese. La traduzione è in `NOMI_ITALIANI` di `sito/logica.js`, con chiave il nome esatto nei dati (es. `Basel, Switzerland/Mulhouse`). `NOMI_AEROPORTI` dà il nome completo alle città con più aeroporti (Milano Malpensa, Londra Heathrow) e distingue due Brest. Se ne aggiungi uno nuovo con lo stesso nome, un test sui dati veri fallisce. BGY è "Milan" nei dati e l'aeroporto "Il Caravaggio": la parola Bergamo non ci sarebbe mai. Le ricerche vanno provate sui dati veri, non solo su dati finti.
- **`dati/dove_vado.json` nel repo:** il primo l'ho creato con `--prova` e committato a parte. Dalla volta dopo lo aggiorna `Aggiorna_Dati.bat`.
- **Cronologia git:** un file già committato resta nella cronologia anche se lo cancelli dopo. Prima di ogni commit controlla che i file solo locali non ci siano.
