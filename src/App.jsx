/**
 * Interfaz principal de AURA.
 *
 * El archivo reúne el acceso, panel y módulos CRUD de la demostración. Los
 * permisos visibles mejoran la experiencia, pero la autorización definitiva
 * siempre se repite en la API para impedir que alguien la evada desde el navegador.
 */
import { useEffect, useMemo, useState } from "react";
import api from "./api/api";
import "./index.css";

// Menú central: el primer valor es la ruta interna, seguido del texto y el icono.
const modules = [
  ["dashboard", "Resumen", "▦"],
  ["aulas", "Aulas", "⌂"],
  ["asignaciones", "Asignaciones", "▣"],
  ["prestamos", "Préstamos", "↔"],
  ["usuarios", "Usuarios", "♙"],
  ["reportes", "Reportes", "◫"],
];

const labels = {
  aulas: [
    "nombre",
    "edificio",
    "piso",
    "capacidad",
    "tipo",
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

const title = (value = "") =>
  nombresVisibles[value] ||
  value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

const display = (value) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  return String(value).replace("sala_reunion", "Sala de reuniones");
};

const normalizar = (value = "") =>
  String(value)
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const fechaLocal = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const leerUsuarioGuardado = () => {
  try {
    return JSON.parse(localStorage.getItem("usuario") || "null");
  } catch {
    localStorage.removeItem("token");
    localStorage.removeItem("usuario");
    return null;
  }
};

// Validación inmediata para explicar errores antes de enviar los datos a la API.
const validarFormulario = (kind, form, editing = false) => {
  const errores = [];

  if (
    kind === "usuarios" &&
    !/^[a-z0-9._%+-]+@utn\.ac\.cr$/i.test(form.correo)
  ) {
    errores.push("El correo debe ser institucional: @utn.ac.cr.");
  }

  if (
    kind === "usuarios" &&
    !editing &&
    !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,72}$/.test(
      form.contrasena,
    )
  ) {
    errores.push(
      "La contraseña requiere 10 caracteres, mayúscula, minúscula, número y símbolo.",
    );
  }

  if (
    kind === "aulas" &&
    form.capacidad !== "" &&
    (!Number.isInteger(Number(form.capacidad)) ||
      Number(form.capacidad) < 1 ||
      Number(form.capacidad) > 500)
  ) {
    errores.push("La capacidad debe estar entre 1 y 500.");
  }

  if (
    ["prestamos", "asignaciones"].includes(kind) &&
    form.hora_inicio >= form.hora_fin
  ) {
    errores.push("La hora final debe ser posterior a la inicial.");
  }

  if (
    kind === "prestamos" &&
    form.fecha_uso < new Date().toISOString().slice(0, 10)
  ) {
    errores.push("No se permiten préstamos con fecha pasada.");
  }

  if (kind === "prestamos" && form.motivo.trim().length < 10) {
    errores.push("Explique el motivo con al menos 10 caracteres.");
  }

  return errores;
};

function Login({ onLogin }) {
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");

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

  return (
    <main className="login-shell">
      <section className="login-brand">
        <div className="brand">
          <span>AU</span> AURA
        </div>

        <div>
          <p className="eyebrow">
            Universidad Técnica Nacional · Sede San Carlos
          </p>
          <h1>Gestión institucional de aulas.</h1>
          <p>
            Consulta espacios, administra asignaciones y tramita préstamos para
            la comunidad universitaria de Ciudad Quesada.
          </p>
        </div>

        <small>Proyecto Integrador ITI-524 · Ciudad Quesada, San Carlos</small>
      </section>

      <section className="login-panel">
        <form className="login-card" onSubmit={submit}>
          <div className="mobile-brand">AU</div>
          <p className="eyebrow">Bienvenido</p>
          <h2>Iniciar sesión</h2>
          <p className="muted">Ingresa con tus credenciales institucionales.</p>

          <label>
            Correo institucional
            <input
              type="email"
              value={correo}
              onChange={(event) => setCorreo(event.target.value)}
              placeholder="nombre@utn.ac.cr"
              required
            />
          </label>

          <label>
            Contraseña
            <input
              type="password"
              value={contrasena}
              onChange={(event) => setContrasena(event.target.value)}
              placeholder="••••••••"
              required
            />
          </label>

          {error && <div className="alert error">{error}</div>}

          <button className="primary wide" disabled={loading}>
            {loading ? "Ingresando…" : "Ingresar"}
          </button>

          <button
            type="button"
            className="link"
            onClick={() =>
              alert(
                "Solicite el enlace mediante POST /api/auth/recuperar-contrasena.",
              )
            }
          >
            ¿Olvidaste tu contraseña?
          </button>
        </form>
      </section>
    </main>
  );
}

function Dashboard({ go, stats, user }) {
  const cards = [
    ["Aulas registradas", stats.aulas, "aulas"],
    ["Asignaciones activas", stats.asignaciones, "asignaciones"],
    ["Préstamos pendientes", stats.prestamos, "prestamos"],
    ["Usuarios activos", stats.usuarios, "usuarios"],
  ].filter(([, , route]) => route !== "usuarios" || user.rol !== "docente");

  return (
    <>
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

      <div className="stats">
        {cards.map(([name, value, route]) => (
          <button className="stat-card" key={name} onClick={() => go(route)}>
            <span>{name}</span>
            <strong>{value}</strong>
            <small>Ver módulo →</small>
          </button>
        ))}
      </div>

      <section className="panel welcome">
        <div>
          <p className="eyebrow">AURA</p>
          <h2>Gestión clara, decisiones rápidas.</h2>
          <p>
            Utiliza el menú para registrar aulas, administrar horarios, revisar
            solicitudes y consultar estadísticas.
          </p>
        </div>

        <button className="primary" onClick={() => go("aulas")}>
          Consultar aulas
        </button>
      </section>
    </>
  );
}

function DataModule({ kind, user, onChanged }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForms[kind]);
  const [editingId, setEditingId] = useState(null);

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
  const [ahora, setAhora] = useState(new Date());

  const canCreate =
    kind === "prestamos" ||
    user.rol === "administrador" ||
    (kind === "asignaciones" && user.rol === "coordinador");

  const puedeEditar =
    user.rol === "administrador" ||
    (kind === "asignaciones" && user.rol === "coordinador");
  const mostrarAcciones = kind === "prestamos" || puedeEditar;

  useEffect(() => {
    const temporizador = setInterval(() => {
      setAhora(new Date());
    }, 60000);

    return () => clearInterval(temporizador);
  }, []);

  useEffect(() => {
    setQuery("");
    setEdificioFiltro("todos");
    setDisponibilidadFiltro("todos");
    setOpen(false);
    setEditingId(null);
    setForm(emptyForms[kind]);
  }, [kind]);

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

  useEffect(() => {
    load();
  }, [kind]);

  useEffect(() => {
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

  const estaDentroDelHorario = (inicio, fin) => {
    if (!inicio || !fin) {
      return false;
    }

    const horaInicio = String(inicio).slice(0, 5);
    const horaFin = String(fin).slice(0, 5);

    return horaActual >= horaInicio && horaActual < horaFin;
  };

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

  const edificios = useMemo(() => {
    const lista = rows.map((row) => row.edificio).filter(Boolean);
    return [...new Set(lista)].sort();
  }, [rows]);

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

      return coincideBusqueda && coincideEdificio && coincideDisponibilidad;
    });
  }, [
    aulasConDisponibilidad,
    query,
    edificioFiltro,
    disponibilidadFiltro,
    kind,
  ]);

  const aulasDelEdificio = useMemo(() => {
    if (kind !== "aulas") {
      return [];
    }

    return aulasConDisponibilidad.filter(
      (aula) => edificioFiltro === "todos" || aula.edificio === edificioFiltro,
    );
  }, [kind, aulasConDisponibilidad, edificioFiltro]);

  const resumenAulas = useMemo(() => {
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

  const save = async (event) => {
    event.preventDefault();
    setError("");

    const errores = validarFormulario(kind, form, Boolean(editingId));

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
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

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

  const claseBadge = (key, value) => {
    if (!["estado", "disponibilidad"].includes(key)) {
      return "";
    }

    return `badge ${normalizar(value).replaceAll(" ", "-")}`;
  };

  const rowKey = (row, index) =>
    row.id_aula ||
    row.id_asignacion ||
    row.id_prestamo ||
    row.id_usuario ||
    index;

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Administración</p>
          <h1>{title(kind)}</h1>
          <p className="muted">{filtered.length} registros encontrados</p>
        </div>

        {canCreate && (
          <button
            className="primary"
            onClick={() => {
              if (open) {
                setOpen(false);
                setEditingId(null);
                setForm(emptyForms[kind]);
              } else {
                setEditingId(null);
                setForm(emptyForms[kind]);
                setOpen(true);
              }
            }}
          >
            {open ? "Cerrar" : "+ Nuevo registro"}
          </button>
        )}
      </div>

      {open && (
        <form className="panel form-grid" onSubmit={save}>
          {Object.entries(form)
            .filter(([key]) => !(editingId && key === "contrasena"))
            .map(([key, value]) => (
            <label key={key}>
              {title(key)}

              {key === "tipo" ? (
                <select
                  value={value}
                  onChange={(event) =>
                    setForm({ ...form, [key]: event.target.value })
                  }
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
                  value={value}
                  onChange={(event) =>
                    setForm({ ...form, [key]: event.target.value })
                  }
                >
                  <option value="docente">Docente</option>
                  <option value="coordinador">Coordinador</option>
                  <option value="administrador">Administrador</option>
                </select>
              ) : key === "dia_semana" ? (
                <select
                  value={value}
                  onChange={(event) =>
                    setForm({ ...form, [key]: event.target.value })
                  }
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
                  value={value}
                  onChange={(event) =>
                    setForm({ ...form, [key]: event.target.value })
                  }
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
                  value={value}
                  onChange={(event) =>
                    setForm({ ...form, [key]: event.target.value })
                  }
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
                  value={value}
                  onChange={(event) =>
                    setForm({ ...form, [key]: event.target.value })
                  }
                  required
                >
                  <option value="">Seleccione un período</option>

                  {catalogs.periodos.map((periodo) => (
                    <option key={periodo.id_periodo} value={periodo.id_periodo}>
                      {periodo.nombre}
                    </option>
                  ))}
                </select>
              ) : (
                <input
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
                  onChange={(event) =>
                    setForm({ ...form, [key]: event.target.value })
                  }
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

          <button className="primary">
            {editingId ? "Guardar cambios" : "Guardar"}
          </button>
        </form>
      )}

      {error && <div className="alert error">{error}</div>}

      {kind === "aulas" && (
        <section className="aulas-resumen">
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

      <section className="panel">
        <div className="toolbar aulas-toolbar">
          <input
            className="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Buscar en ${kind}…`}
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
            </>
          )}

          <button onClick={load}>Actualizar</button>
        </div>

        {kind === "aulas" && (
          <p className="availability-time">
            Disponibilidad calculada para {diaActual}, {horaActual}
          </p>
        )}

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

                  {mostrarAcciones && <th>Acciones</th>}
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
                          {display(row[key])}
                        </span>
                      </td>
                    ))}

                    {mostrarAcciones && (
                      <td data-label="Acciones">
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

function Reports() {
  const [type, setType] = useState("uso-aulas");
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");

  const run = async () => {
    try {
      const { data } = await api.get(`/reportes/${type}`);
      setRows(data);
      setError("");
    } catch (err) {
      setError(err.response?.data?.mensaje || "No se pudo generar el reporte.");
    }
  };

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
      <div className="page-heading">
        <div>
          <p className="eyebrow">Análisis</p>
          <h1>Reportes</h1>
          <p className="muted">Estadísticas para la toma de decisiones.</p>
        </div>
      </div>

      <section className="panel report-controls">
        <select value={type} onChange={(event) => setType(event.target.value)}>
          <option value="uso-aulas">Uso de aulas</option>
          <option value="asignaciones-por-docente">
            Asignaciones por docente
          </option>
          <option value="prestamos-por-estado">Préstamos por estado</option>
        </select>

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
                      <td key={key}>{display(row[key])}</td>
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

function App() {
  const [user, setUser] = useState(leerUsuarioGuardado);
  const [page, setPage] = useState("dashboard");
  const [stats, setStats] = useState({
    aulas: "—",
    asignaciones: "—",
    prestamos: "—",
    usuarios: "—",
  });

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
    const finalizarSesion = () => setUser(null);
    window.addEventListener("sesion-expirada", finalizarSesion);
    return () => window.removeEventListener("sesion-expirada", finalizarSesion);
  }, []);

  if (!user) {
    return <Login onLogin={setUser} />;
  }

  const allowed = modules.filter(
    ([id]) =>
      !(id === "usuarios" && user.rol === "docente") &&
      !(id === "reportes" && user.rol === "docente"),
  );

  const logout = () => {
    localStorage.clear();
    setUser(null);
  };

  return (
    <div className="app-shell">
      <aside>
        <div className="brand">
          <span>AU</span> AURA
        </div>

        <p className="nav-kicker">Operación</p>

        <nav>
          {allowed.map(([id, name, icon]) => (
            <button
              key={id}
              className={page === id ? "active" : ""}
              onClick={() => setPage(id)}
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

          <button onClick={logout} title="Cerrar sesión">
            ↪
          </button>
        </div>
      </aside>

      <header>
        <button
          className="menu"
          onClick={() => document.body.classList.toggle("menu-open")}
        >
          ☰
        </button>

        <span>UTN · Sede San Carlos · Ciudad Quesada</span>

        <div>
          <span className="role">{title(user.rol)}</span>
          <button onClick={logout}>Salir</button>
        </div>
      </header>

      <main className="content">
        {page === "dashboard" ? (
          <Dashboard go={setPage} stats={stats} user={user} />
        ) : page === "reportes" ? (
          <Reports />
        ) : (
          <DataModule kind={page} user={user} onChanged={loadStats} />
        )}
      </main>
    </div>
  );
}

export default App;
