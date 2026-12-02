from PIL import Image, ImageDraw
from pathlib import Path

OUT = Path("extension/icons")
OUT.mkdir(parents=True, exist_ok=True)
COLORS = {"green":"#2e7d32","yellow":"#f9a825","red":"#c62828","grey":"#757575"}

for name, color in COLORS.items():
    for size in (16,32,48,128):
        image = Image.new("RGBA",(size,size),(0,0,0,0))
        draw = ImageDraw.Draw(image)
        margin=max(1,size//16)
        draw.ellipse((margin,margin,size-margin-1,size-margin-1), fill=color)
        image.save(OUT/f"{name}{size}.png")
