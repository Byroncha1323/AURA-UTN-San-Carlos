/**
 * Rutas pblicas de acceso.
 *
 * Login y recuperacin no requieren JWT, pero s tienen lmite de intentos
 * para reducir ataques repetitivos contra las cuentas institucionales.
 */
const express = require('express');
const router = express.Router();
const { login, recuperarContrasena, restablecerContrasena } = require('../controllers/auth.controller');
const { limitarLogin } = require('../middleware/security.middleware');

// Inicia sesión y devuelve el JWT cuando correo y contraseña coinciden.
router.post('/login', limitarLogin, login);
// Solicita un enlace temporal sin revelar si el correo existe.
router.post('/recuperar-contrasena', limitarLogin, recuperarContrasena);
// Consume el token temporal y guarda el nuevo hash de contraseña.
router.post('/restablecer-contrasena', limitarLogin, restablecerContrasena);

module.exports = router;
