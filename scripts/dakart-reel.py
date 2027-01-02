"""Arma un reel de "DAKART en vivo": la carrera grabada por dakart-vivo.mjs, la tabla que se mueve sola y los dos presentadores.
Uso: python scripts/dakart-reel.py guion.json CARPETA salida.mp4
  guion.json: {"toma": "r1", "desde": 2.0, "hasta": 20.5, "titulo": "Rueda con rueda", "voz": [[0.3, 0, "¡No cabe ni una hoja de papel entre esos dos!"], [3.4, 1, "El de atrás va a ciegas, con todo ese polvo."]], "cierre": "Si usted..."}
  desde y hasta: segundos de la toma · voz: [segundo del reel, 0 Chucho o 1 Marisol, frase que ya esté grabada en el juego] · cierre: lo que dice Chucho con el logo
  CARPETA: donde están toma.mp4 y toma.json (grabadas con "limpia" y "mudos", en 1080 x 1920). Las frases salen de las grabaciones del juego: no se gasta nada."""
import json, os, re, subprocess, sys
GUION, DIR, OUT = sys.argv[1:4]; G = json.load(open(GUION, encoding='utf8')); W, H, FPS = 1080, 1920, 60
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); J = os.path.join(RAIZ, 'apps/screen/invitados/derrape/'); P = os.path.join(RAIZ, 'apps/screen/public/invitados/derrape/')
T = os.path.join(DIR, G['toma'] + '-partes'); os.makedirs(T, exist_ok=True); D, HA = G['desde'], G['hasta']; LARGO = HA - D; FIN = 5.4
def ff(*a): subprocess.run(['ffmpeg', '-y', '-v', 'error', *map(str, a)], check=True)

# Las frases: las primeras 78 de Chucho van juntas en narrador.mp3, las demás sueltas dentro de envivo.mp3.
def frase(quien, texto, sale):
    if quien == 0:
        m = re.search(r"\['%s', ([\d.]+), ([\d.]+)\]" % re.escape(texto), open(J + 'narrator.ts', encoding='utf8').read())
        if m: ff('-ss', m[1], '-t', float(m[2]) + .06, '-i', P + 'narrador.mp3', '-ac', 1, '-ar', 48000, sale); return float(m[2])
    m = re.search(r'\[%d, ?%s, ?(\d+), ?(\d+), ?([\d.]+)\]' % (quien, re.escape(json.dumps(texto, ensure_ascii=False))), open(J + 'takes.ts', encoding='utf8').read())
    if not m: sys.exit('Esa frase no está grabada: ' + texto)
    with open(P + 'envivo.mp3', 'rb') as f: f.seek(int(m[1])); trozo = f.read(int(m[2]))
    open(sale + '.mp3', 'wb').write(trozo); ff('-i', sale + '.mp3', '-ac', 1, '-ar', 48000, sale); return float(m[3])
voces = [(t, q, x, os.path.join(T, 'v%d.wav' % i)) for i, (t, q, x) in enumerate(G['voz'])]; dura = [frase(q, x, f) for _, q, x, f in voces]
for (a, d), (b, *_) in zip(zip([v[0] for v in voces], dura), voces[1:]):
    if a + d > b + .15: sys.exit('Dos frases se pisan en el segundo %.2f' % b)
if voces[-1][0] + dura[-1] > LARGO + .1: sys.exit('La última frase se sale: acaba en %.2f y el reel corta en %.2f' % (voces[-1][0] + dura[-1], LARGO))
fin = frase(0, G['cierre'], os.path.join(T, 'fin.wav')); assert fin + .7 < FIN

# Letreros: arriba EN VIVO y la tabla de los cuatro primeros; abajo, quién habla y qué dice. Todo lejos de los botones de las redes.
CSS = '''.v{position:absolute;left:60px;top:262px;display:flex;font:700 34px/1 Unbounded}.v b{background:var(--arcilla);color:#000;padding:16px 22px}.v b::before{content:'';display:inline-block;width:18px;height:18px;border-radius:50%;background:#000;margin-right:14px}.v span{background:#1a1210e0;padding:16px 22px;font:700 30px/34px 'IBM Plex Mono'}
ol{position:absolute;left:60px;top:346px;width:470px;padding:0;list-style:none;font:500 30px/1 'IBM Plex Mono'}li{display:flex;gap:20px;padding:13px 20px;margin-bottom:5px;background:#1a1210d0}li b{color:var(--sol)}li.yo{background:var(--arena);color:#000}li.yo b{color:#000}
.s{position:absolute;left:60px;right:120px;top:640px;display:flex;flex-direction:column;align-items:flex-start}.s i{font:700 28px/1 'IBM Plex Mono';background:var(--c);color:#000;padding:10px 16px}.s p{font:700 46px/1.25 Unbounded;background:#1a1210e6;padding:20px 24px;text-wrap:balance}'''
log = json.load(open(os.path.join(DIR, G['toma'] + '.json'), encoding='utf8')); tabla = [(r[0], r[3].split(',')) for r in log if r[2] == 'tabla']
# Un adelanto que dura menos de medio segundo no cambia la tabla: si no, parpadea.
pasos = []
for i, (t, orden) in enumerate(tabla):
    hasta = tabla[i + 1][0] if i + 1 < len(tabla) else 1e9
    if hasta - t < .5 and i + 1 < len(tabla) and pasos: continue
    if hasta > D and t < HA and (not pasos or pasos[-1][1] != orden[:4]): pasos.append((max(0, t - D), orden[:4]))
yo = G.get('yo', tabla[0][1][-1]); nombre = G.get('nombre', yo); hojas = [dict(sale='aire.png', html='<div class="v"><b>EN VIVO</b><span>%s</span></div>' % G['titulo'])]
hojas += [dict(sale='t%d.png' % i, html='<ol>%s</ol>' % ''.join('<li%s><b>%d</b>%s</li>' % (' class="yo"' if n == yo else '', k + 1, nombre if n == yo else n) for k, n in enumerate(o))) for i, (_, o) in enumerate(pasos)]
hojas += [dict(sale='s%d.png' % i, html='<div class="s" style="--c:%s"><i>%s</i><p>%s</p></div>' % (('#f5a623', 'Chucho') if q == 0 else ('#f3ead9', 'Marisol')) .__add__((x,))) for i, (_, q, x, _f) in enumerate(voces)]
hojas.append(dict(sale='cierre.png', fondo='#1a1210', css='.c{height:100%;display:grid;place-content:center;justify-items:center;gap:60px;text-align:center}svg{width:820px;height:auto}span{font-size:40px}', html='<div class="c">{{LOGO}}<span>Juégalo gratis en tu navegador</span></div>'))
json.dump([dict(ancho=W, alto=H, **{'css': CSS, **h}) for h in hojas], open(os.path.join(T, 'hojas.json'), 'w', encoding='utf8'))
subprocess.run(['node', os.path.join(RAIZ, 'scripts/dakart-rotulos.mjs'), os.path.join(T, 'hojas.json'), T], check=True, cwd=RAIZ)

ent, fil, v = ['-ss', D, '-t', LARGO, '-i', os.path.join(DIR, G['toma'] + '.mp4')], ['[0:v]fps=60,setpts=PTS-STARTPTS[v0]'], 'v0'
# Cada letrero se lee una sola vez y se queda puesto: repetirlo con -loop lo volvía a abrir en cada cuadro.
def pone(f, a, b):
    global v; n = (len([x for x in ent if x == '-i'])); ent.extend(['-i', os.path.join(T, f)]); fil.append("[%s][%d:v]overlay=eof_action=repeat:enable='gte(t,%.3f)*lt(t,%.3f)'[v%d]" % (v, n, a, b, n)); v = 'v%d' % n
pone('aire.png', 0, LARGO)
for i, (t, _) in enumerate(pasos): pone('t%d.png' % i, t, pasos[i + 1][0] if i + 1 < len(pasos) else LARGO)
for i, (t, *_) in enumerate(voces): pone('s%d.png' % i, t, min(LARGO, t + dura[i] + .25, voces[i + 1][0] if i + 1 < len(voces) else 99))
n = len([x for x in ent if x == '-i']); ent += ['-loop', 1, '-framerate', FPS, '-t', FIN, '-i', os.path.join(T, 'cierre.png')]
fil.append("[%d:v]scale=%d:-2,zoompan=z='1+0.08*exp(-on/9)+0.00012*on':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=1:s=%dx%d:fps=60,fade=t=out:st=%.2f:d=0.5,setsar=1,format=yuv420p[l];[%s]setsar=1,format=yuv420p[u];[u][l]concat=n=2:v=1[o]" % (n, W * 2, W, H, FIN - .5, v))
total, k, todas = LARGO + FIN, n + 1, [(t, f) for t, _, _, f in voces] + [(LARGO + .6, os.path.join(T, 'fin.wav'))]
for i, (t, f) in enumerate(todas): ent += ['-i', f]; fil.append('[%d:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=%d:all=1[a%d]' % (k + i, round(t * 1000), i))
fil.append('%samix=inputs=%d:normalize=0,apad,atrim=0:%f,highpass=f=90,acompressor=threshold=-20dB:ratio=3:attack=5:release=120,volume=3.4,alimiter=limit=0.8,asplit[voz][llave]' % (''.join('[a%d]' % i for i in range(len(todas))), len(todas), total))
fil.append('[0:a]afade=t=out:st=%f:d=0.5,apad,atrim=0:%f[carros];[carros][llave]sidechaincompress=threshold=0.04:ratio=4:attack=20:release=300[baja];[baja][voz]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.2:LRA=11,aresample=48000[s]' % (LARGO - .45, total))
ff(*ent, '-filter_complex', ';'.join(fil), '-map', '[o]', '-map', '[s]', '-c:v', 'libx264', '-preset', 'fast', '-crf', 18, '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-t', total, OUT)
print('%s: %.1f s, %d cambios en la tabla' % (OUT, total, len(pasos)))
