const test = require('node:test');
const assert = require('node:assert/strict');
const {
  correoInstitucional,
  contrasenaSegura,
  fechaNoPasada,
  rangoHorarioValido,
  enteroPositivo
} = require('../utils/validation');

test('acepta únicamente correos institucionales de la UTN', () => {
  assert.equal(correoInstitucional('persona@utn.ac.cr'), true);
  assert.equal(correoInstitucional('persona@gmail.com'), false);
  assert.equal(correoInstitucional('texto-invalido'), false);
});

test('exige contraseña robusta', () => {
  assert.equal(contrasenaSegura('PruebaSegura#2042'), true);
  assert.equal(contrasenaSegura('debil123'), false);
  assert.equal(contrasenaSegura('SIN-MINUSCULAS-2026'), false);
});

test('rechaza rangos de horario invertidos o iguales', () => {
  assert.equal(rangoHorarioValido('08:00', '10:00'), true);
  assert.equal(rangoHorarioValido('10:00', '08:00'), false);
  assert.equal(rangoHorarioValido('10:00', '10:00'), false);
});

test('valida identificadores y cantidades positivas', () => {
  assert.equal(enteroPositivo(1), true);
  assert.equal(enteroPositivo('15'), true);
  assert.equal(enteroPositivo(0), false);
  assert.equal(enteroPositivo('1.5'), false);
});

test('rechaza fechas pasadas y formatos imposibles', () => {
  assert.equal(fechaNoPasada('2020-01-01'), false);
  assert.equal(fechaNoPasada('2026-02-30'), false);
  assert.equal(fechaNoPasada('2099-12-31'), true);
});
