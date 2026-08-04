/**
 * @file database.js
 * @description Módulo de conexión a la base de datos SQL Server mediante ORM Sequelize.
 * Configura la conexión a la base institucional `AURA_DB` soprtando instancias nombradas,
 * cifrado TLS de canal (DB_ENCRYPT) y consultas parametrizadas puras.
 */
const { Sequelize } = require('sequelize');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });


// SQL Server acepta "SERVIDOR\\INSTANCIA"; aquí se separan ambos valores.
const [dbHost, dbInstance] = (process.env.DB_SERVER || '').split('\\').filter(Boolean);
// Sequelize centraliza la conexión y obliga a usar parámetros en las consultas.
const sequelize = new Sequelize({
  dialect: 'mssql',
  host: dbHost,
  database: process.env.DB_NAME,
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  port: dbInstance ? undefined : Number(process.env.DB_PORT || 1433),
  dialectOptions: {
    options: {
      encrypt: process.env.DB_ENCRYPT === 'true' || process.env.NODE_ENV === 'production',
      trustServerCertificate: process.env.DB_TRUST_CERTIFICATE !== 'false' && process.env.NODE_ENV !== 'production',
      ...(dbInstance ? { instanceName: dbInstance } : {})
    }
  }
});

// Comprueba la conexión una vez durante el arranque y comunica el resultado.
const conectar = async () => {
  try {
    await sequelize.authenticate();
    console.log('Conectado a SQL Server correctamente');
  } catch (error) {
    console.error('Error de conexión:', error.message);
    throw error;
  }
};

sequelize.conectar = conectar;

module.exports = sequelize;
