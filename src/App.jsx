/**
 * Interfaz principal de AURA.
 *
 * El archivo reúne el acceso, panel y módulos CRUD de la demostración. Los
 * permisos visibles mejoran la experiencia, pero la autorización definitiva
 * siempre se repite en la API para impedir que alguien la evada desde el navegador.
 */
import { useEffect, useMemo, useState } from "react";
import api from "./api/api";
import ReservationCalendar from "./components/ReservationCalendar";
import {
  describirHoraInicio,
  horarioInstitucionalValido,
  HORAS_INICIO,
  obtenerHorasFin,
  sugerirHoraFin,
} from "./utils/calendar";
import "./index.css";

// Menú central: el primer valor es la ruta interna, seguido del texto y el icono.
const modules = [
  ["dashboard", "Resumen", "▦"],
  ["calendario", "Reservas y Aulas", "▤"],
  ["asignaciones", "Asignaciones", "▣"],
  ["prestamos", "Préstamos", "↔"],
  ["notificaciones", "Notificaciones", "◎"],
  ["usuarios", "Usuarios", "♙"],
  ["reportes", "Reportes", "◫"],
  ["configuracion", "Configuración", "⚙"],
];

const labels = {
  aulas: [
    "nombre",
    "edificio",
    "piso",
    "capacidad",
    "tipo",
    "equipamiento",
    "disponibilidad",
    "detalle",
  ],
  asignaciones: [
    "nombre_grupo",
    "aula",
    "docente",
    "dia_semana",
    "hora_inicio",
    "hora_fin",
    "estado",
  ],
  prestamos: [
    "aula",
    "solicitante",
    "fecha_uso",
    "hora_inicio",
    "hora_fin",
    "motivo",
    "estado",
  ],
  usuarios: ["nombre", "apellido", "correo", "rol", "estado"],
};

// Valores iniciales compartidos al abrir o limpiar cada formulario.
const emptyForms = {
  aulas: {
    nombre: "",
    edificio: "",
    piso: "",
    capacidad: "",
    tipo: "aula",
    descripcion: "",
  },
  asignaciones: {
    id_aula: "",
    id_periodo: "",
    id_docente: "",
    nombre_grupo: "",
    dia_semana: "Lunes",
    hora_inicio: "08:00",
    hora_fin: "10:00",
    observaciones: "",
  },
  prestamos: {
    id_aula: "",
    fecha_uso: "",
    hora_inicio: "08:00",
    hora_fin: "10:00",
    motivo: "",
  },
  usuarios: {
    nombre: "",
    apellido: "",
    correo: "",
    contrasena: "",
    rol: "docente",
    telefono: "",
  },
};

// Traducciones para presentar nombres técnicos de la API en español natural.
const nombresVisibles = {
  descripcion: "Descripción",
  telefono: "Teléfono",
  correo: "Correo institucional",
  prestamos: "Préstamos",
  contrasena: "Contraseña",
  dia_semana: "Día de la semana",
  hora_inicio: "Hora de inicio",
  hora_fin: "Hora de finalización",
  fecha_uso: "Fecha de uso",
  id_aula: "Aula",
  id_periodo: "Período académico",
  id_docente: "Docente",
  id_solicitante: "Solicitante",
  nombre_grupo: "Grupo",
};

// Convierte una clave técnica como "hora_inicio" en un texto entendible.
const title = (value = "") =>
  nombresVisibles[value] ||
  value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

// Evita celdas vacías y traduce valores internos usados por la base de datos.
const display = (value, key = "") => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  // Las fechas se muestran en el orden habitual de Costa Rica: día/mes/año.
  if (key === "fecha_uso" && /^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    const [year, month, day] = String(value).split("-");
    return `${day}/${month}/${year}`;
  }

  return String(value).replace("sala_reunion", "Sala de reuniones");
};

// Quita mayúsculas y tildes para comparar búsquedas sin exigir escritura exacta.
const normalizar = (value = "") =>
  String(value)
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

// Genera AAAA-MM-DD usando la zona horaria local, sin desplazar el día por UTC.
const fechaLocal = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

// Recupera la sesión guardada. Si está dañada, limpia el navegador con seguridad.
const leerUsuarioGuardado = () => {
  try {
    return JSON.parse(localStorage.getItem("usuario") || "null");
  } catch {
    localStorage.removeItem("token");
    localStorage.removeItem("usuario");
    return null;
  }
};

// Caracteres de control, etiquetas y llaves no aportan información académica y
// suelen aparecer por error al copiar texto o durante intentos de inyección.
const contieneCaracteresNoPermitidos = (value = "") =>
  [...String(value)].some((character) => {
    const code = character.charCodeAt(0);
    const controlInvisible = (code < 32 && ![9, 10, 13].includes(code)) || code === 127;
    return controlInvisible || "<>{}".includes(character);
  });

// Devuelve mensajes por campo para colocarlos justo encima del control incorrecto.
const validarCamposFormulario = (kind, form, editing = false) => {
  const errores = {};
  const requeridos = {
    aulas: ["nombre", "edificio", "tipo"],
    asignaciones: ["id_aula", "id_periodo", "id_docente", "nombre_grupo", "dia_semana", "hora_inicio", "hora_fin"],
    prestamos: ["id_aula", "fecha_uso", "hora_inicio", "hora_fin", "motivo"],
    usuarios: ["nombre", "apellido", "correo", "rol", ...(editing ? [] : ["contrasena"])],
  }[kind] || [];

  // Primero informa los datos incompletos con el nombre visible de cada campo.
  requeridos.forEach((key) => {
    if (!String(form[key] ?? "").trim()) {
      errores[key] = `${title(key)} es obligatorio. Complete este dato antes de guardar.`;
    }
  });

  // Nombres personales: se admiten tildes, espacios, apóstrofo y guion.
  if (kind === "usuarios") {
    ["nombre", "apellido"].forEach((key) => {
      const value = String(form[key] || "").trim();
      if (value && !/^[\p{L}][\p{L}\p{M}' -]{1,79}$/u.test(value)) {
        errores[key] = `${title(key)} debe usar entre 2 y 80 letras; puede incluir espacios, apóstrofo o guion.`;
      }
    });
  }

  // Textos operativos permiten puntuación normal, pero no controles, etiquetas ni llaves.
  ["nombre", "edificio", "nombre_grupo", "descripcion", "observaciones", "motivo"].forEach((key) => {
    const value = String(form[key] || "");
    if (value && contieneCaracteresNoPermitidos(value)) {
      errores[key] = `${title(key)} no debe incluir <, >, {, } ni caracteres de control.`;
    }
  });

  if (
    kind === "usuarios" &&
    !/^[a-z0-9._%+-]+@utn\.ac\.cr$/i.test(form.correo)
  ) {
    errores.correo = "Use un correo institucional completo, por ejemplo nombre@utn.ac.cr.";
  }

  if (
    kind === "usuarios" &&
    !editing &&
    !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,72}$/.test(
      form.contrasena,
    )
  ) {
    errores.contrasena = "Use de 10 a 72 caracteres e incluya mayúscula, minúscula, número y símbolo.";
  }

  if (
    kind === "aulas" &&
    form.capacidad !== "" &&
    (!Number.isInteger(Number(form.capacidad)) ||
      Number(form.capacidad) < 1 ||
      Number(form.capacidad) > 500)
  ) {
    errores.capacidad = "Escriba un número entero entre 1 y 500; no use letras ni decimales.";
  }

  if (kind === "aulas" && form.piso !== "" && (!Number.isInteger(Number(form.piso)) || Number(form.piso) < 1 || Number(form.piso) > 20)) {
    errores.piso = "Escriba un piso entero entre 1 y 20; déjelo vacío si la fuente no lo indica.";
  }

  if (kind === "usuarios" && form.telefono && !/^[0-9 +()-]{7,20}$/.test(form.telefono)) {
    errores.telefono = "Use de 7 a 20 caracteres: números, espacios, +, paréntesis o guion.";
  }

  if (
    ["prestamos", "asignaciones"].includes(kind) &&
    !horarioInstitucionalValido(form.hora_inicio, form.hora_fin)
  ) {
    const message = "Seleccione inicio y final dentro de una sola jornada: 08:00–11:30, 13:00–17:00 o 18:00–21:30.";
    errores.hora_inicio = message;
    errores.hora_fin = message;
  }

  if (
    kind === "prestamos" &&
    form.fecha_uso < new Date().toISOString().slice(0, 10)
  ) {
    errores.fecha_uso = "Seleccione hoy o una fecha futura habilitada por el calendario institucional.";
  }

  if (kind === "prestamos" && form.motivo.trim().length < 10) {
    errores.motivo = "Explique el motivo con 10 a 500 caracteres; indique actividad, curso o propósito.";
  }

  return errores;
};

// Conserva una lista resumida para el aviso general y las pruebas existentes.
const validarFormulario = (kind, form, editing = false) =>
  [...new Set(Object.values(validarCamposFormulario(kind, form, editing)))];

/** Pantalla de acceso: envía credenciales y guarda la sesión emitida por la API. */
function Login({ onLogin }) {
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [recuperando, setRecuperando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [erroresCampos, setErroresCampos] = useState({});

  // Explica por separado el correo y la contraseña antes de llamar a la API.
  const validarAcceso = () => {
    const errores = {};
    if (!correo.trim()) errores.correo = "El correo es obligatorio. Use su cuenta institucional @utn.ac.cr.";
    else if (!/^[a-z0-9._%+-]+@utn\.ac\.cr$/i.test(correo.trim())) errores.correo = "Use un correo como nombre@utn.ac.cr; no se aceptan otros dominios.";
    if (!recuperando && !contrasena) errores.contrasena = "La contraseña es obligatoria. Escríbala exactamente como fue asignada.";
    else if (!recuperando && /^\s|\s$/.test(contrasena)) errores.contrasena = "La contraseña no debe comenzar ni terminar con espacios.";
    return errores;
  };

  // Se ejecuta al pulsar Entrar; nunca decide permisos, solo solicita el JWT.
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    const errores = validarAcceso();
    setErroresCampos(errores);
    if (Object.keys(errores).length) return;
    setLoading(true);

    try {
      const { data } = await api.post("/auth/login", {
        correo,
        contrasena,
      });

      localStorage.setItem("token", data.token);
      localStorage.setItem("usuario", JSON.stringify(data.usuario));
      onLogin(data.usuario);
    } catch (err) {
      setError(
        err.response?.data?.mensaje ||
          "No fue posible conectar con el servidor.",
      );
    } finally {
      setLoading(false);
    }
  };

  // Solicita recuperación sin revelar si la cuenta existe, tal como exige seguridad.
  const recuperar = async (event) => {
    event.preventDefault();
    setError("");
    setMensaje("");
    const errores = validarAcceso();
    setErroresCampos(errores);
    if (errores.correo) return;
    setLoading(true);
    try {
      const { data } = await api.post("/auth/recuperar-contrasena", { correo });
      setMensaje(data.mensaje);
    } catch (err) {
      setError(err.response?.data?.mensaje || "No fue posible solicitar la recuperación.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-shell">
      {/* IDENTIDAD: presenta institución, sede y propósito antes de solicitar datos. */}
      <section className="login-brand">
        {/* Logo oficial de la UTN para identificar la sede desde el primer vistazo. */}
        <img className="utn-logo utn-logo-login" src="/utn-san-carlos.png" alt="Universidad Técnica Nacional, Sede Regional de San Carlos" />
        <div className="brand">
          AURA
        </div>

        <div>
          <p className="eyebrow">
            Universidad Técnica Nacional · Sede San Carlos
          </p>
          <h1>Gestión institucional de aulas</h1>
          <p>
            Consulta espacios, administra asignaciones y tramita préstamos para
            la comunidad universitaria de Ciudad Quesada.
          </p>
        </div>

        <small>Proyecto Integrador ITI-524 · Ciudad Quesada, San Carlos</small>
      </section>

      {/* ACCESO: formulario controlado; React conserva correo, contraseña y error. */}
      <section className="login-panel">
        <form className="login-card" onSubmit={recuperando ? recuperar : submit} noValidate>
          {/* La tarjeta conserva el logo en móviles cuando el panel institucional se oculta. */}
          <img className="utn-logo utn-logo-card" src="/utn-san-carlos.png" alt="UTN Sede Regional de San Carlos" />
          <p className="eyebrow">Bienvenido</p>
          <h2>{recuperando ? "Recuperar contraseña" : "Iniciar sesión"}</h2>
          <p className="muted">
            {recuperando ? "Recibirás instrucciones en tu correo institucional." : "Ingresa con tus credenciales institucionales."}
          </p>

          <label>
            Correo institucional
            {erroresCampos.correo && <span className="field-error" id="login-correo-error">{erroresCampos.correo}</span>}
            <input
              type="email"
              name="correo"
              value={correo}
              onChange={(event) => {
                setCorreo(event.target.value);
                setErroresCampos((actual) => ({ ...actual, correo: "" }));
              }}
              onBlur={() => setErroresCampos(validarAcceso())}
              aria-invalid={Boolean(erroresCampos.correo)}
              aria-describedby={erroresCampos.correo ? "login-correo-error" : undefined}
              placeholder="nombre@utn.ac.cr"
              required
            />
          </label>

          {!recuperando && (
            <label>
              Contraseña
              {erroresCampos.contrasena && <span className="field-error" id="login-contrasena-error">{erroresCampos.contrasena}</span>}
              <input
                type="password"
                name="contrasena"
                value={contrasena}
                onChange={(event) => {
                  setContrasena(event.target.value);
                  setErroresCampos((actual) => ({ ...actual, contrasena: "" }));
                }}
                onBlur={() => setErroresCampos(validarAcceso())}
                aria-invalid={Boolean(erroresCampos.contrasena)}
                aria-describedby={erroresCampos.contrasena ? "login-contrasena-error" : undefined}
                placeholder="••••••••"
                required
              />
            </label>
          )}

          {/* RETROALIMENTACIÓN: el error queda dentro del formulario y no bloquea la ventana. */}
          {error && <div className="alert error">{error}</div>}
          {mensaje && <div className="alert success">{mensaje}</div>}

          <button className="primary wide" disabled={loading}>
            {loading ? "Procesando…" : recuperando ? "Enviar instrucciones" : "Ingresar"}
          </button>

          <button
            type="button"
            className="link"
            onClick={() => {
              setRecuperando(!recuperando);
              setError("");
              setMensaje("");
              setErroresCampos({});
            }}
          >
            {recuperando ? "Volver al inicio de sesión" : "¿Olvidaste tu contraseña?"}
          </button>
        </form>
      </section>
    </main>
  );
}

/** Resumen inicial con contadores y accesos rápidos a los módulos operativos. */
function Dashboard({ go, stats, user }) {
  const cards = [
    ["Aulas registradas", stats.aulas, "calendario"],
    ["Asignaciones activas", stats.asignaciones, "asignaciones"],
    ["Préstamos pendientes", stats.prestamos, "prestamos"],
    ["Usuarios activos", stats.usuarios, "usuarios"],
  ].filter(([, , route]) => route !== "usuarios" || user.rol !== "docente");

  return (
    <>
      {/* CABECERA DEL PANEL: contexto de la vista y estado general del servicio. */}
      <div className="page-heading">
        <div>
          <p className="eyebrow">Panel institucional</p>
          <h1>Resumen general</h1>
          <p className="muted">
            Estado actual de la gestión de espacios físicos.
          </p>
        </div>

        <span className="status">● Sistema activo</span>
      </div>

      {/* INDICADORES: cada tarjeta también funciona como acceso directo al módulo. */}
      <div className="stats">
        {cards.map(([name, value, route]) => (
          <button className="stat-card" key={name} onClick={() => go(route)}>
            <span>{name}</span>
            <strong>{value}</strong>
            <small>Ver módulo →</small>
          </button>
        ))}
      </div>

      {/* ORIENTACIÓN: explica el siguiente paso a quien ingresa por primera vez. */}
      <section className="panel welcome">
        <div>
          <p className="eyebrow">AURA</p>
          <h2>Gestión clara, decisiones rápidas.</h2>
          <p>
            Utiliza el menú para registrar aulas, administrar horarios, revisar
            solicitudes y consultar estadísticas.
          </p>
        </div>

        <button className="primary" onClick={() => go("calendario")}>
          Reservar o consultar aulas
        </button>
      </section>
    </>
  );
}

/**
 * Módulo CRUD reutilizable. "kind" indica si trabaja con aulas, asignaciones,
 * préstamos o usuarios, evitando repetir cuatro pantallas casi idénticas.
 */
function DataModule({ kind, user, onChanged }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForms[kind]);
  const [editingId, setEditingId] = useState(null);
  const [erroresCampos, setErroresCampos] = useState({});

  const [catalogs, setCatalogs] = useState({
    aulas: [],
    usuarios: [],
    periodos: [],
  });

  const [movimientosAulas, setMovimientosAulas] = useState({
    asignaciones: [],
    prestamos: [],
  });

  const [edificioFiltro, setEdificioFiltro] = useState("todos");
  const [disponibilidadFiltro, setDisponibilidadFiltro] = useState("todos");
  const [tipoFiltro, setTipoFiltro] = useState("todos");
  const [capacidadMinima, setCapacidadMinima] = useState("");
  const [equipamientoFiltro, setEquipamientoFiltro] = useState("");
  const [ahora, setAhora] = useState(new Date());

  // Abre el diálogo estándar del navegador; allí se elige “Guardar como PDF”.
  // Las reglas @media print ocultan menús, filtros y botones para dejar solo la lista.
  const imprimirLista = () => window.print();

  // Define qué perfiles ven el botón de crear; la API repite esta comprobación.
  const canCreate =
    kind === "prestamos" ||
    user.rol === "administrador" ||
    (kind === "asignaciones" && user.rol === "coordinador");

  const puedeEditar =
    user.rol === "administrador" ||
    (kind === "asignaciones" && user.rol === "coordinador");
  const mostrarAcciones = kind === "prestamos" || puedeEditar;

  // Mantiene inicio y final dentro de la misma jornada al editar formularios administrativos.
  const actualizarHora = (key, value) => {
    setErroresCampos((actual) => ({ ...actual, hora_inicio: "", hora_fin: "" }));
    if (key === "hora_inicio") {
      const finalesPermitidos = obtenerHorasFin(value);
      setForm({
        ...form,
        hora_inicio: value,
        hora_fin: finalesPermitidos.includes(form.hora_fin)
          ? form.hora_fin
          : sugerirHoraFin(value),
      });
      return;
    }
    setForm({ ...form, [key]: value });
  };

  // Actualiza un campo y retira su aviso mientras la persona intenta corregirlo.
  const actualizarCampo = (key, value) => {
    setForm({ ...form, [key]: value });
    setErroresCampos((actual) => ({ ...actual, [key]: "" }));
  };

  // Al salir de un control muestra únicamente el mensaje asociado a ese dato.
  const validarCampoVisible = (key) => {
    const nuevos = validarCamposFormulario(kind, form, Boolean(editingId));
    setErroresCampos((actual) => ({ ...actual, [key]: nuevos[key] || "" }));
  };

  // Actualiza la hora mostrada en aulas sin recargar toda la página.
  useEffect(() => {
    const temporizador = setInterval(() => {
      setAhora(new Date());
    }, 60000);

    return () => clearInterval(temporizador);
  }, []);

  // Cada cambio de módulo limpia filtros y formularios para evitar datos mezclados.
  useEffect(() => {
    setQuery("");
    setEdificioFiltro("todos");
    setDisponibilidadFiltro("todos");
    setTipoFiltro("todos");
    setCapacidadMinima("");
    setEquipamientoFiltro("");
    setOpen(false);
    setEditingId(null);
    setForm(emptyForms[kind]);
    setErroresCampos({});
  }, [kind]);

  // Consulta el listado principal y, para aulas, también sus movimientos actuales.
  const load = async () => {
    setLoading(true);
    setError("");

    try {
      if (kind === "aulas") {
        const aulasResponse = await api.get("/aulas");

        const secundarios = await Promise.allSettled([
          api.get("/asignaciones"),
          api.get("/prestamos"),
        ]);

        const asignaciones =
          secundarios[0].status === "fulfilled"
            ? secundarios[0].value.data
            : [];

        const prestamos =
          secundarios[1].status === "fulfilled"
            ? secundarios[1].value.data
            : [];

        setRows(Array.isArray(aulasResponse.data) ? aulasResponse.data : []);

        setMovimientosAulas({
          asignaciones: Array.isArray(asignaciones) ? asignaciones : [],
          prestamos: Array.isArray(prestamos) ? prestamos : [],
        });

        return;
      }

      const { data } = await api.get(`/${kind}`);
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err.response?.data?.mensaje ||
          "No se pudieron cargar los datos. Verifique que el servidor esté activo.",
      );
    } finally {
      setLoading(false);
    }
  };

  // Carga nuevamente los datos cuando el usuario cambia de módulo.
  useEffect(() => {
    load();
  }, [kind]);

  // Llena los selectores de aulas, docentes y periodos únicamente cuando hacen falta.
  useEffect(() => {
  // Descarga catálogos auxiliares usados por los selectores del formulario actual.
  const loadCatalogs = async () => {
      if (!["asignaciones", "prestamos"].includes(kind)) {
        return;
      }

      const requests = [api.get("/aulas")];

      if (kind === "asignaciones") {
        requests.push(api.get("/usuarios"), api.get("/asignaciones/periodos"));
      }

      try {
        const responses = await Promise.all(requests);

        setCatalogs({
          aulas: responses[0]?.data || [],
          usuarios: responses[1]?.data || [],
          periodos: responses[2]?.data || [],
        });
      } catch {
        setError(
          "No se pudieron cargar los catálogos requeridos para el formulario.",
        );
      }
    };

    loadCatalogs();
  }, [kind]);

  const diasSemana = [
    "Domingo",
    "Lunes",
    "Martes",
    "Miércoles",
    "Jueves",
    "Viernes",
    "Sábado",
  ];

  const fechaActual = fechaLocal(ahora);
  const horaActual = `${String(ahora.getHours()).padStart(2, "0")}:${String(
    ahora.getMinutes(),
  ).padStart(2, "0")}`;
  const diaActual = diasSemana[ahora.getDay()];

  // Indica si la hora actual se encuentra dentro de un horario registrado.
  const estaDentroDelHorario = (inicio, fin) => {
    if (!inicio || !fin) {
      return false;
    }

    const horaInicio = String(inicio).slice(0, 5);
    const horaFin = String(fin).slice(0, 5);

    return horaActual >= horaInicio && horaActual < horaFin;
  };

  // Compara por identificador y, como respaldo, por el nombre que entrega la API.
  const perteneceAlAula = (registro, aula) => {
    const registroId = registro.id_aula ?? registro.aula_id;

    if (
      registroId &&
      aula.id_aula &&
      Number(registroId) === Number(aula.id_aula)
    ) {
      return true;
    }

    const aulaRegistro = normalizar(
      registro.aula || registro.nombre_aula || "",
    );
    const nombreAula = normalizar(aula.nombre);
    const nombreCompleto = normalizar(`${aula.edificio} ${aula.nombre}`);

    return (
      aulaRegistro === nombreAula ||
      aulaRegistro === nombreCompleto ||
      aulaRegistro.endsWith(` ${nombreAula}`) ||
      aulaRegistro.includes(`· ${nombreAula}`)
    );
  };

  // Enriquece cada aula con su estado actual sin modificar el dato original.
  const aulasConDisponibilidad = useMemo(() => {
    if (kind !== "aulas") {
      return rows;
    }

    return rows.map((aula) => {
      const estadoAula = normalizar(aula.estado);

      if (estadoAula === "mantenimiento") {
        return {
          ...aula,
          disponibilidad: "Mantenimiento",
          detalle: "El aula no puede utilizarse actualmente.",
        };
      }

      if (["inactiva", "inactivo"].includes(estadoAula)) {
        return {
          ...aula,
          disponibilidad: "Inactiva",
          detalle: "El aula se encuentra fuera de servicio.",
        };
      }

      const asignacionesDelAula = movimientosAulas.asignaciones.filter(
        (asignacion) =>
          perteneceAlAula(asignacion, aula) &&
          normalizar(asignacion.dia_semana) === normalizar(diaActual) &&
          ["activa", "activo"].includes(normalizar(asignacion.estado)),
      );

      const prestamosDelAula = movimientosAulas.prestamos.filter(
        (prestamo) =>
          perteneceAlAula(prestamo, aula) &&
          String(prestamo.fecha_uso || "").slice(0, 10) === fechaActual &&
          ["pendiente", "aprobado"].includes(normalizar(prestamo.estado)),
      );

      const asignacionActual = asignacionesDelAula.find((asignacion) =>
        estaDentroDelHorario(asignacion.hora_inicio, asignacion.hora_fin),
      );

      if (asignacionActual) {
        return {
          ...aula,
          disponibilidad: "Ocupada",
          detalle:
            `${asignacionActual.nombre_grupo || "Grupo académico"} · ` +
            `${String(asignacionActual.hora_inicio).slice(0, 5)} - ` +
            `${String(asignacionActual.hora_fin).slice(0, 5)}` +
            (asignacionActual.docente ? ` · ${asignacionActual.docente}` : ""),
        };
      }

      const prestamoActual = prestamosDelAula.find(
        (prestamo) =>
          normalizar(prestamo.estado) === "aprobado" &&
          estaDentroDelHorario(prestamo.hora_inicio, prestamo.hora_fin),
      );

      if (prestamoActual) {
        return {
          ...aula,
          disponibilidad: "Ocupada",
          detalle:
            `Préstamo aprobado · ` +
            `${String(prestamoActual.hora_inicio).slice(0, 5)} - ` +
            `${String(prestamoActual.hora_fin).slice(0, 5)}` +
            (prestamoActual.solicitante
              ? ` · ${prestamoActual.solicitante}`
              : ""),
        };
      }

      const solicitudActual = prestamosDelAula.find(
        (prestamo) =>
          normalizar(prestamo.estado) === "pendiente" &&
          estaDentroDelHorario(prestamo.hora_inicio, prestamo.hora_fin),
      );

      if (solicitudActual) {
        return {
          ...aula,
          disponibilidad: "Reservada",
          detalle:
            `Solicitud pendiente · ` +
            `${String(solicitudActual.hora_inicio).slice(0, 5)} - ` +
            `${String(solicitudActual.hora_fin).slice(0, 5)}`,
        };
      }

      const proximasAsignaciones = asignacionesDelAula
        .filter(
          (asignacion) =>
            String(asignacion.hora_inicio).slice(0, 5) > horaActual,
        )
        .sort((a, b) =>
          String(a.hora_inicio).localeCompare(String(b.hora_inicio)),
        );

      const proximosPrestamos = prestamosDelAula
        .filter(
          (prestamo) => String(prestamo.hora_inicio).slice(0, 5) > horaActual,
        )
        .sort((a, b) =>
          String(a.hora_inicio).localeCompare(String(b.hora_inicio)),
        );

      const proximaAsignacion = proximasAsignaciones[0];
      const proximoPrestamo = proximosPrestamos[0];

      if (proximaAsignacion || proximoPrestamo) {
        const horaAsignacion = String(
          proximaAsignacion?.hora_inicio || "99:99",
        ).slice(0, 5);
        const horaPrestamo = String(
          proximoPrestamo?.hora_inicio || "99:99",
        ).slice(0, 5);

        if (horaAsignacion <= horaPrestamo) {
          return {
            ...aula,
            disponibilidad: "Reservada",
            detalle:
              `Próxima asignación: ` +
              `${proximaAsignacion.nombre_grupo || "Grupo académico"} · ` +
              `${String(proximaAsignacion.hora_inicio).slice(0, 5)} - ` +
              `${String(proximaAsignacion.hora_fin).slice(0, 5)}`,
          };
        }

        return {
          ...aula,
          disponibilidad: "Reservada",
          detalle:
            `Próximo préstamo ${proximoPrestamo.estado || ""} · ` +
            `${String(proximoPrestamo.hora_inicio).slice(0, 5)} - ` +
            `${String(proximoPrestamo.hora_fin).slice(0, 5)}`,
        };
      }

      return {
        ...aula,
        disponibilidad: "Disponible",
        detalle: "Sin asignaciones ni préstamos para este momento.",
      };
    });
  }, [kind, rows, movimientosAulas, diaActual, fechaActual, horaActual]);

  // Crea una lista única y ordenada para el selector de edificios.
  const edificios = useMemo(() => {
    const lista = rows.map((row) => row.edificio).filter(Boolean);
    return [...new Set(lista)].sort();
  }, [rows]);

  // Aplica búsqueda textual y filtros; esta misma lista es la que se imprime en PDF.
  const filtered = useMemo(() => {
    return aulasConDisponibilidad.filter((row) => {
      const coincideBusqueda = JSON.stringify(row)
        .toLowerCase()
        .includes(query.toLowerCase());

      const coincideEdificio =
        kind !== "aulas" ||
        edificioFiltro === "todos" ||
        row.edificio === edificioFiltro;

      const coincideDisponibilidad =
        kind !== "aulas" ||
        disponibilidadFiltro === "todos" ||
        normalizar(row.disponibilidad) === normalizar(disponibilidadFiltro);

      const coincideTipo =
        kind !== "aulas" || tipoFiltro === "todos" || row.tipo === tipoFiltro;

      const coincideCapacidad =
        kind !== "aulas" || !capacidadMinima || Number(row.capacidad || 0) >= Number(capacidadMinima);

      const coincideEquipamiento =
        kind !== "aulas" || !equipamientoFiltro || normalizar(row.equipamiento).includes(normalizar(equipamientoFiltro));

      return coincideBusqueda && coincideEdificio && coincideDisponibilidad && coincideTipo && coincideCapacidad && coincideEquipamiento;
    });
  }, [
    aulasConDisponibilidad,
    query,
    edificioFiltro,
    disponibilidadFiltro,
    tipoFiltro,
    capacidadMinima,
    equipamientoFiltro,
    kind,
  ]);

  // Conserva el conjunto usado por los contadores superiores del inventario.
  const aulasDelEdificio = useMemo(() => {
    if (kind !== "aulas") {
      return [];
    }

    return aulasConDisponibilidad.filter(
      (aula) => edificioFiltro === "todos" || aula.edificio === edificioFiltro,
    );
  }, [kind, aulasConDisponibilidad, edificioFiltro]);

  // Cuenta cada estado para dar una lectura rápida antes de revisar la tabla.
  const resumenAulas = useMemo(() => {
    // Cuenta un estado ignorando diferencias de mayúsculas y tildes.
    const contar = (estado) =>
      aulasDelEdificio.filter(
        (aula) => normalizar(aula.disponibilidad) === normalizar(estado),
      ).length;

    return {
      total: aulasDelEdificio.length,
      disponibles: contar("Disponible"),
      ocupadas: contar("Ocupada"),
      reservadas: contar("Reservada"),
      mantenimiento: contar("Mantenimiento"),
    };
  }, [aulasDelEdificio]);

  // Valida el formulario y decide entre crear (POST) o editar (PUT).
  const save = async (event) => {
    event.preventDefault();
    setError("");

    const errores = validarFormulario(kind, form, Boolean(editingId));
    const erroresPorCampo = validarCamposFormulario(kind, form, Boolean(editingId));
    setErroresCampos(erroresPorCampo);

    if (errores.length) {
      setError(errores.join(" "));
      return;
    }

    try {
      if (editingId) {
        await api.put(`/${kind}/${editingId}`, form);
      } else {
        await api.post(`/${kind}`, form);
      }
      setForm(emptyForms[kind]);
      setOpen(false);
      setEditingId(null);
      setErroresCampos({});
      await load();
      onChanged();
    } catch (err) {
      const detalles = err.response?.data?.errores;

      setError(
        detalles?.length
          ? detalles.join(" ")
          : err.response?.data?.mensaje || "No se pudo guardar el registro.",
      );
    }
  };

  // Copia una fila al formulario para que pueda modificarse sin tocar el original.
  const startEdit = (row) => {
    const id = row.id_aula || row.id_asignacion || row.id_usuario;
    const editable = Object.fromEntries(
      Object.keys(emptyForms[kind]).map((key) => [
        key,
        key === "contrasena" ? "" : (row[key] ?? ""),
      ]),
    );

    setEditingId(id);
    setForm(editable);
    setOpen(true);
    setError("");
    setErroresCampos({});
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Centraliza acciones especiales: aprobar, rechazar, cancelar, activar o desactivar.
  const changeStatus = async (row, action) => {
    try {
      if (kind === "asignaciones" && action === "cancelar") {
        await api.patch(`/asignaciones/${row.id_asignacion}/cancelar`, {});
      }

      if (kind === "prestamos") {
        let payload = {};
        let endpoint = action;

        if (["aprobar", "rechazar"].includes(action)) {
          endpoint = "revisar";
          payload = { estado: action === "aprobar" ? "aprobado" : "rechazado" };

          if (action === "rechazar") {
            const comentario = window.prompt("Indique el motivo del rechazo:");
            if (comentario === null) return;
            if (comentario.trim().length < 5) {
              setError("El motivo del rechazo debe tener al menos 5 caracteres.");
              return;
            }
            payload.comentario_revisor = comentario.trim();
          }
        }

        await api.patch(
          `/prestamos/${row.id_prestamo}/${endpoint}`,
          payload,
        );
      }

      if (kind === "usuarios") {
        await api.patch(`/usuarios/${row.id_usuario}/estado`, {
          estado: row.estado === "activo" ? "inactivo" : "activo",
        });
      }

      await load();
      onChanged();
    } catch (err) {
      setError(
        err.response?.data?.mensaje || "No se pudo completar la acción.",
      );
    }
  };

  // Devuelve la clase visual correspondiente a cada estado operativo.
  const claseBadge = (key, value) => {
    if (!["estado", "disponibilidad"].includes(key)) {
      return "";
    }

    return `badge ${normalizar(value).replaceAll(" ", "-")}`;
  };

  // React necesita una clave estable; se usa el identificador propio de cada módulo.
  const rowKey = (row, index) =>
    row.id_aula ||
    row.id_asignacion ||
    row.id_prestamo ||
    row.id_usuario ||
    index;

  return (
    <>
      {/* CABECERA CRUD: nombre, cantidad filtrada y apertura/cierre del formulario. */}
      <div className="page-heading print-hidden">
        <div>
          <p className="eyebrow">Administración</p>
          <h1>{title(kind)}</h1>
          <p className="muted">
            {filtered.length} {filtered.length === 1 ? "registro encontrado" : "registros encontrados"}
          </p>
        </div>

        {canCreate && (
          <button
            className="primary"
            onClick={() => {
              if (open) {
                setOpen(false);
                setEditingId(null);
                setForm(emptyForms[kind]);
                setErroresCampos({});
              } else {
                setEditingId(null);
                setForm(emptyForms[kind]);
                setErroresCampos({});
                setOpen(true);
              }
            }}
          >
            {open ? "Cerrar" : "+ Nuevo registro"}
          </button>
        )}
      </div>

      {/* FORMULARIO DINÁMICO: los campos cambian según aulas, asignaciones, préstamos o usuarios. */}
      {open && (
        <form className="panel form-grid print-hidden" onSubmit={save} noValidate autoComplete="off">
          {Object.entries(form)
            .filter(([key]) => !(editingId && key === "contrasena"))
            .map(([key, value]) => (
            <label key={key}>
              {title(key)}
              {erroresCampos[key] && (
                <span className="field-error" id={`${kind}-${key}-error`} role="alert">
                  {erroresCampos[key]}
                </span>
              )}

              {key === "tipo" ? (
                <select
                  name={key}
                  value={value}
                  onChange={(event) => actualizarCampo(key, event.target.value)}
                  onBlur={() => validarCampoVisible(key)}
                  aria-invalid={Boolean(erroresCampos[key])}
                  aria-describedby={erroresCampos[key] ? `${kind}-${key}-error` : undefined}
                >
                  <option value="aula">Aula</option>
                  <option value="laboratorio">Laboratorio</option>
                  <option value="biblioteca">Biblioteca</option>
                  <option value="auditorio">Auditorio</option>
                  <option value="comedor">Comedor estudiantil</option>
                  <option value="sala_reunion">Sala de reuniones</option>
                </select>
              ) : key === "rol" ? (
                <select
                  name={key}
                  value={value}
                  onChange={(event) => actualizarCampo(key, event.target.value)}
                  onBlur={() => validarCampoVisible(key)}
                  aria-invalid={Boolean(erroresCampos[key])}
                  aria-describedby={erroresCampos[key] ? `${kind}-${key}-error` : undefined}
                >
                  <option value="docente">Docente</option>
                  <option value="coordinador">Coordinador</option>
                  <option value="administrador">Administrador</option>
                </select>
              ) : key === "dia_semana" ? (
                <select
                  name={key}
                  value={value}
                  onChange={(event) => actualizarCampo(key, event.target.value)}
                  onBlur={() => validarCampoVisible(key)}
                  aria-invalid={Boolean(erroresCampos[key])}
                  aria-describedby={erroresCampos[key] ? `${kind}-${key}-error` : undefined}
                >
                  {[
                    ["Lunes", "Lunes"],
                    ["Martes", "Martes"],
                    ["Miercoles", "Miércoles"],
                    ["Jueves", "Jueves"],
                    ["Viernes", "Viernes"],
                    ["Sabado", "Sábado"],
                  ].map(([valor, etiqueta]) => (
                    <option key={valor} value={valor}>{etiqueta}</option>
                  ))}
                </select>
              ) : key === "id_aula" ? (
                <select
                  name={key}
                  value={value}
                  onChange={(event) => actualizarCampo(key, event.target.value)}
                  onBlur={() => validarCampoVisible(key)}
                  aria-invalid={Boolean(erroresCampos[key])}
                  aria-describedby={erroresCampos[key] ? `${kind}-${key}-error` : undefined}
                  required
                >
                  <option value="">Seleccione un espacio</option>

                  {catalogs.aulas.map((aula) => (
                    <option key={aula.id_aula} value={aula.id_aula}>
                      {aula.edificio} · {aula.nombre}
                    </option>
                  ))}
                </select>
              ) : key === "id_docente" ? (
                <select
                  name={key}
                  value={value}
                  onChange={(event) => actualizarCampo(key, event.target.value)}
                  onBlur={() => validarCampoVisible(key)}
                  aria-invalid={Boolean(erroresCampos[key])}
                  aria-describedby={erroresCampos[key] ? `${kind}-${key}-error` : undefined}
                  required
                >
                  <option value="">Seleccione un docente</option>

                  {catalogs.usuarios
                    .filter(
                      (usuario) =>
                        usuario.rol === "docente" &&
                        usuario.estado === "activo",
                    )
                    .map((usuario) => (
                      <option
                        key={usuario.id_usuario}
                        value={usuario.id_usuario}
                      >
                        {usuario.nombre} {usuario.apellido}
                      </option>
                    ))}
                </select>
              ) : key === "id_periodo" ? (
                <select
                  name={key}
                  value={value}
                  onChange={(event) => actualizarCampo(key, event.target.value)}
                  onBlur={() => validarCampoVisible(key)}
                  aria-invalid={Boolean(erroresCampos[key])}
                  aria-describedby={erroresCampos[key] ? `${kind}-${key}-error` : undefined}
                  required
                >
                  <option value="">Seleccione un período</option>

                  {catalogs.periodos.map((periodo) => (
                    <option key={periodo.id_periodo} value={periodo.id_periodo}>
                      {periodo.nombre}
                    </option>
                  ))}
                </select>
              ) : key === "hora_inicio" ? (
                <select name={key} value={value} onChange={(event) => actualizarHora(key, event.target.value)} onBlur={() => validarCampoVisible(key)} aria-invalid={Boolean(erroresCampos[key])} aria-describedby={erroresCampos[key] ? `${kind}-${key}-error` : undefined} required>
                  {HORAS_INICIO.map((hora) => (
                    <option value={hora} key={hora}>{describirHoraInicio(hora)}</option>
                  ))}
                </select>
              ) : key === "hora_fin" ? (
                <select name={key} value={value} onChange={(event) => actualizarHora(key, event.target.value)} onBlur={() => validarCampoVisible(key)} aria-invalid={Boolean(erroresCampos[key])} aria-describedby={erroresCampos[key] ? `${kind}-${key}-error` : undefined} required>
                  {obtenerHorasFin(form.hora_inicio).map((hora) => (
                    <option value={hora} key={hora}>{hora}</option>
                  ))}
                </select>
              ) : (
                <input
                  name={key}
                  type={
                    key.includes("fecha")
                      ? "date"
                      : key.includes("hora")
                        ? "time"
                        : key === "contrasena"
                          ? "password"
                          : key === "capacidad" ||
                              key === "piso" ||
                              key.startsWith("id_")
                            ? "number"
                            : "text"
                  }
                  value={value}
                  onChange={(event) => actualizarCampo(key, event.target.value)}
                  onBlur={() => validarCampoVisible(key)}
                  aria-invalid={Boolean(erroresCampos[key])}
                  aria-describedby={erroresCampos[key] ? `${kind}-${key}-error` : undefined}
                  autoComplete={key === "contrasena" ? "new-password" : key === "correo" ? "off" : undefined}
                  required={
                    !(editingId && key === "contrasena") &&
                    ![
                      "piso",
                      "descripcion",
                      "observaciones",
                      "telefono",
                    ].includes(key)
                  }
                />
              )}
            </label>
            ))}

          {/* Recordatorio visible para que personal administrativo no tenga que memorizar las jornadas. */}
          {["prestamos", "asignaciones"].includes(kind) && (
            <p className="schedule-help">Jornadas permitidas: 08:00–11:30 · 13:00–17:00 · 18:00–21:30</p>
          )}

          <button className="primary">
            {editingId ? "Guardar cambios" : "Guardar"}
          </button>
        </form>
      )}

      {/* ERROR OPERATIVO: muestra la respuesta de validación o conexión sin perder los datos. */}
      {error && <div className="alert error print-hidden">{error}</div>}

      {/* RESUMEN DE AULAS: solo el inventario necesita contadores por disponibilidad. */}
      {kind === "aulas" && (
        <section className="aulas-resumen print-hidden">
          <article className="aula-kpi">
            <span>Total</span>
            <strong>{resumenAulas.total}</strong>
          </article>

          <article className="aula-kpi disponible-kpi">
            <span>Disponibles</span>
            <strong>{resumenAulas.disponibles}</strong>
          </article>

          <article className="aula-kpi ocupada-kpi">
            <span>Ocupadas</span>
            <strong>{resumenAulas.ocupadas}</strong>
          </article>

          <article className="aula-kpi reservada-kpi">
            <span>Reservadas</span>
            <strong>{resumenAulas.reservadas}</strong>
          </article>

          <article className="aula-kpi mantenimiento-kpi">
            <span>Mantenimiento</span>
            <strong>{resumenAulas.mantenimiento}</strong>
          </article>
        </section>
      )}

      {/* LISTADO: agrupa búsqueda, filtros, PDF, estado de carga y tabla de resultados. */}
      <section className="panel printable-list">
        {/* Título exclusivo del PDF: en pantalla se oculta para no repetir el encabezado. */}
        <div className="print-only print-list-title">
          <p>AURA · UTN Sede San Carlos</p>
          <h1>Lista de {title(kind).toLocaleLowerCase("es-CR")}</h1>
          <small>{filtered.length} registros · generado {new Date().toLocaleString("es-CR")}</small>
        </div>

        {/* HERRAMIENTAS: filtran la misma colección que se ve y se exporta. */}
        <div className="toolbar aulas-toolbar print-hidden">
          <input
            className="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Buscar en ${title(kind).toLocaleLowerCase("es-CR")}…`}
          />

          {kind === "aulas" && (
            <>
              <select
                className="filter-select"
                value={edificioFiltro}
                onChange={(event) => setEdificioFiltro(event.target.value)}
              >
                <option value="todos">Todos los edificios</option>

                {edificios.map((edificio) => (
                  <option key={edificio} value={edificio}>
                    {edificio}
                  </option>
                ))}
              </select>

              <select
                className="filter-select"
                value={disponibilidadFiltro}
                onChange={(event) =>
                  setDisponibilidadFiltro(event.target.value)
                }
              >
                <option value="todos">Todos los estados</option>
                <option value="Disponible">Disponibles</option>
                <option value="Ocupada">Ocupadas</option>
                <option value="Reservada">Reservadas</option>
                <option value="Mantenimiento">En mantenimiento</option>
                <option value="Inactiva">Inactivas</option>
              </select>

              <select className="filter-select" value={tipoFiltro} onChange={(event) => setTipoFiltro(event.target.value)}>
                <option value="todos">Todos los tipos</option>
                <option value="aula">Aulas</option>
                <option value="laboratorio">Laboratorios</option>
                <option value="biblioteca">Bibliotecas</option>
                <option value="auditorio">Auditorios</option>
                <option value="comedor">Comedores</option>
              </select>

              <input
                className="filter-number"
                type="number"
                min="1"
                max="500"
                value={capacidadMinima}
                onChange={(event) => setCapacidadMinima(event.target.value)}
                placeholder="Capacidad mínima"
                aria-label="Capacidad mínima"
              />

              <input
                className="filter-equipment"
                value={equipamientoFiltro}
                onChange={(event) => setEquipamientoFiltro(event.target.value)}
                placeholder="Equipo: proyector…"
                aria-label="Filtrar por equipamiento"
              />
            </>
          )}

          <button onClick={load}>Actualizar</button>
          <button onClick={imprimirLista} disabled={loading || !filtered.length}>
            Guardar lista en PDF
          </button>
        </div>

        {kind === "aulas" && (
          <p className="availability-time print-hidden">
            Disponibilidad calculada para {diaActual.toLocaleLowerCase("es-CR")}, {horaActual}
          </p>
        )}

        {/* ESTADOS EXCLUYENTES: carga, lista vacía o tabla; nunca se superponen. */}
        {loading ? (
          <div className="empty">Cargando información…</div>
        ) : filtered.length === 0 ? (
          <div className="empty">
            No hay registros que coincidan con los filtros.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {labels[kind].map((key) => (
                    <th key={key}>{title(key)}</th>
                  ))}

                  {/* Los controles administrativos sirven en pantalla, no en el PDF. */}
                  {mostrarAcciones && <th className="print-hidden">Acciones</th>}
                </tr>
              </thead>

              <tbody>
                {filtered.map((row, index) => (
                  <tr key={rowKey(row, index)}>
                    {labels[kind].map((key) => (
                      <td
                        key={key}
                        data-label={title(key)}
                        className={key === "detalle" ? "aula-detail" : ""}
                      >
                        <span className={claseBadge(key, row[key])}>
                          {display(row[key], key)}
                        </span>
                      </td>
                    ))}

                    {/* ACCIONES POR FILA: se muestran únicamente cuando rol y módulo lo permiten. */}
                    {mostrarAcciones && (
                      <td className="print-hidden" data-label="Acciones">
                        {puedeEditar && kind !== "prestamos" && (
                          <button
                            className="mini"
                            onClick={() => startEdit(row)}
                          >
                            Editar
                          </button>
                        )}

                        {kind === "asignaciones" &&
                          puedeEditar &&
                          row.estado === "activa" && (
                            <button
                              className="mini danger"
                              onClick={() => changeStatus(row, "cancelar")}
                            >
                              Cancelar
                            </button>
                          )}

                        {kind === "prestamos" &&
                          ["administrador", "coordinador"].includes(user.rol) &&
                          row.estado === "pendiente" && (
                            <>
                              <button
                                className="mini"
                                onClick={() => changeStatus(row, "aprobar")}
                              >
                                Aprobar
                              </button>
                              <button
                                className="mini danger"
                                onClick={() => changeStatus(row, "rechazar")}
                              >
                                Rechazar
                              </button>
                            </>
                          )}

                        {kind === "prestamos" &&
                          ["pendiente", "aprobado"].includes(row.estado) && (
                            <button
                              className="mini danger"
                              onClick={() => changeStatus(row, "cancelar")}
                            >
                              Cancelar
                            </button>
                          )}

                        {kind === "usuarios" &&
                          user.rol === "administrador" && (
                            <button
                              className="mini"
                              onClick={() => changeStatus(row)}
                            >
                              {row.estado === "activo"
                                ? "Desactivar"
                                : "Activar"}
                            </button>
                          )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

/**
 * Une la reserva por calendario y el inventario de aulas bajo una sola opción
 * del menú. Así la persona no tiene que adivinar en cuál pantalla comenzar.
 */
function ReservationsHub({ user, onChanged }) {
  const [vista, setVista] = useState("calendario");

  return (
    <>
      {/* Estas pestañas cambian de vista sin recargar ni perder la sesión. */}
      <nav className="reservation-tabs print-hidden" aria-label="Reservas y Aulas">
        <button
          className={vista === "calendario" ? "active" : ""}
          onClick={() => setVista("calendario")}
        >
          Calendario y Reserva
        </button>
        <button
          className={vista === "inventario" ? "active" : ""}
          onClick={() => setVista("inventario")}
        >
          Inventario de Aulas
        </button>
      </nav>

      {vista === "calendario" ? (
        <ReservationCalendar onCreated={onChanged} />
      ) : (
        <DataModule kind="aulas" user={user} onChanged={onChanged} />
      )}
    </>
  );
}

/**
 * Pantalla administrativa para los catálogos que sostienen las asignaciones.
 * Mantenerlos juntos evita mezclar configuración institucional con operaciones diarias.
 */
function Configuration() {
  const periodoVacio = { nombre: "", fecha_inicio: "", fecha_fin: "", estado: "planificado" };
  const equipoVacio = { nombre: "", descripcion: "" };
  const [periodos, setPeriodos] = useState([]);
  const [equipos, setEquipos] = useState([]);
  const [aulas, setAulas] = useState([]);
  const [periodo, setPeriodo] = useState(periodoVacio);
  const [equipo, setEquipo] = useState(equipoVacio);
  const [asignacionEquipo, setAsignacionEquipo] = useState({ id_aula: "", id_equipamiento: "", cantidad: 1 });
  const [editando, setEditando] = useState(null);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [erroresPeriodo, setErroresPeriodo] = useState({});
  const [erroresEquipo, setErroresEquipo] = useState({});
  const [erroresAsignacion, setErroresAsignacion] = useState({});

  // Recarga ambos catálogos y deja cada respuesta aislada para informar fallos.
  const cargar = async () => {
    try {
      const [periodosResponse, equiposResponse, aulasResponse] = await Promise.all([
        api.get("/asignaciones/periodos"),
        api.get("/aulas/equipamiento"),
        api.get("/aulas"),
      ]);
      setPeriodos(periodosResponse.data);
      setEquipos(equiposResponse.data);
      setAulas(aulasResponse.data);
      setError("");
    } catch (err) {
      setError(err.response?.data?.mensaje || "No se pudieron cargar los catálogos.");
    }
  };

  useEffect(() => { cargar(); }, []);

  // Valida el orden de las fechas antes de usar POST o PUT.
  const guardarPeriodo = async (event) => {
    event.preventDefault();
    setMensaje("");
    setError("");
    const errores = {};
    if (!periodo.nombre.trim()) errores.nombre = "El nombre es obligatorio; use por ejemplo I Cuatrimestre 2026.";
    else if (contieneCaracteresNoPermitidos(periodo.nombre)) errores.nombre = "No use <, >, {, } ni caracteres de control.";
    if (!periodo.fecha_inicio) errores.fecha_inicio = "Seleccione la fecha de inicio del período.";
    if (!periodo.fecha_fin) errores.fecha_fin = "Seleccione la fecha de finalización del período.";
    if (periodo.fecha_inicio && periodo.fecha_fin && periodo.fecha_inicio > periodo.fecha_fin) errores.fecha_fin = "La fecha final debe ser igual o posterior a la fecha de inicio.";
    setErroresPeriodo(errores);
    if (Object.keys(errores).length) return;
    try {
      if (editando) await api.put(`/configuracion/periodos/${editando}`, periodo);
      else await api.post("/configuracion/periodos", periodo);
      setMensaje(editando ? "Período actualizado correctamente." : "Período creado correctamente.");
      setPeriodo(periodoVacio);
      setEditando(null);
      setErroresPeriodo({});
      await cargar();
    } catch (err) {
      setError(err.response?.data?.mensaje || "No se pudo guardar el período.");
    }
  };

  // Agrega un tipo de recurso reutilizable en cualquier aula.
  const guardarEquipo = async (event) => {
    event.preventDefault();
    setMensaje("");
    setError("");
    const errores = {};
    if (!equipo.nombre.trim()) errores.nombre = "El nombre del equipamiento es obligatorio; use por ejemplo Proyector.";
    else if (contieneCaracteresNoPermitidos(equipo.nombre)) errores.nombre = "No use <, >, {, } ni caracteres de control.";
    if (contieneCaracteresNoPermitidos(equipo.descripcion)) errores.descripcion = "No use <, >, {, } ni caracteres de control.";
    setErroresEquipo(errores);
    if (Object.keys(errores).length) return;
    try {
      await api.post("/configuracion/equipamiento", equipo);
      setEquipo(equipoVacio);
      setErroresEquipo({});
      setMensaje("Equipamiento agregado al catálogo.");
      await cargar();
    } catch (err) {
      setError(err.response?.data?.mensaje || "No se pudo guardar el equipamiento.");
    }
  };

  // Vincula el recurso seleccionado con un aula y una cantidad positiva.
  const asignarEquipo = async (event) => {
    event.preventDefault();
    setMensaje("");
    setError("");
    const errores = {};
    if (!asignacionEquipo.id_aula) errores.id_aula = "Seleccione el aula que recibirá el recurso.";
    if (!asignacionEquipo.id_equipamiento) errores.id_equipamiento = "Seleccione un recurso del catálogo.";
    if (!Number.isInteger(Number(asignacionEquipo.cantidad)) || Number(asignacionEquipo.cantidad) < 1 || Number(asignacionEquipo.cantidad) > 1000) errores.cantidad = "Use un número entero entre 1 y 1000; no use letras ni decimales.";
    setErroresAsignacion(errores);
    if (Object.keys(errores).length) return;
    try {
      await api.patch(`/aulas/${asignacionEquipo.id_aula}/equipamiento`, {
        equipamiento: [{ id_equipamiento: Number(asignacionEquipo.id_equipamiento), cantidad: Number(asignacionEquipo.cantidad) }],
      });
      setMensaje("Equipamiento registrado en el aula.");
      setAsignacionEquipo({ id_aula: "", id_equipamiento: "", cantidad: 1 });
      setErroresAsignacion({});
      await cargar();
    } catch (err) {
      setError(err.response?.data?.mensaje || "No se pudo asignar el equipamiento.");
    }
  };

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">Administración</p><h1>Configuración Institucional</h1><p className="muted">Períodos académicos y catálogo de equipamiento.</p></div>
      </div>
      {error && <div className="alert error">{error}</div>}
      {mensaje && <div className="alert success">{mensaje}</div>}
      <div className="configuration-grid">
        <section className="panel">
          <h2>Períodos Académicos</h2>
          <form className="catalog-form" onSubmit={guardarPeriodo} noValidate>
            <label>Nombre{erroresPeriodo.nombre && <span className="field-error">{erroresPeriodo.nombre}</span>}<input value={periodo.nombre} aria-invalid={Boolean(erroresPeriodo.nombre)} maxLength="100" required onChange={(event) => { setPeriodo({ ...periodo, nombre: event.target.value }); setErroresPeriodo({ ...erroresPeriodo, nombre: "" }); }} /></label>
            <label>Fecha de inicio{erroresPeriodo.fecha_inicio && <span className="field-error">{erroresPeriodo.fecha_inicio}</span>}<input type="date" value={periodo.fecha_inicio} aria-invalid={Boolean(erroresPeriodo.fecha_inicio)} required onChange={(event) => { setPeriodo({ ...periodo, fecha_inicio: event.target.value }); setErroresPeriodo({ ...erroresPeriodo, fecha_inicio: "", fecha_fin: "" }); }} /></label>
            <label>Fecha de finalización{erroresPeriodo.fecha_fin && <span className="field-error">{erroresPeriodo.fecha_fin}</span>}<input type="date" value={periodo.fecha_fin} aria-invalid={Boolean(erroresPeriodo.fecha_fin)} required onChange={(event) => { setPeriodo({ ...periodo, fecha_fin: event.target.value }); setErroresPeriodo({ ...erroresPeriodo, fecha_fin: "" }); }} /></label>
            <label>Estado<select value={periodo.estado} onChange={(event) => setPeriodo({ ...periodo, estado: event.target.value })}><option value="planificado">Planificado</option><option value="activo">Activo</option><option value="cerrado">Cerrado</option></select></label>
            <button className="primary">{editando ? "Guardar Cambios" : "Crear Período"}</button>
          </form>
          <div className="catalog-list">
            {periodos.map((item) => (
              <article key={item.id_periodo}>
                <div><strong>{item.nombre}</strong><small>{display(item.fecha_inicio, "fecha_uso")} – {display(item.fecha_fin, "fecha_uso")} · {title(item.estado)}</small></div>
                <button onClick={() => { setEditando(item.id_periodo); setPeriodo({ nombre: item.nombre, fecha_inicio: String(item.fecha_inicio).slice(0, 10), fecha_fin: String(item.fecha_fin).slice(0, 10), estado: item.estado }); }}>Editar</button>
              </article>
            ))}
          </div>
        </section>
        <section className="panel">
          <h2>Catálogo de Equipamiento</h2>
          <form className="catalog-form" onSubmit={guardarEquipo} noValidate>
            <label>Nombre{erroresEquipo.nombre && <span className="field-error">{erroresEquipo.nombre}</span>}<input value={equipo.nombre} aria-invalid={Boolean(erroresEquipo.nombre)} maxLength="100" required onChange={(event) => { setEquipo({ ...equipo, nombre: event.target.value }); setErroresEquipo({ ...erroresEquipo, nombre: "" }); }} /></label>
            <label>Descripción{erroresEquipo.descripcion && <span className="field-error">{erroresEquipo.descripcion}</span>}<textarea value={equipo.descripcion} aria-invalid={Boolean(erroresEquipo.descripcion)} maxLength="300" onChange={(event) => { setEquipo({ ...equipo, descripcion: event.target.value }); setErroresEquipo({ ...erroresEquipo, descripcion: "" }); }} /></label>
            <button className="primary">Agregar Equipamiento</button>
          </form>
          <div className="catalog-list">
            {equipos.map((item) => <article key={item.id_equipamiento}><div><strong>{item.nombre}</strong><small>{item.descripcion || "Sin descripción"}</small></div></article>)}
          </div>
          <h3>Asignar a un Aula</h3>
          <form className="catalog-form" onSubmit={asignarEquipo} noValidate>
            <label>Aula{erroresAsignacion.id_aula && <span className="field-error">{erroresAsignacion.id_aula}</span>}<select required aria-invalid={Boolean(erroresAsignacion.id_aula)} value={asignacionEquipo.id_aula} onChange={(event) => { setAsignacionEquipo({ ...asignacionEquipo, id_aula: event.target.value }); setErroresAsignacion({ ...erroresAsignacion, id_aula: "" }); }}><option value="">Seleccione un aula</option>{aulas.map((item) => <option key={item.id_aula} value={item.id_aula}>{item.edificio} · {item.nombre}</option>)}</select></label>
            <label>Equipamiento{erroresAsignacion.id_equipamiento && <span className="field-error">{erroresAsignacion.id_equipamiento}</span>}<select required aria-invalid={Boolean(erroresAsignacion.id_equipamiento)} value={asignacionEquipo.id_equipamiento} onChange={(event) => { setAsignacionEquipo({ ...asignacionEquipo, id_equipamiento: event.target.value }); setErroresAsignacion({ ...erroresAsignacion, id_equipamiento: "" }); }}><option value="">Seleccione un recurso</option>{equipos.map((item) => <option key={item.id_equipamiento} value={item.id_equipamiento}>{item.nombre}</option>)}</select></label>
            <label>Cantidad{erroresAsignacion.cantidad && <span className="field-error">{erroresAsignacion.cantidad}</span>}<input type="number" min="1" max="1000" required aria-invalid={Boolean(erroresAsignacion.cantidad)} value={asignacionEquipo.cantidad} onChange={(event) => { setAsignacionEquipo({ ...asignacionEquipo, cantidad: event.target.value }); setErroresAsignacion({ ...erroresAsignacion, cantidad: "" }); }} /></label>
            <button type="submit" className="primary wide">Registrar en el Aula</button>
          </form>
        </section>
      </div>
    </>
  );
}

/** Centro personal de avisos; permite leer uno o limpiar todos sin recargar. */
function Notifications() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [, setSuccess] = useState("");
  const [, setUpdatingId] = useState(null);
  const [, setUpdatingAll] = useState(false);
  // Consulta nuevamente para que el contador de no leídas nunca quede obsoleto.
  const cargar = async () => {
    try { setRows((await api.get("/reportes/notificaciones")).data); setError(""); }
    catch (err) { setError(err.response?.data?.mensaje || "No se pudieron cargar las notificaciones."); }
  };
  useEffect(() => { cargar(); }, []);
  // Marca un aviso propio y actualiza la lista con la respuesta persistida.
  const leer = async (id) => {
    setError("");
    setSuccess("");
    setUpdatingId(id);
    try {
      await api.patch(`/reportes/notificaciones/${id}/leer`);
      await cargar();
      setSuccess("Notificación marcada como leída.");
    } catch (err) {
      setError(err.response?.data?.mensaje || "No se pudo marcar la notificación.");
    } finally {
      setUpdatingId(null);
    }
  };
  // Permite limpiar la bandeja completa con una sola acción accesible.
  const leerTodas = async () => {
    setError("");
    setSuccess("");
    setUpdatingAll(true);
    try {
      await api.patch("/reportes/notificaciones/leer-todas");
      await cargar();
      setSuccess("Todas las notificaciones fueron marcadas como leídas.");
    } catch (err) {
      setError(err.response?.data?.mensaje || "No se pudieron marcar todas las notificaciones.");
    } finally {
      setUpdatingAll(false);
    }
  };
  return (
    <>
      <div className="page-heading"><div><p className="eyebrow">Actividad</p><h1>Notificaciones</h1><p className="muted">Avisos sobre préstamos y cambios del sistema.</p></div><button onClick={leerTodas} disabled={!rows.some((item) => !item.leida)}>Marcar Todas como Leídas</button></div>
      {error && <div className="alert error">{error}</div>}
      <section className="panel catalog-list">{rows.length ? rows.map((item) => <article className={item.leida ? "" : "unread"} key={item.id_notificacion}><div><strong>{title(item.tipo)}</strong><p>{item.mensaje}</p><small>{new Date(item.fecha_creacion).toLocaleString("es-CR")}</small></div>{!item.leida && <button onClick={() => leer(item.id_notificacion)}>Marcar como Leída</button>}</article>) : <div className="empty">No hay notificaciones.</div>}</section>
    </>
  );
}

/** Consulta reportes, permite exportarlos como CSV e imprimirlos como PDF. */
function Reports() {
  const [type, setType] = useState("uso-aulas");
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({ fecha_inicio: "", fecha_fin: "", estado: "", id_aula: "", id_usuario: "", id_periodo: "" });
  const [catalogs, setCatalogs] = useState({ aulas: [], usuarios: [], periodos: [] });

  // Los catálogos permiten filtrar por nombres comprensibles y no por números memorizados.
  useEffect(() => {
    Promise.all([api.get("/aulas"), api.get("/usuarios"), api.get("/asignaciones/periodos")])
      .then(([aulas, usuarios, periodos]) => setCatalogs({ aulas: aulas.data, usuarios: usuarios.data, periodos: periodos.data }))
      .catch(() => setError("No se pudieron cargar todos los filtros del reporte."));
  }, []);

  // Solicita a la API el reporte actualmente seleccionado.
  const run = async () => {
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
      if (type === "disponibilidad-semanal" && !params.id_periodo) {
        setError("Seleccione un período académico para consultar la ocupación.");
        return;
      }
      const { data } = await api.get(`/reportes/${type}`, { params });
      setRows(data);
      setError("");
    } catch (err) {
      setError(err.response?.data?.mensaje || "No se pudo generar el reporte.");
    }
  };

  // Escapa comillas y descarga el reporte como CSV compatible con Excel.
  const csv = () => {
    if (!rows.length) {
      return;
    }

    const keys = Object.keys(rows[0]);
    const content = [
      keys.join(","),
      ...rows.map((row) =>
        keys
          .map((key) => `"${String(row[key] ?? "").replaceAll('"', '""')}"`)
          .join(","),
      ),
    ].join("\n");

    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([content], { type: "text/csv" }));
    link.download = `${type}.csv`;
    link.click();
  };

  return (
    <>
      {/* CABECERA ANALÍTICA: separa los reportes de las operaciones CRUD. */}
      <div className="page-heading">
        <div>
          <p className="eyebrow">Análisis</p>
          <h1>Reportes</h1>
          <p className="muted">Estadísticas para la toma de decisiones.</p>
        </div>
      </div>

      {/* CONTROLES: el usuario elige el reporte y luego decide CSV o PDF. */}
      <section className="panel report-controls">
        <select value={type} onChange={(event) => setType(event.target.value)}>
          <option value="uso-aulas">Uso de aulas</option>
          <option value="asignaciones-por-docente">
            Asignaciones por docente
          </option>
          <option value="prestamos-por-estado">Préstamos por estado</option>
          <option value="historial-prestamos">Historial de préstamos</option>
          <option value="disponibilidad-semanal">Ocupación por período</option>
        </select>

        <select value={filters.id_periodo} onChange={(event) => setFilters({ ...filters, id_periodo: event.target.value })}>
          <option value="">Todos los períodos</option>
          {catalogs.periodos.map((item) => <option value={item.id_periodo} key={item.id_periodo}>{item.nombre}</option>)}
        </select>

        <select value={filters.id_aula} onChange={(event) => setFilters({ ...filters, id_aula: event.target.value })}>
          <option value="">Todas las aulas</option>
          {catalogs.aulas.map((item) => <option value={item.id_aula} key={item.id_aula}>{item.edificio} · {item.nombre}</option>)}
        </select>

        <select value={filters.id_usuario} onChange={(event) => setFilters({ ...filters, id_usuario: event.target.value })}>
          <option value="">Todos los usuarios</option>
          {catalogs.usuarios.map((item) => <option value={item.id_usuario} key={item.id_usuario}>{item.nombre} {item.apellido}</option>)}
        </select>

        <select value={filters.estado} onChange={(event) => setFilters({ ...filters, estado: event.target.value })}>
          <option value="">Todos los estados</option><option value="pendiente">Pendiente</option><option value="aprobado">Aprobado</option><option value="rechazado">Rechazado</option><option value="cancelado">Cancelado</option>
        </select>

        <label className="compact-label">Desde<input type="date" value={filters.fecha_inicio} onChange={(event) => setFilters({ ...filters, fecha_inicio: event.target.value })} /></label>
        <label className="compact-label">Hasta<input type="date" min={filters.fecha_inicio} value={filters.fecha_fin} onChange={(event) => setFilters({ ...filters, fecha_fin: event.target.value })} /></label>

        <button className="primary" onClick={run}>
          Generar reporte
        </button>

        <button onClick={csv} disabled={!rows.length}>
          Exportar CSV
        </button>

        <button onClick={() => window.print()} disabled={!rows.length}>
          Imprimir PDF
        </button>
      </section>

      {error && <div className="alert error">{error}</div>}

      {/* RESULTADO: las columnas se generan desde las claves devueltas por la API. */}
      {rows.length > 0 && (
        <section className="panel">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {Object.keys(rows[0]).map((key) => (
                    <th key={key}>{title(key)}</th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {rows.map((row, index) => (
                  <tr key={index}>
                    {Object.keys(rows[0]).map((key) => (
                      <td key={key}>{display(row[key], key)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

/**
 * Componente raíz: controla la sesión, el menú lateral y qué pantalla se muestra.
 * Toda la aplicación autenticada vive dentro de esta estructura común.
 */
function App() {
  const [user, setUser] = useState(leerUsuarioGuardado);
  const [page, setPage] = useState("dashboard");
  const [stats, setStats] = useState({
    aulas: "—",
    asignaciones: "—",
    prestamos: "—",
    usuarios: "—",
  });

  // Recalcula los cuatro indicadores del panel sin impedir que cargue la interfaz.
  const loadStats = async () => {
    if (!localStorage.getItem("token")) {
      return;
    }

    const next = { ...stats };

    const recursos = Object.keys(next).filter(
      (key) => key !== "usuarios" || user?.rol !== "docente",
    );

    await Promise.all(
      recursos.map(async (key) => {
        try {
          const { data } = await api.get(`/${key}`);

          next[key] =
            key === "prestamos"
              ? data.filter((item) => item.estado === "pendiente").length
              : key === "usuarios"
                ? data.filter((item) => item.estado === "activo").length
                : data.length;
        } catch {
          next[key] = "—";
        }
      }),
    );

    setStats(next);
  };

  useEffect(() => {
    if (user) {
      loadStats();
    }
  }, [user]);

  useEffect(() => {
    // El cliente HTTP emite este evento cuando la API informa que el JWT venció.
    const finalizarSesion = () => setUser(null);
    window.addEventListener("sesion-expirada", finalizarSesion);
    return () => window.removeEventListener("sesion-expirada", finalizarSesion);
  }, []);

  if (!user) {
    return <Login onLogin={setUser} />;
  }

  // Oculta opciones que un docente no puede usar; el servidor conserva la autoridad.
  const allowed = modules.filter(
    ([id]) =>
      !(id === "usuarios" && user.rol === "docente") &&
      !(id === "reportes" && user.rol === "docente") &&
      !(id === "configuracion" && user.rol !== "administrador"),
  );

  // Cierra sesión eliminando el JWT y cualquier información local del usuario.
  const logout = () => {
    localStorage.clear();
    setUser(null);
  };

  return (
    <div className="app-shell">
      {/* MENÚ PRINCIPAL: es el único aside que puede ocupar el lateral. */}
      <aside>
        {/* Marca institucional persistente en todos los módulos autenticados. */}
        <img className="utn-logo utn-logo-sidebar" src="/utn-san-carlos.png" alt="UTN Sede Regional de San Carlos" />
        <div className="brand">
          AURA
        </div>

        <p className="nav-kicker">Operación</p>

        <nav>
          {allowed.map(([id, name, icon]) => (
            <button
              type="button"
              key={id}
              className={page === id ? "active" : ""}
              onClick={() => {
                setPage(id);
                document.body.classList.remove("menu-open");
              }}
            >
              <b>{icon}</b>
              {name}
            </button>
          ))}
        </nav>

        <p className="aside-caption">
          Administración Universitaria de Recursos y Aulas · ITI-524.
          <br />
          UTN Sede San Carlos · Ciudad Quesada, Costa Rica.
        </p>

        <div className="aside-user">
          <div className="avatar">
            {user.nombre?.[0]}
            {user.apellido?.[0]}
          </div>

          <div>
            <strong>
              {user.nombre} {user.apellido}
            </strong>
            <small>{title(user.rol)}</small>
          </div>

          <button type="button" onClick={logout} title="Cerrar sesión">
            ↪
          </button>
        </div>
      </aside>

      {/* CABECERA: identifica la sede, el rol y ofrece una salida inmediata. */}
      <header>
        <button
          type="button"
          className="menu"
          onClick={() => document.body.classList.toggle("menu-open")}
        >
          ☰
        </button>

        <span>UTN · Sede San Carlos · Ciudad Quesada</span>

        <div>
          <span className="role">{title(user.rol)}</span>
          <button type="button" onClick={logout}>Salir</button>
        </div>
      </header>

      {/* CONTENIDO: muestra exactamente un módulo según la opción seleccionada. */}
      <main className="content">
        {page === "dashboard" ? (
          <Dashboard go={setPage} stats={stats} user={user} />
        ) : page === "calendario" ? (
          <ReservationsHub user={user} onChanged={loadStats} />
        ) : page === "reportes" ? (
          <Reports />
        ) : page === "notificaciones" ? (
          <Notifications />
        ) : page === "configuracion" ? (
          <Configuration />
        ) : (
          <DataModule kind={page} user={user} onChanged={loadStats} />
        )}
      </main>
    </div>
  );
}

export default App;
