# AURA

> Nota para la demostracin: utilice `server/.env.demo.example` como `server/.env`, o ejecute `INICIAR-DEMO.bat`, que lo crea automticamente.

**Administración Universitaria de Recursos y Aulas**

Sistema web para administrar la asignación y el préstamo de aulas de la Universidad
Técnica Nacional, Sede San Carlos. Desarrollado para el curso ITI-524 Proyecto
Integrador I y Desarrollo de Software I.

## Funcionalidades

- Autenticación segura mediante correo, contraseña cifrada con bcrypt y JWT.
- Acceso diferenciado para administrador, coordinador y docente.
- Módulo unificado de “Reservas y Aulas” con calendario e inventario en dos pestañas.
- Registro, consulta, filtrado y actualización de aulas y equipamiento.
- Gestión de asignaciones académicas por periodo, docente, día y horario.
- Solicitud, aprobación, rechazo y cancelación de préstamos temporales.
- Calendario de reservas tipo Booking con selección mensual, horarios guiados, sedes y aulas disponibles.
- Jornadas institucionales de San Carlos protegidas en interfaz, API y SQL: 08:00–11:30, 13:00–17:00 y 18:00–21:30.
- Bloqueo de domingos, feriados y cierres según el Calendario Institucional UTN 2026 V.3.
- Validación de conflictos y consulta de disponibilidad de aulas.
- Administración de usuarios, docentes, roles y estados.
- Administración de períodos académicos y catálogo de equipamiento.
- Notificaciones de cambios en las solicitudes.
- Listas administrativas imprimibles como PDF sin menús, filtros ni botones de edición.
- Reportes de uso, asignaciones, préstamos y disponibilidad, con exportación CSV e impresión PDF.
- Interfaz adaptable a computadoras, tabletas y teléfonos.

## Tecnologías

| Capa | Tecnología |
|---|---|
| Frontend | React 19, Vite, Axios y CSS propio |
| Backend | Node.js y Express |
| Base de datos | Microsoft SQL Server |
| Seguridad | JWT y bcryptjs |
| Acceso a datos | Sequelize con consultas parametrizadas |

## Arquitectura y controles

AURA está organizado por responsabilidades para facilitar mantenimiento,
pruebas y crecimiento institucional:

1. **Presentación:** componentes React, formularios y diseño adaptable.
2. **Cliente API:** Axios centraliza la URL, el token y el tratamiento de sesiones.
3. **Rutas:** Express define los recursos REST y los métodos autorizados.
4. **Autenticación:** JWT identifica al usuario en cada solicitud privada.
5. **Autorización:** middleware de roles separa funciones de administrador,
   coordinador y docente.
6. **Validación:** reglas reutilizables verifican correos institucionales,
   contraseñas, identificadores, capacidades, fechas y horarios.
7. **Negocio:** controladores resuelven disponibilidad, conflictos, préstamos,
   asignaciones, usuarios y reportes.
8. **Persistencia y auditoría:** SQL Server utiliza restricciones, claves foráneas,
   índices, procedimientos almacenados y una tabla preparada para auditoría.

Controles adicionales: CORS restringido, límite de 100 KB por solicitud, límite de
intentos de acceso, consultas parametrizadas, encabezados de seguridad, respuestas
genéricas de autenticación y ocultamiento del token de recuperación en producción.

## Estructura

```text
.
├── src/                    # Aplicación React
│   ├── api/                # Cliente HTTP y autenticación
│   ├── assets/             # Recursos visuales
│   └── App.jsx             # Interfaz y módulos
├── server/
│   ├── controllers/        # Reglas de negocio
│   ├── middleware/         # JWT y control de roles
│   ├── routes/             # API REST
│   ├── database.js         # Conexión a SQL Server
│   └── server.js           # Servidor Express
└── public/
```

## Configuración local

Requisitos: Node.js 20 o superior y una instancia accesible de SQL Server.

### Demostración para la exposición

La entrega puede ejecutarse sin SQL Server. Después de instalar dependencias en
la raíz y en `server/`, copie `server/.env.example` como `server/.env`, configure
un `JWT_SECRET` de al menos 20 caracteres y establezca `DEMO_MODE=true`.

En Windows también puede ejecutar `INICIAR-DEMO.bat`: prepara las dependencias,
crea la configuración demostrativa cuando haga falta y abre la API y la web.

Abra dos terminales desde la raíz del proyecto:

```bash
npm run dev:api
npm run dev
```

Ingrese como administrador con `admin@utn.ac.cr` y `AdminUTN#2026`. También puede demostrar permisos con `cmora@utn.ac.cr` / `CoordUTN#2026` y `mjimenez@utn.ac.cr` / `DocenteUTN#2026`. El modo demostrativo conserva
los cambios solamente mientras la API esté encendida.

1. Instale las dependencias del frontend:

   ```bash
   npm install
   ```

2. Copie `.env.example` a `.env`. Cambie `VITE_API_URL` solamente si la API no se
   ejecutará en `http://localhost:3000`.

3. Instale las dependencias del backend:

   ```bash
   cd server
   npm install
   ```

4. Copie `server/.env.example` a `server/.env` y configure la conexión:

   ```env
   PORT=3000
   DB_SERVER=localhost
   DB_NAME=AURA
   DB_USER=sa
   DB_PASSWORD=su_clave
   JWT_SECRET=un_secreto_largo_y_seguro
   DEMO_MODE=false
   ```

5. Inicie la API desde `server/`:

   ```bash
   npm run dev
   ```

6. En otra terminal, desde la raíz del proyecto, inicie React:

   ```bash
   npm run dev
   ```

La interfaz estará disponible en la dirección que muestre Vite, normalmente
`http://localhost:5173`.

### Base de datos

Ejecute [server/database/01_aura.sql](server/database/01_aura.sql) en
SQL Server Management Studio. El script crea la base, tablas, restricciones, índices,
procedimientos almacenados, catálogos y una cuenta inicial.

Para una demostración sin modificar SQL Server, establezca `DEMO_MODE=true`. En ese
modo los datos existen solamente en memoria y se reinician al detener la API.

Credenciales de demostración:

- Administrador: `admin@utn.ac.cr` / `AdminUTN#2026`
- Coordinador: `cmora@utn.ac.cr` / `CoordUTN#2026`
- Docente: `mjimenez@utn.ac.cr` / `DocenteUTN#2026`

La contraseña inicial debe cambiarse antes de usar un entorno institucional.

## Verificación

```bash
npm run check
```

Para consultar vulnerabilidades conocidas en las dependencias de producción:

```bash
npm audit --omit=dev
npm --prefix server audit --omit=dev
```

El comando único ejecuta ESLint, genera el paquete de producción y corre las
52 pruebas automatizadas de calendario, jornadas, interfaz, ortografía, PDF, validación, autenticación, autorización, edición,
encabezados HTTP, CORS, límites de carga y configuración segura.

Antes de esas etapas también ejecuta `audit:comments`. Este auditor recorre las
fuentes propias del frontend y backend y falla si encuentra una función declarada
sin una explicación inmediata. Las dependencias externas no se modifican ni se
contabilizan porque pertenecen a sus respectivos autores.

## Lista de control antes de producción

- Cambiar la contraseña inicial y usar cuentas personales para cada funcionario.
- Definir `NODE_ENV=production` y un `JWT_SECRET` aleatorio de 32 caracteres o más.
- Configurar únicamente los orígenes institucionales en `CORS_ORIGINS`.
- Activar cifrado de SQL Server con `DB_ENCRYPT=true` y un certificado confiable.
- Publicar frontend y API bajo HTTPS; no exponer directamente el puerto de SQL Server.
- Configurar SMTP institucional, copias de seguridad, monitoreo y rotación de secretos.
- Conservar y revisar la tabla de auditoría conforme a las políticas de la UTN.

## API principal

| Ruta | Propósito |
|---|---|
| `/api/auth` | Inicio de sesión y recuperación de contraseña |
| `/api/aulas` | Aulas, equipamiento y disponibilidad |
| `/api/asignaciones` | Horarios y asignaciones académicas |
| `/api/prestamos` | Solicitudes y revisión de préstamos |
| `/api/usuarios` | Usuarios, docentes y roles |
| `/api/reportes` | Estadísticas, historial y notificaciones |
| `/api/configuracion` | Períodos académicos y catálogo de equipamiento |

Todas las rutas privadas requieren el encabezado
`Authorization: Bearer <token>`. Las acciones administrativas también validan el rol
en el servidor.

## Autores

- Byron Chacón
- Yeritzon Salinas

Universidad Técnica Nacional · 2026
