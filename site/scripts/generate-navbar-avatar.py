#!/usr/bin/env python3
"""Dotted halftone navbar avatar from Nischhal's real profile photo.
Reference style: bust made of pale dots inside a thin blue-grey circle on
dark navy. Output is an embedded-raster SVG (push channel is UTF-8 only,
same pattern as shop thumbnails). Usage:
  python3 scripts/generate-navbar-avatar.py ~/workspace/profile-images/user-profile-reference.jpg
"""
import base64, io, math, sys
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps

src = sys.argv[1] if len(sys.argv) > 1 else '/home/hatch/workspace/profile-images/user-profile-reference.jpg'
im = Image.open(src).convert('RGB')
# Subject mask (head ellipse + torso) so the bright plant/pot background
# falls back to faint pin dots and only the bust reads, like the reference.
mask = Image.new('L', im.size, 0)
md = ImageDraw.Draw(mask)
w, h = im.size
md.ellipse([w*.522-w*.171, h*.352-h*.210, w*.522+w*.171, h*.352+h*.210], fill=255)
md.polygon([(w*.244, h), (w*.278, h*.635), (w*.410, h*.522),
            (w*.645, h*.522), (w*.816, h*.610), (w*.889, h)], fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(18))
# SQUARE crop (side .625w, centred on face x .522) — previous 610x800 crop
# was resized to square, stretching the face 31% wider than natural.
_side=int(w*.625); _cx=int(w*.522); _top=int(h*.030)
box = (_cx-_side//2, _top, _cx-_side//2+_side, _top+_side)
crop = ImageOps.autocontrast(im.crop(box), cutoff=1)
crop = ImageEnhance.Color(crop).enhance(.52)
crop = ImageEnhance.Contrast(crop).enhance(1.08)
N, S = 60, 240
small, smask = crop.resize((N, N)), mask.crop(box).resize((N, N))
px, mp = small.load(), smask.load()
out = Image.new('RGB', (S, S), (10, 15, 30))
d = ImageDraw.Draw(out)
cell = S / N
for y in range(N):
    for x in range(N):
        cx, cy = (x + .5) * cell, (y + .5) * cell
        if math.hypot(cx - S/2, cy - S/2) > S/2 - 3:
            continue
        r, g, b = px[x, y]
        lum = (.299*r + .587*g + .114*b) / 255
        subj = mp[x, y] / 255
        lum = (lum * (.18 + .82 * subj)) ** .97
        if lum < .22:
            rad, col = .55, (66, 90, 134)
        else:
            rad = max(.5, cell * .58 * ((lum - .22) / .78) ** .7)
            rr, gg, bb = min(255, int(r*.98+26)), min(255, int(g*.98+28)), min(255, int(b*1.0+40))
            if subj < .5:
                rr, gg, bb = int(rr*.55), int(gg*.6), int(bb*.75)
            col = (rr, gg, bb)
        d.ellipse([cx-rad, cy-rad, cx+rad, cy+rad], fill=col)
d.ellipse([1, 1, S-2, S-2], outline=(100, 126, 166), width=2)
buf = io.BytesIO()
out.quantize(colors=128).save(buf, 'PNG', optimize=True)
b64 = base64.b64encode(buf.getvalue()).decode()
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}" role="img" '
       f'aria-label="Nischhal Raj Subba"><image width="{S}" height="{S}" '
       f'href="data:image/png;base64,{b64}"/></svg>')
open('preview-port/assets/navatar.svg', 'w').write(svg)
print(f'navatar.svg {len(svg)} bytes (png {len(buf.getvalue())})')
