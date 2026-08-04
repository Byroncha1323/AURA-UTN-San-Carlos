from pathlib import Path
import hashlib
import tempfile
import zipfile
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.section import WD_SECTION
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

SOURCE = Path(r"C:\Users\Usuario\Downloads\ITI-524-AVANCE-ByronChacon-YeritzonSalinas (3).docx")
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output" / "docs"
OUT.mkdir(parents=True, exist_ok=True)
OUTPUT = OUT / "ITI-524-INFORME-FINAL-ByronChacon-YeritzonSalinas.docx"
EXPECTED_SHA = "5e3ee08187b7152f4b9731dd8991161b156d29ff5c83f7032fe9ddddb5db3b89"
BLUE = "002B68"

if hashlib.sha256(SOURCE.read_bytes()).hexdigest() != EXPECTED_SHA:
    raise RuntimeError("El documento maestro cambió; se requiere una nueva revisión.")

doc = Document(SOURCE)

def replace_in_paragraph(paragraph, old, new):
    if old not in paragraph.text:
        return
    full = "".join(run.text for run in paragraph.runs)
    if old not in full:
        return
    replaced = full.replace(old, new)
    if paragraph.runs:
        paragraph.runs[0].text = replaced
        for run in paragraph.runs[1:]:
            run.text = ""

def replace_everywhere(old, new):
    for paragraph in doc.paragraphs:
        replace_in_paragraph(paragraph, old, new)
    for table in doc.tables:
        for row in table.rows:
            for cell in row.cells:
                for paragraph in cell.paragraphs:
                    replace_in_paragraph(paragraph, old, new)
    for section in doc.sections:
        for part in (section.header, section.first_page_header, section.even_page_header,
                     section.footer, section.first_page_footer, section.even_page_footer):
            for paragraph in part.paragraphs:
                replace_in_paragraph(paragraph, old, new)

for old, new in [
    ("SEGUNDO AVANCE - SEMANA 2", "INFORME FINAL DEL PROYECTO"),
    ("AVANCES SEMANALES", "INFORME FINAL"),
    ("Junio, 2026", "Julio, 2026"),
    ("Sede San Carlos", "Sede San Carlos - Ciudad Quesada"),
    ("SIGA · Aulas", "AURA"),
    ("CampusROOM", "AURA"),
    ("Sistema de Control de Asignación y Préstamos de Aulas", "AURA - Administración Universitaria de Recursos y Aulas"),
    ("un AURA - Administración Universitaria de Recursos y Aulas", "AURA, Administración Universitaria de Recursos y Aulas"),
    ("para el AURA - Administración Universitaria de Recursos y Aulas", "para AURA, Administración Universitaria de Recursos y Aulas"),
    ("del AURA - Administración Universitaria de Recursos y Aulas", "de AURA, Administración Universitaria de Recursos y Aulas"),
    ("mediante bcrypt, un algoritmo de cifrado", "mediante bcrypt, un algoritmo de hash"),
    ("formato PDF o Excel", "formato PDF o CSV"),
    ("Facilitadora: MSc. Linnette Roldán Morales MSc. Linnette Roldán Morales", "Facilitadora: MSc. Linnette Roldán Morales"),
]:
    replace_everywhere(old, new)

def remove_paragraph(paragraph):
    """Elimina un párrafo del XML conservando el resto del machote."""
    element = paragraph._element
    element.getparent().remove(element)

# El machote traía un segundo bloque de portada y un salto manual antes de
# CU-010. Se retiran para evitar una página casi vacía en medio del informe.
body_paragraphs = list(doc.paragraphs)
legacy_title_index = next(
    (
        index
        for index, paragraph in enumerate(body_paragraphs)
        if "ITI - 524" in paragraph.text and "PROYECTO INTEGRADOR" in paragraph.text
    ),
    None,
)
if legacy_title_index is not None:
    for paragraph in body_paragraphs[legacy_title_index:legacy_title_index + 8]:
        remove_paragraph(paragraph)

# Tres leyendas estaban divididas en dos párrafos con tabulaciones. Se dejan
# como títulos compactos y legibles encima de cada tabla.
caption_names = {
    "-010": "Tabla 12. Descripción del Caso de Uso CU-010",
    "-011": "Tabla 13. Descripción del Caso de Uso CU-011",
    "-012": "Tabla 14. Descripción del Caso de Uso CU-012",
}
for paragraph in list(doc.paragraphs):
    normalized = " ".join(paragraph.text.split())
    for suffix, caption in caption_names.items():
        if normalized.startswith("Tabla") and suffix in normalized and "..." not in paragraph.text:
            paragraph.text = caption
            if paragraph._p.pPr is not None:
                paragraph._p.remove(paragraph._p.pPr)
            paragraph.style = doc.styles["Heading 3"]
            paragraph.paragraph_format.tab_stops.clear_all()
            paragraph.paragraph_format.left_indent = Cm(0)
            paragraph.paragraph_format.right_indent = Cm(0)
            paragraph.paragraph_format.first_line_indent = Cm(0)
            paragraph.paragraph_format.keep_with_next = True
            break
    if "Descripción del Caso de Uso CU" in normalized and not normalized.startswith("Tabla"):
        remove_paragraph(paragraph)

def repeat_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    item = OxmlElement("w:tblHeader")
    item.set(qn("w:val"), "true")
    tr_pr.append(item)

def keep_row_together(row):
    """Evita que Word parta una fila entre páginas y la superponga al encabezado."""
    tr_pr = row._tr.get_or_add_trPr()
    if tr_pr.find(qn("w:cantSplit")) is None:
        tr_pr.append(OxmlElement("w:cantSplit"))

def shade(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    item = OxmlElement("w:shd")
    item.set(qn("w:fill"), fill)
    tc_pr.append(item)

def cm_to_dxa(value):
    return int(round((value / 2.54) * 1440))

def set_table_geometry(table, widths_cm):
    widths = [cm_to_dxa(width) for width in widths_cm]
    table.autofit = False
    table.alignment = WD_TABLE_ALIGNMENT.CENTER

    tbl_pr = table._tbl.tblPr
    tbl_w = tbl_pr.find(qn("w:tblW"))
    if tbl_w is None:
        tbl_w = OxmlElement("w:tblW")
        tbl_pr.append(tbl_w)
    tbl_w.set(qn("w:type"), "dxa")
    tbl_w.set(qn("w:w"), str(sum(widths)))

    tbl_layout = tbl_pr.find(qn("w:tblLayout"))
    if tbl_layout is None:
        tbl_layout = OxmlElement("w:tblLayout")
        tbl_pr.append(tbl_layout)
    tbl_layout.set(qn("w:type"), "fixed")

    tbl_ind = tbl_pr.find(qn("w:tblInd"))
    if tbl_ind is None:
        tbl_ind = OxmlElement("w:tblInd")
        tbl_pr.append(tbl_ind)
    tbl_ind.set(qn("w:type"), "dxa")
    tbl_ind.set(qn("w:w"), "0")

    grid = table._tbl.tblGrid
    if grid is None:
        grid = OxmlElement("w:tblGrid")
        table._tbl.insert(0, grid)
    for child in list(grid):
        grid.remove(child)
    for width in widths:
        col = OxmlElement("w:gridCol")
        col.set(qn("w:w"), str(width))
        grid.append(col)

    for row in table.rows:
        for cell, width in zip(row.cells, widths):
            tc_pr = cell._tc.get_or_add_tcPr()
            tc_w = tc_pr.find(qn("w:tcW"))
            if tc_w is None:
                tc_w = OxmlElement("w:tcW")
                tc_pr.append(tc_w)
            tc_w.set(qn("w:type"), "dxa")
            tc_w.set(qn("w:w"), str(width))

            margins = tc_pr.find(qn("w:tcMar"))
            if margins is None:
                margins = OxmlElement("w:tcMar")
                tc_pr.append(margins)
            for side in ("top", "left", "bottom", "right"):
                node = margins.find(qn(f"w:{side}"))
                if node is None:
                    node = OxmlElement(f"w:{side}")
                    margins.append(node)
                node.set(qn("w:w"), "90")
                node.set(qn("w:type"), "dxa")

def set_table_borders(table):
    tbl_pr = table._tbl.tblPr
    borders = tbl_pr.find(qn("w:tblBorders"))
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        tbl_pr.append(borders)
    for side in ("top", "left", "bottom", "right", "insideH", "insideV"):
        node = borders.find(qn(f"w:{side}"))
        if node is None:
            node = OxmlElement(f"w:{side}")
            borders.append(node)
        node.set(qn("w:val"), "single")
        node.set(qn("w:sz"), "4")
        node.set(qn("w:space"), "0")
        node.set(qn("w:color"), "D6DDE8")

def add_table(headers, rows, widths):
    table = doc.add_table(rows=1, cols=len(headers))
    set_table_borders(table)
    set_table_geometry(table, widths)
    repeat_header(table.rows[0])
    for index, value in enumerate(headers):
        cell = table.rows[0].cells[index]
        cell.text = value
        shade(cell, BLUE)
        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        for paragraph in cell.paragraphs:
            paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
            paragraph.paragraph_format.left_indent = Cm(0)
            paragraph.paragraph_format.first_line_indent = Cm(0)
            paragraph.paragraph_format.space_after = Pt(0)
            for run in paragraph.runs:
                run.font.name = "Calibri"
                run.font.size = Pt(9)
                run.font.bold = True
                run.font.color.rgb = RGBColor(255, 255, 255)
    for row_index, row in enumerate(rows):
        cells = table.add_row().cells
        for index, value in enumerate(row):
            cells[index].text = str(value)
            cells[index].vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            for paragraph in cells[index].paragraphs:
                paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
                paragraph.paragraph_format.left_indent = Cm(0)
                paragraph.paragraph_format.first_line_indent = Cm(0)
                paragraph.paragraph_format.space_after = Pt(1)
                for run in paragraph.runs:
                    run.font.name = "Calibri"
                    run.font.size = Pt(9)
                    run.font.color.rgb = RGBColor(0, 0, 0)
        if row_index % 2:
            for cell in cells:
                shade(cell, "EAF0F8")
    set_table_geometry(table, widths)
    doc.add_paragraph()

def add_bullets(items):
    for item in items:
        try:
            paragraph = doc.add_paragraph(style="List Bullet")
        except KeyError:
            paragraph = doc.add_paragraph()
        paragraph.paragraph_format.left_indent = Cm(0.65)
        paragraph.paragraph_format.first_line_indent = Cm(-0.35)
        paragraph.add_run(item)

def heading(text, level=1):
    paragraph = doc.add_heading(text, level=level)
    paragraph.paragraph_format.keep_with_next = True
    return paragraph

final_section = doc.add_section(WD_SECTION.NEW_PAGE)
final_section.top_margin = Cm(2.2)
final_section.bottom_margin = Cm(2.2)
final_section.left_margin = Cm(2.5)
final_section.right_margin = Cm(2.5)
final_section.page_width = Cm(21.59)
final_section.page_height = Cm(27.94)
cols = final_section._sectPr.xpath("./w:cols")
if cols:
    cols[0].set(qn("w:num"), "1")
    cols[0].set(qn("w:space"), "720")
heading("CAPÍTULO 3: Desarrollo e Implementación", 1)
heading("3.1 Estado de la solución", 2)
doc.add_paragraph(
    "AURA (Administración Universitaria de Recursos y Aulas) se implementó como una aplicación web para la Universidad Técnica Nacional, "
    "Sede San Carlos, ubicada en Ciudad Quesada. La solución integra una interfaz React con Vite, "
    "una API REST construida con Node.js y Express, y un modelo persistente para Microsoft SQL Server. "
    "El repositorio también incorpora un modo demostrativo aislado que permite evaluar los flujos "
    "sin modificar la base institucional."
)

heading("3.2 Arquitectura implementada", 2)
add_table(
    ["Capa", "Tecnología", "Responsabilidad"],
    [
        ("Presentación", "React 19 y Vite", "Navegación, formularios, búsqueda, tablas y experiencia adaptable."),
        ("Comunicación", "Axios", "URL configurable, token Bearer, tiempo de espera y manejo de errores."),
        ("API", "Node.js y Express", "Rutas REST, reglas de negocio y respuestas HTTP."),
        ("Seguridad", "JWT, bcrypt y middleware", "Autenticación, roles, validación, encabezados y auditoría."),
        ("Persistencia", "SQL Server y Sequelize", "Datos, restricciones, consultas parametrizadas y procedimientos."),
    ],
    [3.1, 4.0, 9.0],
)

heading("3.3 Inventario institucional", 2)
doc.add_paragraph(
    "El catálogo utiliza únicamente la información suministrada para Eco Campus y Lourdes. "
    "Se registran 37 espacios: 25 en Eco Campus y 12 en Lourdes. Las capacidades que no fueron "
    "proporcionadas se conservan como dato pendiente y no se sustituyen por valores ficticios."
)
inventory = [
    ("Eco Campus", "1", name, "Aula") for name in ["301", "302", "303", "304", "305", "306"]
] + [
    ("Eco Campus", "2", name, "Aula") for name in ["307", "308", "309"]
] + [
    ("Eco Campus", "3", name, "Aula") for name in ["310", "311", "312", "313", "314", "315"]
] + [
    ("Eco Campus", "5", name, "Aula") for name in ["316", "317", "318", "321"]
] + [
    ("Eco Campus", "5", "319 (LAB COFI)", "Laboratorio"),
    ("Eco Campus", "5", "320 (LAB COFI)", "Laboratorio"),
    ("Eco Campus", "5", "322 (LAB AGRH)", "Laboratorio"),
    ("Eco Campus", "5", "323 (LAB DOC.)", "Laboratorio"),
    ("Eco Campus", "5", "324 (LAB DOC.)", "Laboratorio"),
    ("Eco Campus", "2", "Auditorio", "Auditorio"),
    ("Lourdes", "1", "Aula 101", "Aula"),
    ("Lourdes", "1", "Biblioteca", "Biblioteca"),
    ("Lourdes", "1", "Lab 101", "Laboratorio"),
    ("Lourdes", "1", "Lab 105", "Laboratorio"),
    ("Lourdes", "1", "Lab Química", "Laboratorio"),
    ("Lourdes", "2", "Lab 108", "Laboratorio"),
    ("Lourdes", "2", "Lab 102", "Laboratorio"),
    ("Lourdes", "2", "Lab 104", "Laboratorio"),
    ("Lourdes", "2", "Aula 103", "Aula"),
    ("Lourdes", "2", "Aula 102", "Aula"),
    ("Lourdes", "2", "Comedor Est1", "Comedor"),
    ("Lourdes", "2", "Comedor Est2", "Comedor"),
]
add_table(["Sede", "Piso", "Espacio", "Tipo"], inventory, [4.0, 1.5, 6.2, 4.4])

heading("3.4 Funcionalidades implementadas", 2)
add_table(
    ["Módulo", "Funciones disponibles", "Roles"],
    [
        ("Autenticación", "Inicio de sesión y recuperación/restablecimiento de contraseña.", "Todos"),
        ("Aulas", "Listado, búsqueda, alta, modificación, disponibilidad y equipamiento.", "Administrador / consulta autenticada"),
        ("Asignaciones", "Listado, alta, modificación, cancelación y detección de conflicto.", "Administrador y coordinador"),
        ("Préstamos", "Solicitud, consulta, aprobación, rechazo y cancelación.", "Docente, coordinador y administrador"),
        ("Usuarios", "Alta, consulta, modificación, roles, estado y cambio de contraseña.", "Administrador / coordinador limitado"),
        ("Reportes", "Uso, historial, docente, estado, disponibilidad y exportación CSV.", "Según permisos"),
        ("Notificaciones", "Consulta y marcado individual o total como leído.", "Usuario autenticado"),
    ],
    [3.0, 9.2, 3.9],
)

heading("3.5 Validaciones y reglas de negocio", 2)
add_bullets([
    "Los correos de usuarios deben pertenecer al dominio @utn.ac.cr.",
    "Las contraseñas requieren entre 10 y 72 caracteres, mayúscula, minúscula, número y símbolo.",
    "La hora final debe ser posterior a la hora inicial y las fechas de préstamo no pueden estar en el pasado.",
    "Una asignación o préstamo activo no puede traslaparse con otro registro del mismo espacio.",
    "Los rechazos conservan la justificación y el usuario revisor.",
    "El docente únicamente puede cancelar sus propias solicitudes; los permisos se verifican en el servidor.",
])

heading("3.6 Código limpio y mantenibilidad", 2)
doc.add_paragraph(
    "El código se organiza por responsabilidad en rutas, controladores, middleware, servicios, utilidades "
    "y componentes. Se utilizan nombres descriptivos, consultas parametrizadas, funciones de validación "
    "reutilizables y configuración mediante variables de entorno. Los comentarios se reservan para reglas "
    "de negocio o decisiones que no resultan evidentes; no se agregan comentarios que repitan literalmente "
    "lo que expresa el código."
)

doc.add_page_break()
heading("CAPÍTULO 4: Seguridad y Plan de Pruebas", 1)
heading("4.1 Controles de seguridad", 2)
add_table(
    ["Control", "Implementación", "Riesgo atendido"],
    [
        ("Autenticación", "JWT HS256 firmado con vigencia de ocho horas.", "Suplantación y sesiones indefinidas."),
        ("Contraseñas", "Hash bcrypt con costo 10 en producción.", "Exposición de credenciales."),
        ("Roles", "Autorización en rutas para administrador, coordinador y docente.", "Escalada de privilegios."),
        ("Entradas", "Normalización y validación de correo, fechas, horas, textos e identificadores.", "Datos inválidos e inyección."),
        ("SQL", "Consultas parametrizadas y restricciones relacionales.", "Inyección e inconsistencia."),
        ("Navegador", "CSP, anti-frame, nosniff, no-referrer, COOP y política de permisos.", "Clickjacking y carga de contenido."),
        ("Red", "CORS limitado a orígenes autorizados.", "Solicitudes desde sitios no permitidos."),
        ("Abuso", "Diez intentos de acceso por IP cada quince minutos y JSON de 100 KB.", "Fuerza bruta y agotamiento."),
        ("Trazabilidad", "Auditoría de operaciones exitosas que modifican información.", "Falta de responsabilidad."),
    ],
    [3.0, 8.2, 4.9],
)

heading("4.2 Seguridad de capa 8", 2)
doc.add_paragraph(
    "La capa 8 representa el factor humano y operativo. Los controles técnicos no sustituyen las buenas "
    "prácticas institucionales: no compartir credenciales, cerrar sesión en equipos compartidos, verificar "
    "la identidad del solicitante, revisar los datos antes de aprobar, utilizar cuentas individuales y "
    "reportar accesos o modificaciones inusuales."
)

heading("4.3 Estrategia de pruebas", 2)
doc.add_paragraph(
    "La verificación combina análisis estático, compilación de producción, pruebas unitarias de validación "
    "y pruebas de integración sobre la API demostrativa. Las pruebas no requieren SQL Server y validan "
    "controles que también protegen la ejecución local utilizada durante la exposición."
)
tests = [
    ("CP-01", "Correo institucional", "Acepta @utn.ac.cr y rechaza otros dominios.", "Aprobado"),
    ("CP-02", "Contraseña robusta", "Rechaza claves débiles.", "Aprobado"),
    ("CP-03", "Rango horario", "Rechaza horas iguales o invertidas.", "Aprobado"),
    ("CP-04", "Enteros positivos", "Rechaza cero, negativos y decimales.", "Aprobado"),
    ("CP-05", "Fecha válida", "Rechaza fechas pasadas o imposibles.", "Aprobado"),
    ("CP-06", "Ruta protegida", "Sin token responde 401.", "Aprobado"),
    ("CP-07", "JWT e inventario", "Token válido permite consultar 37 espacios.", "Aprobado"),
    ("CP-08", "Encabezados", "CSP, nosniff y anti-frame presentes.", "Aprobado"),
    ("CP-09", "CORS", "Origen no autorizado responde 403.", "Aprobado"),
    ("CP-10", "Validación de alta", "Capacidad inválida responde 422.", "Aprobado"),
    ("CP-11", "Token manipulado", "JWT inválido responde 401.", "Aprobado"),
    ("CP-12", "Control por rol", "Docente no puede revisar préstamos.", "Aprobado"),
    ("CP-13", "Autoprotección", "Administrador no puede desactivarse a sí mismo.", "Aprobado"),
    ("CP-14", "Tamaño de solicitud", "Cuerpo mayor a 100 KB responde 413.", "Aprobado"),
    ("CP-15", "Configuración demo", "Acepta demostración con secreto robusto.", "Aprobado"),
    ("CP-16", "Configuración SQL", "Exige variables DB_* fuera de demo.", "Aprobado"),
    ("CP-17", "Configuración producción", "Rechaza secreto corto y CORS comodín.", "Aprobado"),
    ("CP-18", "Edición de usuarios", "Actualiza el usuario y confirma el cambio mediante la API.", "Aprobado"),
    ("CP-19", "Edición de asignación", "Actualiza y cancela una asignación autorizada.", "Aprobado"),
    ("CP-20", "Rechazo de préstamo", "Registra el rechazo de una solicitud pendiente.", "Aprobado"),
]
add_table(["ID", "Prueba", "Criterio", "Resultado"], tests, [1.7, 4.0, 8.0, 2.4])

heading("4.4 Resultados técnicos", 2)
add_table(
    ["Comando", "Resultado"],
    [
        ("npm run lint", "Aprobado, sin errores de ESLint."),
        ("npm run build", "Aprobado; 69 módulos transformados y paquete de producción generado."),
        ("npm test", "Aprobado; 20 pruebas ejecutadas, 20 aprobadas y 0 fallidas."),
        ("Prueba HTTP local", "Frontend 200, JWT firmado y API autenticada con 37 espacios."),
    ],
    [6.0, 10.1],
)

heading("4.5 Puesta en marcha", 2)
add_table(
    ["Componente", "Procedimiento"],
    [
        ("API demostrativa", "Crear server/.env con DEMO_MODE=true, JWT_SECRET y CORS_ORIGINS; ejecutar npm start en server."),
        ("Frontend", "Ejecutar npm run dev y abrir http://127.0.0.1:5173/."),
        ("SQL Server", "Ejecutar server/database/01_aura.sql y completar las variables DB_* en server/.env."),
        ("Producción", "Usar secretos únicos, HTTPS, respaldo SQL, SMTP institucional y orígenes CORS definitivos."),
    ],
    [4.0, 12.1],
)

doc.add_page_break()
heading("Conclusiones", 1)
add_bullets([
    "La solución centraliza la gestión de espacios físicos de la UTN Sede San Carlos en Ciudad Quesada.",
    "Los módulos implementados cubren el registro, asignación, préstamo, consulta, usuarios y reportes.",
    "La detección de conflictos y las restricciones de datos reducen errores administrativos.",
    "La autorización por rol, JWT, bcrypt, auditoría y controles HTTP aportan defensa en profundidad.",
    "Las veinte pruebas automatizadas, el análisis estático y la compilación confirman el estado verificable de la entrega.",
])

heading("Recomendaciones", 1)
add_bullets([
    "Validar institucionalmente las capacidades pendientes antes de completar ese dato.",
    "Ejecutar pruebas de aceptación con personal administrativo y docentes de la Sede San Carlos.",
    "Configurar copias de seguridad, HTTPS, monitoreo y rotación de secretos antes del despliegue.",
    "Mantener el historial de auditoría y revisar periódicamente cuentas y permisos.",
    "Registrar futuras mejoras mediante incidencias y ramas separadas en GitHub.",
])

heading("Referencias técnicas", 1)
add_bullets([
    "React. Documentación oficial de React.",
    "Vite. Guía oficial de Vite.",
    "Express. Documentación oficial de Express.",
    "Microsoft. Documentación de SQL Server.",
    "OWASP Foundation. OWASP Application Security Verification Standard y prácticas de autenticación.",
    "Repositorio del proyecto AURA, archivos README.md y server/database/01_aura.sql.",
])

heading("Anexo: credenciales de demostración", 1)
doc.add_paragraph("Correo: admin@utn.ac.cr\nContraseña: AdminUTN#2026\nURL local: http://127.0.0.1:5173/")
doc.add_paragraph(
    "Las credenciales anteriores son exclusivas del modo demostrativo. No deben reutilizarse en una "
    "instalación institucional."
)

def aplicar_encabezado_final():
    """Sustituye el encabezado gráfico del avance por uno editable y definitivo."""
    doc.settings.odd_and_even_pages_header_footer = False
    for section in doc.sections:
        section.different_first_page_header_footer = False
        section.header_distance = Cm(0.45)

    def construir(header):
        header.is_linked_to_previous = False
        for child in list(header._element):
            header._element.remove(child)

        table = header.add_table(rows=1, cols=2, width=Cm(16.1))
        set_table_geometry(table, [12.8, 3.3])
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        left, right = table.rows[0].cells
        left.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        right.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER

        left_paragraph = left.paragraphs[0]
        left_paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
        left_paragraph.paragraph_format.space_after = Pt(0)
        left_paragraph.paragraph_format.left_indent = Pt(0)
        left_paragraph.paragraph_format.right_indent = Pt(0)
        left_paragraph.paragraph_format.first_line_indent = Pt(0)
        lines = [
            ("ITI-524 · PROYECTO INTEGRADOR I", True, 9),
            ("DESARROLLO DE SOFTWARE I", True, 9),
            ("Informe final AURA · UTN Sede San Carlos · Ciudad Quesada", False, 8),
            ("Byron Chacón · Yeritzon Salinas", False, 8),
        ]
        for line_index, (text, bold, size) in enumerate(lines):
            run = left_paragraph.add_run(text)
            run.bold = bold
            run.font.name = "Arial"
            run.font.size = Pt(size)
            run.font.color.rgb = RGBColor(0, 43, 104)
            if line_index < len(lines) - 1:
                run.add_break()

        right_paragraph = right.paragraphs[0]
        right_paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        right_paragraph.paragraph_format.space_after = Pt(0)
        right_paragraph.paragraph_format.left_indent = Pt(0)
        right_paragraph.paragraph_format.right_indent = Pt(0)
        right_paragraph.paragraph_format.first_line_indent = Pt(0)
        right_paragraph.add_run().add_picture(
            str(ROOT / "public" / "utn-logo.jpg"), width=Cm(2.35)
        )

        tbl_pr = table._tbl.tblPr
        borders = OxmlElement("w:tblBorders")
        bottom = OxmlElement("w:bottom")
        bottom.set(qn("w:val"), "single")
        bottom.set(qn("w:sz"), "18")
        bottom.set(qn("w:color"), BLUE)
        borders.append(bottom)
        tbl_pr.append(borders)

        spacer = header.add_paragraph()
        spacer.paragraph_format.space_after = Pt(0)
        spacer.paragraph_format.line_spacing = 1

    for section in doc.sections:
        construir(section.header)
        construir(section.first_page_header)
        construir(section.even_page_header)


aplicar_encabezado_final()

# Reserva una franja uniforme para el encabezado institucional. El documento
# maestro mezclaba secciones con márgenes superiores demasiado pequeños.
for document_section in doc.sections:
    if document_section.top_margin < Cm(2.7):
        document_section.top_margin = Cm(2.7)

# El documento maestro contiene tablas extensas de requisitos y casos de uso.
# Mantener cada fila completa mejora la lectura y protege el área del encabezado.
for document_table in doc.tables:
    # Convierte tablas flotantes del machote a tablas en línea. Una tabla de
    # caso de uso venía posicionada de forma absoluta y tapaba el encabezado.
    floating_position = document_table._tbl.tblPr.find(qn("w:tblpPr"))
    if floating_position is not None:
        document_table._tbl.tblPr.remove(floating_position)
    for document_row in document_table.rows:
        keep_row_together(document_row)

doc.core_properties.title = "Informe final AURA - ITI-524"
doc.core_properties.subject = "AURA - Administración Universitaria de Recursos y Aulas"
doc.core_properties.author = "Byron Chacón y Yeritzon Salinas"
update_fields = doc.settings.element.find(qn("w:updateFields"))
if update_fields is None:
    update_fields = OxmlElement("w:updateFields")
    doc.settings.element.append(update_fields)
update_fields.set(qn("w:val"), "true")
doc.save(OUTPUT)

replacements = {
    "AVANCES SEMANALES": "INFORME FINAL",
    "SEGUNDO AVANCE - SEMANA 2": "INFORME FINAL DEL PROYECTO",
}
with tempfile.NamedTemporaryFile(delete=False, suffix=".docx") as tmp:
    tmp_path = Path(tmp.name)
with zipfile.ZipFile(OUTPUT, "r") as zin, zipfile.ZipFile(tmp_path, "w", zipfile.ZIP_DEFLATED) as zout:
    for item in zin.infolist():
        data = zin.read(item.filename)
        if item.filename.startswith("word/") and item.filename.endswith(".xml"):
            text = data.decode("utf-8")
            for old, new in replacements.items():
                text = text.replace(old, new)
            data = text.encode("utf-8")
        zout.writestr(item, data)
tmp_path.replace(OUTPUT)
print(OUTPUT)
