@echo off
setlocal
cd /d "%~dp0"
node scripts\s2\launch.mjs %*
exit /b %errorlevel%
