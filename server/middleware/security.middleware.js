/**
 * @file security.middleware.js
 * @description Middleware de seguridad física y lógica para el servidor Express de AURA.
 * Implementa saneamiento defensivo contra caracteres nulos (Null Byte Injection), desinfección
 * de Prototype Pollution, y límite de tasa de solicitudes (Rate Limiting) contra ataques de fuerza bruta.
 */
const intentos = new Map();
const VENTANA_INTENTOS_MS = 15 * 60 * 1000;
const MAX_INTENTOS = 10;


// Recorre objetos y arreglos para quitar espacios sobrantes de toda cadena recibida.
const limpiarCadenas = (valor, profundidad = 0) => {
  if (profundidad > 20) throw new Error('La entrada supera la profundidad permitida');
  if (typeof valor === 'string') return valor.replace(/\0/g, '').trim();
  if (Array.isArray(valor)) return valor.map((item) => limpiarCadenas(item, profundidad + 1));
  if (valor && typeof valor === 'object') {
    for (const clave of Object.keys(valor)) {
      if (['__proto__', 'prototype', 'constructor'].includes(clave)) {
        delete valor[clave];
      } else {
        valor[clave] = limpiarCadenas(valor[clave], profundidad + 1);
      }
    }
  }
  return valor;
};

// Normaliza parámetros, consulta y cuerpo antes de que lleguen al controlador.
const normalizarEntrada = (req, res, next) => {
  try {
    req.body = limpiarCadenas(req.body);
    req.query = limpiarCadenas(req.query);
    next();
  } catch {
    res.status(422).json({ mensaje: 'La estructura enviada no es válida' });
  }
};

// Limita intentos por IP durante quince minutos para frenar fuerza bruta básica.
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

// Borra el contador de una IP inmediatamente después de un acceso correcto.
const registrarLoginExitoso = (req) => {
  intentos.delete(req.ip);
};

module.exports = { normalizarEntrada, limitarLogin, registrarLoginExitoso };
