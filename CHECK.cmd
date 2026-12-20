@echo off
setlocal
cd /d "%~dp0"
set "PY=%USERPROFILE%\.workbuddy\binaries\python\versions\3.13.12\python.exe"
if not exist "%PY%" set "PY=python"
set "PYTHONUTF8=1"
"%PY%" -B scripts\recover.py || goto failure
"%PY%" -B tests\check-s2.py %* || goto failure
exit /b 0
:failure
echo HOLD - See docs\RECOVERY.md
if "%~1"=="" pause
exit /b 1
