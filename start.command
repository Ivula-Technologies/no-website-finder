#!/bin/bash
# Mac/Linux: double-click, or run ./start.command
cd "$(dirname "$0")" || exit 1
command -v python3 >/dev/null || { echo "Install Python from https://www.python.org/downloads/ first."; read -r; exit 1; }
[ -d .venv ] || python3 -m venv .venv || exit 1
echo "Getting ready (the first time takes a minute)..."
.venv/bin/python -m pip install -q --disable-pip-version-check -r requirements.txt || { echo "Setup failed."; read -r; exit 1; }
.venv/bin/python app.py
