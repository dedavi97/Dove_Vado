@echo off
rem Dove_Vado - prova il sito in un Chrome invisibile, a misura di telefono e di computer.
rem Opzioni: tel oppure pc per un formato solo, --solo PAROLA per una parte.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Serve Node 22 o piu' nuovo: https://nodejs.org/
  pause
  exit /b 1
)
node tests\prova_browser.mjs %*
if exist tests\schermate start "" tests\schermate
pause
