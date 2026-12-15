# Arma el tráiler con los tramos grabados, las cartelas y la música (python scripts/trailer/cut.py).
# Antes: node scripts/trailer/scenes.mjs, node scripts/trailer/cards.mjs y la canción en
# .tmp/trailer/musica/cancion.m4a. Sale en dist/trailer (no va a git).
#
# Los cortes caen en el compás de la canción ("NoCopyright Epic Teaser Trailer", Soundridemusic):
# 150 golpes por minuto, compás de 1,6 s desde 0,39 s (medido con scripts/trailer/ritmo.py).
# Intro hasta 8,4; base desde 8,4; respiro en 18; clímax de 35,6 a 48,4; golpe final en 50.
import subprocess

R = '.tmp/trailer/raw/'
C = '.tmp/trailer/cards/'
SONG = '.tmp/trailer/musica/cancion.m4a'
FPS = 30
BAR = 1.6
B0 = 0.39
END = 57.0  # la canción se apaga hacia 55,5


def bar(k):
    """Comienzo del compás k (en segundos de la canción)."""
    return B0 + k * BAR


# (fuente, desde) en orden; cada una dura hasta el siguiente corte de `cuts`.
plan = [
    (('landing', 0.9), 0.0),
    (('home', 0.6), bar(2)),            # 3,59: segundo golpe de la intro
    (('carta:slater', 0), bar(5)),      # 8,39: arranca la base
    (('estela', 11.0), bar(6)),
    (('carta:stick', 0), bar(8)),
    (('trazo', 11.0), bar(9)),
    (('carta:tanks', 0), bar(11)),      # 17,99: el respiro
    (('oruga', 9.0), bar(12)),
    (('carta:risco', 0), bar(14)),      # 22,79: cambio de sección
    (('risco', 10.6), bar(15)),
    (('mundo', 5.6), bar(17)),
    (('mundo', 11.9), bar(18)),
    (('carta:tarjeta', 0), bar(19)),
    (('tarjeta', 8.2), bar(20)),
    (('carta:arte', 0), bar(22)),       # 35,59: empieza el clímax
    (('estudio', 1.9), bar(23)),
    (('estudio', 7.3), bar(24)),
]
# Clímax: medio compás cada toma.
quick = [('estela', 17.0), ('trazo', 15.0), ('oruga', 13.0), ('risco', 14.0), ('mundo', 13.5),
         ('tarjeta', 19.6), ('oruga', 17.0), ('trazo', 18.0), ('estela', 20.0), ('mundo', 7.5)]
for i, src in enumerate(quick):
    plan.append((src, bar(25) + i * BAR / 2))
plan.append((('fiesta', 2.5), bar(30)))       # 48,39: el bajón
plan.append((('carta:fin', 0), bar(31)))      # 49,99: golpe final

# Cortes en cuadros exactos (sin fundidos: el corte es el golpe).
starts = [round(t * FPS) for _, t in plan] + [round(END * FPS)]
args = ['ffmpeg', '-v', 'error', '-y']
for (n, s), _ in plan:
    if n.startswith('carta:'):
        args += ['-loop', '1', '-framerate', str(FPS), '-i', C + n[6:] + '.png']
    else:
        args += ['-ss', str(s), '-i', R + n + '.webm']
args += ['-i', SONG]
f = []
for i in range(len(plan)):
    frames = starts[i + 1] - starts[i]
    f.append(f'[{i}:v]fps={FPS},scale=1920:1080:flags=lanczos,setsar=1,format=yuv420p,trim=end_frame={frames},setpts=PTS-STARTPTS[v{i}]')
f.append(''.join(f'[v{i}]' for i in range(len(plan))) + f'concat=n={len(plan)}:v=1:a=0,fade=t=in:st=0:d=0.3,fade=t=out:st={END - 1.5}:d=1.5,format=yuv420p[out]')
f.append(f'[{len(plan)}:a]atrim=0:{END},afade=t=out:st={END - 1.5}:d=1.5[aud]')
args += ['-filter_complex', ';'.join(f), '-map', '[out]', '-map', '[aud]',
         '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
         '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', 'dist/trailer/RASTER-trailer.mp4']
subprocess.run(args, check=True)
print('dur', END, 'tomas', len(plan))
