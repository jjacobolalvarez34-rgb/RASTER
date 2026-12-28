# Corta las grabaciones de la transmisión de DAKART y las empaca para el juego.
#
#   python scripts/dakart-voces.py <carpeta> <salida.mp3> <salida.ts>
#
# La carpeta trae `tandas.json` ([{id, who, lines}]; `who` es 0 o 1 en la cabina y el nombre en el rally) y `crudo/<id>.mp3`, una grabación por tanda con sus frases separadas por
# pausas. Si la tanda trae `cuts` ([[desde, hasta]] en segundos, uno por frase) se usan esos y no se buscan las pausas. Cada frase queda como un mp3 suelto dentro de la salida, uno tras otro, y el .ts dice en qué byte empieza cada uno.
# Necesita ffmpeg y numpy. Solo se corre al grabar frases nuevas: el juego no lo usa.
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np

R = 44100


def load(f):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(R), '-f', 's16le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.int16) / 32768.


def split(x, t):
    """Busca los cortes que dejan cada frase con la duración que le toca y con una pausa larga después."""
    n = len(t); h = R // 200
    e = np.sqrt(np.convolve(x ** 2, np.ones(h * 2) / (h * 2), 'same'))[::h]; on = e > np.percentile(e, 95) * .035
    i = np.where(on)[0]; a, b = int(i[0]), int(i[-1]) + 1; gaps = []; k = a
    while k < b:
        if not on[k]:
            j = k
            while not on[j]: j += 1
            if j - k >= 14: gaps.append((k, j))
            k = j
        k += 1
    start = [a] + [g[1] for g in gaps]; end = [g[0] for g in gaps] + [b]; m = len(start)
    letters = np.array([len(re.sub(r'[^\w ]', '', q)) for q in t], float); stops = np.array([len(re.findall(r'[.!?:;,]+ ', q)) for q in t], float)
    base = np.array([.055, .25, .25]); w = base  # segundos por letra, por pausa de adentro y por arranque
    total = (b - a) / 200 - sum(sorted((g[1] - g[0] for g in gaps), reverse=True)[:n - 1]) / 200
    for turn in range(4):
        want = letters * w[0] + stops * w[1] + w[2]
        if not turn: want *= total / want.sum()
        cost = np.full((n + 1, m + 1), 1e18); back = np.zeros((n + 1, m + 1), int); cost[0, 0] = 0
        for q in range(n):
            for u in range(m):
                if cost[q, u] > 1e17: continue
                for v in range(u, m - (n - 1 - q)):
                    d = (end[v] - start[u]) / 200
                    if d > want[q] * 2.6 + 1: break
                    gap = (gaps[v][1] - gaps[v][0]) / 200 if v < m - 1 else .7
                    c = cost[q, u] + ((d - want[q]) / (.16 * want[q] + .12)) ** 2 + 9 * max(0, .75 - gap) + .6 * abs((v - u) - stops[q])
                    if c < cost[q + 1, v + 1]: cost[q + 1, v + 1] = c; back[q + 1, v + 1] = u
        if cost[n, m] > 1e17: raise SystemExit('no alcanzan los silencios')
        p = []; v = m
        for q in range(n, 0, -1): u = back[q, v]; p.append((start[u], end[v - 1])); v = u
        p.reverse(); d = np.array([(y - z) / 200 for z, y in p])
        if n > 6: w = np.linalg.lstsq(np.vstack([np.stack([letters, stops, np.ones(n)], 1), np.diag([20, 3, 3])]), np.concatenate([d, base * [20, 3, 3]]), rcond=None)[0]
    return [(z * h, y * h) for z, y in p], want


def trim(x, a, b):
    """Una frase sola: con un respiro a los lados, bordes suaves y el mismo volumen que las demás."""
    y = x[max(0, a - 1300):b + 3500].copy(); f = min(700, len(y) // 4)
    y[:f] *= np.linspace(0, 1, f); y[-2200:] *= np.linspace(1, 0, 2200)
    v = np.sqrt((x[a:b] ** 2).mean()); return y * min(.16 / v, .97 / np.abs(y).max())


def encode(y):
    raw = (np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes()
    return subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', str(R), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-id3v2_version', '0', '-write_id3v1', '0', '-b:a', '56k', '-f', 'mp3', '-'], input=raw, capture_output=True, check=True).stdout


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8')
    home, mp3, ts = sys.argv[1:4]; cut = []
    for b in json.load(open(f'{home}/tandas.json', encoding='utf8')):
        x = load(f"{home}/crudo/{b['id']}.mp3")
        if 'cuts' in b: p = [(int(i * R), int(j * R)) for i, j in b['cuts']]; want = [j - i for i, j in b['cuts']]
        else: p, want = split(x, b['lines'])
        for s, (i, j), w in zip(b['lines'], p, want):
            if abs((j - i) / R - w) > .32 * w + .3: print(f"revisar {b['id']}: {(j - i) / R:.2f} s, se esperaban {w:.2f}: {s}")
            cut.append((b['who'], s, trim(x, i, j)))
    with ThreadPoolExecutor(3) as pool: parts = list(pool.map(encode, [c[2] for c in cut]))
    at = 0; rows = []
    for (who, s, y), part in zip(cut, parts):
        rows.append(f"  [{json.dumps(who, ensure_ascii=False)}, {json.dumps(s, ensure_ascii=False)}, {at}, {len(part)}, {len(y) / R:.2f}],"); at += len(part)
    open(mp3, 'wb').write(b''.join(parts))
    open(ts, 'w', encoding='utf8', newline='\n').write(
        f"// Lo escribe scripts/dakart-voces.py: dónde está cada frase en {os.path.basename(mp3)}. No se edita a mano.\n"
        f"export const TAKES: readonly (readonly [who: {'string' if isinstance(cut[0][0], str) else '0 | 1'}, text: string, at: number, size: number, seconds: number])[] = [\n" + '\n'.join(rows) + '\n];\n')
    print(f'{len(rows)} frases, {sum(len(c[2]) for c in cut) / R:.0f} s, {at / 1e6:.2f} MB')
