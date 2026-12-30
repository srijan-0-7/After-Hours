@echo off
title NITA After Hours - arcade connection (keep this window open)
cd /d "%~dp0"
set "PATH=%~dp0.bin;%PATH%"
set "CLOUDFLARED_PATH=%~dp0.bin\cloudflared.exe"
set "TUNNEL_TRANSPORT_PROTOCOL=http2"
set "WRANGLER_HIDE_BANNER=true"
curl -s -o nul -m 4 http://127.0.0.1:8816/kp/versus
if errorlevel 1 start "NITA arcade" /min python -B -u full_online.py
:again
call npx --yes wrangler@4 tunnel run nita-arcade
echo The connection closed. Trying again in 5 seconds.
timeout /t 5 >nul
goto again
