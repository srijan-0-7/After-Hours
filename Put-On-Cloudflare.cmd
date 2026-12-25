@echo off
setlocal
title NITA After Hours - put it on Cloudflare
cd /d "%~dp0"
set WRANGLER_SEND_METRICS=false
set WRANGLER_HIDE_BANNER=true
where node >nul 2>nul || (echo Node.js is needed first: https://nodejs.org & pause & exit /b 1)
echo Preparing the game...
python -B cloudflare\build.py || (echo Could not prepare the files. & pause & exit /b 1)
cd cloudflare
call npx --yes wrangler@4 whoami 2>&1 | findstr /i /c:"not authenticated" >nul
if not errorlevel 1 (
  echo.
  echo Your browser opens now. Sign in to Cloudflare, or make a free account, and press Allow.
  call npx --yes wrangler@4 login || (echo Sign-in did not finish. Run this file again. & pause & exit /b 1)
)
echo Sending the game to Cloudflare...
call npx --yes wrangler@4 deploy || (echo It was not published. The reason is above. & pause & exit /b 1)
call npx --yes wrangler@4 secret list 2>nul | findstr "ADMIN_KEY" >nul
if errorlevel 1 (
  echo.
  echo Choose the admin password for the private player page. Use at least 10 characters. It stays hidden while you type.
  call npx --yes wrangler@4 secret put ADMIN_KEY || echo The password was not saved. Run this file again to set it.
)
echo.
echo Done. The link ending in workers.dev above is the one to share.
echo Your private player page is the same link with /admin at the end.
pause
