@echo off
cd /d "%~dp0"
python -B -u host.py publish
pause
