/**
 * @file validation.js
 * @description Módulo de validaciones defensivas institucionales para AURA.
 * Reutiliza expresiones regulares y funciones auxiliares para validar correos @utn.ac.cr,
 * contraseñas seguras, nombres de usuario, formatos ISO de fecha, horas de 24 horas,
 * jornadas de la Sede San Carlos y saneamiento de caracteres de control peligrosos.
 */
const EMAIL_INSTITUCIONAL = /^[a-z0-9._%+-]+@utn\.ac\.cr$/i;
const NOMBRE = /^[\p{L}][\p{L}\s.'-]{1,99}$/u;
const HORA = /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

// Revisa códigos de control sin depender de una expresión regular difícil de leer.
const contieneControlesPeligrosos = (valor) => [...valor].some((caracter) => {
  const codigo = caracter.charCodeAt(0);
  return codigo <= 8 || codigo === 11 || codigo === 12 || (codigo >= 14 && codigo <= 31) || codigo === 127;
});

// Recorta espacios únicamente cuando el dato recibido es texto.
const texto = (valor) => typeof valor === 'string' ? valor.trim() : valor;
// Acepta símbolos normales (@, comillas, tildes, emojis) pero limita tamaño y controles invisibles.
const textoEntre = (valor, minimo, maximo) =>
  typeof valor === 'string'
  && valor.trim().length >= minimo
  && valor.trim().length <= maximo
  && !contieneControlesPeligrosos(valor);
// Acepta identificadores y cantidades enteras mayores que cero.
const enteroPositivo = (valor) => Number.isInteger(Number(valor)) && Number(valor) > 0;
// Restringe cuentas al dominio oficial de la Universidad Técnica Nacional.
const correoInstitucional = (valor) => typeof valor === 'string' && EMAIL_INSTITUCIONAL.test(valor.trim());
// Permite letras, espacios y signos habituales en nombres reales.
const nombreHumano = (valor) => typeof valor === 'string' && NOMBRE.test(valor.trim());
// Comprueba formato y también que JavaScript pueda reconstruir el mismo día.
const fechaValida = (valor) => {
  if (typeof valor !== 'string' || !FECHA.test(valor)) return false;
  const fecha = new Date(`${valor}T00:00:00`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
};
// Valida una hora de 00:00 a 23:59, con segundos opcionales.
const horaValida = (valor) => typeof valor === 'string' && HORA.test(valor);
// Convierte HH:MM a minutos para poder comparar horarios fácilmente.
const minutos = (hora) => {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
};
// Un rango es válido solo cuando ambas horas existen y el final es posterior.
const rangoHorarioValido = (inicio, fin) =>
  horaValida(inicio) && horaValida(fin) && minutos(fin) > minutos(inicio);
// Límites oficiales de las tres jornadas de la Sede San Carlos, expresados en minutos.
const JORNADAS_INSTITUCIONALES = [
  { inicio: 8 * 60, fin: 11 * 60 + 30 },
  { inicio: 13 * 60, fin: 17 * 60 },
  { inicio: 18 * 60, fin: 21 * 60 + 30 }
];
// Impide reservar durante los recesos o crear un registro que cruce dos jornadas.
const rangoInstitucionalValido = (inicio, fin) =>
  rangoHorarioValido(inicio, fin)
  && JORNADAS_INSTITUCIONALES.some((jornada) =>
    minutos(inicio) >= jornada.inicio && minutos(fin) <= jornada.fin);
// Detecta el cruce real entre dos rangos; tocarse en el borde no cuenta como choque.
const rangosSeTraslapan = (inicio, fin, otroInicio, otroFin) =>
  rangoHorarioValido(inicio, fin)
  && rangoHorarioValido(otroInicio, otroFin)
  && minutos(inicio) < minutos(otroFin)
  && minutos(fin) > minutos(otroInicio);
// Rechaza fechas anteriores al día actual del servidor.
const fechaNoPasada = (valor) => {
  if (!fechaValida(valor)) return false;
  const hoy = new Date();
  const local = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return new Date(`${valor}T00:00:00`) >= local;
};
// Exige longitud y variedad de caracteres para reducir contraseñas débiles.
const contrasenaSegura = (valor) =>
  typeof valor === 'string' &&
  valor.length >= 10 &&
  valor.length <= 72 &&
  /[a-z]/.test(valor) &&
  /[A-Z]/.test(valor) &&
  /\d/.test(valor) &&
  /[^A-Za-z0-9]/.test(valor);

// Filtra valores falsos y responde 422 con todos los errores encontrados.
const responderErrores = (res, errores) => {
  const filtrados = errores.filter(Boolean);
  if (!filtrados.length) return false;
  res.status(422).json({ mensaje: 'Revise los datos enviados', errores: filtrados });
  return true;
};

/**
 * Conserva el diagnóstico en el registro del servidor y entrega al cliente
 * únicamente un mensaje seguro, sin detalles de SQL ni de configuración.
 */
const responderErrorInterno = (res, mensaje, error) => {
  console.error(`[API] ${mensaje}:`, error);
  return res.status(500).json({ mensaje });
};

module.exports = {
  texto,
  textoEntre,
  enteroPositivo,
  correoInstitucional,
  nombreHumano,
  fechaValida,
  fechaNoPasada,
  horaValida,
  rangoHorarioValido,
  rangoInstitucionalValido,
  rangosSeTraslapan,
  contrasenaSegura,
  responderErrores,
  responderErrorInterno
};
