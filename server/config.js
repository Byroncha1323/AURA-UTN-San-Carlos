/**
 * Configuracin y reglas de arranque.
 *
 * El servidor puede ejecutarse en demo, pero cuando se conecta a SQL Server
 * exige variables completas y secretos seguros. Fallar temprano evita iniciar
 * una API que parezca funcionar mientras guarda datos de forma incorrecta.
 */
const REQUERIDAS_BD = ['DB_SERVER', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];

/**
 * Detiene el arranque cuando faltan secretos o datos esenciales. Así se evita
 * publicar una API aparentemente disponible pero sin controles operativos.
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
