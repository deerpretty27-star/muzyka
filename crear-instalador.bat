@echo off
cd /d "%~dp0"
call npm install
if errorlevel 1 goto fin
call npm run instalador
if errorlevel 1 goto fin
explorer instalador
:fin
pause
