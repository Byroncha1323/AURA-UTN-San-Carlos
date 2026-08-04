@echo off
REM Ejecuta lint, compilacion y pruebas con un solo doble clic.
setlocal
cd /d "%~dp0"
REM npm run check se detiene automaticamente si cualquiera de las tres etapas falla.
call npm run check
if errorlevel 1 (
  REM Un codigo distinto de cero significa que la entrega necesita correcciones.
  echo.
  echo La verificacion encontro errores.
  pause
  exit /b 1
)
REM Si se llega aqui, todas las verificaciones terminaron correctamente.
echo.
echo Verificacion completa: lint, build y pruebas aprobados.
pause
