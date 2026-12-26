"""Termina los videos de la transmisión que graba dakart-vivo.mjs: les pone el cierre con el logo y la invitación de Chucho.
Uso: python scripts/dakart-vivo-monta.py salida.mp4 cierre.png FINAL video.mp4 [arriba.mp4 abajo.mp4 rotulos.png]
  COLA=2.4: el sonido sigue esos segundos sobre el logo, para que termine una frase; con SONIDO=otro.mp4 sale de otra grabación de la misma carrera.
  FINAL: el segundo en que se corta y sale el logo. Con tres videos arma el vertical: el primero va en la mitad y pone el sonido.
"""
import os, re, subprocess, sys
SALE, LOGO, FIN, A, *MAS = sys.argv[1:]; FIN = float(FIN); COLA = float(os.environ.get('COLA', 0)); CIERRE = 5.2 + COLA
P = 'apps/screen/'; clips = {x[0]: (float(x[1]), float(x[2])) for x in re.findall(r"\['([^']+)', ([\d.]+), ([\d.]+)\]", open(P + 'invitados/derrape/narrator.ts', encoding='utf8').read())}
de, dura = next(v for k, v in clips.items() if k.startswith('Si usted también quiere correr'))
W, H = (1080, 1920) if MAS else (1920, 1080)
ins = [A, *MAS[:2]] if MAS else [A]
args = sum((['-i', f] for f in ins), [])
if MAS:
    args += ['-i', MAS[2]]
    v = '[1:v]setpts=PTS-STARTPTS[a];[0:v]setpts=PTS-STARTPTS[b];[2:v]setpts=PTS-STARTPTS[c];[a][b][c]vstack=3[s];[s][3:v]overlay=0:0'
else: v = '[0:v]null'
n = len(ins) + (1 if MAS else 0)
SON = os.environ.get('SONIDO')
args += ['-loop', '1', '-framerate', '60', '-t', str(CIERRE), '-i', LOGO, '-ss', str(de), '-t', str(dura), '-i', P + 'public/invitados/derrape/narrador.mp3']
if SON: args += ['-i', SON]
f = f"{v},trim=0:{FIN},setpts=PTS-STARTPTS,fps=60,setsar=1,format=yuv420p[v];" \
    f"[{n}:v]scale={W * 2}:-2,zoompan=z='1+0.08*exp(-on/9)+0.00012*on':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=1:s={W}x{H}:fps=60,fade=t=out:st={CIERRE - 0.5}:d=0.5,setsar=1,format=yuv420p[l];[v][l]concat=n=2:v=1[o];" \
    f"[{n + 2 if SON else 0}:a]atrim=0:{FIN + COLA + 0.5},afade=t=out:st={FIN + COLA - 0.1}:d=0.6,aresample=48000,apad,atrim=0:{FIN + CIERRE}[j];" \
    f"[{n + 1}:a]aresample=48000,aformat=channel_layouts=stereo,volume=2.6,adelay={round((FIN + COLA) * 1000 + 600)}:all=1,asetpts=N/SR/TB,apad,atrim=0:{FIN + CIERRE}[z];" \
    f"[j][z]amix=2:normalize=0,alimiter=limit=0.84:level=false[k]"
subprocess.run(['ffmpeg', '-y', '-v', 'error', *args, '-filter_complex', f, '-map', '[o]', '-map', '[k]', '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', SALE], check=True)
print(SALE, FIN + CIERRE, 's')
