#!/usr/bin/env python3
"""Clean shop thumbnails: full-bleed real product screenshots only.

Hridoy shop style — the thumbnail IS the product screen. No titles, chips,
prices, gradients, dot-grids, numbering or labels drawn on the image.
Card title/price live in the card body below the image.

Outputs 1388x778 covers (2x 694x389) + 1200x630 OG crops of the same
screenshot to preview-port/assets/shop-thumbs/ (served at /shop-thumbs/).
Crops are top-anchored so product headers/nav stay in frame; the portrait
crop keeps face + shoulders.
"""
import base64, io, re
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview-port/assets/shop-thumbs"
OUT.mkdir(parents=True, exist_ok=True)
EV = ROOT / "assets/images/evidence"


def embedded(svg_path):
    t = Path(svg_path).read_text(errors="ignore")
    m = re.search(r"data:image/[^;]+;base64,([A-Za-z0-9+/=]+)", t)
    if not m:
        raise ValueError(f"no embedded raster in {svg_path}")
    return Image.open(io.BytesIO(base64.b64decode(m.group(1)))).convert("RGB")


# slug -> (source image, vertical crop anchor 0=top..1=bottom)
PRODUCTS = [
    # Sajilo HQ executive dashboard, full frame
    ("dashboard-ui-kit",
     lambda: embedded(EV / "sajilo-dashboard-1920-1ff05545f4de.svg"), 0.0),
    # Design-system specimen grid, full frame
    ("design-system-starter",
     lambda: embedded(EV / "sajilo-design-system-1920-f16948865d55.svg"), 0.0),
    # Portrait, face + shoulders (square source, crop sits high)
    ("mentoring",
     lambda: Image.open(
         Path.home() / "workspace/profile-images/user-profile-reference.jpg"
     ).convert("RGB"), 0.18),
    # Hamro Idea hero, full frame
    ("brand-design",
     lambda: embedded(EV / "hamro-idea-home-1920-120f9d8b7cd6.svg"), 0.0),
    # Confidential ETL overview (safe name only in frame), full frame
    ("product-design",
     lambda: embedded(ROOT / "public/assets/images/confidential-etl/01-overview.svg"), 0.0),
]


def crop_to(im, w, h, anchor_y=0.0):
    """Resize-cover then crop; anchor_y 0 keeps the top of the screen."""
    s = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x = (im.width - w) // 2
    y = round((im.height - h) * anchor_y)
    return im.crop((x, y, x + w, y + h))


def save_svg(im, path):
    # Embedded-raster SVG (same pattern as assets/images/evidence): keeps the
    # thumbnail a text file so it can ship through the GitHub snapshot push.
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=88, optimize=True, progressive=True)
    b64 = base64.b64encode(buf.getvalue()).decode()
    path.write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{im.width}" '
        f'height="{im.height}" viewBox="0 0 {im.width} {im.height}">'
        f'<image width="{im.width}" height="{im.height}" '
        f'href="data:image/jpeg;base64,{b64}"/></svg>\n')


for slug, load, anchor in PRODUCTS:
    src = load()
    save_svg(crop_to(src, 1388, 778, anchor), OUT / f"{slug}.svg")
    save_svg(crop_to(src, 1200, 630, anchor), OUT / f"{slug}-og.svg")
    print(slug, src.size, "ok")
