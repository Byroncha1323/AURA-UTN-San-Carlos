/*
  AURA - instalación inicial para Microsoft SQL Server.
  Ejecute este archivo con una cuenta autorizada antes de iniciar la API.
  La cuenta inicial debe cambiar su contraseña después del primer ingreso.
*/
-- Crea la base nicamente si todava no existe, para que el script sea reutilizable.
IF DB_ID(N'AURA') IS NULL CREATE DATABASE AURA;
GO
-- Cambia el contexto a la base que utilizar AURA.
USE AURA;
GO

-- 1. Estructura principal: usuarios, periodos, espacios y relaciones.

-- Tabla de acceso: guarda identidad, rol, estado y recuperacin de contrasea.
-- Guarda las cuentas, el hash de contraseña, el rol y si pueden iniciar sesión.
CREATE TABLE Usuarios (
  id_usuario INT IDENTITY(1,1) PRIMARY KEY,
  nombre NVARCHAR(100) NOT NULL,
  apellido NVARCHAR(100) NOT NULL,
  correo NVARCHAR(150) NOT NULL UNIQUE,
  contrasena_hash NVARCHAR(255) NOT NULL,
  rol NVARCHAR(20) NOT NULL CHECK (rol IN ('administrador','coordinador','docente')),
  telefono NVARCHAR(20) NULL,
  estado NVARCHAR(10) NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','inactivo')),
  token_reset NVARCHAR(500) NULL,
  token_expira DATETIME2 NULL,
  fecha_creacion DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
  fecha_actualizacion DATETIME2 NULL
);

-- Catlogo de perodos que determina cundo una asignacin semanal es vlida.
-- Define las fechas oficiales en las que se repite un horario académico.
CREATE TABLE Periodos_Academicos (
  id_periodo INT IDENTITY(1,1) PRIMARY KEY,
  nombre NVARCHAR(100) NOT NULL UNIQUE,
  fecha_inicio DATE NOT NULL,
  fecha_fin DATE NOT NULL,
  estado NVARCHAR(10) NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','inactivo','finalizado')),
  fecha_creacion DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
  CONSTRAINT CK_Periodo_Fechas CHECK (fecha_fin > fecha_inicio)
);

-- Inventario fsico de aulas y otros espacios disponibles en cada sede.
-- Inventario físico de espacios de Eco Campus y Lourdes.
CREATE TABLE Aulas (
  id_aula INT IDENTITY(1,1) PRIMARY KEY,
  nombre NVARCHAR(100) NOT NULL,
  edificio NVARCHAR(100) NOT NULL,
  piso INT NULL,
  capacidad INT NULL CHECK (capacidad IS NULL OR capacidad BETWEEN 1 AND 500),
  tipo NVARCHAR(20) NOT NULL CHECK (tipo IN ('aula','laboratorio','biblioteca','auditorio','comedor','sala_reunion')),
  descripcion NVARCHAR(500) NULL,
  estado NVARCHAR(15) NOT NULL DEFAULT 'disponible' CHECK (estado IN ('disponible','mantenimiento','inactiva')),
  fecha_creacion DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
  fecha_actualizacion DATETIME2 NULL,
  CONSTRAINT UQ_Aula_Sede_Nombre UNIQUE (edificio, nombre)
);

-- Catlogo independiente para no repetir el nombre de un proyector, aire o recurso.
-- Catálogo general de recursos como proyectores o aire acondicionado.
CREATE TABLE Equipamiento (
  id_equipamiento INT IDENTITY(1,1) PRIMARY KEY,
  nombre NVARCHAR(100) NOT NULL UNIQUE,
  descripcion NVARCHAR(300) NULL,
  estado NVARCHAR(10) NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','inactivo'))
);

-- Relacin muchos-a-muchos: un aula puede tener varios equipos y un equipo varias aulas.
-- Tabla puente: indica cuántas unidades de cada equipo tiene cada aula.
CREATE TABLE Aula_Equipamiento (
  id_aula INT NOT NULL,
  id_equipamiento INT NOT NULL,
  cantidad INT NOT NULL DEFAULT 1 CHECK (cantidad > 0),
  PRIMARY KEY (id_aula, id_equipamiento),
  FOREIGN KEY (id_aula) REFERENCES Aulas(id_aula) ON DELETE CASCADE,
  FOREIGN KEY (id_equipamiento) REFERENCES Equipamiento(id_equipamiento)
);

-- Horario fijo de una clase dentro de un perodo acadmico.
-- 2. Operación: horarios permanentes, préstamos temporales y trazabilidad.
-- Una asignación representa una clase que se repite cada semana.
CREATE TABLE Asignaciones (
  id_asignacion INT IDENTITY(1,1) PRIMARY KEY,
  id_aula INT NOT NULL REFERENCES Aulas(id_aula),
  id_periodo INT NOT NULL REFERENCES Periodos_Academicos(id_periodo),
  id_docente INT NOT NULL REFERENCES Usuarios(id_usuario),
  id_coordinador INT NOT NULL REFERENCES Usuarios(id_usuario),
  nombre_grupo NVARCHAR(100) NOT NULL,
  dia_semana NVARCHAR(10) NOT NULL CHECK (dia_semana IN ('Lunes','Martes','Miercoles','Jueves','Viernes','Sabado')),
  hora_inicio TIME(0) NOT NULL,
  hora_fin TIME(0) NOT NULL,
  observaciones NVARCHAR(500) NULL,
  estado NVARCHAR(10) NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa','cancelada')),
  fecha_creacion DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
  fecha_actualizacion DATETIME2 NULL,
  -- Una asignación debe permanecer completa dentro de una jornada institucional.
  CONSTRAINT CK_Asignacion_Horas CHECK (
    hora_fin > hora_inicio AND (
      (hora_inicio >= '08:00' AND hora_fin <= '11:30') OR
      (hora_inicio >= '13:00' AND hora_fin <= '17:00') OR
      (hora_inicio >= '18:00' AND hora_fin <= '21:30')
    )
  )
);

-- Reserva puntual de un aula para una fecha especfica.
-- Un préstamo representa una reserva para una única fecha y rango horario.
CREATE TABLE Prestamos (
  id_prestamo INT IDENTITY(1,1) PRIMARY KEY,
  id_aula INT NOT NULL REFERENCES Aulas(id_aula),
  id_solicitante INT NOT NULL REFERENCES Usuarios(id_usuario),
  id_revisor INT NULL REFERENCES Usuarios(id_usuario),
  fecha_uso DATE NOT NULL,
  hora_inicio TIME(0) NOT NULL,
  hora_fin TIME(0) NOT NULL,
  motivo NVARCHAR(500) NOT NULL,
  estado NVARCHAR(12) NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','aprobado','rechazado','cancelado')),
  justificacion_revision NVARCHAR(500) NULL,
  fecha_solicitud DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
  fecha_revision DATETIME2 NULL,
  -- La base de datos repite la validación aunque un cliente intente evitar la interfaz.
  CONSTRAINT CK_Prestamo_Horas CHECK (
    hora_fin > hora_inicio AND (
      (hora_inicio >= '08:00' AND hora_fin <= '11:30') OR
      (hora_inicio >= '13:00' AND hora_fin <= '17:00') OR
      (hora_inicio >= '18:00' AND hora_fin <= '21:30')
    )
  )
);

-- Mensajes que la API entrega a una cuenta despus de cambios importantes.
-- Mensajes internos dirigidos a una cuenta concreta.
CREATE TABLE Notificaciones (
  id_notificacion INT IDENTITY(1,1) PRIMARY KEY,
  id_usuario INT NOT NULL REFERENCES Usuarios(id_usuario) ON DELETE CASCADE,
  tipo NVARCHAR(30) NOT NULL,
  mensaje NVARCHAR(500) NOT NULL,
  id_referencia INT NULL,
  tabla_referencia NVARCHAR(50) NULL,
  leida BIT NOT NULL DEFAULT 0,
  fecha_creacion DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);

-- Bitcora de cambios para saber quin hizo qu operacin y cundo.
-- Registro inmutable de quién realizó cada cambio importante.
CREATE TABLE Auditoria (
  id_auditoria BIGINT IDENTITY(1,1) PRIMARY KEY,
  id_usuario INT NULL,
  accion NVARCHAR(20) NOT NULL,
  tabla NVARCHAR(50) NOT NULL,
  id_registro INT NULL,
  detalle NVARCHAR(1000) NULL,
  fecha DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);
GO

-- ndice para localizar rpidamente conflictos de clases por aula y perodo.
CREATE INDEX IX_Asignaciones_Aula_Periodo ON Asignaciones(id_aula,id_periodo,dia_semana,hora_inicio,hora_fin);
-- ndice para localizar prstamos de un aula en una fecha y rango.
CREATE INDEX IX_Prestamos_Aula_Fecha ON Prestamos(id_aula,fecha_uso,hora_inicio,hora_fin);
-- ndice para mostrar notificaciones pendientes de una persona.
CREATE INDEX IX_Notificaciones_Usuario ON Notificaciones(id_usuario,leida,fecha_creacion);
GO

-- 3. Procedimientos: centralizan conflictos, disponibilidad y reportes.
-- Procedimiento que detecta traslapes entre clases semanales del mismo perodo.
-- Busca clases existentes que choquen con el aula, día y horas propuestos.
CREATE OR ALTER PROCEDURE sp_DetectarConflictoAsignacion
  @id_aula INT, @dia_semana NVARCHAR(10), @hora_inicio TIME,
  @hora_fin TIME, @id_periodo INT, @id_asignacion INT = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SELECT id_asignacion, nombre_grupo, hora_inicio, hora_fin
  FROM Asignaciones
  WHERE id_aula=@id_aula AND id_periodo=@id_periodo AND dia_semana=@dia_semana
    AND estado='activa' AND (@id_asignacion IS NULL OR id_asignacion<>@id_asignacion)
    AND @hora_inicio < hora_fin AND @hora_fin > hora_inicio;
END;
GO

-- Procedimiento que detecta prstamos que ocupan el mismo espacio y fecha.
-- Busca tanto clases semanales como otros préstamos en la fecha solicitada.
CREATE OR ALTER PROCEDURE sp_DetectarConflictoPrestamo
  @id_aula INT, @fecha_uso DATE, @hora_inicio TIME,
  @hora_fin TIME, @id_prestamo INT = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SELECT id_prestamo, fecha_uso, hora_inicio, hora_fin
  FROM Prestamos
  WHERE id_aula=@id_aula AND fecha_uso=@fecha_uso
    AND estado IN ('pendiente','aprobado')
    AND (@id_prestamo IS NULL OR id_prestamo<>@id_prestamo)
    AND @hora_inicio < hora_fin AND @hora_fin > hora_inicio;
END;
GO

-- Devuelve cada aula junto con una bandera que indica si está libre.
-- Procedimiento que devuelve nicamente aulas libres para fecha, horario y filtros.
CREATE OR ALTER PROCEDURE sp_ConsultarDisponibilidadAulas
  @fecha DATE, @hora_inicio TIME, @hora_fin TIME,
  @capacidad_min INT = NULL, @tipo NVARCHAR(20) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SELECT a.id_aula,a.nombre,a.edificio,a.piso,a.capacidad,a.tipo,a.descripcion
  FROM Aulas a
  WHERE a.estado='disponible'
    AND (@capacidad_min IS NULL OR a.capacidad>=@capacidad_min)
    AND (@tipo IS NULL OR a.tipo=@tipo)
    AND NOT EXISTS (
      SELECT 1 FROM Prestamos p WHERE p.id_aula=a.id_aula AND p.fecha_uso=@fecha
      AND p.estado IN ('pendiente','aprobado')
      AND @hora_inicio<p.hora_fin AND @hora_fin>p.hora_inicio
    );
END;
GO

-- Resume cuántas asignaciones y préstamos tuvo cada espacio en un periodo.
-- Procedimiento que resume ocupacin por aula para los reportes administrativos.
CREATE OR ALTER PROCEDURE sp_ReporteUsoAulas
  @id_periodo INT = NULL, @id_aula INT = NULL,
  @fecha_inicio DATE = NULL, @fecha_fin DATE = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SELECT a.id_aula,a.nombre,a.tipo,a.capacidad,
    COUNT(DISTINCT asi.id_asignacion) total_asignaciones,
    COUNT(DISTINCT p.id_prestamo) total_prestamos
  FROM Aulas a
  LEFT JOIN Asignaciones asi ON asi.id_aula=a.id_aula AND asi.estado='activa'
    AND (@id_periodo IS NULL OR asi.id_periodo=@id_periodo)
  LEFT JOIN Prestamos p ON p.id_aula=a.id_aula AND p.estado='aprobado'
    AND (@fecha_inicio IS NULL OR p.fecha_uso>=@fecha_inicio)
    AND (@fecha_fin IS NULL OR p.fecha_uso<=@fecha_fin)
  WHERE (@id_aula IS NULL OR a.id_aula=@id_aula)
  GROUP BY a.id_aula,a.nombre,a.tipo,a.capacidad
  ORDER BY a.nombre;
END;
GO

-- Lista préstamos históricos con filtros opcionales de usuario, fecha y estado.
-- Procedimiento que permite consultar el historial filtrado de prstamos.
CREATE OR ALTER PROCEDURE sp_HistorialPrestamos
  @id_aula INT = NULL, @id_usuario INT = NULL,
  @fecha_inicio DATE = NULL, @fecha_fin DATE = NULL,
  @estado NVARCHAR(12) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SELECT p.id_prestamo,a.nombre aula,
    u.nombre+' '+u.apellido solicitante,p.fecha_uso,p.hora_inicio,p.hora_fin,p.motivo,p.estado
  FROM Prestamos p
  JOIN Aulas a ON a.id_aula=p.id_aula
  JOIN Usuarios u ON u.id_usuario=p.id_solicitante
  WHERE (@id_aula IS NULL OR p.id_aula=@id_aula)
    AND (@id_usuario IS NULL OR p.id_solicitante=@id_usuario)
    AND (@fecha_inicio IS NULL OR p.fecha_uso>=@fecha_inicio)
    AND (@fecha_fin IS NULL OR p.fecha_uso<=@fecha_fin)
    AND (@estado IS NULL OR p.estado=@estado)
  ORDER BY p.fecha_uso DESC;
END;
GO

-- 4. Datos iniciales para ejecutar una instalación reproducible.
-- Estos catálogos permiten abrir la aplicación con el inventario básico listo.
-- Datos iniciales del catlogo de equipos para que la demo pueda mostrar inventario.
INSERT INTO Equipamiento(nombre,descripcion) VALUES
('Proyector','Proyector multimedia'),('Pizarra','Pizarra acrílica'),
('Computadora','Equipo de cómputo'),('Aire acondicionado','Climatización');

-- Perodos iniciales utilizados por las asignaciones de demostracin.
INSERT INTO Periodos_Academicos(nombre,fecha_inicio,fecha_fin,estado)
VALUES ('III Cuatrimestre 2026','2026-09-01','2026-12-19','activo');

-- Aulas iniciales de las sedes incluidas en el alcance de AURA.
INSERT INTO Aulas(nombre,edificio,piso,capacidad,tipo) VALUES
('301','Eco Campus',1,NULL,'aula'),('302','Eco Campus',1,NULL,'aula'),
('303','Eco Campus',1,NULL,'aula'),('304','Eco Campus',1,NULL,'aula'),
('305','Eco Campus',1,NULL,'aula'),('306','Eco Campus',1,NULL,'aula'),
('307','Eco Campus',2,NULL,'aula'),('308','Eco Campus',2,NULL,'aula'),
('309','Eco Campus',2,NULL,'aula'),('310','Eco Campus',3,NULL,'aula'),
('311','Eco Campus',3,NULL,'aula'),('312','Eco Campus',3,NULL,'aula'),
('313','Eco Campus',3,NULL,'aula'),('314','Eco Campus',3,NULL,'aula'),
('315','Eco Campus',3,NULL,'aula'),('316','Eco Campus',5,NULL,'aula'),
('317','Eco Campus',5,NULL,'aula'),('318','Eco Campus',5,NULL,'aula'),
('319 (LAB COFI)','Eco Campus',5,NULL,'laboratorio'),
('320 (LAB COFI)','Eco Campus',5,NULL,'laboratorio'),
('321','Eco Campus',5,NULL,'aula'),
('322 (LAB AGRH)','Eco Campus',5,NULL,'laboratorio'),
('323 (LAB DOC.)','Eco Campus',5,NULL,'laboratorio'),
('324 (LAB DOC.)','Eco Campus',5,NULL,'laboratorio'),
('Auditorio','Eco Campus',2,NULL,'auditorio'),
('Aula 101','Lourdes',1,NULL,'aula'),('Biblioteca','Lourdes',1,NULL,'biblioteca'),
('Lab 101','Lourdes',1,NULL,'laboratorio'),('Lab 105','Lourdes',1,NULL,'laboratorio'),
('Lab Química','Lourdes',1,NULL,'laboratorio'),('Lab 108','Lourdes',2,NULL,'laboratorio'),
('Lab 102','Lourdes',2,NULL,'laboratorio'),('Lab 104','Lourdes',2,NULL,'laboratorio'),
('Aula 103','Lourdes',2,NULL,'aula'),('Aula 102','Lourdes',2,NULL,'aula'),
('Comedor Est1','Lourdes',2,NULL,'comedor'),('Comedor Est2','Lourdes',2,NULL,'comedor');

-- Cuenta administrativa inicial; la contrasea debe cambiarse al instalar en produccin.
INSERT INTO Usuarios(nombre,apellido,correo,contrasena_hash,rol)
VALUES ('Administrador','AURA','admin@utn.ac.cr',
'$2b$10$y/IVcpHgO4Qxpv8od9lL4eqsmMtiLJJ6Yu0.Qd5f5sWNNv/yGiOAS','administrador');
GO
