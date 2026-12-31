"""APAGON: ruidos del juego, ambientes de cada etapa y la musica de la entrada.
Uso: python scripts/apagon/efectos.py [efectos|ambientes|entrada|cierre]"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from sonido import *
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'apps', 'screen', 'invitados', 'apagon', 'musica'); os.makedirs(OUT, exist_ok=True)
SLOT = 4.0
ORDER = ['over', 'click', 'open', 'close', 'build', 'no', 'news', 'bad', 'coin', 'era', 'dark', 'power']
rng = np.random.default_rng(5)
def T(d): return np.arange(int(d * SR)) / SR
def N(d): return rng.normal(0, 1, int(d * SR))
def mix(d, *parts):
    y = np.zeros(int(d * SR))
    for t, x, g in parts: i = int(t * SR); L = min(len(x), len(y) - i); y[i:i + L] += x[:L] * g
    return y
def scrape(d, a, b, up=True):
    """Algo pesado que se corre: concreto contra concreto."""
    t = T(d); y = N(d) * (1 + 0.8 * smooth_noise(len(t), 60, rng)); lo, hi = bp(y, a, a * 2.2), bp(y, b, b * 2); k = t / d if up else 1 - t / d; return (lo * (1 - k) + hi * k) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 0.8
def swell(ms, d, v, kind='cuerdas', **k):
    y = np.zeros((2, int((d + 2.2) * SR)))
    for j, m in enumerate(ms): _, x = section(0.2, d, m, v, 6, kind, k.get('art', 'entra'), 0.5, (j / len(ms) - .4), seed=j, vowel=k.get('vowel', 'o'), to=k.get('to', {}).get(m)); L = min(y.shape[1], x.shape[1]); y[:, :L] += x[:, :L]
    return y
def make(n):
    if n == 'over': return hit('madera', .4)[:int(.05 * SR)] * .12
    if n == 'click': return mix(.12, (0, lp(hit('madera', .6), 2600), .5), (.001, lp(hit('cuero', .4), 1200), .35))
    if n == 'open': return mix(.35, (0, scrape(.16, 260, 700), .22), (.13, lp(hit('madera', .6), 1800), .5), (.13, hit('pison', .4), .3))
    if n == 'close': return mix(.3, (0, lp(hit('madera', .5), 1600), .45), (.01, scrape(.13, 240, 600, False), .18))
    if n == 'build': return mix(1.5, (0, hit('pison', 1), .9), (.0, hit('taiko', .6), .35), (.015, lp(burst(.5, 200, 1400, .12), 1500), .28), (.17, hit('madera', .7), .22), (.29, hit('hierro', .5), .20), (.40, hit('madera', .6), .18))
    if n == 'no': return mix(.4, (0, lp(hit('pison', .7), 500), .6), (.13, lp(hit('pison', .6), 420), .5))
    if n == 'news': return mix(.7, (0, bp(N(.12) * (1 + smooth_noise(int(.12 * SR), 90, rng)), 1800, 6500) * np.hanning(int(.12 * SR)), .10), (.10, bp(N(.10), 1500, 5500) * np.hanning(int(.10 * SR)), .08), (.2, hit('aro', .5), .22), (.2, hit('pison', .5), .4))
    if n == 'bad': y = swell([38, 45, 51], 1.1, .7, art='medio'); d = mix(3.3, (0, hit('taiko', .9), .8), (.45, hit('taiko', .6), .5)); return np.stack([d, d]) * .8 + y[:, :len(d)] * .75
    if n == 'coin': return mix(.5, *[(t, bp(burst(.05, 1200, 5200, .006), 1200, 5200) + modes(np.array([2150, 3310, 4170]) * r, [.3, .25, .15], [.035, .03, .025], int(.05 * SR)), g) for t, r, g in ((0, 1, .22), (.045, 1.07, .16), (.085, .94, .2), (.15, 1.02, .1))])
    if n == 'era':
        y = swell([50, 57, 62, 66, 69], 2.0, .8, art='medio'); z = swell([50, 57, 62], 1.9, .85, 'metal', art='medio'); v = swell([62, 66, 69, 74], 1.9, .8, 'voz', art='largo', vowel='a'); d = mix(3.9, (0, hit('taiko', 1), 1), (.32, hit('bombo', .7), .5), (.48, hit('bombo', .8), .6), (.65, hit('taiko', 1), .9), (.65, hit('platillo', .7), .28)); L = len(d); out = np.stack([d, d]) * .7
        for q, g in ((y, .8), (z, 1.0), (v, .45)): out[:, :min(L, q.shape[1])] += q[:, :L] * g
        return out
    if n == 'dark':
        t = T(2.6); f = 34 + 86 * np.exp(-t / .42); ph = np.cumsum(f) / SR; hum = lp(saw(ph, f / SR) + .5 * saw(ph * 2.01, 2.01 * f / SR), 520) * np.exp(-t / .75) * .5; return mix(2.8, (0, hum, .8), (0, hit('pison', 1), .9), (.01, burst(.2, 900, 3200, .014), .35), (.16, hit('hierro', .5), .18), (.34, lp(hit('taiko', .8), 300), .6))
    if n == 'power':
        t = T(1.5); buzz = bp(saw(np.cumsum(np.full(len(t), 120.)) / SR, np.full(len(t), 120 / SR)), 240, 2600); g = np.zeros(len(t))
        for a, b in ((0, .07), (.21, .25), (.39, 1.5)): g[int(a * SR):int(b * SR)] = 1
        return mix(1.7, (0, buzz * lp(g, 120, 1) * np.exp(-t / .55), .20), *[(q, hit('aro', .5), .22) for q in (0, .21, .39)], (.39, hit('pison', .6), .4))
def burst(d, a, b, tau): return bp(N(d), a, b) * np.exp(-T(d) / tau)

def effects():
    small, big = room(.55, .006, .8), room(2.0, .018); out = np.zeros((2, int(SLOT * len(ORDER) * SR)))
    for i, n in enumerate(ORDER):
        y = make(n); y = np.stack([y, y]) if y.ndim == 1 else y; wide = n in ('era', 'bad', 'dark'); y = y + wet(y, big if wide else small)[:, :y.shape[1]] * (.4 if wide else .16); y = y[:, :int((SLOT - .06) * SR)]; k = min(2000, y.shape[1] // 3); y[:, -k:] *= np.linspace(1, 0, k)
        y = np.pad(y, ((0, 0), (0, int(.12 * SR)))); lv = {'over': .05, 'click': .28, 'open': .32, 'close': .24, 'build': .7, 'no': .4, 'news': .36, 'bad': .62, 'coin': .26, 'era': .85, 'dark': .85, 'power': .5}[n]; y *= lv / np.abs(y).max(); a = int(i * SLOT * SR); L = min(y.shape[1], int(SLOT * SR)); out[:, a:a + L] = y[:, :L]
    write(os.path.join(OUT, 'efectos.ogg'), out, 80); print('efectos', out.shape[1] / SR, 's')

def ambient():
    D = 34; n = D * SR; X = 3 * SR
    def wind(a, b, g): return np.stack([bp(rng.normal(0, 1, n + X), a, b) * (1 + .6 * smooth_noise(n + X, .35, rng)) for _ in (0, 1)]) * g
    def drop(y, t, x, pan, g): i = int(t * SR); L = min(len(x), y.shape[1] - i); a = (pan + 1) * np.pi / 4; y[0, i:i + L] += x[:L] * np.cos(a) * g; y[1, i:i + L] += x[:L] * np.sin(a) * g
    def bird(kind):
        m = {0: (3, .09, 3100, 900), 1: (6, .05, 4300, 500), 2: (2, .19, 2300, -500)}[kind]; y = []
        for i in range(m[0]): t = T(m[1] * rng.uniform(.85, 1.15)); u = t / t[-1]; f = m[2] * rng.uniform(.96, 1.04) + m[3] * (np.sin(np.pi * u) - .3 * u); y += [np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * u) ** 1.2, np.zeros(int(.035 * SR))]
        return np.concatenate(y)
    def car(d, lo, hi): t = T(d); u = (t / d - .5) * 2; return bp(N(d), lo, hi) * np.exp(-(u * 2.4) ** 2) * (1 + .15 * smooth_noise(len(t), 8, rng))
    for name in ('barrio', 'industria', 'concreto', 'neon'):
        y = wind(120, 700, .05)
        if name == 'barrio':
            y += wind(700, 3000, .010)
            for _ in range(26): drop(y, rng.uniform(0, D), bird(int(rng.integers(0, 3))), rng.uniform(-.9, .9), rng.uniform(.010, .05))
            for _ in range(5): drop(y, rng.uniform(0, D), lp(hit('madera', .5), 1500), rng.uniform(-.7, .7), .05)
        elif name == 'industria':
            y += wind(45, 160, .10)
            for i in range(D * 2): 
                if i % 8 < 6: drop(y, i / 2 + abs(rng.normal(0, .01)), lp(hit('hierro', .5), 900), -.4, .035); 
            for _ in range(7): drop(y, rng.uniform(0, D), hit('vapor', .7), rng.uniform(-.8, .8), .06)
            for _ in range(8): drop(y, rng.uniform(0, D - 5), car(rng.uniform(3, 5), 90, 700), rng.uniform(-.7, .7), .05)
        else:
            y += wind(40, 130, .10)
            for _ in range(20): drop(y, rng.uniform(0, D - 3), car(rng.uniform(2, 5), 110, 1300 if name == 'neon' else 900), rng.uniform(-.9, .9), rng.uniform(.03, .08))
            if name == 'neon': t = np.arange(n + X) / SR; y += (np.sin(2 * np.pi * 60 * t) * .012 + np.sin(2 * np.pi * 120 * t + 1) * .006 + bp(saw(t * 120, np.full(len(t), 120 / SR)), 900, 3000) * .0012) * (1 + .3 * smooth_noise(n + X, 1, rng)); 
        y = y + wet(y, room(1.6))[:, :n + X] * .35; k = np.linspace(0, 1, X); y[:, :X] = y[:, :X] * np.sqrt(k) + y[:, n:n + X] * np.sqrt(1 - k); y = y[:, :n]; y *= db(-30 - loud(y)); write(os.path.join(OUT, f'aire-{name}.ogg'), y, 56); print('aire', name, round(loud(y), 1))

def entrance():
    import sonido; sonido.de_verdad(); globals().update({k: getattr(sonido, k) for k in ('pluck', 'section', 'solo', 'hit')})
    s = Song(104, 9, 2, .004); D = 10.4; n = int(D * SR); y = np.zeros((2, n)); ir = room(2.8, .02); cut = 5.13
    def put(t, x, g): x = np.stack([x, x]) if x.ndim == 1 else x; i = int(t * SR); x = x[:, max(0, -i):]; i = max(0, i); L = min(x.shape[1], n - i); y[:, i:i + L] += x[:, :L] * g
    beat = cut / 8
    for k in range(32): 
        u = k / 32; ms = (38, 45, 50, 53) if k < 16 else (38, 46, 50, 53) if k < 24 else (45, 49, 52, 57); t, x = section(k * beat / 4 + .02, .12, ms[(0, 2, 1, 3)[k % 4]] + 12, .3 + .6 * u, 6, 'cuerdas', 'corto', .7, 0, seed=k); put(t, x, 1.0)
    for m, to in ((50, 50), (57, 57), (62, 64), (65, 69), (74, 76)): t, x = section(.1, cut - .25, m, .85, 6, 'cuerdas', 'entra', .8, 0, seed=m, to=to); put(t, x * np.linspace(.15, 1.15, x.shape[1]), .75)
    for m in (50, 57, 62): t, x = section(cut / 2, cut / 2 - .1, m, .85, 5, 'metal', 'entra', .6, 0, seed=m); put(t, x * np.linspace(.2, 1.2, x.shape[1]), 1.5)
    for m in (62, 65, 69, 74): t, x = section(cut * .4, cut * .6 - .1, m, .8, 7, 'voz', 'entra', .9, 0, seed=m, vowel='a'); put(t, x * np.linspace(.2, 1.1, x.shape[1]), .8)
    for i, m in enumerate((38, 38, 38, 38, 38, 38, 38, 38)): put(i * beat, hit('taiko', .5 + i * .06), .75)
    for k in range(16, 32): put(k * beat / 4, hit('bombo' if k % 2 else 'tambora', .3 + .6 * (k - 16) / 16), .45)
    y[:, int(cut * SR):] = 0; f = int(.012 * SR); y[:, int(cut * SR) - f:int(cut * SR)] *= np.linspace(1, 0, f); y *= .30 / (np.abs(y).max() + 1e-9) * 2.4; y += wet(y, ir)[:, :n] * .5
    put(cut + .02, hit('taiko', 1), .8); t, x = section(cut + .1, 1.4, 26, .6, 5, 'cuerdas', 'largo', .5, 0); put(t, lp(x, 400), .5)
    v = solo([(.02, .95, 57, .5), (.97, .33, 62, .55), (1.3, 1.1, 60, .6)], 'chelo', 3); v = np.stack([v, v]); v = v / np.abs(v).max() * .26; q = np.pad(v, ((0, 0), (int(7.85 * SR), n)))[:, :n]; y += q + wet(q, ir)[:, :n] * .5
    y = glue(y); y *= .9 / np.abs(y).max(); y[:, -int(.8 * SR):] *= np.linspace(1, 0, int(.8 * SR)); write(os.path.join(OUT, 'entrada.ogg'), y, 112); print('entrada', round(loud(y), 1))

def closing(path, lands):
    """El final del logo animado: la frase del chelo de la entrada, que aqui si llega a casa, y las cuerdas que la reciben.
    Despues, un bajo de cuerda por cada letra de goma que cae (`lands`, en segundos) y el acorde de llegada."""
    import sonido; sonido.de_verdad(); globals().update({k: getattr(sonido, k) for k in ('section', 'solo', 'hit', 'pluck')})
    D = 8.67; n = int(D * SR); y = np.zeros((2, n)); ir = room(3.0, .02)
    def put(t, x, g): x = np.stack([x, x]) if x.ndim == 1 else x; i = max(0, int(t * SR)); L = min(x.shape[1], n - i); y[:, i:i + L] += x[:, :L] * g
    v = solo([(.02, .95, 57, .5), (.97, .33, 62, .55), (1.3, .42, 64, .6), (1.72, 2.45, 66, .62)], 'chelo', 3); put(0, v / np.abs(v).max(), .30)
    bed = np.zeros((2, n))
    for m, a, g in ((38, 1.5, 1.0), (45, 1.6, .8), (50, 1.55, .8), (57, 1.8, .7), (62, 2.1, .6), (69, 2.5, .4)):
        t, x = section(a, 4.1 - a, m, .5, 7, 'cuerdas', 'entra', .8, 0, seed=m); i = max(0, int(t * SR)); L = min(x.shape[1], n - i); bed[:, i:i + L] += x[:, :L] * g
    y += bed / np.abs(bed).max() * .34; put(1.62, hit('taiko', .5), .22)
    # Goma: la nota del bajo cae y vuelve a subir, como un caucho que se estira.
    def boing(m, v, wob):
        x = pluck(m, v, 1.4, 'bajo'); x = x if x.ndim == 1 else x.mean(0); t = np.arange(len(x)) / SR; rate = 1 + wob * np.exp(-t * 5.5) * np.cos(2 * np.pi * 3.4 * t); return np.interp(np.cumsum(rate), np.arange(len(x)), x, right=0) * np.exp(-t * 2.2) / (np.abs(x).max() + 1e-9)
    for i, (t, m) in enumerate(zip(lands, (38, 45, 50, 54, 26 + 12, 57))):
        big = i == 4; put(t, boing(m, .95 if big else .7, .22 if big else .16), .34 if big else .2); put(t, hit('taiko', .8 if big else .3), .26 if big else .06)
    for m, g in ((50, .2), (57, .17), (62, .15), (66, .13), (69, .1)): t, x = section(lands[4] + .02, 2.0, m, .45, 6, 'cuerdas', 'medio', .8, 0, seed=m); put(t, x / np.abs(x).max() * np.linspace(1, .35, x.shape[1]), g * .75)
    y += wet(y, ir)[:, :n] * .55; y = glue(y); y *= .8 / np.abs(y).max(); y[:, -int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR)) ** 1.5; write(path, y, 160); print('cierre', round(loud(y), 1))

if __name__ == '__main__':
    if sys.argv[1:2] == ['cierre']: closing(sys.argv[2], [float(q) for q in sys.argv[3:]]); sys.exit()
    for w in sys.argv[1:] or ('efectos', 'ambientes', 'entrada'): {'efectos': effects, 'ambientes': ambient, 'entrada': entrance}[w]()
