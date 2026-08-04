# Matriz de Cumplimiento de Requerimientos de AURA

Fecha de verificación: 2 de agosto de 2026. Fuentes: avance ITI-524, guía formal del curso y código ejecutable. “Cumple” significa que existe interfaz o API demostrable, regla de negocio y evidencia verificable; no se atribuye cumplimiento a una promesa sin implementación.

## Requerimientos Funcionales

| ID | Requerimiento resumido | Implementación y evidencia | Estado |
|---|---|---|---|
| RF-001 | Registrar aulas y datos | Inventario, formulario, API `/aulas`, tipos, capacidad y equipamiento | Cumple |
| RF-002 | Gestionar asignaciones por período | CRUD, selector de período y conflictos | Cumple |
| RF-003 | Solicitar préstamos | Calendario guiado y módulo de préstamos | Cumple |
| RF-004 | Aprobar o rechazar | Acciones por rol, comentario de rechazo y estados | Cumple |
| RF-005 | Disponibilidad actual | Calendario, inventario y consulta de movimientos | Cumple |
| RF-006 | Gestionar usuarios | Alta, consulta, edición y estado | Cumple |
| RF-007 | Roles y permisos | Administrador, coordinador y docente en interfaz/API | Cumple |
| RF-008 | Registrar docentes | Usuario con rol docente, correo y teléfono | Cumple |
| RF-009 | Calendarios y períodos | Calendario UTN V.3 y configuración CRUD de períodos | Cumple |
| RF-010 | Reportes y estadísticas | Uso, docente, estados, historial y ocupación | Cumple |
| RF-011 | Historial filtrado | Fechas, aula, usuario y estado en reporte | Cumple |
| RF-012 | Modificar aula | Edición administrativa validada | Cumple |
| RF-013 | Cancelar asignación | Cancelación lógica que conserva historial | Cumple |
| RF-014 | Notificar estado | Tabla/API y centro visible de notificaciones | Cumple |
| RF-015 | Autenticación | Correo institucional, bcrypt, JWT y límite de intentos | Cumple |
| RF-016 | Recuperar contraseña | Formulario amigable, token temporal y respuesta neutra | Cumple |
| RF-017 | Detectar conflictos | API demo y procedimiento SQL impiden traslapes | Cumple |
| RF-018 | Exportar reportes | CSV compatible con Excel e impresión PDF | Cumple |
| RF-019 | Filtrar aulas | Capacidad, tipo, equipamiento, sede, estado y texto | Cumple |
| RF-020 | Administrar períodos | Crear/editar, estados, fechas y control de traslape | Cumple |
| RF-021 | Equipamiento por aula | Catálogo y asignación con cantidad | Cumple |
| RF-022 | Ocupación por período | Reporte semanal por período y calendario mensual | Cumple |
| RF-023 | Cancelar préstamo | Solicitante autorizado y administración | Cumple |
| RF-024 | Estadísticas de uso | Reporte por aula, préstamos, asignaciones y capacidad | Cumple |

## Requerimientos No Funcionales

| ID | Requerimiento resumido | Evidencia | Estado |
|---|---|---|---|
| RNF-001 | Hash de contraseñas | bcrypt costo 10 en SQL conectado | Cumple |
| RNF-002 | JWT | HS256, expiración y middleware | Cumple |
| RNF-003 | Control de roles | Matriz de permisos en servidor | Cumple |
| RNF-004 | Respuesta normal menor a 2 s | Suite local y 50 lecturas concurrentes; monitorear en producción | Cumple en prueba |
| RNF-005 | Disponibilidad del 95 % | Ruta de salud y procedimiento; requiere medición del despliegue real | Verificable al desplegar |
| RNF-006 | Navegadores modernos | HTML/CSS/JS estándar; Safari requiere un equipo Apple | Verificación manual pendiente de entorno |
| RNF-007 | Interfaz intuitiva | Flujo numerado, selectores, mensajes y diseño adaptable | Cumple |
| RNF-008 | Escalabilidad | Capas React/API/controladores/SQL y configuración por ambiente | Cumple |
| RNF-009 | Mantenibilidad | 510 bloques explicativos, auditor automático y ESLint | Cumple |
| RNF-010 | Integridad | PK/FK/CHECK/índices, transiciones y validación doble | Cumple |
| RNF-011 | Auditoría | Middleware y tabla Auditoria para mutaciones | Cumple |
| RNF-012 | Portabilidad | `.env`, modo demo y compilación Vite | Cumple |
| RNF-013 | Privacidad | permisos, respuestas neutras, `no-store` y secretos ocultos | Cumple |
| RNF-014 | Respaldo y recuperación | `02_respaldo_recuperacion.sql`, CHECKSUM y VERIFYONLY | Cumple como procedimiento |

## Verificación Ejecutada

- `npm run audit:comments`: 38 archivos, 6,101 líneas y 729 bloques explicativos.
- `npm run lint`: aprobado sin errores.
- `npm run build`: aprobado; 73 módulos transformados.
- `npm test`: 52 de 52 pruebas aprobadas.
- Se cubren entradas maliciosas, caracteres especiales, JWT, roles, CORS, encabezados, tamaño, concurrencia, calendario UTN, horarios, períodos, equipamiento, filtros, historial, notificaciones y recuperación.

## Límites que Deben Explicarse con Honestidad

El modo demostrativo conserva datos en memoria y sirve para exponer sin SQL Server. La disponibilidad mensual de 95 %, el envío SMTP y la compatibilidad Safari solo pueden certificarse después de desplegar en infraestructura institucional. El código y los procedimientos necesarios están preparados, pero no se inventan resultados de un entorno que aún no existe.
