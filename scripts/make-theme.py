#!/usr/bin/env python3
"""The game's theme: our own arrangement of the old Russian marching tune "Po dolinam i po vzgoryam"
(c. 1914-1922, usually credited to P. Parfyonov or I. Aturov), to which the Palmach anthem was first sung.
It is NOT David Zehavi's later melody, which is protected. Only the bare tune was taken; harmony, choir,
accordion and drums are ours. Writes assets/music/theme.mp3. Needs numpy and ffmpeg."""
import os, subprocess, tempfile, wave
import numpy as np

SR, BPM = 44100, 112
BEAT = 60 / BPM
rng = np.random.default_rng(40)
# One list per bar: (midi note, beats); 0 is a rest. Written in F minor, played in D minor.
PICKUP = [(65, .5), (67, .5)]
VERSE = [
    [(68, 1), (65, 1), (68, 1), (72, .5), (70, .5)], [(68, .5), (67, .5), (65, 2), (63, .5), (63, .5)],
    [(68, 1), (68, 1), (70, 1), (75, .5), (73, .5)], [(72, 2.5), (0, .5), (65, .5), (65, .5)]]
REFRAIN = [
    [(77, 1.5), (75, .5), (73, 1), (72, 1)], [(73, 1), (73, 1.5), (0, .5), (72, .5), (73, .5)],
    [(75, 1.5), (73, .5), (72, 1), (79, 1)]]
ROUND = VERSE + REFRAIN + [[(77, 3), (65, .5), (65, .5)]] + REFRAIN
MELODY = ROUND + [[(77, 3), (65, .5), (67, .5)]] + ROUND + [[(77, 4)]]
MELODY = [[(m and m - 3, b) for m, b in notes] for notes in MELODY]
R = ['Gm Gm Gm D', 'Gm Gm Gm Gm', 'F F A A']                       # one chord a beat
C = ['Dm Dm Dm Dm', 'Dm Dm Dm C', 'F F C C', 'F F F Dm'] + R + ['Dm Dm Dm Dm'] + R + ['Dm Dm Dm Dm']
CHORDS = [c.split() for c in C + C]
UNDER = {74: 70, 72: 69, 70: 67, 69: 65, 76: 73, 67: 64, 65: 62}    # the second voice
NOTES = {'Dm': (38, [57, 62, 65]), 'Gm': (43, [58, 62, 67]), 'A': (45, [57, 61, 64]),
         'Bb': (46, [58, 62, 65]), 'F': (41, [57, 60, 65]), 'C': (48, [55, 60, 64]), 'D': (38, [57, 62, 66])}
INTRO = 6                                                           # beats of drums; the title lands on the first note
total = int(((INTRO + len(MELODY) * 4) * BEAT + 3.5) * SR)
mix, wet = np.zeros((total, 2)), np.zeros((total, 2))

def hz(m): return 440 * 2 ** ((m - 69) / 12)
def env(n, attack, release):
    e = np.ones(n); a, r = min(n // 2, int(attack * SR)), min(n // 2, int(release * SR))
    e[:a] = np.linspace(0, 1, a); e[n - r:] *= np.linspace(1, 0, r) ** 1.5
    return e
def harmonics(f, t, weights, vib=0.0):
    ph = 2 * np.pi * f * t + (vib * np.sin(2 * np.pi * 5.2 * t) if vib else 0)
    return sum(w * np.sin((i + 1) * ph) for i, w in enumerate(weights) if f * (i + 1) < 9000)
def put(sound, at, pan=0.0, send=0.25):
    i = int(at * SR); s = sound[:total - i]
    st = np.stack([s * np.sqrt((1 - pan) / 2), s * np.sqrt((1 + pan) / 2)], 1)
    mix[i:i + len(s)] += st; wet[i:i + len(s)] += st * send
def accordion(m, at, length, level, pan=-0.1):
    t = np.arange(int(length * SR)) / SR
    reeds = [1, .75, .6, .42, .34, .24, .2, .14, .1, .07]
    s = sum(harmonics(hz(m) * 2 ** (c / 1200), t, reeds) for c in (-9, 0, 9)) / 3 + .25 * harmonics(hz(m + 12), t, reeds[:5])
    put(level * s * env(len(t), .03, .07), at, pan)
def voices(m, at, length, level):
    t = np.arange(int((length + .08) * SR)) / SR
    for k in range(6):
        c, p = rng.uniform(-14, 14), rng.uniform(-.7, .7)
        s = harmonics(hz(m) * 2 ** (c / 1200), t + rng.uniform(0, 1), [1, .45, .16, .06], rng.uniform(.12, .25))
        put(level / 6 * s * env(len(t), .09, .16), at + rng.uniform(0, .025), p, .6)
def bass(m, at, length, level):
    t = np.arange(int(length * SR)) / SR
    put(level * harmonics(hz(m), t, [1, .55, .3, .12]) * env(len(t), .015, .1) * np.exp(-1.6 * t), at, 0, .08)
def boom(at, level):
    t = np.arange(int(.34 * SR)) / SR
    put(level * np.sin(2 * np.pi * (52 * t + 34 * (1 - np.exp(-28 * t)) / 28)) * np.exp(-11 * t), at, 0, .1)
def snare(at, level):
    t = np.arange(int(.16 * SR)) / SR; n = np.diff(rng.normal(0, 1, len(t) + 1))
    put(level * (.5 * n * np.exp(-30 * t) + .5 * np.sin(2 * np.pi * 190 * t) * np.exp(-40 * t)), at, .15, .22)

bar = 4 * BEAT
for i in range(INTRO * 4 - 2): snare(i / 4 * BEAT, .02 + .12 * i / (INTRO * 4))   # the drums come first
for b in range(0, INTRO, 2): boom(b * BEAT, .45)

def sing(m, when, beats, power):
    """One note of the tune. power 0: a few people by a fire; 1: more of them; 2: everybody."""
    long = beats * BEAT * (.97 if beats > .5 else .9)
    accordion(m, when, long, .12)
    voices(m - 12, when, beats * BEAT, (.15, .19, .23)[power])
    if power >= 1: voices(m, when, beats * BEAT, (0, .12, .17)[power])
    if power == 2:
        accordion(m + 12, when, long, .04, .25)
        low = UNDER.get(m)
        if low: voices(low, when, beats * BEAT, .1); voices(low - 12, when, beats * BEAT, .1)

for k, (m, b) in enumerate(PICKUP): sing(m - 3, (INTRO - 1 + k / 2) * BEAT, b, 0)
for n, (notes, names) in enumerate(zip(MELODY, CHORDS)):
    at, last = INTRO * BEAT + n * bar, n == len(MELODY) - 1
    power = 0 if n < 4 else 1 if n < 16 else 2
    beat = 0
    for m, length in notes:
        if m: sing(m, at + beat * BEAT, length, power)
        beat += length
    if last:
        root, chord = NOTES['Dm']
        for m in chord: accordion(m, at, 4 * BEAT, .05, .2); voices(m, at, 4 * BEAT, .08)
        bass(root, at, 3 * BEAT, .4); boom(at, .6); snare(at, .14); continue
    for b, name in enumerate(names):
        root, chord = NOTES[name]
        low = root if root < 44 else root - 12
        same = b == 2 and names[0] == name                          # the bass steps: root, then fifth
        if b % 2 == 0: bass((low + 7 if low < 38 else low - 5) if same else low, at + b * BEAT, BEAT * .9, .34); boom(at + b * BEAT, .42)
        else:
            if name != names[b - 1]: bass(low, at + b * BEAT, BEAT * .8, .26)
            for m in chord: accordion(m, at + b * BEAT, BEAT * .38, .034, .3)
            snare(at + b * BEAT, .11)
        if power == 2 and b % 2 == 0:
            for m in chord: voices(m - 12, at + b * BEAT, 2 * BEAT if names[b] == names[b + 1] else BEAT, .035)
    for q in (1.5, 3.5, 3.75): snare(at + q * BEAT, .05)
    if n in (3, 7, 11, 15, 19):
        for q in range(4): snare(at + (3 + q / 4) * BEAT, .05 + .02 * q)

size = 1 << int(np.ceil(np.log2(total + 2 * SR)))                  # a small hall
t = np.arange(int(1.6 * SR)) / SR
out = mix.copy()
for c in (0, 1):
    room = rng.normal(0, 1, len(t)) * np.exp(-4.2 * t); room = np.convolve(room, np.ones(6) / 6, 'same'); room /= np.sqrt((room ** 2).sum())
    out[:, c] += .9 * np.fft.irfft(np.fft.rfft(wet[:, c], size) * np.fft.rfft(room, size), size)[:total]
out = np.tanh(out / np.abs(out).max() * 1.5); out *= .8 / np.abs(out).max()
with tempfile.TemporaryDirectory() as d:
    w = wave.open(d + '/t.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((out * 32767).astype('<i2').tobytes()); w.close()
    dest = os.path.join(os.path.dirname(__file__), '..', 'assets', 'music', 'theme.mp3')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', d + '/t.wav', '-b:a', '160k', dest], check=True)
print('bars add up:', all(sum(b for _, b in x) == 4 for x in MELODY), 'seconds:', round(total / SR, 1))
