"""APAGON: instrumentos grabados de verdad, para tocar las mismas piezas que ya estaban escritas.

Dos bancos de dominio publico (CC0), que no se guardan en el repositorio:
  VSCO 2 Community Edition    https://github.com/sgossner/VSCO-2-CE
  Spanish Classical Guitar    https://freepats.zenvoid.org/Guitar/acoustic-guitar.html
Se buscan en .tmp/grab (o en la carpeta de la variable APAGON_GRABACIONES): `vsco/` y `guitarra/x/`.
Sin ellos, `sonido.py` toca con sus propios instrumentos y lo avisa.

De aqui salen guitarra, arpa, contrabajo, cuerdas, metales, violin, chelos, flauta y cueros grandes.
Las voces, el tiple, el acordeon y los hierros los sigue fabricando `sonido.py`.
"""
import os, re, warnings
import numpy as np
from scipy import ndimage as nd, signal as sg
from scipy.io import wavfile

SR = 44100
DIR = os.environ.get('APAGON_GRABACIONES') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '.tmp', 'grab')
VS, GU = os.path.join(DIR, 'vsco'), os.path.join(DIR, 'guitarra', 'x', 'SpanishClassicalGuitar-SFZ-20190618', 'samples')
HAY = os.path.isdir(VS) and os.path.isdir(GU)
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
# carpeta, cuantas octavas corre el nombre del archivo, y de que nota a que nota se usa
SETS = {'violines': ('Strings/Violin Section/susVib', 12), 'violas': ('Strings/Viola Section/susvib', 12), 'chelos': ('Strings/Cello Section/susvib', 12), 'bajos': ('Strings/Solo Contrabass/SusVib', 12),
        'violines-c': ('Strings/Violin Section/Spic', 12), 'violas-c': ('Strings/Viola Section/spic', 12), 'chelos-c': ('Strings/Cello Section/spic', 12), 'bajos-c': ('Strings/Solo Contrabass/Spic', 12),
        'violin': ('Strings/Solo Violin/Arco Vib', 0), 'trompa': ('Brass/F Horn/sus', 12), 'trombon': ('Brass/Tenor Trombone/sus', 12), 'flauta': ('Woodwinds/Flute/susNV', 12), 'arpa': ('Strings/Harp', 0), 'pizz': ('Strings/Solo Contrabass/Pizz', 12), 'guitarra': (None, 0)}
FORCE = {'ppp': 0, 'pp': 1, 'p': 2, 'mp': 3, 'mf': 4, 'f': 5, 'ff': 6, 'fff': 7}
SKIN = {'bombo': [('VSCO 1 Percussion/drums/bass', r'^bdrum_(p+|mp|mf|f+)_\d')], 'taiko': [('VSCO 1 Percussion/drums/other/ethnic/giant/mallet', r'_hit_(p+|mp|mf|f+)_\d')], 'tambora': [('VSCO 1 Percussion/drums/tenor/tenor_lower', r'^tenor_(p+|mp|mf|f+)_\d')],
        'cuero': [('VSCO 1 Percussion/drums/other/ethnic/congo/open', r'^ethnicLowOpen_hit_(p+|mp|mf|f+)_\d')], 'cuerito': [('VSCO 1 Percussion/drums/other/ethnic/congo/open', r'^ethnicHighOpen_hit_(p+|mp|mf|f+)_\d'), ('VSCO 1 Percussion/drums/other/ethnic/congo/muted', r'^ethnicHigh_hit_(p+|mp|mf|f+)_\d')]}


def read(p):
    with warnings.catch_warnings(): warnings.simplefilter('ignore'); sr, x = wavfile.read(p)
    x = x.astype(np.float64) / (np.iinfo(x.dtype).max if x.dtype.kind == 'i' else 1); x = x.T if x.ndim == 2 else np.stack([x, x])
    return sg.resample_poly(x, SR, sr, axis=1) if sr != SR else x


def env(x, w=0.02):
    e = np.abs(x).mean(0); k = int(w * SR); c = np.cumsum(np.pad(e, (k, 0))); return (c[k:] - c[:-k]) / k


def tuning(x, m):
    """Cuantos centavos se aparta de la nota `m`."""
    y = x.mean(0)[int(.2 * SR):int(2.4 * SR)]; n = len(y)
    if n < SR * .1: return 0
    P = np.abs(np.fft.rfft(y * np.hanning(n), 2 * n)) ** .5; fr = np.fft.rfftfreq(2 * n, 1 / SR); cs = np.arange(-45, 46, 3); h = np.arange(1, 9); f0 = 440 * 2 ** ((m - 69) / 12)
    sc = [np.sum(np.interp(f0 * 2 ** (c / 1200) * h, fr, P) * .86 ** h) for c in cs]; return int(cs[int(np.argmax(sc))])


class Note:
    """Una nota grabada: empieza en el ataque, afinada y a volumen parejo."""
    def __init__(self, path, m, layer, rr): self.path, self.m, self.layer, self.rr, self.x = path, m, layer, rr, None
    def load(self):
        if self.x is None:
            # Ya preparada se guarda al lado: leer y afinar cientos de archivos toma minutos.
            memo = os.path.join(DIR, 'listas', re.sub(r'\W+', '_', os.path.relpath(self.path, DIR)) + f'_{self.m}.npz')
            if os.path.exists(memo): z = np.load(memo); self.x, (self.raw, self.level, self.off) = z['x'], (float(q) for q in z['k']); self.n = self.x.shape[1]; return self
            x = read(self.path); x = sg.sosfilt(sg.butter(2, max(25, 440 * 2 ** ((self.m - 69) / 12) * .55) if self.m else 28, 'high', fs=SR, output='sos'), x, axis=1); e = env(x); on = int(np.argmax(e > e.max() * (.12 if self.m else .2))); a = max(0, on - int(.022 * SR)); x = x[:, a:a + 10 * SR]
            self.raw = float(np.abs(x).max()); body = x[:, int(.25 * SR):int(2.2 * SR)]; self.level = float(np.sqrt((body ** 2).mean())) + 1e-9; self.off = tuning(x, self.m) if self.m else 0
            self.n = x.shape[1]; self.x = np.stack([nd.spline_filter1d(q, 3) for q in x]).astype(np.float32); os.makedirs(os.path.dirname(memo), exist_ok=True); np.savez(memo, x=self.x, k=[self.raw, self.level, self.off])
        return self
    def at(self, pos): return np.stack([nd.map_coordinates(q, [pos], order=3, prefilter=False, mode='constant') for q in self.x])


_sets = {}
def bank(name):
    if name not in _sets:
        rel, up = SETS[name]; d = os.path.join(VS, rel) if rel else GU; out = []
        for f in sorted(os.listdir(d)):
            k = re.search(r'(?:^|_)([A-G])(#?)(\d)(?:_|\.wav$)', f)
            if not k or not f.endswith('.wav'): continue
            v = re.search(r'_v(\d)', f); r = re.search(r'(?:rr|RR)(\d)|_v\d_(\d)\.wav$', f); out.append(Note(os.path.join(d, f), NOTE[k[1]] + len(k[2]) + 12 * (int(k[3]) + 1) + up, int(v[1]) if v else 1, int(r[1] or r[2]) if r else 1))
        _sets[name] = out
    return _sets[name]


def pick(name, m, v, rr=0):
    """La grabacion mas cercana a la nota, en la capa que corresponde a la fuerza."""
    b = bank(name); near = min({q.m for q in b}, key=lambda k: abs(k - m)); b = [q for q in b if q.m == near]; ls = sorted({q.layer for q in b}); L = ls[min(len(ls) - 1, int(np.clip(v, 0, .999) * len(ls)))]; b = [q for q in b if q.layer == L]; return b[rr % len(b)].load()


def take(q, m, n, start=0.0, rng=None):
    """Lee la nota `q` como si sonara en `m` (numero o curva por muestra), desde `start` segundos. Si no alcanza, se queda en la parte tenida."""
    rate = 2 ** ((np.asarray(m, float) - q.m - q.off / 100) / 12) * np.ones(n); pos = start * SR + np.cumsum(rate) - rate[0]; end = q.n - int(.9 * SR)
    if pos[-1] < end or end < 2.5 * SR: return q.at(pos)
    # Da la vuelta dentro de lo tenido, fundiendo medio segundo.
    lo, X = int(max(start + .8, end / SR * .35) * SR), int(.5 * SR); span = end - lo - X; out = q.at(np.where(pos < end, pos, -1e9)); k = 1
    fade = lambda p, a: np.clip((p - a) / X, 0, 1); out *= np.cos(fade(pos, end - X) * np.pi / 2)
    while True:
        p = pos - k * span; g = np.sin(fade(p, lo) * np.pi / 2) * np.cos(fade(p, end - X) * np.pi / 2) * (p > lo); out += q.at(np.where((p > lo) & (p < end), p, -1e9)) * g; k += 1
        if pos[-1] - k * span <= lo: return out


def side(x, c):
    """Corre un sonido estereo hacia un lado sin perder la sala en que se grabo."""
    a = (np.clip(c, -1, 1) + 1) * np.pi / 4; return np.stack([x[0], x[1]]) * np.array([[np.cos(a)], [np.sin(a)]]) * 1.41


def rows(m, players):
    """Que filas de la orquesta tocan esa nota, y con cuanto peso."""
    if m < 36: return [('bajos', 1.0)]
    if m < 48: return [('chelos', 1.0), ('bajos', .45)] if players >= 6 else [('chelos', 1.0)]
    if m < 55: return [('chelos', 1.0), ('violas', .5)] if players >= 6 else [('chelos', 1.0)]
    if m < 62: return [('violas', 1.0), ('chelos', .45)] if players >= 7 else [('violas', 1.0)]
    if m < 69: return [('violines', .8), ('violas', .7)]
    return [('violines', 1.0)]


def section(t0, d, m, v, players, kind, art, center, seed, to):
    rng = np.random.default_rng(seed + int(m * 97) + int(t0 * 1000) % 100003); short = art == 'corto'; A, L = {'largo': (.10, .34), 'medio': (.04, .20), 'corto': (.002, .16), 'entra': (.60, .60)}[art]; lead = .06; n = int((d + L + lead * 2 + .05) * SR); t = np.arange(n) / SR; out = np.zeros((2, n))
    who = rows(m, players) if kind == 'cuerdas' else [('trompa', 1.0), *([('trombon', .6)] if v > .55 and 40 <= m < 60 else [])] if m >= 40 else [('trombon', 1.0)]
    s0 = lead + rng.normal(0, .008); on = np.clip((t - s0 + .012) / max(A, .004), 0, 1); on = on * on * (3 - 2 * on) if A > .05 else on; off = np.clip((s0 + d + L - t) / L, 0, 1) ** 1.5; bend = m + (np.clip((t - s0) / d, 0, 1) ** 2 * (to - m) if to is not None else 0) + rng.normal(0, .02); k0 = max(0, int((s0 - .02) * SR)); cur = bend[k0:] if to is not None else m + rng.normal(0, .02)
    for name, w in who:
        if short:
            q = pick(name + '-c', m, v, int(rng.integers(0, 2))); y = take(q, cur, n - k0) / (q.raw + 1e-9) * 1.1
        else:
            # Suave y fuerte suenan distinto: al crecer se pasa de una grabacion a la otra.
            a, b = pick(name, m, .1), pick(name, m, .95); st = {'largo': .02, 'medio': .07, 'entra': .10}[art]; k = np.clip(v * 1.15 - .15, 0, 1) * (.35 + .65 * np.clip((t[k0:] - s0) / max(.2, d), 0, 1) if art == 'entra' else 1) * np.ones(n - k0)
            y = take(b, cur, n - k0, st) / b.level * np.sin(k * np.pi / 2)
            if a is not b: y = y + take(a, cur, n - k0, st) / a.level * np.cos(k * np.pi / 2)
            else: y = take(b, cur, n - k0, st) / b.level
            y = y * (.27 if kind == 'cuerdas' else .11)
        out[:, k0:] += y * w
    out *= on * off * v ** 1.1 * (1.0 if kind == 'cuerdas' else 1.1); return t0 - lead, side(out, center)


def solo(notes, kind, seed, S):
    """La frase entera ligada: cada nota se funde con la que sigue y la altura resbala un poco, como lo hace la mano."""
    rng = np.random.default_rng(seed + 50); n = S['phrase_len'](notes); out = np.zeros(n); name = {'violin': 'violin', 'chelo': 'chelos', 'quena': 'flauta'}[kind]; e = S['dynamics'](notes, n, .05 if kind == 'quena' else .06, .13, .20, .22)
    air = .10 * S['smooth_noise'](n, 2, rng); vb = S['vib'](notes, n, 5.0, 15, .30, rng) if kind == 'quena' else 0; curve = S['contour'](notes, n, .045, .35 if kind == 'quena' else .15, rng) + vb + .02 * S['smooth_noise'](n, 1.2, rng)
    for i, (s, d, m, v) in enumerate(notes):
        joined = i > 0 and abs(notes[i - 1][0] + notes[i - 1][1] - s) < .04; nxt = i + 1 < len(notes) and abs(notes[i + 1][0] - s - d) < .04; X = min(.075, d * .4); a = max(0, int((s - (X / 2 if joined else .015)) * SR)); z = min(n, int((s + d + (X / 2 if nxt else .28)) * SR)); L = z - a
        if L < 64: continue
        lo, hi = pick(name, m, .15), pick(name, m, .95); st = rng.uniform(.16, .26) if joined else 0.0; k = np.clip(e[a:z] * 1.15 - .12, 0, 1); y = take(hi, curve[a:z], L, st).mean(0) / hi.level
        if lo is not hi: y = y * np.sin(k * np.pi / 2) + take(lo, curve[a:z], L, st).mean(0) / lo.level * np.cos(k * np.pi / 2)
        g = np.ones(L); f = int(X * SR)
        if joined: g[:f] *= np.sin(np.linspace(0, np.pi / 2, f))
        if nxt: g[-f:] *= np.cos(np.linspace(0, np.pi / 2, f))
        out[a:z] += y * g
    out *= np.maximum(0, e * (1 + air))
    if kind == 'quena':
        # El soplo: la cana deja oir mas aire que la flauta de metal, sobre todo al empezar.
        nz = rng.normal(0, 1, n); br = S['bp'](nz, 1500, 6500) * e * .05
        for s, d, m, v in notes:
            i = int(s * SR); L = min(int(.06 * SR), n - i)
            if L > 10: br[i:i + L] += S['bp'](rng.normal(0, 1, L), 900, 4200) * np.exp(-np.arange(L) / SR / .016) * v * .5
        out = out + br
    return out * .50


_plk = {}
def pluck(m, vel, dur, kind, rr):
    name = {'nylon': 'guitarra', 'arpa': 'arpa', 'bajo': 'pizz'}[kind]; v = round(float(vel), 1); key = (round(m, 2), v, kind, rr)
    if key not in _plk:
        q = pick(name, m, v, rr); rng = np.random.default_rng(int(m * 131) + rr * 977); n = min(int(5.2 * SR), int(q.n / 2 ** ((m - q.m) / 12)) - 8); y = take(q, m + rng.normal(0, .015), n).mean(0); y = y / (np.abs(y).max() + 1e-9) * .9
        # Mas suave es tambien mas oscuro: la yema del dedo en vez de la una.
        if kind != 'bajo': f = (900 + 6800 * v ** 1.2) * 2 ** ((m - 60) / 30) * rng.uniform(.92, 1.08); y = .25 * y + .75 * sg.sosfilt(sg.butter(1, min(f, 16000), 'low', fs=SR, output='sos'), y)
        _plk[key] = y
    x = _plk[key]; n = min(len(x), int(SR * (dur + .16))); y = x[:n].copy(); r = min(n, int(SR * .12)); y[-r:] *= np.linspace(1, 0, r) ** 1.6; return y * vel ** 1.25


_skin = {}
def hit(kind, v, rr):
    if kind not in _skin:
        got = []
        for rel, pat in SKIN[kind]:
            for f in sorted(os.listdir(os.path.join(VS, rel))):
                k = re.search(pat, f)
                if k: got.append((FORCE[k[1]], Note(os.path.join(VS, rel, f), 0, 1, 1)))
        _skin[kind] = got
    got = _skin[kind]; want = 1.2 + 5.6 * np.clip(v, 0, 1); d = min(abs(f - want) for f, _ in got); near = [q for f, q in got if abs(f - want) <= d + .75]; q = near[rr % len(near)].load(); y = np.stack([nd.map_coordinates(c, [np.arange(min(q.n, int(3.2 * SR)))], order=3, prefilter=False) for c in q.x]).mean(0); y[-400:] *= np.linspace(1, 0, 400); return y / (np.abs(y).max() + 1e-9) * v ** 1.4 * .8


def wrap(S):
    """Cambia los instrumentos de `sonido.py` por los grabados y deja los demas como estaban."""
    p0, s0, o0, h0 = S['pluck'], S['section'], S['solo'], S['hit']
    def _pluck(m, vel=0.7, dur=2.0, kind='nylon', rr=0): return p0(m, vel, dur, kind, rr) if kind == 'acero' else pluck(m, vel, dur, kind, rr)
    def _section(t0, d, m, v, players=7, kind='cuerdas', art='largo', width=0.8, center=0.0, seed=0, vowel='o', to=None): return section(t0, d, m, v, players, kind, art, center, seed, to) if kind in ('cuerdas', 'metal') else s0(t0, d, m, v, players, kind, art, width, center, seed, vowel, to)
    def _solo(notes, kind='violin', seed=0): return solo(notes, kind, seed, S) if kind in ('violin', 'chelo', 'quena') else o0(notes, kind, seed)
    def _hit(kind, v=0.8): return hit(kind, v, int(S['R'].integers(0, 97))) if kind in SKIN else h0(kind, v)
    return _pluck, _section, _solo, _hit
