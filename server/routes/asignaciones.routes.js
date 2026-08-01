// Asignaciones: lectura autenticada y cambios limitados a coordinación/administración.
const express = require('express');
const router = express.Router();
const {
  obtenerAsignaciones,
  obtenerAsignacionPorId,
  crearAsignacion,
  actualizarAsignacion,
  cancelarAsignacion,
  obtenerPeriodos
} = require('../controllers/asignaciones.controller');
const { verificarToken } = require('../middleware/auth.middleware');
const { verificarRol } = require('../middleware/roles.middleware');

router.get('/periodos',       verificarToken, obtenerPeriodos);
router.get('/',               verificarToken, obtenerAsignaciones);
router.get('/:id',            verificarToken, obtenerAsignacionPorId);
router.post('/',              verificarToken, verificarRol('administrador', 'coordinador'), crearAsignacion);
router.put('/:id',            verificarToken, verificarRol('administrador', 'coordinador'), actualizarAsignacion);
router.patch('/:id/cancelar', verificarToken, verificarRol('administrador', 'coordinador'), cancelarAsignacion);

module.exports = router;
