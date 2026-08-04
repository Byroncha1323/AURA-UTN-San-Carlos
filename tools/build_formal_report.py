from pathlib import Path
from docx import Document
from docx.shared import Cm, Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.section import WD_SECTION
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output" / "docs"
OUT.mkdir(parents=True, exist_ok=True)
OUTPUT = OUT / "ITI-524-Informe-Final-AURA.docx"
IMAGES = Path(r"C:\Users\Usuario\Downloads\New folder (2)")
INVENTORY_IMAGE = Path(r"C:\Users\Usuario\AppData\Local\Temp\codex-clipboard-34b30e31-f662-49cb-93bf-01c1b2b55193.png")

GREEN = "1F765F"
DARK = "172238"
MUTED = "66756E"
LIGHT = "E6EFE9"
GOLD = "D9B65D"

doc = Document()
sec = doc.sections[0]
sec.page_width, sec.page_height = Cm(21.59), Cm(27.94)
sec.top_margin = sec.bottom_margin = Cm(2.5)
sec.left_margin, sec.right_margin = Cm(3), Cm(2.5)
sec.header_distance = Cm(1.25)
sec.footer_distance = Cm(1.25)

styles = doc.styles
normal = styles["Normal"]
normal.font.name = "Arial"
normal._element.rPr.rFonts.set(qn("w:ascii"), "Arial")
normal._element.rPr.rFonts.set(qn("w:hAnsi"), "Arial")
normal.font.size = Pt(12)
normal.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
normal.paragraph_format.line_spacing = 1.5
normal.paragraph_format.space_after = Pt(6)

for name, size, color, before, after in [
    ("Heading 1", 16, GREEN, 16, 8),
    ("Heading 2", 14, GREEN, 12, 6),
    ("Heading 3", 12, DARK, 8, 4),
]:
    s = styles[name]
    s.font.name = "Arial"
    s._element.rPr.rFonts.set(qn("w:ascii"), "Arial")
    s._element.rPr.rFonts.set(qn("w:hAnsi"), "Arial")
    s.font.size = Pt(size)
    s.font.bold = True
    s.font.color.rgb = RGBColor.from_string(color)
    s.paragraph_format.space_before = Pt(before)
    s.paragraph_format.space_after = Pt(after)
    s.paragraph_format.keep_with_next = True

def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)

def set_cell_width(cell, dxa):
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_w = tc_pr.find(qn("w:tcW"))
    if tc_w is None:
        tc_w = OxmlElement("w:tcW")
        tc_pr.append(tc_w)
    tc_w.set(qn("w:w"), str(dxa))
    tc_w.set(qn("w:type"), "dxa")

def add_table(headers, rows, widths=None):
    table = doc.add_table(rows=1, cols=len(headers))
    table.autofit = False
    table.style = "Table Grid"
    for i, text in enumerate(headers):
        cell = table.rows[0].cells[i]
        cell.text = text
        set_cell_shading(cell, GREEN)
        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        for run in cell.paragraphs[0].runs:
            run.font.name = "Arial"
            run.font.size = Pt(9)
            run.font.bold = True
            run.font.color.rgb = RGBColor(255, 255, 255)
        if widths: set_cell_width(cell, widths[i])
    for row in rows:
        cells = table.add_row().cells
        for i, value in enumerate(row):
            cells[i].text = str(value)
            cells[i].vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            if widths: set_cell_width(cells[i], widths[i])
            for p in cells[i].paragraphs:
                p.paragraph_format.space_after = Pt(2)
                p.paragraph_format.line_spacing = 1.0
                for run in p.runs:
                    run.font.name = "Arial"
                    run.font.size = Pt(9)
        if len(table.rows) % 2 == 1:
            for cell in cells: set_cell_shading(cell, "F2F6F3")
    doc.add_paragraph()
    return table

def add_bullets(items):
    for item in items:
        p = doc.add_paragraph(style="List Bullet")
        p.paragraph_format.left_indent = Cm(0.7)
        p.paragraph_format.first_line_indent = Cm(-0.35)
        p.add_run(item)

def add_numbered(items):
    for item in items:
        p = doc.add_paragraph(style="List Bullet")
        p.paragraph_format.left_indent = Cm(0.7)
        p.paragraph_format.first_line_indent = Cm(-0.35)
        p.add_run(item)

def add_caption(text):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(3)
    p.paragraph_format.space_after = Pt(8)
    r = p.add_run(text)
    r.italic = True
    r.font.size = Pt(10)
    r.font.color.rgb = RGBColor.from_string(MUTED)

def add_image(filename, caption, width=6.25):
    path = IMAGES / filename
    if path.exists():
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.keep_with_next = True
        p.add_run().add_picture(str(path), width=Inches(width))
        add_caption(caption)

def add_image_path(path, caption, width=5.0):
    if path.exists():
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.keep_with_next = True
        p.add_run().add_picture(str(path), width=Inches(width))
        add_caption(caption)

def page_break():
    doc.add_page_break()

def add_page_number(paragraph):
    paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    run = paragraph.add_run("Página ")
    fld = OxmlElement("w:fldSimple")
    fld.set(qn("w:instr"), "PAGE")
    run._r.addnext(fld)

# Header/footer.
header = sec.header.paragraphs[0]
header.text = "AURA | Informe final ITI-524"
header.alignment = WD_ALIGN_PARAGRAPH.RIGHT
for run in header.runs:
    run.font.name = "Arial"; run.font.size = Pt(9)
    run.font.color.rgb = RGBColor.from_string(MUTED)
add_page_number(sec.footer.paragraphs[0])

# Cover.
for _ in range(4): doc.add_paragraph()
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run("UNIVERSIDAD TÉCNICA NACIONAL")
r.bold = True; r.font.name = "Arial"; r.font.size = Pt(16); r.font.color.rgb = RGBColor.from_string(GREEN)
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run("SEDE SAN CARLOS")
r.bold = True; r.font.size = Pt(13)
doc.add_paragraph()
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run("AURA")
r.bold = True; r.font.size = Pt(28); r.font.color.rgb = RGBColor.from_string(DARK)
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run("Administración Universitaria de Recursos y Aulas")
r.font.size = Pt(16); r.font.color.rgb = RGBColor.from_string(GREEN)
for _ in range(3): doc.add_paragraph()
for line in [
    "Curso: ITI-524 Proyecto Integrador I y Desarrollo de Software I",
    "Facilitadora: MSc. Linnette Roldán Morales",
    "Realizado por: Byron Chacón y Yeritzon Salinas",
    "Sede San Carlos, 2026",
]:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run(line).bold = "Realizado" in line
page_break()

doc.add_heading("Resumen ejecutivo", level=1)
doc.add_paragraph(
    "AURA es una solución web para centralizar el registro, consulta, asignación y préstamo "
    "de espacios físicos de la Universidad Técnica Nacional, Sede San Carlos. El proyecto responde "
    "a la dificultad de conocer la disponibilidad real de aulas y evitar cruces de horario cuando "
    "las solicitudes se administran mediante medios dispersos."
)
doc.add_paragraph(
    "La solución utiliza React y Vite en la capa de presentación, Node.js con Express para la API "
    "REST y Microsoft SQL Server como sistema gestor de datos. Incluye autenticación JWT, cifrado "
    "bcrypt, permisos por rol, validaciones institucionales, procedimientos de detección de "
    "conflictos, auditoría, reportes y un modo de demostración para evaluación."
)
add_table(
    ["Resultado", "Alcance implementado"],
    [
        ("Gestión operativa", "Aulas, usuarios, asignaciones y préstamos."),
        ("Seguridad", "JWT, bcrypt, CORS, roles, límites de acceso y validación."),
        ("Información", "Disponibilidad, historial, indicadores y exportación."),
        ("Calidad", "Compilación, lint, pruebas automatizadas y recorrido funcional."),
    ],
    [2200, 7160],
)

doc.add_heading("Índice general", level=1)
toc = [
    ("Introducción", "4"), ("Capítulo I. Análisis de requerimientos", "5"),
    ("Capítulo II. Diseño y arquitectura", "10"), ("Capítulo III. Desarrollo", "15"),
    ("Capítulo IV. Plan de pruebas", "20"), ("Conclusiones", "23"),
    ("Recomendaciones", "24"), ("Bibliografía", "25"), ("Anexos", "26"),
]
add_table(["Sección", "Página"], toc, [8000, 1360])
doc.add_heading("Índice de tablas", level=2)
add_bullets([
    "Tabla 1. Requerimientos funcionales priorizados.",
    "Tabla 2. Requerimientos no funcionales.",
    "Tabla 3. Roles y permisos.",
    "Tabla 4. Componentes de arquitectura.",
    "Tabla 5. Casos de prueba y resultados.",
])
doc.add_heading("Índice de figuras", level=2)
add_bullets([
    "Figura 1. Pantalla institucional de acceso.",
    "Figura 2. Panel general de AURA.",
    "Figura 3. Reportes y estadísticas.",
    "Figura 4. Gestión de usuarios.",
    "Figura 5. Inventario institucional suministrado para Eco Campus y Lourdes.",
])
page_break()

doc.add_heading("Introducción", level=1)
doc.add_heading("Contexto del problema", level=2)
doc.add_paragraph(
    "La Sede San Carlos utiliza aulas, laboratorios y salas para actividades académicas y "
    "administrativas. Cuando la disponibilidad se consulta mediante comunicaciones informales o "
    "archivos separados, se dificulta confirmar el estado del espacio, rastrear responsables y "
    "detectar traslapes antes de aprobar una solicitud."
)
doc.add_heading("Importancia y justificación", level=2)
doc.add_paragraph(
    "Una plataforma centralizada reduce tiempos de coordinación, conserva evidencia de cada "
    "operación y ofrece información útil para planificar la capacidad institucional. El sistema "
    "también aplica controles de seguridad acordes con el tratamiento de datos de funcionarios."
)
doc.add_heading("Objetivo general", level=2)
doc.add_paragraph(
    "Desarrollar un sistema web seguro y adaptable que permita controlar la asignación académica, "
    "la disponibilidad y el préstamo temporal de aulas de la UTN, Sede San Carlos."
)
doc.add_heading("Etapas del proyecto", level=2)
add_numbered([
    "Analizar la problemática, los actores, las reglas y los requerimientos.",
    "Diseñar la base de datos, arquitectura, interfaces y componentes.",
    "Implementar módulos CRUD, procesos, consultas, reportes y controles.",
    "Ejecutar pruebas funcionales, técnicas, visuales y de validación.",
])

page_break()
doc.add_heading("Capítulo I. Análisis de requerimientos", level=1)
doc.add_heading("1.1 Descripción de la situación", level=2)
doc.add_paragraph(
    "El proceso requiere identificar aulas disponibles, registrar horarios recurrentes, tramitar "
    "solicitudes extraordinarias y mantener trazabilidad. Se reconocen tres actores: administrador, "
    "coordinador y docente. Cada actor dispone únicamente de las acciones necesarias para su función."
)
doc.add_heading("1.2 Alcance", level=2)
add_bullets([
    "Aplicación web adaptable para navegadores actuales.",
    "Administración de usuarios, roles, aulas, equipamiento y periodos.",
    "Asignaciones académicas recurrentes y préstamos por fecha y horario.",
    "Detección de conflictos y consulta de disponibilidad.",
    "Reportes, exportación, notificaciones y auditoría.",
    "Inventario de 37 espacios: 25 en Eco Campus y 12 en Lourdes.",
])
doc.add_heading("1.3 Limitaciones", level=2)
add_bullets([
    "No incluye una aplicación móvil nativa.",
    "La entrega de correos depende de credenciales SMTP institucionales.",
    "La disponibilidad representa los registros del sistema; no utiliza sensores físicos.",
])
doc.add_heading("1.4 Requerimientos funcionales", level=2)
functional = [
    ("RF-001", "Registrar y modificar aulas, capacidad, tipo y equipamiento.", "Administrador", "Alta"),
    ("RF-002", "Gestionar asignaciones por periodo lectivo.", "Admin./Coordinador", "Alta"),
    ("RF-003", "Solicitar préstamos temporales.", "Docente", "Alta"),
    ("RF-004", "Aprobar o rechazar préstamos.", "Admin./Coordinador", "Alta"),
    ("RF-005", "Consultar disponibilidad en tiempo real.", "Todos", "Alta"),
    ("RF-006", "Administrar usuarios y docentes.", "Administrador", "Alta"),
    ("RF-007", "Asignar roles y permisos.", "Administrador", "Alta"),
    ("RF-009", "Gestionar periodos académicos.", "Admin./Coordinador", "Alta"),
    ("RF-010", "Generar reportes de uso y asignaciones.", "Admin./Coordinador", "Alta"),
    ("RF-014", "Notificar cambios de estado.", "Sistema", "Media"),
    ("RF-015", "Autenticar por correo y contraseña.", "Todos", "Alta"),
    ("RF-016", "Recuperar contraseña por correo.", "Todos", "Media"),
    ("RF-017", "Detectar conflictos de horario.", "Sistema", "Alta"),
    ("RF-018", "Exportar resultados.", "Admin./Coordinador", "Media"),
    ("RF-022", "Visualizar ocupación por periodo.", "Todos", "Alta"),
    ("RF-023", "Cancelar préstamos permitidos.", "Docente/Admin.", "Media"),
]
add_table(["ID", "Requerimiento", "Actor", "Prioridad"], functional, [1000, 5300, 1900, 1160])

doc.add_heading("1.5 Requerimientos no funcionales", level=2)
nonfunctional = [
    ("RNF-001", "Contraseñas protegidas con bcrypt."),
    ("RNF-002", "Rutas privadas protegidas mediante JWT."),
    ("RNF-003", "Autorización por roles en el servidor."),
    ("RNF-004", "Respuesta objetivo menor a dos segundos en operación normal."),
    ("RNF-006", "Compatibilidad con Chrome, Firefox, Edge y Safari actuales."),
    ("RNF-007", "Interfaz clara y adaptable sin capacitación especializada."),
    ("RNF-009", "Código modular, documentado y verificable."),
    ("RNF-010", "Claves foráneas, restricciones y transacciones para integridad."),
    ("RNF-011", "Registro de operaciones críticas en auditoría."),
    ("RNF-013", "Datos personales limitados a usuarios autorizados."),
    ("RNF-014", "Script reproducible y estrategia de respaldo de SQL Server."),
]
add_table(["ID", "Criterio verificable"], nonfunctional, [1400, 7960])
doc.add_heading("1.6 Reglas de negocio", level=2)
add_numbered([
    "Una asignación o préstamo no puede traslaparse con otro registro activo del mismo espacio.",
    "El docente solo consulta y cancela sus propias solicitudes.",
    "Únicamente administrador o coordinador puede aprobar o rechazar préstamos.",
    "Un rechazo debe conservar una justificación y un revisor.",
    "Los correos de usuarios deben pertenecer al dominio institucional @utn.ac.cr.",
    "Las fechas de préstamo no pueden estar en el pasado y la hora final debe ser posterior.",
])

page_break()
doc.add_heading("Capítulo II. Diseño y arquitectura", level=1)
doc.add_heading("2.1 Arquitectura de la solución", level=2)
doc.add_paragraph(
    "Se adoptó una arquitectura web por capas. React concentra la experiencia del usuario; Axios "
    "centraliza la comunicación; Express expone recursos REST; los middleware aplican autenticación, "
    "roles, seguridad y auditoría; los controladores contienen procesos; y SQL Server conserva los datos."
)
layers = [
    ("Presentación", "React, formularios, tablas, navegación adaptable."),
    ("Cliente API", "Axios, URL configurable, encabezado Bearer y sesiones."),
    ("Rutas", "Recursos REST y métodos HTTP."),
    ("Seguridad", "JWT, roles, CORS, límites y encabezados."),
    ("Validación", "Correo, contraseña, fechas, horas, capacidad y textos."),
    ("Negocio", "Disponibilidad, conflictos, revisión y cancelación."),
    ("Persistencia", "Sequelize, consultas parametrizadas y SQL Server."),
    ("Auditoría", "Registro de mutaciones institucionales."),
]
add_table(["Capa", "Responsabilidad"], layers, [2200, 7160])
doc.add_heading("2.2 Diseño de base de datos", level=2)
doc.add_paragraph(
    "El modelo relacional utiliza las entidades Usuarios, Periodos_Academicos, Aulas, Equipamiento, "
    "Aula_Equipamiento, Asignaciones, Prestamos, Notificaciones y Auditoria. Las restricciones CHECK "
    "limitan estados y valores; las claves foráneas preservan relaciones; y los índices optimizan "
    "consultas por aula, periodo, fecha y horario."
)
add_table(
    ["Tabla", "Propósito", "Relaciones principales"],
    [
        ("Usuarios", "Credenciales, rol y estado.", "Asignaciones, préstamos y notificaciones."),
        ("Aulas", "Capacidad, ubicación, tipo y estado.", "Equipamiento, asignaciones y préstamos."),
        ("Asignaciones", "Ocupación académica recurrente.", "Aula, periodo, docente y coordinador."),
        ("Prestamos", "Solicitud extraordinaria por fecha.", "Aula, solicitante y revisor."),
        ("Auditoria", "Trazabilidad de mutaciones.", "Usuario y recurso afectado."),
    ],
    [1800, 3500, 4060],
)
doc.add_heading("2.2.1 Inventario institucional de espacios", level=3)
doc.add_paragraph(
    "El catálogo se ajustó a la información institucional suministrada: 25 espacios en Eco Campus "
    "y 12 en Lourdes, para un total de 37. La fuente no indica capacidades, por lo que el diseño "
    "permite conservar ese dato como pendiente hasta que sea validado por la administración; no se "
    "asignan capacidades ficticias."
)
inventory = [
    ("Eco Campus", "1", "301, 302, 303, 304, 305 y 306", "Aulas"),
    ("Eco Campus", "2", "307, 308 y 309", "Aulas"),
    ("Eco Campus", "3", "310, 311, 312, 313, 314 y 315", "Aulas"),
    ("Eco Campus", "5", "316, 317, 318 y 321", "Aulas"),
    ("Eco Campus", "5", "319 y 320", "Laboratorios COFI"),
    ("Eco Campus", "5", "322", "Laboratorio AGRH"),
    ("Eco Campus", "5", "323 y 324", "Laboratorios DOC."),
    ("Eco Campus", "2", "Auditorio", "Auditorio"),
    ("Lourdes", "1", "Aula 101", "Aula"),
    ("Lourdes", "1", "Biblioteca", "Biblioteca"),
    ("Lourdes", "1", "Lab 101, Lab 105 y Lab Química", "Laboratorios"),
    ("Lourdes", "2", "Lab 108, Lab 102 y Lab 104", "Laboratorios"),
    ("Lourdes", "2", "Aula 103 y Aula 102", "Aulas"),
    ("Lourdes", "2", "Comedor Est1 y Comedor Est2", "Comedores"),
]
add_table(["Sede", "Piso", "Espacios", "Clasificación"], inventory, [1700, 700, 4400, 2560])
add_image_path(INVENTORY_IMAGE, "Figura 5. Inventario institucional suministrado para Eco Campus y Lourdes.")
doc.add_heading("2.3 Seguridad", level=2)
add_bullets([
    "Hash bcrypt con costo 10 y contraseñas entre 10 y 72 caracteres.",
    "Token JWT con vigencia de ocho horas.",
    "Límite de diez intentos de acceso por dirección en quince minutos.",
    "CORS limitado a orígenes autorizados y solicitudes JSON de máximo 100 KB.",
    "Consultas parametrizadas para impedir inyección SQL.",
    "Encabezados nosniff, DENY para marcos y política restrictiva de permisos.",
])
doc.add_heading("2.4 Diseño de interfaz", level=2)
doc.add_paragraph(
    "La identidad AURA emplea la paleta azul institucional de la UTN, fondo neutro, navegación lateral "
    "persistente, tarjetas blancas y tablas legibles. El diseño prioriza jerarquía, contraste, estados "
    "visibles y adaptación para pantallas pequeñas."
)
add_image("WhatsApp Image 2026-07-10 at 10.09.58 PM.jpeg", "Figura 1. Referencia visual de la pantalla institucional de acceso.")
add_image("WhatsApp Image 2026-07-10 at 10.10.28 PM.jpeg", "Figura 2. Referencia visual del panel general.")
add_image("WhatsApp Image 2026-07-10 at 10.11.07 PM.jpeg", "Figura 3. Referencia visual del módulo de reportes.")
add_image("WhatsApp Image 2026-07-10 at 10.11.40 PM.jpeg", "Figura 4. Referencia visual del módulo de usuarios.")

page_break()
doc.add_heading("Capítulo III. Desarrollo", level=1)
doc.add_heading("3.1 Preparación de la base de datos", level=2)
doc.add_paragraph(
    "El archivo server/database/01_aura.sql crea la base AURA, sus tablas, restricciones, "
    "índices, catálogos, cuenta inicial y procedimientos de conflicto, disponibilidad e informes. "
    "La configuración se mantiene fuera del repositorio mediante server/.env."
)
doc.add_heading("3.2 Módulos CRUD", level=2)
add_table(
    ["Módulo", "Operaciones implementadas", "Validaciones principales"],
    [
        ("Aulas", "Listar, crear, consultar, modificar y equipar.", "Nombre único, tipo y capacidad 1-500."),
        ("Usuarios", "Listar, crear, editar, activar y desactivar.", "Correo UTN, rol y contraseña robusta."),
        ("Asignaciones", "Listar, crear, actualizar y cancelar.", "Periodo, docente, día y conflicto."),
        ("Préstamos", "Solicitar, revisar y cancelar.", "Fecha futura, rango horario y propiedad."),
        ("Reportes", "Uso, historial, estados y exportación.", "Permisos y filtros."),
    ],
    [1500, 4200, 3660],
)
doc.add_heading("3.3 Procesos y consultas", level=2)
doc.add_paragraph(
    "Los procedimientos sp_DetectarConflictoAsignacion y sp_DetectarConflictoPrestamo comparan "
    "intervalos mediante las condiciones inicio < fin_existente y fin > inicio_existente. La "
    "disponibilidad excluye espacios con registros activos; los reportes agregan asignaciones y "
    "préstamos por aula, docente, estado y periodo."
)
doc.add_heading("3.4 Autenticación y recuperación", level=2)
doc.add_paragraph(
    "El acceso verifica un correo institucional activo y compara la contraseña con bcrypt. Después "
    "emite un JWT que la interfaz incluye en cada solicitud. La recuperación genera un token de quince "
    "minutos y, en producción, envía un enlace por SMTP institucional configurable."
)
doc.add_heading("3.5 Modo de demostración", level=2)
doc.add_paragraph(
    "Para evaluación sin alterar la configuración local de SQL Server, DEMO_MODE=true activa datos "
    "temporales en memoria. Este modo permite recorrer la interfaz, pero no sustituye la persistencia "
    "institucional y reinicia los datos al detener la API."
)

doc.add_heading("Capítulo IV. Plan de pruebas", level=1)
doc.add_heading("4.1 Objetivo", level=2)
doc.add_paragraph(
    "Verificar que las funciones críticas operen según los requerimientos, que entradas inválidas sean "
    "rechazadas y que la compilación no presente errores antes de la entrega."
)
doc.add_heading("4.2 Tipos de prueba", level=2)
add_bullets([
    "Pruebas unitarias de validación con node:test.",
    "Pruebas funcionales de autenticación, navegación, altas y reportes.",
    "Pruebas de API y reglas de autorización.",
    "Compilación de producción con Vite.",
    "Análisis estático con ESLint.",
    "Inspección visual en navegador de escritorio.",
])
tests = [
    ("CP-001", "Correo institucional válido", "persona@utn.ac.cr", "Aceptado", "Aprobado"),
    ("CP-002", "Correo externo", "persona@gmail.com", "Rechazado", "Aprobado"),
    ("CP-003", "Contraseña robusta", "AdminUTN#2026", "Aceptada", "Aprobado"),
    ("CP-004", "Horario invertido", "10:00-08:00", "Rechazado", "Aprobado"),
    ("CP-005", "Fecha pasada", "2020-01-01", "Rechazada", "Aprobado"),
    ("CP-006", "Crear aula", "Aula 204, capacidad 42", "Registro visible", "Aprobado"),
    ("CP-007", "Generar reporte", "Uso de aulas", "Tabla con resultados", "Aprobado"),
    ("CP-008", "Compilar frontend", "npm run build", "Sin errores", "Aprobado"),
    ("CP-009", "Analizar código", "npm run lint", "Sin errores", "Aprobado"),
]
add_table(["ID", "Escenario", "Dato", "Esperado", "Resultado"], tests, [900, 2400, 2200, 2300, 1560])
doc.add_heading("4.3 Resultado general", level=2)
doc.add_paragraph(
    "La compilación de producción y ESLint finalizaron correctamente. Las cinco pruebas unitarias "
    "quedaron aprobadas y el recorrido manual confirmó inicio de sesión, panel, creación/listado de "
    "aulas y generación de reportes sin errores en la consola del navegador."
)
doc.add_heading("4.4 Criterios de aceptación", level=2)
add_bullets([
    "Cero errores de compilación o lint.",
    "Todos los casos críticos aprobados.",
    "Acciones no autorizadas devuelven 401 o 403.",
    "Entradas inválidas devuelven mensajes comprensibles sin exponer detalles internos.",
    "La interfaz mantiene legibilidad en escritorio y móvil.",
])

doc.add_heading("Conclusiones", level=1)
add_numbered([
    "AURA centraliza procesos que antes podían quedar dispersos y mejora la trazabilidad.",
    "La separación por capas permite mantener la interfaz, reglas y persistencia de forma independiente.",
    "La detección de conflictos y las restricciones de base de datos reducen inconsistencias operativas.",
    "Los controles de autenticación, roles, validación y auditoría preparan la solución para un entorno institucional.",
    "Las pruebas automatizadas y manuales ofrecen evidencia reproducible del estado de la entrega.",
])
doc.add_heading("Recomendaciones", level=1)
add_bullets([
    "Configurar SQL Server con una cuenta de mínimo privilegio y respaldos automáticos.",
    "Sustituir las credenciales iniciales antes de producción.",
    "Configurar SMTP institucional y verificar políticas de entrega.",
    "Incorporar pruebas de integración con una base de datos aislada.",
    "Agregar métricas de disponibilidad y alertas operativas.",
    "Revisar dependencias periódicamente y atender vulnerabilidades reportadas por npm audit.",
])
doc.add_heading("Bibliografía", level=1)
for ref in [
    "Microsoft. (2026). SQL Server documentation. https://learn.microsoft.com/sql/",
    "Node.js. (2026). Node.js documentation. https://nodejs.org/docs/",
    "React. (2026). React documentation. https://react.dev/",
    "Express.js. (2026). Express web framework documentation. https://expressjs.com/",
    "OWASP Foundation. (2021). OWASP Application Security Verification Standard.",
    "Universidad Técnica Nacional. (2026). Guía para la Presentación de un Documento Formal, ITI-524.",
]:
    doc.add_paragraph(ref)

doc.add_heading("Anexos", level=1)
doc.add_heading("Anexo A. Estructura del repositorio", level=2)
add_bullets([
    "src/: interfaz React, estilos y cliente API.",
    "server/controllers/: reglas y procesos.",
    "server/routes/: endpoints REST.",
    "server/middleware/: autenticación, roles, seguridad y auditoría.",
    "server/database/: instalación reproducible de SQL Server.",
    "server/tests/: pruebas automatizadas.",
])
doc.add_heading("Anexo B. Puesta en marcha", level=2)
add_numbered([
    "Copiar server/.env.example como server/.env y completar valores.",
    "Ejecutar server/database/01_aura.sql en SQL Server Management Studio.",
    "Instalar dependencias con npm ci en la raíz y en server.",
    "Iniciar la API con npm run dev dentro de server.",
    "Iniciar la interfaz con npm run dev desde la raíz.",
    "Abrir la URL informada por Vite e iniciar sesión.",
])
doc.add_heading("Anexo C. Cronograma de cumplimiento", level=2)
schedule = [
    ("Etapa I", "Requerimientos, casos de uso y planificación", "Completada"),
    ("Etapa II", "Base de datos, arquitectura, interfaz y estándares", "Completada"),
    ("Etapa III", "BD, CRUD, procesos, consultas y reportes", "Completada"),
    ("Etapa IV", "Pruebas, documentación y presentación", "Completada"),
]
add_table(["Etapa", "Entregables", "Estado"], schedule, [1500, 5900, 1960])

# Avoid lone headings at page bottoms and set document metadata.
doc.core_properties.title = "AURA - Informe final ITI-524"
doc.core_properties.subject = "Administración Universitaria de Recursos y Aulas"
doc.core_properties.author = "Byron Chacón; Yeritzon Salinas"
doc.core_properties.keywords = "UTN, ITI-524, aulas, préstamos, asignaciones"
doc.save(OUTPUT)
print(OUTPUT)
