@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo ERROR: Instale Node.js 20 o superior antes de continuar.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Instalando dependencias del frontend...
  call npm install
  if errorlevel 1 goto :error
)

if not exist "server\node_modules" (
  echo Instalando dependencias de la API...
  call npm --prefix server install
  if errorlevel 1 goto :error
)

if not exist "server\.env" (
  powershell -NoProfile -Command "$secret='AURA-'+[guid]::NewGuid().ToString('N'); $password='Aura!'+[guid]::NewGuid().ToString('N').Substring(0,16); @('PORT=3000','JWT_SECRET='+$secret,'CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173','NODE_ENV=development','DEMO_MODE=true','DEMO_ADMIN_EMAIL=demo.admin@utn.ac.cr','DEMO_ADMIN_PASSWORD='+$password) | Set-Content -Encoding UTF8 'server\.env'"
)

for /f "tokens=1,* delims==" %%A in ('findstr /b "DEMO_ADMIN_EMAIL= DEMO_ADMIN_PASSWORD=" "server\.env"') do set "%%A=%%B"

start "AURA - API" cmd /k "cd /d ""%~dp0server"" && npm start"
start "AURA - Web" cmd /k "cd /d ""%~dp0"" && npm run dev"

echo.
echo AURA se esta iniciando.
echo Abra http://127.0.0.1:5173/
echo Usuario: %DEMO_ADMIN_EMAIL%
echo Clave temporal: %DEMO_ADMIN_PASSWORD%
exit /b 0

:error
echo.
echo No fue posible preparar la demostracion. Revise el mensaje anterior.
pause
exit /b 1
