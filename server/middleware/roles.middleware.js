/**
 * @file roles.middleware.js
 * @description Middleware para Control de Acceso Basado en Roles (RBAC).
 * Restringe la ejecución de endpoints específicos permitiendo el acceso únicamente
 * a usuarios cuyo rol coincida con una de las opciones autorizadas.
 */

/**
 * Fábrica de middleware que restringe el acceso según los roles permitidos.
 * @param {...string} rolesPermitidos - Nombres de roles autorizados (ej. 'administrador', 'coordinador').
 * @returns {Function} Middleware de Express para validación de rol.
 */
const verificarRol = (...rolesPermitidos) => {
  return (req, res, next) => {
    if (!req.usuario) {
      return res.status(401).json({ mensaje: 'No autenticado' });
    }

    if (!rolesPermitidos.includes(req.usuario.rol)) {
      return res.status(403).json({ mensaje: 'No tienes permisos para esta acción' });
    }

    next();
  };
};

module.exports = { verificarRol };
