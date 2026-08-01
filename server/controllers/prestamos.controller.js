// Flujo temporal de solicitud, revisión y cancelación de préstamos de espacios.
const sequelize = require('../database');
const { QueryTypes } = require('sequelize');
const { enteroPositivo, fechaNoPasada, rangoHorarioValido, responderErrores, responderErrorInterno } = require('../utils/validation');

// GET /api/prestamos
const obtenerPrestamos = async (req, res) => {
  const { estado, id_aula, id_solicitante, fecha_inicio, fecha_fin } = req.query;

  // Docente solo ve sus propios préstamos
  const esDocente = req.usuario.rol === 'docente';

  try {
    const prestamos = await sequelize.query(
      `SELECT p.id_prestamo, p.fecha_uso, p.hora_inicio, p.hora_fin, p.motivo,
              p.estado, p.justificacion_revision, p.fecha_solicitud, p.fecha_revision,
              au.nombre AS aula, au.tipo AS tipo_aula, au.edificio,
              u.nombre + ' ' + u.apellido AS solicitante, u.correo AS correo_solicitante,
              r.nombre + ' ' + r.apellido AS revisor
       FROM Prestamos p
       INNER JOIN Aulas au    ON p.id_aula       = au.id_aula
       INNER JOIN Usuarios u  ON p.id_solicitante = u.id_usuario
       LEFT  JOIN Usuarios r  ON p.id_revisor     = r.id_usuario
       WHERE (:estado         IS NULL OR p.estado         = :estado)
         AND (:id_aula        IS NULL OR p.id_aula        = :id_aula)
         AND (:fecha_inicio   IS NULL OR p.fecha_uso     >= :fecha_inicio)
         AND (:fecha_fin      IS NULL OR p.fecha_uso     <= :fecha_fin)
         AND (:id_solicitante IS NULL OR p.id_solicitante = :id_solicitante)
         AND (:esDocente = 0  OR p.id_solicitante = :id_usuario)
       ORDER BY p.fecha_solicitud DESC`,
      {
        replacements: {
          estado:         estado         || null,
          id_aula:        id_aula        || null,
          fecha_inicio:   fecha_inicio   || null,
          fecha_fin:      fecha_fin      || null,
          id_solicitante: id_solicitante || null,
          esDocente:      esDocente ? 1 : 0,
          id_usuario:     req.usuario.id
        },
        type: QueryTypes.SELECT
      }
    );
    res.json(prestamos);
  } catch (error) {
    responderErrorInterno(res, 'Error al obtener préstamos', error);
  }
};

// GET /api/prestamos/:id
const obtenerPrestamoPorId = async (req, res) => {
  const { id } = req.params;
  try {
    const prestamos = await sequelize.query(
      `SELECT p.id_prestamo, p.id_aula, p.id_solicitante, p.id_revisor,
              p.fecha_uso, p.hora_inicio, p.hora_fin, p.motivo,
              p.estado, p.justificacion_revision, p.fecha_solicitud, p.fecha_revision,
              au.nombre AS aula, au.tipo AS tipo_aula, au.edificio, au.capacidad,
              u.nombre + ' ' + u.apellido AS solicitante, u.correo AS correo_solicitante,
              r.nombre + ' ' + r.apellido AS revisor
       FROM Prestamos p
       INNER JOIN Aulas au   ON p.id_aula        = au.id_aula
       INNER JOIN Usuarios u ON p.id_solicitante  = u.id_usuario
       LEFT  JOIN Usuarios r ON p.id_revisor      = r.id_usuario
       WHERE p.id_prestamo = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );

    if (prestamos.length === 0) {
      return res.status(404).json({ mensaje: 'Préstamo no encontrado' });
    }

    // Docente solo puede ver sus propios préstamos
    const prestamo = prestamos[0];
    if (req.usuario.rol === 'docente' && prestamo.id_solicitante !== req.usuario.id) {
      return res.status(403).json({ mensaje: 'No tienes permiso para ver este préstamo' });
    }

    res.json(prestamo);
  } catch (error) {
    responderErrorInterno(res, 'Error al obtener préstamo', error);
  }
};

// POST /api/prestamos - Docente, coordinador, admin
const crearPrestamo = async (req, res) => {
  const { id_aula, fecha_uso, hora_inicio, hora_fin, motivo } = req.body;
  if (responderErrores(res, [
    id_aula && !enteroPositivo(id_aula) && 'Debe seleccionar un aula válida.',
    fecha_uso && !fechaNoPasada(fecha_uso) && 'La fecha debe ser válida y no puede estar en el pasado.',
    hora_inicio && hora_fin && !rangoHorarioValido(hora_inicio, hora_fin) && 'La hora final debe ser posterior a la hora inicial.',
    motivo && motivo.length < 10 && 'El motivo debe explicar la actividad con al menos 10 caracteres.',
    motivo && motivo.length > 500 && 'El motivo no puede superar 500 caracteres.'
  ])) return;

  if (!id_aula || !fecha_uso || !hora_inicio || !hora_fin || !motivo) {
    return res.status(400).json({ mensaje: 'id_aula, fecha_uso, hora_inicio, hora_fin y motivo son requeridos' });
  }

  try {
    // Verificar conflictos con el SP
    const conflictos = await sequelize.query(
      `EXEC sp_DetectarConflictoPrestamo
        @id_aula     = :id_aula,
        @fecha_uso   = :fecha_uso,
        @hora_inicio = :hora_inicio,
        @hora_fin    = :hora_fin,
        @id_prestamo = NULL`,
      {
        replacements: { id_aula, fecha_uso, hora_inicio, hora_fin },
        type: QueryTypes.SELECT
      }
    );

    if (conflictos.length > 0) {
      return res.status(409).json({
        mensaje: 'El aula no está disponible en ese horario',
        conflictos
      });
    }

    await sequelize.query(
      `INSERT INTO Prestamos (id_aula, id_solicitante, fecha_uso, hora_inicio, hora_fin, motivo, estado)
       VALUES (:id_aula, :id_solicitante, :fecha_uso, :hora_inicio, :hora_fin, :motivo, 'pendiente')`,
      {
        replacements: {
          id_aula, fecha_uso, hora_inicio, hora_fin, motivo,
          id_solicitante: req.usuario.id
        },
        type: QueryTypes.INSERT
      }
    );

    res.status(201).json({ mensaje: 'Solicitud de préstamo creada correctamente' });
  } catch (error) {
    responderErrorInterno(res, 'Error al crear préstamo', error);
  }
};

// PATCH /api/prestamos/:id/revisar - Solo admin y coordinador
const revisarPrestamo = async (req, res) => {
  const { id } = req.params;
  const { estado, justificacion_revision } = req.body;
  if (estado === 'rechazado' && (!justificacion_revision || justificacion_revision.length < 10)) {
    return res.status(422).json({ mensaje: 'Debe indicar una justificación de al menos 10 caracteres para rechazar.' });
  }

  const estadosValidos = ['aprobado', 'rechazado'];
  if (!estadosValidos.includes(estado)) {
    return res.status(400).json({ mensaje: 'Estado inválido. Debe ser: aprobado o rechazado' });
  }

  try {
    const prestamos = await sequelize.query(
      `SELECT id_prestamo, estado, id_aula, fecha_uso, hora_inicio, hora_fin
       FROM Prestamos WHERE id_prestamo = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );

    if (prestamos.length === 0) {
      return res.status(404).json({ mensaje: 'Préstamo no encontrado' });
    }

    if (prestamos[0].estado !== 'pendiente') {
      return res.status(400).json({ mensaje: 'Solo se pueden revisar préstamos en estado pendiente' });
    }

    // Si se va a aprobar, verificar conflictos nuevamente
    if (estado === 'aprobado') {
      const { id_aula, fecha_uso, hora_inicio, hora_fin } = prestamos[0];
      const conflictos = await sequelize.query(
        `EXEC sp_DetectarConflictoPrestamo
          @id_aula     = :id_aula,
          @fecha_uso   = :fecha_uso,
          @hora_inicio = :hora_inicio,
          @hora_fin    = :hora_fin,
          @id_prestamo = :id_prestamo`,
        {
          replacements: { id_aula, fecha_uso, hora_inicio, hora_fin, id_prestamo: id },
          type: QueryTypes.SELECT
        }
      );

      if (conflictos.length > 0) {
        return res.status(409).json({
          mensaje: 'No se puede aprobar, existe un conflicto de horario',
          conflictos
        });
      }
    }

    await sequelize.query(
      `UPDATE Prestamos
       SET estado                 = :estado,
           id_revisor             = :id_revisor,
           justificacion_revision = :justificacion,
           fecha_revision         = GETDATE()
       WHERE id_prestamo = :id`,
      {
        replacements: {
          estado,
          id_revisor:    req.usuario.id,
          justificacion: justificacion_revision || null,
          id
        },
        type: QueryTypes.UPDATE
      }
    );

    res.json({ mensaje: `Préstamo ${estado} correctamente` });
  } catch (error) {
    responderErrorInterno(res, 'Error al revisar préstamo', error);
  }
};

// PATCH /api/prestamos/:id/cancelar - El propio solicitante
const cancelarPrestamo = async (req, res) => {
  const { id } = req.params;

  try {
    const prestamos = await sequelize.query(
      `SELECT id_prestamo, estado, id_solicitante FROM Prestamos WHERE id_prestamo = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );

    if (prestamos.length === 0) {
      return res.status(404).json({ mensaje: 'Préstamo no encontrado' });
    }

    const prestamo = prestamos[0];

    // Solo el solicitante o admin/coordinador puede cancelar
    if (req.usuario.rol === 'docente' && prestamo.id_solicitante !== req.usuario.id) {
      return res.status(403).json({ mensaje: 'No tienes permiso para cancelar este préstamo' });
    }

    if (!['pendiente', 'aprobado'].includes(prestamo.estado)) {
      return res.status(400).json({ mensaje: 'Solo se pueden cancelar préstamos pendientes o aprobados' });
    }

    await sequelize.query(
      `UPDATE Prestamos SET estado = 'cancelado', fecha_revision = GETDATE()
       WHERE id_prestamo = :id`,
      { replacements: { id }, type: QueryTypes.UPDATE }
    );

    res.json({ mensaje: 'Préstamo cancelado correctamente' });
  } catch (error) {
    responderErrorInterno(res, 'Error al cancelar préstamo', error);
  }
};

module.exports = {
  obtenerPrestamos,
  obtenerPrestamoPorId,
  crearPrestamo,
  revisarPrestamo,
  cancelarPrestamo
};
