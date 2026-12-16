@echo off
title E-Delivery Order - Launcher
cd /d "%~dp0"
echo === 1/4 Instal dependensi (pertama kali agak lama) ===
call npm install
if errorlevel 1 goto gagal
echo === 2/4 Kompilasi kontrak ===
call npm run compile
if errorlevel 1 goto gagal
echo === 3/4 Menjalankan node blockchain lokal ===
start "Node Hardhat - JANGAN DITUTUP" cmd /k "cd /d %~dp0 && npm run node"
timeout /t 12 /nobreak >nul
call npm run deploy:local
if errorlevel 1 goto gagal
echo === 4/4 Menjalankan UI ===
start "UI - JANGAN DITUTUP" cmd /k "cd /d %~dp0 && npm run ui"
timeout /t 4 /nobreak >nul
start http://127.0.0.1:3000
echo.
echo Selesai. Browser terbuka di http://127.0.0.1:3000
echo Jangan tutup 2 jendela hitam lainnya selama demo.
pause
exit /b 0
:gagal
echo.
echo ERROR. Pastikan Node.js terpasang dan internet aktif, lalu coba lagi.
pause
