@echo off
rem Dove_Volo - dice dove compare il nome del progetto. Per cambiarlo davvero: Cambia_Nome.bat --esegui, vedi CAMBIO_NOME.md.
cd /d "%~dp0.."
python -X utf8 tools\cambia_nome.py %*
pause
