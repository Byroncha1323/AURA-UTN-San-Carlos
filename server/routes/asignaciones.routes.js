/**
 * @file asignaciones.routes.js
 * @description Rutas REST para la gestión de asignaciones académicas permanentes.
 * Requiere autenticación JWT para consultas y limita las modificaciones a roles de
 * Coordinación y Administración mediante middleware RBAC.
 */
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

// Los periodos alimentan el selector del formulario de asignación.
router.get('/periodos',       verificarToken, obtenerPeriodos);
// Todo usuario autenticado puede consultar horarios activos.
router.get('/',               verificarToken, obtenerAsignaciones);
router.get('/:id',            verificarToken, obtenerAsignacionPorId);
// Coordinación y administración son responsables de cambiar horarios académicos.
router.post('/',              verificarToken, verificarRol('administrador', 'coordinador'), crearAsignacion);
router.put('/:id',            verificarToken, verificarRol('administrador', 'coordinador'), actualizarAsignacion);
router.patch('/:id/cancelar', verificarToken, verificarRol('administrador', 'coordinador'), cancelarAsignacion);

module.exports = router;
