#!/usr/bin/env python3
"""The studio floor without the flat iron bar: a small patch laid over the painting once he has taken it."""
from PIL import Image, ImageDraw, ImageFilter
im = Image.open('assets/studio.jpg').convert('RGB')
X, Y, W, H = 520, 1332, 176, 72
patch = im.crop((X, Y, X + W, Y + H))
fill = patch.copy()
fill.paste(im.crop((536, 1284, 598, 1340)).resize((66, 62)), (12, 6))         # floor left of the plinth, for the bent end
fill.paste(im.crop((694, 1354, 800, 1388)).resize((106, 34)), (68, 34))       # floor right of it, for the shaft
mask = Image.new('L', (W, H), 0)
d = ImageDraw.Draw(mask)
d.polygon([(14, 10), (36, 10), (52, 24), (72, 38), (138, 38), (152, 46), (164, 54), (164, 62), (112, 63), (68, 63), (52, 58), (14, 58)], fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(1.2))
out = fill.convert('RGBA'); out.putalpha(mask)
out.save('assets/studio-bar-gone.png')
print('at', X / im.width * 640, Y / im.height * 360, W / im.width * 640, H / im.height * 360)
