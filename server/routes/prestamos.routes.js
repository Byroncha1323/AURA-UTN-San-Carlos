// Préstamos: cualquier usuario solicita; solo coordinación o administración revisa.
const express = require('express');
const router = express.Router();
const {
  obtenerPrestamos,
  obtenerPrestamoPorId,
  crearPrestamo,
  revisarPrestamo,
  cancelarPrestamo
} = require('../controllers/prestamos.controller');
const { verificarToken } = require('../middleware/auth.middleware');
const { verificarRol } = require('../middleware/roles.middleware');

// Consulta general y detalle; el controlador limita los datos de un docente.
router.get('/',                 verificarToken, obtenerPrestamos);
router.get('/:id',              verificarToken, obtenerPrestamoPorId);
// Cualquier cuenta válida puede solicitar un espacio.
router.post('/',                verificarToken, crearPrestamo);
// Revisar corresponde a coordinación; cancelar también puede hacerlo el solicitante.
router.patch('/:id/revisar',    verificarToken, verificarRol('administrador', 'coordinador'), revisarPrestamo);
router.patch('/:id/cancelar',   verificarToken, cancelarPrestamo);

module.exports = router;
