@echo off
rem Dove_Volo - rifa' solo i gruppi di aeroporti per citta', dopo una modifica a dati\correzioni_citta.json.
cd /d "%~dp0"
python -X utf8 -m scanner --solo-citta
pause
