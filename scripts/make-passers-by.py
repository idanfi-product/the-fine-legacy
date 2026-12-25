#!/usr/bin/env python3
"""Legs going past the souterrain's window: 12 frames of one full step pair, two people (a row each).
A frame is 64x60; the hips are at x 32, y 3 and the ground is y 57. One cycle carries the body 52 along."""
import math
from PIL import Image, ImageDraw
W, H, N, S, L = 64, 60, 12, 13, 25.9
def leg(ph):                                        # ph 0..1: on the ground first, then through the air
    if ph < .5: x, lift, heel = S - 4 * S * ph, 0, max(0, (ph - .36) / .14) * 5
    else: u = (ph - .5) * 2; x = -S + 2 * S * (u * u * (3 - 2 * u)); lift = 8 * math.sin(math.pi * u); heel = 5 * (1 - u) ** 2 - 3 * u * u * (u > .7)
    hip, foot = (32, 3), (32 + x, 53 - lift - max(0, heel) * .5)
    dx, dy = foot[0] - hip[0], foot[1] - hip[1]; d = min(2 * L - .1, math.hypot(dx, dy)); b = math.sqrt(L * L - d * d / 4); n = math.hypot(dx, dy)
    return hip, ((hip[0] + foot[0]) / 2 + b * dy / n, (hip[1] + foot[1]) / 2 - b * dx / n), foot, heel
def limb(d, a, b, wa, wb, c):
    n = math.hypot(b[0] - a[0], b[1] - a[1]) or 1; ux, uy = -(b[1] - a[1]) / n, (b[0] - a[0]) / n
    d.polygon([(a[0] + ux * wa, a[1] + uy * wa), (a[0] - ux * wa, a[1] - uy * wa), (b[0] - ux * wb, b[1] - uy * wb), (b[0] + ux * wb, b[1] + uy * wb)], fill=c)
def person(kind, i):
    im = Image.new('RGBA', (W, H)); ph = i / N
    for off, far in ((.5, True), (0, False)):
        lay = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(lay); hip, knee, foot, heel = leg((ph + off) % 1)
        if kind == 0: cloth, shoe, lit = ((74, 62, 48), (52, 34, 26), (92, 78, 60)) if far else ((104, 88, 66), (84, 50, 32), (128, 110, 84))
        else: cloth, shoe, lit = ((40, 38, 52), (62, 32, 26), (52, 50, 66)) if far else ((56, 53, 72), (98, 50, 36), (76, 73, 94))
        wide = (6, 5, 4.2) if kind == 0 else (4.6, 3.8, 3)
        limb(d, hip, knee, wide[0], wide[1], cloth); d.ellipse((knee[0] - wide[1], knee[1] - wide[1], knee[0] + wide[1], knee[1] + wide[1]), fill=cloth); limb(d, knee, foot, wide[1], wide[2], cloth)
        d.line([(hip[0] + 2, hip[1]), (knee[0] + 2, knee[1]), (foot[0] + 1.5, foot[1])], fill=lit, width=2)
        fx, fy = foot
        if kind == 1: limb(d, (fx + (knee[0] - fx) * .55, fy + (knee[1] - fy) * .55), (fx, fy), 4, 3.4, shoe)   # tall boots
        tip = heel * .9
        d.polygon([(fx - 4, fy - 1), (fx + 3, fy - 1), (fx + 9, fy + 2 + tip * .4), (fx + 9, fy + 4 + tip * .4), (fx - 5, fy + 4)], fill=shoe); d.line([(fx - 5, fy + 4), (fx + 9, fy + 4 + tip * .4)], fill=(24, 16, 16), width=1)
        a = lay.split()[3]; edge = Image.new('RGBA', (W, H)); 
        for ox, oy in ((1, 0), (-1, 0), (0, 1), (0, -1)): edge.paste((26, 20, 26, 255), (ox, oy), a)
        im.alpha_composite(edge); im.alpha_composite(lay)
    d = ImageDraw.Draw(im); sw = math.sin(ph * 2 * math.pi) * 1.5
    coat, dark, hem = ((58, 72, 62), (34, 42, 38), 19) if kind == 0 else ((150, 44, 40), (96, 26, 28), 30)
    f = 10 if kind == 0 else 14
    d.polygon([(23, 0), (41, 0), (32 + f + sw, hem), (32 - f + sw, hem + 1)], fill=coat, outline=(26, 20, 26)); d.line([(34, 0), (35 + sw, hem - 1)], fill=dark, width=1); d.polygon([(23, 0), (27, 0), (32 - f + 5 + sw, hem), (32 - f + 1 + sw, hem)], fill=dark)
    return im
out = Image.new('RGBA', (W * N, H * 2))
for r in (0, 1):
    for i in range(N): out.paste(person(r, i), (i * W, r * H))
out.resize((W * N * 4, H * 8), 0).save('assets/passers-by.png', optimize=True)
g = Image.new('RGB', out.size, (190, 170, 165)); g.paste(out, (0, 0), out); g.resize((W * N * 2, H * 4), 0).save('/private/tmp/claude-501/s/681604343175/scratchpad/walk.png')
