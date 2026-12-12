@echo off
setlocal
cd /d "%~dp0"
title biolink setup

where node >nul 2>&1
if errorlevel 1 goto no_node

set NODE_MAJOR=0
for /f "tokens=1 delims=." %%v in ('node -p "process.versions.node"') do set NODE_MAJOR=%%v
if %NODE_MAJOR% LSS 22 goto old_node

rem checking for vite catches an install that got cut off halfway
if not exist node_modules\vite (
  echo.
  echo   installing dependencies, this takes a minute the first time
  echo.
  call npm install --no-fund --no-audit
  if errorlevel 1 goto failed
)

node scripts\setup.mjs
if errorlevel 1 goto failed

choice /c yn /n /m "  start the site now? [y/n] "
if errorlevel 2 exit /b 0
call "%~dp0start.bat"
exit /b 0

:no_node
echo.
echo   node.js isn't installed. grab the LTS version from https://nodejs.org
echo   and run this again once it's done
echo.
pause
exit /b 1

:old_node
echo.
echo   you have node %NODE_MAJOR% but this needs 22 or newer
echo   update it from https://nodejs.org and run this again
echo.
pause
exit /b 1

:failed
echo.
echo   something went wrong, check the messages above
echo.
pause
exit /b 1
