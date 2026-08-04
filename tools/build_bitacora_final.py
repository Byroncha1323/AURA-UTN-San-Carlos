from pathlib import Path
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output" / "docs"
OUT.mkdir(parents=True, exist_ok=True)
OUTPUT = OUT / "ITI-524-BITACORA-FINAL-AURA.docx"

BLUE = "002B68"
LIGHT = "EAF0F8"
GRAY = "555555"

weeks = [
    {
        "week": "1", "date": "18/05/2026 al 24/05/2026", "status": "COMPLETADA",
        "meet": "18/05/2026 y 21/05/2026", "time": "4:00 p. m. - 5:30 p. m.",
        "topics": ["Definición del problema de disponibilidad y préstamo de aulas.", "Identificación inicial de actores, necesidades y alcance.", "Selección preliminar de tecnologías y organización del repositorio."],
        "agreements": ["Desarrollar una aplicación web para la UTN Sede San Carlos.", "Utilizar React con Vite para la interfaz y Node.js con Express para la API.", "Mantener GitHub como control de versiones."],
        "tasks": [("Crear estructura inicial del repositorio", "Yeritzon Salinas", "24/05/2026", "LISTO"), ("Documentar problema y alcance", "Byron Chacón", "24/05/2026", "LISTO")],
        "changes": "Se descartó la referencia inicial a MySQL. El gestor definitivo aprobado para el proyecto es Microsoft SQL Server.",
        "evidence": ["Repositorio de React + Vite.", "Definición del problema, alcance y tecnologías."]
    },
    {
        "week": "2", "date": "25/05/2026 al 31/05/2026", "status": "COMPLETADA",
        "meet": "25/05/2026 y 28/05/2026", "time": "4:00 p. m. - 6:00 p. m.",
        "topics": ["Requerimientos funcionales y no funcionales.", "Entidades, atributos, relaciones y reglas de negocio.", "Arquitectura React, Express y SQL Server."],
        "agreements": ["Adoptar SQL Server como gestor definitivo.", "Aplicar una arquitectura por capas.", "Documentar restricciones de integridad y detección de conflictos."],
        "tasks": [("Diseñar modelo de datos", "Byron Chacón", "31/05/2026", "LISTO"), ("Revisar requerimientos y prototipos", "Yeritzon Salinas", "31/05/2026", "LISTO")],
        "changes": "Se incorporaron períodos académicos, equipamiento, notificaciones y auditoría.",
        "evidence": ["Modelo relacional documentado.", "Listado de requerimientos y reglas de negocio."]
    },
    {
        "week": "3", "date": "01/06/2026 al 07/06/2026", "status": "COMPLETADA",
        "meet": "01/06/2026 y 05/06/2026", "time": "4:00 p. m. - 6:00 p. m.",
        "topics": ["Evaluación de entregables de análisis.", "Actores administrador, coordinador y docente.", "Casos de uso, tablas asociadas y planificación."],
        "agreements": ["Cerrar la etapa de análisis con trazabilidad entre requerimientos y módulos.", "Restringir funciones según el rol institucional.", "Priorizar aulas, asignaciones, préstamos, usuarios y reportes."],
        "tasks": [("Documentar casos de uso", "Byron Chacón", "07/06/2026", "LISTO"), ("Validar alcance y planificación", "Yeritzon Salinas", "07/06/2026", "LISTO")],
        "changes": "Se agregó el coordinador como actor con capacidad de administrar asignaciones y revisar préstamos.",
        "evidence": ["Capítulo de análisis.", "Matriz de roles y requerimientos."]
    },
    {
        "week": "4", "date": "08/06/2026 al 14/06/2026", "status": "COMPLETADA",
        "meet": "08/06/2026 y 12/06/2026", "time": "4:00 p. m. - 6:00 p. m.",
        "topics": ["Diseño de base de datos.", "Arquitectura y componentes.", "Prototipos de interfaz institucional."],
        "agreements": ["Utilizar JWT para autenticación y bcrypt para contraseñas.", "Crear procedimientos para conflictos y reportes.", "Aplicar diseño adaptable con identidad institucional."],
        "tasks": [("Finalizar diccionario de datos", "Byron Chacón", "14/06/2026", "LISTO"), ("Validar prototipo de interfaz", "Yeritzon Salinas", "14/06/2026", "LISTO")],
        "changes": "Se añadieron restricciones CHECK, claves foráneas, índices y tabla de auditoría.",
        "evidence": ["server/database/01_aura.sql.", "Prototipos y capítulo de arquitectura."]
    },
    {
        "week": "5", "date": "15/06/2026 al 21/06/2026", "status": "COMPLETADA",
        "meet": "15/06/2026 y 19/06/2026", "time": "4:00 p. m. - 6:00 p. m.",
        "topics": ["Diseño de clases, objetos, rutas y controladores.", "Contrato de API REST.", "Diseño detallado de formularios, tablas y estados."],
        "agreements": ["Separar rutas, middleware, controladores, servicios y persistencia.", "Usar consultas parametrizadas.", "Centralizar la comunicación del frontend mediante Axios."],
        "tasks": [("Estructurar backend por capas", "Byron Chacón", "21/06/2026", "LISTO"), ("Estructurar módulos React", "Yeritzon Salinas", "21/06/2026", "LISTO")],
        "changes": "Se definieron respuestas HTTP uniformes y manejo central de errores.",
        "evidence": ["Carpetas server/controllers, routes, middleware y services.", "src/api/api.js y src/App.jsx."]
    },
    {
        "week": "6", "date": "22/06/2026 al 28/06/2026", "status": "COMPLETADA",
        "meet": "22/06/2026 y 26/06/2026", "time": "4:00 p. m. - 6:30 p. m.",
        "topics": ["Implementación visual del acceso y panel.", "Estándares de código y documentación.", "Validaciones de formularios y experiencia adaptable."],
        "agreements": ["Usar comentarios solo para reglas o decisiones no evidentes.", "Mantener nombres descriptivos y módulos pequeños.", "Mostrar errores comprensibles al usuario."],
        "tasks": [("Implementar interfaz institucional", "Yeritzon Salinas", "28/06/2026", "LISTO"), ("Revisar estándares y API", "Byron Chacón", "28/06/2026", "LISTO")],
        "changes": "Se sustituyó el aspecto genérico de Vite por la identidad institucional AURA.",
        "evidence": ["Interfaz adaptable compilada con Vite.", "Configuración ESLint sin errores."]
    },
    {
        "week": "7", "date": "29/06/2026 al 12/07/2026", "status": "COMPLETADA",
        "meet": "29/06/2026, 06/07/2026 y 10/07/2026", "time": "4:00 p. m. - 7:00 p. m.",
        "topics": ["Implementación de SQL Server.", "Catálogo de espacios de Eco Campus y Lourdes.", "Autenticación, usuarios, aulas y modo demostrativo."],
        "agreements": ["Cargar únicamente el inventario suministrado.", "No inventar capacidades desconocidas.", "Permitir demostración sin modificar la persistencia de producción."],
        "tasks": [("Implementar script reproducible SQL", "Byron Chacón", "12/07/2026", "LISTO"), ("Integrar formularios y catálogos", "Yeritzon Salinas", "12/07/2026", "LISTO")],
        "changes": "El inventario quedó en 37 espacios: 25 de Eco Campus y 12 de Lourdes.",
        "evidence": ["Semillas del archivo 01_aura.sql.", "Respuesta /api/aulas con 37 registros."]
    },
    {
        "week": "8", "date": "13/07/2026 al 19/07/2026", "status": "COMPLETADA",
        "meet": "13/07/2026 y 17/07/2026", "time": "4:00 p. m. - 7:00 p. m.",
        "topics": ["Módulos CRUD y procesos de asignaciones.", "Solicitudes, aprobación, rechazo y cancelación de préstamos.", "Validación de conflictos de horario."],
        "agreements": ["Revalidar conflictos antes de aprobar un préstamo.", "Conservar justificación de rechazo y revisor.", "Impedir operaciones fuera del rol autorizado."],
        "tasks": [("Completar controladores y rutas", "Byron Chacón", "19/07/2026", "LISTO"), ("Completar flujos de interfaz", "Yeritzon Salinas", "19/07/2026", "LISTO")],
        "changes": "Se incorporaron selectores de aula, docente y período para evitar identificadores escritos manualmente.",
        "evidence": ["Rutas y controladores de aulas, asignaciones, préstamos y usuarios.", "Formularios React con validación."]
    },
    {
        "week": "9", "date": "20/07/2026 al 26/07/2026", "status": "COMPLETADA",
        "meet": "20/07/2026, 24/07/2026 y 26/07/2026", "time": "4:00 p. m. - 8:00 p. m.",
        "topics": ["Consultas, reportes y exportación CSV.", "Revisión de seguridad técnica y del factor humano (capa 8).", "Pruebas unitarias, integración, compilación y documentación."],
        "agreements": ["Proteger también el modo demostrativo con JWT y roles.", "No exponer contraseñas ni datos sensibles.", "Documentar únicamente resultados comprobados."],
        "tasks": [("Endurecer API y ampliar pruebas", "Byron Chacón", "26/07/2026", "LISTO"), ("Verificar interfaz y documentación", "Yeritzon Salinas", "26/07/2026", "LISTO")],
        "changes": "Se reemplazó el token fijo de demostración por JWT firmado; se añadieron CSP, CORS restrictivo, límites de carga, encabezados defensivos y diez pruebas automatizadas.",
        "evidence": ["10/10 pruebas aprobadas con node:test.", "npm run lint sin errores.", "npm run build completado.", "Informe final y bitácora."]
    },
    {
        "week": "10", "date": "27/07/2026 al 02/08/2026", "status": "EN PROCESO",
        "meet": "27/07/2026 y 01/08/2026", "time": "Según preparación de la exposición",
        "topics": ["Identidad final AURA.", "Revisión funcional de los módulos y CRUD.", "Explicación de arquitectura, seguridad, capa 8 y pruebas."],
        "agreements": ["Utilizar AURA como nombre definitivo.", "Demostrar el flujo completo con el modo demostrativo.", "Registrar cualquier corrección solicitada antes de integrarla."],
        "tasks": [("Pulir interfaz, código y documentación", "Equipo completo", "01/08/2026", "LISTO"), ("Presentar el sistema", "Equipo completo", "02/08/2026", "PENDIENTE")],
        "changes": "Se adoptó AURA, se conectó la edición desde la interfaz, se limpió código heredado y se amplió la prueba automatizada a veinte casos.",
        "evidence": ["20/20 pruebas aprobadas.", "Compilación y ESLint aprobados.", "Recorrido funcional local de todos los módulos.", "Informe final y bitácora actualizados."]
    },
]

future = [
    ("11", "03/08/2026 al 09/08/2026", "Completar ajustes derivados de la revisión y módulos de reportes."),
    ("12", "10/08/2026 al 16/08/2026", "Ejecutar pruebas integrales en SQL Server y registrar resultados."),
    ("13", "17/08/2026 al 23/08/2026", "Corregir hallazgos, cerrar documentación y preparar entrega."),
    ("14", "24/08/2026 al 30/08/2026", "Realizar presentación final y cierre del proyecto."),
]

doc = Document()
sec = doc.sections[0]
sec.page_width, sec.page_height = Cm(21.59), Cm(27.94)
sec.top_margin, sec.bottom_margin = Cm(1.8), Cm(1.8)
sec.left_margin, sec.right_margin = Cm(2.5), Cm(2.5)

styles = doc.styles
styles["Normal"].font.name = "Arial"
styles["Normal"].font.size = Pt(10)
styles["Normal"].paragraph_format.space_after = Pt(4)
for name, size in [("Heading 1", 15), ("Heading 2", 12), ("Heading 3", 10)]:
    s = styles[name]
    s.font.name = "Arial"; s.font.size = Pt(size); s.font.bold = True
    s.font.color.rgb = RGBColor.from_string(BLUE)
    s.paragraph_format.space_before = Pt(8); s.paragraph_format.space_after = Pt(4)

def shade(cell, fill):
    pr = cell._tc.get_or_add_tcPr()
    element = OxmlElement("w:shd")
    element.set(qn("w:fill"), fill)
    pr.append(element)

def set_repeat_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    repeat = OxmlElement("w:tblHeader")
    repeat.set(qn("w:val"), "true")
    tr_pr.append(repeat)

def table(headers, rows, widths=None):
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = "Table Grid"; t.autofit = False
    set_repeat_header(t.rows[0])
    for i, value in enumerate(headers):
        c = t.rows[0].cells[i]; c.text = value; shade(c, BLUE)
        if widths: c.width = Cm(widths[i])
        for r in c.paragraphs[0].runs:
            r.font.name = "Arial"; r.font.size = Pt(9); r.font.bold = True; r.font.color.rgb = RGBColor(255,255,255)
    for row_index, row in enumerate(rows):
        cells = t.add_row().cells
        for i, value in enumerate(row):
            cells[i].text = str(value); cells[i].vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            if widths: cells[i].width = Cm(widths[i])
            for p in cells[i].paragraphs:
                p.paragraph_format.space_after = Pt(1)
                for r in p.runs: r.font.name = "Arial"; r.font.size = Pt(8.5)
        if row_index % 2:
            for c in cells: shade(c, LIGHT)
    doc.add_paragraph()
    return t

def band(text):
    t = doc.add_table(rows=1, cols=1); t.autofit = False
    c = t.cell(0,0); c.text = text; shade(c, BLUE)
    for r in c.paragraphs[0].runs:
        r.font.name = "Arial"; r.font.size = Pt(11); r.font.bold = True; r.font.color.rgb = RGBColor(255,255,255)

def bullets(items):
    for item in items:
        p = doc.add_paragraph(style="List Bullet")
        p.paragraph_format.left_indent = Cm(0.7)
        p.add_run(item)

def numbered(items):
    for i, item in enumerate(items, 1):
        p = doc.add_paragraph()
        p.paragraph_format.left_indent = Cm(0.6)
        p.paragraph_format.first_line_indent = Cm(-0.6)
        p.add_run(f"{i}. ").bold = True
        p.add_run(item)

def page_number(paragraph):
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = paragraph.add_run("Página ")
    field = OxmlElement("w:fldSimple"); field.set(qn("w:instr"), "PAGE")
    run._r.addnext(field)

def header():
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("UNIVERSIDAD TÉCNICA NACIONAL")
    r.bold = True; r.font.size = Pt(14); r.font.color.rgb = RGBColor.from_string(BLUE)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run("Carrera Ingeniería en Tecnologías de Información").bold = True
    p.add_run("\nCurso: ITI-524 Proyecto Integrador I: Desarrollo de Software")
    band("BITÁCORA DE ACUERDOS Y SEGUIMIENTO DEL EQUIPO")

page_number(sec.footer.paragraphs[0])
sec.header.paragraphs[0].text = "AURA | Equipo 9 | UTN Sede San Carlos"
sec.header.paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.RIGHT
for r in sec.header.paragraphs[0].runs:
    r.font.name = "Arial"; r.font.size = Pt(8); r.font.color.rgb = RGBColor.from_string(GRAY)

header()
table(["Dato", "Información"], [
    ("Equipo No.", "9"), ("Bitácora", "Consolidada - semanas 1 a 10"),
    ("Nombre del proyecto", "AURA - Administración Universitaria de Recursos y Aulas"),
    ("Lugar", "Universidad Técnica Nacional, Sede San Carlos"),
    ("Integrantes", "Byron Chacón y Yeritzon Salinas"),
    ("Fecha de corte", "01/08/2026"),
], [5.0, 11.4])
band("Propósito")
doc.add_paragraph("Registrar los acuerdos, avances, tareas, cambios, incidencias y evidencias del proyecto. El contenido se limita a actividades comprobables en el repositorio y diferencia el trabajo ejecutado del plan futuro.")
band("Lineamientos de uso")
doc.add_paragraph("Las actividades deben coincidir con código, documentos, pruebas o evidencia verificable. Los estados utilizados son LISTO, EN PROCESO y PENDIENTE. Las semanas posteriores a la fecha de corte se presentan como planificación y no como trabajo ejecutado.")
doc.add_page_break()

for w in weeks:
    header()
    table(["Dato", "Información"], [
        ("Equipo No.", "9"), ("Bitácora No.", w["week"]), ("Proyecto", "AURA"),
        ("Lugar", "UTN Sede San Carlos"), ("Semana y fecha", f"Semana {w['week']} - {w['date']}"),
        ("Estado", w["status"]), ("Fecha de reunión", w["meet"]), ("Hora", w["time"]),
        ("Modalidad", "Virtual / trabajo colaborativo"), ("Asistentes", "Byron Chacón; Yeritzon Salinas"),
    ], [5.0, 11.4])
    band("Temas tratados")
    bullets(w["topics"])
    band("Acuerdos tomados")
    numbered(w["agreements"])
    band("Tareas asignadas")
    table(["Actividad", "Responsable", "Compromiso", "Estado"], w["tasks"], [7.1, 3.5, 3.0, 2.8])
    band("Cambios o incidencias")
    doc.add_paragraph(w["changes"])
    band("Evidencias adjuntas")
    bullets(w["evidence"])
    band("Firmas")
    table(["Integrante", "Firma"], [("Byron Chacón", ""), ("Yeritzon Salinas", "")], [8.2, 8.2])
    doc.add_page_break()

header()
doc.add_heading("Planificación restante del cronograma", level=1)
doc.add_paragraph("Las siguientes semanas todavía no han ocurrido a la fecha de corte. Se incluyen para mantener trazabilidad con el cronograma oficial.")
table(["Semana", "Fecha", "Actividad planificada", "Estado"], [(w,d,a,"PENDIENTE") for w,d,a in future], [1.5, 3.8, 8.7, 2.4])

doc.add_heading("Anexo A. Estado funcional del sistema", level=1)
table(["Área", "Resultado verificable"], [
    ("Acceso", "Inicio de sesión institucional; JWT con expiración de ocho horas."),
    ("Aulas", "Catálogo de 37 espacios reales, búsqueda, alta y clasificación por sede."),
    ("Asignaciones", "Consulta y creación por aula, período, docente, día y horario."),
    ("Préstamos", "Solicitud, aprobación, rechazo y cancelación con reglas de negocio."),
    ("Usuarios", "Alta, consulta, roles y activación/desactivación."),
    ("Reportes", "Uso de aulas, asignaciones por docente, préstamos por estado y CSV."),
    ("Persistencia", "Script reproducible para SQL Server y modo demostrativo aislado."),
], [4.0, 12.4])

doc.add_heading("Anexo B. Seguridad y capa 8", level=1)
doc.add_paragraph("La capa 8 se entiende como el factor humano y operativo que puede debilitar controles técnicos. El sistema combina protección de software con reglas de uso institucional.")
table(["Control", "Aplicación"], [
    ("Autenticación", "JWT HS256, expiración, formato Bearer estricto y bcrypt en producción."),
    ("Autorización", "Permisos en servidor para administrador, coordinador y docente."),
    ("Entrada", "Correo @utn.ac.cr, contraseña robusta, rangos horarios, fechas, límites y limpieza."),
    ("Navegador/API", "CORS permitido, CSP, anti-frame, nosniff, no-referrer y no-store."),
    ("Ataques", "Consultas parametrizadas, límite de intentos y carga JSON máxima de 100 KB."),
    ("Trazabilidad", "Auditoría de operaciones exitosas que modifican información."),
    ("Capa 8", "No compartir contraseñas, no prestar sesiones, verificar solicitante y cerrar sesión."),
    ("Datos", "No almacenar la contraseña recibida en el modo demostrativo ni exponer hashes."),
], [4.0, 12.4])

doc.add_heading("Anexo C. Evidencia de calidad", level=1)
table(["Comprobación", "Resultado al 01/08/2026"], [
    ("ESLint", "Aprobado sin errores después de la corrección final."),
    ("Compilación Vite", "Aprobada; 69 módulos transformados."),
    ("Pruebas unitarias", "8 pruebas de validación y configuración aprobadas."),
    ("Pruebas de integración/seguridad", "12 pruebas aprobadas."),
    ("Total automatizado", "20/20 pruebas aprobadas."),
    ("Inventario", "37 espacios devueltos por la API demostrativa autenticada."),
], [6.0, 10.4])
doc.add_paragraph("Comandos de verificación:")
bullets(["npm run lint", "npm run build", "cd server && npm test"])

doc.add_heading("Anexo D. Guion breve para la exposición", level=1)
numbered([
    "Problema: la información dispersa dificulta conocer disponibilidad y prevenir conflictos.",
    "Solución: AURA centraliza recursos, aulas, asignaciones, préstamos, usuarios y reportes.",
    "Datos reales: 25 espacios de Eco Campus y 12 de Lourdes; las capacidades no suministradas quedan pendientes.",
    "Arquitectura: React/Vite, API REST con Express y SQL Server; modo demo separado para evaluación.",
    "Seguridad: JWT, bcrypt, roles, validación, CORS, encabezados, límite de intentos, auditoría y controles de capa 8.",
    "Demostración: iniciar sesión, consultar aulas, crear una solicitud, revisar su estado y generar un reporte.",
    "Calidad: ejecutar lint, build y las veinte pruebas automatizadas.",
    "Cierre: explicar que las semanas futuras están planificadas y que las observaciones se incorporarán con trazabilidad."
])
band("Credenciales exclusivas del modo demostrativo")
doc.add_paragraph("Correo: admin@utn.ac.cr\nContraseña: AdminUTN#2026\nURL local: http://127.0.0.1:5173/")
doc.add_paragraph("Estas credenciales no deben reutilizarse en producción. La instalación institucional debe definir JWT_SECRET, credenciales SQL Server, orígenes CORS y correo SMTP mediante variables de entorno.")

doc.core_properties.title = "Bitácora final AURA - ITI-524"
doc.core_properties.subject = "Seguimiento, estado funcional, seguridad y guía de exposición"
doc.core_properties.author = "Byron Chacón y Yeritzon Salinas"
doc.save(OUTPUT)
print(OUTPUT)
