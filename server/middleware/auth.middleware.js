/**
 * @file auth.middleware.js
 * @description Middleware de autenticación mediante JWT (JSON Web Tokens).
 * Extrae la cabecera Authorization ('Bearer <token>'), verifica la firma criptográfica
 * mediante algoritmo HS256 y adjunta la identidad codificada del usuario a `req.usuario`.
 */
const jwt = require('jsonwebtoken');

/**
 * Verifica la validez y expiración del JWT en las rutas protegidas del sistema AURA.
 * @param {Object} req - Objeto de solicitud Express.
 * @param {Object} res - Objeto de respuesta Express.
 * @param {Function} next - Siguiente middleware en la cadena.
 */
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
