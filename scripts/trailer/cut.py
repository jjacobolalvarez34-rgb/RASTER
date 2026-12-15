# Arma el tráiler con los tramos grabados y las cartelas (python scripts/trailer/cut.py).
# Antes: node scripts/trailer/scenes.mjs y node scripts/trailer/cards.mjs. Sale en dist/trailer (no va a git).
import subprocess
R = '.tmp/trailer/raw/'
C = '.tmp/trailer/cards/'
CARD = 1.8
# (escena, desde, cuánto) o ('carta:<id>', 0, cuánto)
segs = [
    ('landing', 0.9, 5.0), ('home', 0.6, 6.0),
    ('carta:slater', 0, CARD), ('estela', 2.3, 2.4), ('estela', 7.0, 6.0),
    ('carta:stick', 0, CARD), ('trazo', 2.9, 2.4), ('trazo', 11.0, 6.0),
    ('carta:tanks', 0, CARD), ('oruga', 2.8, 2.6), ('oruga', 9.0, 7.0),
    ('carta:risco', 0, CARD), ('risco', 10.4, 6.0), ('mundo', 5.4, 4.2), ('mundo', 11.7, 4.2),
    ('carta:tarjeta', 0, CARD), ('tarjeta', 6.0, 4.5), ('tarjeta', 19.2, 3.8),
    ('carta:arte', 0, CARD), ('estudio', 1.8, 2.4), ('estudio', 7.2, 5.0),
    ('fiesta', 2.0, 5.0), ('carta:fin', 0, 3.2),
]
X = 0.4
args = ['ffmpeg', '-v', 'error', '-y']
for n, s, d in segs:
    if n.startswith('carta:'):
        args += ['-loop', '1', '-t', str(d + X), '-i', C + n[6:] + '.png']
    else:
        args += ['-ss', str(s), '-t', str(d), '-i', R + n + '.webm']
f = []
for i, (n, s, d) in enumerate(segs):
    f.append(f'[{i}:v]fps=30,scale=1920:1080:flags=lanczos,setsar=1,format=yuv420p,settb=AVTB[v{i}]')
cur = 'v0'
off = segs[0][2]
for i in range(1, len(segs)):
    off -= X
    f.append(f'[{cur}][v{i}]xfade=transition=fade:duration={X}:offset={off:.2f}[x{i}]')
    cur = f'x{i}'
    off += segs[i][2]
f.append(f'[{cur}]fade=t=in:st=0:d=0.6,fade=t=out:st={off-1:.2f}:d=1[out]')
args += ['-filter_complex', ';'.join(f), '-map', '[out]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-movflags', '+faststart', 'dist/trailer/RASTER-trailer.mp4']
subprocess.run(args, check=True)
print('dur', round(off, 1))
