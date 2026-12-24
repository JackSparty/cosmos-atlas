@echo off
title Update asteroids
cd /d "%~dp0"
set "PATH=%ProgramFiles%\nodejs;%PATH%"
echo Getting the latest asteroid orbits from NASA/JPL...
node tools\fetch-asteroids.mjs
if errorlevel 1 (echo The update did not work. Your existing asteroids are unchanged.) else (echo Done. Reload the app to see them. For the iPhone, run Start for iPhone again.)
pause
