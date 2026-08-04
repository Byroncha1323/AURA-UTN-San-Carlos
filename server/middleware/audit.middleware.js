/**
 * @file audit.middleware.js
 * @description Middleware de auditoría defensiva para AURA.
 * Registra automáticamente las peticiones de modificación exitosas (POST, PUT, PATCH, DELETE)
 * en la tabla `Auditoria` de la base de datos, identificando al usuario autenticado, la acción
 * realizada, el recurso afectado y el detalle de la solicitud sin bloquear la respuesta.
 */
const sequelize = require('../database');
const { QueryTypes } = require('sequelize');

/**
 * Escucha el final de cada escritura HTTP y guarda la trazabilidad de la operación.
 * @param {Object} req - Objeto de solicitud Express.
 * @param {Object} res - Objeto de respuesta Express.
 * @param {Function} next - Siguiente función en la cadena de middleware.
 */
const auditarMutaciones = (req, res, next) => {
  // Las consultas GET no modifican datos y por eso no generan una entrada.
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  res.on('finish', async () => {
    // No se auditan peticiones anónimas ni operaciones que terminaron con error.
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
