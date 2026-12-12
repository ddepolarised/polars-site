@echo off
setlocal
cd /d "%~dp0"
title biolink

if not exist node_modules\vite goto not_setup

echo.
echo   building the site...
call npm run build --silent
if errorlevel 1 goto failed

node server\index.js --open
if errorlevel 1 goto crashed
exit /b 0

:not_setup
echo.
echo   run setup.bat first
echo.
pause
exit /b 1

:crashed
echo.
echo   the server stopped with an error, check the messages above
echo.
pause
exit /b 1

:failed
echo.
echo   the build failed, check the messages above
echo.
pause
exit /b 1
