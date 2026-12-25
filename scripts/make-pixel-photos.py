#!/usr/bin/env python3
"""Turns a family photograph into a picture in the game's style: big pixels, nine browns.
Runs on this computer only; the photographs themselves are not part of the project.
  python3 scripts/make-pixel-photos.py photo.webp assets/name.png [pixels across, 150] [enlarge, 5]"""
import sys
from PIL import Image, ImageFilter, ImageOps
src, out = sys.argv[1:3]
across, big = int(sys.argv[3]) if len(sys.argv) > 3 else 150, int(sys.argv[4]) if len(sys.argv) > 4 else 5
im = ImageOps.autocontrast(Image.open(src).convert('L'), cutoff=1).filter(ImageFilter.MedianFilter(3))
g = im.resize((across, round(im.height * across / im.width)), Image.BOX).filter(ImageFilter.UnsharpMask(1.2, 110, 2))
g = g.point(lambda v: round(v / 255 * 8) * 255 // 8)
c = ImageOps.colorize(g, (26, 17, 14), (246, 232, 200), mid=(150, 108, 74))
c.resize((c.width * big, c.height * big), 0).quantize(16, dither=0).save(out, optimize=True)
