@echo off
cd /d "%~dp0"
start "Cosmos Atlas server" cmd /k node cosmos_atlas_server.mjs
timeout /t 2 /nobreak >nul
start "" http://127.0.0.1:4173/
