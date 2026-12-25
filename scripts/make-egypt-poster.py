#!/usr/bin/env python3
"""The Underground's Egypt poster: an exhibition at the British Museum (it used to say EGYPT AWAIT).
Run once, on the painting as it was in commit 7b87ae9."""
from PIL import Image, ImageDraw, ImageFont
import numpy as np
P = 'assets/underground.webp'
im = Image.open(P).convert('RGB'); a = np.array(im).astype(float)
x0, x1, y0, y1 = 274, 406, 194, 216           # the old words
top, bot = a[y0-2:y0, x0:x1].mean(axis=(0, 1)), a[y1:y1+2, x0:x1].mean(axis=(0, 1))
rng = np.random.default_rng(4)
for y in range(y0, y1):
    t = (y - y0) / (y1 - y0)
    a[y, x0:x1] = top * (1 - t) + bot * t + rng.normal(0, 1.2, (x1 - x0, 1))
im = Image.fromarray(a.clip(0, 255).astype('uint8'))
K = 6                                          # draw the words big, then shrink them
w = Image.new('L', (im.width * K, 60 * K), 0); d = ImageDraw.Draw(w)
def line(text, cy, size, gap):
    f = ImageFont.truetype('/System/Library/Fonts/Supplemental/GillSans.ttc', size * K, index=1)
    n = sum(d.textlength(c, f) + gap * K for c in text) - gap * K; x = 340 * K - n / 2
    for c in text:
        d.text((x, (cy - 180) * K), c, 255, f, anchor='lm'); x += d.textlength(c, f) + gap * K
line('THE BRITISH MUSEUM', 200, 11, 0.7)
line('EXHIBITION', 213, 10, 1.6)
w = w.resize((im.width, 60), Image.LANCZOS)
im.paste(Image.new('RGB', w.size, (124, 74, 44)), (0, 180), w)
im.save(P, quality=95, method=6)
