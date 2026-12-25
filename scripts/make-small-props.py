#!/usr/bin/env python3
"""Small painted things for the rooms: the two old keys, taken from their pictures in the
bag and lit like the room they lie in, and the pull cord of the studio's striplight.
Two picture pixels are one room unit, as on the canvas."""
from PIL import Image, ImageEnhance
import numpy as np

def key(name, out, width, light, tint, colour):
    im = Image.open(f'assets/icons/{name}.png').convert('RGBA'); im = im.crop(im.getbbox())
    a = np.asarray(im).astype(float); a[..., :3] *= a[..., 3:] / 255          # no dark or light fringe
    h = round(width * im.height / im.width)
    chan = [np.asarray(Image.fromarray(a[..., c].astype('float32')).resize((width, h), Image.BOX)) for c in range(4)]
    alpha = chan[3] / 255; rgb = np.stack(chan[:3], -1) / np.maximum(alpha, .01)[..., None]
    grey = rgb.mean(-1, keepdims=True); rgb = (grey + (rgb - grey) * colour) * light * np.array(tint)
    solid = alpha > .42
    rgb = np.clip(np.round(rgb / 12) * 12, 0, 255)
    pic = np.zeros((h + 2, width + 2, 4), 'uint8')
    pic[1:-1, 1:-1][solid] = np.dstack([rgb, np.full((h, width), 255)])[solid].astype('uint8')
    s = pic[..., 3] > 0; near = np.zeros_like(s)
    near[1:] |= s[:-1]; near[:-1] |= s[1:]; near[:, 1:] |= s[:, :-1]; near[:, :-1] |= s[:, 1:]
    pic[near & ~s] = (22, 15, 12, 255)
    Image.fromarray(pic).save(f'assets/prop-{out}.png'); print(out, pic.shape[1] / 2, pic.shape[0] / 2)

key('souterrainKey', 'cat-key', 46, .86, (1, .95, .88), .72)
key('hoistKey', 'mask-key', 23, .78, (1, .96, .9), .8)

# The cord: twisted cotton gone grey with dust, a knot, and a turned wooden pull with a brass cap.
W, H, C = 14, 226, 6
p = np.zeros((H, W, 4), 'uint8')
def dot(x, y, c): p[y, x] = (*bytes.fromhex(c), 255)
END = 200
for y in range(END):
    s = 1 if 150 < y < 176 else 0                 # it hangs a little crooked above the knot
    t = y % 4
    dot(C + s, y, 'a59a83' if t < 2 else '91866f'); dot(C + 1 + s, y, '7a705b' if t < 2 else '675d4a')
    if y > 40: dot(C + 2 + s, y, '2b2119')        # its dark side, against the white wall
for dy, row in enumerate(['.kkkk.', 'kbcddk', 'kcddek', '.kkkk.']):
    for x, ch in enumerate(row):
        if ch != '.': dot(C - 2 + x, 176 + dy, {'k': '231a14', 'b': 'c9b88f', 'c': 'a08e67', 'd': '7a6848', 'e': '55452f'}[ch])
pull = ['...kkkk...', '..kyYok...', '..kYook...', '.kkkkkkk..', '.kLlmmdk..', 'kLlmmmddk.', 'kLlmmmddk.', 'kLlmmmddk.', 'klmmmdddk.', '.klmmddk..',
        '.klmmddk..', '..kmmdk...', '..kmddk...', '.klmmddk..', 'kLlmmmddk.', 'kLlmmmddk.', 'klmmmdddk.', 'klmmmdddk.', '.kmmdddk..', '..kkkkk...']
tone = {'k': '1d130d', 'y': 'f0d48a', 'Y': 'c79a45', 'o': '80592a', 'L': 'd9a873', 'l': 'b98250', 'm': '94603a', 'd': '643d25'}
for y, row in enumerate(pull):
    for x, ch in enumerate(row):
        if ch != '.': dot(C - 4 + x + 1, END + y, tone[ch])
Image.fromarray(p).save('assets/prop-light-pull.png')
