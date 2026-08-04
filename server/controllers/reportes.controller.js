/**
 * @file reportes.controller.js
 * @description Controlador de reportes institucionales, auditoría y centro de notificaciones.
 * Ejecuta procedimientos almacenados y consultas agregadas para análisis de ocupación de aulas,
 * historial de auditoría de operaciones y notificaciones del sistema AURA.
 */
const sequelize = require('../database');
const { QueryTypes } = require('sequelize');
const { responderErrorInterno } = require('../utils/validation');


/** GET /api/reportes/uso-aulas: resume frecuencia de uso y capacidad por espacio. */
const reporteUsoAulas = async (req, res) => {
  const { id_periodo, id_aula, fecha_inicio, fecha_fin } = req.query;

  try {
    const reporte = await sequelize.query(
      `EXEC sp_ReporteUsoAulas
        @id_periodo   = :id_periodo,
        @id_aula      = :id_aula,
        @fecha_inicio = :fecha_inicio,
        @fecha_fin    = :fecha_fin`,
      {
        replacements: {
          id_periodo:   id_periodo   || null,
          id_aula:      id_aula      || null,
          fecha_inicio: fecha_inicio || null,
          fecha_fin:    fecha_fin    || null
        },
        type: QueryTypes.SELECT
      }
    );
    res.json(reporte);
  } catch (error) {
    responderErrorInterno(res, 'Error al generar reporte de uso', error);
  }
};

/** GET /api/reportes/historial-prestamos: entrega trazabilidad filtrable de solicitudes. */
const reporteHistorialPrestamos = async (req, res) => {
  const { id_aula, id_usuario, fecha_inicio, fecha_fin, estado } = req.query;

  // Docente solo puede ver su propio historial
  const esDocente = req.usuario.rol === 'docente';

  try {
    const historial = await sequelize.query(
      `EXEC sp_HistorialPrestamos
        @id_aula      = :id_aula,
        @id_usuario   = :id_usuario,
        @fecha_inicio = :fecha_inicio,
        @fecha_fin    = :fecha_fin,
        @estado       = :estado`,
      {
        replacements: {
          id_aula:      id_aula      || null,
          id_usuario:   esDocente ? req.usuario.id : (id_usuario || null),
          fecha_inicio: fecha_inicio || null,
          fecha_fin:    fecha_fin    || null,
          estado:       estado       || null
        },
        type: QueryTypes.SELECT
      }
    );
    res.json(historial);
  } catch (error) {
    responderErrorInterno(res, 'Error al obtener historial de préstamos', error);
  }
};

/** GET /api/reportes/asignaciones-por-docente: agrupa carga académica por docente. */
const reporteAsignacionesPorDocente = async (req, res) => {
  const { id_periodo } = req.query;

  try {
    const reporte = await sequelize.query(
      `SELECT u.id_usuario,
              u.nombre + ' ' + u.apellido AS docente,
              u.correo,
              COUNT(a.id_asignacion)      AS total_asignaciones,
              COUNT(DISTINCT a.id_aula)   AS aulas_distintas,
              (
                SELECT STRING_AGG(aulas_docente.nombre, ', ')
                FROM (
                  SELECT DISTINCT au2.nombre
                  FROM Asignaciones a2
                  INNER JOIN Aulas au2 ON a2.id_aula = au2.id_aula
                  WHERE a2.id_docente = u.id_usuario
                    AND a2.estado = 'activa'
                    AND (:id_periodo IS NULL OR a2.id_periodo = :id_periodo)
                ) AS aulas_docente
              ) AS aulas
       FROM Usuarios u
       LEFT JOIN Asignaciones a  ON u.id_usuario = a.id_docente
         AND a.estado = 'activa'
         AND (:id_periodo IS NULL OR a.id_periodo = :id_periodo)
       WHERE u.rol = 'docente' AND u.estado = 'activo'
       GROUP BY u.id_usuario, u.nombre, u.apellido, u.correo
       ORDER BY total_asignaciones DESC`,
      {
        replacements: { id_periodo: id_periodo || null },
        type: QueryTypes.SELECT
      }
    );
    res.json(reporte);
  } catch (error) {
    responderErrorInterno(res, 'Error al generar reporte por docente', error);
  }
};

/** GET /api/reportes/prestamos-por-estado: cuenta solicitudes por estado operativo. */
const reportePrestamosPorEstado = async (req, res) => {
  const { fecha_inicio, fecha_fin } = req.query;

  try {
    const reporte = await sequelize.query(
      `SELECT p.estado,
              COUNT(*)                        AS total,
              COUNT(DISTINCT p.id_solicitante) AS solicitantes_distintos,
              COUNT(DISTINCT p.id_aula)        AS aulas_distintas
       FROM Prestamos p
       WHERE (:fecha_inicio IS NULL OR p.fecha_uso >= :fecha_inicio)
         AND (:fecha_fin    IS NULL OR p.fecha_uso <= :fecha_fin)
       GROUP BY p.estado
       ORDER BY total DESC`,
      {
        replacements: {
          fecha_inicio: fecha_inicio || null,
          fecha_fin:    fecha_fin    || null
        },
        type: QueryTypes.SELECT
      }
    );
    res.json(reporte);
  } catch (error) {
    responderErrorInterno(res, 'Error al generar reporte por estado', error);
  }
};

/** GET /api/reportes/disponibilidad-semanal: proyecta espacios libres durante la semana. */
const reporteDisponibilidadSemanal = async (req, res) => {
  const { id_periodo } = req.query;

  if (!id_periodo) {
    return res.status(400).json({ mensaje: 'id_periodo es requerido' });
  }

  try {
    const reporte = await sequelize.query(
      `SELECT au.nombre AS aula, au.tipo, au.capacidad,
              a.dia_semana,
              COUNT(a.id_asignacion) AS bloques_ocupados,
              STRING_AGG(
                CONVERT(NVARCHAR, a.hora_inicio, 108) + '-' +
                CONVERT(NVARCHAR, a.hora_fin, 108), ', '
              ) AS horarios_ocupados
       FROM Aulas au
       LEFT JOIN Asignaciones a ON au.id_aula = a.id_aula
         AND a.id_periodo = :id_periodo
         AND a.estado = 'activa'
       WHERE au.estado = 'disponible'
       GROUP BY au.id_aula, au.nombre, au.tipo, au.capacidad, a.dia_semana
       ORDER BY au.nombre, a.dia_semana`,
      {
        replacements: { id_periodo },
        type: QueryTypes.SELECT
      }
    );
    res.json(reporte);
  } catch (error) {
    responderErrorInterno(res, 'Error al generar reporte semanal', error);
  }
};

/** GET /api/reportes/notificaciones: lista avisos visibles para la persona autenticada. */
const obtenerNotificaciones = async (req, res) => {
  const { leida } = req.query;

  try {
    const notificaciones = await sequelize.query(
      `SELECT id_notificacion, tipo, mensaje, id_referencia,
              tabla_referencia, leida, fecha_creacion
       FROM Notificaciones
       WHERE id_usuario = :id_usuario
         AND (:leida IS NULL OR leida = :leida)
       ORDER BY fecha_creacion DESC`,
      {
        replacements: {
          id_usuario: req.usuario.id,
          leida: leida !== undefined ? parseInt(leida) : null
        },
        type: QueryTypes.SELECT
      }
    );
    res.json(notificaciones);
  } catch (error) {
    responderErrorInterno(res, 'Error al obtener notificaciones', error);
  }
};

/** PATCH individual: marca leído únicamente un aviso perteneciente al usuario. */
const marcarNotificacionLeida = async (req, res) => {
  const { id } = req.params;

  try {
    const notificaciones = await sequelize.query(
      `SELECT id_notificacion FROM Notificaciones
       WHERE id_notificacion = :id AND id_usuario = :id_usuario`,
      {
        replacements: { id, id_usuario: req.usuario.id },
        type: QueryTypes.SELECT
      }
    );

    if (notificaciones.length === 0) {
      return res.status(404).json({ mensaje: 'Notificación no encontrada' });
    }

    await sequelize.query(
      `UPDATE Notificaciones SET leida = 1 WHERE id_notificacion = :id`,
      { replacements: { id }, type: QueryTypes.UPDATE }
    );

    res.json({ mensaje: 'Notificación marcada como leída' });
  } catch (error) {
    responderErrorInterno(res, 'Error al actualizar notificación', error);
  }
};

/** PATCH masivo: marca todos los avisos propios sin alterar los de otras cuentas. */
const marcarTodasLeidas = async (req, res) => {
  try {
    await sequelize.query(
      `UPDATE Notificaciones SET leida = 1 WHERE id_usuario = :id_usuario AND leida = 0`,
      { replacements: { id_usuario: req.usuario.id }, type: QueryTypes.UPDATE }
    );
    res.json({ mensaje: 'Todas las notificaciones marcadas como leídas' });
  } catch (error) {
    responderErrorInterno(res, 'Error al actualizar notificaciones', error);
  }
};

module.exports = {
  reporteUsoAulas,
  reporteHistorialPrestamos,
  reporteAsignacionesPorDocente,
  reportePrestamosPorEstado,
  reporteDisponibilidadSemanal,
  obtenerNotificaciones,
  marcarNotificacionLeida,
  marcarTodasLeidas
};
