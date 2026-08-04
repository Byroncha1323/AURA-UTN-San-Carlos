@echo off
REM Iniciador para Windows: prepara y abre la API y la interfaz de demostracion.
setlocal
REM Cambia a la carpeta donde vive este archivo, aunque se abra con doble clic.
cd /d "%~dp0"

REM Detiene el proceso con un mensaje claro si Node.js no esta instalado.
where node >nul 2>nul
if errorlevel 1 (
  echo ERROR: Instale Node.js 20 o superior antes de continuar.
  pause
  exit /b 1
)

REM Instala el frontend solamente la primera vez.
if not exist "node_modules" (
  echo Instalando dependencias del frontend...
  call npm install
  if errorlevel 1 goto :error
)

REM Instala por separado las dependencias del servidor.
if not exist "server\node_modules" (
  echo Instalando dependencias de la API...
  call npm --prefix server install
  if errorlevel 1 goto :error
)

REM Crea la configuracion demo sin reemplazar una configuracion existente.
if not exist "server\.env" (
  copy /Y "server\.env.demo.example" "server\.env" >nul
)

REM Abre API y web en ventanas distintas para que ambas permanezcan activas.
start "AURA - API" cmd /k "cd /d ""%~dp0server"" && npm start"
start "AURA - Web" cmd /k "cd /d ""%~dp0"" && npm run dev"

echo.
echo AURA se esta iniciando.
echo Abra http://127.0.0.1:5173/
echo Usuario: admin@utn.ac.cr
echo Clave:   AdminUTN#2026
exit /b 0

:error
REM Todas las fallas de instalacion llegan aqui para evitar un arranque incompleto.
echo.
echo No fue posible preparar la demostracion. Revise el mensaje anterior.
pause
exit /b 1
