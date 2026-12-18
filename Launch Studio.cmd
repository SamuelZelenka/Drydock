@echo off
setlocal
title Drydock
cd /d "%~dp0" || goto failed
where.exe node.exe >nul 2>nul
if errorlevel 1 (
    echo Install Node.js 22.13+ and restart this launcher.
    goto failed
)
echo Starting Drydock...
node.exe server.mjs --open
if errorlevel 1 goto failed
exit /b 0

:failed
pause
exit /b 1
