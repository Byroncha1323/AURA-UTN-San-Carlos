/**
 * Rutas de consulta del calendario institucional.
 *
 * El frontend las usa para pintar fechas habilitadas y explicar por qu una
 * fecha est bloqueada. La misma regla se repite en los controladores.
 */
const express = require('express');
const { evaluarFecha, obtenerCalendario } = require('../domain/calendario-institucional');

const router = express.Router();

// Devuelve todos los periodos y cierres para pintar el mes completo.
router.get('/institucional', (_req, res) => res.json(obtenerCalendario()));
// Evalúa un día individual; resulta útil para otros clientes institucionales.
router.get('/fecha/:fecha', (req, res) => res.json(evaluarFecha(req.params.fecha)));

module.exports = router;
