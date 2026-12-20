@echo off
setlocal
cd /d "%~dp0"
call CHECK.cmd --base || goto failure
if /i "%~1"=="--check" exit /b 0
echo Open http://127.0.0.1:41774/adventure/level/ after the server starts.
echo Press Ctrl+C to stop.
node adventure\runtime\pinebell-workshop-local-20261219\launch-adventure-dev.mjs
if errorlevel 1 goto failure
exit /b 0
:failure
pause
exit /b 1
