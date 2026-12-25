#!/usr/bin/env python3
"""The poster of Noam's school play on the drama room wall. Drawn over the dark poster at x 40, y 96 on the canvas."""
from PIL import Image, ImageDraw, ImageFont
W, H, Z = 58, 86, 4
im = Image.new('RGB', (W, H), (24, 20, 28)); d = ImageDraw.Draw(im)
for y in range(H): d.line((0, y, W, y), fill=(int(30 + 90 * max(0, 1 - abs(y - 58) / 30)), int(20 + 26 * max(0, 1 - abs(y - 58) / 30)), 30))
d.ellipse((17, 21, 41, 45), fill=(232, 214, 168)); d.ellipse((22, 26, 27, 30), fill=(214, 194, 146)); d.ellipse((31, 34, 37, 39), fill=(214, 194, 146))
for x, s in ((6, 1), (50, -1)):                                          # bare trees
    d.line((x, 72, x + s, 26), fill=(14, 11, 16), width=2)
    for y, l in ((32, 8), (40, 10), (48, 7)): d.line((x, y + 5, x + s * l, y - 3), fill=(14, 11, 16)); d.line((x + s * l * .6, y, x + s * l, y - 7), fill=(14, 11, 16))
for x, h in ((15, 17), (23, 20), (31, 18), (39, 21), (46, 16)):          # five people in cloaks and tall hats, one pointing
    b = 74; d.polygon([(x - 4, b), (x - 2, b - h + 7), (x + 2, b - h + 7), (x + 4, b)], fill=(10, 8, 12)); d.ellipse((x - 2, b - h + 2, x + 2, b - h + 7), fill=(168, 128, 104))
    d.rectangle((x - 2, b - h - 1, x + 1, b - h + 2), fill=(10, 8, 12)); d.line((x - 4, b - h + 3, x + 3, b - h + 3), fill=(10, 8, 12)); d.line((x - 1, b - h + 8, x + 1, b - h + 8), fill=(226, 220, 206))
d.line((41, 61, 49, 57), fill=(10, 8, 12), width=2)
im = im.resize((W * Z, H * Z), 0); d = ImageDraw.Draw(im)
f = lambda s: ImageFont.truetype('/System/Library/Fonts/Supplemental/Georgia Bold.ttf', s)
d.text((W * Z / 2, 26), 'THE', font=f(22), fill=(230, 206, 160), anchor='mm'); d.text((W * Z / 2, 56), 'CRUCIBLE', font=f(39), fill=(214, 62, 44), anchor='mm')
d.text((W * Z / 2, 320), 'by Arthur Miller', font=f(20), fill=(230, 206, 160), anchor='mm')
d.rectangle((0, 0, W * Z - 1, H * Z - 1), outline=(190, 170, 130), width=5); d.rectangle((0, 0, W * Z - 1, H * Z - 1), outline=(40, 28, 24), width=2)
im.convert('RGBA').rotate(1.2, Image.BICUBIC, expand=True).save('assets/poster-crucible.png', optimize=True); print(im.size)
