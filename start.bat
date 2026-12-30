@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js not found. Install Node.js 20 or newer from https://nodejs.org/
  echo Then run start.bat again.
  echo.
  pause
  exit /b 1
)

if not exist "server.mjs" (
  echo server.mjs not found. Run start.bat from the project folder.
  pause
  exit /b 1
)

echo Starting AllPrompt Studio at http://127.0.0.1:8787/ ...
node server.mjs
if errorlevel 1 (
  echo.
  echo AllPrompt Studio stopped with an error. Read the message above.
  echo Ollama must be running on http://127.0.0.1:11434, and the model gemma4:12b must be pulled.
  echo.
  pause
)
endlocal
