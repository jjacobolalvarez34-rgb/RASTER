"""Monta un video corto con las tomas de dakart-tomas.mjs, cortado en los compases de una canción de PULSO.
Uso: python scripts/dakart-monta.py CARPETA cancion.mp3 cierre.png salida.mp4 [hoja]
  CARPETA: donde están las dakart-*.mp4 · cancion: la híbrida (174 BPM) · cierre: el logo a 1920x1080 · hoja: solo una foto de la mitad de cada plano"""
import os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
DIR, CANCION, CIERRE, OUT = sys.argv[1:5]; HOJA = len(sys.argv) > 5; FPS, C = 60, 240 / 174  # C: un compás
DESDE, HASTA, GOLPE, DURA_CIERRE = 11.034, 33.103, 66.207, 3.4  # la canción: entra el bombo (el golpe fuerte es ocho compases después), hasta el respiro, y el golpe final para el logo
# (toma, segundo en que empieza, compases)
PLANOS = [('piso-pueblo', 1.1, 2), ('helicoptero', 1.0, 1), ('arriba-canon', 2.0, 1), ('lado', 1.2, 2), ('piso-duna', .35, 2),
          ('arriba-volcan', 2.4, 1), ('ciudad', 2.4, 1), ('de-frente', 5.5, 1), ('arriba-selva', 2.0, .5), ('transmision', 5.5, 1), ('arriba-costa', 2.0, .5),
          ('helicoptero', 8.0, 1), ('arriba-nieve', 4.6, 1), ('piso-pueblo', 3.95, .5), ('lado', 4.2, .5)]
COLOR = ['-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709']

def ff(*a): subprocess.run(['ffmpeg', '-y', '-v', 'error', *map(str, a)], check=True)

partes, t = [], 0.0
for i, (toma, a, n) in enumerate(PLANOS):
    q = round((t + n * C) * FPS) - round(t * FPS); t += n * C
    partes.append((os.path.join(DIR, 'dakart-%s.mp4' % toma), a, q, os.path.join(DIR, 'm%02d.%s' % (i, 'jpg' if HOJA else 'mp4'))))
assert abs(t - (HASTA - DESDE)) < .01, t

def uno(p):
    src, a, n, dst = p
    if HOJA: ff('-ss', a + n / FPS / 2, '-i', src, '-frames:v', 1, '-vf', 'scale=480:-2', dst)
    else: ff('-ss', a, '-i', src, '-frames:v', n, '-an', '-r', FPS, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', 17, *COLOR, dst)
with ThreadPoolExecutor(2) as ex: list(ex.map(uno, partes))
if HOJA: sys.exit()
cierre = os.path.join(DIR, 'm-cierre.mp4'); n = round(DURA_CIERRE * FPS)
# El logo entra grande con el golpe y se asienta; sin letreros ni fechas.
ff('-loop', 1, '-framerate', FPS, '-i', CIERRE, '-frames:v', n, '-vf', "scale=3840:-2,zoompan=z='1+0.10*exp(-on/9)+0.00012*on':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=1:s=1920x1080:fps=60,fade=t=in:d=0.08:color=white,fade=t=out:st=%.2f:d=0.6" % (DURA_CIERRE - .6), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', 17, *COLOR, cierre)
lista = os.path.join(DIR, 'm-lista.txt'); open(lista, 'w').write(''.join("file '%s'\n" % os.path.basename(f) for f in [p[3] for p in partes] + [cierre]))
total = t + DURA_CIERRE
ff('-f', 'concat', '-safe', 0, '-i', lista, '-i', CANCION, '-filter_complex',
   '[1]asplit[x][y];[x]atrim=%f:%f,asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st=%f:d=0.01[a];[y]atrim=%f,asetpts=PTS-STARTPTS,afade=t=in:d=0.004,apad[b];[a][b]concat=n=2:v=0:a=1,atrim=0:%f,loudnorm=I=-14:TP=-1.2:LRA=11,aresample=48000[s]' % (DESDE, HASTA, t - .01, GOLPE - .004, total),
   '-map', '0:v', '-map', '[s]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-t', total, OUT)
print('planos', len(PLANOS), 'dura %.2f s' % total)
