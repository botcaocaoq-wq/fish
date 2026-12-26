@echo off
cd /d "%~dp0"
rem Muon dat mat khau admin: viet mat khau ngay sau dau = o dong duoi (khong dau cach)
set ADMIN_PASSWORD=
if exist node.exe goto chay
echo Lan dau: dang tai Node.js (khoang 80MB), cho chut...
curl.exe -L --fail -o node.tmp https://nodejs.org/dist/v22.22.0/win-x64/node.exe
if errorlevel 1 goto loi
ren node.tmp node.exe
:chay
echo Game dang chay. DUNG TAT cua so nay khi dang choi.
start "" /min cmd /c "ping -n 4 127.0.0.1 >nul & start http://localhost:3000"
node.exe server.js
pause
exit /b
:loi
echo Tai khong duoc. Kiem tra mang roi mo lai.
pause
