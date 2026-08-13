# Auditora extrema de AURA

## Addendum de auditora ejecutada el 13-08-2026

Este apartado actualiza el resultado con comprobaciones ejecutadas en la
revisin final. No se consideran verificadas las operaciones que requieren una
instancia real de SQL Server, SMTP institucional o una matriz visual fsica.

- `npm run check`: PASS; auditora, ESLint, build y 52/52 pruebas.
- `npm audit --omit=dev`: PASS; 0 vulnerabilidades de produccin reportadas.
- `npm --prefix server audit --omit=dev`: PASS; 0 vulnerabilidades de produccin reportadas.
- Web local: PASS; `http://127.0.0.1:5173/` respondi HTTP 200.
- API local: PASS; `http://localhost:3000/` respondi HTTP 200.
- Login administrador demo: PASS; JWT recibido.
- Inventario: PASS; 37 aulas devueltas por la API.
- Calendario: PASS; versin institucional `V.3` devuelta.
- Reporte de uso: PASS; 37 filas devueltas en modo demo.
- Permiso docente para crear aulas: PASS; la API respondi 403.
- Conflicto de prstamo duplicado: PASS; la API respondi 422 con mensaje de espacio ocupado.
- Instalacin desde cero: NO VERIFICADO; npm encontr `EPERM` en la cach global de
  Windows y el segundo intento aislado no termin dentro del tiempo disponible.
- SQL Server real: NO VERIFICADO; se revisaron scripts y consultas, pero no hay
  instancia institucional conectada en este entorno.
- SMTP real: NO VERIFICADO; se revis el servicio, pero no se envi correo real.
- Responsive visual completo: PARCIAL; existen pruebas estticas y reglas CSS,
  pero no se sustituyen las pruebas en dispositivos fsicos.
- Limpieza de marcadores: no hay `TODO`, `FIXME`, `HACK` ni `debugger` en la
  aplicacin; s existen `console.log` intencionales para arranque de la API y
  salida del auditor, por lo que la afirmacin histrica de "ningn console.log"
  debe entenderse como desactualizada.

Fecha de revisión: 2026-08-09  
Proyecto: AURA — Administración Universitaria de Recursos y Aulas, UTN Sede San Carlos.

## Alcance

Se revisaron el frontend React, el cliente Axios, el backend Express, middleware de autenticación y roles, controladores, rutas, validaciones, calendario institucional, scripts SQL, pruebas automatizadas, configuración, documentación y la rama local preparada para GitHub.

La revisión distingue tres estados:

- **Revisado en código:** se leyó o inspeccionó el archivo y su relación con otros módulos.
- **Probado realmente:** se ejecutó la prueba o se observó el comportamiento en el navegador.
- **No se pudo probar:** requiere un recurso externo que no está disponible en esta revisión.

## Verificación del stack real

La arquitectura se mantiene deliberadamente con las tecnologías que ya formaban parte del proyecto:

| Área | Tecnología | Uso confirmado |
|---|---|---|
| Frontend | JavaScript + React + Vite | Interfaz, estado, formularios y navegación interna |
| Estilos | CSS | Sistema visual, responsive, impresión y accesibilidad |
| Cliente HTTP | Axios | Comunicación con la API y JWT |
| Backend | Node.js + Express | Rutas REST, middleware y controladores |
| Base de datos | SQL Server + T-SQL | Tablas, relaciones, restricciones y procedimientos |
| Herramientas | Python, Batch y PowerShell | Documentación, verificación y arranque local |
| Pruebas | Node.js test runner | Pruebas de API, validación, seguridad y estructura |

No se introdujeron TypeScript, Angular, Vue, Next.js, PHP, Java, .NET, MongoDB,
PostgreSQL, Firebase, Tailwind, Bootstrap, Docker, Kubernetes, Redis,
microservicios ni un framework de pruebas adicional. Tailwind fue retirado porque
no existían utilidades Tailwind usadas por la interfaz.

## Resultado general

- `52/52` pruebas automatizadas aprobadas.
- ESLint aprobado sin errores.
- Build de Vite aprobado.
- El frontend se abrió en `http://127.0.0.1:5173/`.
- El modo demostrativo de la API respondió con los datos de ejemplo.
- No se encontraron nombres genéricos como `handleData`, `processInformation` o `executeTask`.
- No se encontraron `console.log`, `TODO`, `FIXME` ni `debugger` en el código propio.
- La auditoría de dependencias de npm no pudo consultar el registro por un error de conexión del endpoint; no se presenta ese punto como aprobado.

## Funcionalidades probadas realmente

| Área | Evidencia | Estado |
|---|---|---|
| Acceso | Inicio de sesión demo y mensajes específicos para correo, contraseña y campos incompletos | PASS |
| Seguridad de formularios | Entradas con `<script>`, llaves, controles, espacios y correos no institucionales | PASS |
| Calendario | Selección de día lectivo, bloqueo de fechas cerradas y carga de aulas disponibles | PASS |
| Reservas | Validación de fecha, jornada, aula y motivo antes de solicitar | PASS |
| Inventario | 37 aulas visibles, filtros y salida de lista para PDF | PASS |
| Navegación | Menú lateral, formularios abiertos y botones con `type="button"` | PASS |
| Consola | Revisión del navegador sin errores rojos durante el flujo probado | PASS |
| Responsive | Reglas para escritorio, tablet y teléfono revisadas en CSS; no se ejecutó una matriz visual completa en dispositivos físicos | PARCIAL |
| SQL Server real | No disponible en este entorno; se revisaron scripts y validaciones | NO PROBADO |
| SMTP real | No disponible; se revisó el servicio y su configuración | NO PROBADO |

## Registro explícito de cambios

Cada cambio de esta auditoría queda documentado con motivo, estado anterior, estado posterior e impacto.

### `vite.config.js`

- Motivo: no se encontraron clases Tailwind ni imports que utilizaran Tailwind.
- Antes: plugins de React y `@tailwindcss/vite`.
- Después: únicamente el plugin de React.
- Impacto: reduce dependencias y configuración; el estilo propio de AURA continúa compilando.
- Verificación: `npm run build` y `npm run check` aprobados.

### `src/index.css`

- Motivo: mantener una sola fuente de estilos explícita y evitar el import global innecesario de Tailwind.
- Antes: importaba Tailwind aunque la interfaz utilizaba clases CSS propias.
- Después: CSS propio con Montserrat, variables de identidad AURA, logo institucional y reglas responsive.
- Impacto: menor CSS generado y más facilidad para explicar la interfaz; se conserva la apariencia funcional.
- Verificación: build correcto y revisión visual en el navegador.

### `package.json` y `package-lock.json`

- Motivo: eliminar dependencias de Tailwind que ya no tenían consumidor en el código.
- Antes: `tailwindcss` y `@tailwindcss/vite` como dependencias del frontend.
- Después: React, React DOM, Axios y las herramientas necesarias para Vite y ESLint.
- Impacto: instalación más sencilla y menor superficie de dependencias.
- Verificación: instalación de lockfile, lint, build y pruebas aprobadas.

### `src/App.jsx`

- Motivo: identidad institucional y limpieza visual solicitadas.
- Antes: marcas “AU” duplicadas en login y menú.
- Después: logo oficial UTN y nombre AURA sin cuadros duplicados.
- Impacto: interfaz más clara sin cambiar rutas, formularios, roles ni lógica de negocio.
- Verificación: DOM del login y del panel principal comprobado en navegador.

### `public/utn-san-carlos.png`

- Motivo: mostrar la marca oficial de la UTN Sede Regional de San Carlos.
- Antes: no existía el recurso usado por la interfaz.
- Después: imagen servida desde `public` con texto alternativo.
- Impacto: el logo se carga sin import adicional y es accesible.
- Verificación: recurso cargado con ancho natural correcto en login y menú.

### `README.md`

- Motivo: reflejar la arquitectura real después de retirar Tailwind.
- Antes: indicaba Tailwind como tecnología frontend.
- Después: indica CSS propio.
- Impacto: evita que la documentación contradiga el código.

### `src/assets/hero.png` y `public/icons.svg`

- Motivo: no tenían referencias en el código, HTML, CSS ni scripts de ejecución.
- Antes: archivos visuales sin consumidor.
- Después: eliminados del proyecto ejecutable.
- Impacto: menos archivos innecesarios; no afecta la aplicación.

## Código revisado y decisiones conservadoras

- `src/App.jsx` concentra varias vistas, pero dividirlo completamente produciría componentes diminutos y dificultaría la exposición. Se mantuvo su organización por módulos.
- `ReservationCalendar.jsx` conserva la lógica de calendario en un componente separado porque sí tiene una responsabilidad clara y reutilizable.
- `server/utils/validation.js` se mantiene como punto común de validación del backend.
- Los middleware de autenticación, roles, seguridad y auditoría no se fusionaron porque representan responsabilidades distintas.
- Las consultas Sequelize y los scripts SQL se conservaron para no alterar integridad referencial ni reglas de negocio.

## Riesgos y límites restantes

1. La conexión real a SQL Server debe probarse con una instancia institucional.
2. El envío SMTP debe probarse con credenciales de correo de prueba, nunca con credenciales dentro del repositorio.
3. El `@import` de Montserrat depende de red; si la universidad trabaja sin internet, se verá el fallback local.
4. La rama pública `entrega-final-2026-08-02` de GitHub debe sincronizarse con estos cambios locales antes de una nueva entrega. No se hizo push automático en esta auditoría.
5. La auditoría visual responsive fue revisada en CSS y navegador, pero no sustituye pruebas en equipos físicos reales.

## Ruta recomendada para exponer en 5–10 minutos

1. Iniciar `INICIAR-DEMO.bat` y mostrar el acceso institucional.
2. Entrar como administrador demo.
3. Mostrar el resumen y las 37 aulas.
4. Abrir **Reservas y Aulas**, elegir una fecha lectiva y explicar las tres jornadas.
5. Seleccionar un aula y demostrar la validación de un motivo incompleto o inseguro.
6. Abrir usuarios para explicar roles y estados.
7. Abrir reportes y generar la salida imprimible/PDF.
8. Cerrar mostrando las pruebas `52/52` y la matriz de requerimientos.

## Preguntas probables del profesor

- **¿Por qué validar también en el backend?** Porque el frontend se puede saltar; la API es la autoridad final.
- **¿Dónde se evita una reserva duplicada?** En las validaciones del backend y las reglas de disponibilidad antes de guardar.
- **¿Qué pasa si dos usuarios reservan el mismo espacio?** La API vuelve a consultar disponibilidad y rechaza el conflicto.
- **¿Por qué existe el modo demo?** Permite exponer sin SQL Server, sin reemplazar la configuración de producción.
- **¿Qué no se probó?** SQL Server y SMTP reales; se probaron sus validaciones, configuración y rutas disponibles en modo demo.
- **¿Por qué no se usó Tailwind?** No había utilidades Tailwind en el JSX; mantenerlo agregaba complejidad sin aportar funcionalidad.
- **¿Qué mejorarían después?** Pruebas end-to-end en CI, SQL Server de integración, correo institucional de prueba y despliegue HTTPS.
