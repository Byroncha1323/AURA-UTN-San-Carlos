// Usuarios: separa consulta, administración y cambio personal de contraseña.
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

router.get('/',         verificarToken, verificarRol('administrador', 'coordinador'), obtenerUsuarios);
router.get('/:id',      verificarToken, obtenerUsuarioPorId);
router.post('/',        verificarToken, verificarRol('administrador'), crearUsuario);
router.put('/:id',      verificarToken, verificarRol('administrador'), actualizarUsuario);
router.patch('/:id/estado',     verificarToken, verificarRol('administrador'), cambiarEstadoUsuario);
router.patch('/:id/contrasena', verificarToken, cambiarContrasena);

module.exports = router;
