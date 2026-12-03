@echo off
title RecycleVision launcher
echo.
echo === RecycleVision: setting up (first run takes a few minutes) ===
echo.

cd /d "%~dp0backend"
if not exist ".venv\Scripts\activate.bat" (
  python -m venv .venv
  if errorlevel 1 (
    echo Python was not found. Install Python 3.9+ from python.org and tick "Add to PATH", then run this again.
    pause
    exit /b 1
  )
)
call .venv\Scripts\activate.bat
python -m pip install -r requirements.txt
if errorlevel 1 (
  echo Installing packages failed. Check your internet connection and try again.
  pause
  exit /b 1
)

echo.
echo === Starting backend on port 8000 and frontend on port 5500 ===
start "RecycleVision BACKEND (keep open)" /D "%~dp0backend" cmd /k "call .venv\Scripts\activate.bat && uvicorn app.main:app --port 8000"
start "RecycleVision FRONTEND (keep open)" /D "%~dp0frontend" cmd /k "python -m http.server 5500"

echo.
echo Waiting for the backend to load the model...
timeout /t 12 /nobreak >nul
start "" http://localhost:5500
echo.
echo The website is opening at http://localhost:5500
echo If the status says "Cannot reach the API", wait a few seconds and press Ctrl+F5.
echo Close the BACKEND and FRONTEND windows to stop the app.
pause
