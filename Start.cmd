@echo off
chcp 65001 >nul
cd /d "%~dp0"
if exist "runtime\node.exe" (
  "runtime\node.exe" scripts\server.cjs  %*
) else (
  node scripts\server.cjs  %*
)
if errorlevel 1 pause
