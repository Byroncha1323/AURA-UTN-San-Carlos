/**
 * @file configuracion.controller.js
 * @description Controlador para la administración de parámetros y catálogos institucionales.
 * Permite gestionar períodos académicos (cuatrimestres) impidiendo traslapes de fechas,
 * así como crear y listar catálogo de equipamiento tecnológico para las aulas.
 */
const sequelize = require('../database');
const { QueryTypes } = require('sequelize');
const { responderErrorInterno } = require('../utils/validation');


// Expresión conservadora para nombres visibles; impide etiquetas vacías o abusivas.
const nombreValido = (valor) => typeof valor === 'string' && /^[\p{L}\d][\p{L}\d .()#/_-]{1,99}$/u.test(valor.trim());
// Convierte una fecha ISO en milisegundos para poder comparar inicio y final.
const fechaValida = (valor) => /^\d{4}-\d{2}-\d{2}$/.test(valor || '') && !Number.isNaN(Date.parse(`${valor}T12:00:00`));

/** POST /api/configuracion/periodos: crea un período académico no traslapado. */
const crearPeriodo = async (req, res) => {
  const { nombre, fecha_inicio, fecha_fin, estado = 'planificado' } = req.body;
  if (!nombreValido(nombre) || !fechaValida(fecha_inicio) || !fechaValida(fecha_fin)) {
    return res.status(422).json({ mensaje: 'Complete nombre y fechas válidas del período.' });
  }
  if (fecha_inicio > fecha_fin || !['planificado', 'activo', 'cerrado'].includes(estado)) {
    return res.status(422).json({ mensaje: 'El rango de fechas o el estado del período no es válido.' });
  }
  try {
    const conflicto = await sequelize.query(
      `SELECT id_periodo FROM Periodos_Academicos
       WHERE fecha_inicio <= :fecha_fin AND fecha_fin >= :fecha_inicio`,
      { replacements: { fecha_inicio, fecha_fin }, type: QueryTypes.SELECT }
    );
    if (conflicto.length) return res.status(409).json({ mensaje: 'El período se traslapa con otro existente.' });
    await sequelize.query(
      `INSERT INTO Periodos_Academicos (nombre, fecha_inicio, fecha_fin, estado)
       VALUES (:nombre, :fecha_inicio, :fecha_fin, :estado)`,
      { replacements: { nombre: nombre.trim(), fecha_inicio, fecha_fin, estado }, type: QueryTypes.INSERT }
    );
    res.status(201).json({ mensaje: 'Período académico creado.' });
  } catch (error) {
    responderErrorInterno(res, 'Error al crear el período', error);
  }
};

/** PUT /api/configuracion/periodos/:id: actualiza fechas, nombre y estado. */
const actualizarPeriodo = async (req, res) => {
  const { nombre, fecha_inicio, fecha_fin, estado } = req.body;
  if (!nombreValido(nombre) || !fechaValida(fecha_inicio) || !fechaValida(fecha_fin) || fecha_inicio > fecha_fin || !['planificado', 'activo', 'cerrado'].includes(estado)) {
    return res.status(422).json({ mensaje: 'Los datos del período no son válidos.' });
  }
  try {
    const conflicto = await sequelize.query(
      `SELECT id_periodo FROM Periodos_Academicos
       WHERE id_periodo <> :id AND fecha_inicio <= :fecha_fin AND fecha_fin >= :fecha_inicio`,
      { replacements: { id: req.params.id, fecha_inicio, fecha_fin }, type: QueryTypes.SELECT }
    );
    if (conflicto.length) return res.status(409).json({ mensaje: 'El período se traslapa con otro existente.' });
    const [, afectados] = await sequelize.query(
      `UPDATE Periodos_Academicos SET nombre=:nombre, fecha_inicio=:fecha_inicio,
       fecha_fin=:fecha_fin, estado=:estado WHERE id_periodo=:id`,
      { replacements: { id: req.params.id, nombre: nombre.trim(), fecha_inicio, fecha_fin, estado }, type: QueryTypes.UPDATE }
    );
    if (!afectados) return res.status(404).json({ mensaje: 'Período no encontrado.' });
    res.json({ mensaje: 'Período académico actualizado.' });
  } catch (error) {
    responderErrorInterno(res, 'Error al actualizar el período', error);
  }
};

/** POST /api/configuracion/equipamiento: agrega un tipo de recurso al catálogo. */
const crearEquipamiento = async (req, res) => {
  const { nombre, descripcion = '' } = req.body;
  if (!nombreValido(nombre) || String(descripcion).length > 300) {
    return res.status(422).json({ mensaje: 'Nombre o descripción de equipamiento no válidos.' });
  }
  try {
    const duplicado = await sequelize.query(
      'SELECT id_equipamiento FROM Equipamiento WHERE LOWER(nombre)=LOWER(:nombre)',
      { replacements: { nombre: nombre.trim() }, type: QueryTypes.SELECT }
    );
    if (duplicado.length) return res.status(409).json({ mensaje: 'Ese equipamiento ya existe.' });
    await sequelize.query(
      `INSERT INTO Equipamiento (nombre, descripcion) VALUES (:nombre, :descripcion)`,
      { replacements: { nombre: nombre.trim(), descripcion: String(descripcion).trim() || null }, type: QueryTypes.INSERT }
    );
    res.status(201).json({ mensaje: 'Equipamiento creado.' });
  } catch (error) {
    responderErrorInterno(res, 'Error al crear equipamiento', error);
  }
};

module.exports = { crearPeriodo, actualizarPeriodo, crearEquipamiento };
