@echo off
chcp 65001 >nul
cd /d "%~dp0"
if exist "runtime\node.exe" (
  "runtime\node.exe" scripts\server.cjs --phone %*
) else (
  node scripts\server.cjs --phone %*
)
if errorlevel 1 pause
