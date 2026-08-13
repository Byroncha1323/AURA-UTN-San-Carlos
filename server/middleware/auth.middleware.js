/**
 * Middleware de autenticacin.
 *
 * Lee el encabezado Bearer, verifica firma y vencimiento del JWT y deja el
 * usuario validado en `req.usuario` para que las rutas siguientes lo utilicen.
 */
const jwt = require('jsonwebtoken');

// Lee "Bearer TOKEN", verifica firma/vencimiento y coloca el usuario en req.usuario.
const verificarToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const match = typeof authHeader === 'string' && authHeader.match(/^Bearer\s+(\S+)$/);
  const token = match && match[1];

  if (!token) {
    return res.status(401).json({ mensaje: 'Token no proporcionado' });
  }

  try {
    const secret = process.env.JWT_SECRET || (process.env.DEMO_MODE === 'true' ? 'demo-only-secret-change-in-production' : '');
    if (!secret) return res.status(500).json({ mensaje: 'JWT_SECRET no está configurado' });
    const decoded = jwt.verify(token, secret, { algorithms: ['HS256'] });
    req.usuario = decoded;
    next();
  } catch {
    return res.status(401).json({ mensaje: 'Token inválido o expirado' });
  }
};

module.exports = { verificarToken };
