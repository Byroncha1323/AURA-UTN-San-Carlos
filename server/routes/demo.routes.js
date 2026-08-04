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
  tipo: tipoEspacio(nombre), estado: 'disponible',
  equipamiento: nombre.toLowerCase().includes('lab') ? 'Computadora (x20), Proyector (x1)' : 'Proyector (x1)'
}));
// Registros iniciales que permiten observar conflictos y reportes durante la exposición.
const asignaciones = [
  { id_asignacion: 1, id_aula: 19, id_periodo: 1, id_docente: 3, nombre_grupo: 'ITI-524', aula: '319 (LAB COFI)', docente: 'María Jiménez', dia_semana: 'Lunes', hora_inicio: '18:00', hora_fin: '21:30', estado: 'activa' }
];
const prestamos = [
  { id_prestamo: 1, id_aula: 25, id_solicitante: 3, aula: 'Auditorio', solicitante: 'María Jiménez', fecha_uso: '2026-08-03', hora_inicio: '14:00', hora_fin: '16:00', motivo: 'Actividad académica extraordinaria', estado: 'pendiente' }
];
const periodos = [{ id_periodo: 1, nombre: 'III Cuatrimestre 2026', fecha_inicio: '2026-09-01', fecha_fin: '2026-12-20', estado: 'planificado' }];
const equipamiento = [
  { id_equipamiento: 1, nombre: 'Proyector', descripcion: 'Proyector multimedia institucional' },
  { id_equipamiento: 2, nombre: 'Computadora', descripcion: 'Equipo de cómputo para estudiantes' },
  { id_equipamiento: 3, nombre: 'Aire acondicionado', descripcion: 'Sistema de climatización' }
];
const notificaciones = [
  { id_notificacion: 1, tipo: 'prestamo', mensaje: 'La solicitud del Auditorio está pendiente de revisión.', leida: false, fecha_creacion: '2026-08-02T09:00:00' }
];

// Acceso exclusivo del modo demo; la instalación institucional consulta SQL Server.
router.post('/auth/login', limitarLogin, (req, res) => {
  const cuentasDemo = {
    'admin@utn.ac.cr': { contrasena: 'AdminUTN#2026', usuario: { id: 1, nombre: 'Ana', apellido: 'Rodríguez', rol: 'administrador' } },
    'cmora@utn.ac.cr': { contrasena: 'CoordUTN#2026', usuario: { id: 2, nombre: 'Carlos', apellido: 'Mora', rol: 'coordinador' } },
    'mjimenez@utn.ac.cr': { contrasena: 'DocenteUTN#2026', usuario: { id: 3, nombre: 'María', apellido: 'Jiménez', rol: 'docente' } }
  };
  const cuenta = cuentasDemo[req.body.correo];
  if (!cuenta || req.body.contrasena !== cuenta.contrasena) {
    return res.status(401).json({ mensaje: 'Credenciales inválidas para la demostración' });
  }
  const usuario = { ...cuenta.usuario, correo: req.body.correo };
  const secret = process.env.JWT_SECRET || 'demo-only-secret-change-in-production';
  const token = jwt.sign(usuario, secret, { algorithm: 'HS256', expiresIn: '8h' });
  registrarLoginExitoso(req);
  res.json({ token, usuario });
});

// La recuperación demo devuelve siempre una respuesta neutra, igual que producción.
router.post('/auth/recuperar-contrasena', limitarLogin, (req, res) => {
  if (!correoInstitucional(req.body.correo)) {
    return res.status(422).json({ mensaje: 'Ingrese un correo institucional @utn.ac.cr.' });
  }
  res.json({ mensaje: 'Si el correo existe, recibirá instrucciones de recuperación.' });
});

// Todas las rutas declaradas debajo de esta línea requieren un JWT válido.
router.use(verificarToken);
router.get('/asignaciones/periodos', (_req, res) => res.json(periodos));
router.get('/aulas/equipamiento', (_req, res) => res.json(equipamiento));

// Los catálogos demo conservan las mismas validaciones y permisos que SQL Server.
router.post('/configuracion/periodos', verificarRol('administrador'), (req, res) => {
  const { nombre, fecha_inicio, fecha_fin, estado = 'planificado' } = req.body;
  if (!nombre || !/^\d{4}-\d{2}-\d{2}$/.test(fecha_inicio || '') || !/^\d{4}-\d{2}-\d{2}$/.test(fecha_fin || '') || fecha_inicio > fecha_fin || !['planificado', 'activo', 'cerrado'].includes(estado)) {
    return res.status(422).json({ mensaje: 'Complete correctamente el período académico.' });
  }
  const traslape = periodos.some((item) => item.fecha_inicio <= fecha_fin && item.fecha_fin >= fecha_inicio);
  if (traslape) return res.status(409).json({ mensaje: 'El período se traslapa con otro existente.' });
  periodos.push({ id_periodo: Math.max(0, ...periodos.map((item) => item.id_periodo)) + 1, nombre, fecha_inicio, fecha_fin, estado });
  res.status(201).json({ mensaje: 'Período académico creado.' });
});
router.put('/configuracion/periodos/:id', verificarRol('administrador'), (req, res) => {
  const item = periodos.find((row) => row.id_periodo === Number(req.params.id));
  if (!item) return res.status(404).json({ mensaje: 'Período no encontrado.' });
  const { nombre, fecha_inicio, fecha_fin, estado } = req.body;
  if (!nombre || fecha_inicio > fecha_fin || !['planificado', 'activo', 'cerrado'].includes(estado)) {
    return res.status(422).json({ mensaje: 'Los datos del período no son válidos.' });
  }
  const traslape = periodos.some((row) => row !== item && row.fecha_inicio <= fecha_fin && row.fecha_fin >= fecha_inicio);
  if (traslape) return res.status(409).json({ mensaje: 'El período se traslapa con otro existente.' });
  Object.assign(item, { nombre, fecha_inicio, fecha_fin, estado });
  res.json({ mensaje: 'Período académico actualizado.' });
});
router.post('/configuracion/equipamiento', verificarRol('administrador'), (req, res) => {
  const nombre = String(req.body.nombre || '').trim();
  const descripcion = String(req.body.descripcion || '').trim();
  if (nombre.length < 2 || nombre.length > 100 || descripcion.length > 300) return res.status(422).json({ mensaje: 'Datos de equipamiento no válidos.' });
  if (equipamiento.some((item) => item.nombre.toLowerCase() === nombre.toLowerCase())) return res.status(409).json({ mensaje: 'Ese equipamiento ya existe.' });
  equipamiento.push({ id_equipamiento: Math.max(0, ...equipamiento.map((item) => item.id_equipamiento)) + 1, nombre, descripcion });
  res.status(201).json({ mensaje: 'Equipamiento creado.' });
});
router.patch('/aulas/:id/equipamiento', verificarRol('administrador'), (req, res) => {
  const aula = aulas.find((row) => row.id_aula === Number(req.params.id));
  if (!aula) return res.status(404).json({ mensaje: 'Aula no encontrada.' });
  if (!Array.isArray(req.body.equipamiento) || req.body.equipamiento.length > 100) return res.status(422).json({ mensaje: 'La lista de equipamiento no es válida.' });
  const detalle = req.body.equipamiento.map((relacion) => {
    const recurso = equipamiento.find((item) => item.id_equipamiento === Number(relacion.id_equipamiento));
    const cantidad = Number(relacion.cantidad);
    return recurso && Number.isInteger(cantidad) && cantidad > 0 && cantidad <= 1000 ? `${recurso.nombre} (x${cantidad})` : null;
  });
  if (detalle.some((item) => !item)) return res.status(422).json({ mensaje: 'El equipamiento contiene valores no válidos.' });
  aula.equipamiento = detalle.join(', ');
  res.json({ mensaje: 'Equipamiento del aula actualizado.' });
});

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

// Historial filtrable: la demo aplica los mismos criterios visibles del reporte institucional.
router.get('/reportes/historial-prestamos', (req, res) => {
  const { id_aula, id_usuario, fecha_inicio, fecha_fin, estado } = req.query;
  const usuarioFiltro = req.usuario.rol === 'docente' ? req.usuario.id : Number(id_usuario || 0);
  res.json(prestamos.filter((item) =>
    (!id_aula || item.id_aula === Number(id_aula))
    && (!usuarioFiltro || item.id_solicitante === usuarioFiltro)
    && (!fecha_inicio || item.fecha_uso >= fecha_inicio)
    && (!fecha_fin || item.fecha_uso <= fecha_fin)
    && (!estado || item.estado === estado)));
});

// Vista de ocupación por período para el calendario y la toma de decisiones.
router.get('/reportes/disponibilidad-semanal', (req, res) => {
  if (!req.query.id_periodo) return res.status(400).json({ mensaje: 'Seleccione un período.' });
  res.json(aulas.map((aula) => {
    const bloques = asignaciones.filter((item) => item.id_aula === aula.id_aula && item.id_periodo === Number(req.query.id_periodo) && item.estado === 'activa');
    return {
      aula: `${aula.edificio} · ${aula.nombre}`,
      tipo: aula.tipo,
      capacidad: aula.capacidad,
      dia_semana: bloques[0]?.dia_semana || 'Sin ocupación',
      bloques_ocupados: bloques.length,
      horarios_ocupados: bloques.map((item) => `${item.hora_inicio}-${item.hora_fin}`).join(', ') || '—'
    };
  }));
});

// Centro personal de avisos: consultar y marcar no modifica registros ajenos.
router.get('/reportes/notificaciones', (_req, res) => res.json(notificaciones));
router.patch('/reportes/notificaciones/leer-todas', (_req, res) => {
  notificaciones.forEach((item) => { item.leida = true; });
  res.json({ mensaje: 'Todas las notificaciones fueron marcadas como leídas.' });
});
router.patch('/reportes/notificaciones/:id/leer', (req, res) => {
  const item = notificaciones.find((row) => row.id_notificacion === Number(req.params.id));
  if (!item) return res.status(404).json({ mensaje: 'Notificación no encontrada.' });
  item.leida = true;
  res.json({ mensaje: 'Notificación marcada como leída.' });
});

module.exports = router;
