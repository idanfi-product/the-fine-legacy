#!/usr/bin/env python3
"""Kilkenny Court: the right half of the street door, shut. The painting has it open, so this lies
over it until the key has turned. It is the left half of the same door, mirrored."""
from PIL import Image, ImageEnhance
im = Image.open('assets/kilkenny-street.webp').convert('RGB')
X, Y, W, H = 684, 424, 65, 170           # the opening, in the picture's own pixels
leaf = im.crop((613, Y, 684, Y + H))
# one lock plate is enough: cover it with the wood above it
wood = leaf.crop((62, 50, 71, 76))
leaf.paste(wood, (62, 80))
leaf = leaf.transpose(Image.FLIP_LEFT_RIGHT).resize((W, H), Image.LANCZOS)
leaf = ImageEnhance.Brightness(leaf).enhance(0.9)
for y in range(H):                        # the line where the two halves meet
    for x, k in ((0, 0.25), (1, 0.6)):
        leaf.putpixel((x, y), tuple(int(c * k) for c in leaf.getpixel((x, y))))
leaf.save('assets/prop-kilkenny-door-shut.png', optimize=True)
