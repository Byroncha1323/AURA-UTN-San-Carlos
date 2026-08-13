/*
  AURA - procedimiento operativo de respaldo y recuperación para SQL Server.

  Este archivo no forma parte de las peticiones normales de la aplicacin: lo
  ejecuta una persona administradora de la base de datos. Primero se crea una
  copia completa, luego se verifica que pueda leerse y solo se restaura durante
  una contingencia aprobada. Cambie C:\Respaldos por una carpeta protegida.
*/
USE master;
GO

-- 1. Respaldo completo: crea una copia diaria sin interrumpir la aplicacin.
-- COMPRESSION reduce espacio; CHECKSUM ayuda a detectar daos durante la copia.
BACKUP DATABASE AURA
TO DISK = N'C:\Respaldos\AURA_FULL.bak'
WITH INIT, COMPRESSION, CHECKSUM, STATS = 10;
GO

-- 2. Verificacin no destructiva: comprueba el respaldo sin modificar AURA.
RESTORE VERIFYONLY
FROM DISK = N'C:\Respaldos\AURA_FULL.bak'
WITH CHECKSUM;
GO

/*
  3. Recuperación (SOLO DURANTE UNA CONTINGENCIA APROBADA).

  Se detiene la API para que nadie escriba mientras se reemplaza la base. La
  opcin SINGLE_USER deja una sola conexin administrativa; al finalizar se
  devuelve la base a MULTI_USER para que la aplicacin vuelva a trabajar.
  Detenga la API y confirme las rutas lógicas con RESTORE FILELISTONLY.

  RESTORE FILELISTONLY FROM DISK = N'C:\Respaldos\AURA_FULL.bak';
  ALTER DATABASE AURA SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
  RESTORE DATABASE AURA FROM DISK = N'C:\Respaldos\AURA_FULL.bak'
    WITH REPLACE, RECOVERY, CHECKSUM, STATS = 10;
  ALTER DATABASE AURA SET MULTI_USER;
*/
