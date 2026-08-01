/**
 * API demostrativa en memoria. Replica los permisos y reglas principales para
 * exponer AURA sin depender de SQL Server; los datos se reinician al apagarla.
 */
const express = require('express');
const jwt = require('jsonwebtoken');
const { verificarToken } = require('../middleware/auth.middleware');
const { verificarRol } = require('../middleware/roles.middleware');
const { limitarLogin, registrarLoginExitoso } = require('../middleware/security.middleware');
const { correoInstitucional, contrasenaSegura, rangoInstitucionalValido, rangosSeTraslapan, fechaNoPasada, textoEntre } = require('../utils/validation');
const { evaluarFecha } = require('../domain/calendario-institucional');
const router = express.Router();

// Usuarios ficticios suficientes para demostrar los tres niveles de permiso.
const usuarios = [
  { id_usuario: 1, nombre: 'Ana', apellido: 'Rodríguez', correo: 'admin@utn.ac.cr', rol: 'administrador', estado: 'activo' },
  { id_usuario: 2, nombre: 'Carlos', apellido: 'Mora', correo: 'cmora@utn.ac.cr', rol: 'coordinador', estado: 'activo' },
  { id_usuario: 3, nombre: 'María', apellido: 'Jiménez', correo: 'mjimenez@utn.ac.cr', rol: 'docente', estado: 'activo' }
];
// Inventario oficial facilitado para Eco Campus y Lourdes, Sede San Carlos.
const inventario = [
  ['Eco Campus', 1, '301'], ['Eco Campus', 1, '302'], ['Eco Campus', 1, '303'],
  ['Eco Campus', 1, '304'], ['Eco Campus', 1, '305'], ['Eco Campus', 1, '306'],
  ['Eco Campus', 2, '307'], ['Eco Campus', 2, '308'], ['Eco Campus', 2, '309'],
  ['Eco Campus', 3, '310'], ['Eco Campus', 3, '311'], ['Eco Campus', 3, '312'],
  ['Eco Campus', 3, '313'], ['Eco Campus', 3, '314'], ['Eco Campus', 3, '315'],
  ['Eco Campus', 5, '316'], ['Eco Campus', 5, '317'], ['Eco Campus', 5, '318'],
  ['Eco Campus', 5, '319 (LAB COFI)'], ['Eco Campus', 5, '320 (LAB COFI)'],
  ['Eco Campus', 5, '321'], ['Eco Campus', 5, '322 (LAB AGRH)'],
  ['Eco Campus', 5, '323 (LAB DOC.)'], ['Eco Campus', 5, '324 (LAB DOC.)'],
  ['Eco Campus', 2, 'Auditorio'],
  ['Lourdes', 1, 'Aula 101'], ['Lourdes', 1, 'Biblioteca'],
  ['Lourdes', 1, 'Lab 101'], ['Lourdes', 1, 'Lab 105'], ['Lourdes', 1, 'Lab Química'],
  ['Lourdes', 2, 'Lab 108'], ['Lourdes', 2, 'Lab 102'], ['Lourdes', 2, 'Lab 104'],
  ['Lourdes', 2, 'Aula 103'], ['Lourdes', 2, 'Aula 102'],
  ['Lourdes', 2, 'Comedor Est1'], ['Lourdes', 2, 'Comedor Est2']
];
// Deduce el tipo desde el nombre para no repetirlo en cada fila del inventario.
const tipoEspacio = (nombre) => {
  const valor = nombre.toLowerCase();
  if (valor.includes('lab')) return 'laboratorio';
  if (valor.includes('biblioteca')) return 'biblioteca';
  if (valor.includes('comedor')) return 'comedor';
  if (valor.includes('auditorio')) return 'auditorio';
  return 'aula';
};
// Transforma cada fila corta del inventario en el objeto que espera el frontend.
const aulas = inventario.map(([edificio, piso, nombre], index) => ({
  id_aula: index + 1, nombre, edificio, piso, capacidad: null,
  tipo: tipoEspacio(nombre), estado: 'disponible'
}));
// Registros iniciales que permiten observar conflictos y reportes durante la exposición.
const asignaciones = [
  { id_asignacion: 1, id_aula: 19, id_periodo: 1, id_docente: 3, nombre_grupo: 'ITI-524', aula: '319 (LAB COFI)', docente: 'María Jiménez', dia_semana: 'Lunes', hora_inicio: '18:00', hora_fin: '21:30', estado: 'activa' }
];
const prestamos = [
  { id_prestamo: 1, id_aula: 25, id_solicitante: 3, aula: 'Auditorio', solicitante: 'María Jiménez', fecha_uso: '2026-08-03', hora_inicio: '14:00', hora_fin: '16:00', motivo: 'Actividad académica extraordinaria', estado: 'pendiente' }
];
const periodos = [{ id_periodo: 1, nombre: 'III Cuatrimestre 2026', fecha_inicio: '2026-09-01', fecha_fin: '2026-12-20', estado: 'planificado' }];

// Acceso exclusivo del modo demo; la instalación institucional consulta SQL Server.
router.post('/auth/login', limitarLogin, (req, res) => {
  if (req.body.correo !== 'admin@utn.ac.cr' || req.body.contrasena !== 'AdminUTN#2026') {
    return res.status(401).json({ mensaje: 'Credenciales inválidas para la demostración' });
  }
  const usuario = { id: 1, nombre: 'Ana', apellido: 'Rodríguez', correo: req.body.correo, rol: 'administrador' };
  const secret = process.env.JWT_SECRET || 'demo-only-secret-change-in-production';
  const token = jwt.sign(usuario, secret, { algorithm: 'HS256', expiresIn: '8h' });
  registrarLoginExitoso(req);
  res.json({ token, usuario });
});

// Todas las rutas declaradas debajo de esta línea requieren un JWT válido.
router.use(verificarToken);
router.get('/asignaciones/periodos', (_req, res) => res.json(periodos));

/**
 * Generador CRUD en memoria:
 * - ruta: nombre usado en la URL.
 * - datos: arreglo que funciona como base temporal.
 * - id: nombre de la llave primaria.
 * - rolesCrear: perfiles autorizados a escribir.
 * - validar/preparar: reglas particulares de cada módulo.
 */
const crud = (ruta, datos, id, rolesCrear, validar, preparar = (body) => body) => {
  // GET devuelve el arreglo tal como se encuentra mientras la API está encendida.
  router.get(`/${ruta}`, (_req, res) => res.json(datos));
  // POST valida, asigna un identificador consecutivo y agrega el nuevo elemento.
  router.post(`/${ruta}`, verificarRol(...rolesCrear), (req, res) => {
    const error = validar?.(req.body, false);
    if (error) return res.status(422).json({ mensaje: error });
    datos.push({ [id]: datos.length + 1, ...preparar(req.body, false) });
    res.status(201).json({ mensaje: 'Registro creado en la demostración' });
  });
  // PUT busca el registro existente y reemplaza únicamente sus datos editables.
  router.put(`/${ruta}/:id`, verificarRol(...rolesCrear), (req, res) => {
    const item = datos.find((row) => row[id] === Number(req.params.id));
    if (!item) return res.status(404).json({ mensaje: 'Registro no encontrado' });
    const error = validar?.(req.body, true);
    if (error) return res.status(422).json({ mensaje: error });
    Object.assign(item, preparar(req.body, true), { [id]: item[id] });
    res.json({ mensaje: 'Registro actualizado en la demostración' });
  });
};
// Reglas concretas que conectan cada recurso con el generador anterior.
crud('aulas', aulas, 'id_aula', ['administrador'], (b) =>
  !b.nombre || !b.edificio || !Number.isInteger(Number(b.capacidad)) || Number(b.capacidad) < 1 || Number(b.capacidad) > 500
    ? 'Nombre, sede y capacidad entre 1 y 500 son requeridos.' : null,
  (body, editando) => ({
    ...body,
    capacidad: body.capacidad === '' ? null : Number(body.capacidad),
    ...(editando ? {} : { estado: 'disponible' })
  }));
crud('asignaciones', asignaciones, 'id_asignacion', ['administrador', 'coordinador'],
  (b) => !b.id_aula || !b.id_periodo || !b.id_docente || !b.nombre_grupo || !rangoInstitucionalValido(b.hora_inicio, b.hora_fin)
    ? 'Complete los datos y use 08:00–11:30, 13:00–17:00 o 18:00–21:30.' : null,
  (body, editando) => ({ ...body, aula: aulas.find(a => a.id_aula === Number(body.id_aula))?.nombre || `Aula ${body.id_aula}`, docente: usuarios.find(u => u.id_usuario === Number(body.id_docente))?.nombre || `Docente ${body.id_docente}`, ...(editando ? {} : { estado: 'activa' }) }));
crud('prestamos', prestamos, 'id_prestamo', ['administrador', 'coordinador', 'docente'],
  (b) => {
    const estadoFecha = b.fecha_uso ? evaluarFecha(b.fecha_uso) : null;
    if (!b.id_aula || !fechaNoPasada(b.fecha_uso) || !rangoInstitucionalValido(b.hora_inicio, b.hora_fin) || !textoEntre(b.motivo, 10, 500)) {
      return 'Use fecha vigente, motivo de 10 a 500 caracteres y una jornada: 08:00–11:30, 13:00–17:00 o 18:00–21:30.';
    }
    if (estadoFecha && !estadoFecha.disponible) return `La fecha no admite reservas: ${estadoFecha.motivo}.`;

    // Replica el control de conflictos de SQL Server para que la demo sea fiel.
    const dias = ['Domingo', 'Lunes', 'Martes', 'Miercoles', 'Jueves', 'Viernes', 'Sabado'];
    const fechaLocal = new Date(`${b.fecha_uso}T12:00:00`);
    const dia = dias[fechaLocal.getDay()];
    const aula = Number(b.id_aula);
    const conflictoAsignacion = asignaciones.some((item) =>
      Number(item.id_aula) === aula
      && item.estado === 'activa'
      && item.dia_semana === dia
      && rangosSeTraslapan(b.hora_inicio, b.hora_fin, item.hora_inicio, item.hora_fin));
    const conflictoPrestamo = prestamos.some((item) =>
      Number(item.id_aula) === aula
      && item.fecha_uso === b.fecha_uso
      && ['pendiente', 'aprobado'].includes(item.estado)
      && rangosSeTraslapan(b.hora_inicio, b.hora_fin, item.hora_inicio, item.hora_fin));
    return conflictoAsignacion || conflictoPrestamo ? 'El espacio ya está ocupado en ese horario.' : null;
  },
  (body, editando) => ({ ...body, aula: aulas.find(a => a.id_aula === Number(body.id_aula))?.nombre || `Aula ${body.id_aula}`, solicitante: 'Ana Rodríguez', ...(editando ? {} : { estado: 'pendiente' }) }));
crud('usuarios', usuarios, 'id_usuario', ['administrador'],
  (b, editando) => !b.nombre || !b.apellido || !correoInstitucional(b.correo) || (!editando && !contrasenaSegura(b.contrasena)) || !['administrador', 'coordinador', 'docente'].includes(b.rol)
    ? 'Datos de usuario inválidos.' : null,
  (body, editando) => {
    const seguro = { ...body };
    delete seguro.contrasena;
    return { ...seguro, ...(editando ? {} : { estado: 'activo' }) };
  });

// Cancelar conserva el historial; no elimina físicamente la asignación.
router.patch('/asignaciones/:id/cancelar', verificarRol('administrador', 'coordinador'), (req, res) => {
  const item = asignaciones.find((row) => row.id_asignacion === Number(req.params.id));
  if (!item) return res.status(404).json({ mensaje: 'Asignación no encontrada' });
  if (item.estado === 'cancelada') {
    return res.status(409).json({ mensaje: 'La asignación ya está cancelada' });
  }
  item.estado = 'cancelada';
  res.json({ mensaje: 'Asignación cancelada' });
});

// Coordinación transforma una solicitud pendiente en aprobada o rechazada.
router.patch('/prestamos/:id/revisar', verificarRol('administrador', 'coordinador'), (req, res) => {
  const item = prestamos.find((row) => row.id_prestamo === Number(req.params.id));
  if (!item) return res.status(404).json({ mensaje: 'Préstamo no encontrado' });
  if (item.estado !== 'pendiente') return res.status(409).json({ mensaje: 'Solo se revisan préstamos pendientes' });
  if (!['aprobado', 'rechazado'].includes(req.body.estado)) {
    return res.status(422).json({ mensaje: 'El estado debe ser aprobado o rechazado' });
  }
  item.estado = req.body.estado;
  res.json({ mensaje: 'Préstamo actualizado' });
});
// El solicitante puede cancelar su propio préstamo mientras siga vigente.
router.patch('/prestamos/:id/cancelar', (req, res) => {
  const item = prestamos.find((row) => row.id_prestamo === Number(req.params.id));
  if (!item) return res.status(404).json({ mensaje: 'Préstamo no encontrado' });
  if (req.usuario.rol === 'docente' && item.id_solicitante !== req.usuario.id) {
    return res.status(403).json({ mensaje: 'No tiene permiso para cancelar este préstamo' });
  }
  if (!['pendiente', 'aprobado'].includes(item.estado)) {
    return res.status(409).json({ mensaje: 'El préstamo ya no puede cancelarse' });
  }
  item.estado = 'cancelado';
  res.json({ mensaje: 'Préstamo cancelado' });
});
// Desactivar impide acceso sin borrar los datos históricos del usuario.
router.patch('/usuarios/:id/estado', verificarRol('administrador'), (req, res) => {
  const item = usuarios.find((row) => row.id_usuario === Number(req.params.id));
  if (!item) return res.status(404).json({ mensaje: 'Usuario no encontrado' });
  if (!['activo', 'inactivo'].includes(req.body.estado)) {
    return res.status(422).json({ mensaje: 'El estado debe ser activo o inactivo' });
  }
  if (Number(req.params.id) === req.usuario.id && req.body.estado === 'inactivo') {
    return res.status(409).json({ mensaje: 'No puede desactivar su propia cuenta' });
  }
  item.estado = req.body.estado;
  res.json({ mensaje: 'Usuario actualizado' });
});
// Los reportes demo calculan la misma forma de datos que entregaría SQL Server.
router.get('/reportes/uso-aulas', verificarRol('administrador', 'coordinador'), (_req, res) => {
  res.json(aulas.map((aula) => ({
    sede: aula.edificio,
    piso: aula.piso,
    espacio: aula.nombre,
    tipo: aula.tipo,
    capacidad: aula.capacidad,
    total_asignaciones: aula.nombre === '319 (LAB COFI)' ? 1 : 0,
    total_prestamos: aula.nombre === 'Auditorio' ? 1 : 0
  })));
});
router.get('/reportes/asignaciones-por-docente', verificarRol('administrador', 'coordinador'), (_req, res) => {
  res.json([{ docente: 'María Jiménez', correo: 'mjimenez@utn.ac.cr', total_asignaciones: 1, aulas_distintas: 1, aulas: '319 (LAB COFI)' }]);
});
router.get('/reportes/prestamos-por-estado', verificarRol('administrador', 'coordinador'), (_req, res) => {
  res.json([{ estado: 'pendiente', total: prestamos.filter((p) => p.estado === 'pendiente').length, solicitantes_distintos: 1, aulas_distintas: 1 }]);
});

module.exports = router;
