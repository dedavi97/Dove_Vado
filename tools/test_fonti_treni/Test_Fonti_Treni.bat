@echo off
rem Dove_Volo - test delle fonti dei treni. Scrive docs\REPORT_FONTI_TRENI.md.
rem Per riscaricare tutto (circa 1,6 GB): Test_Fonti_Treni.bat --aggiorna
cd /d "%~dp0"
python -I -X utf8 test_fonti_treni.py %*
if errorlevel 1 echo. & echo ERRORE: il test non e' arrivato in fondo, guarda il messaggio qui sopra.
pause
