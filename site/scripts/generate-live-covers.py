#!/usr/bin/env python3
"""Generate unified 1600x1000 project covers from existing real screenshots.

One cover per project, used identically for the /live preview, the /live
sidebar thumbnail, the /projects card and the case-study hero figure, so
inside and outside thumbnails always match. Crops are hero/dashboard zooms
(readable at 978px preview and 257px thumb), never full-page shrinks.
Output: assets/images/covers/<slug>-cover-1600.svg (embedded WebP raster,
same wrapper format as the evidence images).
"""
import base64
import io
import os
import re

from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..")
OUT = os.path.join(ROOT, "assets/images/covers")

# slug -> (source screenshot, crop box or None for top 1.6 slice)
COVERS = {
    "etl": ("public/assets/images/confidential-etl/01-overview.svg", (0, 0, 1440, 900)),
    "sajilo": ("assets/images/evidence/sajilo-dashboard-1920-1ff05545f4de.svg", (0, 0, 1920, 1200)),
    "yarsha": ("assets/images/evidence/yarsha-contacts-1125-ba26f11a6622.svg", (0, 300, 1125, 1003)),
    "pihub": ("assets/images/evidence/pihub-application-status-1920-bf3531abac89.svg", (0, 0, 1600, 1000)),
    "zapp": ("assets/images/evidence/zapp-home-1206-25f7a8b9cd65.svg", (0, 130, 1206, 884)),
    "morajaa": ("assets/images/evidence/morajaa-home-1920-fbbc04dca523.svg", (120, 0, 1800, 1050)),
    "hamro": ("assets/images/site-captures/hamro-current-demo-69eb816ea462-1440.png", (0, 0, 1440, 900)),
    "masteriyo": ("assets/images/evidence/masteriyo-course-details-1920-5d2d9fe946d6.svg", (0, 0, 1630, 1019)),
    "mokshya": ("assets/images/evidence/mokshya-hero-1920-881262e6c7db.svg", (0, 0, 1920, 1200)),
    "neverwinter": ("assets/images/evidence/neverwinter-party-overview-1920-c861ab860650.svg", (0, 0, 1920, 1200)),
}


def load(path):
    if path.endswith(".svg"):
        text = open(path).read()
        m = re.search(r"data:image/(\w+);base64,([^\"']+)", text)
        return Image.open(io.BytesIO(base64.b64decode(m.group(2)))).convert("RGB")
    return Image.open(path).convert("RGB")


def main():
    os.makedirs(OUT, exist_ok=True)
    for slug, (src, box) in COVERS.items():
        im = load(os.path.join(ROOT, src)).crop(box).resize((1600, 1000), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=84, method=6)
        b64 = base64.b64encode(buf.getvalue()).decode()
        svg = (
            '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" '
            f'viewBox="0 0 1600 1000"><image width="1600" height="1000" '
            f'href="data:image/webp;base64,{b64}"/></svg>'
        )
        dest = os.path.join(OUT, f"{slug}-cover-1600.svg")
        open(dest, "w").write(svg)
        print(slug, src, box, "->", dest, len(svg) // 1024, "KB")


if __name__ == "__main__":
    main()
