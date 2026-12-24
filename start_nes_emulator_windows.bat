@echo off
setlocal EnableExtensions

cd /d "%~dp0"
set "PS_FILE=%~dp0start_nes_emulator_windows.ps1"

if not exist "%PS_FILE%" (
  echo [ERROR] Missing file: start_nes_emulator_windows.ps1
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%PS_FILE%" -Port 8090
if errorlevel 1 (
  echo [ERROR] Startup failed.
  pause
  exit /b 1
)

exit /b 0
