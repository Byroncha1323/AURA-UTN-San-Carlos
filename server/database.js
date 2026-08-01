/**
 * Conexión única a SQL Server. Los controladores reutilizan esta instancia para
 * ejecutar consultas parametrizadas sin abrir una conexión por solicitud.
 */
const { Sequelize } = require('sequelize');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const [dbHost, dbInstance] = (process.env.DB_SERVER || '').split('\\').filter(Boolean);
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
