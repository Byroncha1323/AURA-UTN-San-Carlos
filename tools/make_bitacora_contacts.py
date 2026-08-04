"""
Generador de Hojas de Contacto para la Bitácora Final de AURA.

Genera imágenes compuestas en cuadrículas de 2x2 páginas a partir de las imágenes
renderizadas de la bitácora del proyecto para revisión de maquetación y formato.
"""
from pathlib import Path
from PIL import Image, ImageDraw

# Ubicación de las páginas renderizadas de la bitácora
folder = Path(__file__).resolve().parents[1] / "output" / "docs" / "bitacora-rendered"
pages = sorted(folder.glob("page-*.png"))

# Procesa las imágenes en bloques de 4 páginas (cuadrícula 2x2)
for group_index in range(0, len(pages), 4):
    selected = pages[group_index:group_index + 4]
    sheet = Image.new("RGB", (1400, 1850), "white")
    draw = ImageDraw.Draw(sheet)

    for index, page in enumerate(selected):
        image = Image.open(page).convert("RGB")
        image.thumbnail((650, 850))
        x = 30 + (index % 2) * 690
        y = 30 + (index // 2) * 900
        draw.text((x, y), page.name, fill="black")
        sheet.paste(image, (x, y + 24))

    sheet.save(folder / f"contact-{group_index // 4 + 1}.png")

