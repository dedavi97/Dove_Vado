@echo off
rem Dove_Volo - controlla se tutte le fonti rispondono da questo computer. Non scarica i file interi.
cd /d "%~dp0..\.."
python -X utf8 tools\test_github\test_github.py %*
pause
