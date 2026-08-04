/**
 * @file aulas.controller.js
 * @description Controlador para el inventario físico de aulas y su equipamiento en AURA.
 * Administra el catálogo de espacios de la UTN San Carlos, estados de mantenimiento,
 * capacidad, asociación de activos (proyectores, AC) y verificación de disponibilidad.
 */
const sequelize = require('../database');
const { QueryTypes } = require('sequelize');
const { enteroPositivo, rangoInstitucionalValido, responderErrores, responderErrorInterno } = require('../utils/validation');


/**
 * GET /api/aulas
 * Lee filtros opcionales desde la URL, consulta las aulas con parámetros seguros
 * y agrega un resumen del equipamiento asociado a cada espacio.
 */
const obtenerAulas = async (req, res) => {
  const { tipo, estado, capacidad_min } = req.query;
  try {
    const aulas = await sequelize.query(
      `SELECT a.id_aula, a.nombre, a.edificio, a.piso, a.capacidad, a.tipo,
              a.descripcion, a.estado, a.fecha_creacion,
              (
                SELECT STRING_AGG(e.nombre + ' (x' + CAST(ae.cantidad AS NVARCHAR) + ')', ', ')
                FROM Aula_Equipamiento ae
                INNER JOIN Equipamiento e ON ae.id_equipamiento = e.id_equipamiento
                WHERE ae.id_aula = a.id_aula
              ) AS equipamiento
       FROM Aulas a
       WHERE (:tipo IS NULL OR a.tipo = :tipo)
         AND (:estado IS NULL OR a.estado = :estado)
         AND (:capacidad_min IS NULL OR a.capacidad >= :capacidad_min)
       ORDER BY a.nombre`,
      {
        replacements: {
          tipo:         tipo         || null,
          estado:       estado       || null,
          capacidad_min: capacidad_min ? parseInt(capacidad_min) : null
        },
        type: QueryTypes.SELECT
      }
    );
    res.json(aulas);
  } catch (error) {
    responderErrorInterno(res, 'Error al obtener aulas', error);
  }
};

/**
 * GET /api/aulas/:id
 * Busca un aula concreta y luego consulta su equipamiento. Devuelve 404 cuando
 * el identificador no existe, en lugar de responder con un objeto incompleto.
 */
const obtenerAulaPorId = async (req, res) => {
  const { id } = req.params;
  try {
    const aulas = await sequelize.query(
      `SELECT a.id_aula, a.nombre, a.edificio, a.piso, a.capacidad, a.tipo,
              a.descripcion, a.estado, a.fecha_creacion, a.fecha_actualizacion
       FROM Aulas a WHERE a.id_aula = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );

    if (aulas.length === 0) {
      return res.status(404).json({ mensaje: 'Aula no encontrada' });
    }

    const equipamiento = await sequelize.query(
      `SELECT e.id_equipamiento, e.nombre, e.descripcion, ae.cantidad
       FROM Aula_Equipamiento ae
       INNER JOIN Equipamiento e ON ae.id_equipamiento = e.id_equipamiento
       WHERE ae.id_aula = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );

    res.json({ ...aulas[0], equipamiento });
  } catch (error) {
    responderErrorInterno(res, 'Error al obtener aula', error);
  }
};

/**
 * GET /api/aulas/disponibilidad
 * Exige fecha y rango horario, ejecuta el procedimiento institucional de
 * disponibilidad y devuelve únicamente espacios compatibles con los filtros.
 */
const consultarDisponibilidad = async (req, res) => {
  const { fecha, hora_inicio, hora_fin, capacidad_min, tipo } = req.query;

  if (!fecha || !hora_inicio || !hora_fin) {
    return res.status(400).json({ mensaje: 'fecha, hora_inicio y hora_fin son requeridos' });
  }
  // La consulta de disponibilidad aplica la misma jornada que altas y reservas.
  if (!rangoInstitucionalValido(hora_inicio, hora_fin)) {
    return res.status(422).json({ mensaje: 'El horario debe quedar dentro de 08:00–11:30, 13:00–17:00 o 18:00–21:30.' });
  }

  try {
    const aulas = await sequelize.query(
      `EXEC sp_ConsultarDisponibilidadAulas
        @fecha        = :fecha,
        @hora_inicio  = :hora_inicio,
        @hora_fin     = :hora_fin,
        @capacidad_min = :capacidad_min,
        @tipo         = :tipo`,
      {
        replacements: {
          fecha,
          hora_inicio,
          hora_fin,
          capacidad_min: capacidad_min ? parseInt(capacidad_min) : null,
          tipo:          tipo || null
        },
        type: QueryTypes.SELECT
      }
    );
    res.json(aulas);
  } catch (error) {
    responderErrorInterno(res, 'Error al consultar disponibilidad', error);
  }
};

/**
 * POST /api/aulas
 * Valida nombre, sede, piso, capacidad, tipo y descripción; evita duplicados
 * por nombre/sede y crea el registro con estado inicial disponible.
 */
const crearAula = async (req, res) => {
  const { nombre, edificio, piso, capacidad, tipo, descripcion } = req.body;
  if (responderErrores(res, [
    nombre && !/^[\p{L}\d][\p{L}\d .#-]{1,99}$/u.test(nombre) && 'El nombre del aula no tiene un formato válido.',
    capacidad && (!enteroPositivo(capacidad) || Number(capacidad) > 500) && 'La capacidad debe ser un entero entre 1 y 500.',
    piso !== undefined && piso !== null && piso !== '' && (!Number.isInteger(Number(piso)) || Number(piso) < -5 || Number(piso) > 100) && 'El piso no es válido.',
    descripcion && descripcion.length > 500 && 'La descripción no puede superar 500 caracteres.'
  ])) return;

  if (!nombre || !edificio || !capacidad || !tipo) {
    return res.status(400).json({ mensaje: 'nombre, sede, capacidad y tipo son requeridos' });
  }

  const tiposValidos = ['aula', 'laboratorio', 'biblioteca', 'auditorio', 'comedor', 'sala_reunion'];
  if (!tiposValidos.includes(tipo)) {
    return res.status(400).json({ mensaje: 'Tipo inválido. Debe ser: aula, laboratorio o sala_reunion' });
  }

  try {
    const duplicadas = await sequelize.query(
      `SELECT id_aula FROM Aulas
       WHERE LOWER(nombre) = LOWER(:nombre) AND LOWER(edificio) = LOWER(:edificio)`,
      { replacements: { nombre, edificio }, type: QueryTypes.SELECT }
    );
    if (duplicadas.length) return res.status(409).json({ mensaje: 'Ya existe un aula con ese nombre.' });
    const result = await sequelize.query(
      `INSERT INTO Aulas (nombre, edificio, piso, capacidad, tipo, descripcion, estado)
       OUTPUT INSERTED.id_aula
       VALUES (:nombre, :edificio, :piso, :capacidad, :tipo, :descripcion, 'disponible')`,
      {
        replacements: {
          nombre, edificio: edificio || null,
          piso: piso || null, capacidad, tipo,
          descripcion: descripcion || null
        },
        type: QueryTypes.INSERT
      }
    );

    res.status(201).json({ mensaje: 'Aula creada correctamente', id_aula: result[0][0]?.id_aula });
  } catch (error) {
    responderErrorInterno(res, 'Error al crear aula', error);
  }
};

/**
 * PUT /api/aulas/:id
 * Comprueba cada campo enviado, confirma que el aula existe y actualiza solo
 * los valores proporcionados mediante COALESCE y parámetros de Sequelize.
 */
const actualizarAula = async (req, res) => {
  const { id } = req.params;
  const { nombre, edificio, piso, capacidad, tipo, descripcion, estado } = req.body;
  if (responderErrores(res, [
    nombre && !/^[\p{L}\d][\p{L}\d .#-]{1,99}$/u.test(nombre) && 'El nombre del aula no tiene un formato válido.',
    capacidad !== undefined && (!enteroPositivo(capacidad) || Number(capacidad) > 500) && 'La capacidad debe ser un entero entre 1 y 500.',
    tipo && !['aula', 'laboratorio', 'biblioteca', 'auditorio', 'comedor', 'sala_reunion'].includes(tipo) && 'El tipo de espacio no es válido.',
    estado && !['disponible', 'mantenimiento', 'inactiva'].includes(estado) && 'El estado no es válido.',
    descripcion && descripcion.length > 500 && 'La descripción no puede superar 500 caracteres.'
  ])) return;

  try {
    const aulas = await sequelize.query(
      `SELECT id_aula FROM Aulas WHERE id_aula = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );

    if (aulas.length === 0) {
      return res.status(404).json({ mensaje: 'Aula no encontrada' });
    }

    await sequelize.query(
      `UPDATE Aulas
       SET nombre      = COALESCE(:nombre, nombre),
           edificio    = COALESCE(:edificio, edificio),
           piso        = COALESCE(:piso, piso),
           capacidad   = COALESCE(:capacidad, capacidad),
           tipo        = COALESCE(:tipo, tipo),
           descripcion = COALESCE(:descripcion, descripcion),
           estado      = COALESCE(:estado, estado),
           fecha_actualizacion = GETDATE()
       WHERE id_aula = :id`,
      {
        replacements: { nombre, edificio, piso, capacidad, tipo, descripcion, estado, id },
        type: QueryTypes.UPDATE
      }
    );

    res.json({ mensaje: 'Aula actualizada correctamente' });
  } catch (error) {
    responderErrorInterno(res, 'Error al actualizar aula', error);
  }
};

/**
 * PATCH /api/aulas/:id/equipamiento
 * Sustituye la relación aula-equipamiento. Antes limita cantidad de elementos,
 * identificadores y unidades para evitar datos corruptos o cargas abusivas.
 */
const actualizarEquipamiento = async (req, res) => {
  const { id } = req.params;
  const { equipamiento } = req.body;
  if (Array.isArray(equipamiento) && (
    equipamiento.length > 100 ||
    equipamiento.some((item) => !enteroPositivo(item.id_equipamiento) || !enteroPositivo(item.cantidad) || Number(item.cantidad) > 1000)
  )) return res.status(422).json({ mensaje: 'La lista de equipamiento contiene valores inválidos.' });

  if (!Array.isArray(equipamiento)) {
    return res.status(400).json({ mensaje: 'equipamiento debe ser un arreglo' });
  }

  try {
    const aulas = await sequelize.query(
      `SELECT id_aula FROM Aulas WHERE id_aula = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );

    if (aulas.length === 0) {
      return res.status(404).json({ mensaje: 'Aula no encontrada' });
    }

    await sequelize.query(
      `DELETE FROM Aula_Equipamiento WHERE id_aula = :id`,
      { replacements: { id }, type: QueryTypes.DELETE }
    );

    for (const item of equipamiento) {
      await sequelize.query(
        `INSERT INTO Aula_Equipamiento (id_aula, id_equipamiento, cantidad)
         VALUES (:id_aula, :id_equipamiento, :cantidad)`,
        {
          replacements: {
            id_aula: id,
            id_equipamiento: item.id_equipamiento,
            cantidad: item.cantidad || 1
          },
          type: QueryTypes.INSERT
        }
      );
    }

    res.json({ mensaje: 'Equipamiento actualizado correctamente' });
  } catch (error) {
    responderErrorInterno(res, 'Error al actualizar equipamiento', error);
  }
};

/**
 * GET /api/aulas/equipamiento
 * Entrega el catálogo que alimenta los selectores del formulario administrativo.
 */
const obtenerEquipamiento = async (req, res) => {
  try {
    const equipamiento = await sequelize.query(
      `SELECT id_equipamiento, nombre, descripcion FROM Equipamiento ORDER BY nombre`,
      { type: QueryTypes.SELECT }
    );
    res.json(equipamiento);
  } catch (error) {
    responderErrorInterno(res, 'Error al obtener equipamiento', error);
  }
};

module.exports = {
  obtenerAulas,
  obtenerAulaPorId,
  consultarDisponibilidad,
  crearAula,
  actualizarAula,
  actualizarEquipamiento,
  obtenerEquipamiento
};
