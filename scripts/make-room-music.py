#!/usr/bin/env python3
"""Quiet music for the rooms, built from the theme's own melody (see make-theme.py).
Writes assets/music/<name>.mp3. Each piece is a seamless loop: what rings past the end is folded
back to the start, and a short piece of the start is repeated at the end for the player to loop inside.
Needs numpy and ffmpeg. The printed lengths belong in SCORE in index.html."""
import os, subprocess, tempfile, wave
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
    """Ma'ayan Baruch: one accordion, slow, with room to breathe. The march remembered, not marched."""
    beat = 60 / 63
    tune = [[(62, 2), (69, 2)], [(67, 1), (65, 1), (64, 2)], [(65, 3), (64, 1)], [(62, 3), (0, 1)],
            [(67, 2), (70, 2)], [(69, 1), (67, 1), (65, 2)], [(64, 4)], [(0, 4)],
            [(72, 2), (69, 1), (65, 1)], [(74, 1), (72, 1), (67, 2)], [(70, 2), (69, 1), (67, 1)], [(69, 3), (0, 1)],
            [(65, 1), (64, 1), (62, 2)], [(61, 2), (64, 2)], [(62, 4)], [(0, 4)]]
    under = [(50, 57, 65), (50, 58, 64), (50, 57, 65), (50, 57, 62), (43, 58, 62), (46, 58, 65), (45, 57, 61), (45, 57, 64),
             (41, 57, 60), (48, 55, 64), (43, 58, 62), (45, 57, 61), (46, 58, 62), (45, 55, 61), (50, 57, 65), (50, 57, 62)]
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
    plan = ['F', 'Bb', 'F', 'C'] * 2 + ['Dm', 'Bb', 'F', 'C'] + ['F', 'Bb', 'C', 'F'] + ['F', 'Bb', 'F', 'C'] + ['F', 'Bb', 'C', 'F']
    rest = []
    a = [[(65, 1), (72, 1), (70, .5), (69, .5), (67, 1)], [(69, 1.5), (67, .5), (65, 2)],
         [(69, 1), (72, 1), (69, .5), (67, .5), (65, 1)], [(67, 3), (0, 1)]]
    b = [[(74, 1.5), (72, .5), (69, 1), (65, 1)], [(70, 1), (69, 1), (65, 2)],
         [(69, 1), (72, .5), (69, .5), (67, 1), (65, 1)], [(67, 3), (0, 1)]]
    end = [[(65, 1), (72, 1), (70, .5), (69, .5), (67, 1)], [(70, 1.5), (69, .5), (67, 2)], [(64, 1), (67, .5), (64, .5), (62, .5), (64, .5), (60, 1)], [(65, 4)]]
    gap = [rest] * 4
    tune = gap + a + b + end + gap + end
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
                if length >= 1: p.pluck(m - (8 if m in (65, 70, 72) else 9), swing(at) + .012, .1, -.3, 1.4, .6)
            at += length
    p.save('joburg')
    assert all(sum(x for _, x in t) in (0, 4) for t in tune)

home(); joburg()
