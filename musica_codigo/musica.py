"""Trilha cartoon da abertura (loop de 32 compassos, 138 BPM, Do maior). Tudo sintetizado por codigo.
uso: python3 musica.py  ->  intro.wav e intro.mp3"""
import numpy as np, soundfile as sf
from scipy.signal import fftconvolve, butter, lfilter

SR = 44100
BPM = 138
SPB = 60.0 / BPM
BAR = 4 * SPB
NB = 32
TAIL = 3.0
N = int((NB * BAR + TAIL) * SR)
rng = np.random.default_rng(7)
L = np.zeros(N); R = np.zeros(N); WL = np.zeros(N); WR = np.zeros(N)

NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def m(name):
    acc = 0; i = 1
    if name[1] in '#b':
        acc = 1 if name[1] == '#' else -1; i = 2
    return 12 * (int(name[i:]) + 1) + NOTE[name[0]] + acc


def hz(x):
    return 440.0 * 2 ** ((x - 69) / 12.0)


def tt(d):
    return np.arange(int(d * SR)) / SR


def put(sig, t, pan=0.0, gain=1.0, send=0.0):
    i = int(t * SR)
    if i >= N or i < 0:
        return
    seg = sig[:N - i]
    ang = (pan + 1) * np.pi / 4
    gl, gr = np.cos(ang) * gain, np.sin(ang) * gain
    L[i:i + len(seg)] += seg * gl
    R[i:i + len(seg)] += seg * gr
    if send:
        WL[i:i + len(seg)] += seg * gl * send
        WR[i:i + len(seg)] += seg * gr * send


def edge(y, a=0.003, r=0.012):
    na, nr = int(a * SR), int(r * SR)
    y = y.copy()
    if na:
        y[:na] *= np.linspace(0, 1, na)
    if nr and len(y) > nr:
        y[-nr:] *= np.linspace(1, 0, nr)
    return y


def marimba(f, dur=0.9):
    t = tt(dur)
    tau = float(np.clip(0.55 * (261.6 / f) ** 0.55, 0.09, 0.55))
    y = np.sin(2 * np.pi * f * t) * np.exp(-t / tau)
    y += 0.38 * np.sin(2 * np.pi * 3.93 * f * t) * np.exp(-t / (tau * 0.22))
    y += 0.10 * np.sin(2 * np.pi * 9.2 * f * t) * np.exp(-t / (tau * 0.07))
    return edge(y, 0.001, 0.02)


def pluck(f, dur=0.35, tau0=0.28):
    t = tt(dur)
    y = np.zeros_like(t)
    for k in range(1, 8):
        if f * k > 9000:
            break
        y += (1 / k ** 1.25) * np.sin(2 * np.pi * k * f * t) * np.exp(-t / (tau0 / k ** 0.55))
    return edge(y, 0.002, 0.03)


def tuba(f, dur=0.30):
    t = tt(dur)
    env = np.exp(-t / 0.22)
    y = 0.6 * np.sin(2 * np.pi * f * t) + 0.8 * np.sin(2 * np.pi * 2 * f * t) + 0.4 * np.sin(2 * np.pi * 3 * f * t) + 0.12 * np.sin(2 * np.pi * 4 * f * t)
    return edge(y * env, 0.012, 0.05)


def glock(f, dur=1.1):
    t = tt(dur)
    y = np.zeros_like(t)
    for r_, a_ in ((1, 1), (2.76, .45), (5.4, .22), (8.93, .10)):
        if f * r_ < 15000:
            y += a_ * np.sin(2 * np.pi * f * r_ * t) * np.exp(-t / (0.65 / r_ ** 0.3))
    return edge(y, 0.001, 0.05)


def whistle(f, dur):
    t = tt(dur)
    vib = 1 + 0.006 * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - 0.12) / 0.2, 0, 1)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR
    y = np.sin(ph) + 0.10 * np.sin(2 * ph)
    return edge(y, 0.05, 0.10)


def kick():
    t = tt(0.24)
    fr = 44 + 95 * np.exp(-t / 0.035)
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / 0.085)


def noise(n):
    return rng.standard_normal(n)


def snare():
    t = tt(0.20)
    n = np.diff(noise(len(t) + 1))
    return n * np.exp(-t / 0.06) * 0.55 + np.sin(2 * np.pi * 185 * t) * np.exp(-t / 0.045) * 0.55


def hat(open_=False):
    t = tt(0.16 if open_ else 0.06)
    return np.diff(noise(len(t) + 1)) * np.exp(-t / (0.06 if open_ else 0.014))


def wood(f=820):
    t = tt(0.10)
    return (np.sin(2 * np.pi * f * t) + 0.6 * np.sin(2 * np.pi * 1.51 * f * t)) * np.exp(-t / 0.022)


def cymbal():
    t = tt(1.6)
    return np.diff(noise(len(t) + 1)) * np.exp(-t / 0.55)


def slide(f0, f1, dur):
    t = tt(dur)
    fr = f0 * (f1 / f0) ** (t / dur)
    fr = fr * (1 + 0.012 * np.sin(2 * np.pi * 7 * t))
    return edge(np.sin(2 * np.pi * np.cumsum(fr) / SR), 0.03, 0.08)


VO = {'C': [60, 64, 67], 'Am': [57, 60, 64], 'F': [57, 60, 65], 'G7': [55, 59, 62, 65], 'G': [55, 59, 62], 'Dm': [57, 62, 65], 'Em': [59, 64, 67]}
ROOT = {'C': 36, 'Am': 45, 'F': 41, 'G7': 43, 'G': 43, 'Dm': 38, 'Em': 40}
FIFTH = {'C': 43, 'Am': 52, 'F': 48, 'G7': 50, 'G': 50, 'Dm': 45, 'Em': 47}
CH_A = ['C', 'Am', 'F', 'G7', 'C', 'Am', 'Dm', 'G']
CH_B = ['F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'G7']

MEL_A = [
    [(0, 'G4', .5), (.5, 'C5', .5), (1, 'E5', .5), (1.5, 'G5', .5), (2, 'E5', 1), (3, 'C5', .5), (3.5, 'D5', .5)],
    [(0, 'E5', .5), (.5, 'A4', .5), (1, 'C5', .5), (1.5, 'E5', .5), (2, 'D5', 1), (3, 'C5', .5), (3.5, 'A4', .5)],
    [(0, 'A4', .5), (.5, 'C5', .5), (1, 'F5', .5), (1.5, 'A5', .5), (2, 'G5', 1), (3, 'F5', .5), (3.5, 'E5', .5)],
    [(0, 'D5', .5), (.5, 'F5', .5), (1, 'G5', .5), (1.5, 'B4', .5), (2, 'D5', 1.5), (3.5, 'G4', .5)],
    [(0, 'G4', .5), (.5, 'C5', .5), (1, 'E5', .5), (1.5, 'G5', .5), (2, 'E5', 1), (3, 'G5', .5), (3.5, 'E5', .5)],
    [(0, 'A5', .5), (.5, 'E5', .5), (1, 'C5', .5), (1.5, 'E5', .5), (2, 'A5', 1), (3, 'G5', .5), (3.5, 'E5', .5)],
    [(0, 'F5', .5), (.5, 'D5', .5), (1, 'A4', .5), (1.5, 'D5', .5), (2, 'F5', 1), (3, 'E5', .5), (3.5, 'D5', .5)],
    [(0, 'B4', 1), (1, 'D5', 1), (2, 'G5', 1), (3, 'F5', .5), (3.5, 'D5', .5)],
]
MEL_B = [
    [(0, 'A5', 1.5), (1.5, 'G5', .5), (2, 'F5', 1), (3, 'A5', 1)],
    [(0, 'B5', 1.5), (1.5, 'A5', .5), (2, 'G5', 1), (3, 'B5', 1)],
    [(0, 'G5', 1.5), (1.5, 'E5', .5), (2, 'G5', 1), (3, 'B5', 1)],
    [(0, 'C6', 1.5), (1.5, 'B5', .5), (2, 'A5', 1), (3, 'E5', 1)],
    [(0, 'A5', 1.5), (1.5, 'G5', .5), (2, 'F5', 1), (3, 'C6', 1)],
    [(0, 'B5', 1), (1, 'D6', 1), (2, 'B5', 1), (3, 'G5', 1)],
    [(0, 'E5', .5), (.5, 'G5', .5), (1, 'C6', 1), (2, 'B5', .5), (2.5, 'A5', .5), (3, 'G5', 1)],
    [(0, 'D5', .5), (.5, 'F5', .5), (1, 'G5', .5), (1.5, 'B5', .5), (2, 'D6', 2)],
]


def tm(bar, beat, swing=True, jit=True):
    b = beat + (0.07 if swing and abs((beat % 1) - 0.5) < 1e-6 else 0)
    return (bar * 4 + b) * SPB + (rng.normal(0, 0.003) if jit else 0)


def vel():
    return float(1 + rng.normal(0, 0.05))


for bar in range(NB):
    sec = bar // 8
    k = bar % 8
    chord = (CH_A if sec % 2 == 0 else CH_B)[k]
    mel = (MEL_A if sec % 2 == 0 else MEL_B)[k]
    big = sec >= 2
    for beat, nm, d in mel:
        f = hz(m(nm)); t0 = tm(bar, beat)
        if sec % 2 == 0:
            put(marimba(f, d * SPB + 0.5), t0, 0.12, 0.34 * vel(), 0.18)
            if sec == 2:
                put(glock(f * 2, 0.9), t0, 0.4, 0.10 * vel(), 0.35)
                put(whistle(f, d * SPB * 0.9), t0, -0.1, 0.07, 0.3)
        else:
            put(whistle(f, d * SPB * 0.96), t0, 0.05, 0.15 * vel(), 0.28)
            put(marimba(f, d * SPB + 0.4), t0, 0.15, 0.20 * vel(), 0.18)
            if sec == 3:
                put(glock(f * 2, 0.9), t0, 0.4, 0.09 * vel(), 0.35)
    t0 = tm(bar, 0, False); put(tuba(hz(ROOT[chord])), t0, 0, 0.44 * vel(), 0.0)
    t0 = tm(bar, 2, False); put(tuba(hz(FIFTH[chord])), t0, 0, 0.40 * vel(), 0.0)
    for beat in (1, 3):
        t0 = tm(bar, beat, False)
        for j, nt in enumerate(VO[chord]):
            put(pluck(hz(nt), 0.22, 0.16), t0 + j * 0.006, -0.28, 0.095 * vel(), 0.10)
    if k in (3, 7):
        put(tuba(hz(ROOT[chord] + 2 if k == 3 else ROOT[chord] + 5), 0.18), tm(bar, 3.5, False), 0, 0.30, 0.0)
    put(kick(), tm(bar, 0, False), 0, 0.50 * vel())
    put(kick(), tm(bar, 2, False), 0, 0.46 * vel())
    for beat in (1, 3):
        if sec % 2 == 0:
            put(wood(900 if beat == 1 else 700), tm(bar, beat, False), 0.3, 0.30 * vel(), 0.12)
        else:
            put(snare(), tm(bar, beat, False), 0.05, 0.26 * vel(), 0.12)
            put(wood(900), tm(bar, beat, False), 0.3, 0.12, 0.10)
    for beat in (0.5, 1.5, 2.5, 3.5):
        put(hat(beat == 3.5 and sec % 2 == 1), tm(bar, beat), -0.3, 0.048 * vel(), 0.0)
    if big:
        for beat in (0, 1, 2, 3):
            put(hat(False), tm(bar, beat, False), -0.25, 0.03, 0.0)
    if k == 0:
        put(cymbal(), tm(bar, 0, False), 0.1, 0.055, 0.3)
    if sec == 2 and k in (0, 2, 4, 6):
        for j, nt in enumerate(VO[chord] + [VO[chord][0] + 12]):
            put(glock(hz(nt + 24), 0.8), tm(bar, 0.25 * j, False), 0.45, 0.07 * vel(), 0.4)
    if sec % 2 == 1 and k in (1, 3, 5, 7):
        for j, nt in enumerate((72, 76, 79, 84)):
            put(glock(hz(nt + (2 if chord in ('G', 'G7') else 0)), 0.7), tm(bar, 3 + 0.25 * j, False), 0.4, 0.06, 0.4)
    if k == 7:
        for j, beat in enumerate((3, 3.25, 3.5, 3.75)):
            put(snare(), tm(bar, beat, False), 0.05, (0.16 + 0.05 * j), 0.1)

put(slide(520, 2100, 0.62), tm(NB - 1, 2.5, False), 0.0, 0.14, 0.25)


def make_ir(seed, d=1.3):
    r = np.random.default_rng(seed)
    t = tt(d)
    ir = r.standard_normal(len(t)) * np.exp(-t / 0.33)
    b, a = butter(2, 5500 / (SR / 2))
    return lfilter(b, a, ir) * 0.02


L += fftconvolve(WL, make_ir(1))[:N] * 0.9
R += fftconvolve(WR, make_ir(2))[:N] * 0.9

tot = int(NB * BAR * SR)
tail = N - tot
L[:tail] += L[tot:]; R[:tail] += R[tot:]
L = L[:tot]; R = R[:tot]
b_, a_ = butter(2, 11000 / (SR / 2))
L = lfilter(b_, a_, L); R = lfilter(b_, a_, R)
out = np.stack([L, R], axis=1)
out = np.tanh(out * 1.15) / np.tanh(1.15)
out *= 0.89 / np.max(np.abs(out))
out[:int(0.003 * SR)] *= np.linspace(0, 1, int(0.003 * SR))[:, None]
sf.write('intro.wav', out.astype(np.float32), SR, subtype='PCM_16')
sf.write('intro.mp3', out.astype(np.float32), SR, format='MP3', subtype='MPEG_LAYER_III')
print('duracao %.2f s | %d compassos | %.0f BPM' % (len(out) / SR, NB, BPM))
