"""Baja el relieve real de las etapas de DAKART y lo deja en packages/games/derrape/relief/.

Solo hace falta si se quiere otra zona u otro tamaño: el resultado ya está en el repositorio. Necesita internet y
Python con numpy, scipy y pillow. Lo que baja queda en .tmp/relieve/.
Alturas de SRTM (NASA y USGS, dominio público) por AWS Terrain Tiles.
"""
import base64
import math
import os
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'packages/games/derrape/relief'
WORK = ROOT / '.tmp/relieve'
(WORK / 't').mkdir(parents=True, exist_ok=True)
os.chdir(WORK)

from concurrent.futures import ThreadPoolExecutor
import numpy as np
Z=12
def px(lat,lon): n=256*2**Z; return (lon+180)/360*n,(1-math.log(math.tan(math.radians(lat))+1/math.cos(math.radians(lat)))/math.pi)/2*n
def get(a):
    x,y=a; p=f't/{Z}-{x}-{y}.png'
    if not os.path.exists(p):
        q=urllib.request.Request(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png',headers={'User-Agent':'terrain-fetch'}); open(p,'wb').write(urllib.request.urlopen(q,timeout=40).read())
    im=np.asarray(Image.open(p).convert('RGB')).astype(float); return im[...,0]*256+im[...,1]+im[...,2]/256-32768
def area(name,lat,lon,km):
    cx,cy=px(lat,lon); res=156543.03392*math.cos(math.radians(lat))/2**Z; half=km*500/res
    x0,x1,y0,y1=int((cx-half)//256),int((cx+half)//256),int((cy-half)//256),int((cy+half)//256)
    ks=[(x,y) for y in range(y0,y1+1) for x in range(x0,x1+1)]
    with ThreadPoolExecutor(6) as e: T=dict(zip(ks,e.map(get,ks)))
    M=np.block([[T[x,y] for x in range(x0,x1+1)] for y in range(y0,y1+1)]); ax,ay=int(cx-half-x0*256),int(cy-half-y0*256); n=int(2*half); M=M[ay:ay+n,ax:ax+n]
    np.save(name+'.npy',M); print(name,M.shape,'m/px',round(res,1),'alturas',M.min().round(),M.max().round())
def window(f, res, x0, y0, km, n):
    M=np.load(f).astype(float); M=nd.gaussian_filter(M,0.7)
    c=(np.arange(n)+0.5)/n*km*1000/res
    Y,X=np.meshgrid(y0*1000/res+c, x0*1000/res+c, indexing='ij')
    return nd.map_coordinates(M,[Y,X],order=3,mode='nearest')
def pack(h, q):
    v=np.round(h/q).astype(int); n=v.shape[0]; out=bytearray()
    for z in range(n):
        for x in range(n):
            a=v[z,x-1] if x else 0; b=v[z-1,x] if z else 0; c=v[z-1,x-1] if x and z else 0
            d=int(v[z,x]-(a+b-c)); e=d*2 if d>=0 else -d*2-1
            if e<255: out.append(e)
            else: out+=bytes([255,e>>8,e&255])
    return base64.b64encode(bytes(out)).decode()
def write(name, h, q, note):
    g=h[::-1,::-1] # en el juego +z es norte y +x oeste
    s=pack(g,q); open(OUT / f'{name}.ts','w',encoding='utf-8',newline='\n').write(f"// {note}\n// Alturas de SRTM (NASA y USGS, dominio público) por AWS Terrain Tiles. Lo genera un script; no se edita a mano.\n\nexport const {name.upper()} = {{ n: {h.shape[0]}, unit: {q}, data: '{s}' }};\n")
    print(name,h.shape,h.min().round(),h.max().round(),len(s)//1024,'KB')
area('cocuy',6.43,-72.29,26); area('iquique',-20.26,-70.08,22)
write('cocuy', window('cocuy.npy',38.0,2.0,5.0,16.384,384), 2, 'DAKART: la Sierra Nevada del Cocuy (Colombia), 16 km de lado, una altura cada 43 m.')
write('iquique', window('iquique.npy',35.9,4.3,8.5,8.192,256), 1, 'DAKART: la costa de Iquique (Chile) y su gran duna, 8 km de lado, una altura cada 32 m.')
