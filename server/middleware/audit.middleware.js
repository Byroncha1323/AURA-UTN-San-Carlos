/**
 * Registra en Auditoria únicamente mutaciones exitosas. La respuesta al usuario
 * no se bloquea si el registro de auditoría falla, pero el error queda en el log.
 */
const sequelize = require('../database');
const { QueryTypes } = require('sequelize');

const auditarMutaciones = (req, res, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  res.on('finish', async () => {
    if (!req.usuario || res.statusCode >= 400) return;
    try {
      await sequelize.query(
        `INSERT INTO Auditoria (id_usuario, accion, tabla, detalle)
         VALUES (:id_usuario, :accion, :tabla, :detalle)`,
        {
          replacements: {
            id_usuario: req.usuario.id,
            accion: req.method,
            tabla: req.baseUrl.split('/').filter(Boolean).pop() || 'desconocida',
            detalle: `${req.method} ${req.originalUrl}`.slice(0, 1000)
          },
          type: QueryTypes.INSERT
        }
      );
    } catch (error) {
      console.error('No se pudo registrar la auditoría:', error.message);
    }
  });
  next();
};

module.exports = { auditarMutaciones };
