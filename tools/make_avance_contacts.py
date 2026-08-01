from pathlib import Path
from PIL import Image, ImageDraw

folder = Path(__file__).resolve().parents[1] / "tmp" / "final-document-review-2"
pages = sorted(folder.glob("page-*.png"))
for group_start in range(0, len(pages), 6):
    sheet = Image.new("RGB", (1700, 2300), "white")
    draw = ImageDraw.Draw(sheet)
    for index, page in enumerate(pages[group_start:group_start + 6]):
        image = Image.open(page).convert("RGB")
        image.thumbnail((530, 720))
        x = 25 + (index % 3) * 560
        y = 25 + (index // 3) * 1120
        draw.text((x, y), page.name, fill="black")
        sheet.paste(image, (x, y + 24))
    sheet.save(folder / f"contact-{group_start // 6 + 1:02d}.png")
