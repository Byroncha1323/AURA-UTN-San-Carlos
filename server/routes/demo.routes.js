/**
 * API demostrativa en memoria. Replica los permisos y reglas principales para
 * exponer AURA sin depender de SQL Server; los datos se reinician al apagarla.
 */
const express = require('express');
const jwt = require('jsonwebtoken');
const { verificarToken } = require('../middleware/auth.middleware');
const { verificarRol } = require('../middleware/roles.middleware');
const { limitarLogin, registrarLoginExitoso } = require('../middleware/security.middleware');
const { correoInstitucional, contrasenaSegura, rangoHorarioValido, fechaNoPasada } = require('../utils/validation');
const router = express.Router();
const demoAdminEmail = process.env.DEMO_ADMIN_EMAIL;
const demoAdminPassword = process.env.DEMO_ADMIN_PASSWORD;

const usuarios = [
  { id_usuario: 1, nombre: 'Administración', apellido: 'AURA', correo: demoAdminEmail, rol: 'administrador', estado: 'activo' },
  { id_usuario: 2, nombre: 'Carlos', apellido: 'Mora', correo: 'cmora@utn.ac.cr', rol: 'coordinador', estado: 'activo' },
  { id_usuario: 3, nombre: 'María', apellido: 'Jiménez', correo: 'mjimenez@utn.ac.cr', rol: 'docente', estado: 'activo' }
];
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
const tipoEspacio = (nombre) => {
  const valor = nombre.toLowerCase();
  if (valor.includes('lab')) return 'laboratorio';
  if (valor.includes('biblioteca')) return 'biblioteca';
  if (valor.includes('comedor')) return 'comedor';
  if (valor.includes('auditorio')) return 'auditorio';
  return 'aula';
};
const aulas = inventario.map(([edificio, piso, nombre], index) => ({
  id_aula: index + 1, nombre, edificio, piso, capacidad: null,
  tipo: tipoEspacio(nombre), estado: 'disponible'
}));
const asignaciones = [
  { id_asignacion: 1, id_aula: 19, id_periodo: 1, id_docente: 3, nombre_grupo: 'ITI-524', aula: '319 (LAB COFI)', docente: 'María Jiménez', dia_semana: 'Lunes', hora_inicio: '17:00', hora_fin: '20:00', estado: 'activa' }
];
const prestamos = [
  { id_prestamo: 1, id_aula: 25, id_solicitante: 3, aula: 'Auditorio', solicitante: 'María Jiménez', fecha_uso: '2026-08-03', hora_inicio: '14:00', hora_fin: '16:00', motivo: 'Actividad académica extraordinaria', estado: 'pendiente' }
];
const periodos = [{ id_periodo: 1, nombre: 'III Cuatrimestre 2026', fecha_inicio: '2026-09-01', fecha_fin: '2026-12-20', estado: 'planificado' }];

router.post('/auth/login', limitarLogin, (req, res) => {
  if (req.body.correo !== demoAdminEmail || req.body.contrasena !== demoAdminPassword) {
    return res.status(401).json({ mensaje: 'Credenciales inválidas para la demostración' });
  }
  const usuario = { id: 1, nombre: 'Administración', apellido: 'AURA', correo: req.body.correo, rol: 'administrador' };
  const secret = process.env.JWT_SECRET;
  const token = jwt.sign(usuario, secret, { algorithm: 'HS256', expiresIn: '8h' });
  registrarLoginExitoso(req);
  res.json({ token, usuario });
});

router.use(verificarToken);
router.get('/asignaciones/periodos', (_req, res) => res.json(periodos));

const crud = (ruta, datos, id, rolesCrear, validar, preparar = (body) => body) => {
  router.get(`/${ruta}`, (_req, res) => res.json(datos));
  router.post(`/${ruta}`, verificarRol(...rolesCrear), (req, res) => {
    const error = validar?.(req.body, false);
    if (error) return res.status(422).json({ mensaje: error });
    datos.push({ [id]: datos.length + 1, ...preparar(req.body, false) });
    res.status(201).json({ mensaje: 'Registro creado en la demostración' });
  });
  router.put(`/${ruta}/:id`, verificarRol(...rolesCrear), (req, res) => {
    const item = datos.find((row) => row[id] === Number(req.params.id));
    if (!item) return res.status(404).json({ mensaje: 'Registro no encontrado' });
    const error = validar?.(req.body, true);
    if (error) return res.status(422).json({ mensaje: error });
    Object.assign(item, preparar(req.body, true), { [id]: item[id] });
    res.json({ mensaje: 'Registro actualizado en la demostración' });
  });
};
crud('aulas', aulas, 'id_aula', ['administrador'], (b) =>
  !b.nombre || !b.edificio || !Number.isInteger(Number(b.capacidad)) || Number(b.capacidad) < 1 || Number(b.capacidad) > 500
    ? 'Nombre, sede y capacidad entre 1 y 500 son requeridos.' : null,
  (body, editando) => ({
    ...body,
    capacidad: body.capacidad === '' ? null : Number(body.capacidad),
    ...(editando ? {} : { estado: 'disponible' })
  }));
crud('asignaciones', asignaciones, 'id_asignacion', ['administrador', 'coordinador'],
  (b) => !b.id_aula || !b.id_periodo || !b.id_docente || !b.nombre_grupo || !rangoHorarioValido(b.hora_inicio, b.hora_fin)
    ? 'Complete los datos y use un horario válido.' : null,
  (body, editando) => ({ ...body, aula: aulas.find(a => a.id_aula === Number(body.id_aula))?.nombre || `Aula ${body.id_aula}`, docente: usuarios.find(u => u.id_usuario === Number(body.id_docente))?.nombre || `Docente ${body.id_docente}`, ...(editando ? {} : { estado: 'activa' }) }));
crud('prestamos', prestamos, 'id_prestamo', ['administrador', 'coordinador', 'docente'],
  (b) => !b.id_aula || !fechaNoPasada(b.fecha_uso) || !rangoHorarioValido(b.hora_inicio, b.hora_fin) || String(b.motivo || '').length < 10
    ? 'Aula, fecha vigente, horario válido y motivo de 10 caracteres son requeridos.' : null,
  (body, editando) => ({ ...body, aula: aulas.find(a => a.id_aula === Number(body.id_aula))?.nombre || `Aula ${body.id_aula}`, solicitante: 'Ana Rodríguez', ...(editando ? {} : { estado: 'pendiente' }) }));
crud('usuarios', usuarios, 'id_usuario', ['administrador'],
  (b, editando) => !b.nombre || !b.apellido || !correoInstitucional(b.correo) || (!editando && !contrasenaSegura(b.contrasena)) || !['administrador', 'coordinador', 'docente'].includes(b.rol)
    ? 'Datos de usuario inválidos.' : null,
  (body, editando) => {
    const seguro = { ...body };
    delete seguro.contrasena;
    return { ...seguro, ...(editando ? {} : { estado: 'activo' }) };
  });

router.patch('/asignaciones/:id/cancelar', verificarRol('administrador', 'coordinador'), (req, res) => {
  const item = asignaciones.find((row) => row.id_asignacion === Number(req.params.id));
  if (!item) return res.status(404).json({ mensaje: 'Asignación no encontrada' });
  if (item.estado === 'cancelada') {
    return res.status(409).json({ mensaje: 'La asignación ya está cancelada' });
  }
  item.estado = 'cancelada';
  res.json({ mensaje: 'Asignación cancelada' });
});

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
router.get('/reportes/uso-aulas', verificarRol('administrador', 'coordinador'), (_req, res) => res.json(aulas.map((aula) => ({ sede: aula.edificio, piso: aula.piso, espacio: aula.nombre, tipo: aula.tipo, capacidad: aula.capacidad, total_asignaciones: aula.nombre === '319 (LAB COFI)' ? 1 : 0, total_prestamos: aula.nombre === 'Auditorio' ? 1 : 0 }))));
router.get('/reportes/asignaciones-por-docente', verificarRol('administrador', 'coordinador'), (_req, res) => res.json([{ docente: 'María Jiménez', correo: 'mjimenez@utn.ac.cr', total_asignaciones: 1, aulas_distintas: 1, aulas: '319 (LAB COFI)' }]));
router.get('/reportes/prestamos-por-estado', verificarRol('administrador', 'coordinador'), (_req, res) => res.json([{ estado: 'pendiente', total: prestamos.filter((p) => p.estado === 'pendiente').length, solicitantes_distintos: 1, aulas_distintas: 1 }]));

module.exports = router;
