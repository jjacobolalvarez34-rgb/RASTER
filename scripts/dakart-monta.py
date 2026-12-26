"""Monta videos cortos con las tomas de dakart-tomas.mjs, cortados en los compases de una canción de PULSO y con la voz del narrador.
Los planos cortados se guardan y se vuelven a usar.
Uso: python scripts/dakart-monta.py MONTAJE CARPETA CANCIONES cierre.png salida.mp4 [hoja]
  MONTAJE: hibrida | metal · CARPETA: donde están las dakart-*.mp4 · W=1080 H=1920: vertical, con las tomas grabadas así (sin la de la transmisión, que es para pantalla ancha) · CANCIONES: donde están hibrida.mp3 y metal.mp3 · cierre: el logo, de la medida del video · hoja: solo una foto de la mitad de cada plano"""
import os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
CUAL, DIR, CANCIONES, CIERRE, OUT = sys.argv[1:6]; W, H = int(os.environ.get('W', 1920)), int(os.environ.get('H', 1080)); HOJA = len(sys.argv) > 6; FPS = 60
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); DERRAPE = os.path.join(RAIZ, 'apps/screen')
BIENVENIDA = '¡Bienvenidos a DAKART! Esta tierra no perdona, y hoy la van a conocer.'
# compas: cuánto dura · desde y hasta: el pedazo de canción · golpe: el del logo · cierre: cuánto dura el logo
# planos: (toma, segundo en que empieza, compases) · voz: (segundo del video, frase de narrator.ts); con 'logo' + segundos, desde que sale el logo
MONTAJES = {
    'hibrida': dict(compas=240 / 174, desde=11.034, hasta=33.103, golpe=66.207, cierre=6.4, planos=[
        ('piso-pueblo', 1.1, 2), ('helicoptero', 1.0, 1), ('arriba-canon', 2.0, 1), ('lado', 1.2, 2), ('piso-duna', .35, 2),
        ('arriba-volcan', 2.4, 1), ('ciudad', 2.4, 1), ('de-frente', 5.5, 1), ('arriba-selva', 2.0, .5), ('transmision', 5.5, 1), ('arriba-costa', 2.0, .5),
        ('helicoptero', 8.0, 1), ('arriba-nieve', 4.6, 1), ('piso-pueblo', 3.95, .5), ('lado', 4.2, .5)],
        voz=[('logo', .45, BIENVENIDA)]),
    # Del respiro al final de la canción, sin cortes: calma, los carros arrancan justo en el quiebre (segundo 9), clímax y golpe único.
    'metal': dict(compas=1.5, desde=33.0, hasta=66.0, golpe=66.0, cierre=6.6, planos=[
        ('piso-pueblo', .2, 2), ('arriba-nieve', .5, 2), ('salida', .4, 3),
        ('persigue', 1.0, 1), ('salto-costa', 1.9, 2), ('rueda', 1.5, 1), ('piso-duna', 2.35, 1), ('de-frente', 1.5, 1), ('arriba-canon', 1.0, 1),
        ('de-frente-ciudad', 1.2, 1), ('arriba-volcan', 1.0, 1), ('ciudad', 2.4, 1), ('helicoptero', 5.0, 1), ('persigue', 4.6, 1), ('arriba-selva', 1.0, .5), ('arriba-costa', 3.0, .5),
        ('lado', 2.0, 1), ('de-frente', 5.5, .5), ('rueda', 3.0, .5)],
        voz=[(1.5, '¡Muy buenas! Estamos en vivo, y ya rugen los motores en la línea de salida.'), (9.9, '¡Qué pelea! ¡Rueda con rueda!'), (13.0, '¡Por los aires, señores!'),
             (16.3, 'Aquí sufre la suspensión, sufre el motor, ¡y sufro yo, señores!'), (22.6, '¡A fondo! ¡No quita el pie!'), (27.4, '¡Eso ya no es un carro, es un cohete!'), ('logo', .5, BIENVENIDA)]),
}
M = MONTAJES[CUAL]; C = M['compas']
# En vertical se abre con acción y no hay transmisión, que es para pantalla ancha.
VERTICAL = {('piso-pueblo', 1.1): [('persigue', 1.0, 1), ('piso-pueblo', 2.4, 1)], ('piso-duna', .35): [('de-frente', 1.5, 1), ('piso-duna', 1.75, 1)], ('ciudad', 2.4): [('ciudad', 1.7, 1)], ('transmision', 5.5): [('persigue', 3.0, 1)]}
if H > W: M['planos'] = [q for x in M['planos'] for q in VERTICAL.get(x[:2], [x])]
COLOR = ['-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709']

def ff(*a): subprocess.run(['ffmpeg', '-y', '-v', 'error', *map(str, a)], check=True)

partes, t = [], 0.0
for i, (toma, a, n) in enumerate(M['planos']):
    q = round((t + n * C) * FPS) - round(t * FPS); t += n * C
    partes.append((os.path.join(DIR, 'dakart-%s.mp4' % toma), a, q, os.path.join(DIR, 'm-%s-%g-%d.%s' % (toma, a, q, 'jpg' if HOJA else 'mp4'))))
assert abs(t - (M['hasta'] - M['desde'])) < .01, t

def uno(p):
    src, a, n, dst = p
    if os.path.exists(dst) and os.path.getmtime(dst) > os.path.getmtime(src) and os.path.getsize(dst) > 1000: return  # ya estaba cortado
    if HOJA: ff('-ss', a + n / FPS / 2, '-i', src, '-frames:v', 1, '-vf', 'scale=%d:-2' % (W // 4), dst)
    else: ff('-ss', a, '-i', src, '-frames:v', n, '-an', '-r', FPS, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', 17, *COLOR, dst)
with ThreadPoolExecutor(2) as ex: list(ex.map(uno, partes))
if HOJA: sys.exit()
cierre = os.path.join(DIR, CUAL + '-cierre.mp4'); n = round(M['cierre'] * FPS)
# El logo entra grande con el golpe y se asienta; sin letreros ni fechas.
ff('-loop', 1, '-framerate', FPS, '-i', CIERRE, '-frames:v', n, '-vf', "scale=%d:-2,zoompan=z='1+0.10*exp(-on/9)+0.00012*on':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=1:s=%dx%d:fps=60,fade=t=in:d=0.08:color=white,fade=t=out:st=%.2f:d=0.6" % (W * 2, W, H, M['cierre'] - .6), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', 17, *COLOR, cierre)
lista = os.path.join(DIR, CUAL + '-lista.txt'); open(lista, 'w').write(''.join("file '%s'\n" % os.path.basename(f) for f in [p[3] for p in partes] + [cierre]))

# La voz sale de la grabación del juego; mientras habla, la música baja.
clips = {x[0]: (float(x[1]), float(x[2])) for x in re.findall(r"\['([^']+)', ([\d.]+), ([\d.]+)\]", open(os.path.join(DERRAPE, 'invitados/derrape/narrator.ts'), encoding='utf8').read())}
total = t + M['cierre']; voz, nombres = [], []
for j, v in enumerate(M['voz']):
    en = t + v[1] if v[0] == 'logo' else v[0]; a, d = clips[v[-1]]
    assert en + d < total - .3, (v[-1], en + d, total)
    voz.append('[2]atrim=%f:%f,asetpts=PTS-STARTPTS,aresample=48000,pan=stereo|c0=c0|c1=c0,afade=t=in:d=0.01,adelay=%d:all=1,asetpts=N/SR/TB[v%d]' % (a, a + d + .08, round(en * 1000), j)); nombres.append('[v%d]' % j)
musica = ('[1]asplit[x][y];[x]atrim=%f:%f,asetpts=PTS-STARTPTS,afade=t=in:d=%s,afade=t=out:st=%f:d=0.01[a];[y]atrim=%f,asetpts=PTS-STARTPTS,afade=t=in:d=0.004,apad[b];[a][b]concat=n=2:v=0:a=1,atrim=0:%f,aformat=sample_rates=48000:channel_layouts=stereo[m]'
          % (M['desde'], M['hasta'], '0.4' if CUAL == 'metal' else '0.01', t - .01, M['golpe'] - .004, total))
mezcla = ';'.join([musica, *voz, '%samix=inputs=%d:normalize=0,apad,atrim=0:%f,highpass=f=90,acompressor=threshold=-20dB:ratio=3:attack=5:release=120,volume=4.2,alimiter=limit=0.8,asplit[v][llave]' % (''.join(nombres), len(voz), total),
                   '[m][llave]sidechaincompress=threshold=0.04:ratio=5:attack=25:release=350[baja]', '[baja][v]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.2:LRA=11,aresample=48000[s]'])
ff('-f', 'concat', '-safe', 0, '-i', lista, '-i', os.path.join(CANCIONES, CUAL + '.mp3'), '-i', os.path.join(DERRAPE, 'public/invitados/derrape/narrador.mp3'),
   '-filter_complex', mezcla, '-map', '0:v', '-map', '[s]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-t', total, OUT)
print(CUAL, 'planos', len(M['planos']), 'dura %.2f s' % total)
