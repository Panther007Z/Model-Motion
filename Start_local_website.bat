@echo off
cd /d "%~dp0"
echo Open http://localhost:8000 on this computer. For iPad use your computer IPv4 address on the same trusted Wi-Fi.
where py >nul 2>nul
if %errorlevel%==0 (py -m http.server 8000) else (python -m http.server 8000)
pause
