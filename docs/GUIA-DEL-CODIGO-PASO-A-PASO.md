# Guía del código de AURA, paso a paso

Esta guía acompaña los comentarios incluidos dentro del proyecto. Está escrita
para una persona que conoce poco de programación y necesita entender dónde
empieza cada flujo, qué archivo toma una decisión y dónde se guardan los datos.

## 1. Cómo se divide el sistema

AURA tiene tres partes:

1. `src/`: interfaz que se ve en el navegador.
2. `server/`: API que valida permisos y aplica las reglas institucionales.
3. `server/database/01_aura.sql`: estructura y procedimientos de SQL Server.

La interfaz nunca se conecta directamente a la base de datos. Siempre llama a
la API. Esto impide que una persona pueda saltarse los permisos modificando la
pantalla desde el navegador.

## 2. Archivos del frontend

### `src/main.jsx`

Es el primer archivo que ejecuta React. Busca el elemento `root` de
`index.html` y coloca dentro el componente `App`.

### `src/App.jsx`

Es la estructura principal:

- `Login` controla el formulario de acceso.
- `Dashboard` muestra los indicadores iniciales.
- `DataModule` reutiliza el CRUD de aulas, asignaciones, préstamos y usuarios.
- `ReservationsHub` une calendario e inventario bajo “Reservas y Aulas”.
- `Reports` consulta y exporta estadísticas.
- `App` controla la sesión, el menú y la pantalla activa.

Los botones ocultos según el rol mejoran la experiencia, pero no son la barrera
de seguridad definitiva. Cada ruta vuelve a validar el rol en el servidor.

En las listas, `imprimirLista` llama al diálogo nativo del navegador. Los estilos
`print-hidden` retiran navegación, filtros y acciones; `print-only` agrega al PDF
el título, la sede, la cantidad de registros y la fecha de generación.

### `src/components/ReservationCalendar.jsx`

Implementa la reserva tipo Booking:

1. Descarga aulas, asignaciones, préstamos y calendario institucional.
2. Construye el mes empezando en lunes.
3. Bloquea fechas pasadas, domingos, feriados y cierres.
4. Compara el horario solicitado con clases y préstamos existentes.
5. Muestra solamente los espacios sin conflicto.
6. Envía la solicitud y actualiza la disponibilidad.

### `src/utils/calendar.js`

Contiene cálculos puros de fechas, horarios, cierres y cruces. También genera las medias horas permitidas dentro de 08:00–11:30, 13:00–17:00 y 18:00–21:30. Al estar separados
de React pueden recibir miles de aulas y datos deformados durante las pruebas sin
necesidad de abrir el navegador.

### `src/components/AppErrorBoundary.jsx`

Es la última barrera visual. Si un componente de React falla inesperadamente,
muestra una explicación y permite recargar en lugar de dejar la pantalla blanca.

### `src/api/api.js`

Centraliza todas las peticiones HTTP. Antes de cada llamada agrega el JWT. Si
la API responde 401, elimina la sesión vencida y devuelve al usuario al acceso.

### `src/index.css`

Contiene los estilos agrupados por secciones: acceso, navegación, paneles,
tablas, aulas, calendario, reportes, impresión y diseño adaptable.

## 3. Entrada y seguridad del servidor

### `server/server.js`

Es el punto de entrada de la API. Su orden es importante:

1. Carga `.env`.
2. Valida secretos y conexión.
3. Configura CORS y tamaño máximo de JSON.
4. Limpia las cadenas recibidas.
5. Agrega encabezados defensivos.
6. Publica el calendario institucional.
7. Selecciona modo demo o SQL Server.
8. Registra 404 y el manejador final de errores.

### `server/config.js`

Impide iniciar con configuración incompleta. En producción exige un JWT largo,
base de datos completa y CORS sin comodín.

### `server/middleware/auth.middleware.js`

Lee el encabezado `Authorization: Bearer TOKEN`. Si la firma y el vencimiento
son válidos, coloca el usuario decodificado en `req.usuario`.

### `server/middleware/roles.middleware.js`

Recibe una lista de roles permitidos. Devuelve 403 cuando el usuario autenticado
no pertenece a esa lista.

### `server/middleware/security.middleware.js`

Limpia espacios y caracteres nulos. También limita intentos de acceso por IP
para reducir ataques de fuerza bruta.

### `server/middleware/audit.middleware.js`

Después de una escritura exitosa registra usuario, método, recurso y URL en la
tabla `Auditoria`. Una falla de auditoría se informa en el log sin cambiar la
respuesta que ya recibió el usuario.

## 4. Rutas y controladores

Los archivos `server/routes/*.routes.js` son el mapa de direcciones. Indican:

- cuál URL existe;
- cuál controlador se ejecuta;
- si necesita token;
- cuáles roles pueden utilizarla.

Los archivos `server/controllers/*.controller.js` realizan el trabajo real:

- validan entradas;
- ejecutan consultas parametrizadas;
- aplican reglas de negocio;
- devuelven códigos HTTP y mensajes claros.

Ejemplo de creación de préstamo:

1. `prestamos.routes.js` recibe `POST /api/prestamos`.
2. `verificarToken` identifica al solicitante.
3. `crearPrestamo` valida fecha, aula, horario y motivo.
4. `evaluarFecha` rechaza cierres institucionales.
5. `sp_DetectarConflictoPrestamo` busca choques.
6. Si todo está libre, se inserta con estado `pendiente`.

## 5. Calendario institucional

### `server/domain/calendario-institucional.js`

Es la fuente de reglas del Calendario Institucional UTN 2026 V.3. Contiene los
tres cuatrimestres, feriados y cierres. La API lo usa para validar y la interfaz
lo consulta para pintar el mes.

### `server/routes/calendario.routes.js`

- `GET /api/calendario/institucional`: devuelve todas las reglas.
- `GET /api/calendario/fecha/:fecha`: explica si un día concreto está habilitado.

## 6. Modo demostrativo

`server/routes/demo.routes.js` reemplaza temporalmente SQL Server por arreglos
en memoria. Conserva autenticación, roles, validaciones y estados para poder
exponer sin infraestructura. Todo cambio desaparece al apagar la API.

## 7. Base de datos

`server/database/01_aura.sql` crea:

- usuarios y roles;
- periodos académicos;
- aulas y equipamiento;
- asignaciones semanales;
- préstamos por fecha;
- notificaciones;
- auditoría;
- índices para acelerar búsquedas;
- procedimientos para conflictos, disponibilidad y reportes.

Las consultas de Node usan `replacements`. Eso significa que los valores se
envían separados del SQL y disminuye el riesgo de inyección.

## 8. Pruebas

- `validation.test.js`: fechas, horas, correos, identificadores y contraseñas.
- `config.test.js`: secretos, CORS y variables de entorno.
- `calendario.test.js`: cierres, domingos, feriados y cuatrimestres.
- `api.security.test.js`: JWT, roles, CRUD, encabezados, CORS, tamaño de cuerpos
  y flujo real del calendario.
- `calendar.frontend.test.js`: fechas dañadas, límites horarios, cruces y carga
  de cinco mil aulas.
- `ui.structure.test.js`: módulo unificado, salida PDF y aislamiento del menú
  lateral para que nunca vuelva a tapar el calendario.

`npm run check` ejecuta ESLint, crea la compilación de producción y corre las
52 pruebas. La entrega solo se considera correcta si las tres etapas terminan
sin errores.

La misma orden inicia con `audit:comments`, que exige documentación inmediata
para cada función declarada. En la revisión final se verificaron 36 archivos de
código propio, 5.866 líneas y 510 bloques explicativos. Los comentarios describen intención,
entrada, protección y resultado; no repiten mecánicamente cada símbolo.

## 9. Orden recomendado para estudiar el código

1. `src/main.jsx`
2. `src/App.jsx`
3. `src/components/ReservationCalendar.jsx`
4. `src/api/api.js`
5. `server/server.js`
6. `server/routes/*.routes.js`
7. `server/controllers/*.controller.js`
8. `server/utils/validation.js`
9. `server/database/01_aura.sql`
10. `server/tests/*.test.js`

Al seguir ese orden se observa primero lo que el usuario hace y después cada
capa que protege, procesa y guarda la operación.
