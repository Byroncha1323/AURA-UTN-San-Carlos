// Reglas reutilizables para que todos los controladores validen de la misma forma.
const EMAIL_INSTITUCIONAL = /^[a-z0-9._%+-]+@utn\.ac\.cr$/i;
const NOMBRE = /^[\p{L}][\p{L}\s.'-]{1,99}$/u;
const HORA = /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

const texto = (valor) => typeof valor === 'string' ? valor.trim() : valor;
const enteroPositivo = (valor) => Number.isInteger(Number(valor)) && Number(valor) > 0;
const correoInstitucional = (valor) => typeof valor === 'string' && EMAIL_INSTITUCIONAL.test(valor.trim());
const nombreHumano = (valor) => typeof valor === 'string' && NOMBRE.test(valor.trim());
const fechaValida = (valor) => {
  if (typeof valor !== 'string' || !FECHA.test(valor)) return false;
  const fecha = new Date(`${valor}T00:00:00`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
};
const horaValida = (valor) => typeof valor === 'string' && HORA.test(valor);
const minutos = (hora) => {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
};
const rangoHorarioValido = (inicio, fin) =>
  horaValida(inicio) && horaValida(fin) && minutos(fin) > minutos(inicio);
const fechaNoPasada = (valor) => {
  if (!fechaValida(valor)) return false;
  const hoy = new Date();
  const local = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return new Date(`${valor}T00:00:00`) >= local;
};
const contrasenaSegura = (valor) =>
  typeof valor === 'string' &&
  valor.length >= 10 &&
  valor.length <= 72 &&
  /[a-z]/.test(valor) &&
  /[A-Z]/.test(valor) &&
  /\d/.test(valor) &&
  /[^A-Za-z0-9]/.test(valor);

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
  enteroPositivo,
  correoInstitucional,
  nombreHumano,
  fechaValida,
  fechaNoPasada,
  horaValida,
  rangoHorarioValido,
  contrasenaSegura,
  responderErrores,
  responderErrorInterno
};
