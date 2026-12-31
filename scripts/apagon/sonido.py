"""APAGON: los instrumentos. Aqui cada uno imita como suena de verdad la cosa; `de_verdad()` cambia los que tienen grabacion (ver grabaciones.py).

Cuerda pulsada: una onda que va y viene por la cuerda y se gasta, con la caja del instrumento.
Arcos, vientos y voces: varios musicos a la vez, cada uno con su afinacion, su vibrato y su demora.
Cueros: los modos de vibrar de una membrana, y el golpe de la mano o el mazo.
"""
import subprocess
import numpy as np
from scipy import signal as sg

SR = 44100
R = np.random.default_rng(7)
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def midi(s):
    k = NOTE[s[0]]; i = 1
    while i < len(s) and s[i] in '#b': k += 1 if s[i] == '#' else -1; i += 1
    return k + 12 * (int(s[i:]) + 1)


def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def db(x): return 10 ** (x / 20)


def smooth_noise(n, rate, rng=None):
    """Ruido lento entre -1 y 1: el pulso de una persona nunca es recto."""
    rng = rng or R; k = max(4, int(n / SR * rate) + 4)
    return np.interp(np.linspace(0, k - 3, n), np.arange(k), rng.normal(0, 0.5, k))


def lp(x, f, o=2): return sg.sosfilt(sg.butter(o, min(f, SR * 0.45), 'low', fs=SR, output='sos'), x, axis=-1)
def hp(x, f, o=2): return sg.sosfilt(sg.butter(o, f, 'high', fs=SR, output='sos'), x, axis=-1)
def bp(x, a, b, o=2): return sg.sosfilt(sg.butter(o, [a, min(b, SR * 0.45)], 'band', fs=SR, output='sos'), x, axis=-1)


def peak(x, f, g, q=1.0):
    """Realce o recorte suave alrededor de f."""
    A = 10 ** (g / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); c = np.cos(w)
    b = [1 + al * A, -2 * c, 1 - al * A]; a = [1 + al / A, -2 * c, 1 - al / A]
    return sg.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=-1)


def shelf(x, f, g, high=True):
    A = 10 ** (g / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / 2 * np.sqrt(2); c = np.cos(w) * (1 if high else -1); s = 2 * np.sqrt(A) * al
    b = [A * ((A + 1) + (A - 1) * c + s), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - s)]; a = [(A + 1) - (A - 1) * c + s, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - s]
    if not high: b[1] = -b[1]; a[1] = -a[1]
    return sg.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=-1)


def modes(fs, amps, t60, n):
    t = np.arange(n) / SR
    return sum(a * np.sin(2 * np.pi * f * t + p) * np.exp(-6.91 * t / d) for f, a, d, p in zip(fs, amps, t60, R.uniform(0, 6.28, len(fs))))


# ---------- sala ----------
def room(t60=2.2, pre=0.018, bright=1.0, seed=3):
    rng = np.random.default_rng(seed); n = int(SR * (t60 * 1.15 + pre)); out = np.zeros((2, n)); t = np.arange(n) / SR
    bands = [(40, 180, 1.12, 1.0), (180, 500, 1.08, 1.0), (500, 1400, 1.0, 0.95), (1400, 3500, 0.78, 0.7 * bright), (3500, 8000, 0.48, 0.42 * bright), (8000, 15000, 0.27, 0.16 * bright)]
    for a, b, k, g in bands:
        x = bp(rng.normal(0, 1, (2, n)), a, b); x *= g * np.exp(-6.91 * t / (t60 * k)) / np.sqrt(b - a) * 40; out += x
    build = np.clip(t / 0.035, 0, 1) ** 0.7; out *= build
    p = int(pre * SR); out = np.pad(out, ((0, 0), (p, 0)))[:, :n]
    for i in range(14):
        d = int(SR * (0.007 + 0.055 * rng.random())); out[:, d] += rng.normal(0, 1, 2) * 1.6 * np.exp(-d / SR / 0.03)
    return out / np.sqrt((out ** 2).sum() / 2)


def wet(x, ir):
    y = np.stack([sg.oaconvolve(x[i], ir[i]) for i in (0, 1)]); return y


# ---------- cuerda pulsada ----------
_cache = {}
def pluck(m, vel=0.7, dur=2.0, kind='nylon', rr=0):
    """Una cuerda. `kind`: nylon, acero, bajo, arpa."""
    key = (round(m, 2), round(vel, 1), kind, rr)
    if key not in _cache:
        rng = np.random.default_rng(int(m * 131) + rr * 977 + len(kind)); f = hz(m); v = round(vel, 1)
        T, soft, pos, tail = {'nylon': (3.0, 0.42, 0.19, 3.4), 'acero': (4.4, 0.16, 0.13, 3.6), 'bajo': (2.4, 0.48, 0.24, 2.6), 'arpa': (4.6, 0.36, 0.33, 4.6)}[kind]
        T *= (220 / f) ** 0.42; n = int(SR * min(tail, T * 1.15 + 0.3)); out = np.zeros(n)
        for cents, dec, amp in ((0, 1.0, 0.62), (rng.uniform(0.6, 1.8), 1.7, 0.38)):
            ff = f * 2 ** (cents / 1200); N = SR / ff; s = min(0.5, soft * (0.75 + 0.35 * (1 - v)) * min(1, (N / 160)) ** 0.25)
            g = 10 ** (-3 * N / (SR * T * dec)); D = N - s; M = int(D) - 1; d = D - M
            L = np.array([-(d - 1) * (d - 2) * (d - 3) / 6, d * (d - 2) * (d - 3) / 2, -d * (d - 1) * (d - 3) / 2, d * (d - 1) * (d - 2) / 6])
            fb = np.convolve(L, [1 - s, s]) * g; a = np.zeros(M + 6); a[0] = 1; a[M:M + 5] -= fb
            k = int(N) + 1; ph = np.arange(k) / k; tri = np.where(ph < pos, ph / pos, (1 - ph) / (1 - pos)); ex = np.diff(tri, prepend=0) * k * 0.05 + rng.normal(0, 1, k) * 0.35
            ex = lp(np.concatenate([ex, np.zeros(64)]), 900 + 5200 * v ** 1.3 * (1.5 if kind == 'acero' else 1), 1); x = np.zeros(n); x[:len(ex)] = ex; c = int(N * pos); x[c:c + len(ex)] -= ex[:max(0, min(len(ex), n - c))] * 0.85
            y = sg.lfilter([1], a, x); out += amp * y
        nk = int(0.012 * SR); nail = bp(rng.normal(0, 1, nk), 1500, 6000) * np.exp(-np.arange(nk) / SR / 0.0025); out[:nk] += nail * (0.10 if kind != 'acero' else 0.16) * v
        out = hp(out, 45, 1); _cache[key] = out / (np.abs(out).max() + 1e-9) * 0.9
    x = _cache[key]; n = min(len(x), int(SR * (dur + 0.12))); y = x[:n].copy(); r = min(n, int(SR * 0.09)); y[-r:] *= np.linspace(1, 0, r) ** 1.6
    return y * vel ** 1.25


def body(kind='guitarra'):
    """La caja del instrumento, como filtro."""
    n = int(0.16 * SR); rng = np.random.default_rng(11)
    sets = {'guitarra': [(103, 1.0, .13), (205, .95, .09), (248, .5, .07), (395, .55, .06), (440, .4, .05), (560, .35, .045), (720, .3, .04), (910, .24, .03), (1180, .2, .025), (1650, .2, .02), (2300, .16, .015), (3100, .1, .012)],
            'tiple': [(180, .7, .09), (330, .9, .06), (470, .6, .05), (690, .5, .04), (980, .4, .03), (1500, .4, .022), (2400, .35, .016), (3600, .25, .012)],
            'arco': [(196, .5, .05), (285, 1.0, .05), (460, .9, .04), (560, .6, .035), (700, .5, .03), (1050, .6, .022), (1400, .35, .018), (2100, .5, .012), (2700, .65, .010), (3300, .45, .008)],
            'chelo': [(98, .8, .07), (175, 1.0, .06), (225, .7, .05), (330, .5, .04), (480, .5, .035), (700, .45, .028), (1100, .35, .02), (1700, .3, .014), (2400, .28, .010)]}[kind]
    y = modes([f for f, _, _ in sets], [a * 0.030 for _, a, _ in sets], [d for *_, d in sets], n); y += rng.normal(0, 1, n) * np.exp(-np.arange(n) / SR / 0.004) * 0.012; y[0] += 0.75
    return y / np.sqrt((y ** 2).sum())


# ---------- fuentes sostenidas ----------
def saw(ph, dt):
    """Diente de sierra sin chirridos; `ph` en vueltas, `dt` vueltas por muestra."""
    p = ph % 1.0; y = 2 * p - 1; a = p < dt; t = p[a] / dt[a]; y[a] -= t + t - t * t - 1; b = p > 1 - dt; t = (p[b] - 1) / dt[b]; y[b] -= t * t + t + t + 1; return y


def contour(notes, n, glide=0.045, scoop=0.0, rng=None):
    """Altura en semitonos a lo largo de la frase, ligando una nota con otra."""
    rng = rng or R; m = np.zeros(n); last = notes[0][2] - scoop; at = 0
    for t, d, p, _v in notes:
        i = int(t * SR); m[at:i] = last; at = i; last = p + rng.normal(0, 0.025)
    m[at:] = last; k = max(3, int(glide * SR)); w = np.hanning(k); w /= w.sum(); pad = np.pad(m, (k, k), 'edge'); return np.convolve(pad, w, 'same')[k:-k]


def dynamics(notes, n, a=0.05, r=0.12, dip=0.25, swell=0.18):
    """Fuerza a lo largo de la frase: ataca, crece un poco, cede y se liga con la que sigue."""
    e = np.zeros(n)
    for i, (t, d, _p, v) in enumerate(notes):
        s, L = int(t * SR), max(8, int(d * SR)); L = min(L, n - s)
        if L <= 0: continue
        x = np.linspace(0, 1, L); y = v * (1 - swell + swell * np.sin(np.pi * np.minimum(1, x * 0.85 + 0.12)) ** 1.0 * 1.25)
        joined = i > 0 and abs(notes[i - 1][0] + notes[i - 1][1] - t) < 0.03; nxt = i + 1 < len(notes) and abs(notes[i + 1][0] - t - d) < 0.03
        ka = min(L // 2, int(a * SR * (0.6 if joined else 1))); y[:ka] *= (dip if joined else 0) * 0 + np.linspace(1 - dip if joined else 0, 1, ka) ** 0.8
        if nxt: kr = min(L // 3, int(0.05 * SR)); y[-kr:] *= np.linspace(1, 1 - dip, kr)
        else:
            kr = min(L // 2, int(r * SR)); y[-kr:] *= np.linspace(1, 0, kr) ** 1.3
        e[s:s + L] = np.maximum(e[s:s + L], y)
    k = int(0.008 * SR); w = np.hanning(k); return np.convolve(e, w / w.sum(), 'same')


def vib(notes, n, rate=5.3, cents=16, wait=0.22, rng=None):
    rng = rng or R; g = np.zeros(n); t = np.arange(n) / SR
    for s, d, _p, v in notes:
        i, L = int(s * SR), int(d * SR); x = np.arange(max(0, min(L, n - i))) / SR; g[i:i + len(x)] = np.clip((x - wait) / 0.35, 0, 1) * (0.7 + 0.3 * v)
    k = int(0.05 * SR); w = np.hanning(k); g = np.convolve(g, w / w.sum(), 'same'); ph = np.cumsum(rate * (1 + 0.07 * smooth_noise(n, 2, rng))) / SR
    return g * np.sin(2 * np.pi * (ph + rng.random())) * cents / 100 * (1 + 0.25 * smooth_noise(n, 1.5, rng))


def bright(x, e, lo=700, hi=6500):
    """Mas fuerte, mas brillante: mezcla tres versiones segun la fuerza."""
    k = np.clip(e, 0, 1); mid = np.sqrt(lo * hi); a, b, c = lp(x, lo), lp(x, mid), lp(x, hi); u = np.clip(k * 2, 0, 1); w = np.clip(k * 2 - 1, 0, 1); return a * (1 - u) + (b * (1 - w) + c * w) * u


def phrase_len(notes, tail=0.3): return int((max(t + d for t, d, *_ in notes) + tail) * SR)


def solo(notes, kind='violin', seed=0):
    """Una sola persona tocando la frase entera de un tiron. notes: (t, dur, midi, fuerza)."""
    rng = np.random.default_rng(seed + 50); n = phrase_len(notes); drift = 0.045 * smooth_noise(n, 1.2, rng)
    if kind == 'quena':
        e = dynamics(notes, n, 0.045, 0.10, 0.35, 0.22); m = contour(notes, n, 0.035, 0.5, rng) + vib(notes, n, 5.0, 17, 0.28, rng) + drift + (e - 0.6) * 0.10; f = hz(m); ph = np.cumsum(f) / SR; k = np.clip(e, 0, 1.2)
        y = sum(a * k ** b * np.sin(2 * np.pi * h * ph + c) for h, a, b, c in ((1, 1.0, 1.0, 0), (2, 0.30, 1.6, 1.1), (3, 0.17, 2.0, 0.4), (4, 0.055, 2.4, 2.2), (5, 0.03, 2.6, 0.9), (6, 0.012, 3, 0.2)))
        nz = rng.normal(0, 1, n); slow = lp(nz, 190); y += slow * np.cos(2 * np.pi * ph) * k * 0.75 + lp(rng.normal(0, 1, n), 420) * np.cos(4 * np.pi * ph) * k * 0.30 + bp(nz, 1800, 7000) * k * 0.018
        for t, d, p, v in notes:
            i = int(t * SR); L = min(int(0.05 * SR), n - i)
            if L > 10: y[i:i + L] += bp(rng.normal(0, 1, L), hz(p) * 0.9, min(9000, hz(p) * 3.2)) * np.exp(-np.arange(L) / SR / 0.013) * v * 0.30
        return y * 0.5
    if kind == 'voz':
        e = dynamics(notes, n, 0.09, 0.2, 0.15); m = contour(notes, n, 0.09, 0.7, rng) + vib(notes, n, 5.4, 32, 0.3, rng) + drift; f = hz(m); ph = np.cumsum(f) / SR; x = lp(saw(ph, f / SR), 1400, 1) + rng.normal(0, 1, n) * 0.02; return formant(x, 'a') * e
    low = kind == 'chelo'; e = dynamics(notes, n, 0.07, 0.14, 0.22, 0.22); m = contour(notes, n, 0.05, 0.35, rng) + vib(notes, n, 5.2 if low else 5.7, 17 if low else 15, 0.18, rng) + drift
    f = hz(m); ph = np.cumsum(f * (1 + 0.0012 * lp(rng.normal(0, 1, n), 60) * 12)) / SR; x = saw(ph, f / SR); grip = 1 + 0.10 * smooth_noise(n, 9, rng) + 0.05 * smooth_noise(n, 40, rng)
    y = bright(x * grip, e * 0.9, 900 if low else 1300, 6500 if low else 8000) * e; y += bp(rng.normal(0, 1, n), 900, 5200) * e * 0.014 * (1 + 0.6 * smooth_noise(n, 30, rng)); y = sg.oaconvolve(y, body('chelo' if low else 'arco'))[:n]
    return lp(peak(shelf(y, 900, 3.5), 3000, -2, 0.7), 9000) * 0.32


FORM = {'a': [(700, 90, 1.0), (1150, 110, .5), (2600, 160, .2), (3300, 220, .1)], 'o': [(430, 70, 1.0), (820, 90, .42), (2500, 170, .07), (3100, 220, .04)], 'm': [(270, 60, 1.0), (900, 160, .10), (2200, 260, .03)], 'u': [(330, 60, 1.0), (700, 90, .22), (2300, 200, .04)]}
def formant(x, v):
    y = np.zeros_like(x)
    for f, bw, a in FORM[v]:
        r = np.exp(-np.pi * bw / SR); c = 2 * r * np.cos(2 * np.pi * f / SR); y += sg.lfilter([(1 - r) * a * 2.2], [1, -c, r * r], x, axis=-1)
    return y


def section(t0, d, m, v, players=7, kind='cuerdas', art='largo', width=0.8, center=0.0, seed=0, vowel='o', to=None):
    """Una fila de musicos en la misma nota. Devuelve (inicio, estereo)."""
    rng = np.random.default_rng(seed + int(m * 97) + int(t0 * 1000) % 100003); A, Rl = {'largo': (0.16, 0.30), 'medio': (0.07, 0.16), 'corto': (0.014, 0.07), 'entra': (0.55, 0.6)}[art]; lead = 0.06; n = int((d + Rl + lead * 2 + 0.05) * SR); out = np.zeros((2, n)); t = np.arange(n) / SR
    for i in range(players):
        s = lead + rng.normal(0, 0.016 if art != 'corto' else 0.007); on = np.clip((t - s) / A, 0, 1) ** 0.9; off = np.clip((s + d + Rl * rng.uniform(0.75, 1.1) - t) / Rl, 0, 1) ** 1.4; e = on * off
        if art == 'corto': e *= np.exp(-np.maximum(0, t - s) / (0.10 + d * 0.5))
        cents = rng.normal(0, 5.5); vr = rng.uniform(4.9, 5.9); vd = {'cuerdas': 13, 'voz': 22, 'metal': 4, 'maderas': 9}[kind] * rng.uniform(0.7, 1.2); g = np.clip((t - s - 0.12) / 0.4, 0, 1) if art != 'corto' else 0
        p = m + (np.clip((t - s) / d, 0, 1) ** 2 * (to - m) if to is not None else 0)
        sc = {'cuerdas': 0.18, 'voz': 0.5, 'metal': 0.6, 'maderas': 0.2}[kind] * np.exp(-np.maximum(0, t - s) / 0.05)
        f = hz(p + cents / 100 - sc + g * vd / 100 * np.sin(2 * np.pi * (vr * t + rng.random())) + 0.03 * smooth_noise(n, 2.2, rng)); x = saw(np.cumsum(f) / SR + rng.random(), f / SR) * (1 + 0.12 * smooth_noise(n, 11, rng)) * e
        a = (center + width * ((i + 0.5) / players * 2 - 1) * (1 if i % 2 else -1) + 1) * np.pi / 4; out[0] += x * np.cos(a); out[1] += x * np.sin(a)
    out /= np.sqrt(players)
    if kind == 'voz': out = formant(lp(out, 1600, 1) + rng.normal(0, 1, out.shape) * 0.006 * (np.abs(out).mean() > 0), vowel) * v * 1.2
    elif kind == 'metal':
        k = np.clip((t - lead) / 0.09, 0, 1) * np.exp(-np.maximum(0, t - 0.2) / 3.0) * v; k = np.clip(k * (1.05 - 0.25 * np.clip((t - lead - d) / Rl, 0, 1)), 0, 1); out = peak(bright(out, k, 420, 3600), 520 if m < 62 else 900, 5, 0.9) * v
    elif kind == 'maderas': out = bright(out, np.full(n, v * 0.7), 700, 3500) * v
    else:
        out = lp(out, 2600 + 6400 * v, 1); b = body('chelo' if m < 55 else 'arco'); out = np.stack([sg.oaconvolve(q, b)[:n] for q in out]) * v; out += bp(rng.normal(0, 1, (2, n)), 1200, 6000) * np.clip((t - lead) / 0.03, 0, 1) * np.exp(-np.maximum(0, t - lead) / (d + 0.05)) * v * 0.006
    return t0 - lead, lp(out, 9000, 1) * 0.30


def reed(t0, d, m, v, seed=0):
    """Acordeon: tres lenguetas casi afinadas y el fuelle."""
    rng = np.random.default_rng(seed + int(m * 31) + int(t0 * 997) % 9973); n = int((d + 0.12) * SR); t = np.arange(n) / SR; e = np.clip(t / 0.028, 0, 1) * np.clip((d + 0.08 - t) / 0.08, 0, 1); e *= 0.86 + 0.14 * np.sin(np.pi * np.clip(t / max(d, 0.1), 0, 1)) + 0.03 * smooth_noise(n, 5, rng); y = np.zeros(n)
    for c, a in ((-7.5, 0.7), (0.5, 1.0), (8.5, 0.65)):
        f = hz(m + (c + rng.normal(0, 0.8)) / 100 + 0.012 * smooth_noise(n, 3, rng)); ph = np.cumsum(f) / SR + rng.random(); dt = f / SR; y += a * (saw(ph, dt) - 0.82 * saw(ph + 0.34, dt))
    y = lp(y, 1500 + 3300 * v, 1); y = peak(peak(y, 850, 4, 0.8), 2600, -3, 0.8); return t0, hp(lp(y, 6500), 130) * e * v * 0.17


def synth_bass(d, m, v, cut=420):
    n = int((d + 0.08) * SR); t = np.arange(n) / SR; f = np.full(n, hz(m)); ph = np.cumsum(f) / SR; x = np.sin(2 * np.pi * ph) * 0.8 + lp(saw(ph * 1.003, f / SR) + saw(ph * 0.998, f / SR), cut) * 0.5; return np.tanh(x * 1.1) * np.clip(t / 0.008, 0, 1) * np.clip((d + 0.06 - t) / 0.06, 0, 1) * np.exp(-t * 0.9) * v * 0.55


def analog(d, m, v, cut=1400, seed=0):
    """Sintetizador calido: filtro que se cierra despues del ataque."""
    rng = np.random.default_rng(seed); n = int((d + 0.25) * SR); t = np.arange(n) / SR; out = np.zeros((2, n))
    for c, pan in ((-6, .3), (0, .5), (7, .7)): f = np.full(n, hz(m + (c + rng.normal(0, 2)) / 100)); x = saw(np.cumsum(f) / SR + rng.random(), f / SR); out += np.stack([x * np.cos(pan * 1.57), x * np.sin(pan * 1.57)])
    e = np.exp(-t / (0.10 + d * 0.5)) * np.clip(t / 0.004, 0, 1) * np.clip((d + 0.22 - t) / 0.2, 0, 1); k = np.exp(-t / 0.12); a, b = lp(out, cut * 0.45), lp(out, cut * 1.9); return (a * (1 - k) + b * k) * e * v * 0.22


# ---------- golpes ----------
_hits = {}
def hit(kind, v=0.8):
    rr = int(R.integers(0, 5)); q = round(v * 5) / 5; key = (kind, q, rr)
    if key not in _hits:
        rng = np.random.default_rng(rr * 71 + int(q * 10) * 7 + sum(map(ord, kind))); nz = lambda n: rng.normal(0, 1, n)
        def skin(f0, T, slap, slapf, bend=0.22, ring=1.0, n=None):
            n = n or int(SR * T * 1.3); t = np.arange(n) / SR; f0 = f0 * rng.uniform(0.985, 1.015); g = 1 + bend * q * np.exp(-t / 0.028); y = np.zeros(n)
            for r, a, k in ((1, 1, 1), (1.594, .55, .55), (2.136, .36, .42), (2.296, .30, .36), (2.653, .22, .30), (2.918, .16, .25), (3.6, .10, .2), (4.23, .07, .15)): y += a * (q ** (0.25 * (r - 1))) * rng.uniform(.75, 1.2) * np.sin(2 * np.pi * np.cumsum(f0 * r * g) / SR + rng.uniform(0, 0.6)) * np.exp(-6.91 * t / (T * k * ring))
            k = int(0.06 * SR); y[:k] += lp(nz(k), slapf * (0.5 + 0.7 * q)) * np.exp(-np.arange(k) / SR / 0.008) * slap * q * 2.4; y[:40] *= np.linspace(0, 1, 40); return y
        def burst(n, a, b, tau): return bp(nz(n), a, b) * np.exp(-np.arange(n) / SR / tau)
        if kind == 'bombo': y = skin(62, 1.0, .5, 900)
        elif kind == 'taiko': y = skin(49, 1.9, .8, 1300, .30)
        elif kind == 'tambora': y = skin(98, .55, .6, 1700)
        elif kind == 'cuero': y = skin(172, .34, .9, 3000, .1)
        elif kind == 'cuerito': y = skin(265, .20, 1.0, 4200, .06)
        elif kind == 'aro': y = burst(int(.09 * SR), 700, 3200, .008) * 1.2; y += modes([610, 1480, 2350], [.5, .4, .2], [.07, .05, .04], len(y)) * .6
        elif kind == 'maraca': n = int(.10 * SR); t = np.arange(n) / SR; y = hp(nz(n), 4200) * (np.exp(-((t - .022) / .013) ** 2) + .35 * np.exp(-((t - .055) / .016) ** 2)) * .35
        elif kind == 'palmas':
            n = int(.22 * SR); y = np.zeros(n)
            for _ in range(6): i = int(abs(rng.normal(.010, .008)) * SR); L = int(.07 * SR); f = rng.uniform(850, 1700); y[i:i + L] += bp(nz(L), f * .7, f * 1.7) * np.exp(-np.arange(L) / SR / rng.uniform(.006, .013)) * rng.uniform(.5, 1)
        elif kind == 'pison': y = skin(54, .35, 1.1, 700, .35); y += lp(nz(len(y)), 320) * np.exp(-np.arange(len(y)) / SR / .05) * .9
        elif kind == 'hierro': n = int(.35 * SR); y = modes(np.array([233, 540, 865, 1330, 2010, 2890, 3720]) * rng.uniform(.98, 1.02), [.9, 1, .7, .55, .4, .25, .15], [.13, .10, .09, .07, .055, .045, .035], n) + burst(n, 500, 3800, .011) * 1.4
        elif kind == 'madera': n = int(.16 * SR); y = modes([rng.uniform(560, 580), 1340, 2280], [1, .5, .22], [.075, .05, .035], n); y[:300] += burst(300, 900, 5000, .0015)
        elif kind == 'vapor': n = int(.42 * SR); t = np.arange(n) / SR; y = bp(nz(n), 1800, 7500) * np.clip(t / .03, 0, 1) * np.exp(-t / .11) * .32
        elif kind == 'pum': n = int(.6 * SR); t = np.arange(n) / SR; y = np.sin(2 * np.pi * np.cumsum(46 + 95 * np.exp(-t / .022)) / SR) * np.exp(-t / .16); y[:400] += lp(nz(400), 2600) * np.linspace(1, 0, 400) * .18
        elif kind == 'chasquido': n = int(.12 * SR); y = burst(n, 1500, 3800, .010); y = y + np.roll(burst(n, 1100, 2600, .02) * .5, 220)
        elif kind == 'platillo': n = int(3.2 * SR); t = np.arange(n) / SR; y = bp(nz(n), 2600, 12000) * (np.clip(t / .004, 0, 1) * np.exp(-t / .75)) * .30 + bp(nz(n), 500, 2600) * np.exp(-t / .35) * .12
        else: raise ValueError(kind)
        _hits[key] = y / (np.abs(y).max() + 1e-9)
    return _hits[key] * v ** 1.4 * 0.8


# ---------- mesa ----------
class Song:
    """Una pieza. `beat` por minuto con pulso humano; dos grupos: A (canta) y B (golpea)."""
    def __init__(self, bpm, beats, seed=1, sway=0.012, slow=()):
        self.rng = np.random.default_rng(seed); n = int(beats * 8) + 64; x = np.arange(n) / 8; w = np.interp(np.arange(n) / 32, np.arange(n // 32 + 2), self.rng.normal(0, sway, n // 32 + 2)); tempo = bpm * (1 + w)
        for a, b, k in slow: q = np.clip((x - a) / (b - a), 0, 1); tempo *= np.where(x < b, 1 - (1 - k) * q ** 1.5, 1)
        self.grid = np.concatenate([[0], np.cumsum(60 / tempo / 8)]); self.x = np.arange(n + 1) / 8; self.end = self.at(beats); self.bus = {}
    def at(self, b): return float(np.interp(b, self.x, self.grid))
    def put(self, bus, t, y, gain=1.0, pan=0.0):
        if y.ndim == 1: a = (np.clip(pan, -1, 1) + 1) * np.pi / 4; y = np.stack([y * np.cos(a), y * np.sin(a)]) * 1.2
        if bus not in self.bus: self.bus[bus] = np.zeros((2, int((self.end + 9) * SR)), np.float32)
        i = int(round(t * SR))
        if i < 0: y = y[:, -i:]; i = 0
        B = self.bus[bus]; L = min(y.shape[1], B.shape[1] - i)
        if L > 0: B[:, i:i + L] += y[:, :L] * gain
    def line(self, s, start=0.0, v=0.7, up=0):
        """'A4:1.5 D5:.5 r:1 / ...' a notas (compas, duracion, midi, fuerza). ! acentua, , baja, / respira."""
        out, b = [], start
        for tok in s.split():
            if tok in '/|': 
                if tok == '/': out.append(None)
                continue
            p, d = tok.split(':'); f = v * (1.18 if '!' in tok else 0.8 if ',' in tok else 1); p = p.strip('!,'); d = float(d.strip('!,'))
            if p != 'r': out.append((b, d, midi(p) + up, f))
            else: out.append(None)
            b += d
        return out, b
    def play(self, bus, s, start, kind, v=0.7, gain=1.0, pan=0.0, up=0, seed=0, late=0.012, orn=0.0):
        """Toca una melodia frase por frase. `orn`: cuanto adorna."""
        notes, end = self.line(s, start, v, up); ph = []
        for q in [*notes, None]:
            if q is None:
                if ph:
                    t0 = self.at(ph[0][0]); out = []
                    for i, (b, d, m, f) in enumerate(ph):
                        t = self.at(b) - t0 + (self.rng.normal(late, 0.009) if i else 0); u = self.at(b + d) - t0; f *= self.rng.uniform(0.92, 1.08)
                        if i and d >= 0.9 and self.rng.random() < orn: g = 0.065; k = m + (2 if (m % 12) in (0, 2, 4, 5, 7, 9) else 1); out += [(t, g, m, f * 0.9), (t + g, g, k, f * 0.85), (t + 2 * g, u - t - 2 * g, m, f)]
                        else: out.append((t, u - t, m, f))
                    for i in range(len(out) - 1): out[i] = (out[i][0], out[i + 1][0] - out[i][0], *out[i][2:])
                    if kind == 'acordeon':
                        for i, (t, d, m, f) in enumerate(out): a, y = reed(t0 + t, d * 0.96, m, f, seed + i); self.put(bus, a, y, gain, pan)
                    else: self.put(bus, t0 + 0.0, solo([(t + 0.02, d, m, f) for t, d, m, f in out], kind, seed + int(ph[0][0] * 3)), gain, pan)
                ph = []
            else: ph.append(q)
        return end
    def row(self, bus, s, start, v=0.6, art='largo', kind='cuerdas', players=7, gain=1.0, center=0.0, width=0.7, up=0, vowel='o', over=0.06):
        """Una fila de musicos toca la melodia."""
        notes, end = self.line(s, start, v, up)
        for q in notes:
            if q: b, d, m, f = q; t, u = self.at(b), self.at(b + d); self.put(bus, *section(t, (u - t) * (1 + (over if art != 'corto' else -0.35)), m, f * self.rng.uniform(.93, 1.07), players, kind, art, width, center, vowel=vowel), gain)
        return end
    def strum(self, bus, b, ms, d, v, kind='nylon', gain=1.0, pan=0.0, down=True, gap=0.011):
        t = self.at(b) + self.rng.normal(0, 0.005); u = self.at(b + d) - t; o = ms if down else ms[::-1]; g = gap * self.rng.uniform(0.75, 1.3)
        for i, m in enumerate(o):
            for k in ((0, 1) if kind == 'acero' else (0,)): self.put(bus, t + i * g + k * 0.004, pluck(m + (0.05 if k else 0), max(0.1, min(1, v * self.rng.uniform(.8, 1.1) * (0.92 ** i))), max(0.1, u - i * g), kind, int(self.rng.integers(0, 4))), gain * (0.62 if kind == 'acero' else 1), pan + self.rng.normal(0, .02))
    def note(self, bus, b, m, d, v, kind='nylon', gain=1.0, pan=0.0): self.strum(bus, b, [m], d, v, kind, gain, pan)
    def beat(self, bus, b, kind, v=0.7, gain=1.0, pan=0.0, loose=0.006): self.put(bus, self.at(b) + self.rng.normal(0.002, loose), hit(kind, float(np.clip(v * self.rng.uniform(.86, 1.12), 0.1, 1))), gain, pan)


def glue(x, thr=0.35, ratio=2.2, att=0.02, rel=0.25):
    """Compresor suave: junta los instrumentos sin aplastar."""
    e = np.abs(x).max(0); hop = 64; k = np.maximum.reduceat(e, np.arange(0, len(e), hop)); a, r = np.exp(-hop / SR / att), np.exp(-hop / SR / rel); s = np.zeros_like(k); c = 0.0
    for i, q in enumerate(k): c = (a if q > c else r) * (c - q) + q; s[i] = c
    g = np.where(s > thr, (s / thr) ** (1 / ratio - 1), 1.0); return x * np.interp(np.arange(x.shape[1]), np.arange(len(g)) * hop, g)


def write(path, x, kbps=96):
    c = x.shape[0]; x = np.clip(x, -1, 1); raw = (x.T * 32767).astype('<i2').tobytes(); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', str(c), *(['-channel_layout', 'quad'] if c == 4 else []), '-i', '-', *(['-c:a', 'libopus', '-b:a', f'{kbps}k', '-ar', '48000'] if path.endswith('.ogg') else []), path], input=raw, check=True)


def loud(x):
    """Volumen percibido aproximado (LUFS) por tramos."""
    y = shelf(hp(x, 38), 1500, 4); w = int(0.4 * SR); p = np.array([(y[:, i:i + w] ** 2).mean(1).sum() for i in range(0, y.shape[1] - w, w // 2)]); q = -0.691 + 10 * np.log10(p + 1e-12); g = q > -60; m = 10 * np.log10(p[g].mean()) - 0.691 if g.any() else -99; g &= q > m - 10; return 10 * np.log10(p[g].mean()) - 0.691


GRABADO = False
def de_verdad():
    """Pone los instrumentos grabados en lugar de los imitados, si estan las grabaciones. Despues hay que volver a importar los nombres."""
    global pluck, section, solo, hit, GRABADO
    import grabaciones
    if GRABADO: return True
    if not grabaciones.HAY: print('Sin las grabaciones (ver grabaciones.py): se toca con los instrumentos imitados.'); return False
    pluck, section, solo, hit = grabaciones.wrap(dict(globals())); GRABADO = True; return True
