@echo off
cd /d "%~dp0"
where py >nul 2>nul || (echo Install Python from https://www.python.org/downloads/ first. & pause & exit /b 1)
if not exist .venv py -3 -m venv .venv
echo Getting ready (the first time takes a minute)...
.venv\Scripts\python -m pip install -q --disable-pip-version-check -r requirements.txt || (echo Setup failed. & pause & exit /b 1)
.venv\Scripts\python app.py
pause
