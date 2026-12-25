#!/usr/bin/env python3
"""Quiet music for the rooms, built from the theme's tune (see make-theme.py).
Writes assets/music/<name>.mp3. Each piece is a seamless loop: what rings past the end is folded
back to the start, and a short piece of the start is repeated at the end for the player to loop inside.
Needs numpy and ffmpeg. The printed lengths belong in SCORE in index.html."""
import os, subprocess, sys, tempfile, wave
import numpy as np
SR, OVER = 44100, .5
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

class Piece:
    def __init__(self, seconds, seed):
        self.n = int(round(seconds * SR)); self.rng = np.random.default_rng(seed)
        self.mix, self.wet = np.zeros((self.n, 2)), np.zeros((self.n, 2))
    def put(self, s, at, pan=0., send=.3):
        i = (int(at * SR) + np.arange(len(s))) % self.n
        st = np.stack([s * np.sqrt((1 - pan) / 2), s * np.sqrt((1 + pan) / 2)], 1)
        np.add.at(self.mix, i, st); np.add.at(self.wet, i, st * send)
    def accordion(self, m, at, length, level, pan=0.):
        t = np.arange(int((length + .25) * SR)) / SR
        reeds = [1, .55, .4, .22, .16, .1, .07, .04]
        swell = np.interp(t, [0, .18, length * .5, length, length + .25], [0, .75, 1, .7, 0])
        s = sum(w * np.sin(2 * np.pi * hz(m) * 2 ** (c / 1200) * (k + 1) * t + k)
                for c in (-6, 5) for k, w in enumerate(reeds)) / 2
        self.put(level * s * swell, at, pan, .5)
    def pluck(self, m, at, level, pan=0., ring=2.2, soft=.5):
        """A plucked string: noise going round a short delay that dulls it each time."""
        period = int(round(SR / hz(m) - .5)); n = int(ring * SR)
        x = self.rng.uniform(-1, 1, period)
        for _ in range(int(2 + soft * 6)): x = (x + np.roll(x, 1)) / 2
        x -= x.mean(); x /= np.abs(x).max()
        rows = [x]
        for _ in range(n // period): x = .998 * (x + np.roll(x, 1)) / 2; rows.append(x)
        s = np.concatenate(rows)[:n]; s *= np.minimum(1, (n - np.arange(n)) / (.3 * SR))
        s[:60] *= np.linspace(0, 1, 60)
        self.put(level * s, at, pan, .3)
    def shaker(self, at, level):
        t = np.arange(int(.09 * SR)) / SR
        s = np.diff(self.rng.normal(0, 1, len(t) + 1)) * np.minimum(1, t / .02) * np.exp(-38 * t)
        self.put(level * s, at, .35, .15)
    def drum(self, at, level, low=False):
        t = np.arange(int((.3 if low else .12) * SR)) / SR
        if low: s = np.sin(2 * np.pi * (62 * t + 1.6 * (1 - np.exp(-30 * t)))) * np.exp(-13 * t)
        else:
            s = np.convolve(self.rng.normal(0, 1, len(t)), np.ones(4) / 4, 'same') * np.exp(-34 * t) + .4 * np.sin(2 * np.pi * 185 * t) * np.exp(-45 * t)
        self.put(level * s * np.minimum(1, t / .002), at, 0 if low else .12, .2)
    def bass(self, m, at, length, level):
        t = np.arange(int(length * SR)) / SR
        s = (np.sin(2 * np.pi * hz(m) * t) + .35 * np.sin(4 * np.pi * hz(m) * t)) * np.exp(-1.7 * t)
        self.put(level * s * np.minimum(1, t / .012) * np.minimum(1, (length - t) / .06), at, 0, .08)
    def save(self, name, room=2.2, gain=.6):
        t = np.arange(int(room * SR)) / SR; out = self.mix.copy()
        for c in (0, 1):                                  # the hall wraps round as well
            r = self.rng.normal(0, 1, len(t)) * np.exp(-3.4 * t); r = np.convolve(r, np.ones(9) / 9, 'same'); r /= np.sqrt((r ** 2).sum())
            out[:, c] += .8 * np.fft.irfft(np.fft.rfft(self.wet[:, c]) * np.fft.rfft(r, self.n), self.n)
        out *= gain / np.abs(out).max(); out = np.concatenate([out, out[:int(OVER * SR)]])
        with tempfile.TemporaryDirectory() as d:
            w = wave.open(d + '/t.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
            w.writeframes((out * 32767).astype('<i2').tobytes()); w.close()
            dest = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'music', name + '.mp3')
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', d + '/t.wav', '-b:a', '112k', dest], check=True)
        print(name, 'loop', round(self.n / SR, 4), 's, rms', round(float(np.sqrt((out ** 2).mean())), 3))

def home():
    """Ma'ayan Baruch: one accordion, slow, with room to breathe. The marching tune remembered, not marched."""
    beat = 60 / 63
    verse = [[(65, 1), (62, 1), (65, 1), (69, .5), (67, .5)], [(65, .5), (64, .5), (62, 2), (60, 1)],
             [(65, 2), (67, 1), (72, .5), (70, .5)], [(69, 3), (0, 1)]]
    refrain = [[(74, 1.5), (72, .5), (70, 1), (69, 1)], [(70, 3), (69, .5), (70, .5)], [(72, 1.5), (70, .5), (69, 1), (76, 1)], [(74, 3), (0, 1)]]
    tune = verse + refrain + verse + [[(m and m - 12, b) for m, b in bar] for bar in refrain]   # the last time, far down
    under = ([(50, 57, 65), (50, 57, 62), (41, 57, 60), (41, 60, 65)] + [(43, 58, 62), (43, 58, 67), (45, 57, 60), (50, 57, 65)]) * 2
    p = Piece(64 * beat, 7)
    for i, bar in enumerate(tune):
        at = i * 4
        for m, b in bar:
            if m: p.accordion(m, at * beat, b * beat * .96, .16, -.08)
            at += b
        for k, m in enumerate(under[i]): p.accordion(m, (i * 4 + k * .12) * beat, 3.7 * beat, .05 if k else .075, .25)
    p.save('home')

def joburg():
    """Johannesburg and the farm: the same tune turned to F major, on two guitars, with a sway."""
    beat = 60 / 92; swing = lambda b: (int(b) + (.62 if b % 1 else 0)) * beat
    chords = {'F': (41, (57, 60, 65)), 'Bb': (46, (58, 62, 65)), 'C': (48, (55, 60, 64)), 'Dm': (50, (57, 62, 65))}
    plan = (['F', 'Bb', 'F', 'C'] + ['F', 'F', 'F', 'C'] + ['Bb', 'Bb', 'C', 'F']) * 2
    verse = [[(69, 1), (65, 1), (69, 1), (72, .5), (70, .5)], [(69, .5), (67, .5), (65, 2), (64, .5), (64, .5)],
             [(69, 1), (69, 1), (70, 1), (76, .5), (74, .5)], [(72, 3), (0, 1)]]
    refrain = [[(77, 1.5), (76, .5), (74, 1), (72, 1)], [(74, 1), (74, 2), (72, .5), (74, .5)],
               [(76, 1.5), (74, .5), (72, 1), (79, 1)], [(77, 3), (0, 1)]]
    tune = ([[]] * 4 + verse + refrain) * 2
    p = Piece(len(plan) * 4 * beat, 11)
    for i, name in enumerate(plan):
        low, notes = chords[name]; at = i * 4
        p.bass(low - 12 if low > 47 else low, at * beat, 1.4 * beat, .3); p.bass((low + 7) - 12, (at + 2) * beat, 1.2 * beat, .22)
        for q, k in ((.5, 1), (1, 2), (1.5, 0), (2.5, 1), (3, 2), (3.5, 1)):
            p.pluck(notes[k], swing(at + q) + p.rng.uniform(0, .008), .13, .3, 1.4, .7)
        for q in np.arange(0, 4, .5): p.shaker(swing(at + q), .035 if q % 1 else .018)
        for m, length in tune[i]:
            if m:
                p.pluck(m, swing(at), .27, -.2, max(1.2, length * beat + .5), .35)
                if length >= 1: p.pluck(m - (8 if m in (65, 70, 72, 77) else 9), swing(at) + .012, .1, -.3, 1.4, .6)
            at += length
    p.save('joburg')
    assert all(sum(x for _, x in t) in (0, 4) for t in tune)

def travel():
    """The map and the flights: the tune at a trot. It starts on the melody, because a flight is only a few seconds."""
    beat = 60 / 126
    verse = [[(65, 1), (62, 1), (65, 1), (69, .5), (67, .5)], [(65, .5), (64, .5), (62, 2), (60, 1)],
             [(65, 2), (67, 1), (72, .5), (70, .5)], [(69, 3), (69, 1)]]
    refrain = [[(74, 1.5), (72, .5), (70, 1), (69, 1)], [(70, 3), (69, .5), (70, .5)], [(72, 1.5), (70, .5), (69, 1), (76, 1)], [(74, 3), (0, 1)]]
    under = [(38, (57, 62, 65)), (38, (57, 62, 65)), (41, (57, 60, 65)), (41, (60, 65, 69)),
             (43, (58, 62, 67)), (43, (58, 62, 67)), (45, (57, 61, 64)), (38, (57, 62, 65))]
    tune = (verse + refrain) * 2; p = Piece(len(tune) * 4 * beat, 23)
    for i, bar in enumerate(tune):
        at = i * 4; again = i >= 8; low, notes = under[i % 8]
        for q in (0, 2):
            p.bass(low if q == 0 else low + 7 if low < 41 else low - 5, (at + q) * beat, .85 * beat, .34); p.drum((at + q) * beat, .3, True)
        for q in (1, 3):
            for k, m in enumerate(notes): p.pluck(m, (at + q) * beat + k * .008, .12, .3, .5, .6)
            p.drum((at + q) * beat, .13)
        for q in (1.5, 3.5, 3.75): p.drum((at + q) * beat, .055)
        for q in np.arange(0, 4, .5): p.shaker((at + q) * beat, .02 if q % 1 else .01)
        for m, length in bar:
            if m:
                p.accordion(m, at * beat, length * beat * .9, .17, -.12)
                p.pluck(m + 12, at * beat, .1, .2, .9, .3)
                if again: p.accordion(m - (8 if m in (65, 70, 72) else 9), at * beat, length * beat * .9, .07, .3)   # a second voice underneath
            at += length
        assert at == i * 4 + 4
    p.save('travel', 1.5, .7)

ALL = dict(home=home, joburg=joburg, travel=travel)
for name in sys.argv[1:] or ALL: ALL[name]()                      # or only the ones named
