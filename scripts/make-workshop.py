#!/usr/bin/env python3
"""David's workshop as pixel art, from the family's own photos of the room. In one he
is sitting there; the others show what is behind him, and the pieces standing around. The photos stay outside the project.
Three pictures, one canvas: workshop (the room), workshop-slab (his words, on the shelf), workshop-front (marble woman, table, horses)."""
from PIL import Image, ImageDraw, ImageFilter
import numpy as np, os, sys
S = os.path.expanduser('~/fine-legacy-voices/art-sources/workshop/')
A = Image.open(S + 'seat.webp').convert('RGB'); B = Image.open(S + 'door.webp').convert('RGB')
W, H = A.size
# The door frame of the second photo would show: more of the desk instead
b = np.array(B); b[330:, 1345:1420] = b[330:, 1270:1345][:, ::-1]; ROOM = Image.fromarray(b)

def layer(dx, dy, gain, sat=1.0, src=B):
    """The second photo moved onto the first."""
    o = Image.new('RGB', (W, H)); o.paste(src, (dx, dy)); q = np.array(o).astype(float)
    g = q.mean(2, keepdims=True)
    return np.clip((g + (q - g) * sat) * np.array(gain), 0, 255)

def poly(pts, soft=4):
    m = Image.new('L', (W, H)); ImageDraw.Draw(m).polygon(pts, fill=255)
    return np.array(m.filter(ImageFilter.GaussianBlur(soft))).astype(float)[..., None] / 255

base = np.array(A).astype(float)
fill = layer(200, 0, (.60, .56, .56), .5)                               # the floor
room = layer(170, -92, (.62, .58, .56), .9, ROOM)                             # desk and floor of the back room
fill = fill * (1 - (t := poly([(1262, 0), (1560, 0), (1560, 1124), (1262, 1124)], 8) * (dn := np.clip((1028 - np.arange(H)) / 60, 0, 1)[:, None, None]))) + room * t
real = base[940:1100, 1590:1660].mean((0, 1)); mine = fill[930:966, 1440:1520].mean((0, 1))   # the same light on the floor
up = np.clip((np.arange(H) - 780) / 140, 0, 1)[:, None, None]; grey = fill.mean(2, keepdims=True); low = fill[1036:, 1240:1500].mean()
floor = grey / (mine.mean() * dn + low * (1 - dn)) * real; fill = fill * (1 - up) + floor * up
wall = layer(295, -180, (1.0, .97, .94))                                # wall, shelf end, the pipe with sticks
fill = fill * (1 - (t := poly([(980, 0), (1262, 0), (1262, 948), (980, 948)], 3))) + wall * t
david = poly([(985, 585), (1060, 578), (1150, 606), (1238, 560), (1322, 512), (1318, 400), (1350, 372), (1450, 376), (1492, 430),
              (1482, 520), (1530, 560), (1572, 700), (1540, 730), (1512, 800), (1520, 900), (1528, 1000), (1556, 1090), (1556, 1124), (1186, 1124),
              (1200, 960), (1196, 925), (1186, 922), (1197, 950), (1195, 1124), (1200, 1124), (1200, 940), (1186, 916), (1150, 912), (1147, 878), (1122, 846), (1200, 788), (1262, 780), (1262, 668), (985, 668)])
david = np.maximum(david, poly([(1192, 690), (1262, 690), (1262, 948), (1192, 948)], 2))
img = base * (1 - david) + fill * david

# His chair: the real yellow one, brought forward. The desk hides its front, so that is completed
# from its own wood. On the seat, his real glove.
X0, Y0 = 1100, 590
c = B.crop((X0, Y0, 1230, 900)); k = Image.new('L', (c.width * 4, c.height * 4)); d = ImageDraw.Draw(k)
def part(*pts): d.polygon([((x - X0) * 4, (y - Y0) * 4) for x, y in pts], fill=255)
near = c.crop((1142 - X0, 750 - Y0, 1173 - X0, 890 - Y0)).transpose(Image.FLIP_LEFT_RIGHT)
c.paste(near, (1184 - X0, 744 - Y0)); part((1185, 744), (1202, 744), (1206, 790), (1210, 830), (1215, 884), (1204, 884), (1197, 830), (1190, 790))
seat = c.crop((1172 - X0, 720 - Y0, 1205 - X0, 766 - Y0)); c.paste(seat.crop((14, 0, 33, 46)).transpose(Image.FLIP_LEFT_RIGHT), (1205 - X0, 720 - Y0))
part((1121, 726), (1150, 716), (1168, 720), (1206, 729), (1216, 733), (1217, 742), (1212, 747), (1208, 762), (1178, 764), (1172, 748), (1121, 733))
part((1111, 597), (1125, 599), (1138, 605), (1146, 612), (1150, 622), (1152, 640), (1158, 660), (1163, 680), (1163, 696), (1159, 697), (1162, 715), (1168, 735), (1172, 750),
     (1170, 775), (1167, 800), (1162, 830), (1158, 860), (1153, 890), (1142, 890), (1146, 855), (1149, 825), (1152, 790), (1155, 760), (1153, 740), (1150, 715), (1148, 700), (1144, 686), (1137, 685), (1130, 681), (1116, 670), (1113, 640))
part((1111, 597), (1113, 640), (1116, 670), (1120, 700), (1124, 722), (1121, 732), (1125, 745), (1122, 765), (1116, 790), (1112, 815), (1108, 850), (1107, 860), (1116, 860), (1119, 838), (1124, 812), (1131, 790), (1135, 770), (1137, 745), (1137, 712), (1133, 695), (1128, 670))
part((1120, 795), (1125, 795), (1151, 812), (1150, 826), (1120, 805)); part((1172, 748), (1179, 746), (1174, 770), (1171, 825), (1169, 825))
z = 1.25; size = (int(c.width * z), int(c.height * z)); c, k = c.resize(size, Image.LANCZOS), k.resize(size, Image.LANCZOS)
im = Image.fromarray(np.clip(img, 0, 255).astype('uint8')); CX, CY = 1300, 585
sh = Image.new('L', (W, H)); ImageDraw.Draw(sh).ellipse((CX, CY + size[1] - 46, CX + size[0] + 20, CY + size[1] + 6), fill=110)
im.paste((20, 18, 18), (0, 0), sh.filter(ImageFilter.GaussianBlur(9))); im.paste(c, (CX, CY), k); chair = Image.new('L', im.size); chair.paste(k, (CX, CY))
gl = A.crop((1268, 786, 1412, 896)); m = Image.new('L', gl.size)
ImageDraw.Draw(m).polygon([(6, 42), (30, 26), (78, 6), (120, 12), (134, 34), (118, 62), (92, 74), (76, 100), (48, 100), (28, 84), (8, 72)], fill=255)
gs = (88, 68); m = m.resize(gs, Image.LANCZOS); im.paste(gl.resize(gs, Image.LANCZOS), (CX + 66, CY + 118), m); chair.paste(255, (CX + 66, CY + 118), m)

# --- the wall over the horseshoes: only plain blocks, for the portrait
plain = Image.fromarray(b[286:556, 752:862]); plain = np.concatenate([np.array(plain), np.array(plain)[:, ::-1], np.array(plain)], 1)[:, :290]
c = np.array(im).astype(float); t = poly([(1716, -20), (2020, -20), (2020, 232), (1716, 232)], 3); full = np.zeros_like(c); full[:262, 1710:] = plain[:262]
im = Image.fromarray(np.clip(c * (1 - t) + full * t, 0, 255).astype('uint8'))

def shape(size, *polys):
    m = Image.new('L', (size[0] * 2, size[1] * 2)); d = ImageDraw.Draw(m)
    for p in polys: d.polygon([(x * 2, y * 2) for x, y in p], fill=255)
    return m.resize(size, Image.LANCZOS)
def put(on, src, m, box, z, at, gain=(1, 1, 1)):
    """One piece from another photo, onto a canvas. Returns its outline."""
    c, m = src.crop(box), m.crop(box); n = (round(c.width * z), round(c.height * z))
    c = Image.fromarray(np.clip(np.array(c.resize(n, Image.LANCZOS)) * np.array(gain), 0, 255).astype('uint8')); m = m.resize(n, Image.LANCZOS)
    on.paste(c, at, m); full = Image.new('L', on.size); full.paste(m, at); return full
def either(*ms): return Image.fromarray(np.maximum.reduce([np.array(m) for m in ms]))
relief = put(im, B, shape(B.size, [(195, 905), (684, 870), (690, 1045), (200, 1110)]), (195, 870, 690, 1110), .37, (1001, 792), (.95, .93, .9))   # the family, hand in hand

# --- the nearer things in the room itself: the rack of toothed hammers, and the cans with the cap
Z = lambda pts: [(x / 2 + 430, y / 2 + 630) for x, y in pts]                     # traced on a view twice the size
RACK = [[(128, 175), (200, 110), (258, 108), (250, 150), (190, 225), (130, 228)], [(232, 150), (262, 136), (292, 150), (290, 182), (262, 196), (238, 180)],
    [(295, 160), (305, 142), (342, 140), (338, 192), (296, 188)], [(355, 130), (385, 108), (425, 130), (432, 165), (400, 185), (372, 165)],
    [(478, 120), (500, 96), (540, 100), (556, 125), (545, 155), (510, 162), (485, 150)], [(545, 100), (570, 105), (616, 140), (612, 162), (585, 158)],
    [(580, 80), (650, 78), (685, 100), (682, 150), (635, 145), (590, 115)], [(682, 98), (735, 96), (750, 115), (748, 150), (700, 150), (684, 130)],
    [(770, 35), (810, 32), (835, 55), (880, 60), (925, 75), (940, 100), (925, 125), (895, 120), (850, 102), (800, 75), (775, 55)],
    [(912, 42), (990, 40), (1055, 62), (1055, 115), (1010, 118), (935, 82), (915, 60)],
    [(625, 145), (655, 145), (665, 425), (638, 428)], [(682, 150), (725, 148), (728, 572), (684, 572)], [(808, 90), (845, 95), (840, 605), (806, 605)],
    [(870, 125), (908, 125), (905, 362), (872, 362)], [(975, 112), (1005, 112), (1022, 385), (992, 388)], [(1008, 115), (1035, 115), (1040, 520), (1015, 500)],
    [(1040, 112), (1058, 112), (1120, 585), (1095, 590)], [(510, 160), (538, 160), (540, 240), (515, 240)], [(558, 155), (592, 158), (598, 290), (565, 270)],
    [(145, 225), (180, 225), (180, 262), (145, 270)], [(250, 190), (290, 190), (292, 235), (250, 238)], [(380, 180), (412, 180), (412, 230), (380, 232)]]
RAILS = [[(200, 205), (420, 165), (620, 155), (980, 108)], [(530, 255), (820, 212), (1055, 182)], [(615, 540), (1015, 485)], [(640, 580), (1040, 520)], [(800, 615), (1100, 565)]]
rack = shape(im.size, *map(Z, RACK)); d = ImageDraw.Draw(rack)
for r in RAILS: d.line(Z(r), fill=255, width=8)
cans = shape(im.size, Z([(40, 235), (62, 235), (150, 330), (175, 285), (250, 250), (340, 232), (440, 235), (545, 270), (590, 315), (632, 405), (612, 580), (604, 640), (590, 690), (590, 988),
    (110, 988), (95, 900), (85, 860), (50, 790), (75, 755), (100, 740), (68, 630), (80, 610), (40, 460), (75, 445), (100, 480), (145, 555), (180, 560), (190, 450), (165, 380), (130, 330)]))
table = shape(im.size, [(737, 975), (738, 940), (765, 921), (800, 920), (832, 938), (846, 962), (893, 950), (893, 924), (940, 918), (950, 940), (1060, 906), (1132, 882), (1147, 895), (1146, 906), (1100, 921),
    (1184, 926), (1197, 950), (1194, 1124), (737, 1124)])

# --- light: the wall steps back into shade, the near things catch what comes through the door
n = np.array(im).astype(float); g = n.mean(2, keepdims=True); yy, xx = np.mgrid[:H, :W]
far = (g + (n - g) * .85) * .56 * np.array([1.05, 1.0, .91]) + 17                                          # darker, and less between light and dark
far *= (1 - .32 * (np.array(poly([(-40, 662), (1182, 662), (1182, 1200), (-40, 1200)], 9))))       # under the shelf
far *= (1 - .22 * np.clip((420 - xx) / 420, 0, 1) - .16 * np.clip((150 - yy) / 150, 0, 1))[..., None]
back = poly([(1262, 0), (1690, 0), (1690, 1124), (1262, 1124)], 5); far = far * (1 - back) + (n * .82 + 8) * back    # the back room has its own window
low = poly([(1200, 930), (1700, 930), (1760, 1124), (1200, 1124)], 14); far = far * (1 - low) + (n * 1.18 + 12) * low        # the floor he stands on
near = np.array(either(rack, cans, chair).filter(ImageFilter.GaussianBlur(1))).astype(float)[..., None] / 255
lit = np.clip((n - 95) * 1.12 + 104, 0, 255) * [1.05, 1.0, .92]
rel = np.array(relief).astype(float)[..., None] / 255; far = far * (1 - rel) + ((n - 120) * 1.5 + 118) * rel
shoes = poly([(1756, 228), (2010, 228), (2010, 322), (1756, 322)], 3); far = far * (1 - shoes) + ((n - 120) * .85 + 88) * shoes    # iron on the wall, still to be seen
room = Image.fromarray(np.clip(far * (1 - near) + lit * near, 0, 255).astype('uint8'))

# --- his words about stone, on the white shelf in front of the tools
SLAB = Image.new('RGB', (W, H)); bb = np.array(B).astype(int); chalk = np.clip((bb.min(2) - 118) * 3, 0, 255).astype('uint8')
chalk = np.array(Image.fromarray(chalk).filter(ImageFilter.MaxFilter(3))).astype(float)[..., None] / 255
words = Image.fromarray(np.clip(np.array([62, 72, 68]) * .55 + bb * .45 + chalk * 150, 0, 255).astype('uint8'))
slab = put(SLAB, words, shape(B.size, [(62, 193), (468, 208), (450, 838), (28, 850)]), (28, 193, 468, 853), .80, (648, 122), (1, 1, .96))

# --- the front: the marble woman, his table, the last two horses
FRONT = Image.new('RGB', (W, H)); M = Image.open(S + 'marble.webp').convert('RGB'); m3 = np.array(M).astype(float)
l = m3.mean(2, keepdims=True); soft = np.array(M.filter(ImageFilter.GaussianBlur(7))).astype(float).mean(2, keepdims=True); l2 = soft * .35 + l * .65     # the light over the whole form, fewer chips
M = Image.fromarray(np.clip(m3 / np.maximum(l, 1) * 238 * (l2 / 255) ** .92, 0, 255).astype('uint8'))
bust = put(FRONT, M, shape(M.size, [(60, 180), (75, 140), (100, 112), (118, 80), (160, 44), (230, 16), (320, 3), (430, 3), (520, 16), (590, 44), (630, 90), (652, 150), (654, 200), (643, 250), (638, 300), (644, 355), (606, 357), (596, 390),
    (590, 420), (568, 445), (556, 494), (520, 500), (432, 492), (400, 530), (370, 580), (345, 620), (333, 650), (340, 670), (385, 705), (430, 745), (465, 790), (490, 835), (520, 860), (580, 900), (0, 900), (0, 632), (50, 590), (80, 540), (96, 490), (108, 440), (95, 390), (80, 330), (65, 260)]),
    (0, 0, 660, 900), .86, (-34, 352), (1.03, .99, .91))
FRONT.paste(Image.fromarray(np.clip((n - 110) * 1.1 + 122, 0, 255).astype('uint8')), (0, 0), table)
G = Image.open(S + 'horses.webp').convert('RGB'); q = np.array(G).astype(int); yy, xx = np.mgrid[:q.shape[0], :q.shape[1]]
white = (q.min(2) > 138) & (xx > 1608) & (xx < 1870) & (yy > 645) & (yy < 952) & ~((xx > 1800) & (yy < 775))
blue = (q[..., 2] - q[..., 0] > 38) & (xx > 1545) & (xx < 1785) & (yy > 640) & (yy < 932)
hm = Image.fromarray(((white | blue) * 255).astype('uint8')).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MedianFilter(5))
stones = shape(G.size, [(1632, 940), (1640, 922), (1700, 930), (1760, 922), (1810, 935), (1866, 932), (1896, 960), (1880, 990), (1840, 1012), (1760, 990), (1700, 986), (1680, 964), (1636, 962)])
stones.paste(255, (0, 0), hm); w3 = white[..., None]; b3 = blue[..., None] & ~w3; g3 = q.mean(2, keepdims=True)
G = Image.fromarray(np.clip(np.where(w3, g3 * [1.0, .99, .95], np.where(b3, q * 1.45, q * [1.25, 1.18, 1.08])), 0, 255).astype('uint8'))
horses = put(FRONT, G, stones, (1540, 636, 1900, 1016), 1.35, (1548, 606), (1.22, 1.2, 1.15))
if '--full' in sys.argv: room.paste(SLAB, (0, 0), slab); room.paste(FRONT, (0, 0), either(bust, table, horses)); room.save(sys.argv[-1]); sys.exit()

# --- to pixels: 427 across, a few flat colours, dark outlines, like the painted rooms
CW, CH = 427, 240
def box(a, r):
    p = np.pad(a, ((r + 1, r), (r + 1, r)) + ((0, 0),) * (a.ndim - 2), 'edge').cumsum(0).cumsum(1); n = 2 * r + 1
    return (p[n:, n:] - p[:-n, n:] - p[n:, :-n] + p[:-n, :-n]) / n / n
def strokes(a, k):
    """Kuwahara: flat areas with firm edges, the way a painter simplifies."""
    a = np.pad(a, ((8, 8), (8, 8), (0, 0)), 'edge'); m = box(a, k); g = a.mean(2); v = box(g * g, k) - box(g, k) ** 2; best = None
    for d in ((-k, -k), (-k, k), (k, -k), (k, k)):
        M, V = np.roll(m, d, (0, 1)), np.roll(v, d, (0, 1))
        if best is None: best, bv = M, V
        else: t = V < bv; best = np.where(t[..., None], M, best); bv = np.where(t, V, bv)
    return best[8:-8, 8:-8]
def small(a): return np.array(Image.fromarray(a.clip(0, 255).astype('uint8')).resize((CW, CH), Image.BOX)).astype(float)
def around(a, f):
    p = np.pad(a, 1, 'edge'); return f([p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]], axis=0)
def cells(m, at=127): return np.array(m.resize((CW, CH), Image.BOX)) > at
def grow(k, n=1):
    for _ in range(n): k = k | (around(k, np.max) > 0)
    return k
def pixels(im, k, ink, sharp=70, sat=1.3):
    """Flat strokes (k: how broad), then cells, then a dark line on the dark side of every edge."""
    a = np.array(im.resize((1280, 720), Image.LANCZOS)).astype(float); b = np.array(Image.fromarray(small(strokes(a, k)).astype('uint8')).filter(ImageFilter.UnsharpMask(1, sharp, 3))).astype(float)
    g = small(strokes(a, 3)).mean(2); edge = np.clip((np.maximum(around(g, np.max) - g, 0) - 12) / 34, 0, 1); q = b.mean(2, keepdims=True)
    return np.round((q + (b - q) * sat).clip(0, 255) / 10) * 10 * (1 - edge[..., None] * ink)
def colours(b, n): return np.array(Image.fromarray(b.clip(0, 255).astype('uint8')).quantize(n, kmeans=5, dither=Image.Dither.NONE).convert('RGB'))
big = lambda i: i.resize((1281, 720), Image.NEAREST).crop((0, 0, 1280, 720))
INK = (18, 14, 12)
def shadow(k, dx, dy, r, a):
    """Soft, but in three steps, like the rest."""
    m = Image.fromarray((k * 255).astype('uint8')); o = Image.new('L', m.size); o.paste(m, (dx, dy)); return np.round(np.array(o.filter(ImageFilter.GaussianBlur(r))) / 255. * 3) / 3 * a
def cutout(b, k, line, sh, n):
    """A picture with nothing around it but its own dark line and its shadow."""
    o = np.zeros((CH, CW, 4), 'uint8'); o[..., :3] = INK; o[..., 3] = sh; ring = grow(k, line); o[ring] = INK + (255,); o[k, :3] = colours(b, n)[k]; return Image.fromarray(o)

b = pixels(room, 2, .6, 75, 1.2); c = pixels(room, 1, .75, 90, 1.3); k = cells(either(rack, cans, chair), 110); b[k] = c[k]                 # broad strokes far away, finer ones near
b[grow(k) & ~k] = INK; k = cells(relief); b[k] = c[k]; b[grow(k) & ~k] = INK
b[50:69, 375:] = c[50:69, 375:]                                             # the horseshoes, small and fine
# Ruth and David, in a wooden frame. The approved pixels, one for one.
P = np.array(Image.open('assets/ruth-david-small.png').convert('RGB')).astype(float)[1:42, 3:53]; ph, pw = P.shape[:2]; px, py = 369, 4
f = np.zeros((ph + 6, pw + 6, 3)); f[:] = INK; f[1:-1, 1:-1] = (124, 76, 40); f[1, 1:-1] = f[1:-1, 1] = (172, 112, 62); f[-2, 1:-1] = f[1:-1, -2] = (84, 50, 30); f[2:-2, 2:-2] = (58, 34, 22); f[3:-3, 3:-3] = P * .94
b[py + 2:py + 2 + f.shape[0], px + 2:min(CW, px + 2 + f.shape[1])] *= .55; fw = min(CW - px, f.shape[1]); b[py:py + f.shape[0], px:px + fw] = f[:, :fw]
wall = Image.fromarray(colours(b, 144))
k = cells(slab); s_ = cutout(pixels(SLAB, 1, .2, 60, 1.1), k, 1, shadow(k, 3, 2, 3, 150) * (np.arange(CH) < 141)[:, None], 28)
k = cells(either(bust, table, horses)); sh = np.maximum(shadow(cells(bust), 5, 3, 5, 165), np.maximum(shadow(cells(horses), 4, 3, 4, 150), shadow(cells(table), 0, -2, 4, 120)))
b = pixels(FRONT, 1, .55, 90, 1.35); one = [cells(m) for m in (bust, table, horses)]
f_ = cutout(b, k, 2, sh, 72)
big(wall).save('assets/workshop.webp', lossless=True); big(s_).save('assets/workshop-slab.webp', lossless=True); big(f_).save('assets/workshop-front.webp', lossless=True)
all_ = wall.convert('RGBA'); all_.alpha_composite(s_); all_.alpha_composite(f_); big(all_).convert('RGB').save(S + 'workshop.png')
for name, m in (('slab', slab), ('marble', bust), ('table', table), ('horses', horses), ('rack', rack), ('cans', cans), ('chair', chair), ('relief', relief)):
    y, x = np.where(cells(m)); print(name, x.min() * 1.5, y.min() * 1.5, (x.max() + 1) * 1.5, (y.max() + 1) * 1.5)
print('portrait', px * 1.5, py * 1.5, (px + fw) * 1.5, (py + f.shape[0]) * 1.5)
