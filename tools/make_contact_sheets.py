from pathlib import Path
from PIL import Image, ImageDraw

folder = Path(__file__).resolve().parents[1] / "output" / "docs" / "rendered-inventory"
pages = sorted(folder.glob("page-*.png"))
for group_index in range(0, len(pages), 4):
    selected = pages[group_index:group_index + 4]
    thumbs = []
    for page in selected:
        image = Image.open(page).convert("RGB")
        image.thumbnail((620, 800))
        thumbs.append((page.name, image.copy()))
    sheet = Image.new("RGB", (1320, 1700), "white")
    draw = ImageDraw.Draw(sheet)
    for index, (name, image) in enumerate(thumbs):
        x = 30 + (index % 2) * 650
        y = 40 + (index // 2) * 830
        sheet.paste(image, (x, y + 24))
        draw.text((x, y), name, fill="black")
    sheet.save(folder / f"contact-{group_index // 4 + 1}.png")
