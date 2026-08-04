/*
  AURA - procedimiento operativo de respaldo y recuperación para SQL Server.
  Cambie C:\Respaldos por una carpeta protegida donde la cuenta del servicio SQL
  Server tenga escritura. Pruebe RESTORE VERIFYONLY cada semana.
*/
USE master;
GO

-- 1. Respaldo completo: ejecútelo diariamente fuera del horario de clases.
BACKUP DATABASE AURA
TO DISK = N'C:\Respaldos\AURA_FULL.bak'
WITH INIT, COMPRESSION, CHECKSUM, STATS = 10;
GO

-- 2. Verificación no destructiva: comprueba que el archivo puede leerse.
RESTORE VERIFYONLY
FROM DISK = N'C:\Respaldos\AURA_FULL.bak'
WITH CHECKSUM;
GO

/*
  3. Recuperación (SOLO DURANTE UNA CONTINGENCIA APROBADA).
  Detenga la API y confirme las rutas lógicas con RESTORE FILELISTONLY.

  RESTORE FILELISTONLY FROM DISK = N'C:\Respaldos\AURA_FULL.bak';
  ALTER DATABASE AURA SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
  RESTORE DATABASE AURA FROM DISK = N'C:\Respaldos\AURA_FULL.bak'
    WITH REPLACE, RECOVERY, CHECKSUM, STATS = 10;
  ALTER DATABASE AURA SET MULTI_USER;
*/
