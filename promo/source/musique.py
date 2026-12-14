"""Musique de fond de la vidéo (24 s), générée par synthèse : aucune œuvre protégée.
Notes pincées façon kora (Karplus-Strong), percussions douces façon djembé,
nappe grave et « souffles » aux changements de scène.
Usage : python3 musique.py sortie.wav"""
import sys
import wave
import numpy as np

SR = 44100
DUR = 24.0
BPM = 96
BEAT = 60 / BPM
rng = np.random.default_rng(3)
L = np.zeros(int(SR * DUR))
R = np.zeros_like(L)


def hz(semi):  # demi-tons depuis La 220
    return 220 * 2 ** (semi / 12)


def pluck(freq, dur=1.8, bright=0.5):
    n = int(SR * dur)
    p = max(2, int(SR / freq))
    out = np.zeros(n + p)
    out[:p] = rng.uniform(-1, 1, p)
    # filtre passe-bas sur l'excitation : son plus doux, plus « corde »
    for _ in range(int(3 * (1 - bright)) + 1):
        out[1:p] = 0.5 * (out[1:p] + out[:p - 1])
    decay = 0.996
    i = p
    while i < n + p:
        j = min(i + p, n + p)
        a = out[i - p:j - p]
        b = out[i - p - 1:j - p - 1] if i - p - 1 >= 0 else np.concatenate(([0], out[i - p:j - p - 1]))
        out[i:j] = decay * 0.5 * (a + b[:len(a)])
        i = j
    s = out[p:]
    s *= np.exp(-np.linspace(0, 3.2, n))
    return s


def add(sig, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= len(L):
        return
    sig = sig[:len(L) - i]
    L[i:i + len(sig)] += sig * gain * (1 - pan) ** 0.5
    R[i:i + len(sig)] += sig * gain * (1 + pan) ** 0.5


def drum(t, low=True, gain=0.5):
    n = int(SR * (0.45 if low else 0.18))
    tt = np.arange(n) / SR
    if low:
        f = 70 + 90 * np.exp(-tt * 30)  # « boum » grave qui descend
        s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 9)
    else:  # claque aiguë du djembé
        s = (np.sin(2 * np.pi * 380 * tt) * 0.6 + rng.uniform(-1, 1, n) * 0.4) * np.exp(-tt * 38)
    add(s, t, gain, pan=0.0 if low else 0.25)


def shaker(t, gain=0.05):
    n = int(SR * 0.08)
    s = rng.uniform(-1, 1, n)
    s = np.diff(s, prepend=0) * np.exp(-np.arange(n) / SR * 60)
    add(s, t, gain, pan=-0.3)


def whoosh(t, gain=0.18):
    n = int(SR * 1.1)
    s = rng.uniform(-1, 1, n)
    for _ in range(6):
        s[1:] = 0.5 * (s[1:] + s[:-1])
    env = np.sin(np.linspace(0, np.pi, n)) ** 2
    add(s * env, t - 0.55, gain)


def pad(t0, t1, semis, gain=0.05):
    n = int(SR * (t1 - t0))
    tt = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * hz(x) * tt) + 0.3 * np.sin(2 * np.pi * hz(x) * 2.003 * tt) for x in semis)
    env = np.minimum(1, tt / 1.5) * np.minimum(1, (t1 - t0 - tt) / 1.5)
    add(s * env, t0, gain)


# La mineur pentatonique (La Do Ré Mi Sol), deux octaves
SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24]
MOTIFS = [
    [5, 7, 8, 7, 5, 4, 2, 4],
    [5, 7, 9, 10, 9, 7, 8, 7],
    [4, 5, 7, 5, 4, 2, 3, 2],
    [5, 7, 8, 10, 8, 7, 5, 4],
]
BASS = [0, 0, -4, -2]  # La, La, Fa, Sol (une mesure chacun)

step = BEAT / 2
t = 0.35
k = 0
while t < 22.6:
    bar = int(t / (BEAT * 4)) % 4
    motif = MOTIFS[bar]
    note = SCALE[motif[k % 8]]
    intro = t < 3.0
    if not intro or k % 2 == 0:
        add(pluck(hz(note), 1.6, 0.55), t, 0.5 if not intro else 0.4, pan=0.35 if k % 2 else -0.35)
    if k % 8 == 0:
        add(pluck(hz(BASS[bar] - 12), 2.4, 0.2), t, 0.35)
    if 3.0 <= t < 21.5:
        if k % 8 in (0, 3):
            drum(t, True, 0.32)
        if k % 8 in (4, 6, 7):
            drum(t, False, 0.16)
        shaker(t + step / 2, 0.06)
    t += step
    k += 1

pad(0.0, 24.0, [-12, -5, 0], 0.025)
for ts in (3.0, 8.3, 11.3, 19.1):
    whoosh(ts)
# accord final
for i, x in enumerate([0, 7, 12, 15, 19]):
    add(pluck(hz(x), 3.5, 0.6), 21.6 + i * 0.07, 0.3, pan=(i - 2) * 0.2)
drum(21.6, True, 0.6)

mix = np.stack([L, R], axis=1)
fade = np.ones(len(L))
fo = int(SR * 1.6)
fade[-fo:] = np.linspace(1, 0, fo)
fade[:int(SR * 0.05)] = np.linspace(0, 1, int(SR * 0.05))
mix *= fade[:, None]
mix = np.tanh(mix * 1.1)  # saturation douce, évite l'écrêtage
mix *= 0.89 / np.max(np.abs(mix))
with wave.open(sys.argv[1], "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
print("ok", sys.argv[1])
