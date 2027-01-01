# Da "Dove Volo" a "Dove Vado"

Nome scelto da Davide. Passi 1 e 2 fatti il 1° gennaio 2027, sul ramo `feature/dove-vado`. **Si riparte dal passo 3.**

## Cosa cambia e cosa si perde

| Cosa | Diventa | Si perde qualcosa? |
|---|---|---|
| Nome nel sito, nelle immagini e nel testo da condividere | Dove Vado | No |
| Indirizzo del sito | `dedavi97.github.io/Dove_Vado` | Sì: il vecchio smette di funzionare, anche quello scritto nelle immagini già condivise |
| Repo GitHub | `dedavi97/Dove_Vado` | No: il vecchio indirizzo del repo rimanda al nuovo |
| Viaggi salvati e opzioni nei browser | Si riparte da zero | Sì, già deciso: prima della 1.0 non serve conservarli |
| File dei dati | `dati/dove_vado.json` | No |
| Cartella sui due PC | `Dove_Vado` | No, se si rinomina e non si riscarica: dentro ci sono i file solo locali e la cache |
| CHANGELOG e BACKLOG | Restano come sono | No: sono la storia del progetto |

**Da non fare dopo:** creare un altro repo chiamato `Dove_Volo`. GitHub smetterebbe di rimandare dal vecchio al nuovo.

## I passi

| N. | Chi | Cosa |
|---|---|---|
| 1 | Claude | Controlla che tutto sia pubblicato e che non ci siano modifiche in sospeso. |
| 2 | Claude | Avvia `tools\Cambia_Nome.bat --esegui`, mette la versione 1.0.0, aggiorna i documenti, esegue test e prova in Chrome, fa il commit. Non pubblica. |
| 3 | Davide | Guarda il sito con `Apri_Sito.bat` e dà l'ok. |
| 4 | Davide | Su GitHub: repo Dove_Volo > Settings > General > Repository name > scrive `Dove_Vado` > Rename. |
| 5 | Claude | Collega il PC al nuovo indirizzo (`git remote set-url origin https://github.com/dedavi97/Dove_Vado.git`), pubblica, controlla che il sito nuovo si apra. |
| 6 | Davide | Chiude VS Code e rinomina la cartella `Dove_Volo` in `Dove_Vado`. |
| 7 | Davide | Rinomina anche `c--Users-david-Documents-SW-Tools-Dove-Volo` in `c--Users-david-Documents-SW-Tools-Dove-Vado`, dentro `C:\Users\david\.claude\projects`. Serve a ritrovare le conversazioni con Claude Code. |
| 8 | Davide | Sul PC di lavoro: rinomina la cartella e dà lo stesso comando del passo 5. |
| 9 | Davide | Rifà il collegamento al sito sul telefono, se ne ha uno. |

Tra il passo 4 e il 5 passano pochi minuti in cui il sito può non aprirsi: è normale.

## Per tornare indietro

Fino al passo 3 basta annullare il commit. Dopo, si rinomina il repo su GitHub con il nome di prima e si annulla il commit: il vecchio indirizzo torna a funzionare.

## Lo script

`tools\Cambia_Nome.bat` da solo elenca i punti in cui compare il nome e non tocca nulla. Lascia stare `HANDOFF_Dove_Volo_v1.md`: il suo nome è in `.gitignore`, e cambiandolo lì il file finirebbe nel repo. Finita la 1.0, script e questo documento si possono cancellare.
