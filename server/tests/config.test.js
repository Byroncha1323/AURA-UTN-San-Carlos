/**
 * Pruebas de configuracin segura.
 *
 * Comprueban que la API rechace ambientes incompletos, secretos dbiles o
 * configuraciones de CORS demasiado abiertas antes de iniciar.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { validarConfiguracion } = require('../config');

test('acepta una configuración de demostración segura', () => {
  assert.doesNotThrow(() => validarConfiguracion({
    DEMO_MODE: 'true',
    NODE_ENV: 'development',
    JWT_SECRET: 'secreto-demostracion-con-longitud-suficiente'
  }));
});

test('exige base de datos cuando el modo demostrativo está desactivado', () => {
  assert.throws(
    () => validarConfiguracion({
      DEMO_MODE: 'false',
      NODE_ENV: 'development',
      JWT_SECRET: 'secreto-desarrollo-con-longitud-suficiente'
    }),
    /DB_SERVER es obligatorio/
  );
});

test('rechaza comodín CORS y secretos cortos en producción', () => {
  assert.throws(
    () => validarConfiguracion({
      DEMO_MODE: 'true',
      NODE_ENV: 'production',
      JWT_SECRET: 'corto',
      CORS_ORIGINS: '*'
    }),
    /JWT_SECRET debe tener al menos 32 caracteres.*CORS_ORIGINS/
  );
});
