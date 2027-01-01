# Test · Dove_Vado

Per eseguirli tutti avvia `Esegui_Test.bat`. Nessuno di questi test usa la rete. La prova nel browser è a parte: `Prova_Sito.bat`.

## Scanner: `test_scanner.py`

Serve solo Python: `python -m unittest discover -s tests -t .`

| Gruppo | Cosa controlla |
|---|---|
| Area | Paesi inclusi ed esclusi, Russia solo europea, eliporti e aeroporti chiusi fuori |
| Settimana | Conteggi, giorni da lunedì, giornata più recente, cambio d'orario, giorno mancante preso da settimane prima, settimana incompleta, durate, unione `MLH`-`BSL`, compagnia con due sigle contata una volta, nomi delle compagnie scritti a mano |
| Storico | Import del file del 4 ottobre, città, rotte estive stagionali |
| Regola stagionali | Limite dei 12 mesi, rotta sparita da più tempo nascosta ma nel file, ritorno di una rotta |
| Senza frequenze | File senza omaxim: voli e giorni vuoti, mai zero, e file comunque valido |
| Formato | Contenuto, scrittura e rilettura, file non valido rifiutato |
| Differenze | Rotte nuove, sparite, tornate e cambiate, avviso per un calo forte di rotte o di settimane complete |
| Pubblica | Con un vero git e un finto GitHub: esce solo il file dati, e si blocca se pubblicherebbe altro |

## Aggiornamento automatico: `test_automatico.py`

Le soglie (un cambio normale passa, un calo forte o un paese che sparisce si ferma), chi cala resta com'era e gli altri si aggiornano, niente pubblicazione se non va niente, server fermo dopo tre errori, avviso quando manca Wikipedia.

## Wikipedia: `test_wikipedia.py`

Serve solo Python, e finge le risposte di Wikipedia:

| Gruppo | Cosa controlla |
|---|---|
| Pagina | Tabella, cargo escluso, Seasonal, charter, begins/resumes/ends, date, voli sospesi |
| Riassunto | Normale, stagionale, annunciata, rotte finite, charter che non contano |
| Stati | Come Wikipedia e omaxim si combinano: attiva e stagionale insieme, annunciata, rotte mai viste |
| Solo OurAirports + Wikipedia | Il file senza omaxim: valido, stati giusti, frequenze vuote e mai zero |
| Un verso solo | Una stagionale nota solo da Wikipedia si nasconde, e torna se compare anche il ritorno o se la vede omaxim |
| Senza Wikipedia | Si conserva ciò che si sapeva; gli annunci scaduti non restano |
| Richieste | Percorso completo, rinvii, errori di rete, cache della giornata |

## Città: `test_citta.py`

Serve solo Python, con un file GeoNames finto:

| Gruppo | Cosa controlla |
|---|---|
| Gruppi | Aeroporti con lo stesso nome insieme, un aeroporto per due città, isole da sole, omonimi lontani ignorati |
| Correzioni | File sbagliato rifiutato, nome non trovato segnalato, il file vero si legge |
| Aggiornamento | Le correzioni sopravvivono, senza GeoNames restano i gruppi di prima, un file senza città resta valido |

## File dei treni: `test_treni.py`

Serve solo Python, con orari finti:

| Gruppo | Cosa controlla |
|---|---|
| Luoghi | Stazioni della stessa città insieme, stazione dell'aeroporto a parte, centri piccoli senza aeroporto fuori |
| Durate | Più veloce, più frequente, treni rari e velocità impossibili ignorati, vuote e mai zero |
| Contenuto | Formato, file sbagliati rifiutati, nessun orario nel file, orari in scadenza, differenze |
| Scaricamento | Solo le novità, copia conservata se una fonte non risponde o manda altro |
| Flusso | Una fonte guasta non ferma le altre, senza conferma non si scrive nulla |
| File vero | Solo città dell'area, Gallarate collegata a Milano, i 14 collegamenti di controllo nei due versi, Madrid-Lisbona assente |

## Orari dei treni: `test_orari_treni.py`

Serve solo Python, con file di orari finti creati al momento:

| Gruppo | Cosa controlla |
|---|---|
| Lettura | Notturni oltre le 24, fermate dove si può solo scendere, orario mancante vuoto e mai zero, autobus esclusi |
| Confini | Un treno spezzato si ricuce, anche se cambia numero ma la fonte lo dichiara; due treni diversi no, nemmeno se si incrociano nella stessa città; lo stesso treno in due fonti conta una volta anche con fusi diversi |

## Frequenza: `test_frequenza.py`

Serve solo Python: file che finiscono prima delle quattro settimane, fonti che viaggiano solo alcuni giorni, linee pubblicate a tratti, troppo pochi giorni per dirlo.

## Autobus: `test_autobus.py`

Serve solo Python, con orari finti:

| Gruppo | Cosa controlla |
|---|---|
| Contenuto | Treni e corse brevi fuori, tratte interne tenute nell'UE e scartate fuori, giorni vuoti se l'orario copre una settimana, file dei treni e degli autobus non confusi, autobus sostitutivi dei treni fuori, linee scritte a mano senza durata né giorni |
| Lettura | Autobus di città scartati subito, file nazionali in comune con i treni |
| File vero | Collegamenti di controllo nei due versi, Lux Express nei Baltici, Berna-Zurigo assente e Belgrado-Niš solo con la linea interna, solo città dell'area |

## Traghetti: `test_traghetti.py`

Serve solo Python, con orari finti: tratte corte dentro un paese fuori e tra due paesi dentro, porto legato alla città giusta, navi solo estive, linee scritte a mano senza giorni, ritorni aggiunti dove la fonte ha solo l'andata. Sul file vero: collegamenti di controllo e solo luoghi dell'area.

## Sito: `sito.test.mjs`

Serve Node: `node --test "tests/*.test.mjs"`. Prova `sito/logica.js`, `sito/rete.js`, `sito/nomi.js` e `sito/viaggi.js`, senza browser:

- ricerca in italiano e in inglese, per codice e per nome dell'aeroporto;
- mete, somma dei voli e unione dei giorni;
- rotte nascoste invisibili, frequenze vuote e mai zero;
- filtri, testi, linee curve e file dati sbagliato;
- togliere una tappa: ultima, partenza, A > B > A, in mezzo con la tratta che resta da scegliere e i modi diretti veri;
- chiudere il giro: distanze, ritorni dentro e fuori dal raggio, limite esatto, rotte nascoste, riepilogo, km e tempi totali;
- aerei e treni: da dove si riparte e la città proposta, perché non c'è nulla, durata frequente e più veloce, durata massima e quanti treni nasconde, durata e km vuoti e mai zero;
- giro misto: spostamenti e totali, una tappa tolta in mezzo;
- collegamenti in un verso solo segnalati, e i casi veri Vienna-Venezia, Salisburgo-Venezia, Groningen-Guernsey;
- treni sotto un giorno a settimana nascosti, e quanto spesso passano gli altri, scritto come per i voli;
- aerei e treni in una lista sola, nome della tappa come città, ricerca e filtro per mezzo;
- nomi sulla mappa: aumentano ingrandendo, non si sovrappongono, evitano le mete, restano al loro posto;
- torna a casa sui dati veri: i gruppi non si sovrappongono;
- spostamenti: dentro la stessa città non contano, tra città diverse sì, e l'opzione li riaccende;
- ultima tappa sui dati veri: da ogni meta il diretto verso casa esiste, chi ha un volo attivo c'è sempre, valgono raggio e vicinanza;
- statistiche: tornano con i totali, la tratta più rara, frequenze sconosciute mai zero;
- opzioni: distanza tra stazione e aeroporto sul caso vero Udine-Trieste, luogo proposto, treni rari, ordine, quanti nomi;
- senza il file dei treni, o con un file rotto, restano i soli aerei;
- autobus: luoghi uniti a quelli dei treni, città piccole nascoste e contate ma trovate dalla ricerca, frequenza e durata vuote e mai zero, ritorno a casa anche in un paesino, ognuno dei due file può mancare, e sui dati veri Tallinn-Riga, Milano e la velocità di "Ultima tappa";
- traghetti: porti uniti alle città, navi estive come le stagionali, durata e giorni vuoti e mai zero, il file può mancare, e i casi veri;
- partenze tutte insieme, senza doppioni e con i porti sempre in vista;
- più aeroporti nella stessa città: voli uniti, somme giuste, nessun doppione;
- condividere: liste lunghe divise senza perdere tratte, statistiche, testo in ordine con gli spostamenti, nome del file, mappa che contiene tutto il viaggio;
- viaggi salvati: riletti uguali, memoria assente o rovinata, luoghi e tratte spariti dai dati, nome proposto;
- spostamenti a mano: dati puliti, totali, durata mancante mai zero, tappe tolte;
- changelog letto dal file vero, con frase e voci separate, impostazioni salvate, rovinate o senza memoria;
- il vero `dati/dove_vado.json`: lettura, ricerche con le parole di una persona (Bergamo, Malpensa, Londra), l'esempio Torino > Bucarest > Tbilisi che si chiude, nessun nome doppio, e i treni vicini agli aeroporti principali nel vero `dati/treni.json`.

## Prova nel browser: `prova_browser.mjs`

Si avvia con `Prova_Sito.bat` e dura circa 30 secondi. Serve Node 22 o più nuovo e Chrome (o Edge). Apre il sito di questa cartella in un Chrome invisibile, a misura di telefono e di computer, e lo usa con tocchi simulati. Scarica solo i font di Google, come il sito vero.

| Scenario | Cosa controlla |
|---|---|
| `partenza` | Suggerimenti, domanda, mappa inquadrata, partenza da una stazione |
| `tutti` | "Tutti" in partenza: ogni posto una volta sola |
| `viaggio` | Torino > Bucarest > Tbilisi: zoom fermo, tappa in vista, almeno una meta visibile, ricerca e filtri |
| `ultima_tappa` | Il filtro, il ritorno disegnato solo per la meta toccata, e da lì si torna davvero |
| `ritorno` | Scelta, riepilogo, Cambia, Annulla, Ricomincia e Riprendi, tappa tolta senza inventare tratte |
| `opzioni` | Le opzioni hanno effetto, le schede si aprono, nelle Novità è aperta solo l'ultima versione, la mappa non si sposta |
| `autobus` | Partenza in autobus, avviso sulle città nascoste, limite tolto dalle Opzioni, viaggio chiuso |
| `traghetti` | Partenza da un porto, solo traghetti, viaggio chiuso, Genova |
| `mano` | Spostamento scritto a mano: come tappa, per tornare a casa e per una tratta vuota |
| `aeroporti` | Arrivando a Parigi: voli da tutti i suoi aeroporti, ogni meta una volta, scelta dell'aeroporto |
| `condividi` | Viaggio con tutti i mezzi: ogni pezzo pronto da solo, poi un viaggio da venti tratte diviso in più immagini. Le immagini finiscono tra le schermate come `*_condividi_IMMAGINE_*.png` |
| `home` | La casetta porta alla prima schermata da ovunque, senza perdere il viaggio |
| `salvati` | Salvare, aggiornare, riaprire dopo aver ricaricato la pagina, togliere e rimettere, tratta sparita dai dati |
| `senza_autobus` | Senza il file degli autobus restano gli altri mezzi |
| `senza_terra` | Senza i file di treni, autobus e traghetti resta il sito con i soli aerei |

In ogni scenario: nessun errore nella pagina, niente che scorra di lato, pulsanti di almeno 44 px.

- Un formato solo: `Prova_Sito.bat tel` oppure `pc`. Uno scenario solo: `Prova_Sito.bat --solo ritorno`.
- Le schermate finiscono in `tests/schermate/`, che non va nel repo. **Vanno guardate:** i controlli non vedono se una cosa è brutta o confusa.
- Va ripetuta a ogni versione che tocca il sito. Una funzione nuova aggiunge qui i suoi controlli.

## Cosa i test automatici non coprono

Un telefono vero: la prova nel browser ne imita solo la misura e i tocchi. Trascinare il pannello, ingrandire con due dita e la tastiera vanno provati a mano.

Il test delle fonti in `tools/test_fonti/` è uno strumento della Tappa 1, non un test automatico.
