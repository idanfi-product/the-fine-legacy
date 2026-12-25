#!/usr/bin/env python3
"""The Underground train with some depth: shaded sides, thick door and window frames, an inside, and two ends.
Reads tube-carriage.png and tube-door-*.png; writes tube-carriage-2, tube-door-*-2, tube-back, tube-back-door, tube-end."""
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
A = 'assets/'
car = np.array(Image.open(A + 'tube-carriage.png').convert('RGBA')).astype(float)
H, W = car.shape[:2]

def profile(y):
    """How much light the curved side catches at this height."""
    pts = [(0, .62), (10, 1.0), (24, 1.28), (44, 1.0), (68, .66), (78, .55), (90, .82), (104, 1.16), (150, 1.12), (230, .98), (320, .80), (418, .56), (424, .8), (532, .62)]
    return np.interp(y // 4 * 4, [p[0] for p in pts], [p[1] for p in pts])
light = profile(np.arange(H))

def shade(img, off=0, k=1.0):
    img[..., :3] *= light[off:off + img.shape[0], None, None] * k
    return img
holes = car[..., 3] < 128
body = shade(car.copy())
# lit rivet line under the gutter, and the car's own ends turning away from us
edge = np.minimum(np.arange(W), W - 1 - np.arange(W)); body[..., :3] *= np.clip(.62 + edge // 4 * 4 / 60, 0, 1)[None, :, None]
# thickness: inside every hole, the frame throws a shadow from the top and the left; the glass gets a glare
boxes = [(36, 98, 242, 274), (268, 98, 474, 274), (850, 98, 1002, 274), (1012, 98, 1152, 274), (1163, 98, 1300, 274)]
for (x0, y0, x1, y1) in boxes:
    for y in range(y0, y1):
        for x in range(x0, x1):
            if not holes[y, x]: continue
            top = next((d for d in range(1, 13) if not holes[y - d, x]), 99); left = next((d for d in range(1, 9) if not holes[y, x - d]), 99)
            bot = next((d for d in range(1, 5) if not holes[y + d, x]), 99)
            if top <= 12: body[y, x] = (14, 9, 9, 215 if top <= 6 else 120)
            elif left <= 8: body[y, x] = (14, 9, 9, 190 if left <= 4 else 100)
            elif bot <= 4: body[y, x] = (214, 190, 150, 120)
            else:
                g = ((x - x0) + (y - y0) * .7) // 4 * 4
                body[y, x] = (235, 245, 250, 46) if 60 < g < 92 or 104 < g < 114 else (150, 190, 190, 16)
def solid(im, x0, y0, x1, y1, c, a=255): im[y0:y1, x0:x1] = (*c, a)
for i in range(16):                                    # door jambs, seen at an angle
    c = (92 - i * 4, 20 - i, 18 - i)
    solid(body, 531 + i, 74, 532 + i, 420, c); solid(body, 791 - i, 74, 792 - i, 420, tuple(v * 1.35 for v in c))
for i in range(14): solid(body, 531, 72 + i, 793, 73 + i, (30, 12, 12), 235 - i * 12)
Image.fromarray(body.clip(0, 255).astype('uint8')).save(A + 'tube-carriage-2.png', optimize=True)

for side in ('left', 'right'):
    d = np.array(Image.open(A + f'tube-door-{side}.png').convert('RGBA')).astype(float); h = d[..., 3] < 128
    d = shade(d, 72, .86)
    for y in range(h.shape[0]):
        for x in range(h.shape[1]):
            if h[y, x] and 20 < y < 200:
                d[y, x] = (14, 9, 9, 200) if not h[max(0, y - 7), x] or not h[y, max(0, x - 5)] else (150, 190, 190, 22)
    d[:16, :, :3] *= .5                                  # they stand back, under the lintel
    Image.fromarray(d.clip(0, 255).astype('uint8')).save(A + f'tube-door-{side}-2.png', optimize=True)

# --- the inside: the far wall, smaller because it is further away ---
VX, VY, K = 661, 230, .8
fx = lambda x: int(VX + (x - VX) * K); fy = lambda y: int(VY + (y - VY) * K)
b = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(b)
FLOOR = fy(420)
d.rectangle((0, 74, W, FLOOR), fill=(196, 178, 134)); d.rectangle((0, 74, W, 100), fill=(120, 104, 78))
for y in range(100, FLOOR, 4): d.rectangle((0, y, W, y + 3), fill=tuple(int(c * (1.06 - (y - 100) / 620)) for c in (206, 188, 142)))
d.rectangle((0, 112, W, 115), fill=(120, 84, 48))
for y in range(FLOOR, 424, 4):                         # wooden floor coming towards us
    t = (y - FLOOR) / 42; d.rectangle((0, y, W, y + 3), fill=tuple(int(c * (.7 + .4 * t)) for c in (128, 88, 54)))
for x in range(-600, W + 600, 44): d.line((VX + (x - VX) * K, FLOOR, x, 424), fill=(74, 48, 30), width=2)
for x in range(60, W, 168): d.rectangle((x, 100, x + 84, 107), fill=(255, 240, 200)); d.rectangle((x - 3, 98, x + 87, 100), fill=(90, 74, 52))
for (x0, y0, x1, y1) in boxes:
    q = (fx(x0), 128, fx(x1), 240)
    d.rounded_rectangle((q[0] - 7, q[1] - 7, q[2] + 7, q[3] + 7), 10, fill=(110, 72, 40)); d.rounded_rectangle((q[0] - 3, q[1] - 3, q[2] + 3, q[3] + 3), 8, fill=(70, 44, 26))
    d.rounded_rectangle(q, 6, fill=(190, 215, 205, 30))
def seat(x0, x1):
    d.rectangle((x0, 254, x1, FLOOR - 8), fill=(40, 74, 58)); d.rectangle((x0, 254, x1, 258), fill=(84, 126, 100))
    for x in range(x0 + 6, x1 - 8, 16):
        for y in range(264, 318, 14): d.rectangle((x + (y // 14 % 2) * 8, y, x + 5 + (y // 14 % 2) * 8, y + 4), fill=(170, 60, 44))
    d.rectangle((x0, 322, x1, 344), fill=(62, 104, 80)); d.rectangle((x0, 322, x1, 326), fill=(112, 156, 122)); d.rectangle((x0, 345, x1, FLOOR - 4), fill=(38, 26, 20))
    for x in range(x0, x1, 74): d.rectangle((x, 246, x + 6, 344), fill=(104, 66, 36)); d.rectangle((x, 246, x + 1, 344), fill=(160, 110, 62))
seat(6, fx(531) - 24); seat(fx(792) + 24, W - 6)
dx0, dx1, dy0 = fx(531), fx(792), 78     # taller than it should be: he has to fit under it
d.rectangle((dx0 - 10, dy0 - 10, dx1 + 10, FLOOR), fill=(112, 74, 42)); d.rectangle((dx0 - 4, dy0 - 4, dx1 + 4, FLOOR), fill=(66, 42, 26))
d.rectangle((dx0, dy0, dx1, FLOOR - 1), fill=(0, 0, 0, 0)); d.rectangle((dx0 - 4, FLOOR - 4, dx1 + 4, FLOOR), fill=(214, 184, 110))
for x in list(range(40, dx0 - 40, 52)) + list(range(dx1 + 40, W - 20, 52)):   # hanging straps
    d.rectangle((x, 108, x + 2, 134), fill=(60, 40, 28)); d.ellipse((x - 5, 132, x + 7, 146), fill=(30, 22, 20)); d.point((x - 1, 135), (150, 130, 110))
for x in (dx0 - 30, dx1 + 24): d.rectangle((x, 100, x + 6, 402), fill=(150, 112, 44)); d.rectangle((x + 1, 100, x + 2, 402), fill=(246, 216, 136))
b.save(A + 'tube-back.png', optimize=True)
w, h = (dx1 - dx0) // 2 + 1, FLOOR - 4 - dy0           # one leaf of the far doors
l = Image.new('RGBA', (w, h)); q = ImageDraw.Draw(l); q.rectangle((0, 0, w, h), fill=(176, 156, 112)); q.rectangle((0, 0, 2, h), fill=(110, 84, 54)); q.rectangle((w - 3, 0, w, h), fill=(90, 66, 42))
q.rounded_rectangle((16, 26, w - 16, 150), 8, fill=(80, 52, 32)); q.rounded_rectangle((20, 30, w - 20, 146), 6, fill=(190, 215, 205, 30)); q.rectangle((0, h - 60, w, h), fill=(140, 116, 78))
l.save(A + 'tube-back-door.png', optimize=True)

# --- the train's end: the cab, turning away round the corner (this is the right-hand, leading end) ---
EW = 92
e = np.zeros((H, EW, 4)); strip = car[:, 480:481].copy()     # plain wall: right colours at every height
strip = car[:, 252:256].mean(axis=1, keepdims=True); strip[..., 3] = 255; strip[500:, :, 3] = 0
for x in range(EW):
    u = (x // 4 * 4) / EW; drop = int(38 * u ** 2.2) // 2 * 2     # the roof falls away towards the front
    col = strip[:, 0].copy()
    if drop: col[drop:78] = strip[:78 - drop, 0]; col[:drop] = 0
    col[:, :3] *= light[:, None] * (1.0 - .62 * u ** 1.3)
    if x > EW - 4: col[:, :3] *= .5
    e[:, x] = col
im = Image.fromarray(e.clip(0, 255).astype('uint8')); d = ImageDraw.Draw(im)
d.polygon([(26, 104), (76, 112), (76, 256), (26, 270)], fill=(22, 14, 14)); d.polygon([(32, 112), (71, 119), (71, 249), (32, 262)], fill=(74, 98, 104)); d.polygon([(38, 113), (50, 116), (36, 220), (33, 220)], fill=(150, 180, 184))
d.rectangle((8, 78, 11, 420), fill=(60, 12, 12)); d.rectangle((12, 78, 13, 420), fill=(214, 70, 56))
for y in (330, 372): d.ellipse((62, y, 84, y + 26), fill=(40, 26, 20)); d.ellipse((66, y + 3, 82, y + 22), fill=(255, 238, 180)); d.ellipse((70, y + 7, 78, y + 16), fill=(255, 255, 240))
d.rectangle((70, 440, 91, 470), fill=(46, 38, 34)); d.rectangle((84, 432, 91, 478), fill=(96, 84, 72))
im.save(A + 'tube-end.png', optimize=True)

# contact sheet
S = '/private/tmp/claude-501/s/681604343175/scratchpad/'
bg = Image.open(A + 'underground.webp').convert('RGBA').resize((2560, 1440), 0).crop((0, 0, 2560, 1440))
o = bg.crop((700, 560, 2300, 1200)); x = 60
for f, dx in (('tube-back', 0), ('tube-back-door', dx0), ('tube-back-door', dx0 + w - 1), ('tube-carriage-2', 0), ('tube-end', W)):
    p = Image.open(A + f + '.png'); o.alpha_composite(p, (x + dx, 60 + (dy0 if 'back-door' in f else 0)))
o.convert('RGB').save(S + 'train-new.png'); print('back door box', dx0, dy0, w, h, 'sizes', W, H)
