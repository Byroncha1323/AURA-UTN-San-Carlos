const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.DEMO_MODE = 'true';
process.env.JWT_SECRET = 'integration-test-secret-with-sufficient-length';
process.env.DEMO_ADMIN_EMAIL = 'test.admin@utn.ac.cr';
process.env.DEMO_ADMIN_PASSWORD = 'TestOnly!Password2026';
const app = require('../server');

let server;
let base;
let token;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      base = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
  const response = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ correo: process.env.DEMO_ADMIN_EMAIL, contrasena: process.env.DEMO_ADMIN_PASSWORD })
  });
  token = (await response.json()).token;
});

test.after(() => new Promise((resolve) => server.close(resolve)));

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

test('valida datos antes de modificar el modo demostrativo', async () => {
  const response = await fetch(`${base}/api/aulas`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ nombre: 'Prueba', edificio: 'Eco Campus', capacidad: 0, tipo: 'aula' })
  });
  assert.equal(response.status, 422);
});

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
      dia_semana: 'Lunes', hora_inicio: '17:00', hora_fin: '20:00', observaciones: 'Verificado'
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

test('rechaza cuerpos mayores al límite institucional', async () => {
  const response = await fetch(`${base}/api/aulas`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ nombre: 'A'.repeat(110_000) })
  });
  assert.equal(response.status, 413);
});
