import numpy as np, sys
sr=22050
x=np.fromfile(sys.argv[1],dtype=np.float32)
hop=512; n=2048
win=np.hanning(n)
frames=np.lib.stride_tricks.sliding_window_view(x,n)[::hop]*win
S=np.abs(np.fft.rfft(frames,axis=1))
logS=np.log1p(10*S)
flux=np.maximum(0,np.diff(logS,axis=0)).sum(1); flux=np.r_[0,flux]
t=np.arange(len(flux))*hop/sr
rms=np.sqrt((frames**2).mean(1))
# tempo por autocorrelación del onset
o=flux-flux.mean()
ac=np.correlate(o,o,'full')[len(o)-1:]
fps=sr/hop
lags=np.arange(len(ac))/fps
rng=(lags>60/180)&(lags<60/60)
lag=lags[rng][np.argmax(ac[rng])]
print('tempo ~%.1f bpm (periodo %.3f s)'%(60/lag,lag))
# energía por segundo
sec=int(t[-1])+1
E=[rms[(t>=s)&(t<s+1)].mean() for s in range(sec)]
mx=max(E)
print('energia por segundo (0-9):')
print(' '.join(f'{s}:{int(9*e/mx)}' for s,e in enumerate(E)))
# golpes fuertes: picos del flux por encima del percentil 97, separados 0.25 s
thr=np.percentile(flux,97)
peaks=[i for i in range(1,len(flux)-1) if flux[i]>thr and flux[i]>=flux[i-1] and flux[i]>=flux[i+1]]
sel=[]
for i in peaks:
    if not sel or t[i]-t[sel[-1]]>0.25: sel.append(i)
print('golpes fuertes:',' '.join(f'{t[i]:.2f}' for i in sel))
# novedad (cambio de sección): diferencia de energía media entre ventanas de 2 s
w=int(2*fps)
nov=[abs(rms[i:i+w].mean()-rms[i-w:i].mean()) if i>=w and i+w<len(rms) else 0 for i in range(len(rms))]
nov=np.array(nov); cands=np.argsort(nov)[::-1]
ch=[]
for i in cands:
    if all(abs(t[i]-c)>3 for c in ch): ch.append(t[i])
    if len(ch)>=8: break
print('cambios de sección:',' '.join(f'{c:.1f}' for c in sorted(ch)))
