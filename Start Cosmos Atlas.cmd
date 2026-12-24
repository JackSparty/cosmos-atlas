@echo off
title Cosmos Atlas
cd /d "%~dp0"
set "PATH=%ProgramFiles%\nodejs;%PATH%"
echo Starting Cosmos Atlas. Your browser will open in a moment.
echo Keep this window open while you use the app. Close it to stop.
node node_modules\vite\bin\vite.js --open --bypass-lock
pause
