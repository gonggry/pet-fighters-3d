@echo off
setlocal
cd /d "%~dp0"
node --no-warnings --experimental-vm-modules scripts\s2\check.mjs %*
exit /b %errorlevel%
