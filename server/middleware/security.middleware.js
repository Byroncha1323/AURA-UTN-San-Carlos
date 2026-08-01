/**
 * Defensas comunes: limpia caracteres nulos y limita intentos de autenticación
 * por dirección IP. No reemplaza la validación específica de cada formulario.
 */
const intentos = new Map();
const VENTANA_INTENTOS_MS = 15 * 60 * 1000;
const MAX_INTENTOS = 10;

const limpiarCadenas = (valor) => {
  if (typeof valor === 'string') return valor.replace(/\0/g, '').trim();
  if (Array.isArray(valor)) return valor.map(limpiarCadenas);
  if (valor && typeof valor === 'object') {
    for (const clave of Object.keys(valor)) valor[clave] = limpiarCadenas(valor[clave]);
  }
  return valor;
};

const normalizarEntrada = (req, _res, next) => {
  req.body = limpiarCadenas(req.body);
  req.query = limpiarCadenas(req.query);
  next();
};

const limitarLogin = (req, res, next) => {
  const clave = req.ip;
  const ahora = Date.now();
  const registro = intentos.get(clave) || { cantidad: 0, desde: ahora };
  if (ahora - registro.desde > VENTANA_INTENTOS_MS) {
    registro.cantidad = 0;
    registro.desde = ahora;
  }
  registro.cantidad += 1;
  intentos.set(clave, registro);
  if (registro.cantidad > MAX_INTENTOS) {
    res.set('Retry-After', '900');
    return res.status(429).json({ mensaje: 'Demasiados intentos. Intente nuevamente en 15 minutos.' });
  }
  next();
};

const registrarLoginExitoso = (req) => {
  intentos.delete(req.ip);
};

module.exports = { normalizarEntrada, limitarLogin, registrarLoginExitoso };
