# Une el tráiler que explica APAGÓN: tomas de explica-tomas.js, letreros y la música del juego.
#   python scripts/apagon/explica-montaje.py            deja SALIDA/APAGON-explica.mp4 (SALIDA: .tmp/ap/ex)
#   python scripts/apagon/explica-montaje.py sonido     solo la mezcla
import json, os, re, subprocess, sys
import numpy as np
T, SR, M = os.environ.get('SALIDA', '.tmp/ap/ex'), 48000, 'apps/screen/invitados/apagon/musica/'
LINEAS = [[.5, 4.7, 'Esta ciudad la levantas tú.'], [5.4, 9.6, 'Y se puede apagar entera.'], [10.2, 13.3, 'Un juego de construir ciudades.'], [13.8, 19.7, 'Pones una casa. Llega gente.'], [20.3, 27.2, 'La gente pide agua, comida, luz y trabajo.'],
          [27.8, 33.7, 'Cada edificio necesita a los otros.'], [34.3, 40.7, 'Si una planta cae, puede tumbar a las demás.'], [41.3, 47.2, 'Vende lo que te sobra. Compra lo que te falta.'], [47.8, 53.7, 'Otras tres ciudades quieren ganarte.'],
          [54.3, 60.7, 'Te proponen tratos. Tú decides.'], [61.3, 69.5, 'De caserío a metrópoli, en cuatro etapas.'], [70.1, 76.2, 'Una partida: unos 40 minutos.'], [76.8, 81.7, 'Juega solo o con hasta tres amigos en línea.'], [84, 89.6, 'Juégalo gratis en tu navegador.']]
# (pieza, desde qué segundo suena, a qué segundo del video entra, hasta cuándo, decibelios)
PIEZAS = [('ventana', 0, 0, 14.5, 0), ('barrio', 0, 13.2, 28.5, 0), ('industria', 8, 27.3, 41.8, 0), ('concreto', 8, 40.8, 62, 0), ('neon', 20, 61, 90, 1)]
FIN, CRUCE = 90, 1.2
ORDER = ['over', 'click', 'open', 'close', 'build', 'no', 'news', 'bad', 'coin', 'era', 'dark', 'power']
# Los efectos son los del juego, puestos donde la imagen los pide.
HITS = [(5.9, 'dark', -5), (15.7, 'build', -8), (20.6, 'build', -10), (22.1, 'build', -10), (23.6, 'build', -10), (25.1, 'build', -10), (27.6, 'open', -12), (34.3, 'news', -9), (34.9, 'dark', -3), (41.1, 'open', -12), (54.1, 'news', -11), (59, 'coin', -10), (61, 'era', -14), (69.9, 'open', -12), (82, 'power', -10)]
def ff(*a): subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *a], check=True)
def load(path):
    raw = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
def sonido():
    y = np.zeros((FIN * SR, 2))
    for name, de, a, b, db in PIEZAS:
        n = int((b - a) * SR); x = load(M + name + '.ogg')[int(de * SR):int(de * SR) + n] * 10 ** (db / 20); n = len(x); c = int(CRUCE * SR); g = np.ones(n)
        if a > 0: g[:c] = np.sin(np.linspace(0, np.pi / 2, c))
        if b < FIN: g[-c:] = np.cos(np.linspace(0, np.pi / 2, c))
        i = int(a * SR); y[i:i + n] += x * g[:, None]
    t = np.arange(len(y)) / SR
    y *= (10 ** (np.interp(t, [0, 5.4, 6.2, 9.5, 13, 34, 35, 40, 41.5, 90], [0, 0, -9, -9, 0, 0, -6, -6, 0, 0]) / 20))[:, None]  # se encoge cuando se va la luz
    bank = load(M + 'efectos.ogg')
    for at, name, db in HITS:
        i = ORDER.index(name) * 4 * SR; s = bank[i:i + int(3.9 * SR)] * 10 ** (db / 20); a = int(at * SR); m = min(len(s), len(y) - a); y[a:a + m] += s[:m]
    y[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))[:, None]
    # El volumen se sube parejo, sin que la mezcla respire: se mide, se lleva a -14 LUFS y un limitador cuida los picos.
    sale = lambda y, f, *fin: subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', f, *fin], input=y.astype(np.float32).tobytes(), capture_output=True).stderr.decode('utf8', 'replace')
    mide = float(re.findall(r'I:\s+(-[\d.]+) LUFS', sale(y, 'ebur128', '-f', 'null', '-'))[-1])
    sale(y * 10 ** ((-14 - mide) / 20), 'alimiter=limit=0.84:level=false:attack=5:release=120', '-c:a', 'pcm_s24le', f'{T}/mezcla.wav'); print('mezcla', mide, 'LUFS, llevada a -14')
def video():
    json.dump(LINEAS, open(f'{T}/lineas.json', 'w', encoding='utf8')); subprocess.run(['node', 'scripts/apagon/trailer-letras.mjs'], check=True, env={**os.environ, 'SALIDA': T, 'LINEAS': f'{T}/lineas.json', 'FONDO': 'rgba(8,9,11,.96),rgba(8,9,11,.9) 52%,transparent'})
    n = len([f for f in os.listdir(T) if f[:2].isdigit() and f.endswith('.mp4')]); open(f'{T}/lista.txt', 'w').write(''.join(f"file '{i:02d}.mp4'\n" for i in range(n))); lines = json.load(open(f'{T}/letras.json', encoding='utf-8'))
    args, chain, at, last = ['-f', 'concat', '-safe', '0', '-i', f'{T}/lista.txt'], [], 0, '0:v'
    for k, l in enumerate(lines):
        args += ['-framerate', '30', '-start_number', str(at), '-t', f"{l['count'] / 30:.4f}", '-i', f'{T}/l/%05d.png']; at += l['count']
        chain.append(f"[{k + 1}:v]setpts=PTS-STARTPTS+{l['from']:.4f}/TB[l{k}];[{last}][l{k}]overlay=0:780:eof_action=pass[v{k}]"); last = f'v{k}'
    chain.append(f'[{last}]fade=in:0:10,fade=out:st={FIN - .8}:d=0.8,format=yuv420p[v]')
    ff(*args, '-i', f'{T}/mezcla.wav', '-filter_complex', ';'.join(chain), '-map', '[v]', '-map', f'{len(lines) + 1}:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-r', '30', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '320k', '-shortest', '-movflags', '+faststart', f'{T}/APAGON-explica.mp4')
sonido()
if sys.argv[1:] != ['sonido']: video()
