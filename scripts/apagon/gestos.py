"""APAGON: los sonidos de cada cosa que se hace (gestos) y los de lo que queda cerca de la camara (cerca).
Uso: python scripts/apagon/gestos.py [gestos|cerca]
El orden de ORDER y de NEAR es el mismo que lee sound.ts. Nada de campanas ni pitidos: madera, papel, hierro, cuero, cuerda y voces."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from sonido import *
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'apps', 'screen', 'invitados', 'apagon', 'musica')
SLOT = 2.6
ORDER = ['pick', 'done', 'demolish', 'upgrade', 'repair', 'switch', 'pause', 'go', 'pay', 'pact', 'letter', 'push', 'crowd', 'siren', 'cheer', 'fly', 'vote', 'spy', 'slide', 'layer']
LEVEL = {'pick': .2, 'done': .42, 'demolish': .8, 'upgrade': .6, 'repair': .5, 'switch': .4, 'pause': .3, 'go': .3, 'pay': .3, 'pact': .5, 'letter': .32, 'push': .8, 'crowd': .4, 'siren': .22, 'cheer': .45, 'fly': .35, 'vote': .55, 'spy': .4, 'slide': .1, 'layer': .2}
FAR = {'push', 'crowd', 'siren', 'cheer', 'vote', 'demolish'}
NEAR, LOOP = ['rio', 'obra', 'gente', 'fabrica', 'fuego'], 8
def T(d): return np.arange(int(d * SR)) / SR

def make(n, rng):
    N = lambda d: rng.normal(0, 1, int(d * SR))
    def mix(d, *parts):
        y = np.zeros(int(d * SR))
        for t, x, g in parts: i = int(t * SR); L = min(len(x), len(y) - i); y[i:i + L] += x[:L] * g
        return y
    def puff(d, a, b): return bp(N(d), a, b) * np.hanning(int(d * SR))
    def ratchet(k, gap, a=900, b=4200): return [(i * gap + rng.normal(0, .003) + .004, bp(N(.03), a, b) * np.exp(-T(.03) / .004), .3 + .03 * i) for i in range(k)]
    if n == 'pick': return mix(.16, (0, puff(.05, 1800, 6000), .16), (.03, lp(hit('madera', .5), 1700), .5))
    if n == 'done':
        g = np.zeros(int(1.9 * SR))
        for i, m in enumerate((50, 57, 62, 66)): x = pluck(m, .62 - .05 * i, 1.6, 'nylon', i); k = int((.27 + i * .028) * SR); L = min(len(x), len(g) - k); g[k:k + L] += x[:L]
        g = sg.oaconvolve(g, body('guitarra'))[:len(g)]; return mix(1.9, (0, lp(hit('madera', .8), 2600), .5), (.12, lp(hit('madera', .6), 2200), .4), (0, g / np.abs(g).max(), .62))
    if n == 'demolish':
        t = T(2.5); roll = lp(N(2.5), 210) * np.exp(-t / .55) * np.clip(t / .03, 0, 1) * 3; dust = bp(N(2.5), 900, 5200) * np.clip(t / .3, 0, 1) * np.exp(-t / .6) * .10; bits = []
        for _ in range(46): q = float(rng.exponential(.42)); w = rng.uniform(.03, .12); f = rng.uniform(180, 1500); bits.append((min(q, 2.2), bp(N(w), f, f * 2.4) * np.exp(-T(w) / (w * .22)), rng.uniform(.1, .5) * np.exp(-q / 1.1)))
        return mix(2.5, (0, hit('pison', 1), .9), (.06, hit('taiko', .8), .5), (0, roll, .5), (0, dust, 1), *bits)
    if n == 'upgrade': return mix(1.3, *ratchet(9, .052), (.5, hit('pison', .9), .7), (.51, lp(hit('hierro', .6), 1500), .35), (.68, lp(hit('madera', .6), 2200), .3))
    if n == 'repair': return mix(1.1, *[(q, lp(hit('hierro', v), 2100), v) for q, v in ((0, .55), (.19, .7), (.39, .6))], *[(.62 + a, b, c * .7) for a, b, c in ratchet(5, .045)])
    if n == 'switch': t = T(.3); return mix(.4, (0, bp(N(.02), 900, 4000) * np.exp(-T(.02) / .003), .5), (.018, lp(hit('hierro', .5), 900), .5), (.02, hit('pison', .5), .5), (.03, np.sin(2 * np.pi * 60 * t) * np.exp(-t / .09), .25))
    if n == 'pause': return mix(.4, (0, lp(hit('cuerito', .5), 1500), .5), (.085, lp(hit('cuero', .6), 1000), .6))
    if n == 'go': return mix(.4, (0, lp(hit('cuero', .5), 1100), .5), (.085, lp(hit('cuerito', .6), 1900), .55))
    if n == 'pay': return mix(.5, *[(i * .048 + rng.normal(0, .005) + .01, puff(rng.uniform(.03, .045), 1300, 5200), .5 - .05 * i) for i in range(6)], (.32, lp(hit('madera', .4), 1400), .4))
    if n == 'pact':
        d = .62; t = T(d); pen = bp(N(d), 2400, 7200) * np.clip(smooth_noise(len(t), 13, rng) + .25, 0, 1) * np.hanning(len(t)) ** .4; return mix(1.3, (0, pen, .30), (.72, hit('pison', .7), .7), (.722, lp(hit('madera', .7), 1500), .5))
    if n == 'letter':
        d = .75; y = np.zeros(int(d * SR))
        for _ in range(70): i = int(rng.beta(1.4, 2.2) * (d - .03) * SR); w = int(rng.uniform(.002, .012) * SR); y[i:i + w] += rng.normal(0, 1, w) * np.hanning(w) * rng.uniform(.2, 1)
        return mix(.85, (0, bp(y, 900, 6500), 1), (.05, puff(.28, 500, 2600), .3), (.45, puff(.2, 700, 3200), .22))
    if n == 'push':
        y = np.zeros(int(2.55 * SR)); x = [section(0, 1.3, m, .8, 5, 'metal', 'entra', seed=m, to=m + 1)[1].mean(0) for m in (38, 45)]; L = min(len(y), min(len(q) for q in x)); y[:L] = sum(q[:L] for q in x); y /= np.abs(y).max()
        return mix(2.55, (0, y, .5), *[(q, hit('taiko', v), v) for q, v in ((0, .9), (.36, .55), (.54, .65), (.72, .95), (1.08, .6), (1.26, .7), (1.44, 1))])
    if n == 'crowd': t = T(2.55); return babble(2.55, 18, rng, 1.25) * np.sin(np.pi * np.clip(t / 2.55, 0, 1)) ** .5
    if n == 'siren': t = T(2.5); f = 560 + 300 * np.sin(2 * np.pi * (t / 1.7 - .25)); return lp(np.sin(2 * np.pi * np.cumsum(f) / SR) + .25 * saw(np.cumsum(f) / SR, f / SR), 1300) * np.sin(np.pi * t / 2.5) ** .8
    if n == 'cheer':
        c = [(float(np.clip(rng.normal(.8, .55), 0, 2.2)), hit('palmas', rng.uniform(.3, .8)), rng.uniform(.12, .4)) for _ in range(80)]; b = babble(2.5, 14, rng, 1.6, 'ao'); return mix(2.5, *c, (0, b * np.sin(np.pi * T(2.5) / 2.5) ** .7, .45))
    if n == 'fly': t = T(1.7); u = t / 1.7; a, b = bp(N(1.7), 160, 520), bp(N(1.7), 600, 2400); return (a * (1 - .5 * u) + b * .35 * np.sin(np.pi * u) ** 2) * np.sin(np.pi * u) ** 1.4
    if n == 'vote': return mix(1.3, *[(q, lp(hit('madera', v), 1900), v) for q, v in ((0, .8), (.27, 1))], (0, hit('pison', .5), .35), (.27, hit('pison', .7), .5))
    if n == 'spy': k = [(q, bp(N(.03), 1700, 6000) * np.exp(-T(.03) / .005), .4) for q in (0, .055)]; return mix(1.4, *k, (.35, hit('bombo', .4), .5), (.58, hit('bombo', .3), .36), (1.0, k[0][1], .3), (1.05, k[1][1], .25))
    if n == 'slide': return mix(.05, (0, lp(hit('madera', .4), 2400)[:int(.045 * SR)], .5))
    if n == 'layer': t = T(.14); return mix(.24, (0, bp(N(.14), 700, 2600) * np.sin(np.pi * t / .14), .3), (.12, lp(hit('aro', .4), 2200), .4))
    raise ValueError(n)

def babble(d, voices, rng, speed=1.0, vowels='aeou'):
    """Gente hablando a la vez: silabas sueltas, ninguna palabra."""
    n = int(d * SR); y = np.zeros(n); have = [v for v in vowels if v in FORM] or list(FORM)
    for _ in range(voices):
        f0 = rng.uniform(95, 150) if rng.random() < .55 else rng.uniform(170, 260); t = rng.uniform(0, .3); g = rng.uniform(.3, 1)
        while t < d - .1:
            w = min(rng.uniform(.11, .26) / speed, d - t - .01); k = int(w * SR); q = np.linspace(0, 1, k); f = f0 * (1 + rng.normal(0, .12) + rng.uniform(-.12, .12) * q); x = formant(lp(saw(np.cumsum(f) / SR + rng.random(), f / SR), 2600, 1) + rng.normal(0, .05, k), have[int(rng.integers(len(have)))]); i = int(t * SR)
            y[i:i + k] += x[:len(y[i:i + k])] * np.sin(np.pi * q) ** .7 * g; t += w + (rng.exponential(.5) if rng.random() < .25 else rng.uniform(.0, .06))
    y = lp(y, 3000); return y / (np.abs(y).max() + 1e-9)

def finish(y, level, tail=.12):
    k = min(1500, len(y) // 3); y = y.copy(); y[-k:] *= np.linspace(1, 0, k); y[:24] *= np.linspace(0, 1, 24); return y * level / (np.abs(y).max() + 1e-9)

def gestures():
    small, big = room(.5, .005, .8), room(1.7, .016); m = int(SLOT * SR); out = np.zeros((1, m * len(ORDER)))
    for i, n in enumerate(ORDER):
        rng = np.random.default_rng(100 + sum(map(ord, n))); y = np.pad(make(n, rng), (0, int((.7 if n in FAR else .15) * SR)))[:m - int(.05 * SR)]; y = y / (np.abs(y).max() + 1e-9); q = wet(np.stack([y, y]), big if n in FAR else small)[:, :len(y)].mean(0); y = finish(y + q * (.45 if n in FAR else .15), LEVEL[n]); out[0, i * m:i * m + len(y)] = y
        print(f'{n:9} {len(y) / SR:.2f} s  pico {np.abs(y).max():.2f}  centro {centre(y):5.0f} Hz')
    write(os.path.join(OUT, 'gestos.ogg'), out, 56)

def centre(y): s = np.abs(np.fft.rfft(y)); return float((s * np.fft.rfftfreq(len(y), 1 / SR)).sum() / s.sum())

def around():
    n, X = LOOP * SR, SR; ir = room(1.2); out = []
    for j, name in enumerate(NEAR):
        rng = np.random.default_rng(40 + j); N = lambda k: rng.normal(0, 1, k); y = np.zeros(n)
        def drop(t, x, g):  # da la vuelta: lo que se pasa del final cae al principio, y el corte no se oye
            i = (int(t * SR) + np.arange(len(x))) % n; np.add.at(y, i, x * g)
        def bed(a, b, g, wave=.4, rate=1.5): x = bp(N(n + X), a, b) * (1 + wave * smooth_noise(n + X, rate, rng)); k = np.linspace(0, 1, X); x[:X] = x[:X] * np.sqrt(k) + x[n:] * np.sqrt(1 - k); return x[:n] * g
        if name == 'rio':
            y += bed(250, 900, .5) + bed(900, 3200, .22, .7, 5)
            for _ in range(150): w = rng.uniform(.02, .07); t = T(w); f = rng.uniform(350, 1100) * (1 + t / w * rng.uniform(.1, .7)); drop(rng.uniform(0, LOOP), np.sin(2 * np.pi * np.cumsum(f) / SR) * np.hanning(len(t)), rng.uniform(.03, .16))
        elif name == 'obra':
            y += bed(45, 150, .35, .2)
            for a, gap in ((.3, .42), (3.4, .36), (6.1, .4)):
                for i in range(5): drop(a + i * gap + rng.normal(0, .015), lp(hit('hierro' if a != 3.4 else 'madera', .6), 1900), rng.uniform(.5, .8))
            for a, w in ((2.5, .7), (5.2, .6)): t = T(w); drop(a, bp(N(len(t)), 400, 1900) * (.4 + .6 * (np.sin(2 * np.pi * 27 * t) > 0)) * np.sin(np.pi * t / w) ** .4, .28)
            for a in (1.9, 4.9, 7.6): drop(a, hit('pison', .7), .5)
        elif name == 'gente': y += babble(LOOP, 26, rng) + np.roll(babble(LOOP, 12, rng, .8), n // 3) * .5
        elif name == 'fabrica':
            t = np.arange(n) / SR; y += (np.sin(2 * np.pi * 50 * t) + .5 * np.sin(2 * np.pi * 100 * t + 1)) * .22 + bed(60, 240, .4, .2)
            for i in range(10): drop(i * .8, lp(hit('pison', .8), 420), .7); drop(i * .8 + .4, lp(hit('hierro', .4), 800), .25)
            for a in (1.1, 4.3, 6.7): drop(a, hit('vapor', .7), .5)
        else:
            y += bed(60, 320, .6, .7, 6)
            for _ in range(210): w = rng.uniform(.002, .018); k = int(w * SR); drop(rng.uniform(0, LOOP), bp(rng.normal(0, 1, k + 40), 900, 5500) * np.exp(-np.arange(k + 40) / (k * .3)), rng.uniform(.1, 1) ** 2)
        s = np.stack([y, y]); tail = wet(np.concatenate([s, s], 1), ir)[:, n:2 * n].mean(0); y = y + tail * .25; y *= db(-24 - loud(np.stack([y, y]))); print(f'{name:8} pico {np.abs(y).max():.2f}  centro {centre(y):5.0f} Hz  salto al repetir {abs(y[0] - y[-1]):.3f}'); out.append(np.clip(y, -.95, .95))
    write(os.path.join(OUT, 'cerca.ogg'), np.concatenate(out)[None], 64)

if __name__ == '__main__':
    for w in sys.argv[1:] or ('gestos', 'cerca'): {'gestos': gestures, 'cerca': around}[w]()
