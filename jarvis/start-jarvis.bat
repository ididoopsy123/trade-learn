@echo off
cd /d "%~dp0"
where py >nul 2>nul && (py -3 -m jarvis %*) || (python -m jarvis %*)
if errorlevel 1 pause
