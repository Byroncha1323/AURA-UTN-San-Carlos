/**
 * Pruebas del calendario institucional.
 *
 * Protegen la fuente de feriados, cierres, cuatrimestres y jornadas para que
 * una modificacin accidental no habilite reservas en una fecha bloqueada.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluarFecha, obtenerCalendario } = require('../domain/calendario-institucional');

test('carga la versión oficial V.3 del calendario institucional 2026', () => {
  const calendario = obtenerCalendario();
  assert.equal(calendario.version, 'V.3');
  assert.equal(calendario.acuerdo, 'Acuerdo CU 21-14-2026');
  assert.equal(calendario.periodos.length, 3);
});

test('bloquea cierres, feriados y domingos', () => {
  assert.equal(evaluarFecha('2026-07-08').disponible, false);
  assert.match(evaluarFecha('2026-07-08').motivo, /medio año/i);
  assert.equal(evaluarFecha('2026-09-15').disponible, false);
  assert.equal(evaluarFecha('2026-08-09').motivo, 'Domingo no laborable');
});

test('permite un día lectivo ordinario e identifica su cuatrimestre', () => {
  const resultado = evaluarFecha('2026-08-10');
  assert.equal(resultado.disponible, true);
  assert.equal(resultado.periodo, 'II Cuatrimestre 2026');
});
