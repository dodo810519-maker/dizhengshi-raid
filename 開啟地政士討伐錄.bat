@echo off
cd /d "%~dp0"
netstat -ano | findstr ":5173" | findstr "LISTENING" >nul
if errorlevel 1 start "地政士討伐錄" /MIN py -3 serve.py 5173
timeout /t 1 /nobreak >nul
start "" http://127.0.0.1:5173/
