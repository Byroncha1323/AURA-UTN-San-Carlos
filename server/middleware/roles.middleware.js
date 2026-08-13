/**
 * Middleware de autorizacin por rol.
 *
 * Se ejecuta despus de `verificarToken`. No autentica de nuevo: comprueba que
 * el usuario ya identificado pertenezca a uno de los roles permitidos.
 */
// Ejemplo: verificarRol('administrador', 'coordinador') rechaza a un docente.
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
