"""
Generador de Hojas de Contactos para Avance Documental (AURA-UTN).

Este script toma las imágenes de páginas generadas durante la revisión del avance documental,
las agrupa de a 6 páginas por hoja y genera imágenes compuestas (contact sheets) para
su fácil inspección visual y auditoría rápida.
"""
from pathlib import Path
from PIL import Image, ImageDraw

# Directorio raíz del proyecto y carpeta de origen de las capturas de revisión
folder = Path(__file__).resolve().parents[1] / "tmp" / "final-document-review-2"
pages = sorted(folder.glob("page-*.png"))

# Procesa las imágenes en bloques de 6 páginas por hoja de contacto
for group_start in range(0, len(pages), 6):
    # Crea un lienzo blanco de 1700x2300 píxeles
    sheet = Image.new("RGB", (1700, 2300), "white")
    draw = ImageDraw.Draw(sheet)

    # Dibuja hasta 6 miniaturas ordenadas en 2 filas de 3 columnas
    for index, page in enumerate(pages[group_start:group_start + 6]):
        image = Image.open(page).convert("RGB")
        image.thumbnail((530, 720))
        x = 25 + (index % 3) * 560
        y = 25 + (index // 3) * 1120
        draw.text((x, y), page.name, fill="black")
        sheet.paste(image, (x, y + 24))

    # Guarda la hoja de contacto con nombre secuencial
    sheet.save(folder / f"contact-{group_start // 6 + 1:02d}.png")

