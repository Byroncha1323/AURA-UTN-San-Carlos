/** Funciones puras del calendario: pueden probarse sin abrir React ni el navegador. */

const DIAS_COMPLETOS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];
const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Jornadas oficiales indicadas para la operación de AURA en la Sede San Carlos. */
export const JORNADAS = [
  { id: "manana", nombre: "Mañana", inicio: "08:00", fin: "11:30" },
  { id: "tarde", nombre: "Tarde", inicio: "13:00", fin: "17:00" },
  { id: "noche", nombre: "Noche", inicio: "18:00", fin: "21:30" },
];

/** Convierte una fecha de JavaScript al formato YYYY-MM-DD que utiliza la API. */
export const fechaISO = (date) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

/** Crea una fecha local solo si el texto representa un día real del calendario. */
export const crearFecha = (iso) => {
  if (typeof iso !== "string" || !FECHA_ISO.test(iso)) return null;
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return fechaISO(date) === iso ? date : null;
};

/** Comprueba que una hora use formato de 24 horas, por ejemplo 08:30 o 17:00. */
export const horaValida = (hora) => typeof hora === "string" && HORA.test(hora);

/** Acepta el intervalo únicamente cuando ambas horas son válidas y el fin es posterior. */
export const horarioValido = (inicio, fin) =>
  horaValida(inicio) && horaValida(fin) && inicio < fin;

/**
 * Acepta el rango únicamente cuando comienza y termina dentro de una misma
 * jornada; así nadie puede reservar durante almuerzo o entre jornadas.
 */
export const horarioInstitucionalValido = (inicio, fin) =>
  horarioValido(inicio, fin)
  && JORNADAS.some((jornada) => inicio >= jornada.inicio && fin <= jornada.fin);

/** Suma treinta minutos a un texto HH:MM sin depender de la fecha del equipo. */
const sumarMediaHora = (hora) => {
  const [horas, minutos] = hora.split(":").map(Number);
  const total = horas * 60 + minutos + 30;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

/** Construye todos los inicios seleccionables, excluyendo el cierre de cada jornada. */
export const HORAS_INICIO = JORNADAS.flatMap((jornada) => {
  const opciones = [];
  for (let hora = jornada.inicio; hora < jornada.fin; hora = sumarMediaHora(hora)) opciones.push(hora);
  return opciones;
});

/** Devuelve finales posteriores al inicio y pertenecientes a la misma jornada. */
export const obtenerHorasFin = (inicio) => {
  const jornada = JORNADAS.find((item) => inicio >= item.inicio && inicio < item.fin);
  if (!jornada) return [];
  const opciones = [];
  for (let hora = sumarMediaHora(inicio); hora <= jornada.fin; hora = sumarMediaHora(hora)) opciones.push(hora);
  return opciones;
};

/** Sugiere dos horas de duración o, si no caben, utiliza el cierre de la jornada. */
export const sugerirHoraFin = (inicio) => {
  const opciones = obtenerHorasFin(inicio);
  return opciones[Math.min(3, opciones.length - 1)] || "";
};

/** Agrega el nombre de la jornada para que una opción de hora sea más comprensible. */
export const describirHoraInicio = (hora) => {
  const jornada = JORNADAS.find((item) => hora >= item.inicio && hora < item.fin);
  return jornada ? `${hora} · ${jornada.nombre}` : hora;
};

/** Detecta si dos intervalos ocupan al menos un minuto en común. */
export const seTraslapa = (inicio, fin, otroInicio, otroFin) => {
  const inicioB = String(otroInicio || "").slice(0, 5);
  const finB = String(otroFin || "").slice(0, 5);
  return horarioValido(inicio, fin) && horarioValido(inicioB, finB)
    && inicio < finB && fin > inicioB;
};

/** Indica si una fecha está incluida en un cierre institucional, incluyendo ambos extremos. */
export const enRango = (fecha, rango) =>
  typeof fecha === "string"
  && rango
  && typeof rango.inicio === "string"
  && typeof rango.fin === "string"
  && fecha >= rango.inicio
  && fecha <= rango.fin;

/** Produce una fecha comprensible para la persona usuaria, no para la base de datos. */
export const describirFecha = (iso) => {
  if (!iso) return "Seleccione un día";
  const date = crearFecha(iso);
  if (!date) return "Fecha inválida";
  return `${DIAS_COMPLETOS[date.getDay()]} ${date.getDate()} de ${MESES[date.getMonth()]} de ${date.getFullYear()}`;
};

/** Quita tildes para comparar nombres de días procedentes de distintas fuentes. */
export const normalizarDia = (valor) =>
  String(valor || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Resume si un día puede reservarse y entrega el motivo que verá la interfaz. */
export const obtenerEstadoFecha = ({ iso, cierres = [], hoyISO }) => {
  const date = crearFecha(iso);
  if (!date) return { bloqueada: true, motivo: "Fecha inválida" };
  if (iso < hoyISO) return { bloqueada: true, motivo: "Fecha pasada" };
  const cierre = Array.isArray(cierres) ? cierres.find((item) => enRango(iso, item)) : null;
  if (cierre) return { bloqueada: true, motivo: String(cierre.nombre || "Cierre institucional") };
  if (date.getDay() === 0) return { bloqueada: true, motivo: "Domingo no laborable" };
  return { bloqueada: false, motivo: "Disponible para solicitar" };
};

/**
 * Devuelve solo las aulas libres para la fecha, horario y sede elegidos.
 * Primero descarta datos dañados y después revisa asignaciones y préstamos.
 */
export const filtrarAulasDisponibles = ({
  aulas = [], asignaciones = [], prestamos = [], fecha, horaInicio, horaFin,
  sede = "todas", fechaBloqueada = false,
}) => {
  const date = crearFecha(fecha);
  if (!date || !horarioInstitucionalValido(horaInicio, horaFin) || fechaBloqueada) return [];
  const diaSemana = normalizarDia(DIAS_COMPLETOS[date.getDay()]);

  return (Array.isArray(aulas) ? aulas : []).filter((aula) => {
    // Un registro incompleto nunca debe romper la pantalla ni mostrarse como disponible.
    if (!aula || typeof aula !== "object") return false;
    if (sede !== "todas" && aula.edificio !== sede) return false;
    if (String(aula.estado || "disponible").toLowerCase() === "inactiva") return false;

    // Las asignaciones son ocupaciones semanales permanentes (por ejemplo, una clase).
    const tieneAsignacion = (Array.isArray(asignaciones) ? asignaciones : []).some(
      (item) => item && Number(item.id_aula) === Number(aula.id_aula)
        && String(item.estado).toLowerCase() === "activa"
        && normalizarDia(item.dia_semana) === diaSemana
        && seTraslapa(horaInicio, horaFin, item.hora_inicio, item.hora_fin),
    );

    // Los préstamos son reservas puntuales pendientes o ya aprobadas para esa fecha.
    const tienePrestamo = (Array.isArray(prestamos) ? prestamos : []).some(
      (item) => item && Number(item.id_aula) === Number(aula.id_aula)
        && String(item.fecha_uso).slice(0, 10) === fecha
        && ["pendiente", "aprobado"].includes(String(item.estado).toLowerCase())
        && seTraslapa(horaInicio, horaFin, item.hora_inicio, item.hora_fin),
    );

    return !tieneAsignacion && !tienePrestamo;
  });
};
