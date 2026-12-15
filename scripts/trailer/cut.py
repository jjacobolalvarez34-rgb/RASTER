# Arma el tráiler con los tramos grabados (python scripts/trailer/cut.py). Sale en dist/trailer (no va a git).
import subprocess
R='.tmp/trailer/raw/'
segs=[('landing',0.4,6.0),('home',0.8,5.8),('oruga',2.7,2.8),('oruga',9.0,9.0),('trazo',2.1,2.6),('trazo',10.5,8.0),
      ('estela',1.7,2.4),('estela',5.0,7.0),('risco',3.9,2.6),('risco',9.5,9.0),('fiesta',2.0,6.0)]
X=0.4
args=['ffmpeg','-v','error','-y']
for n,s,d in segs: args+=['-ss',str(s),'-t',str(d),'-i',R+n+'.webm']
f=[]
for i,(n,s,d) in enumerate(segs):
    f.append(f'[{i}:v]fps=30,scale=1920:1080:flags=lanczos,setsar=1,format=yuv420p,settb=AVTB[v{i}]')
cur='v0'; off=segs[0][2]
for i in range(1,len(segs)):
    off-=X
    f.append(f'[{cur}][v{i}]xfade=transition=fade:duration={X}:offset={off:.2f}[x{i}]')
    cur=f'x{i}'; off+=segs[i][2]
f.append(f'[{cur}]fade=t=in:st=0:d=0.6,fade=t=out:st={off-1:.2f}:d=1[out]')
args+=['-filter_complex',';'.join(f),'-map','[out]','-c:v','libx264','-preset','slow','-crf','18','-movflags','+faststart','dist/trailer/RASTER-trailer-borrador.mp4']
subprocess.run(args,check=True)
print('dur',off)
