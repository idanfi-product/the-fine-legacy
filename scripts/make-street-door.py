#!/usr/bin/env python3
"""Van Bree Straat: the right-hand blue door under the first arch opens, and steps go down behind it.
Five frames of the box x 280..299, y 206..260 on the canvas, cut from the painting."""
from PIL import Image, ImageDraw
im = Image.open('assets/amsterdam-street.webp').convert('RGB'); k = im.width / 640; Z = 6
BX, BY, BW, BH = 280, 206, 19, 54
base = im.crop([round(v * k) for v in (BX, BY, BX + BW, BY + BH)]).resize((BW * Z, BH * Z), 0)
q = lambda x, y: (round((x - BX) * Z), round((y - BY) * Z))
L, T = q(281.6, 209.9); R, B = q(296.7, 257.6); W, H = R - L, B - T
leaf = base.crop((L, T, R, B))
hole = Image.new('RGB', (W, H), (13, 10, 12)); d = ImageDraw.Draw(hole)
# looking in and down: walls and a sloping ceiling run away to a lit landing far below the doorstep
x0, x1, yt, yb = int(W * .30), int(W * .72), int(H * .56), int(H * .84)
d.polygon([(0, 0), (x0, yt), (x0, yb), (0, H)], fill=(54, 38, 28)); d.polygon([(W, 0), (x1, yt), (x1, yb), (W, H)], fill=(40, 28, 22))
d.polygon([(0, 0), (W, 0), (x1, yt), (x0, yt)], fill=(22, 17, 18))
for t in (.35, .6, .8): d.line((x0 * t, yt * t, W - (W - x1) * t, yt * t), fill=(34, 26, 24), width=2)
d.rectangle((x0, yt, x1, yb), fill=(196, 134, 62)); d.rectangle((x0 + 5, yt + 6, x1 - 5, yb), fill=(236, 184, 98))
d.ellipse((W * .51 - 5, yt + 4, W * .51 + 5, yt + 14), fill=(255, 240, 196))
for i in range(5):                                  # the edges of the treads, closer together as they drop
    t = (i + 1) / 6; y = H - 10 - (H - 10 - yb) * (1 - (1 - t) ** 1.7)
    d.rectangle((x0 * t, y - 3, W - (W - x1) * t, y), fill=tuple(int(v * (.45 + .5 * t)) for v in (170, 116, 64)))
d.line((3, H * .50, x0, H * .70), fill=(172, 128, 66), width=3); d.line((W - 3, H * .50, x1, H * .70), fill=(140, 102, 54), width=3)
d.rectangle((0, H - 10, W, H), fill=(128, 122, 116)); d.rectangle((0, H - 10, W, H - 8), fill=(176, 170, 160))   # the doorstep
out = Image.new('RGBA', (BW * Z * 5, BH * Z))
for i, s in enumerate((1, .74, .45, .2, .08)):
    f = base.copy()
    if i:
        f.paste(hole, (L, T)); w = max(3, int(W * s)); dip = int((1 - s) * 14)
        l = leaf.resize((w, H), 0).transform((w, H), Image.QUAD, (0, 0, 0, H, w, H + dip, w, -dip), Image.NEAREST, fillcolor=(13, 10, 12))
        l = l.point(lambda v, s=s: int(v * (.55 + .45 * s))); f.paste(l, (L, T)); ImageDraw.Draw(f).line((L + w, T, L + w, B), fill=(6, 6, 10), width=2)
    out.paste(f, (i * BW * Z, 0))
out.save('assets/street-door-2-frames.png', optimize=True); print(out.size)
g = out.convert('RGB').resize((out.width * 2, out.height * 2), 0); g.save('/private/tmp/claude-501/s/681604343175/scratchpad/door5.png')
