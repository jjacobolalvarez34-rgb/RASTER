"""APAGON: la musica. Una pieza por etapa, escrita para este juego.
Uso: python scripts/apagon/musica.py [pieza ...]   (sin nombres, todas)
Cada pieza sale en un solo archivo de cuatro canales: los dos primeros cantan y acompanan, los otros dos llevan el golpe."""
import os, sys, time
sys.path.insert(0, os.path.dirname(__file__))
import sonido
sonido.de_verdad()
from sonido import *

OUT = os.environ.get('APAGON_SALIDA') or os.path.join(os.path.dirname(__file__), '..', '..', 'apps', 'screen', 'invitados', 'apagon', 'musica')
V = {k: [midi(x) for x in v.split()] for k, v in {
    'D': 'D3 A3 D4 F#4', 'C': 'C3 G3 C4 E4', 'G': 'G2 D3 G3 B3 G4', 'Bm': 'B2 F#3 B3 D4 F#4', 'Em': 'E2 B2 E3 G3 B3 E4', 'A': 'A2 E3 A3 C#4 E4', 'Am': 'A2 E3 A3 C4 E4', 'Dm': 'D3 A3 D4 F4', 'Bb': 'Bb2 F3 Bb3 D4 F4', 'F': 'F2 C3 F3 A3 C4 F4', 'Gm': 'G2 D3 G3 Bb3 D4 G4', 'E': 'E2 B2 E3 G#3 B3 E4', 'Dm9': 'D3 A3 E4 F4', 'Asus': 'A2 E3 A3 D4 E4', 'F/A': 'A2 F3 C4 F4', 'Dm/F': 'F2 D3 A3 F4',
    'Cm': 'C3 G3 C4 Eb4', 'Ab': 'Ab2 Eb3 Ab3 C4 Eb4', 'Eb': 'Eb3 Bb3 Eb4 G4', 'Fm': 'F2 C3 F3 Ab3 C4', 'Db': 'Db3 Ab3 Db4 F4', 'F#m': 'F#2 C#3 F#3 A3 C#4', 'C#': 'C#3 G#3 C#4 F4', 'Bm7': 'B2 F#3 A3 D4 F#4'}.items()}
Q = {k: sorted({m % 12 for m in v}) for k, v in V.items()}


def pads(chords, lo=50, hi=74, voices=4, start=None):
    """Conduce las voces: cada una se mueve lo menos posible al cambiar de acorde."""
    now = start or [lo + 4 + i * (hi - lo - 6) // max(1, voices - 1) for i in range(voices)]; out = []
    for c in chords:
        used, nxt = {}, []
        for v in now:
            best = min((m for m in range(lo, hi + 1) if m % 12 in Q[c]), key=lambda m: abs(m - v) + 3.2 * used.get(m % 12, 0) + (9 if m in nxt else 0)); used[best % 12] = used.get(best % 12, 0) + 1; nxt.append(best)
        now = sorted(nxt); out.append(now)
    return out


def lay(s, bus, chords, start, per, v=0.5, art='largo', kind='cuerdas', players=5, gain=1.0, lo=50, hi=74, voices=4, vowel='o', shape=None):
    """Acordes tenidos por una fila. `shape(i)` cambia la fuerza."""
    for i, vs in enumerate(pads(chords, lo, hi, voices)):
        t, u = s.at(start + i * per), s.at(start + (i + 1) * per)
        for j, m in enumerate(vs): s.put(bus, *section(t, (u - t) * 1.03, m, v * (shape(i) if shape else 1), players, kind, art, 0.45, (j / max(1, voices - 1) - 0.5) * 0.9, seed=j * 13, vowel=vowel), gain)


def master(s, spec, name, target=-18.0, ir=None, tail=3.5, fade=None, one=False):
    """spec: bus -> (grupo, volumen, caja, eco, retoque). Cada fila se pone en su volumen y despues se juntan."""
    ir = ir if ir is not None else room(2.1); n = int((s.end + tail) * SR); g = {'a': np.zeros((2, n)), 'b': np.zeros((2, n))}; sends = {'a': np.zeros((2, n)), 'b': np.zeros((2, n))}
    for bus, x in s.bus.items():
        grp, vol, box, eco, fx = spec[bus]; x = x[:, :n]; x = np.pad(x, ((0, 0), (0, n - x.shape[1])))
        if box and not (GRABADO and box == 'guitarra'): b = body(box); x = np.stack([sg.oaconvolve(q, b)[:n] for q in x])
        if fx: x = fx(x)
        x = x * db(vol - loud(x)); g[grp] += x; sends[grp] += x * eco
    for k in g:
        w = wet(hp(sends[k], 140), ir)[:, :n]; g[k] += w
    # Que el conjunto tenga el brillo de una grabacion de sala: se corrige por octavas, poco y suave.
    want = {44: -11, 88: -4, 177: 0, 354: -1.5, 707: -5, 1414: -10, 2828: -16, 5657: -23}; m = g['a'] + g['b']; p = np.abs(np.fft.rfft(m.mean(0))) ** 2; fr = np.fft.rfftfreq(n, 1 / SR); got = np.array([10 * np.log10(p[(fr >= q) & (fr < 2 * q)].sum() + 1e-9) for q in want]); tgt = np.array(list(want.values())); d = tgt - got; d -= np.average(d, weights=10 ** (tgt / 10)); d = np.clip(d * .75, -6, 9)
    cf = np.array(list(want)) * 1.414; taps = sg.firwin2(2049, np.concatenate([[0], cf / (SR / 2), [1]]), db(np.concatenate([[d[0]], d, [d[-1] - 6]]))); g = {k: np.stack([sg.oaconvolve(q, taps, 'same') for q in x]) for k, x in g.items()}; print('          brillo corregido', ' '.join(f'{q:+.0f}' for q in d))
    both = g['a'] + g['b']; c = glue(both); ratio = np.where(np.abs(both).max(0) > 1e-7, np.abs(c).max(0) / (np.abs(both).max(0) + 1e-9), 1.0)
    def finish(x): return shelf(shelf(hp(x * ratio, 32), 7500, -1.5), 180, 1.0, False)
    a, b = finish(g['a']), finish(g['b']); k = db(target - loud(a + b)); pk = np.abs((a + b) * k).max(); k *= min(1, 0.92 / pk); f = np.ones(n); f[-int(1.5 * SR):] = np.linspace(1, 0, int(1.5 * SR)) ** 1.5
    if fade: f *= np.interp(np.arange(n) / SR, *zip(*fade))
    a, b = a * k * f, b * k * f; os.makedirs(OUT, exist_ok=True); t = np.abs(np.fft.rfft((a + b).mean(0))) ** 2; fr = np.fft.rfftfreq(n, 1 / SR); oct_ = [10 * np.log10(t[(fr >= q) & (fr < q * 2)].sum()) for q in (44, 88, 177, 354, 707, 1414, 2828, 5657)]
    print(f"{name:9s} {n / SR:6.1f} s  volumen {loud(a + b):.1f}  pico {np.abs(a + b).max():.2f}  octavas {' '.join(f'{o - max(oct_):.0f}' for o in oct_)}")
    if one: write(os.path.join(OUT, f'{name}.ogg'), a + b, 96)
    else: write(os.path.join(OUT, f'{name}.ogg'), np.concatenate([a, b]), 150)
    write(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '.tmp', 'ap', 'mus', f'{name}.wav'), a + b); return a, b


# ---------- la portada: una ventana ----------
def ventana():
    ch = 'Dm9 Bb F/A C Gm Dm/F Bb Asus'.split(); s = Song(60, 104, 3, 0.016, [(28, 32, .86), (60, 64, .86), (98, 104, .62)])
    for r in range(3):
        for i, c in enumerate(ch):
            b = r * 32 + i * 4; v = V[c]; last = r == 2 and i == 7
            pat = [(0, 0, .72), (.5, 1, .42), (1, 2, .5), (1.5, 3, .58), (2, 1, .4), (2.5, 2, .46), (3, 3, .54), (3.5, 2, .38)] if not last else [(0, 0, .6), (1, 1, .4), (2, 2, .42)]
            for q, k, f in pat:
                if r == 0 and i < 2 and q in (.5, 2.5): continue
                s.note('gui', b + q + (0.012 if k else 0), v[min(k, len(v) - 1)] + (12 if k == 3 and s.rng.random() < .12 else 0), 3.6 - q * .6, f * (1 + .1 * r), 'nylon', 1, -.18)
    s.strum('gui', 96, V['Dm9'], 7, .5, gap=.06, pan=-.18)
    m1 = 'A3:1.5 D4:.5 C4:1 A3:1 | G3:1.5 A3:.5 F3:2 / A3:1 C4:1 F4:1.5 E4:.5 | E4:3 r:1 / D4:1.5 Bb3:.5 G3:1 Bb3:1 | A3:1.5 G3:.5 F3:2 / F3:1 G3:1 Bb3:1 D4:1 | E4:2.5 r:1.5'
    m2 = 'A3:1.5 D4:.5 C4:1 A3:1 | Bb3:1.5 D4:.5 F4:2 / F4:1.5 E4:.5 C4:1 A3:1 | G3:1 C4:1 E4:2 / D4:1 G4:1.5 F4:.5 D4:1 | F4:1.5 E4:.5 D4:2 / D4:1 C4:.5 Bb3:.5 F3:1 G3:1 | A3:4 r:.1'
    s.play('chelo', m1, 32, 'chelo', .62, 1, .12); s.play('chelo', m2, 64, 'chelo', .74, 1, .12); s.play('chelo', 'D3:5 r:1', 96, 'chelo', .5, 1, .12)
    lay(s, 'arcos', ch[4:] + ch, 48, 4, .34, 'entra', lo=50, hi=72, players=5); lay(s, 'arcos', ch, 64 + 0, 4, .3, 'entra', lo=57, hi=76, voices=3, players=5) if False else None
    lay(s, 'arcos', ['Dm9'], 96, 6, .3, 'entra', lo=50, hi=72); lay(s, 'coro', ch, 64, 4, .5, 'entra', 'voz', 6, lo=55, hi=70, voices=3, vowel='m')
    s.play('quena', 'r:4 D5:3 C5:1 | A4:4 / r:4 G4:2 Bb4:2 | A4:4 / F5:2 D5:2 | E5:3.5 r:.5', 64, 'quena', .42, 1, .3)
    for b in range(32, 96, 8): s.beat('piel', b, 'bombo', .34); s.beat('piel', b + 5.5, 'bombo', .2)
    return s, {'gui': ('a', -20, 'guitarra', .34, None), 'chelo': ('a', -19.5, None, .42, lambda x: peak(x, 300, -2)), 'arcos': ('a', -27, None, .6, None), 'coro': ('a', -30, None, .8, None), 'quena': ('a', -27, None, .75, None), 'piel': ('b', -31, None, .5, None)}, room(2.6)


# ---------- barrio: tierra ----------
def barrio():
    e = 1 / 3; s = Song(88, 176, 5, 0.012, [(168, 176, .7)]); n6 = lambda t: ' '.join(x if x in '/|' else f"{x.split(':')[0]}:{float(x.split(':')[1].strip('!,')) * e:.6f}{'!' if '!' in x else ',' if ',' in x else ''}" for x in t.split())
    A = 'D C G D D C G D'.split(); A2 = 'Bm G C D Bm G C D'.split(); B = 'Em C G D Em C A A'.split(); C = 'D C G D Bm G C A'.split()
    form = [('i', 'D D C D'.split()), ('A', A), ('A2', A2), ('B', B), ('A', A), ('k', 'D C G D'.split()), ('C', C), ('C2', C), ('B', B), ('A', A), ('A2', A2), ('f', 'D C G D'.split())]
    mel = {'A': 'A4:1 D5:2! E5:1 F#5:2 | G5:2! E5:1 C5:2 D5:1 / B4:1 D5:2 G5:2! F#5:1 | E5:1 F#5:1 D5:3 r:1 / A4:1 D5:2! E5:1 F#5:2 | G5:2 A5:1! G5:1 E5:2 / D5:2 B4:1 C5:1 E5:1 C5:1, | D5:5 r:1',
           'A2': 'F#5:2! D5:1 B4:3 | G5:2! F#5:1 E5:2 D5:1 / E5:1 G5:2 C6:2! B5:1 | A5:5 r:1 / F#5:1 A5:2! F#5:1 D5:2 | B4:1 D5:1 G5:1 F#5:2 E5:1 / E5:2 D5:1 C5:1 B4:1 C5:1, | D5:5 r:1',
           'B': 'B4:2 E5:2 G5:2! | F#5:2 E5:2 C5:2 / B4:2 D5:2 G5:2! | F#5:4 r:2 / G5:2! F#5:2 E5:2 | C6:2! B5:2 G5:2 / A5:3! G5:1 F#5:1 E5:1 | E5:4 r:2',
           'C': 'A4:3 D5:3! | C5:4 A4:2 / G4:2 B4:2 D5:2 | A4:5 r:1 / B4:3 D5:3 | F#5:2! E5:2 D5:2 / E5:3 C5:3 | A4:5 r:1'}
    b = 0
    for si, (sec, chs) in enumerate(form):
        big = si >= 7; soft = sec in 'ik'
        for i, c in enumerate(chs):
            t = b + i * 2; v = V[c]; hi = v[1:]; f = (.62 if soft else .7) * (1.08 if big else 1)
            # Guitarra: bajo y rasgueo del bambuco, que cruza el tres con el seis.
            s.note('gui', t, v[0], 1.0, f, pan=-.3); s.strum('gui', t + 2 * e, hi, .5, f * .62, pan=-.3); s.note('gui', t + 3 * e, v[1], .8, f * .8, pan=-.3); s.strum('gui', t + 4 * e, hi, .32, f * .6, pan=-.3, down=False); s.strum('gui', t + 5 * e, hi, .32, f * .52, pan=-.3)
            if sec not in 'i' and sec != 'C':
                up = [m + 12 for m in hi if m < 64][-3:] or [m + 12 for m in hi[:3]]
                for k, (dn, w) in enumerate([(1, .62), (0, .3), (1, .42), (1, .58), (0, .34), (0, .46)] if i % 2 == 0 else [(1, .6), (0, .3), (1, .5), (0, .32), (1, .5), (0, .36)]):
                    if s.rng.random() < .93: s.strum('tiple', t + k * e, up, .3, w * (1.1 if big else .92), 'acero', 1, .34, bool(dn), .007)
            if not soft or sec == 'k': s.note('bajo', t, v[0] - (12 if v[0] >= 45 else 0), .9, .72, 'bajo'); s.note('bajo', t + 1, v[1] - (12 if v[1] >= 50 else 0), .5, .55, 'bajo'); s.note('bajo', t + 1 + 2 * e, v[0] - (12 if v[0] >= 45 else 0), .3, .45, 'bajo')
            if si > 0:
                for k, kd, w in [(0, 'bombo', .72), (2, 'aro', .3), (3, 'tambora', .5), (4, 'cuero', .28), (5, 'cuero', .42)] + ([(1, 'cuerito', .2), (5.5, 'cuerito', .22)] if big or sec in ('B', 'k') else []):
                    s.beat('piel', t + k * e, kd, w * (.8 if sec == 'C' else 1), pan={'aro': .2, 'cuero': -.15, 'cuerito': .25}.get(kd, 0))
                if i % 4 == 3: 
                    for k, w in ((3.5, .35), (4, .42), (4.5, .4), (5, .55), (5.5, .5)): s.beat('piel', t + k * e, 'tambora' if k > 4.7 else 'cuero', w, pan=-.1)
                for k in range(6): s.beat('maraca', t + k * e, 'maraca', .55 if k in (0, 3) else .3 if k % 2 else .38, pan=.42, loose=.008)
            if sec in ('B', 'k') or (big and sec == 'A2'):
                for k in (0, 2, 4) if i % 2 == 0 else (0, 3): s.beat('palmas', t + k * e, 'palmas', .5, pan=-.35, loose=.01)
        if sec in ('A', 'A2') : s.play('quena', n6(mel[sec]), b, 'quena', .72 if not big else .82, 1, .05, orn=.55, seed=si)
        if sec == 'B': s.play('quena', n6(mel['B']), b, 'quena', .74, 1, .05, orn=.4, seed=si); s.play('violin', n6(mel['B']), b, 'violin', .5, .8, -.25, up=-12, seed=si)
        if sec == 'C': s.play('violin', n6(mel['C']), b, 'violin', .66, 1, -.2, orn=.5, seed=si)
        if sec == 'C2': s.play('violin', n6(mel['C']), b, 'violin', .78, 1, -.2, up=12, orn=.5, seed=si); s.play('quena', n6('F#4:3 A4:3 | G4:4 E4:2 / D4:2 G4:2 B4:2 | F#4:5 r:1 / D4:3 F#4:3 | B4:2 A4:2 G4:2 / G4:3 E4:3 | E4:5 r:1'), b, 'quena', .55, .8, .2, up=12, seed=si)
        if si >= 7 and sec != 'f': lay(s, 'arcos', chs, b, 2, .42, 'medio', lo=50, hi=71, players=5)
        if sec in 'C': lay(s, 'arcos', chs, b, 2, .3, 'entra', lo=50, hi=69, players=5)
        b += len(chs) * 2
    s.strum('gui', b, V['D'], 4, .6, gap=.03, pan=-.3); s.beat('piel', b, 'bombo', .6); s.play('quena', 'D5:3 r:1', b, 'quena', .5, 1, .05)
    return s, {'gui': ('a', -21.5, 'guitarra', .2, None), 'tiple': ('a', -27.5, 'tiple', .22, lambda x: shelf(x, 5000, -3)), 'bajo': ('b', -24, 'guitarra', .1, lambda x: lp(x, 2200)), 'piel': ('b', -23, None, .26, None), 'maraca': ('b', -37, None, .2, lambda x: lp(x, 11000)), 'palmas': ('b', -31, None, .5, None), 'quena': ('a', -20.5, None, .42, lambda x: lp(x, 9000)), 'violin': ('a', -23, None, .42, None), 'arcos': ('a', -28, None, .5, None)}, room(1.5, .012)


# ---------- industria: turno ----------
def industria():
    s = Song(104, 232, 8, 0.008, [(224, 232, .72)]); A = 'Am Am F E Am G F E'.split(); B = 'Dm Am Bb E Dm F E Am'.split(); C = 'F G Am Am F G C E'.split()
    mel = {'A': 'E5:1.5! A4:.5 C5:1 B4:1 | A4:1.5 E4:.5 A4:1.5 r:.5 / A4:.5 C5:.5 F5:1! E5:1 C5:1 | B4:3 r:1 / E5:1.5! A4:.5 C5:1 E5:1 | D5:1.5 B4:.5 G4:1 B4:1 / C5:.5 A4:.5 F4:1 A4:1 C5:1 | B4:1.5 G#4:1 r:1.5',
           'B': 'D5:2! F5:1 E5:1 | C5:2 A4:2 / D5:1 F5:1 Bb5:1! A5:1 | G#5:3 r:1 / F5:1.5! E5:.5 D5:1 F5:1 | A5:2! F5:1 C5:1 / B4:1 D5:1 G#4:1 B4:1 | A4:3 r:1',
           'C': 'A4:1 C5:1 F5:2! | D5:1 G5:2 F5:1 / E5:2 C5:1 A4:1 | E5:3 r:1 / A5:2! G5:1 F5:1 | G5:1.5 F5:.5 D5:2 / E5:1 G5:1 C6:2! | B5:3 r:1'}
    form = [('i', 'Am Am Am E'.split()), ('A', A), ('B', B), ('A', A), ('C', C), ('k', 'Am G F E'.split()), ('B', B), ('C', C), ('f', 'Am Am'.split())]; b = 0
    for si, (sec, chs) in enumerate(form):
        big = si >= 6; p = pads(chs, 45, 66, 3)
        for i, c in enumerate(chs):
            t = b + i * 4; r = V[c][0]; r = r - 12 if r > 45 else r; fifth = r + 7; f = .62 + .1 * big
            # Los arcos graves son la maquina: tres, tres, dos.
            for k in range(8):
                acc = k in (0, 3, 6); m = (r + 12, fifth + 12, r + 24)[0 if acc else 1 if k % 2 else 2]
                if sec != 'k' or acc: s.put('motor', *section(s.at(t + k / 2) + s.rng.normal(0, .004), .16, m, f * (1 if acc else .62), 5, 'cuerdas', 'corto', .5, -.25, seed=k))
            for k in (0, 1.5, 3): s.note('bajo', t + k, r + (12 if r < 33 else 0) if k < 3 else fifth, .9, .74 if k == 0 else .58, 'bajo')
            if sec in ('A', 'k'):
                for k in (.5, 1.5, 2.5, 3.5):
                    for m in p[i]: a, y = reed(s.at(t + k) + s.rng.normal(0, .006), .17, m + 12, .5, int(m)); s.put('fuelle', a, y, 1, .3)
            if sec in ('B', 'C'):
                for k in (1, 2.5, 3.5):
                    for m in p[i]: s.put('segundos', *section(s.at(t + k), .13, m + 12, .5, 4, 'cuerdas', 'corto', .4, .35, seed=int(m)))
            hard = 1.0 if big else .85
            for k, kd, w in [(0, 'pison', .8), (1, 'hierro', .34), (1.5, 'madera', .3), (2, 'pison', .55), (2.5, 'madera', .26), (3, 'hierro', .46), (3.5, 'madera', .34)] + ([(.75, 'madera', .16), (2.75, 'cuero', .3), (3.75, 'cuero', .26)] if sec in ('B', 'C', 'k') else []): 
                if sec != 'i' or i > 1 or kd == 'pison': s.beat('taller', t + k, kd, w * hard, pan={'hierro': .35, 'madera': -.35, 'cuero': .1}.get(kd, 0))
            if si > 0:
                for k in range(8): s.beat('polvo', t + k / 2, 'maraca', .4 if k % 2 else .24, pan=.5)
            if i % 4 == 3: s.beat('polvo', t + 3.5, 'vapor', .55, 1.6, pan=-.5)
            if big: s.beat('taller', t, 'bombo', .7); s.beat('taller', t + 2.5, 'bombo', .45)
        if sec == 'A': s.play('acor', mel['A'], b, 'acordeon', .74, 1, .15, orn=.3, seed=si); si > 2 and s.play('violin', mel['A'], b, 'violin', .5, 1, -.3, seed=si)
        if sec == 'B': s.row('arcos', mel['B'], b, .6 + .12 * big, 'medio', players=8, center=-.3); big and s.row('arcos', mel['B'], b, .55, 'medio', players=6, center=.3, up=-12); s.row('trompas', 'A3:4 | A3:4 | Bb3:4 | B3:4 | A3:4 | C4:4 | B3:2 G#3:2 | A3:4', b, .5 + .2 * big, 'medio', 'metal', 4)
        if sec == 'C': s.play('acor', mel['C'], b, 'acordeon', .7, 1, .15, seed=si); s.row('arcos', mel['C'], b, .56 + .14 * big, 'medio', players=9, up=0 if big else -12, center=-.2); s.row('trompas', 'C4:4 | B3:4 | C4:4 | A3:4 | C4:4 | B3:4 | C4:4 | B3:4', b, .52 + .2 * big, 'medio', 'metal', 4)
        if sec == 'k': s.play('violin', 'E5:3! C5:1 | D5:3 B4:1 / C5:2 A4:1 C5:1 | B4:3.5 r:.5', b, 'violin', .7, 1, -.1, seed=si)
        b += len(chs) * 4
    for m in (45, 57, 64): s.put('motor', *section(s.at(b), 2.5, m, .6, 6, 'cuerdas', 'medio'))
    s.beat('taller', b, 'bombo', .8); s.beat('taller', b, 'pison', .8)
    return s, {'motor': ('b', -23.5, None, .24, None), 'bajo': ('b', -24, 'guitarra', .08, lambda x: lp(x, 1800)), 'fuelle': ('a', -28, None, .22, None), 'segundos': ('a', -28, None, .3, None), 'taller': ('b', -24, None, .28, lambda x: shelf(x, 3500, -4)), 'polvo': ('b', -35, None, .3, None), 'acor': ('a', -21.5, None, .26, None), 'violin': ('a', -24, None, .4, None), 'arcos': ('a', -22, None, .42, None), 'trompas': ('a', -25.5, None, .5, None)}, room(1.7, .014)


# ---------- concreto: obra mayor ----------
def concreto():
    s = Song(92, 240, 12, 0.010, [(120, 128, .92), (230, 240, .66)]); A = 'Cm Ab Eb Bb Fm Cm Db G'.split(); B = 'Eb Bb Cm G Ab Eb Fm G'.split()
    mA = 'G4:3 C5:1 | C5:1 Bb4:1 Ab4:2 / G4:2 Bb4:2 | F4:3.5 r:.5 / Ab4:3 C5:1 | Eb5:2 D5:1 C5:1 / Db5:2 F5:2 | D5:3.5 r:.5'; mB = 'Bb4:2 Eb5:2 | F5:3 D5:1 / Eb5:1 D5:1 C5:2 | B4:3.5 r:.5 / C5:2 Eb5:2 | G5:3 F5:1 / Ab5:1 G5:1 F5:1 Eb5:1 | D5:3.5 r:.5'
    form = [('i', 'Cm Cm Ab Ab'.split()), ('A', A), ('A', A), ('B', B), ('k', 'Fm Cm Db G'.split()), ('A', A), ('B', B), ('B', B), ('f', 'Cm Ab Cm Cm'.split())]; b = 0
    for si, (sec, chs) in enumerate(form):
        lift = {0: .34, 1: .42, 2: .5, 3: .62, 4: .36, 5: .6, 6: .74, 7: .88, 8: .4}[si]; hi = pads(chs, 60, 79, 3); lo = pads(chs, 48, 64, 3)
        for i, c in enumerate(chs):
            t = b + i * 4; r = V[c][0]; r = r - 12 if r > 47 else r; x = lo[i] + hi[i]
            # Violas y violines se reparten la misma rueda: uno sube cuando el otro baja.
            if sec != 'f':
                for k in range(8):
                    a = (hi[i] + [hi[i][1]])[k % 4]; d = (lo[i] + [lo[i][1]])[(3 - k) % 4]; w = lift * (1.1 if k % 4 == 0 else .74)
                    if si: s.put('rueda', *section(s.at(t + k / 2) + s.rng.normal(0, .004), .2, a, w, 4, 'cuerdas', 'corto', .4, .4, seed=k))
                    s.put('rueda', *section(s.at(t + k / 2) + s.rng.normal(0, .004), .2, d, w, 4, 'cuerdas', 'corto', .4, -.4, seed=k + 9))
            for k, m in enumerate((r + 12, x[1], x[2], x[4])): s.note('arpa', t + k * .5 + (2 if i % 2 and sec != 'k' else 0), m, 3.5, .3 + lift * .35, 'arpa', 1, .25)
            s.put('graves', *section(s.at(t), s.at(t + 4) - s.at(t), r + 12 if r < 36 else r, lift * .9, 6, 'cuerdas', 'medio', .4, -.1))
            if si >= 3 and sec != 'k': s.put('graves', *section(s.at(t), s.at(t + 4) - s.at(t), r, lift * .7, 4, 'cuerdas', 'medio', .3, .1))
            if si and sec != 'f':
                for k, kd, w in ([(0, 'bombo', .7), (2.5, 'bombo', .42), (3, 'tambora', .3)] if lift < .6 else [(0, 'taiko', .72), (1.5, 'bombo', .5), (2, 'tambora', .5), (2.5, 'bombo', .55), (3.5, 'tambora', .42), (3.75, 'cuero', .4)]): s.beat('piel', t + k, kd, w * (.7 + .4 * lift))
                for k in range(8): s.beat('polvo', t + k / 2 + .25 * 0, 'maraca', (.36 if k % 2 else .22) * (.6 + lift * .6), pan=-.45)
                if lift > .7 and i % 4 == 0: s.beat('polvo', t, 'platillo', .5, 1.5, pan=.2)
        if sec == 'A': s.row('canto', mA, b, lift + .06, players=9, center=-.25); si > 2 and s.row('canto', mA, b, lift, players=6, center=.3, up=-12)
        if sec == 'B': s.row('canto', mB, b, lift + .04, players=10, center=-.25); si > 3 and s.row('canto', mB, b, lift, players=7, center=.3, up=-12); s.row('trompas', 'G3:2 Bb3:2 | Bb3:4 / C4:4 | B3:2 D4:2 / C4:2 Ab3:2 | Bb3:3 G3:1 / Ab3:2 C4:2 | B3:4', b, lift * .9, 'largo', 'metal', 5); lay(s, 'coro', chs, b, 4, .4 + lift * .4, 'largo', 'voz', 7, lo=57, hi=76, voices=4, vowel='a' if si > 5 else 'o')
        if sec == 'k': s.play('solo', 'Ab4:2 C5:1.5 Bb4:.5 | G4:3 C5:1 / Db5:1.5 C5:.5 Ab4:1 F4:1 | G4:3.5 r:.5', b, 'violin', .62, 1, -.1); lay(s, 'coro', chs, b, 4, .5, 'entra', 'voz', 6, lo=55, hi=72, voices=3, vowel='u')
        b += len(chs) * 4
    s.play('solo', 'G4:3 C5:1 | C5:1 Bb4:1 Ab4:2 / G4:5 r:3', b - 16, 'violin', .5, 1, -.1); lay(s, 'coro', 'Cm Ab Cm Cm'.split(), b - 16, 4, .4, 'entra', 'voz', 6, lo=55, hi=70, voices=3, vowel='m')
    return s, {'rueda': ('a', -24.5, None, .36, None), 'arpa': ('a', -26, 'guitarra', .5, None), 'graves': ('b', -24, None, .3, None), 'piel': ('b', -23.5, None, .42, None), 'polvo': ('b', -36, None, .4, None), 'canto': ('a', -21, None, .5, None), 'trompas': ('a', -25, None, .6, None), 'coro': ('a', -26.5, None, .7, None), 'solo': ('a', -23, None, .6, None)}, room(2.7, .022)


# ---------- neon: la red ----------
def neon():
    s = Song(80, 208, 21, 0.006, [(200, 208, .75)]); A = 'F#m D A E F#m D Bm C#'.split(); B = 'Bm F#m G C# Bm D E C#'.split()
    mA = 'C#5:1.5 F#5:.5! E5:1 C#5:1 | B4:1 C#5:.5 B4:.5 A4:2 / E5:2! C#5:1 B4:1 | B4:3 r:1 / C#5:1.5 F#5:.5! G#5:1 A5:1 | F#5:2 E5:.5 D5:.5 A4:1 / D5:1 C#5:.5 B4:.5 F#4:1 B4:1 | G#4:3 r:1'; mB = 'D5:1.5 F#5:.5 B5:1! A5:1 | F#5:2 C#5:2 / B4:1 D5:1 G5:1! F#5:1 | F5:3 r:1 / F#5:1.5 D5:.5 B4:1 D5:1 | A5:2! F#5:1 E5:1 / G#5:1 F#5:1 E5:1 B4:1 | C#5:3 r:1'
    form = [('i', 'F#m D F#m D'.split()), ('A', A), ('B', B), ('k', 'F#m E D C#'.split()), ('A', A), ('B', B), ('A', A), ('f', 'F#m D F#m F#m'.split())]; b = 0
    for si, (sec, chs) in enumerate(form):
        big = si in (4, 5, 6); arp = pads(chs, 54, 73, 4)
        for i, c in enumerate(chs):
            t = b + i * 4; r = V[c][0]; r = r - 12 if r > 40 else r; r = r + 12 if r < 28 else r
            open_ = .5 + .5 * np.sin((t / 208) * np.pi * 3) ** 2
            for k in range(16):
                if sec == 'f' and k % 2: continue
                m = arp[i][(0, 2, 1, 3, 2, 0, 3, 1)[k % 8]] ; s.put('hilo', s.at(t + k / 4) + s.rng.normal(0, .003), analog(.16, m, (.62 if k % 4 == 0 else .4) * (.8 + .3 * open_), 700 + 1500 * open_, k), 1, .5 * np.sin(k * .8))
            for k, d in ((0, 1.4), (1.5, .8), (2.5, .5), (3.25, .6)):
                if si: s.put('sub', s.at(t + k), synth_bass((s.at(t + k + d) - s.at(t + k)), r if k != 3.25 else r + 12, .8 if k == 0 else .6))
            if si and sec != 'f':
                for k, kd, w in [(0, 'pum', .8), (1, 'chasquido', .4), (1.75, 'pum', .45), (2.5, 'pum', .6), (3, 'chasquido', .46), (.75, 'cuero', .26), (2.25, 'cuerito', .24), (3.5, 'cuero', .34), (3.75, 'cuerito', .28)]:
                    if sec != 'k' or kd != 'pum': s.beat('golpe', t + k, kd, w, pan={'chasquido': .1, 'cuero': -.35, 'cuerito': .4}.get(kd, 0), loose=.004)
                for k in range(16): s.beat('polvo', t + k / 4 + (.03 if k % 2 else 0), 'maraca', .34 if k % 4 == 2 else .16, pan=.3)
                if big: s.beat('golpe', t, 'taiko', .5); s.beat('golpe', t + 2.75, 'bombo', .4)
            if big and sec == 'B':
                for k in range(8): s.put('arcosc', *section(s.at(t + k / 2), .15, arp[i][k % 4] + (12 if k % 2 else 0), .5 if k % 4 else .66, 5, 'cuerdas', 'corto', .5, -.3, seed=k))
        if sec == 'A': s.play('quena', mA, b, 'quena', .62 + .08 * big, 1, .12, orn=.45, seed=si, late=.02); big and s.row('arcos', mA, b, .5, players=8, up=-12, center=-.2)
        if sec == 'B': s.row('arcos', mB, b, .56 + .1 * big, 'medio', players=9, center=-.15); s.play('chelo', mB, b, 'chelo', .6, 1, .2, up=-24, seed=si)
        if sec == 'k': s.play('chelo', 'C#3:3 F#3:1 | G#3:2 E3:2 / F#3:1.5 E3:.5 D3:1 A2:1 | C#3:3.5 r:.5', b, 'chelo', .72, 1, 0)
        if si: lay(s, 'coro', chs, b, 4, .5 + .14 * big, 'entra', 'voz', 7, lo=54, hi=72, voices=4, vowel='u' if not big else 'o')
        b += len(chs) * 4
    s.play('quena', 'C#5:1.5 F#5:.5 E5:1 C#5:1 | A4:3 r:1 / F#4:6 r:2', b - 16, 'quena', .5, 1, .1, seed=77)
    return s, {'hilo': ('a', -27.5, None, .42, None), 'sub': ('b', -23.5, None, .03, None), 'golpe': ('b', -24, None, .22, lambda x: shelf(x, 6000, -2)), 'polvo': ('b', -37, None, .2, None), 'arcosc': ('a', -28, None, .4, None), 'quena': ('a', -22, None, .7, lambda x: lp(x, 8500)), 'arcos': ('a', -23.5, None, .55, None), 'chelo': ('a', -24, None, .5, None), 'coro': ('a', -27.5, None, .8, None)}, room(3.0, .025)


def gana():
    s = Song(76, 36, 31, 0.012, [(24, 36, .6)]); ch = 'D G Bm A D G A D D'.split()
    for i, c in enumerate(ch): t = i * 4; v = V[c]; s.strum('gui', t, v, 3.6, .7, gap=.02, pan=-.25); [s.note('gui', t + k, v[1 + (j % (len(v) - 1))], 1.5, .5, pan=-.25) for j, k in enumerate((1, 1.5, 2, 2.5, 3, 3.5)) if i < 8]; s.put('graves', *section(s.at(t), s.at(t + 4) - s.at(t), v[0], .7, 6, 'cuerdas', 'medio')); s.beat('piel', t, 'taiko', .7); i < 7 and [s.beat('piel', t + k, d, w) for k, d, w in ((1.5, 'bombo', .5), (2, 'tambora', .5), (3, 'bombo', .5), (3.5, 'cuero', .4))]
    m = 'A4:1.5 D5:.5 E5:1 F#5:1 | G5:2 D5:2 / D5:1 F#5:1 B5:1.5! A5:.5 | A5:3.5 r:.5 / A4:1.5 D5:.5 E5:1 F#5:1 | G5:1 A5:1 B5:2! / A5:1 G5:.5 F#5:.5 E5:1 C#5:1 | D5:7 r:1'
    s.play('quena', m, 0, 'quena', .8, 1, .1, orn=.4); s.row('arcos', m, 0, .74, players=10, center=-.2); s.row('arcos', m, 16, .7, players=7, up=-12, center=.3); lay(s, 'coro', ch[4:], 16, 4, .7, 'largo', 'voz', 8, lo=57, hi=76, vowel='a'); s.row('trompas', 'F#3:4 | G3:4 | F#3:4 | E3:4 | F#3:2 A3:2 | B3:4 | C#4:2 A3:2 | A3:8', 0, .7, 'medio', 'metal', 5)
    return s, {'gui': ('a', -23, 'guitarra', .3, None), 'graves': ('a', -25, None, .3, None), 'piel': ('b', -24, None, .45, None), 'quena': ('a', -23, None, .5, None), 'arcos': ('a', -21.5, None, .5, None), 'coro': ('a', -26, None, .7, None), 'trompas': ('a', -26, None, .5, None)}, room(2.6, .02)


def pierde():
    s = Song(52, 24, 41, 0.02, [(16, 24, .6)]); s.play('chelo', 'A3:1.5 D4:.5 C4:1 A3:1 | G3:1.5 F3:.5 E3:2 / F3:1.5 A3:.5 G3:1 E3:1 | D3:4 / D3:1 F3:.5 E3:.5 C3:1 A2:1 | D2:3.5 r:.5', 0, 'chelo', .62, 1, .05)
    for i, c in enumerate('Dm Gm F Dm Bb Dm'.split()): s.strum('gui', i * 4, V[c], 3.8, .42, gap=.05, pan=-.2); s.note('gui', i * 4 + 2.5, V[c][-1], 1.4, .3, pan=-.2)
    lay(s, 'arcos', 'Bb Dm'.split(), 16, 4, .3, 'entra', lo=48, hi=66, voices=3); return s, {'chelo': ('a', -19, None, .5, None), 'gui': ('a', -24, 'guitarra', .4, None), 'arcos': ('a', -29, None, .6, None)}, room(2.8)


# ---------- segundas piezas: la misma etapa, en otro momento del dia ----------
def barrio2():
    s = Song(104, 192, 51, 0.018, [(92, 96, .85), (184, 192, .6)]); A = 'G Em C D G Em Am D'.split(); B = 'Bm Em C G Am C D D'.split(); form = [('i', 'G G C D'.split()), ('A', A), ('A', A), ('B', B), ('A', A), ('B', B), ('A', A), ('f', 'C D G G'.split())]
    mA = 'B4:2 D5:1 | G5:2 F#5:1 / E5:1.5 D5:.5 C5:1 | D5:2.5 r:.5 / B4:1 D5:1 G5:1! | B5:2 A5:1 / G5:1 E5:1 C5:1 | D5:2.5 r:.5'; mA2 = 'G5:2 F#5:1 | E5:1 G5:2! / A5:1.5 G5:.5 E5:1 | F#5:2.5 r:.5 / G5:1 F#5:1 D5:1 | E5:1.5 D5:.5 B4:1 / C5:1 E5:1 D5:1 | G4:2.5 r:.5'; mB = 'F#5:1.5 E5:.5 D5:1 | G5:2 B4:1 / E5:1 G5:1 C6:1! | B5:2.5 r:.5 / C6:1.5 B5:.5 A5:1 | G5:2 E5:1 / F#5:1 A5:1 G5:1 | F#5:2.5 r:.5'; b = 0
    for si, (sec, chs) in enumerate(form):
        for i, c in enumerate(chs):
            t = b + i * 3; v = V[c]; f = .56 + .02 * si
            for k, (j, w) in enumerate([(0, 1), (2, .55), (3, .62), (-1, .72), (3, .55), (2, .5)]): s.note('gui', t + k / 2, v[min(j, len(v) - 1)] if j >= 0 else v[-1], 2.4 if k == 0 else 1.2, f * w, pan=-.22)
            if si > 1: s.note('bajo', t, v[0] - (12 if v[0] >= 45 else 0), 1.6, .6, 'bajo'); s.note('bajo', t + 2, v[1] - 12, .7, .42, 'bajo')
            if si > 1 and sec != 'f': s.beat('piel', t, 'bombo', .4); s.beat('piel', t + 1, 'cuero', .22, pan=.2); s.beat('piel', t + 2, 'cuero', .28, pan=.2); s.beat('maraca', t + 1.5, 'maraca', .2, pan=.4)
            if si > 3: s.strum('tiple', t + 1, [m + 12 for m in v[-3:]], .4, .34, 'acero', 1, .35, True, .012); s.strum('tiple', t + 2, [m + 12 for m in v[-3:]], .4, .3, 'acero', 1, .35, False, .012)
        if sec == 'A': m = mA if si in (1, 4) else mA2; s.play('quena' if si in (1, 6) else 'violin', m, b, 'quena' if si in (1, 6) else 'violin', .6, 1, .1, orn=.4, seed=si + 90)
        if sec == 'B': s.play('violin', mB, b, 'violin', .66, 1, -.15, orn=.3, seed=si + 90); si > 4 and s.play('quena', 'D5:3 | E5:3 / G5:3 | G5:2.5 r:.5 / E5:3 | E5:3 / A5:3 | A5:2.5 r:.5', b, 'quena', .42, 1, .25, seed=si)
        if si > 2: lay(s, 'arcos', chs, b, 3, .32, 'entra', lo=50, hi=69, players=5, voices=3)
        b += len(chs) * 3
    s.strum('gui', b, V['G'], 3, .5, gap=.05, pan=-.22)
    return s, {'gui': ('a', -20.5, 'guitarra', .26, None), 'bajo': ('b', -25, 'guitarra', .1, lambda x: lp(x, 1800)), 'piel': ('b', -28, None, .35, None), 'maraca': ('b', -39, None, .2, None), 'tiple': ('a', -30, 'tiple', .3, None), 'quena': ('a', -21.5, None, .5, None), 'violin': ('a', -22, None, .5, None), 'arcos': ('a', -28.5, None, .55, None)}, room(1.7, .014)


def industria2():
    s = Song(66, 120, 52, 0.016, [(112, 120, .65)]); A = 'Am F Dm E Am C Bb E'.split(); B = 'F G Am Em F C Bb E'.split(); V['Em'] = V['Em']; form = [('i', 'Am F'.split()), ('A', A), ('B', B), ('A', A), ('f', 'Am F Am Am'.split())]; b = 0; e = 1 / 3
    mA = 'E4:1 A4:.667 C5:.333 B4:1 A4:1 | C5:1.667 A4:.333 F4:2 / D5:1 F5:.667 E5:.333 D5:1 A4:1 | B4:3.5 r:.5 / C5:1 E5:.667 A5:.333! G5:1 E5:1 | G5:1.667 E5:.333 C5:2 / D5:1 F5:1 E5:.667 D5:.333 C5:1 | B4:2 G#4:1.5 r:.5'; mB = 'A4:1.667 C5:.333 F5:2 | D5:1.667 B4:.333 G4:2 / C5:1 E5:1 A5:1.667! G5:.333 | E5:3.5 r:.5 / F5:1.667 E5:.333 C5:1 A4:1 | G4:1 C5:1 E5:2 / D5:1.667 C5:.333 Bb4:1 F4:1 | G#4:1 B4:1 E5:1.5 r:.5'
    for si, (sec, chs) in enumerate(form):
        for i, c in enumerate(chs):
            t = b + i * 4; r = V[c][0]; r = r - 12 if r > 45 else r
            for k, w in ((0, .7), (2, .5), (3.667, .36)): s.note('bajo', t + k, r + (12 if r < 33 else 0) + (7 if k == 2 else 0), 1.8, w, 'bajo')
            for k in range(12):
                if k % 3 == 2 or k % 3 == 0: s.note('gui', t + k * e, V[c][1 + (k * 2) % (len(V[c]) - 1)], .8, .34 if k % 3 else .46, pan=-.35)
            for k, kd, w in ((0, 'pison', .5), (1, 'hierro', .2), (2.667, 'madera', .22), (3, 'hierro', .26)):
                if si: s.beat('taller', t + k, kd, w, pan=.35 if kd == 'hierro' else -.2)
            if i % 4 == 1: s.beat('taller', t + 3, 'vapor', .5, 1.2, pan=-.6)
        if sec == 'A': s.play('acor' if si == 1 else 'violin', mA, b, 'acordeon' if si == 1 else 'violin', .6, 1, .12, orn=.25, seed=si + 40)
        if sec == 'B': s.play('acor', mB, b, 'acordeon', .66, 1, .12, seed=si + 40); s.row('trompas', 'F3:4 | G3:4 | A3:4 | G3:4 | F3:4 | G3:4 | Bb3:4 | B3:4', b, .4, 'entra', 'metal', 4)
        if si > 1: lay(s, 'arcos', chs, b, 4, .4, 'entra', lo=45, hi=66, players=6)
        if si == 3: s.play('chelo', 'A2:4 | A2:2 C3:2 / D3:4 | E3:3.5 r:.5 / A2:4 | G2:2 C3:2 / Bb2:4 | B2:3.5 r:.5', b, 'chelo', .5, 1, -.2)
        b += len(chs) * 4
    s.play('acor', 'E4:1 A4:.667 C5:.333 B4:1 A4:1 | A4:4', b - 8, 'acordeon', .4, 1, .12)
    return s, {'bajo': ('b', -23, 'guitarra', .12, lambda x: lp(x, 1600)), 'gui': ('a', -25, 'guitarra', .3, None), 'taller': ('b', -29, None, .6, lambda x: shelf(x, 3500, -4)), 'acor': ('a', -21, None, .4, None), 'violin': ('a', -21.5, None, .5, None), 'trompas': ('a', -28, None, .7, None), 'arcos': ('a', -26, None, .5, None), 'chelo': ('a', -25, None, .5, None)}, room(2.3, .02)


def concreto2():
    s = Song(84, 160, 53, 0.012, [(150, 160, .6)]); A = 'Fm Db Ab Eb Fm Db Bb C'.split(); V.setdefault('Bbm', [midi(x) for x in 'Bb2 F3 Bb3 Db4 F4'.split()]); V['C7'] = [midi(x) for x in 'C3 G3 C4 E4 Bb4'.split()]; Q.update({'Bbm': [1, 5, 10], 'C7': [0, 4, 7]}); A = 'Fm Db Ab Eb Fm Db Bbm C7'.split(); b = 0
    m1 = 'C4:3 F4:2 | Ab4:2 G4:1 F4:2 / Eb4:3 C4:2 | Bb3:4 r:1 / C4:3 F4:2 | Ab4:2 Bb4:1 C5:2! / Db5:2 C5:1 Bb4:2 | G4:4 r:1'; m2 = 'C5:3 Ab4:2 | F4:2 Ab4:1 Db5:2! / C5:3 Eb5:2 | G4:4 r:1 / Ab4:2 C5:1 F5:2! | F5:3 Eb5:2 / Db5:2 C5:1 Bb4:2 | C5:4 r:1'
    for r in range(4):
        for i, c in enumerate(A):
            t = b + i * 5; v = V[c]; w = .4 + .06 * r; x = v[1:]
            for k in range(10):
                if k in (0, 2, 3, 5, 6, 8, 9): s.note('arpa', t + k / 2, x[(0, 1, 2, 1, 3, 2, 1, 3, 2, 1)[k] % len(x)] + 12, 2.6, w * (1 if k in (0, 6) else .68), 'arpa', 1, .2 * (-1) ** k)
            s.note('arpa', t, v[0], 4.5, w, 'arpa')
            if r: s.put('graves', *section(s.at(t), s.at(t + 5) - s.at(t), v[0] - (12 if v[0] > 47 else 0) + (12 if v[0] < 36 else 0), .4 + .08 * r, 6, 'cuerdas', 'entra', .4, 0))
            if r > 1: s.beat('piel', t, 'taiko', .45); s.beat('piel', t + 3, 'bombo', .34); s.beat('piel', t + 4.5, 'cuero', .2)
        if r == 0: s.play('solo', m1, b, 'chelo', .56, 1, -.08, seed=5)
        if r == 1: s.play('solo', m1, b, 'chelo', .66, 1, -.08, seed=6); lay(s, 'coro', A, b, 5, .42, 'entra', 'voz', 6, lo=53, hi=70, voices=3, vowel='m')
        if r == 2: s.row('canto', m2, b, .52, players=9, center=-.2); lay(s, 'coro', A, b, 5, .5, 'entra', 'voz', 7, lo=55, hi=74, voices=4, vowel='o')
        if r == 3: s.row('canto', m2, b, .66, players=10, center=-.2); s.row('canto', m2, b, .6, players=7, center=.3, up=-12); lay(s, 'coro', A, b, 5, .56, 'entra', 'voz', 7, lo=55, hi=74, voices=4, vowel='a'); s.row('trompas', 'F3:5 | F3:5 | Eb3:5 | G3:5 | Ab3:5 | Ab3:5 | F3:5 | G3:4 r:1', b, .5, 'largo', 'metal', 5)
        b += 40
    s.strum('arpa', b, V['Fm'], 5, .4, 'arpa', gap=.09); s.play('solo', 'F3:5 r:1', b, 'chelo', .4, 1, -.08)
    return s, {'arpa': ('a', -22, 'guitarra', .45, None), 'graves': ('b', -25, None, .4, None), 'piel': ('b', -28, None, .6, None), 'solo': ('a', -20.5, None, .55, None), 'coro': ('a', -27, None, .8, None), 'canto': ('a', -21.5, None, .55, None), 'trompas': ('a', -26, None, .6, None)}, room(2.9, .024)


def neon2():
    s = Song(63, 112, 54, 0.008, [(104, 112, .7)]); A = 'F#m D Bm C#'.split(); b = 0
    mq = 'C#5:1.5 E5:.5 F#5:2 | r:1 E5:.5 C#5:.5 A4:2 / B4:1 D5:1 F#5:1.5 E5:.5 | C#5:3 r:1'; mc = 'F#3:2 A3:1 C#4:1 | D4:2.5 C#4:.5 A3:1 / B3:1.5 D4:.5 F#4:1 D4:1 | C#4:3 r:1'; mv = 'A5:2 G#5:1 F#5:1 | F#5:2.5 E5:.5 D5:1 / D5:1.5 E5:.5 F#5:1 B5:1! | G#5:3 r:1'
    for r in range(7):
        ar = pads(A, 54, 73, 4)
        for i, c in enumerate(A):
            t = b + i * 4; lo = V[c][0]; lo = lo - 12 if lo > 40 else lo; lo = lo + 12 if lo < 28 else lo
            for k in range(8): 
                if s.rng.random() < .8 or k == 0: s.put('hilo', s.at(t + k / 2) + s.rng.normal(0, .006), analog(.5, ar[i][(0, 2, 3, 1, 2, 0, 3, 2)[k]] + (12 if k == 5 and r % 2 else 0), .4 if k else .55, 500 + 160 * r, k), 1, .6 * np.sin(k * 1.3 + r))
            if r: s.put('sub', s.at(t), synth_bass(s.at(t + 3) - s.at(t), lo, .6, 260))
            if 1 < r < 6: 
                for k, kd, w in ((0, 'pum', .6), (2.5, 'pum', .4), (1, 'chasquido', .22), (3, 'chasquido', .26), (1.75, 'cuerito', .16), (3.66, 'cuero', .18)): s.beat('golpe', t + k, kd, w, pan=.3 if 'cuer' in kd else 0)
        lay(s, 'coro', A, b, 4, .4 + .02 * r, 'entra', 'voz', 7, lo=50, hi=69, voices=4, vowel='u' if r < 3 else 'o')
        if r in (1, 5): s.play('quena', mq, b, 'quena', .5, 1, .15, orn=.4, seed=r + 200, late=.03)
        if r in (2, 4): s.play('chelo', mc, b, 'chelo', .6, 1, -.12, seed=r + 200, late=.02)
        if r in (3, 4): s.row('arcos', mv, b, .46 + .08 * (r - 3), players=9, up=-12 if r == 3 else 0)
        b += 16
    return s, {'hilo': ('a', -24.5, None, .6, None), 'sub': ('b', -24, None, .03, None), 'golpe': ('b', -28, None, .4, lambda x: shelf(x, 6000, -3)), 'coro': ('a', -25, None, .8, None), 'quena': ('a', -22, None, .8, None), 'chelo': ('a', -21.5, None, .6, None), 'arcos': ('a', -23.5, None, .6, None)}, room(3.4, .03)


ALL = {'ventana': ventana, 'barrio': barrio, 'industria': industria, 'concreto': concreto, 'neon': neon, 'barrio2': barrio2, 'industria2': industria2, 'concreto2': concreto2, 'neon2': neon2, 'gana': gana, 'pierde': pierde}
if __name__ == '__main__':
    for name in sys.argv[1:] or ALL:
        t = time.time(); s, spec, ir = ALL[name](); master(s, spec, name, ir=ir, one=name in ('gana', 'pierde')); print(f'          hecha en {time.time() - t:.0f} s', flush=True)
