@echo off
title NITA After Hours - backup public link
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0share.ps1" --backup
pause
