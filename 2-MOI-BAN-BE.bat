@echo off
cd /d "%~dp0"
if exist cloudflared.exe goto chay
echo Lan dau: dang tai cong cu tao link (khoang 55MB)...
curl.exe -L --fail -o cf.tmp https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
if errorlevel 1 goto loi
ren cf.tmp cloudflared.exe
:chay
echo Mo 1-CHOI-GAME truoc. Tim link ...trycloudflare.com ben duoi va gui cho ban be.
cloudflared.exe tunnel --url http://localhost:3000
pause
exit /b
:loi
echo Tai khong duoc. Kiem tra mang roi mo lai.
pause
