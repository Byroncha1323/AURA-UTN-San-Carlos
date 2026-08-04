/**
 * @file config.js
 * @description Módulo de validación de configuración del entorno para AURA.
 * Garantiza que antes de iniciar el servicio Express se hayan cargado todos los secretos
 * obligatorios (JWT_SECRET, credenciales de SQL Server o bandera DEMO_MODE), previniendo
 * arranques inseguros o desconfigurados.
 */
const REQUERIDAS_BD = ['DB_SERVER', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];

/**
 * Detiene el arranque del servidor si faltan secretos o datos de configuración esenciales.
 * @param {Object} [env=process.env] - Objeto de variables de entorno.
 * @throws {Error} Si alguna variable no cumple los requisitos de seguridad.
 */
const validarConfiguracion = (env = process.env) => {
  // Se acumulan todos los problemas para corregirlos en un solo intento.
  const errores = [];
  const esDemo = env.DEMO_MODE === 'true';
  const esProduccion = env.NODE_ENV === 'production';

  // Producción exige un secreto más largo que el entorno de desarrollo.
  if (!env.JWT_SECRET || env.JWT_SECRET.length < (esProduccion ? 32 : 20)) {
    errores.push(`JWT_SECRET debe tener al menos ${esProduccion ? 32 : 20} caracteres`);
  }

  // El modo demo vive en memoria; el modo real sí necesita credenciales de SQL.
  if (!esDemo) {
    for (const clave of REQUERIDAS_BD) {
      if (!env[clave]) errores.push(`${clave} es obligatorio`);
    }
  }

  if (esProduccion && String(env.CORS_ORIGINS || '').split(',').includes('*')) {
    errores.push('CORS_ORIGINS no puede utilizar * en producción');
  }

  if (errores.length) {
    throw new Error(`Configuración inválida: ${errores.join('; ')}`);
  }
};

module.exports = { validarConfiguracion };
