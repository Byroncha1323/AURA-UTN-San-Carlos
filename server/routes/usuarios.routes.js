/**
 * Rutas de usuarios.
 *
 * Separan la administracin de cuentas del cambio de contrasea personal para
 * que cada operacin tenga el permiso mnimo necesario.
 */
const express = require('express');
const router = express.Router();
const {
  obtenerUsuarios,
  obtenerUsuarioPorId,
  crearUsuario,
  actualizarUsuario,
  cambiarEstadoUsuario,
  cambiarContrasena
} = require('../controllers/usuarios.controller');
const { verificarToken } = require('../middleware/auth.middleware');
const { verificarRol } = require('../middleware/roles.middleware');

// Coordinación puede consultar; los cambios administrativos exigen administrador.
router.get('/',         verificarToken, verificarRol('administrador', 'coordinador'), obtenerUsuarios);
router.get('/:id',      verificarToken, obtenerUsuarioPorId);
router.post('/',        verificarToken, verificarRol('administrador'), crearUsuario);
router.put('/:id',      verificarToken, verificarRol('administrador'), actualizarUsuario);
router.patch('/:id/estado',     verificarToken, verificarRol('administrador'), cambiarEstadoUsuario);
// El controlador verifica que una persona cambie únicamente su propia contraseña.
router.patch('/:id/contrasena', verificarToken, cambiarContrasena);

module.exports = router;
