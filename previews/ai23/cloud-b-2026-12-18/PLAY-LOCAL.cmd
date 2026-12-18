@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22 LTS or newer first. & pause & exit /b 1)
if not exist "node_modules\ws\package.json" (
  call npm ci --omit=dev --ignore-scripts --no-audit --no-fund
  if errorlevel 1 (pause & exit /b 1)
)
node LOCAL-PLAY.mjs
if errorlevel 1 pause
