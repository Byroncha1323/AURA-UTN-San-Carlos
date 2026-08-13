/**
 * Rutas de reportes y notificaciones.
 *
 * Las consultas se protegen segn la sensibilidad de la informacin: no todos
 * los indicadores deben estar disponibles para todos los roles.
 */
const express = require('express');
const router = express.Router();
const {
  reporteUsoAulas,
  reporteHistorialPrestamos,
  reporteAsignacionesPorDocente,
  reportePrestamosPorEstado,
  reporteDisponibilidadSemanal,
  obtenerNotificaciones,
  marcarNotificacionLeida,
  marcarTodasLeidas
} = require('../controllers/reportes.controller');
const { verificarToken } = require('../middleware/auth.middleware');
const { verificarRol } = require('../middleware/roles.middleware');

// Indicadores globales reservados a quienes administran la operación.
router.get('/uso-aulas',                verificarToken, verificarRol('administrador', 'coordinador'), reporteUsoAulas);
router.get('/historial-prestamos',      verificarToken, reporteHistorialPrestamos);
router.get('/asignaciones-por-docente', verificarToken, verificarRol('administrador', 'coordinador'), reporteAsignacionesPorDocente);
router.get('/prestamos-por-estado',     verificarToken, verificarRol('administrador', 'coordinador'), reportePrestamosPorEstado);
// Disponibilidad y notificaciones personales están abiertas a toda sesión válida.
router.get('/disponibilidad-semanal',   verificarToken, reporteDisponibilidadSemanal);
router.get('/notificaciones',                   verificarToken, obtenerNotificaciones);
router.patch('/notificaciones/:id/leer',        verificarToken, marcarNotificacionLeida);
router.patch('/notificaciones/leer-todas',      verificarToken, marcarTodasLeidas);

module.exports = router;
