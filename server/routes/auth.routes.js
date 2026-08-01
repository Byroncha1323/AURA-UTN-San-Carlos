// Endpoints públicos de autenticación; todos llevan límite de intentos.
const express = require('express');
const router = express.Router();
const { login, recuperarContrasena, restablecerContrasena } = require('../controllers/auth.controller');
const { limitarLogin } = require('../middleware/security.middleware');

router.post('/login', limitarLogin, login);
router.post('/recuperar-contrasena', limitarLogin, recuperarContrasena);
router.post('/restablecer-contrasena', limitarLogin, restablecerContrasena);

module.exports = router;
