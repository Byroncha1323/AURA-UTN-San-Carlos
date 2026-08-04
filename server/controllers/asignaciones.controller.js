/**
 * @file asignaciones.controller.js
 * @description Controlador para la gestión de asignaciones académicas permanentes.
 * Maneja la consulta, creación, actualización y cancelación de horarias semanales
 * para cursos y grupos de la UTN San Carlos, validando traslapes y cupo de aulas.
 */
const sequelize = require('../database');
const { QueryTypes } = require('sequelize');
const { enteroPositivo, rangoInstitucionalValido, responderErrores, responderErrorInterno } = require('../utils/validation');


/**
 * GET /api/asignaciones
 * Aplica filtros opcionales de periodo, aula, docente y día. Los JOIN convierten
 * identificadores técnicos en nombres comprensibles para la interfaz.
 */
const obtenerAsignaciones = async (req, res) => {
  const { id_periodo, id_aula, id_docente, dia_semana } = req.query;
  try {
    const asignaciones = await sequelize.query(
      `SELECT a.id_asignacion, a.nombre_grupo, a.dia_semana, a.hora_inicio, a.hora_fin,
              a.estado, a.observaciones, a.fecha_creacion,
              au.nombre AS aula, au.tipo AS tipo_aula, au.edificio,
              p.nombre AS periodo,
              d.nombre + ' ' + d.apellido AS docente, d.correo AS correo_docente,
              c.nombre + ' ' + c.apellido AS coordinador
       FROM Asignaciones a
       INNER JOIN Aulas au              ON a.id_aula        = au.id_aula
       INNER JOIN Periodos_Academicos p ON a.id_periodo     = p.id_periodo
       INNER JOIN Usuarios d            ON a.id_docente     = d.id_usuario
       INNER JOIN Usuarios c            ON a.id_coordinador = c.id_usuario
       WHERE (:id_periodo IS NULL OR a.id_periodo = :id_periodo)
         AND (:id_aula    IS NULL OR a.id_aula    = :id_aula)
         AND (:id_docente IS NULL OR a.id_docente = :id_docente)
         AND (:dia_semana IS NULL OR a.dia_semana = :dia_semana)
       ORDER BY a.dia_semana, a.hora_inicio`,
      {
        replacements: {
          id_periodo: id_periodo || null,
          id_aula:    id_aula    || null,
          id_docente: id_docente || null,
          dia_semana: dia_semana || null
        },
        type: QueryTypes.SELECT
      }
    );
    res.json(asignaciones);
  } catch (error) {
    responderErrorInterno(res, 'Error al obtener asignaciones', error);
  }
};

/**
 * GET /api/asignaciones/:id
 * Recupera el detalle completo de una asignación o informa 404 si no existe.
 */
const obtenerAsignacionPorId = async (req, res) => {
  const { id } = req.params;
  try {
    const asignaciones = await sequelize.query(
      `SELECT a.id_asignacion, a.nombre_grupo, a.dia_semana, a.hora_inicio, a.hora_fin,
              a.estado, a.observaciones, a.fecha_creacion, a.fecha_actualizacion,
              a.id_aula, au.nombre AS aula, au.tipo AS tipo_aula, au.edificio,
              a.id_periodo, p.nombre AS periodo, p.fecha_inicio, p.fecha_fin,
              a.id_docente, d.nombre + ' ' + d.apellido AS docente, d.correo AS correo_docente,
              a.id_coordinador, c.nombre + ' ' + c.apellido AS coordinador
       FROM Asignaciones a
       INNER JOIN Aulas au              ON a.id_aula        = au.id_aula
       INNER JOIN Periodos_Academicos p ON a.id_periodo     = p.id_periodo
       INNER JOIN Usuarios d            ON a.id_docente     = d.id_usuario
       INNER JOIN Usuarios c            ON a.id_coordinador = c.id_usuario
       WHERE a.id_asignacion = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );

    if (asignaciones.length === 0) {
      return res.status(404).json({ mensaje: 'Asignación no encontrada' });
    }

    res.json(asignaciones[0]);
  } catch (error) {
    responderErrorInterno(res, 'Error al obtener asignación', error);
  }
};

/**
 * POST /api/asignaciones
 * Valida referencias, día y horario; consulta conflictos antes de insertar y
 * registra como coordinador a la persona autenticada en el JWT.
 */
const crearAsignacion = async (req, res) => {
  const { id_aula, id_periodo, id_docente, nombre_grupo, dia_semana, hora_inicio, hora_fin, observaciones } = req.body;
  if (responderErrores(res, [
    id_aula && !enteroPositivo(id_aula) && 'Debe seleccionar un aula válida.',
    id_periodo && !enteroPositivo(id_periodo) && 'Debe seleccionar un periodo válido.',
    id_docente && !enteroPositivo(id_docente) && 'Debe seleccionar un docente válido.',
    nombre_grupo && (nombre_grupo.length < 2 || nombre_grupo.length > 100) && 'El grupo debe tener entre 2 y 100 caracteres.',
    hora_inicio && hora_fin && !rangoInstitucionalValido(hora_inicio, hora_fin) && 'El horario debe quedar dentro de 08:00–11:30, 13:00–17:00 o 18:00–21:30.',
    observaciones && observaciones.length > 500 && 'Las observaciones no pueden superar 500 caracteres.'
  ])) return;

  if (!id_aula || !id_periodo || !id_docente || !nombre_grupo || !dia_semana || !hora_inicio || !hora_fin) {
    return res.status(400).json({ mensaje: 'Todos los campos obligatorios deben completarse' });
  }

  const diasValidos = ['Lunes', 'Martes', 'Miercoles', 'Jueves', 'Viernes', 'Sabado'];
  if (!diasValidos.includes(dia_semana)) {
    return res.status(400).json({ mensaje: 'Día inválido' });
  }

  try {
    const conflictos = await sequelize.query(
      `EXEC sp_DetectarConflictoAsignacion
        @id_aula       = :id_aula,
        @dia_semana    = :dia_semana,
        @hora_inicio   = :hora_inicio,
        @hora_fin      = :hora_fin,
        @id_periodo    = :id_periodo,
        @id_asignacion = NULL`,
      {
        replacements: { id_aula, dia_semana, hora_inicio, hora_fin, id_periodo },
        type: QueryTypes.SELECT
      }
    );

    if (conflictos.length > 0) {
      return res.status(409).json({ mensaje: 'Conflicto de horario detectado', conflictos });
    }

    await sequelize.query(
      `INSERT INTO Asignaciones
        (id_aula, id_periodo, id_docente, id_coordinador, nombre_grupo, dia_semana, hora_inicio, hora_fin, observaciones, estado)
       VALUES
        (:id_aula, :id_periodo, :id_docente, :id_coordinador, :nombre_grupo, :dia_semana, :hora_inicio, :hora_fin, :observaciones, 'activa')`,
      {
        replacements: {
          id_aula, id_periodo, id_docente,
          id_coordinador: req.usuario.id,
          nombre_grupo, dia_semana, hora_inicio, hora_fin,
          observaciones: observaciones || null
        },
        type: QueryTypes.INSERT
      }
    );

    res.status(201).json({ mensaje: 'Asignación creada correctamente' });
  } catch (error) {
    responderErrorInterno(res, 'Error al crear asignación', error);
  }
};

/**
 * PUT /api/asignaciones/:id
 * Permite una edición parcial. Si llegan los datos de horario suficientes,
 * vuelve a detectar conflictos ignorando la propia asignación editada.
 */
const actualizarAsignacion = async (req, res) => {
  const { id } = req.params;
  const { id_aula, id_periodo, id_docente, nombre_grupo, dia_semana, hora_inicio, hora_fin, observaciones } = req.body;
  if (responderErrores(res, [
    id_aula && !enteroPositivo(id_aula) && 'El aula no es válida.',
    id_periodo && !enteroPositivo(id_periodo) && 'El periodo no es válido.',
    id_docente && !enteroPositivo(id_docente) && 'El docente no es válido.',
    dia_semana && !['Lunes', 'Martes', 'Miercoles', 'Jueves', 'Viernes', 'Sabado'].includes(dia_semana) && 'El día no es válido.',
    hora_inicio && hora_fin && !rangoInstitucionalValido(hora_inicio, hora_fin) && 'El horario debe quedar dentro de 08:00–11:30, 13:00–17:00 o 18:00–21:30.',
    observaciones && observaciones.length > 500 && 'Las observaciones no pueden superar 500 caracteres.'
  ])) return;

  try {
    const asignaciones = await sequelize.query(
      `SELECT id_asignacion FROM Asignaciones WHERE id_asignacion = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );

    if (asignaciones.length === 0) {
      return res.status(404).json({ mensaje: 'Asignación no encontrada' });
    }

    if (id_aula && dia_semana && hora_inicio && hora_fin && id_periodo) {
      const conflictos = await sequelize.query(
        `EXEC sp_DetectarConflictoAsignacion
          @id_aula       = :id_aula,
          @dia_semana    = :dia_semana,
          @hora_inicio   = :hora_inicio,
          @hora_fin      = :hora_fin,
          @id_periodo    = :id_periodo,
          @id_asignacion = :id_asignacion`,
        {
          replacements: { id_aula, dia_semana, hora_inicio, hora_fin, id_periodo, id_asignacion: id },
          type: QueryTypes.SELECT
        }
      );

      if (conflictos.length > 0) {
        return res.status(409).json({ mensaje: 'Conflicto de horario detectado', conflictos });
      }
    }

    await sequelize.query(
      `UPDATE Asignaciones
       SET id_aula       = COALESCE(:id_aula, id_aula),
           id_periodo    = COALESCE(:id_periodo, id_periodo),
           id_docente    = COALESCE(:id_docente, id_docente),
           nombre_grupo  = COALESCE(:nombre_grupo, nombre_grupo),
           dia_semana    = COALESCE(:dia_semana, dia_semana),
           hora_inicio   = COALESCE(:hora_inicio, hora_inicio),
           hora_fin      = COALESCE(:hora_fin, hora_fin),
           observaciones = COALESCE(:observaciones, observaciones),
           fecha_actualizacion = GETDATE()
       WHERE id_asignacion = :id`,
      {
        replacements: { id_aula, id_periodo, id_docente, nombre_grupo, dia_semana, hora_inicio, hora_fin, observaciones, id },
        type: QueryTypes.UPDATE
      }
    );

    res.json({ mensaje: 'Asignación actualizada correctamente' });
  } catch (error) {
    responderErrorInterno(res, 'Error al actualizar asignación', error);
  }
};

/**
 * PATCH /api/asignaciones/:id/cancelar
 * Conserva el historial cambiando el estado a cancelada; no elimina el registro.
 */
const cancelarAsignacion = async (req, res) => {
  const { id } = req.params;
  const { observaciones } = req.body;

  try {
    const asignaciones = await sequelize.query(
      `SELECT id_asignacion, estado FROM Asignaciones WHERE id_asignacion = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );

    if (asignaciones.length === 0) {
      return res.status(404).json({ mensaje: 'Asignación no encontrada' });
    }

    if (asignaciones[0].estado === 'cancelada') {
      return res.status(400).json({ mensaje: 'La asignación ya está cancelada' });
    }

    await sequelize.query(
      `UPDATE Asignaciones
       SET estado = 'cancelada',
           observaciones = COALESCE(:observaciones, observaciones),
           fecha_actualizacion = GETDATE()
       WHERE id_asignacion = :id`,
      { replacements: { observaciones: observaciones || null, id }, type: QueryTypes.UPDATE }
    );

    res.json({ mensaje: 'Asignación cancelada correctamente' });
  } catch (error) {
    responderErrorInterno(res, 'Error al cancelar asignación', error);
  }
};

/**
 * GET /api/asignaciones/periodos
 * Devuelve periodos académicos ordenados para completar el selector del formulario.
 */
const obtenerPeriodos = async (req, res) => {
  try {
    const periodos = await sequelize.query(
      `SELECT id_periodo, nombre, fecha_inicio, fecha_fin, estado
       FROM Periodos_Academicos ORDER BY fecha_inicio DESC`,
      { type: QueryTypes.SELECT }
    );
    res.json(periodos);
  } catch (error) {
    responderErrorInterno(res, 'Error al obtener periodos', error);
  }
};

module.exports = {
  obtenerAsignaciones,
  obtenerAsignacionPorId,
  crearAsignacion,
  actualizarAsignacion,
  cancelarAsignacion,
  obtenerPeriodos
};
