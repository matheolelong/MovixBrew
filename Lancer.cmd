@echo off
cd /d "%~dp0"
where npm.cmd >nul 2>nul
if errorlevel 1 (
 echo Installe Node.js LTS depuis https://nodejs.org puis relance ce fichier.
 pause
 exit /b 1
)
if not exist node_modules\electron\dist\electron.exe (
 call npm.cmd install --no-audit --no-fund
 if errorlevel 1 goto failed
)
call npm.cmd test
if errorlevel 1 goto failed
call npm.cmd start
if not errorlevel 1 exit /b 0
:failed
echo Echec du demarrage.
pause
