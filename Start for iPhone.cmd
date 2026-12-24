@echo off
title Cosmos Atlas for iPhone
cd /d "%~dp0"
set "PATH=%ProgramFiles%\nodejs;%PATH%"
echo Preparing Cosmos Atlas for your iPhone...
node node_modules\vite\bin\vite.js build --logLevel error
if errorlevel 1 (
  echo The app could not be prepared. The message above says why.
  pause
  exit /b 1
)
echo.
echo 1. Connect your iPhone to the same Wi-Fi as this PC.
echo 2. In Safari, type the "Network" address shown below.
echo.
echo Use this only on your home Wi-Fi: other devices on the network can open it too.
echo Keep this window open while you use the app. Close it to stop sharing.
echo.
node node_modules\vite\bin\vite.js preview --host --port 4180 --strictPort
pause