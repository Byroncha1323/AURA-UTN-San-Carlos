/**
 * @file calendario-institucional.js
 * @description Módulo del dominio de negocio para el Calendario Institucional UTN 2026 V.3.
 * Centraliza los feriados oficiales, cierres de cuatrimestre, Semana Santa, fin de año, y
 * períodos lectivos de la UTN Sede San Carlos, garantizando que ni la API ni el navegador
 * permitan reservar en días no lectivos.
 */
const CIERRES = [
  { inicio: '2026-01-01', fin: '2026-01-01', nombre: 'Año Nuevo' },
  { inicio: '2026-03-30', fin: '2026-04-05', nombre: 'Cierre institucional por Semana Santa' },
  { inicio: '2026-04-11', fin: '2026-04-11', nombre: 'Día de Juan Santamaría' },
  { inicio: '2026-05-01', fin: '2026-05-01', nombre: 'Día del Trabajador' },
  { inicio: '2026-07-06', fin: '2026-07-12', nombre: 'Cierre institucional de medio año' },
  { inicio: '2026-07-25', fin: '2026-07-25', nombre: 'Anexión de Guanacaste' },
  { inicio: '2026-08-02', fin: '2026-08-02', nombre: 'Día de la Virgen de los Ángeles' },
  { inicio: '2026-08-15', fin: '2026-08-15', nombre: 'Día de la Madre' },
  { inicio: '2026-08-31', fin: '2026-08-31', nombre: 'Día de la Persona Negra y la Cultura Afrocostarricense' },
  { inicio: '2026-09-15', fin: '2026-09-15', nombre: 'Día de la Independencia' },
  { inicio: '2026-12-01', fin: '2026-12-01', nombre: 'Día de la Abolición del Ejército' },
  { inicio: '2026-12-21', fin: '2027-01-03', nombre: 'Cierre institucional de fin de año' }
];

const PERIODOS = [
  { nombre: 'I Cuatrimestre 2026', inicio: '2026-01-19', fin: '2026-05-17' },
  { nombre: 'II Cuatrimestre 2026', inicio: '2026-05-18', fin: '2026-09-13' },
  { nombre: 'III Cuatrimestre 2026', inicio: '2026-09-14', fin: '2026-12-18' }
];
const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

// Rechaza textos parecidos a fecha que JavaScript normalizaría a otro día.
const fechaValida = (fecha) => {
  if (typeof fecha !== 'string' || !FORMATO_FECHA.test(fecha)) return false;
  const [year, month, day] = fecha.split('-').map(Number);
  const construida = new Date(year, month - 1, day);
  return construida.getFullYear() === year
    && construida.getMonth() === month - 1
    && construida.getDate() === day;
};

// Localiza el cierre cuyo rango contiene la fecha consultada.
const buscarCierre = (fecha) =>
  CIERRES.find(({ inicio, fin }) => fecha >= inicio && fecha <= fin) || null;

// Indica a qué cuatrimestre pertenece una fecha, si corresponde.
const buscarPeriodo = (fecha) =>
  PERIODOS.find(({ inicio, fin }) => fecha >= inicio && fecha <= fin) || null;

// Crea la fecha en hora local para identificar correctamente los domingos.
const esDomingo = (fecha) => {
  const [year, month, day] = String(fecha).split('-').map(Number);
  return Number.isInteger(year) && new Date(year, month - 1, day).getDay() === 0;
};

// Devuelve una respuesta única para la interfaz y para las validaciones del API.
const evaluarFecha = (fecha) => {
  if (!fechaValida(fecha)) return { disponible: false, motivo: 'Fecha inválida', periodo: null };
  const cierre = buscarCierre(fecha);
  if (cierre) return { disponible: false, motivo: cierre.nombre, periodo: buscarPeriodo(fecha)?.nombre || null };
  if (esDomingo(fecha)) return { disponible: false, motivo: 'Domingo no laborable', periodo: buscarPeriodo(fecha)?.nombre || null };
  return { disponible: true, motivo: null, periodo: buscarPeriodo(fecha)?.nombre || null };
};

// Entrega una copia serializable de la fuente oficial para el frontend.
const obtenerCalendario = () => ({
  version: 'V.3',
  acuerdo: 'Acuerdo CU 21-14-2026',
  sede: 'UTN Sede San Carlos',
  cierres: CIERRES,
  periodos: PERIODOS
});

module.exports = { evaluarFecha, obtenerCalendario };
