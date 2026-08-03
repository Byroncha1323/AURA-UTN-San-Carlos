// Pruebas de integración estática: protegen decisiones importantes de navegación y PDF.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const raiz = path.resolve(__dirname, '../..');
const app = fs.readFileSync(path.join(raiz, 'src/App.jsx'), 'utf8');
const estilos = fs.readFileSync(path.join(raiz, 'src/index.css'), 'utf8');
const calendario = fs.readFileSync(path.join(raiz, 'src/components/ReservationCalendar.jsx'), 'utf8');

test('mantiene calendario e inventario unidos en Reservas y Aulas', () => {
  assert.match(app, /Reservas y Aulas/);
  assert.match(app, /Calendario y Reserva/);
  assert.match(app, /Inventario de Aulas/);
  assert.doesNotMatch(app, /Reservas y aulas/);
  assert.doesNotMatch(app, /\["aulas", "Aulas",/);
});

test('incluye una salida PDF limpia para cada lista administrativa', () => {
  assert.match(app, /Guardar lista en PDF/);
  assert.match(app, /className="print-only print-list-title"/);
  assert.match(estilos, /@media print/);
  assert.match(estilos, /\.print-hidden/);
});

test('mantiene aislado el menú lateral para que no vuelva a tapar el calendario', () => {
  assert.match(estilos, /\.app-shell > aside/);
  assert.doesNotMatch(estilos, /\.app-shell aside\s*\{/);
  assert.match(calendario, /<section className="panel booking-summary">/);
  assert.doesNotMatch(calendario, /<aside className="panel booking-summary">/);
});

test('evita desplazamiento horizontal global en pantallas medianas', () => {
  assert.match(estilos, /\.content\s*\{[^}]*min-width:\s*0/s);
  assert.match(estilos, /\.content\s*\{[^}]*overflow-x:\s*hidden/s);
  assert.match(estilos, /\.page-heading\s*\{[^}]*flex-wrap:\s*wrap/s);
});

test('conserva ortografía institucional y estilo oración', () => {
  assert.match(app, /descripcion: "Descripción"/);
  assert.match(app, /telefono: "Teléfono"/);
  assert.match(app, /correo: "Correo institucional"/);
  assert.match(app, /registro encontrado/);
  assert.doesNotMatch(app, /Gestión institucional de aulas\.<\/h1>/);
});

test('muestra selectores guiados y las tres jornadas oficiales', () => {
  assert.match(calendario, /HORAS_INICIO\.map/);
  assert.match(calendario, /obtenerHorasFin\(horaInicio\)/);
  assert.match(calendario, /Jornadas:/);
  assert.match(app, /08:00–11:30 · 13:00–17:00 · 18:00–21:30/);
});

test('expone en la interfaz los requisitos que antes estaban solo en la API', () => {
  assert.match(app, /Recuperar contraseña/);
  assert.match(app, /Configuración Institucional/);
  assert.match(app, /Catálogo de Equipamiento/);
  assert.match(app, /Ocupación por período/);
  assert.match(app, /Historial de préstamos/);
  assert.match(app, /Notificaciones/);
  assert.match(app, /Capacidad mínima/);
  assert.match(app, /Filtrar por equipamiento/);
});
