#!/usr/bin/env python3
"""David's workshop as pixel art, from the family's own photos of the room. In one he
is sitting there; the others show what is behind him, and the pieces standing around. The photos stay outside the project."""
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
gs = (88, 68); im.paste(gl.resize(gs, Image.LANCZOS), (CX + 66, CY + 118), m.resize(gs, Image.LANCZOS))

# --- his own pieces, from the other photos
PIECES = []
def shape(size, *polys):
    m = Image.new('L', (size[0] * 2, size[1] * 2)); d = ImageDraw.Draw(m)
    for p in polys: d.polygon([(x * 2, y * 2) for x, y in p], fill=255)
    return m.resize(size, Image.LANCZOS)
def put(src, m, box, z, at, gain=(1, 1, 1), shade=0):
    c, m = src.crop(box), m.crop(box); n = (round(c.width * z), round(c.height * z))
    c = Image.fromarray(np.clip(np.array(c.resize(n, Image.LANCZOS)) * np.array(gain), 0, 255).astype('uint8')); m = m.resize(n, Image.LANCZOS)
    if shade:
        k = Image.new('L', im.size); k.paste(m, (at[0] + shade, at[1] + shade // 3)); im.paste((14, 12, 12), (0, 0), k.filter(ImageFilter.GaussianBlur(8)).point(lambda v: v * 6 // 10))
    im.paste(c, at, m); full = Image.new('L', im.size); full.paste(m, at); PIECES.append(full); return full
put(B, shape(B.size, [(195, 905), (684, 870), (690, 1045), (200, 1110)]), (195, 870, 690, 1110), .37, (1001, 792), (.95, .93, .9), 5)      # the family, hand in hand
put(B, shape(B.size, [(62, 193), (468, 208), (450, 853), (28, 848)]), (28, 193, 468, 853), .42, (1484, 652), (.95, .9, .86), 8)            # his words about stone
G = Image.open(S + 'horses.webp').convert('RGB'); q = np.array(G).astype(int); yy, xx = np.mgrid[:q.shape[0], :q.shape[1]]
white = (q.min(2) > 138) & (xx > 1608) & (xx < 1870) & (yy > 645) & (yy < 952) & ~((xx > 1800) & (yy < 775))
blue = (q[..., 2] - q[..., 0] > 38) & (xx > 1545) & (xx < 1785) & (yy > 640) & (yy < 932)
hm = Image.fromarray(((white | blue) * 255).astype('uint8')).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MedianFilter(5))
stones = shape(G.size, [(1590, 948), (1640, 922), (1700, 930), (1760, 922), (1810, 935), (1866, 932), (1896, 960), (1880, 990), (1840, 1012), (1760, 990), (1700, 986), (1680, 964), (1612, 966)])
stones.paste(255, (0, 0), hm); w3 = white[..., None]; b3 = blue[..., None] & ~w3; g3 = q.mean(2, keepdims=True)
G = Image.fromarray(np.clip(np.where(w3, g3 * [.95, .97, 1.0], np.where(b3, q * 1.35, q)), 0, 255).astype('uint8')); front = put(G, stones, (1540, 636, 1900, 1016), .84, (1696, 798), (1.25, 1.2, 1.18), 8)
M = Image.open(S + 'marble.webp').convert('RGB')
bust = put(M, shape(M.size, [(60, 180), (75, 140), (100, 112), (118, 80), (160, 44), (230, 16), (320, 3), (430, 3), (520, 16), (590, 44), (630, 90), (652, 150), (654, 200), (643, 250), (638, 300), (644, 355), (606, 357), (596, 390),
    (590, 420), (568, 445), (556, 494), (520, 500), (432, 492), (400, 530), (370, 580), (345, 620), (333, 650), (340, 670), (385, 705), (430, 745), (465, 790), (490, 835), (520, 860), (580, 900), (0, 900), (0, 632), (50, 590), (80, 540), (96, 490), (108, 440), (95, 390), (80, 330), (65, 260)]),
    (0, 0, 660, 900), .47, (0, 706), (.97, .94, .9), 10)
front = np.maximum(np.array(front), np.array(shape(im.size, [(880, 915), (905, 920), (1040, 925), (1060, 905), (1135, 880), (1147, 895), (1100, 920), (1184, 926), (1197, 950), (1194, 1124), (860, 1124)])))
front = Image.fromarray(front)
if '--full' in sys.argv: im.save(sys.argv[-1]); sys.exit()

# --- to pixels: 427 across, a few flat colours, dark outlines, like the painted rooms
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
def small(a): return np.array(Image.fromarray(a.clip(0, 255).astype('uint8')).resize((427, 240), Image.BOX)).astype(float)
def around(a, f):
    p = np.pad(a, 1, 'edge'); return f([p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]], axis=0)
a = strokes(np.array(im.resize((1280, 720), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2, 90, 2))).astype(float), 1)
b = np.array(Image.fromarray(small(a).astype('uint8')).filter(ImageFilter.UnsharpMask(1, 70, 3))).astype(float)
c = small(strokes(a, 3)); g = c.mean(2); edge = np.clip((np.maximum(around(g, np.max) - g, 0) - 16) / 34, 0, 1)           # the dark side of every edge
q = b.mean(2, keepdims=True); b = q + (b - q) * 1.4; b = np.round(((b / 255 - .5) * 1.13 + .5) * np.array([1.02, .99, .93]) * 25.5) * 10
b = b * (1 - edge[..., None] * .75)
for m in PIECES + [chair]:                                                 # and one firm line around each of his pieces
    k = np.array(m.resize((427, 240), Image.BOX)) > 127; b[(around(k, np.max) > 0) & ~k] = (18, 14, 12)
im = Image.fromarray(b.clip(0, 255).astype('uint8')).quantize(96, kmeans=5, dither=Image.Dither.NONE).convert('RGB')
big = lambda i: i.resize((1281, 720), Image.NEAREST).crop((0, 0, 1280, 720))
big(im).save('assets/workshop.webp', lossless=True); big(im).save(S + 'workshop.png')
k = np.array(front.resize((427, 240), Image.BOX)) > 127; k = k | (around(k, np.max) > 0)
f = im.convert('RGBA'); f.putalpha(Image.fromarray((k * 255).astype('uint8'))); big(f).save('assets/workshop-front.webp', lossless=True)   # what he can stand behind
