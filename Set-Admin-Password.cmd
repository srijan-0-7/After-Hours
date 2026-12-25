@echo off
cd /d "%~dp0"
title NITA After Hours - admin password
python -B stats.py
pause
