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

router.get('/',                 verificarToken, obtenerPrestamos);
router.get('/:id',              verificarToken, obtenerPrestamoPorId);
router.post('/',                verificarToken, crearPrestamo);
router.patch('/:id/revisar',    verificarToken, verificarRol('administrador', 'coordinador'), revisarPrestamo);
router.patch('/:id/cancelar',   verificarToken, cancelarPrestamo);

module.exports = router;
