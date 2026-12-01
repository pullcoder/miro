@echo off
rem Double-click to start the maze game in your browser.
cd /d "%~dp0"

rem Prefer the Vite dev server when dependencies are installed (npm install).
if exist "node_modules\.bin\vite.cmd" (
  call npm run dev
  goto :end
)

where node >nul 2>nul
if %errorlevel%==0 (
  node server.mjs 8000 --open
  goto :end
)

where python >nul 2>nul
if %errorlevel%==0 (
  start "" "http://localhost:8000/"
  python -m http.server 8000 --bind 127.0.0.1
  goto :end
)

echo Node.js or Python is required to run the local server.
echo Install Node.js from https://nodejs.org and try again.

:end
pause
