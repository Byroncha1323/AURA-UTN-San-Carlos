/**
 * Pruebas unitarias de validacin.
 *
 * Cada caso comprueba una regla pequea y aislada; por eso, si falla, se puede
 * localizar con facilidad si el problema est en correo, contrasea, fecha,
 * horario, texto o identificadores.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  correoInstitucional,
  contrasenaSegura,
  fechaNoPasada,
  rangoInstitucionalValido,
  rangoHorarioValido,
  rangosSeTraslapan,
  enteroPositivo,
  textoEntre
} = require('../utils/validation');

test('acepta únicamente correos institucionales de la UTN', () => {
  assert.equal(correoInstitucional('persona@utn.ac.cr'), true);
  assert.equal(correoInstitucional('persona@gmail.com'), false);
  assert.equal(correoInstitucional('texto-invalido'), false);
});

// Cada registro debe caber en una jornada y nunca atravesar almuerzo o recesos.
test('aplica las tres jornadas institucionales de San Carlos', () => {
  assert.equal(rangoInstitucionalValido('08:00', '11:30'), true);
  assert.equal(rangoInstitucionalValido('13:00', '17:00'), true);
  assert.equal(rangoInstitucionalValido('18:00', '21:30'), true);
  assert.equal(rangoInstitucionalValido('11:00', '13:30'), false);
  assert.equal(rangoInstitucionalValido('17:00', '20:00'), false);
  assert.equal(rangoInstitucionalValido('07:30', '08:30'), false);
  assert.equal(rangoInstitucionalValido('21:00', '22:00'), false);
});

// Una contraseña institucional debe resistir intentos simples de adivinación.
test('exige contraseña robusta', () => {
  assert.equal(contrasenaSegura('AdminUTN#2026'), true);
  assert.equal(contrasenaSegura('debil123'), false);
  assert.equal(contrasenaSegura('SIN-MINUSCULAS-2026'), false);
});

// Los intervalos consecutivos son válidos; los invertidos o superpuestos no lo son.
test('rechaza rangos de horario invertidos o iguales', () => {
  assert.equal(rangoHorarioValido('08:00', '10:00'), true);
  assert.equal(rangoHorarioValido('10:00', '08:00'), false);
  assert.equal(rangoHorarioValido('10:00', '10:00'), false);
  assert.equal(rangoHorarioValido('@@:@@', '10:00'), false);
  assert.equal(rangosSeTraslapan('08:00', '10:00', '09:00', '11:00'), true);
  assert.equal(rangosSeTraslapan('08:00', '10:00', '10:00', '11:00'), false);
});

// El texto visible es permitido, pero se bloquean controles y tamaños abusivos.
test('acepta símbolos visibles y rechaza tipos, controles y tamaños peligrosos', () => {
  assert.equal(textoEntre('@AULA "301" - reunión ñ 😀', 10, 500), true);
  assert.equal(textoEntre('<script>alert("x")</script> reunión', 10, 500), true);
  assert.equal(textoEntre(12345, 1, 500), false);
  assert.equal(textoEntre({ texto: 'hola' }, 1, 500), false);
  assert.equal(textoEntre(`texto válido\u0007`, 1, 500), false);
  assert.equal(textoEntre('A'.repeat(501), 10, 500), false);
});

// Las claves foráneas y cantidades nunca aceptan cero, decimales ni negativos.
test('valida identificadores y cantidades positivas', () => {
  assert.equal(enteroPositivo(1), true);
  assert.equal(enteroPositivo('15'), true);
  assert.equal(enteroPositivo(0), false);
  assert.equal(enteroPositivo('1.5'), false);
});

// Una fecha debe existir realmente y no representar un día que ya terminó.
test('rechaza fechas pasadas y formatos imposibles', () => {
  assert.equal(fechaNoPasada('2020-01-01'), false);
  assert.equal(fechaNoPasada('2026-02-30'), false);
  assert.equal(fechaNoPasada('2099-12-31'), true);
});
