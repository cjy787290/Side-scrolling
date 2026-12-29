@echo off
chcp 65001 >nul
setlocal
set "GAME_FILE=%~dp0..\直接玩.html"
if not exist "%GAME_FILE%" (
  echo The standalone game file is missing. Please rebuild it.
  if /i not "%~1"=="--check" pause
  exit /b 1
)
if /i "%~1"=="--check" (
  echo Standalone game file is ready.
  exit /b 0
)
start "" "%GAME_FILE%"
exit /b 0
