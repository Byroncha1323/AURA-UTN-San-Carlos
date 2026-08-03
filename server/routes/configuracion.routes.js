// Catálogos que solo puede modificar la administración institucional.
const express = require('express');
const router = express.Router();
const { crearPeriodo, actualizarPeriodo, crearEquipamiento } = require('../controllers/configuracion.controller');
const { verificarToken } = require('../middleware/auth.middleware');
const { verificarRol } = require('../middleware/roles.middleware');

// Se aplica el permiso una vez a todo el módulo para evitar omisiones futuras.
router.use(verificarToken, verificarRol('administrador'));
router.post('/periodos', crearPeriodo);
router.put('/periodos/:id', actualizarPeriodo);
router.post('/equipamiento', crearEquipamiento);

module.exports = router;
