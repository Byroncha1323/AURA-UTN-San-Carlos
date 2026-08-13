/**
 * Pruebas de las funciones puras usadas por React.
 *
 * Se ejecutan fuera del navegador para comprobar rpidamente fechas, horarios,
 * cruces y rendimiento sin tener que montar toda la interfaz.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

let calendario;
test.before(async () => {
  calendario = await import('../../src/utils/calendar.js');
});

test('maneja fechas y horas deformadas sin lanzar excepciones', () => {
  const entradas = [null, undefined, 123, {}, [], '', '@@@', '2026-02-30', '<script>'];
  for (const entrada of entradas) {
    assert.doesNotThrow(() => calendario.crearFecha(entrada));
    assert.doesNotThrow(() => calendario.describirFecha(entrada));
    assert.doesNotThrow(() => calendario.obtenerEstadoFecha({ iso: entrada, cierres: [], hoyISO: '2026-08-01' }));
  }
  assert.equal(calendario.horarioValido('@@:@@', '10:00'), false);
  assert.equal(calendario.horarioValido('10:00', '08:00'), false);
});

test('filtra conflictos y tolera colecciones con datos dañados', () => {
  const aulas = [{ id_aula: 1, edificio: 'Eco Campus' }, null, '@@@'];
  const resultado = calendario.filtrarAulasDisponibles({
    aulas,
    asignaciones: [{ id_aula: 1, estado: 'activa', dia_semana: 'Lunes', hora_inicio: '08:00', hora_fin: '10:00' }],
    prestamos: [null, '<script>'],
    fecha: '2026-08-10',
    horaInicio: '09:00',
    horaFin: '11:00',
    sede: 'todas',
  });
  assert.deepEqual(resultado, []);
});

test('procesa miles de aulas sin recursión ni bloqueo lógico', () => {
  const aulas = Array.from({ length: 5000 }, (_, index) => ({ id_aula: index + 1, edificio: 'Eco Campus' }));
  const resultado = calendario.filtrarAulasDisponibles({
    aulas,
    fecha: '2026-08-11',
    horaInicio: '08:00',
    horaFin: '10:00',
    sede: 'todas',
  });
  assert.equal(resultado.length, 5000);
});

// Comprueba los límites exactos para evitar errores de “un minuto” en producción.
test('acepta límites horarios y no confunde intervalos consecutivos', () => {
  assert.equal(calendario.horarioValido('00:00', '23:59'), true);
  assert.equal(calendario.horarioValido('24:00', '24:01'), false);
  assert.equal(calendario.seTraslapa('08:00', '10:00', '10:00', '12:00'), false);
  assert.equal(calendario.seTraslapa('08:00', '10:01', '10:00', '12:00'), true);
});

// El selector guiado ofrece medias horas y limita el final al bloque elegido.
test('genera opciones solamente dentro de las jornadas institucionales', () => {
  assert.equal(calendario.horarioInstitucionalValido('08:00', '11:30'), true);
  assert.equal(calendario.horarioInstitucionalValido('13:00', '17:00'), true);
  assert.equal(calendario.horarioInstitucionalValido('18:00', '21:30'), true);
  assert.equal(calendario.horarioInstitucionalValido('11:00', '13:30'), false);
  assert.equal(calendario.HORAS_INICIO.length, 22);
  assert.deepEqual(calendario.obtenerHorasFin('11:00'), ['11:30']);
  assert.deepEqual(calendario.obtenerHorasFin('17:00'), []);
});

// Valida que un cierre institucional incluya tanto su primer como su último día.
test('incluye ambos extremos de un cierre institucional', () => {
  const cierre = { inicio: '2026-12-21', fin: '2027-01-10' };
  assert.equal(calendario.enRango('2026-12-21', cierre), true);
  assert.equal(calendario.enRango('2027-01-10', cierre), true);
  assert.equal(calendario.enRango('2027-01-11', cierre), false);
});

// Revisa filtros administrativos sin alterar el arreglo original recibido desde la API.
test('respeta sede y estado sin modificar el inventario original', () => {
  const aulas = [
    { id_aula: 1, edificio: 'Eco Campus', estado: 'disponible' },
    { id_aula: 2, edificio: 'Lourdes', estado: 'disponible' },
    { id_aula: 3, edificio: 'Eco Campus', estado: 'inactiva' },
  ];
  const copia = structuredClone(aulas);
  const resultado = calendario.filtrarAulasDisponibles({
    aulas,
    fecha: '2026-08-11',
    horaInicio: '08:00',
    horaFin: '10:00',
    sede: 'Eco Campus',
  });
  assert.deepEqual(resultado.map((aula) => aula.id_aula), [1]);
  assert.deepEqual(aulas, copia);
});
