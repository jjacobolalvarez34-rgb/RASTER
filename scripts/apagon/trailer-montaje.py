# Une las tomas, los letreros y el sonido del tráiler de APAGÓN.
#   python scripts/apagon/trailer-montaje.py sonido     deja .tmp/ap/tr/mezcla.wav
#   python scripts/apagon/trailer-montaje.py video      deja .tmp/ap/APAGON-trailer.mp4 (necesita las 27 tomas y los letreros)
import json, os, subprocess, sys
import numpy as np
# SALIDA cambia la carpeta de las tomas y VIDEO el archivo final.
T, MUS, SR = os.environ.get('SALIDA', '.tmp/ap/tr'), '.tmp/ap/mus/trailer.wav', 48000
def ff(*a): subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *a], check=True)
def load(path):
    raw = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
ORDER = ['over', 'click', 'open', 'close', 'build', 'no', 'news', 'bad', 'coin', 'era', 'dark', 'power']
# Volumen de la música por escena: arranca pequeña para que Neón se sienta grande.
CURVE = [(0, -5), (10.3, -5), (10.9, -3), (26.3, -3), (26.9, -1.5), (42.3, -1.5), (42.9, -.5), (58.3, -.5), (58.8, .5), (66.4, .5), (66.9, -4), (71.7, -4), (71.97, 1), (92.8, 1), (93.6, 0), (110, 0)]
B = 2.6685
# (segundo, efecto, decibelios)
HITS = [(1.0, 'click', -14), (10.65 + B * 3 + 2.1, 'build', -8), (22.7, 'era', -13), (26.67 + B * 3, 'open', -12), (42.68 + B * 3, 'open', -12), (55.0, 'era', -13), (60.0, 'bad', -7), (61.4, 'news', -9), (62.0, 'dark', -6), (64.15, 'dark', -2), (68.56, 'click', -10), (71.95, 'power', -4), (71.97 + 2.669 * 3, 'open', -14), (97.4, 'dark', -7)]
def sound():
    x = load(MUS); n = len(x); t = np.arange(n) / SR
    y = x * (10 ** (np.interp(t, *zip(*CURVE)) / 20))[:, None]
    bank = load('apps/screen/invitados/apagon/musica/efectos.ogg')
    for at, name, db in HITS:
        i = ORDER.index(name) * 4 * SR; s = bank[i:i + int(3.9 * SR)] * 10 ** (db / 20); a = int(at * SR); m = min(len(s), n - a); y[a:a + m] += s[:m]
    # Limitador con anticipo de 5 ms y regreso de 120 ms.
    def limit(y, top):
        from scipy.ndimage import minimum_filter1d, uniform_filter1d
        need = np.minimum(1, top / np.maximum(1e-9, np.abs(y).max(1))); w = int(.005 * SR); g = minimum_filter1d(need, 2 * w + 1); rel = np.exp(-1 / (.12 * SR)); out = np.empty(n); v = 1.
        for k, q in enumerate(g): v = q if q < v else q + (v - q) * rel; out[k] = v
        return y * uniform_filter1d(out, w)[:, None]
    y = limit(y * 10 ** (1.2 / 20), .84); y[-int(.4 * SR):] *= np.linspace(1, 0, int(.4 * SR))[:, None]
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', f'{T}/mezcla.wav'], input=y.astype(np.float32).tobytes(), check=True)
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', f'{T}/mezcla.wav', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr; print('\n'.join(r.splitlines()[-14:]))
def video():
    open(f'{T}/lista.txt', 'w').write(''.join(f"file '{i:02d}.mp4'\n" for i in range(27))); lines = json.load(open(f'{T}/letras.json', encoding='utf-8'))
    args, chain, at, last = ['-f', 'concat', '-safe', '0', '-i', f'{T}/lista.txt'], [], 0, '0:v'
    for k, l in enumerate(lines):
        args += ['-framerate', '30', '-start_number', str(at), '-t', f"{l['count'] / 30:.4f}", '-i', f'{T}/l/%05d.png']; at += l['count']
        chain.append(f"[{k + 1}:v]setpts=PTS-STARTPTS+{l['from']:.4f}/TB[l{k}];[{last}][l{k}]overlay=0:780:eof_action=pass[v{k}]"); last = f'v{k}'
    chain.append(f'[{last}]fade=in:0:12,fade=out:st=106.2:d=0.9,format=yuv420p[v]')
    ff(*args, '-i', f'{T}/mezcla.wav', '-filter_complex', ';'.join(chain), '-map', '[v]', '-map', f'{len(lines) + 1}:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-r', '30', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '320k', '-shortest', '-movflags', '+faststart', os.environ.get('VIDEO', '.tmp/ap/APAGON-trailer.mp4'))
{'sonido': sound, 'video': video}[sys.argv[1]]()
