#!/usr/bin/env python3
"""Mitzpe Ramon at night: David's real sculpture, from the family's own photo, as
pixel art. The photo and its mask stay outside the project, in the voices folder."""
from PIL import Image, ImageFilter
import numpy as np, os
S = os.path.expanduser('~/fine-legacy-voices/art-sources/ramon/')
day = np.array(Image.open(S + 'r-crop.png').convert('RGB')).astype(float) / 255
night = np.array(Image.open(S + 'ramon-painted.png').convert('RGB')).astype(float) / 255
back = np.load(S + 'sky.npy'); back[int(212 * 2):] = False
H, W = back.shape
rng = np.random.default_rng(7)

# --- behind the stones: the painted sky, then the crater seen through the old window
bg = night.copy()
strip = night[int(160 * 2):int(250 * 2), int(258 * 2):int(368 * 2)]
wide = np.concatenate([strip, strip[:, ::-1]] * 4, 1)[:, :W]
y0 = int(147 * 2); bg[y0:y0 + len(wide)] = wide                    # its horizon lands near y 197
a, b = 98 * 2, y0
top, low = night[a - 30:a, 0:300].reshape(-1, 3), wide[:6].reshape(-1, 3)
top, low = np.median(top, 0), np.median(low, 0)
for y in range(a, b): bg[y] = top + (low - top) * (y - a) / (b - a) + rng.normal(0, .004, (W, 1))
f = 24
for i in range(f): bg[a - f + i] = bg[a - f + i] * (1 - i / f) + np.maximum(bg[a], bg[a - f + i] * (.5)) * (i / f)
for _ in range(90):
    x, y = rng.integers(4, W - 4) // 2 * 2, rng.integers(a - 10, b + 30) // 2 * 2
    bg[y:y + 2, x:x + 2] = np.maximum(bg[y, x], np.array([.72, .78, 1]) * rng.uniform(.35, .9))

# --- the stones and the ground, by moonlight, a little warm from the lower left
l = day.mean(2, keepdims=True)
xs = np.linspace(0, 1, W)[None, :, None]; ys = np.linspace(0, 1, H)[:, None, None]
cool = (l ** 1.15) * np.array([.62, .70, .98]) * .80
warm = day ** 1.1 * np.array([1.12, .90, .60]) * 1.02
w = np.clip(.80 - xs * .40, .36, .80)
lit = cool * (1 - w) + warm * w
ground = np.clip((ys - .56) / .2, 0, 1); lit = lit * (1 - .26 * ground) + np.array([.02, .025, .07])

# the ground turns to the painted ground's violet on its way to the front
g = np.clip((np.arange(H) / 2 - 222) / 60, 0, 1)[:, None, None] * (1 - np.exp(-((xs * 640 - 75) / 62) ** 4) * .8)
violet = (l ** 1.0) * np.array([.60, .52, .68]) * .92 + np.array([.05, .04, .08])
lit = lit * (1 - g * .85) + violet * g * .85

m = Image.fromarray((back * 255).astype('uint8')).resize((640, 360), Image.BOX)
m = (np.array(m) > 127)[..., None]
small = lambda q: np.array(Image.fromarray((np.clip(q, 0, 1) * 255).astype('uint8')).resize((640, 360), Image.LANCZOS)).astype(float) / 255
front = np.array(Image.fromarray((small(lit) * 255).astype('uint8')).filter(ImageFilter.UnsharpMask(1.2, 90, 2))).astype(float) / 255
pix = np.where(m, small(bg), front)
# a thin line of moonlight on top edges
edge = ~m[1:, :, 0] & m[:-1, :, 0]; e = np.zeros((360, 640), bool); e[1:] = edge; e[212:] = False
pix[e] = pix[e] * .55 + np.array([.62, .72, .95]) * .45
fg = Image.fromarray((np.clip(pix, 0, 1) * 255).astype('uint8')).quantize(120, dither=Image.Dither.NONE).convert('RGB')
sky = Image.fromarray((np.clip(small(bg), 0, 1) * 255).astype('uint8'))
fg.paste(sky, (0, 0), Image.fromarray((m[..., 0] * 255).astype('uint8')))
out = fg.resize((1280, 720), Image.NEAREST)

# --- in front: the painted ground, with its three flat stones to stand on
P = np.array(Image.open(S + 'ramon-painted.png').convert('RGB')).astype(float) * np.array([1.08, .98, .88])
o = np.array(out).astype(float)
t = np.clip((np.arange(H) / 2 - 280) / 20, 0, 1)
jag = np.repeat(np.repeat(rng.random((360, 640)), 2, 0), 2, 1)
out = Image.fromarray(np.where((t[:, None] > jag)[..., None], np.clip(P, 0, 255), o).astype('uint8'))
out.save('assets/ramon.webp', quality=92, method=6)
