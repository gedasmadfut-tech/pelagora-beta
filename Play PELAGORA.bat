@echo off
rem Double-click to play PELAGORA. Keep this window open while you play.
cd /d "%~dp0"
title PELAGORA
if not exist node_modules (
  echo First run: installing the game files, this takes a minute...
  call npm install
)
start "" http://localhost:5173/
call npx vite --port 5173 --strictPort
echo.
echo If it says the port is in use, PELAGORA is already running: the browser tab opened anyway.
pause
