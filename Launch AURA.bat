@echo off
cd /d "%~dp0"
if not exist "out\main\index.js" (
  echo Building AURA...
  call npm.cmd run build
)
start "" "node_modules\electron\dist\electron.exe" .
