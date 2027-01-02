"""Monta el video del Rally 2027 de DAKART con las tomas de dakart-tomas.mjs, sobre "Costa a fondo", una canción del propio juego.
Uso: python scripts/dakart-rally27.py TOMAS TRABAJO salida.mp4 [hoja]
  W=1080 H=1920: vertical, con las tomas grabadas así · hoja: solo una foto de la mitad de cada plano
No cuenta cómo termina el rally: la toma de la llegada (orilla) se queda por fuera."""
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
DIR, T, OUT = sys.argv[1:4]; HOJA = len(sys.argv) > 4; W, H = int(os.environ.get('W', 1920)), int(os.environ.get('H', 1080)); ALTO = H > W; FPS = 60
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); JUEGO = os.path.join(RAIZ, 'apps/screen'); os.makedirs(T, exist_ok=True)
COMPAS, DESDE, FIN = 240 / 168, 0, 6.4  # lo que dura un compás, dónde empieza la canción y cuánto dura el logo
# (toma, segundo en que empieza, compases, etapa, lugar)
PLANOS = [('mar-rojo', 1.7, 2.5, 1, 'Mar Rojo'), ('palmar', 1.2, 1.5, 1, 'El palmar de Yanbu'), ('hisma', .8, 2, 2, 'Hisma'), ('ula', 1.2, 1, 3, 'Al-Ula'), ('lava-fria', 1.6, 1, 4, 'La lava de Jáibar'),
          ('nafud', 1.6, 2, 5, 'El Nafud'), ('filo', 1.4, 2, 6, 'El Filo del Mundo'), ('vacio', .8, 3, 7, 'El Cuarto Vacío'), ('estrellas', .8, 2, 8, 'Bir Hima'), ('asir', 1.4, 1, 9, 'Las nubes de Asir'),
          ('camellos', 1.8, 1, 10, 'La Tihama'), ('hisma', 4.6, .5, 0, ''), ('vacio', 6.4, .5, 0, '')]
VOZ = [(.35, '¡Buenas, buenas! Esto es DAKART, y aquí nadie vino a pasear.'), (17.3, '¡Arena, arena y más arena! ¿Quién se llevó el mar?'), (20.95, 'Aquí hubo mar, Chucho. Hace mucho.'), ('logo', 1.5, '¡Esto fue DAKART! ¡Vuelvan, que hay más tierra!')]
COLOR = ['-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709']
def ff(*a): subprocess.run(['ffmpeg', '-y', '-v', 'error', *map(str, a)], check=True)

# Los rótulos: el número de la etapa y el lugar, como los letreros de la transmisión.
letrero = '<div class="r"><b>%d</b><p><strong>%s</strong><span>Etapa %d de 10</span></p></div>'
css = ('.r{position:absolute;left:%s;%s;display:flex;background:#1a1210e6}.r b{display:grid;place-items:center;min-width:1.9em;background:var(--arcilla);color:#000;font:700 %s/1 Unbounded}'
       '.r p{padding:.7em 1.3em .7em 1em;font-size:%s}.r strong{display:block;font:700 1.5em/1.2 Unbounded;white-space:nowrap}' % (('5vw', 'top:15vh', '3.6vh', '1.75vh') if ALTO else ('4vw', 'bottom:9vh', '5.6vh', '2.5vh')))
lista = [dict(sale='%s-%d.png' % (t, e), ancho=W, alto=H, css=css, html=letrero % (e, lugar, e)) for t, _, _, e, lugar in PLANOS if e]
lista.append(dict(sale='cierre.png', ancho=W, alto=H, fondo='#1a1210', css='.c{height:100%%;display:grid;place-content:center;justify-items:center;gap:%s;text-align:center}svg{width:%s;height:auto}strong{font:700 %s/1 Unbounded;color:var(--sol)}span{font-size:%s}' % (('3.2vh', '80vw', '5.4vh', '2.1vh') if ALTO else ('4.5vh', '52vw', '8vh', '3vh')),
                  html='<div class="c">{{LOGO}}<strong>Rally 2027</strong><span>Juégalo gratis en tu navegador</span></div>'))
if not HOJA:
    json.dump(lista, open(os.path.join(T, 'rotulos.json'), 'w', encoding='utf8'))
    subprocess.run(['node', os.path.join(RAIZ, 'scripts/dakart-rotulos.mjs'), os.path.join(T, 'rotulos.json'), T], check=True, cwd=RAIZ)

partes, t = [], 0.0
for i, (toma, a, n, e, lugar) in enumerate(PLANOS):
    q = round((t + n * COMPAS) * FPS) - round(t * FPS); t += n * COMPAS
    partes.append((os.path.join(DIR, 'dakart-%s.mp4' % toma), a, q, e, os.path.join(T, 'p%02d.%s' % (i, 'jpg' if HOJA else 'mp4')), '%s-%d.png' % (toma, e)))
def uno(p):
    src, a, n, e, dst, rot = p
    if HOJA: return ff('-ss', a + n / FPS / 2, '-i', src, '-frames:v', 1, '-vf', 'scale=%d:-2' % (W // 4), dst)
    corte = ['-ss', a, '-i', src]; v = '[0:v]fps=60,setpts=PTS-STARTPTS'
    if e: corte += ['-loop', 1, '-framerate', FPS, '-i', os.path.join(T, rot)]; v += "[v];[v][1:v]overlay=x='-w*0.7*pow(1-min(1,t/0.3),3)':y=0:shortest=1"
    ff(*corte, '-filter_complex', v + ',format=yuv420p[o]', '-map', '[o]', '-frames:v', n, '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', 17, *COLOR, dst)
with ThreadPoolExecutor(2) as ex: list(ex.map(uno, partes))
if HOJA: sys.exit()
n = round(FIN * FPS); cierre = os.path.join(T, 'cierre.mp4')
ff('-loop', 1, '-framerate', FPS, '-i', os.path.join(T, 'cierre.png'), '-frames:v', n, '-vf', "scale=%d:-2,zoompan=z='1+0.10*exp(-on/9)+0.00012*on':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=1:s=%dx%d:fps=60,fade=t=in:d=0.08:color=white,fade=t=out:st=%.2f:d=0.6" % (W * 2, W, H, FIN - .6), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', 17, *COLOR, cierre)
with open(os.path.join(T, 'lista.txt'), 'w') as f: f.write(''.join("file '%s'\n" % os.path.basename(x) for x in [p[4] for p in partes] + [cierre]))

# La canción corre con los planos y, con el logo, suena su último acorde. Las voces son las del juego; mientras hablan, la música baja.
tomas = {json.loads(x[0]): (int(x[1]), int(x[2]), float(x[3])) for x in re.findall(r'("(?:[^"\\]|\\.)*"), ?(\d+), ?(\d+), ?([\d.]+)\]', open(os.path.join(JUEGO, 'invitados/derrape/takes.ts'), encoding='utf8').read())}
envivo = open(os.path.join(JUEGO, 'public/invitados/derrape/envivo.mp3'), 'rb').read(); total = t + FIN; entran, voz, nombres = [], [], []
for j, v in enumerate(VOZ):
    en, (de, mide, dura) = (t + v[1] if v[0] == 'logo' else v[0]), tomas[v[-1]]; f = os.path.join(T, 'voz%d.mp3' % j); open(f, 'wb').write(envivo[de:de + mide]); entran += ['-i', f]
    assert en + dura < total - .2, v
    voz.append('[%d]aresample=48000,pan=stereo|c0=c0|c1=c0,adelay=%d:all=1,asetpts=N/SR/TB[v%d]' % (j + 2, round(en * 1000), j)); nombres.append('[v%d]' % j)
GOLPE = float(os.environ.get('GOLPE', 112.85))
musica = '[1]asplit[x][y];[x]atrim=%f:%f,asetpts=PTS-STARTPTS,afade=t=out:st=%f:d=0.015[a];[y]atrim=%f,asetpts=PTS-STARTPTS,afade=t=in:d=0.004,apad[b];[a][b]concat=n=2:v=0:a=1,atrim=0:%f,aformat=sample_rates=48000:channel_layouts=stereo[m]' % (DESDE, DESDE + t, t - .015, GOLPE - .004, total)
mezcla = ';'.join([musica, *voz, '%samix=inputs=%d:normalize=0,apad,atrim=0:%f,highpass=f=90,acompressor=threshold=-20dB:ratio=3:attack=5:release=120,volume=3,alimiter=limit=0.8,asplit[v][llave]' % (''.join(nombres), len(voz), total),
                   '[m][llave]sidechaincompress=threshold=0.04:ratio=5:attack=25:release=350[baja]', '[baja][v]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.2:LRA=11,aresample=48000[s]'])
ff('-f', 'concat', '-safe', 0, '-i', os.path.join(T, 'lista.txt'), '-i', os.path.join(JUEGO, 'public/invitados/derrape/radio-costa.mp3'), *entran, '-filter_complex', mezcla, '-map', '0:v', '-map', '[s]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-t', total, OUT)
print('dura %.2f s' % total)
