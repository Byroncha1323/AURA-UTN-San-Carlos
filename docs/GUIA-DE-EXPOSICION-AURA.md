# Guía breve de exposición — AURA

## Presentación en una frase

AURA, Administración Universitaria de Recursos y Aulas, centraliza la gestión de
espacios de la Universidad Técnica Nacional, Sede San Carlos, para reducir
conflictos y dar trazabilidad a asignaciones y préstamos.

## Recorrido sugerido (8–10 minutos)

1. Explique el problema: la información dispersa dificulta conocer la
   disponibilidad y prevenir cruces de horario.
2. Inicie sesión con la cuenta demostrativa y señale que el acceso usa JWT y roles.
3. Muestre el panel general y el inventario real: 25 espacios de Eco Campus y 12
   de Lourdes. Las capacidades no suministradas se mantienen pendientes.
4. Cree o edite una asignación y explique la validación de aula, docente, periodo,
   día y rango horario.
5. Revise una solicitud de préstamo: aprobar, rechazar con justificación o cancelar.
6. Enseñe usuarios y permisos; destaque que cada operación se vuelve a autorizar
   en el servidor.
7. Genere un reporte, expórtelo en CSV y muestre la opción de impresión PDF.
8. Muestre Calendario: elija una fecha, explique los cierres V.3 y las jornadas 08:00–11:30, 13:00–17:00 y 18:00–21:30; luego seleccione un aula.
9. Cierre con calidad: auditor de comentarios, ESLint, compilación y 43 pruebas automatizadas aprobadas.

## Arquitectura que conviene explicar

- React y Vite: interfaz adaptable y formularios.
- Axios: comunicación uniforme con token Bearer.
- Node.js y Express: rutas REST, validación y reglas de negocio.
- SQL Server y Sequelize: persistencia, restricciones y consultas parametrizadas.
- Modo demostrativo: datos aislados en memoria para evaluar la aplicación sin
  modificar la base institucional.

## Seguridad y capa 8

- Contraseñas con bcrypt y tokens JWT con expiración.
- Permisos para administrador, coordinador y docente.
- Correos `@utn.ac.cr`, contraseñas robustas, fechas, horas e identificadores
  validados en el servidor.
- CORS restringido, encabezados defensivos, límite de carga y de intentos.
- Consultas parametrizadas, auditoría y mensajes de autenticación genéricos.
- Capa 8: no compartir contraseñas, no prestar sesiones, verificar al solicitante,
  revisar los datos antes de aprobar y cerrar sesión en equipos compartidos.

## Credenciales exclusivas de demostración

- Correo: `admin@utn.ac.cr`
- Contraseña: `AdminUTN#2026`
- URL: `http://127.0.0.1:5173/`

Estas credenciales no deben reutilizarse en producción. Una instalación real debe
definir secretos únicos, HTTPS, respaldo de SQL Server, SMTP institucional,
monitoreo y orígenes CORS definitivos.

## Preguntas probables

**¿Por qué no se inventaron capacidades?** Porque no estaban en la información
suministrada; AURA las conserva como pendientes para validación institucional.

**¿La demostración modifica SQL Server?** No. El modo demostrativo usa memoria y
se reinicia al detener la API.

**¿La seguridad depende del frontend?** No. La API vuelve a autenticar, autorizar
y validar cada operación protegida.

**¿Qué falta para producción institucional?** Configurar infraestructura y
secretos reales, HTTPS, respaldos, correo, monitoreo y pruebas de aceptación con
personal de la UTN.
