const REQUERIDAS_BD = ['DB_SERVER', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];

/**
 * Detiene el arranque cuando faltan secretos o datos esenciales. Así se evita
 * publicar una API aparentemente disponible pero sin controles operativos.
 */
const validarConfiguracion = (env = process.env) => {
  const errores = [];
  const esDemo = env.DEMO_MODE === 'true';
  const esProduccion = env.NODE_ENV === 'production';

  if (!env.JWT_SECRET || env.JWT_SECRET.length < (esProduccion ? 32 : 20)) {
    errores.push(`JWT_SECRET debe tener al menos ${esProduccion ? 32 : 20} caracteres`);
  }

  if (esDemo) {
    if (!/^[^\s@]+@utn\.ac\.cr$/i.test(env.DEMO_ADMIN_EMAIL || '')) {
      errores.push('DEMO_ADMIN_EMAIL debe ser un correo institucional');
    }
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,72}$/.test(env.DEMO_ADMIN_PASSWORD || '')) {
      errores.push('DEMO_ADMIN_PASSWORD debe ser una contraseña robusta');
    }
  }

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
