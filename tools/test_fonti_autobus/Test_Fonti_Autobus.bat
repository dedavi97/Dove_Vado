@echo off
rem Dove_Vado - test delle fonti degli autobus. Scrive docs\REPORT_FONTI_AUTOBUS.md.
rem Per riscaricare tutto (circa 400 MB): Test_Fonti_Autobus.bat --aggiorna
cd /d "%~dp0"
python -I -X utf8 test_fonti_autobus.py %*
if errorlevel 1 echo. & echo ERRORE: il test non e' arrivato in fondo, guarda il messaggio qui sopra.
pause
