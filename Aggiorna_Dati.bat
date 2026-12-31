@echo off
rem Dove_Volo - scarica i dati, mostra le differenze e chiede se pubblicarli.
rem Solo i treni: Aggiorna_Dati.bat --solo-treni   Solo gli autobus: --solo-autobus   Solo i traghetti: --solo-traghetti
cd /d "%~dp0"
python -X utf8 -m scanner %*
if errorlevel 1 echo. & echo ERRORE: l'aggiornamento non e' arrivato in fondo, guarda il messaggio qui sopra.
pause
