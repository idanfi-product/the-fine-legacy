#!/usr/bin/env python3
"""A piece of music for each place, in the manner of the place. The family tune (make-theme.py) turns up in most of them.
Usage: make-place-music.py [name ...]   Writes assets/music/<name>.mp3; the printed loop lengths belong in SCORE in index.html.
All of it is written here and played by the simple instruments below. Needs numpy and ffmpeg."""
import os, subprocess, sys, tempfile, wave
import numpy as np
SR, OVER = 44100, .5
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
line = lambda t, *xy: np.interp(t, xy[::2], xy[1::2])

class Band:
    def __init__(self, bars, bpm, seed, per=4, swing=.5):
        self.beat = 60 / bpm; self.per = per; self.swing = swing
        self.n = int(round(bars * per * self.beat * SR)); self.rng = np.random.default_rng(seed)
        self.mix, self.wet = np.zeros((self.n, 2)), np.zeros((self.n, 2))
    def at(self, bar, q):                               # seconds; the off-beats lean later when it swings
        whole = int(np.floor(q + 1e-9)); f = q - whole
        return (bar * self.per + whole + (self.swing if abs(f - .5) < 1e-6 else f)) * self.beat
    def put(self, s, at, pan=0., send=.3):
        st = np.stack([s * np.sqrt((1 - pan) / 2), s * np.sqrt((1 + pan) / 2)], 1); i = int(at * SR) % self.n
        while len(st):                                  # what rings past the end comes round to the start
            c = st[:self.n - i]; self.mix[i:i + len(c)] += c; self.wet[i:i + len(c)] += c * send; st = st[len(c):]; i = 0
    # --- things that are struck: (times the note, how loud, how fast it dies)
    def hit(self, m, at, level, parts, pan=0., ring=2., send=.35, trem=0.):
        t = np.arange(int(ring * SR)) / SR; f = hz(m)
        s = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-d * t) for r, a, d in parts if f * r < 16000)
        if trem: s = s * (1 - .35 * (1 + np.sin(2 * np.pi * trem * t)) / 2)
        self.put(level * s * np.minimum(1, t / .002) * np.minimum(1, (ring - t) / .05), at, pan, send)
    def marimba(self, m, at, level, pan=0.): self.hit(m, at, level, [(1, 1, 6), (3.93, .28, 16), (9.2, .1, 34)], pan, .9, .25)
    def mbira(self, m, at, level, pan=0.):
        self.hit(m, at, level, [(1, 1, 3.4), (2, .12, 5), (5.43, .16, 13), (8.9, .05, 22)], pan, 1.6, .3)
        t = np.arange(int(.12 * SR)) / SR; self.put(level * .05 * self.rng.normal(0, 1, len(t)) * np.exp(-30 * t), at, pan, .1)   # the shells' buzz
    def vibes(self, m, at, level, pan=0.): self.hit(m, at, level, [(1, 1, 1.5), (4, .16, 5), (9.6, .04, 14)], pan, 2.8, .45, 5)
    def bells(self, m, at, level, pan=0.): self.hit(m, at, level, [(1, 1, 2.6), (2.01, .4, 4), (4.02, .12, 6), (5.6, .14, 9)], pan, 2.4, .5)
    def handpan(self, m, at, level, pan=0.): self.hit(m, at, level, [(1, 1, 1.7), (2, .5, 2.4), (3, .3, 3), (5.1, .05, 12)], pan, 2.8, .5)
    def rhodes(self, m, at, level, pan=0., ring=2.2): self.hit(m, at, level, [(1, 1, 1.6), (2, .2, 2.6), (3, .1, 4), (14, .03, 20)], pan, ring, .3, 4.4)
    def piano(self, m, at, level, pan=0., ring=3.):
        self.hit(m, at, level, [(k * (1 + .0004 * k * k) ** .5, .9 ** k / k ** 1.15, (.7 + .33 * k) * (hz(m) / 260) ** .35) for k in range(1, 10)], pan, ring, .4)
    # --- strings
    def pluck(self, m, at, level, pan=0., ring=2., soft=.5, damp=.998, drive=0., send=.3):
        f = hz(m); period = int(round(SR / f - .5)); n = int(ring * SR); real = SR / (period + .5)
        x = self.rng.uniform(-1, 1, period)
        for _ in range(int(2 + soft * 6)): x = (x + np.roll(x, 1)) / 2
        x -= x.mean(); x /= np.abs(x).max(); rows = [x]
        for _ in range(int(n * f / real) // period + 2): x = damp * (x + np.roll(x, 1)) / 2; rows.append(x)
        s = np.interp(np.arange(n) * f / real, np.arange(len(rows) * period), np.concatenate(rows))   # exactly in tune
        if drive: s = np.tanh(drive * s) / np.tanh(drive)
        s[:60] *= np.linspace(0, 1, 60); s *= np.minimum(1, (n - np.arange(n)) / (.2 * SR)); self.put(level * s, at, pan, send)
    def oud(self, m, at, level, pan=0., ring=1.3):       # double strings, a hair apart
        self.pluck(m, at, level * .6, pan, ring, .75, .994); self.pluck(m + .07, at + .007, level * .5, pan, ring, .6, .994)
    def bass(self, m, at, length, level):
        t = np.arange(int(length * SR)) / SR; f = hz(m)
        s = (np.sin(2 * np.pi * f * t) + .4 * np.sin(4 * np.pi * f * t) + .15 * np.sin(6 * np.pi * f * t)) * np.exp(-1.8 * t)
        self.put(level * s * np.minimum(1, t / .01) * np.minimum(1, (length - t) / .05), at, 0, .08)
    # --- things that are blown or squeezed
    def blow(self, m, at, length, level, parts, pan=0., breath=.0, vib=(5, .12), scoop=.6, rise=.05, send=.45):
        t = np.arange(int((length + .12) * SR)) / SR
        bend = -scoop * np.exp(-t / .03) + vib[1] * np.sin(2 * np.pi * vib[0] * t) * line(t, .15, 0, .5, 1)
        ph = 2 * np.pi * np.cumsum(hz(m + bend)) / SR; env = line(t, 0, 0, rise, 1, max(rise + .01, length), .8, length + .12, 0)
        s = sum(a * np.sin((k + 1) * ph) for k, a in enumerate(parts) if a and hz(m) * (k + 1) < 15000)
        if breath:
            z = self.rng.normal(0, 1, len(t)); z = np.convolve(z, np.ones(6) / 6, 'same') - np.convolve(z, np.ones(40) / 40, 'same')
            s = s + breath * z * (1 + .6 * np.sin(ph))
        self.put(level * s * env, at, pan, send)
    def whistle(self, m, at, length, level, pan=0.): self.blow(m, at, length, level, [1, .28, .1, .03], pan, .12, (5.6, .16), 1.1, .03)
    def ney(self, m, at, length, level, pan=0.): self.blow(m, at, length, level, [1, .45, .3, .1, .05], pan, .55, (4.6, .22), 1.2, .09, .6)
    def clarinet(self, m, at, length, level, pan=0.): self.blow(m, at, length, level, [1, .05, .5, .04, .26, .03, .12, .02, .05], pan, .04, (5, .1), .7, .04)
    def trumpet(self, m, at, length, level, pan=0.): self.blow(m, at, length, level, [.35, .55, .9, 1, .8, .5, .32, .2, .12, .07], pan, .06, (5.2, .14), .8, .05)
    def organ(self, m, at, length, level, pan=0.): self.blow(m, at, length, level, [1, .5, .35, .3, .08, .12, 0, .1], pan, .05, (6, .03), .15, .02, .3)
    def pad(self, m, at, length, level, pan=0., rise=1.2):
        t = np.arange(int((length + 1.2) * SR)) / SR; env = line(t, 0, 0, rise, 1, length, .9, length + 1.2, 0)
        s = sum(np.sin(2 * np.pi * hz(m + c) * k * t + k + c * 40) / k ** 1.8 for c in (-.06, 0, .05) for k in (1, 2, 3, 4)) / 3
        self.put(level * s * env, at, pan, .6)
    # --- drums
    def noise(self, secs, dull): 
        z = self.rng.normal(0, 1, int(secs * SR)); return z, np.arange(len(z)) / SR, np.convolve(z, np.ones(dull) / dull, 'same')
    def shaker(self, at, level, pan=.35):
        z, t, d = self.noise(.09, 3); self.put(level * (z - d) * np.minimum(1, t / .02) * np.exp(-38 * t), at, pan, .15)
    def jingle(self, at, level, pan=-.3):
        z, t, d = self.noise(.2, 3); self.put(level * ((z - d) * .5 + .3 * np.sin(2 * np.pi * 7300 * t) + .3 * np.sin(2 * np.pi * 9100 * t)) * np.exp(-24 * t), at, pan, .25)
    def brush(self, at, level, long=False):
        z, t, d = self.noise(.34 if long else .12, 4); e = np.sin(np.pi * t / t[-1]) if long else np.exp(-26 * t); self.put(level * (z - d) * e, at, .2, .2)
    def doum(self, at, level, f=72): 
        t = np.arange(int(.45 * SR)) / SR; self.put(level * np.sin(2 * np.pi * (f * t + 1.4 * (1 - np.exp(-28 * t)))) * np.exp(-9 * t) * np.minimum(1, t / .002), at, 0, .25)
    def tek(self, at, level, f=640):
        z, t, d = self.noise(.12, 3); self.put(level * (.5 * (z - d) * np.exp(-70 * t) + .6 * np.sin(2 * np.pi * f * t) * np.exp(-42 * t) + .3 * np.sin(2 * np.pi * f * 1.9 * t) * np.exp(-60 * t)), at, .15, .3)
    def snare(self, at, level):
        z, t, d = self.noise(.2, 3); self.put(level * (.8 * d * np.exp(-20 * t) + .5 * np.sin(2 * np.pi * 190 * t) * np.exp(-30 * t)), at, .05, .2)
    # --- a melody: bars of (note, beats), 0 is a rest
    def sing(self, bars, play, first=0):
        for i, bar in enumerate(bars):
            q = 0
            for m, b in bar:
                if m: play(m, self.at(first + i, q), b * self.beat)
                q += b
            assert abs(q - self.per) < 1e-6 or not bar, (i, q)
    def save(self, name, room=2., rms=.105):
        t = np.arange(int(room * SR)) / SR; out = self.mix.copy()
        for c in (0, 1):
            r = self.rng.normal(0, 1, len(t)) * np.exp(-3.6 * t); r = np.convolve(r, np.ones(9) / 9, 'same'); r /= np.sqrt((r ** 2).sum())
            out[:, c] += .8 * np.fft.irfft(np.fft.rfft(self.wet[:, c]) * np.fft.rfft(r, self.n), self.n)
        out *= rms / np.sqrt((out ** 2).mean()); peak = np.abs(out).max(); out = np.where(np.abs(out) > .5, np.sign(out) * (.5 + .4 * np.tanh((np.abs(out) - .5) / .4)), out)
        out = np.concatenate([out, out[:int(OVER * SR)]])
        with tempfile.TemporaryDirectory() as d:
            w = wave.open(d + '/t.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes()); w.close()
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', d + '/t.wav', '-b:a', '96k', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'music', name + '.mp3')], check=True)
        print(f'{name}: loop {self.n / SR:.4f}, peak before softening {peak:.2f}', flush=True)

# The family tune, in D minor and turned to F major
VERSE = [[(65, 1), (62, 1), (65, 1), (69, .5), (67, .5)], [(65, .5), (64, .5), (62, 2), (60, 1)], [(65, 2), (67, 1), (72, .5), (70, .5)], [(69, 3), (0, 1)]]
REFRAIN = [[(74, 1.5), (72, .5), (70, 1), (69, 1)], [(70, 3), (69, .5), (70, .5)], [(72, 1.5), (70, .5), (69, 1), (76, 1)], [(74, 3), (0, 1)]]
VERSE_F = [[(69, 1), (65, 1), (69, 1), (72, .5), (70, .5)], [(69, .5), (67, .5), (65, 2), (64, 1)], [(69, 2), (70, 1), (76, .5), (74, .5)], [(72, 3), (0, 1)]]
REFRAIN_F = [[(77, 1.5), (76, .5), (74, 1), (72, 1)], [(74, 3), (72, .5), (74, .5)], [(76, 1.5), (74, .5), (72, 1), (79, 1)], [(77, 3), (0, 1)]]
UNDER = [(50, 57, 65), (50, 57, 62), (41, 57, 60), (41, 60, 65), (43, 58, 62), (43, 58, 67), (45, 57, 61), (50, 57, 65)]
hijaz = lambda bars: [[({4: 3, 5: 6}.get(m % 12, m % 12) + m // 12 * 12 if m else 0, b) for m, b in bar] for bar in bars]
up = lambda bars, k: [[(m and m + k, b) for m, b in bar] for bar in bars]

def joburg():
    """Kwela, as on a Johannesburg street corner: pennywhistle over marimbas, a skipping guitar and a round bass."""
    p = Band(20, 112, 3, swing=.6); ch = {'F': (41, 60, 65, 69), 'Bb': (46, 62, 65, 70), 'C': (48, 60, 64, 67)}; order = ['F', 'Bb', 'F', 'C']
    riff = [[(84, .5), (86, .5), (89, 1), (86, .5), (84, .5), (81, 1)], [(82, .5), (86, .5), (89, 1.5), (86, .5), (82, 1)], [(84, .5), (89, .5), (88, .5), (89, .5), (84, 1), (81, 1)], [(79, .5), (84, .5), (88, 1), (84, 2)]]
    for i in range(20):
        a, *n = ch[order[i % 4]]
        for q, m, l in ((0, a, .9), (1.5, a, .5), (2, a + 7 if a < 46 else a - 5, .9), (3, a + 4 if a != 46 else a - 2, .45), (3.5, a + 2 if a == 41 else a - 1, .4)): p.bass(m if m < 50 else m - 12, p.at(i, q), l * p.beat, .3)
        for q, k in ((0, 0), (.5, 2), (1, 1), (1.5, 2), (2, 0), (2.5, 2), (3, 1), (3.5, 2)): p.marimba(n[k], p.at(i, q), .13 if q % 1 else .17, -.35)
        for q, k in ((.5, 1), (1.5, 2), (2.5, 1), (3.5, 2)): p.marimba(n[k] + 12, p.at(i, q), .07, .4)
        for q in (.5, 1.5, 2.5, 3.5):
            for m in n: p.pluck(m + 12, p.at(i, q), .045, .25, .22, .1)
        for q in np.arange(0, 4, .5): p.shaker(p.at(i, q), .05 if q % 1 else .03)
        p.doum(p.at(i, 0), .22, 58); p.doum(p.at(i, 2), .16, 58); p.tek(p.at(i, 1), .05, 420); p.tek(p.at(i, 3), .05, 420)
    w = lambda m, at, l: p.whistle(m, at, l * .85, .1, .1)
    p.sing(riff * 2, w, 4); p.sing(up(REFRAIN_F, 12), w, 12)
    p.sing(riff, lambda m, at, l: (p.whistle(m, at, l * .85, .09, .1), p.whistle(m - (3 if m in (84, 89, 79) else 4), at, l * .85, .05, -.3)), 16); p.save('joburg', 1.4)

def farm():
    """The farm outside the city: two mbiras weaving, a gourd shaker, and long quiet notes underneath."""
    p = Band(16, 78, 5, swing=.6667); T = 1 / 3
    cyc = [(53, 60, 65, 69), (50, 57, 65, 69), (46, 58, 65, 74), (48, 60, 64, 72)]
    for i in range(16):
        c = cyc[i % 4]
        for k in range(12):
            q = k * T; t = p.at(i, 0) + q * p.beat + p.rng.uniform(0, .006)
            p.mbira(c[(0, 2, 1, 3, 1, 2, 0, 3, 1, 2, 1, 3)[k]], t, .15 if k % 3 == 0 else .1, -.3)
            if i % 8 >= 2 and k % 3 == 1: p.mbira(c[(k // 3 + 1) % 4] + 12, t, .055, .4)
            p.shaker(t, .035 if k % 3 == 0 else .014)
        p.pad(c[0] - 12 if c[0] > 48 else c[0], p.at(i, 0), 3.8 * p.beat, .07); p.pad(c[1], p.at(i, 0), 3.8 * p.beat, .025, .3)
        p.doum(p.at(i, 0), .13, 52)
    p.sing(VERSE_F + REFRAIN_F, lambda m, at, l: (p.mbira(m + 12, at, .15, .15), p.whistle(m, at, l * .9, .022, .1)), 4); p.save('farm', 1.8)

def london():
    """Fog, gas lamps and old paper: a piano on its own, a little held string, now and then a glass bell."""
    p = Band(16, 66, 8)
    for i, c in enumerate(UNDER * 2):
        a, b, d = c
        for q, m in ((0, a - 12 if a > 43 else a), (.5, a), (1, b), (1.5, d), (2, b), (2.5, d), (3, b), (3.5, a)): p.piano(m, p.at(i, q) + p.rng.uniform(0, .012), .1 if q else .16, -.2)
        p.pad(b, p.at(i, 0), 3.7 * p.beat, .03, .4); p.pad(d - 12, p.at(i, 0), 3.7 * p.beat, .03, -.4)
        if i % 4 == 3: p.bells(86 if i % 8 == 3 else 93, p.at(i, 2.5), .035, .5); p.bells(81, p.at(i, 3), .03, -.5)
    p.sing(VERSE + REFRAIN, lambda m, at, l: p.piano(m + 12, at, .2, .15)); p.sing(VERSE + up(REFRAIN, -12), lambda m, at, l: (p.piano(m, at, .19, .1), p.piano(m + 12, at, .06, .1)), 8); p.save('london', 2.6)

def egypt():
    """Cairo rhythm (maqsum) on a goblet drum, an oud, and a reed flute that bends the family tune into Hijaz."""
    p = Band(20, 98, 13)
    riff = [[(50, .5), (57, .5), (62, .5), (63, .5), (66, 1), (63, .5), (62, .5)], [(67, .5), (66, .5), (63, .5), (62, .5), (60, .5), (62, 1.5)], [(66, .5), (67, .5), (69, 1), (70, .5), (69, .5), (67, .5), (66, .5)], [(67, .5), (66, .5), (63, .5), (66, .5), (62, 2)]]
    for i in range(20):
        for q, low, l in ((0, 1, .34), (.5, 0, .13), (1.5, 0, .13), (2, 1, .28), (3, 0, .15)): (p.doum if low else p.tek)(p.at(i, q), l)
        for q in (1, 2.5, 3.5, 3.75): p.tek(p.at(i, q), .035, 820)
        for q in (0, 1, 2, 3): p.jingle(p.at(i, q) + .5 * p.beat, .03)
        p.pad(38, p.at(i, 0), 3.9 * p.beat, .08); p.pad(45, p.at(i, 0), 3.9 * p.beat, .035, .2)
    o = lambda lv: lambda m, at, l: (p.oud(m, at, lv, -.25), l >= p.beat and p.oud(m, at + .5 * l, lv * .5, -.25, .8))
    p.sing(riff, o(.32)); p.sing(riff * 2, o(.15), 4); p.sing(riff * 2, o(.32), 12)
    def n(m, at, l): p.ney(m + 1, at, .07, .05, .2); p.ney(m, at + .06, l * .92 - .06, .12, .2)
    p.sing(hijaz(VERSE + REFRAIN), lambda m, at, l: n(m + 12, at, l), 4); p.sing([[], [], hijaz(REFRAIN)[2], hijaz(REFRAIN)[3]], lambda m, at, l: n(m, at, l), 16); p.save('egypt', 1.8)

def amsterdam():
    """A street organ on a canal bridge, in waltz time, with a clock shop's bells answering."""
    p = Band(32, 138, 17, per=3)
    tune = [[(69, 1), (65, 1), (69, 1)], [(72, 1), (70, 1), (67, 1)], [(69, .5), (67, .5), (65, 2)], [(64, 3)], [(69, 2), (69, 1)], [(70, 1), (74, 1), (70, 1)], [(72, 2), (76, 1)], [(72, 3)],
            [(77, 1.5), (76, .5), (74, 1)], [(72, 1), (69, 2)], [(74, 2), (72, .5), (74, .5)], [(72, 3)], [(76, 1.5), (74, .5), (72, 1)], [(79, 1), (76, 1), (74, 1)], [(77, 2), (72, 1)], [(77, 2), (0, 1)]]
    ch = dict(F=(41, 57, 60, 65), Bb=(46, 58, 62, 65), C=(48, 58, 60, 64)); plan = 'F C F C F Bb C F Bb F Bb F C C F F'.split()
    for i in range(32):
        a, *n = ch[plan[i % 16]]; low = a if i % 2 == 0 or a != 41 else 48
        p.organ(low, p.at(i, 0), .7 * p.beat, .16, -.3); p.organ(low - 12 if low > 43 else low, p.at(i, 0), .7 * p.beat, .1, -.3)
        for q in (1, 2):
            for m in n: p.organ(m, p.at(i, q), .4 * p.beat, .05, .3)
        p.doum(p.at(i, 0), .12, 64)
        for q in (1, 2): p.jingle(p.at(i, q), .022, .3)
    v = lambda m, at, l: (p.organ(m + 12, at, l * .88, .085, .05), p.organ(m, at, l * .88, .05, .05))
    p.sing(tune, v); p.sing(tune, lambda m, at, l: (p.bells(m + 12, at, .13, .2), p.organ(m, at, l * .88, .04, -.1)), 16)
    for i in range(16, 32):
        a, *n = ch[plan[i % 16]]
        for q, k in ((.5, 0), (1.5, 1), (2.5, 2)): p.bells(n[k] + 24, p.at(i, q), .03, .5)
    p.save('amsterdam', 1.5)

def souterrain():
    """A teenager's room under the street, 1990-something: a clean electric guitar, then the band next door joins in."""
    p = Band(16, 86, 19); ch = [(38, 50, 57, 62, 65), (41, 53, 57, 60, 65), (36, 48, 55, 60, 64), (43, 50, 58, 62, 67)]
    for i in range(16):
        a, *n = ch[i % 4]; loud = i >= 8
        for q, k in zip(np.arange(0, 4, .5), (0, 1, 2, 3, 2, 1, 3, 2)):
            for d, pan in ((0, -.4), (.018, .4)): p.pluck(n[k] + (.05 if d else 0), p.at(i, q) + d, .15, pan, 1.8, .4, .9985, 1.4)
        p.bass(a, p.at(i, 0), 1.9 * p.beat, .26); p.bass(a, p.at(i, 2.5), 1.4 * p.beat, .2)
        if i >= 4:
            p.doum(p.at(i, 0), .24, 55); p.doum(p.at(i, 2.5), .2, 55); p.snare(p.at(i, 1), .16); p.snare(p.at(i, 3), .16)
            for q in np.arange(0, 4, .5): p.brush(p.at(i, q), .03)
        if loud:
            for q in (0, 1.5, 2.5):
                for m in (a + 12, a + 19, a + 24): p.pluck(m, p.at(i, q), .045, -.15, 1.3 * p.beat, .5, .999, 14)
    lead = lambda m, at, l: p.pluck(m + 12, at, .16, .15, max(.6, l + .4), .3, .9992, 3)
    p.sing([[(65, 1), (62, 1), (65, 1), (69, .5), (67, .5)], [(65, 1), (64, .5), (60, 2.5)], [(64, 1), (67, 1), (72, 1), (70, 1)], [(70, .5), (69, .5), (67, 3)]] * 2, lead, 8); p.save('souterrain', 1.6)

def newyork():
    """After midnight: walking bass, brushes, an electric piano, a muted trumpet, then the vibraphone takes a turn."""
    p = Band(16, 88, 21, swing=.66)
    ch = [(38, (60, 65, 69)), (38, (60, 64, 69)), (43, (58, 65, 69)), (36, (58, 64, 69)), (41, (57, 64, 67)), (46, (57, 62, 65)), (40, (58, 62, 67)), (38, (60, 65, 69))]
    walk = [(38, 41, 45, 44), (38, 36, 41, 42), (43, 46, 50, 47), (48, 46, 43, 42), (41, 45, 48, 47), (46, 45, 43, 41), (40, 46, 45, 49), (50, 45, 41, 39)]
    for i in range(16):
        j = i % 8
        for q, m in enumerate(walk[j]): p.bass(m, p.at(i, q) + .008, .95 * p.beat, .32)
        for q in ((0, 1.5) if i % 2 else (.5, 2.5)):
            for m in (ch[j][1] if not (j == 6 and q > 1) else (61, 67, 70)): p.rhodes(m, p.at(i, q), .055, -.3, 1.6)
        for q in (0, 1, 1.5, 2, 3, 3.5): p.brush(p.at(i, q), .035 if q % 2 == 1 else .02)
        for q in (0, 2): p.brush(p.at(i, q), .016, True)
        p.doum(p.at(i, 0), .07, 55)
    head = [[(65, 1), (62, 1), (65, 1), (69, .5), (67, .5)], [(65, .5), (64, .5), (62, 3)], [(0, 1), (70, 1), (69, .5), (67, .5), (65, 1)], [(64, 1.5), (67, .5), (70, 2)], [(69, 2), (72, 1), (76, 1)], [(74, 3), (72, 1)], [(70, 1), (67, 1), (69, .5), (67, .5), (64, .5), (61, .5)], [(62, 3), (0, 1)]]
    solo = [[(0, .5), (69, .5), (72, .5), (74, .5), (77, 1), (76, .5), (74, .5)], [(72, .5), (69, .5), (65, 1), (0, 2)], [(0, .5), (70, .5), (74, .5), (77, .5), (76, .5), (74, .5), (70, 1)], [(72, .5), (76, .5), (79, 1), (74, 2)], [(0, 1), (81, 1), (79, .5), (76, .5), (72, 1)], [(77, 1.5), (74, .5), (70, 2)], [(0, .5), (74, .5), (70, .5), (67, .5), (73, .5), (69, .5), (64, 1)], [(65, 1), (62, 3)]]
    p.sing(head, lambda m, at, l: p.trumpet(m, at + .02, l * .9, .035, .2)); p.sing(solo, lambda m, at, l: p.vibes(m, at, .13, .25), 8); p.save('newyork', 1.6)

def autumn():
    """New England and Scarsdale in October: fingerpicked guitar and a parlour piano, the tune in its kindest key."""
    p = Band(16, 80, 25); ch = dict(F=(41, 57, 60, 65), Bb=(46, 58, 62, 65), C=(48, 55, 60, 64), Dm=(50, 57, 62, 65)); plan = 'F Dm Bb C F Dm Bb C Bb Bb C F Bb Bb C F'.split()
    for i in range(16):
        a, *n = ch[plan[i]]
        for q, m in ((0, a), (.5, n[1]), (1, n[2]), (1.5, n[0]), (2, a + 7 if a < 46 else a - 5), (2.5, n[1]), (3, n[2]), (3.5, n[0])): p.pluck(m, p.at(i, q) + p.rng.uniform(0, .008), .2 if q in (0, 2) else .13, -.3, 2, .45)
        p.pad(n[0], p.at(i, 0), 3.8 * p.beat, .025, .4)
    p.sing(VERSE_F, lambda m, at, l: p.piano(m, at, .2, .2), 4); p.sing(REFRAIN_F, lambda m, at, l: p.piano(m, at, .2, .2), 8)
    p.sing(REFRAIN_F, lambda m, at, l: (p.piano(m, at, .17, .2), p.piano(m - (8 if m in (77, 72) else 9), at, .09, .1), p.clarinet(m - 12, at, l * .92, .035, -.1)), 12); p.save('autumn', 2)

def jerusalem():
    """Evening on old stone: an oud thinking aloud, a zither's falling strings, a slow frame drum."""
    p = Band(16, 72, 27); bass = [38, 38, 41, 45, 43, 43, 45, 38]
    for i in range(16):
        p.pad(bass[i % 8], p.at(i, 0), 3.8 * p.beat, .09); p.pad(bass[i % 8] + 7 if bass[i % 8] != 45 else 49, p.at(i, 0), 3.8 * p.beat, .03, .3)
        p.doum(p.at(i, 0), .26, 62); p.doum(p.at(i, 2.5), .13, 62); p.tek(p.at(i, 1.5), .035, 380); p.tek(p.at(i, 3), .045, 380)
        if i % 4 == 3:
            for k, m in enumerate((86, 85, 82, 81, 79, 77, 76, 74)): p.pluck(m, p.at(i, 1) + k * .14, .1 - k * .005, .35, 1.2, .1)
    harm = lambda bars: [[(m + 1 if m % 12 == 0 and m else m, b) for m, b in bar] for bar in bars]
    def oud(m, at, l):
        p.oud(m, at, .36, -.15, 1.8)
        if l > p.beat * 1.4: p.oud(m + 1, at + l * .5, .12, -.15, .3); p.oud(m, at + l * .5 + .09, .2, -.15, 1.2)
    p.sing(VERSE + harm(REFRAIN), lambda m, at, l: oud(m - 12, at, l)); p.sing(VERSE + harm(REFRAIN), lambda m, at, l: (oud(m - 12, at, l), p.pluck(m + 12, at + .02, .1, .35, 1.4, .1), l > p.beat * 1.4 and p.ney(m, at, l * .9, .05, .1)), 8); p.save('jerusalem', 2.8)

def rishpon():
    """An orange grove and somebody mending things: guitar, tambourine and a clarinet that would like to dance."""
    p = Band(16, 112, 29); ch = dict(Dm=(50, 57, 62, 65), Gm=(43, 58, 62, 67), F=(41, 57, 60, 65), C=(48, 55, 60, 64), A=(45, 57, 61, 64)); plan = 'Dm Dm F F Gm Gm A Dm'.split() * 2
    for i, c in enumerate(plan):
        a, *n = ch[c]
        for q in (0, 2): p.bass((a if q == 0 or a < 45 else a - 5), p.at(i, q), .9 * p.beat, .26); p.doum(p.at(i, q), .13, 60)
        for q, l in ((.5, .07), (1, .12), (1.5, .07), (2.5, .07), (3, .12), (3.5, .07)):
            for k, m in enumerate(n): p.pluck(m + (12 if m < 60 else 0), p.at(i, q) + k * .007, l, -.3, .5, .3)
        for q in np.arange(0, 4, .5): p.jingle(p.at(i, q), .035 if q % 2 == 1 else .014, .35)
    def cl(m, at, l): p.clarinet(m + 1, at, .05, .04, .1); p.clarinet(m, at + .045, l * .88 - .045, .11, .1)
    p.sing(VERSE + REFRAIN, cl); p.sing(up(VERSE, 12) + REFRAIN, lambda m, at, l: (cl(m, at, l), p.whistle(m - (3 if m % 12 in (5, 0, 10) else 4), at, l * .85, .03, -.3)), 8); p.save('rishpon', 1.5)

def eilat():
    """The Red Sea in the afternoon: a steel drum played with fingertips, a low flute, and slow waves."""
    p = Band(12, 74, 31); pat = [(50, 57, 62, 65), (50, 57, 60, 65), (46, 58, 62, 65), (45, 57, 60, 64)]
    for i in range(12):
        c = pat[i % 4]
        for q, k in ((0, 0), (.5, 1), (1, 2), (1.5, 3), (2.5, 1), (3, 3), (3.5, 2)): p.handpan(c[k], p.at(i, q) + p.rng.uniform(0, .01), .2 if q == 0 else .12, -.2 + .1 * k)
        p.pad(c[0] - 12, p.at(i, 0), 3.8 * p.beat, .06)
    for w in np.arange(0, p.n / SR - .1, p.n / SR / 7):
        z = p.rng.normal(0, 1, int(6.5 * SR)); z = np.convolve(z, np.ones(14) / 14, 'same'); t = np.arange(len(z)) / SR; p.put(.05 * z * np.sin(np.pi * t / 6.5) ** 2, w, .5 * np.sin(w), .1)
    p.sing(VERSE + REFRAIN, lambda m, at, l: p.blow(m, at, l * .93, .1, [1, .22, .1, .03], .15, .2, (4.8, .14), .7, .08, .6), 4); p.save('eilat', 2.6)

def stars():
    """The observatory: very little, very high, and a long way apart."""
    p = Band(12, 58, 33); ch = [(38, 57, 65, 72), (46, 58, 65, 74), (41, 60, 65, 76), (45, 57, 64, 72)]
    for i in range(12):
        a, *n = ch[i % 4]
        for m, pan in zip((a, *n), (0, -.4, .4, .1)): p.pad(m, p.at(i, 0), 3.9 * p.beat, .06 if m == a else .035, pan, 2)
        for q in (.5, 1.5, 2.25, 3.25): p.bells(int(p.rng.choice((81, 84, 86, 89, 93))), p.at(i, 0) + q * p.beat, .035, p.rng.uniform(-.7, .7))
    p.sing([bar for bar in VERSE + REFRAIN], lambda m, at, l: p.vibes(m + 12, at, .13, .1), 4); p.save('stars', 3)

ALL = {f.__name__: f for f in (joburg, farm, london, egypt, amsterdam, souterrain, newyork, autumn, jerusalem, rishpon, eilat, stars)}
if __name__ == '__main__':
    for name in sys.argv[1:] or ALL: ALL[name]()
