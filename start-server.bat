@echo off
cd /d "%~dp0\server"
echo ================================================
echo   BookVault Server
echo ================================================
echo.
echo Find your computer's Wi-Fi IPv4 address using: ipconfig
echo Then in the BookVault Android app enter:
echo     http://YOUR_IP:4000
echo Example: http://192.168.1.5:4000
echo.
echo Make sure your phone and PC are on the same Wi-Fi.
echo.
node index.js
pause
