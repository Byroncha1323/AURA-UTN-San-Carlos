import { useEffect, useMemo, useRef, useState } from "react";
import api from "../api/api";
import {
  describirFecha,
  describirHoraInicio,
  enRango,
  fechaISO,
  filtrarAulasDisponibles,
  horarioInstitucionalValido,
  HORAS_INICIO,
  JORNADAS,
  obtenerHorasFin,
  obtenerEstadoFecha,
  sugerirHoraFin,
} from "../utils/calendar";

// Textos fijos usados para construir el calendario sin depender del idioma del equipo.
const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];

/**
 * Componente interactivo de calendario de reservaciones de AURA.
 * Permite seleccionar fechas, evaluar jornadas institucionales, consultar disponibilidad
 * en tiempo real de aulas por sede y enviar solicitudes de préstamo puntuales.
 * 
 * @param {Object} props - Propiedades del componente React.
 * @param {Function} [props.onCreated] - Callback ejecutado tras crear exitosamente una reserva.
 * @returns {JSX.Element} Vista del calendario de reservaciones y formulario de solicitud.
 */
export default function ReservationCalendar({ onCreated }) {
  // Estado de selección: mes, día, horario, sede, aula y motivo de la solicitud.
  const hoy = useMemo(() => new Date(), []);
  const hoyISO = fechaISO(hoy);
  const [cursor, setCursor] = useState(new Date(hoy.getFullYear(), hoy.getMonth(), 1));
  const [fecha, setFecha] = useState("");
  const [horaInicio, setHoraInicio] = useState("08:00");
  const [horaFin, setHoraFin] = useState("10:00");
  const [sede, setSede] = useState("todas");
  const [aulaId, setAulaId] = useState("");
  const [motivo, setMotivo] = useState("");
  const [datos, setDatos] = useState({ aulas: [], asignaciones: [], prestamos: [] });
  const [institucional, setInstitucional] = useState({ cierres: [], periodos: [] });
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [limiteAulas, setLimiteAulas] = useState(12);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [erroresCampos, setErroresCampos] = useState({});
  const envioEnCurso = useRef(false);

  // Descarga en paralelo inventario, ocupaciones y reglas institucionales.
  const cargar = async () => {
    setCargando(true);
    setError("");
    try {
      const [aulas, asignaciones, prestamos, calendario] = await Promise.all([
        api.get("/aulas"),
        api.get("/asignaciones"),
        api.get("/prestamos"),
        api.get("/calendario/institucional"),
      ]);
      setDatos({
        aulas: aulas.data || [],
        asignaciones: asignaciones.data || [],
        prestamos: prestamos.data || [],
      });
      setInstitucional(calendario.data || { cierres: [], periodos: [] });
    } catch (err) {
      setError(err.response?.data?.mensaje || "No fue posible cargar la disponibilidad.");
    } finally {
      setCargando(false);
    }
  };

  // La carga inicial ocurre una sola vez al abrir el módulo.
  useEffect(() => {
    cargar();
  }, []);

  // Construye las casillas del mes y agrega huecos para comenzar siempre en lunes.
  const diasMes = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const total = new Date(year, month + 1, 0).getDate();
    const relleno = (new Date(year, month, 1).getDay() + 6) % 7;
    return [
      ...Array.from({ length: relleno }, () => null),
      ...Array.from({ length: total }, (_, index) => new Date(year, month, index + 1)),
    ];
  }, [cursor]);

  // Explica por qué un día puede o no seleccionarse en la interfaz.
  const estadoFecha = (iso) => {
    return obtenerEstadoFecha({ iso, cierres: institucional.cierres, hoyISO });
  };

  const periodoActual = institucional.periodos.find((item) => fecha && enRango(fecha, item));
  const fechaSeleccionada = fecha ? estadoFecha(fecha) : null;
  const fechaBloqueada = Boolean(fechaSeleccionada?.bloqueada);
  const horarioValido = horarioInstitucionalValido(horaInicio, horaFin);

  // El filtro de sedes se genera desde los datos reales, sin valores escritos a mano.
  const sedes = useMemo(
    () => [...new Set(datos.aulas.map((aula) => aula.edificio).filter(Boolean))].sort(),
    [datos.aulas],
  );

  // Elimina espacios ocupados por asignaciones permanentes o préstamos temporales.
  const aulasDisponibles = useMemo(() => filtrarAulasDisponibles({
    aulas: datos.aulas,
    asignaciones: datos.asignaciones,
    prestamos: datos.prestamos,
    fecha,
    horaInicio,
    horaFin,
    sede,
    fechaBloqueada,
  }), [datos.aulas, datos.asignaciones, datos.prestamos, fecha, fechaBloqueada, horaFin, horaInicio, sede]);

  // Renderiza pocas tarjetas inicialmente para mantener fluidez incluso en equipos modestos.
  const aulasVisibles = aulasDisponibles.slice(0, limiteAulas);

  const aulaSeleccionada = datos.aulas.find((aula) => Number(aula.id_aula) === Number(aulaId));

  // Si cambia fecha, hora o sede y el aula deja de servir, se limpia la selección.
  useEffect(() => {
    if (aulaId && !aulasDisponibles.some((aula) => Number(aula.id_aula) === Number(aulaId))) {
      setAulaId("");
    }
  }, [aulaId, aulasDisponibles]);

  // Al cambiar criterios se vuelve al primer bloque para evitar listas innecesariamente largas.
  useEffect(() => {
    setLimiteAulas(12);
  }, [fecha, horaInicio, horaFin, sede]);

  // delta vale -1 para retroceder y 1 para avanzar un mes.
  const cambiarMes = (delta) => {
    setCursor((actual) => new Date(actual.getFullYear(), actual.getMonth() + delta, 1));
  };

  // Al cambiar el inicio conserva el final si sirve; de lo contrario propone uno de la misma jornada.
  const cambiarHoraInicio = (nuevaHora) => {
    const finalesPermitidos = obtenerHorasFin(nuevaHora);
    setHoraInicio(nuevaHora);
    setErroresCampos((actual) => ({ ...actual, horario: "" }));
    if (!finalesPermitidos.includes(horaFin)) setHoraFin(sugerirHoraFin(nuevaHora));
  };

  // Reúne mensajes específicos para que cada paso explique exactamente qué falta.
  const validarReservaVisible = () => {
    const errores = {};
    if (!fecha || fechaSeleccionada?.bloqueada) errores.fecha = "Elija en el calendario una fecha disponible; no se permiten cierres, domingos ni días pasados.";
    if (!horarioValido) errores.horario = "Seleccione inicio y final dentro de una sola jornada: 08:00–11:30, 13:00–17:00 o 18:00–21:30.";
    if (!aulaId) errores.aula = "Seleccione una de las aulas libres que aparecen en la lista.";
    const motivoLimpio = motivo.trim();
    if (motivoLimpio.length < 10 || motivoLimpio.length > 500) errores.motivo = "Escriba entre 10 y 500 caracteres e indique la actividad, curso o propósito.";
    else if ([...motivoLimpio].some((character) => {
      const code = character.charCodeAt(0);
      return ((code < 32 && ![9, 10, 13].includes(code)) || code === 127 || "<>{}".includes(character));
    })) errores.motivo = "No use <, >, {, } ni caracteres de control; puede usar letras, números y puntuación normal.";
    return errores;
  };

  // Última barrera del navegador antes de enviar la solicitud al servidor.
  const reservar = async (event) => {
    event.preventDefault();
    if (envioEnCurso.current) return;
    setError("");
    setMensaje("");
    const errores = validarReservaVisible();
    setErroresCampos(errores);
    if (Object.keys(errores).length) {
      setError("Revise los mensajes indicados encima de cada dato antes de enviar.");
      return;
    }

    envioEnCurso.current = true;
    setEnviando(true);
    try {
      await api.post("/prestamos", {
        id_aula: Number(aulaId),
        fecha_uso: fecha,
        hora_inicio: horaInicio,
        hora_fin: horaFin,
        motivo: motivo.trim(),
      });
      setMensaje("Solicitud enviada. Coordinación revisará la reserva.");
      setAulaId("");
      setMotivo("");
      setErroresCampos({});
      await cargar();
      onCreated?.();
    } catch (err) {
      setError(err.response?.data?.mensaje || "No fue posible registrar la reserva.");
    } finally {
      envioEnCurso.current = false;
      setEnviando(false);
    }
  };

  const mesMinimo = cursor.getFullYear() === hoy.getFullYear() && cursor.getMonth() <= hoy.getMonth();
  const mesMaximo = cursor.getFullYear() >= 2026 && cursor.getMonth() >= 11;

  return (
    <>
      {/* ENCABEZADO: explica el objetivo y muestra la versión oficial utilizada. */}
      <div className="page-heading calendar-heading">
        <div>
          <p className="eyebrow">Reservas de espacios</p>
          <h1>Calendario</h1>
          <p className="muted">Elija el día, revise la disponibilidad y solicite un aula en pocos pasos.</p>
        </div>
        <span className="calendar-source">UTN 2026 · {institucional.version || "V.3"}</span>
      </div>

      {/* FORMULARIO COMPLETO: los cuatro pasos se envían como una sola solicitud. */}
      <form className="booking-layout" onSubmit={reservar} noValidate>
        {/* PASO 1: calendario mensual. Los botones bloqueados no reciben clics. */}
        <section className="panel booking-calendar">
          <div className="booking-step"><span>1</span><div><strong>Seleccione la fecha</strong><small>Cierres y feriados ya están bloqueados.</small></div></div>
          <div className="calendar-nav">
            <button type="button" onClick={() => cambiarMes(-1)} disabled={mesMinimo} aria-label="Mes anterior">‹</button>
            <h2>{MESES[cursor.getMonth()]} {cursor.getFullYear()}</h2>
            <button type="button" onClick={() => cambiarMes(1)} disabled={mesMaximo} aria-label="Mes siguiente">›</button>
          </div>
          <div className="calendar-weekdays">{DIAS.map((dia) => <span key={dia}>{dia}</span>)}</div>
          <div className="calendar-grid">
            {diasMes.map((date, index) => {
              if (!date) return <span className="calendar-empty" key={`empty-${index}`} />;
              const iso = fechaISO(date);
              const estado = estadoFecha(iso);
              return (
                <button
                  type="button"
                  key={iso}
                  className={`${iso === fecha ? "selected" : ""} ${estado.bloqueada ? "blocked" : ""} ${iso === hoyISO ? "today" : ""}`}
                  disabled={estado.bloqueada}
                  title={estado.motivo}
                  aria-label={`${describirFecha(iso)}. ${estado.motivo}`}
                  onClick={() => { setFecha(iso); setMensaje(""); setError(""); setErroresCampos((actual) => ({ ...actual, fecha: "", aula: "" })); }}
                >
                  <span>{date.getDate()}</span>
                  {estado.bloqueada && iso >= hoyISO && <small>cerrado</small>}
                </button>
              );
            })}
          </div>
          {/* Leyenda de colores para no depender únicamente de la forma del botón. */}
          <div className="calendar-legend"><span><i className="legend-open" /> Disponible</span><span><i className="legend-closed" /> Cierre o feriado</span><span><i className="legend-selected" /> Selección</span></div>
        </section>

        {/* PASOS 2 Y 3: horario, sede y espacios filtrados sin conflictos. */}
        <section className="panel booking-options">
          <div className="booking-step"><span>2</span><div><strong>Defina su visita</strong><small>Mostraremos únicamente aulas libres.</small></div></div>
          <div className="selected-date-card">
            <span>Fecha elegida</span>
            <strong>{describirFecha(fecha)}</strong>
            <small>{fechaSeleccionada?.motivo || "Seleccione una fecha en el calendario"}</small>
            {periodoActual && <em>{periodoActual.nombre}</em>}
          </div>
          {erroresCampos.fecha && <p className="field-error" role="alert">{erroresCampos.fecha}</p>}
          <div className="booking-fields">
            {erroresCampos.horario && <p className="field-error booking-wide" role="alert">{erroresCampos.horario}</p>}
            <label>Hora de inicio<select name="hora_inicio" value={horaInicio} onChange={(event) => cambiarHoraInicio(event.target.value)} aria-invalid={Boolean(erroresCampos.horario)} required>{HORAS_INICIO.map((hora) => <option value={hora} key={hora}>{describirHoraInicio(hora)}</option>)}</select></label>
            <label>Hora de finalización<select name="hora_fin" value={horaFin} onChange={(event) => { setHoraFin(event.target.value); setErroresCampos((actual) => ({ ...actual, horario: "" })); }} aria-invalid={Boolean(erroresCampos.horario)} required>{obtenerHorasFin(horaInicio).map((hora) => <option value={hora} key={hora}>{hora}</option>)}</select></label>
            <p className="schedule-help booking-wide">Jornadas: {JORNADAS.map((jornada) => `${jornada.inicio}–${jornada.fin}`).join(" · ")}</p>
            <label className="booking-wide">Sede<select value={sede} onChange={(event) => setSede(event.target.value)}><option value="todas">Todas las sedes</option>{sedes.map((item) => <option key={item}>{item}</option>)}</select></label>
          </div>
          {!horarioValido && !erroresCampos.horario && <p className="field-error">Seleccione un horario completo dentro de una sola jornada.</p>}

          <div className="booking-step compact"><span>3</span><div><strong>Elija un espacio</strong><small>{fecha && horarioValido ? `${aulasDisponibles.length} opciones disponibles` : "Complete fecha y horario"}</small></div></div>
          {erroresCampos.aula && <p className="field-error" role="alert">{erroresCampos.aula}</p>}
          <div className="room-list">
            {cargando ? <p className="booking-placeholder">Consultando disponibilidad…</p> : aulasDisponibles.length ? aulasVisibles.map((aula) => (
              <button type="button" key={aula.id_aula} className={Number(aulaId) === Number(aula.id_aula) ? "active" : ""} onClick={() => { setAulaId(String(aula.id_aula)); setErroresCampos((actual) => ({ ...actual, aula: "" })); }}>
                <span><strong>{aula.nombre}</strong><small>{aula.edificio} · Piso {aula.piso || "—"}</small></span>
                <span className="room-meta">{aula.capacidad ? `${aula.capacidad} personas` : aula.tipo}</span>
              </button>
            )) : <p className="booking-placeholder">No hay espacios libres con esos criterios.</p>}
          </div>
          {/* La paginación visual evita dibujar las 37 aulas de una sola vez. */}
          {aulasVisibles.length < aulasDisponibles.length && (
            <button className="show-more-rooms" type="button" onClick={() => setLimiteAulas((actual) => actual + 12)}>
              Mostrar 12 espacios más
            </button>
          )}
        </section>

        {/* PASO 4: resumen final; es section para no heredar estilos del menú lateral. */}
        <section className="panel booking-summary">
          <div className="booking-step"><span>4</span><div><strong>Confirme la solicitud</strong><small>Revise antes de enviar.</small></div></div>
          <dl>
            <div><dt>Fecha</dt><dd>{describirFecha(fecha)}</dd></div>
            <div><dt>Horario</dt><dd>{horaInicio} – {horaFin}</dd></div>
            <div><dt>Espacio</dt><dd>{aulaSeleccionada ? `${aulaSeleccionada.nombre} · ${aulaSeleccionada.edificio}` : "Sin seleccionar"}</dd></div>
          </dl>
          <label>Motivo de la reserva
            {erroresCampos.motivo && <span className="field-error" role="alert">{erroresCampos.motivo}</span>}
            <textarea name="motivo" value={motivo} onChange={(event) => { setMotivo(event.target.value); setErroresCampos((actual) => ({ ...actual, motivo: "" })); }} onBlur={() => setErroresCampos(validarReservaVisible())} aria-invalid={Boolean(erroresCampos.motivo)} maxLength="500" placeholder="Ejemplo: reunión académica del curso ITI-524" required />
          </label>
          <small className="character-count">{motivo.length}/500 caracteres</small>
          <button className="primary booking-submit" disabled={enviando || cargando}>{enviando ? "Enviando…" : "Solicitar reserva"}</button>
          <p className="booking-note">La solicitud quedará pendiente hasta que Coordinación la apruebe.</p>
          {/* Mensajes dentro del flujo: nunca se usan alertas que bloqueen el navegador. */}
          {error && <div className="alert error">{error}</div>}
          {mensaje && <div className="alert success">{mensaje}</div>}
        </section>
      </form>
    </>
  );
}
