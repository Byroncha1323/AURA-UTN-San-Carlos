/**
 * Pruebas integrales de la API.
 *
 * Simulan peticiones reales para comprobar autenticacin, roles, CORS,
 * encabezados, tamao de solicitudes y reglas del calendario sin depender de
 * una interfaz grfica.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.DEMO_MODE = 'true';
process.env.JWT_SECRET = 'integration-test-secret-with-sufficient-length';
const app = require('../server');

let server;
let base;
let token;

test.before(async () => {
  // El puerto 0 pide al sistema operativo un puerto libre para no chocar con la demo.
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      base = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
  const response = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ correo: 'admin@utn.ac.cr', contrasena: 'AdminUTN#2026' })
  });
  token = (await response.json()).token;
});

test.after(() => new Promise((resolve) => server.close(resolve)));

// AUTENTICACIÓN: ninguna ruta privada funciona sin una identidad JWT válida.
test('protege los recursos sin token', async () => {
  const response = await fetch(`${base}/api/aulas`);
  assert.equal(response.status, 401);
});

test('emite JWT válido y permite consultar el inventario real', async () => {
  assert.match(token, /^[\w-]+\.[\w-]+\.[\w-]+$/);
  const response = await fetch(`${base}/api/aulas`, { headers: { Authorization: `Bearer ${token}` } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.length, 37);
});

// CABECERAS Y CORS: el navegador recibe defensas y solo acepta orígenes permitidos.
test('publica encabezados defensivos', async () => {
  const response = await fetch(`${base}/`);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
});

test('rechaza orígenes CORS no autorizados', async () => {
  const response = await fetch(`${base}/`, { headers: { Origin: 'https://sitio-malicioso.example' } });
  assert.equal(response.status, 403);
});

// VALIDACIÓN DE NEGOCIO: entradas incorrectas se rechazan antes de cambiar datos.
test('valida datos antes de modificar el modo demostrativo', async () => {
  const response = await fetch(`${base}/api/aulas`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ nombre: 'Prueba', edificio: 'Eco Campus', capacidad: 0, tipo: 'aula' })
  });
  assert.equal(response.status, 422);
});

// CALENDARIO: la API y el formulario comparten feriados, cierres y fechas válidas.
test('publica el calendario oficial y rechaza reservas en un feriado', async () => {
  const calendario = await fetch(`${base}/api/calendario/institucional`);
  const datos = await calendario.json();
  assert.equal(calendario.status, 200);
  assert.equal(datos.version, 'V.3');

  const reserva = await fetch(`${base}/api/prestamos`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id_aula: 1,
      fecha_uso: '2026-08-15',
      hora_inicio: '08:00',
      hora_fin: '10:00',
      motivo: 'Actividad académica institucional'
    })
  });
  assert.equal(reserva.status, 422);
  assert.match((await reserva.json()).mensaje, /Día de la Madre/i);
});

// FUZZING BÁSICO: símbolos visibles se guardan como texto y tipos peligrosos se rechazan.
test('tolera arrobas, comillas, HTML y Unicode sin ejecutar ni dañar el servidor', async () => {
  // Se usa una fecha lectiva futura para que la prueba siga siendo vlida al pasar los das.
  const motivo = '@@@ <script>alert("x")</script> reunión "AURA" ñ 😀';
  const response = await fetch(`${base}/api/prestamos`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id_aula: 2, fecha_uso: '2026-08-14', hora_inicio: '08:00', hora_fin: '10:00', motivo })
  });
  assert.equal(response.status, 201);

  const consulta = await fetch(`${base}/api/prestamos`, { headers: { Authorization: `Bearer ${token}` } });
  const prestamos = await consulta.json();
  assert.equal(prestamos.some((item) => item.motivo === motivo), true);
});

test('rechaza tipos incorrectos, fecha imposible, hora dañada y reserva duplicada', async () => {
  const casos = [
    { id_aula: 1, fecha_uso: '2026-13-40', hora_inicio: '08:00', hora_fin: '10:00', motivo: 'Motivo suficientemente largo' },
    { id_aula: 1, fecha_uso: '2026-08-12', hora_inicio: '@@:@@', hora_fin: '10:00', motivo: 'Motivo suficientemente largo' },
    { id_aula: 1, fecha_uso: '2026-08-12', hora_inicio: '11:00', hora_fin: '13:30', motivo: 'No debe atravesar el receso institucional' },
    { id_aula: 1, fecha_uso: '2026-08-12', hora_inicio: '08:00', hora_fin: '10:00', motivo: { texto: 'objeto inválido' } },
    { id_aula: 2, fecha_uso: '2026-08-11', hora_inicio: '08:30', hora_fin: '09:30', motivo: 'Intenta duplicar una reserva existente' }
  ];
  for (const body of casos) {
    const response = await fetch(`${base}/api/prestamos`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    assert.equal(response.status, 422);
  }
});

// RESILIENCIA: objetos profundos y concurrencia no deben detener el proceso de Node.
test('rechaza estructuras demasiado profundas sin caerse', async () => {
  const body = {};
  let cursor = body;
  for (let index = 0; index < 30; index += 1) {
    cursor.nivel = {};
    cursor = cursor.nivel;
  }
  const response = await fetch(`${base}/api/aulas`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  assert.equal(response.status, 422);
  assert.match((await response.json()).mensaje, /estructura/i);
});

test('responde correctamente bajo solicitudes concurrentes de lectura', async () => {
  const responses = await Promise.all(Array.from({ length: 50 }, () =>
    fetch(`${base}/api/calendario/institucional`)));
  assert.equal(responses.every((response) => response.status === 200), true);
});

// AUTORIZACIÓN: una firma válida no sustituye el permiso exigido por cada rol.
test('rechaza tokens manipulados con estado 401', async () => {
  const response = await fetch(`${base}/api/aulas`, {
    headers: { Authorization: 'Bearer token.invalido.firma' }
  });
  assert.equal(response.status, 401);
});

test('aplica control de rol al revisar préstamos', async () => {
  const tokenDocente = jwt.sign(
    { id: 3, nombre: 'María', apellido: 'Jiménez', rol: 'docente' },
    process.env.JWT_SECRET,
    { algorithm: 'HS256', expiresIn: '5m' }
  );
  const response = await fetch(`${base}/api/prestamos/1/revisar`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${tokenDocente}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ estado: 'aprobado' })
  });
  assert.equal(response.status, 403);
});

// REGLAS DE ESTADO: protege cuentas, ediciones y transiciones del flujo operativo.
test('impide que el administrador desactive su propia cuenta', async () => {
  const response = await fetch(`${base}/api/usuarios/1/estado`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ estado: 'inactivo' })
  });
  assert.equal(response.status, 409);
});

test('actualiza usuarios mediante el flujo de edición', async () => {
  const response = await fetch(`${base}/api/usuarios/2`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nombre: 'Carlos', apellido: 'Mora', correo: 'cmora@utn.ac.cr',
      rol: 'coordinador', telefono: '2460-0000'
    })
  });
  assert.equal(response.status, 200);

  const consulta = await fetch(`${base}/api/usuarios`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const usuarios = await consulta.json();
  assert.equal(usuarios.find((item) => item.id_usuario === 2).telefono, '2460-0000');
});

test('actualiza y cancela una asignación', async () => {
  const actualizacion = await fetch(`${base}/api/asignaciones/1`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id_aula: 19, id_periodo: 1, id_docente: 3, nombre_grupo: 'ITI-524',
      dia_semana: 'Lunes', hora_inicio: '18:00', hora_fin: '21:30', observaciones: 'Verificado'
    })
  });
  assert.equal(actualizacion.status, 200);

  const cancelacion = await fetch(`${base}/api/asignaciones/1/cancelar`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  });
  assert.equal(cancelacion.status, 200);
});

test('permite rechazar un préstamo pendiente', async () => {
  const response = await fetch(`${base}/api/prestamos/1/revisar`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ estado: 'rechazado', comentario_revisor: 'Horario no disponible' })
  });
  assert.equal(response.status, 200);
});

// LÍMITE DE CARGA: Express corta cuerpos abusivos antes de procesarlos en memoria.
test('rechaza cuerpos mayores al límite institucional', async () => {
  const response = await fetch(`${base}/api/aulas`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ nombre: 'A'.repeat(110_000) })
  });
  assert.equal(response.status, 413);
});

// TRAZABILIDAD RF-009/RF-020: los períodos se administran con fechas coherentes.
test('crea y valida períodos académicos sin traslapes', async () => {
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const creado = await fetch(`${base}/api/configuracion/periodos`, {
    method: 'POST', headers,
    body: JSON.stringify({ nombre: 'I Cuatrimestre 2027', fecha_inicio: '2027-01-11', fecha_fin: '2027-04-25', estado: 'planificado' })
  });
  assert.equal(creado.status, 201);
  const traslapado = await fetch(`${base}/api/configuracion/periodos`, {
    method: 'POST', headers,
    body: JSON.stringify({ nombre: 'Traslapado', fecha_inicio: '2027-02-01', fecha_fin: '2027-03-01', estado: 'planificado' })
  });
  assert.equal(traslapado.status, 409);
});

// TRAZABILIDAD RF-001/RF-021: el catálogo y la relación con el aula son editables.
test('registra equipamiento y lo asigna a un aula', async () => {
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const creado = await fetch(`${base}/api/configuracion/equipamiento`, {
    method: 'POST', headers, body: JSON.stringify({ nombre: 'Pizarra inteligente', descripcion: 'Pantalla interactiva' })
  });
  assert.equal(creado.status, 201);
  const catalogo = await fetch(`${base}/api/aulas/equipamiento`, { headers });
  const equipos = await catalogo.json();
  const recurso = equipos.find((item) => item.nombre === 'Pizarra inteligente');
  const asignado = await fetch(`${base}/api/aulas/1/equipamiento`, {
    method: 'PATCH', headers,
    body: JSON.stringify({ equipamiento: [{ id_equipamiento: recurso.id_equipamiento, cantidad: 1 }] })
  });
  assert.equal(asignado.status, 200);
});

// TRAZABILIDAD RF-016/RF-014: los flujos visibles responden sin revelar cuentas.
test('ofrece recuperación neutra y centro de notificaciones', async () => {
  const recuperacion = await fetch(`${base}/api/auth/recuperar-contrasena`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ correo: 'persona@utn.ac.cr' })
  });
  assert.equal(recuperacion.status, 200);
  assert.doesNotMatch((await recuperacion.json()).mensaje, /no existe/i);
  const avisos = await fetch(`${base}/api/reportes/notificaciones`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(avisos.status, 200);
  assert.ok(Array.isArray(await avisos.json()));
});

// TRAZABILIDAD RF-011/RF-022: historial y ocupación aceptan filtros de consulta.
test('genera historial filtrado y ocupación por período', async () => {
  const headers = { Authorization: `Bearer ${token}` };
  const historial = await fetch(`${base}/api/reportes/historial-prestamos?estado=rechazado`, { headers });
  assert.equal(historial.status, 200);
  assert.equal((await historial.json()).every((item) => item.estado === 'rechazado'), true);
  const ocupacion = await fetch(`${base}/api/reportes/disponibilidad-semanal?id_periodo=1`, { headers });
  assert.equal(ocupacion.status, 200);
  assert.equal((await ocupacion.json()).length, 37);
});
