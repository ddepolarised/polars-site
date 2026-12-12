@echo off
setlocal
cd /d "%~dp0"
title biolink dev

if not exist node_modules\vite (
  echo.
  echo   run setup.bat first
  echo.
  pause
  exit /b 1
)

rem same as start.bat but css and code changes show up without restarting
node server\index.js --dev --open
if errorlevel 1 (
  echo.
  echo   the server stopped with an error, check the messages above
  echo.
  pause
)
