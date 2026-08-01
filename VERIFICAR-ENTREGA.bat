@echo off
setlocal
cd /d "%~dp0"
call npm run check
if errorlevel 1 (
  echo.
  echo La verificacion encontro errores.
  pause
  exit /b 1
)
echo.
echo Verificacion completa: lint, build y pruebas aprobados.
pause
