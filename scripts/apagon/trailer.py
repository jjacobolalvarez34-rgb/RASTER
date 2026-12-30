"""APAGON: la musica del trailer. El tema de la ventana crece por las cuatro etapas, se corta con el apagon y vuelve un tono mas arriba.
Uso: python scripts/apagon/trailer.py   (sale en .tmp/ap/mus/trailer.wav, no va en el juego)"""
import os, sys, time
sys.path.insert(0, os.path.dirname(__file__))
import musica as M
from musica import *

V.setdefault('B', [midi(x) for x in 'B2 F#3 B3 D#4 F#4'.split()]); Q.setdefault('B', sorted({m % 12 for m in V['B']}))
# Compas de cada escena, para que la imagen corte donde corta la musica.
ESCENAS = {'ventana': 0, 'barrio': 16, 'industria': 40, 'concreto': 64, 'crisis': 88, 'apagon': 100, 'neon': 108, 'nombre': 140, 'fin': 156}


def trailer():
    s = Song(90, 156, 71, 0.008, [(148, 156, .72)]); r = s.rng
    tema = 'A4:1.5 D5:.5 C5:1 A4:1 | Bb4:1 D5:1 F5:2! / E5:1.5 D5:.5 C5:1 A4:1 | G4:1 C5:1 E5:2 / D5:1 G5:1.5! F5:.5 D5:1 | E5:1.5 D5:.5 C#5:2'
    alto = 'B4:1.5 E5:.5 D5:1 B4:1 | C5:1 E5:1 G5:2! / F#5:1.5 E5:.5 D5:1 B4:1 | A4:1 D5:1 F#5:2 / E5:1 A5:1.5! G5:.5 E5:1 | G5:1.5 F#5:.5 E5:2 / E5:1 G5:1 C6:1.5! B5:.5 | B5:2 F#5:1 D#5:1'
    # 1. Una ventana: guitarra y chelo solos.
    for i, c in enumerate('Dm9 Bb F/A C'.split()):
        for q, k, f in ((0, 0, .66), (.5, 2, .36), (1, 1, .44), (1.5, 3, .52), (2, 2, .36), (2.5, 1, .4), (3, 3, .48), (3.5, 2, .34)):
            if i == 0 and q in (.5, 2.5): continue
            v = V[c]; s.note('gui', i * 4 + q, v[min(k, len(v) - 1)], 3.4 - q * .6, f * (.85 + .06 * i), pan=-.2)
    s.play('chelo', 'r:2 A3:1.5 D4:.5 | C4:1 A3:1 F3:2 / A3:1 C4:1 F4:1.5! E4:.5 | E4:3.5 r:.5', 0, 'chelo', .6, 1, .1)
    lay(s, 'arcos', 'F/A C'.split(), 8, 4, .3, 'entra', lo=52, hi=72, players=6)
    # 2. Barrio: guitarra, tiple y cueros. La flauta trae el tema.
    ch = 'Dm Bb F C Gm A'.split()
    for i, c in enumerate(ch):
        t = 16 + i * 4; v = V[c]; w = .56 + .04 * i
        for k, (j, f) in enumerate([(0, 1), (2, .5), (3, .62), (2, .5), (1, .72), (3, .55), (2, .5), (3, .62)]): s.note('gui', t + k / 2, v[min(j, len(v) - 1)], 1.6, w * f, pan=-.25)
        for k in (1, 1.5, 2.5, 3, 3.5): s.strum('tiple', t + k, [m + 12 for m in v[-3:]], .35, .3 + .04 * i + (.08 if k in (1, 3) else 0), 'acero', 1, .35, k in (1, 3), .01)
        s.note('bajo', t, v[0] - (12 if v[0] >= 45 else 0), 1.8, .62, 'bajo'); s.note('bajo', t + 2.5, v[1] - 12, 1.2, .5, 'bajo')
        for k, kd, f in ((0, 'bombo', .55), (1, 'cuero', .3), (1.75, 'cuerito', .2), (2.5, 'bombo', .4), (3, 'cuero', .38), (3.5, 'cuerito', .26)): s.beat('piel', t + k, kd, f + .03 * i, pan=.25 if 'cuer' in kd else 0)
        for k in range(8): s.beat('polvo', t + k / 2, 'maraca', .3 if k % 2 else .18, pan=.4)
    s.play('quena', tema, 16, 'quena', .7, 1, .1, orn=.4, seed=4); s.row('arcos', tema, 16, .4, players=8, up=-12, center=-.2); lay(s, 'arcos', ch, 16, 4, .3, 'entra', lo=50, hi=69, players=5, voices=3)
    # 3. Industria: el arco corto como maquina, el metal abajo.
    ch = 'Dm Dm Bb C Gm A'.split(); arp = pads(ch, 50, 70, 4)
    for i, c in enumerate(ch):
        t = 40 + i * 4; v = V[c]; lo = v[0] - (12 if v[0] > 45 else 0); lo += 12 if lo < 30 else 0
        for k in range(16): s.put('corto', *section(s.at(t + k / 4), .13, arp[i][(0, 2, 1, 2, 3, 2, 1, 2)[k % 8]], (.74 if k % 4 == 0 else .5) + .02 * i, 7, 'cuerdas', 'corto', .5, -.25, seed=k))
        for k in range(8): s.put('corto', *section(s.at(t + k / 2), .2, lo, .7 if k % 4 == 0 else .5, 6, 'cuerdas', 'corto', .4, .25, seed=k + 50))
        for k, kd, f in ((0, 'taiko', .7), (0, 'pison', .55), (1, 'hierro', .26), (1.5, 'tambora', .4), (2, 'pison', .5), (2.75, 'tambora', .38), (3, 'hierro', .32), (3.5, 'tambora', .46)): s.beat('piel' if kd != 'hierro' else 'taller', t + k, kd, f + .02 * i, pan=.35 if kd == 'hierro' else 0)
    s.row('trompas', 'D3:3 A3:1 | D4:2.5! C4:.5 A3:1 | Bb3:3 D4:1 | C4:3 G3:1 | Bb3:2 D4:2! | C#4:4', 40, .74, 'medio', 'metal', 6, center=.15); s.row('trompas', 'D2:4 | D2:4 | Bb2:4 | C3:4 | G2:4 | A2:4', 40, .6, 'medio', 'metal', 4, center=-.1)
    s.play('acor', 'r:4 | F5:1 E5:.5 D5:.5 A4:2 / D5:1.5 F5:.5 Bb5:2! | G5:1.5 E5:.5 C5:2 / Bb4:1 D5:1 G5:1.5! F5:.5 | E5:3.5 r:.5', 40, 'acordeon', .7, 1, .3, seed=9)
    # 4. Concreto: coro, graves tenidos y el tema en toda la fila.
    ch = 'Dm Bb F C Gm A'.split(); arp = pads(ch, 50, 70, 4)
    for i, c in enumerate(ch):
        t = 64 + i * 4; v = V[c]; lo = v[0] - (12 if v[0] > 45 else 0); lo += 12 if lo < 30 else 0
        s.put('graves', *section(s.at(t), s.at(t + 4) - s.at(t), lo, .7, 8, 'cuerdas', 'medio', .5, 0)); s.put('graves', *section(s.at(t), s.at(t + 4) - s.at(t), lo + 12, .55, 6, 'metal', 'medio', .5, 0))
        for k in range(16): s.put('corto', *section(s.at(t + k / 4), .12, arp[i][(0, 2, 1, 3)[k % 4]], .66 if k % 4 == 0 else .42, 6, 'cuerdas', 'corto', .5, -.3, seed=k + 9))
        for k, kd, f in ((0, 'taiko', .85), (.02, 'taiko', .6), (0, 'bombo', .7), (1.5, 'taiko', .5), (2.5, 'taiko', .6), (3, 'tambora', .5), (3.5, 'tambora', .55), (3.75, 'tambora', .42)): s.beat('piel', t + k, kd, f, pan=-.3 if k in (1.5, 3) else .3 if k in (2.5, 3.5) else 0)
        if i % 2 == 0: s.beat('metal', t, 'platillo', .5, pan=.2)
    s.row('arcos', tema, 64, .8, players=12, center=-.2); s.row('arcos', tema, 64, .66, players=8, up=-12, center=.3); lay(s, 'coro', ch, 64, 4, .7, 'medio', 'voz', 9, lo=55, hi=74, vowel='o'); s.row('trompas', 'A3:4 | Bb3:4 | C4:4 | G3:2 C4:2 | D4:4 | C#4:4', 64, .72, 'medio', 'metal', 6)
    # 5. La crisis: todo sube hasta que se corta.
    for i, c in enumerate('Bb C A'.split()):
        t = 88 + i * 4; v = V[c]; lo = v[0] - 12 if v[0] > 45 else v[0]; st = 4 if i < 2 else 6
        for k in range(4 * st): s.put('corto', *section(s.at(t + k / st), .11, v[1 + k % 3] + (12 if i else 0), .56 + .1 * i + .006 * k, 8, 'cuerdas', 'corto', .6, -.2, seed=k + 31)); s.beat('piel', t + k / st, 'tambora' if k % 2 else 'taiko', .34 + .14 * i + .012 * k, pan=.5 * np.sin(k))
        s.put('graves', *section(s.at(t), s.at(t + 4) - s.at(t), lo, .8, 9, 'cuerdas', 'medio', .5, 0)); s.beat('piel', t, 'pison', .9); s.beat('metal', t, 'platillo', .4 + .1 * i)
    lay(s, 'coro', 'Bb C A'.split(), 88, 4, .8, 'medio', 'voz', 9, lo=57, hi=76, vowel='a', shape=lambda i: .8 + .15 * i); s.row('trompas', 'D4:4 | E4:4 | E4:2 G4:2', 88, .8, 'medio', 'metal', 7)
    s.put('arcos', *section(s.at(96), s.at(100) - s.at(96), 69, .8, 14, 'cuerdas', 'medio', .7, 0, to=81)); s.put('arcos', *section(s.at(96), s.at(100) - s.at(96), 73, .7, 10, 'cuerdas', 'medio', .7, 0, to=85))
    cut, back = s.at(100), s.at(107.9)
    for k, x in s.bus.items(): x *= np.interp(np.arange(x.shape[1]) / SR, [cut - .01, cut + .07], [1, 0])
    # 6. Apagon: el golpe, el corazon y dos voces.
    s.put('hondo', cut, hit('taiko', .95)); s.put('hondo', cut + .01, hit('pison', .9)); s.put('hondo', cut, synth_bass(3.2, 26, .8, 160))
    for b in (102, 102.7, 104, 104.7, 106, 106.7): s.beat('hondo', b, 'bombo', .34 if b % 1 == 0 else .24)
    notes, _ = s.line('B3:2 E4:1 D4:1 | B3:3 r:1', 102.5, .6)
    for q in notes:
        if q: s.put('sola', *section(s.at(q[0]), s.at(q[0] + q[1]) - s.at(q[0]), q[2], q[3], 2, 'voz', 'entra' if q[1] > 1 else 'medio', .15, 0, vowel='m'))
    p = hit('platillo', .8)[::-1]; s.put('metal', s.at(108) - len(p) / SR, p)
    for k in range(8): s.beat('piel', 107 + k / 8, 'taiko', .3 + .07 * k, pan=.4 * (-1) ** k)
    # 7. Neon: todos, un tono mas arriba.
    ch = 'Em C G D Am Em C B'.split(); arp = pads(ch, 52, 72, 4)
    for i, c in enumerate(ch):
        t = 108 + i * 4; v = V[c]; lo = v[0] - (12 if v[0] > 45 else 0); lo += 12 if lo < 28 else 0
        for a in ('cuerdas', 'metal'): s.put('graves', *section(s.at(t), s.at(t + 4) - s.at(t), lo + (12 if a == 'metal' else 0), .8, 8, a, 'medio', .5, 0))
        for k in range(16): s.put('corto', *section(s.at(t + k / 4), .12, arp[i][(0, 2, 1, 3, 2, 0, 3, 1)[k % 8]] + (12 if i > 3 else 0), .72 if k % 4 == 0 else .48, 8, 'cuerdas', 'corto', .6, -.3, seed=k + 70)); s.put('hilo', s.at(t + k / 4), analog(.16, arp[i][(0, 2, 1, 3)[k % 4]] + 12, .6 if k % 4 == 0 else .4, 1500 + 160 * i, k), 1, .5 * np.sin(k * .8))
        for k, d in ((0, 1.4), (1.5, .9), (2.5, 1.3)): s.put('sub', s.at(t + k), synth_bass(s.at(t + k + d) - s.at(t + k), lo, .8 if k == 0 else .6))
        for k, kd, f in ((0, 'taiko', .95), (.015, 'taiko', .7), (0, 'pison', .8), (.75, 'tambora', .45), (1.5, 'taiko', .62), (2, 'pison', .6), (2.5, 'taiko', .7), (3, 'tambora', .6), (3.25, 'tambora', .5), (3.5, 'tambora', .62), (3.75, 'tambora', .55)): s.beat('piel', t + k, kd, f, pan=.35 * np.sin(k * 5))
        for k in (1, 3): s.beat('piel', t + k, 'palmas', .5, pan=.1)
        if i % 2 == 0: s.beat('metal', t, 'platillo', .75, pan=.25 * (-1) ** (i // 2))
        s.strum('tiple', t, [m + 12 for m in v[-3:]], .5, .5, 'acero', 1, .35); s.strum('tiple', t + 1.5, [m + 12 for m in v[-3:]], .5, .42, 'acero', 1, .35, False)
    s.row('arcos', alto, 108, .92, players=14, center=-.2); s.row('arcos', alto, 108, .8, players=10, up=-12, center=.3); s.play('quena', alto, 108, 'quena', .85, 1, .15, orn=.3, seed=8); lay(s, 'coro', ch, 108, 4, .9, 'medio', 'voz', 12, lo=57, hi=78, vowel='a')
    s.row('trompas', 'B3:3 E4:1 | E4:2 G4:2! | D4:3 B3:1 | A3:2 D4:2 | E4:3 C4:1 | B3:2 E4:2 | E4:2 G4:2! | F#4:4', 108, .86, 'medio', 'metal', 8)
    # 8. El nombre: un golpe, y queda la guitarra.
    s.beat('piel', 140, 'taiko', 1); s.beat('piel', 140, 'pison', .9); s.beat('metal', 140, 'platillo', .85); lay(s, 'coro', ['Em'], 140, 5, .8, 'medio', 'voz', 12, lo=52, hi=76, vowel='o'); lay(s, 'arcos', ['Em'], 140, 5, .7, 'medio', lo=52, hi=79, players=8); s.put('graves', *section(s.at(140), s.at(145) - s.at(140), 28, .8, 9, 'cuerdas', 'medio', .5, 0))
    for b, m, d, f in ((146, 'B3', 2.4, .56), (147.5, 'E4', 1.6, .5), (148, 'D4', 2, .52), (149, 'B3', 3, .46), (150.5, 'E3', 5, .5), (150.5, 'B3', 5, .34), (150.56, 'G4', 5, .4)): s.note('gui', b, midi(m), d, f, pan=-.1)
    c = {'gui': ('a', -23, 'guitarra', .36, None), 'chelo': ('a', -23.5, None, .45, lambda x: peak(x, 300, -2)), 'quena': ('a', -21.5, None, .5, None), 'tiple': ('a', -29, 'tiple', .3, None), 'bajo': ('b', -25, 'guitarra', .1, lambda x: lp(x, 1800)), 'piel': ('b', -17.5, None, .34, None), 'polvo': ('b', -38, None, .2, None), 'taller': ('b', -30, None, .5, None),
         'corto': ('a', -23, None, .3, None), 'trompas': ('a', -21.5, None, .5, None), 'acor': ('a', -24.5, None, .3, None), 'graves': ('a', -21.5, None, .3, None), 'arcos': ('a', -19, None, .5, None), 'coro': ('a', -21.5, None, .7, None), 'metal': ('b', -30, None, .5, None), 'hondo': ('b', -22, None, .6, None), 'sola': ('a', -30, None, 1.1, None), 'hilo': ('a', -29, None, .3, None), 'sub': ('b', -25, None, .02, None)}
    return s, c, room(2.8, .022)


if __name__ == '__main__':
    t = time.time(); only = M.write; M.write = lambda path, x, kbps=96: only(path, x, kbps) if path.endswith('.wav') else None
    s, spec, ir = trailer(); print({k: round(s.at(b), 2) for k, b in ESCENAS.items()}, flush=True); master(s, spec, 'trailer', -14.5, ir, one=True, tail=2.5); print(f'          hecha en {time.time() - t:.0f} s')
