@echo off
cd /d "%~dp0"
title NITA - optional Cloudflare TURN
python -B turn_setup.py
pause
