@echo off
cd /d "%~dp0"
python -B -u launch.py
if errorlevel 1 pause
