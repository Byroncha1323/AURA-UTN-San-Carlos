from pathlib import Path
from PIL import Image, ImageDraw

folder = Path(__file__).resolve().parents[1] / "output" / "docs" / "bitacora-rendered"
pages = sorted(folder.glob("page-*.png"))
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
