/**
 * Rutas REST del inventario de aulas.
 *
 * Las lecturas requieren una sesin vlida; las escrituras adems exigen el
 * rol administrador porque modifican el inventario institucional.
 */
const express = require('express');
const router = express.Router();
const {
  obtenerAulas,
  obtenerAulaPorId,
  consultarDisponibilidad,
  crearAula,
  actualizarAula,
  actualizarEquipamiento,
  obtenerEquipamiento
} = require('../controllers/aulas.controller');
const { verificarToken } = require('../middleware/auth.middleware');
const { verificarRol } = require('../middleware/roles.middleware');

// Las consultas requieren sesión, pero están disponibles para cualquier rol.
router.get('/disponibilidad',       verificarToken, consultarDisponibilidad);
router.get('/equipamiento',         verificarToken, obtenerEquipamiento);
router.get('/',                     verificarToken, obtenerAulas);
router.get('/:id',                  verificarToken, obtenerAulaPorId);
// Solo administración puede crear o modificar el inventario físico.
router.post('/',                    verificarToken, verificarRol('administrador'), crearAula);
router.put('/:id',                  verificarToken, verificarRol('administrador'), actualizarAula);
router.patch('/:id/equipamiento',   verificarToken, verificarRol('administrador'), actualizarEquipamiento);

module.exports = router;
