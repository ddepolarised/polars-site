@echo off
setlocal
cd /d "%~dp0"
title biolink dev

if not exist node_modules (
  echo.
  echo   run setup.bat first
  echo.
  pause
  exit /b 1
)

rem same as start.bat but css and code changes show up without restarting
node server\index.js --dev --open
