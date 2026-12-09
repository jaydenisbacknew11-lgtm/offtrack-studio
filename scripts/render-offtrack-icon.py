"""Create the PNG and ICO sizes from the 1024px transparent SVG raster."""
import sys
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1] / "public"
image = Image.open(sys.argv[1]).convert("RGBA")
sizes = (16, 24, 32, 48, 64, 128, 192, 256, 512, 1024)
for size in sizes:
    image.resize((size, size), Image.Resampling.LANCZOS).save(root / f"icon-{size}.png")
image.save(root / "offtrack.ico", sizes=[(size, size) for size in sizes if size <= 256])
