"""Baja el relieve real de las etapas de DAKART y lo deja en packages/games/derrape/relief/.

    python scripts/relieve/relieve.py            las diez del Rally 2027
    python scripts/relieve/relieve.py ula asir   solo esas; también `cocuy` e `iquique`, las de la Travesía

Solo hace falta si se quiere otra zona u otro tamaño: el resultado ya está en el repositorio. Necesita internet y
Python con numpy, scipy y pillow. Lo que baja queda en .tmp/relieve/.
Alturas de SRTM (NASA y USGS, dominio público) por AWS Terrain Tiles.
"""
import base64
import math
import os
import sys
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

# El Rally 2027 (D-211). Centro, kilómetros de lado que caben en los ocho del juego, detalle de la imagen y cuánto se
# bajan las alturas. Entre más grande el pedazo, más se bajan: así las cuestas quedan como las de verdad.
ARABIA={
    'marrojo':(24.411,37.987,64,10,0.16,True,'la costa de Yanbu y el monte Radua'),
    'hisma':(28.567,36.0615,14,13,0.75,False,'los cerros de arenisca de Hisma'),
    'ula':(26.705,37.93,25,12,0.55,False,'el valle de Al-Ula y el llano de Hegra'),
    'jaibar':(25.6575,39.96,16,13,0.6,False,'los volcanes de Harrat Jáibar'),
    'nafud':(28.02,40.93,14,13,0.6,False,'Yubba y las dunas del Gran Nafud'),
    'tuwaiq':(24.949,45.99,14,13,1.1,False,'el Filo del Mundo, en la meseta de Tuwaiq'),
    'vacio':(19.687,45.395,16,13,0.5,False,'las cadenas de dunas del Rub al-Jali, junto a Al-Fau'),
    'hima':(18.322,44.424,15,13,0.6,False,'los cerros de Bir Hima, en Nayrán'),
    'asir':(18.259,42.378,26,12,0.24,False,'el filo de Asir, con Abha, Jebel Sauda y Ríyal Alma'),
    'tihama':(18.264,41.655,50,11,0.28,True,'la costa de la Tihama, en Al-Birk'),
}
def smooth(a,b,v): t=np.clip((v-a)/(b-a),0,1); return t*t*(3-2*t)
def arabia(name, n=256):
    global Z
    lat,lon,km,Z,k,sea,note=ARABIA[name]; area(name,lat,lon,km); M=np.load(name+'.npy'); g=8192/n
    if sea:
        # El mar es lo que toca el borde oeste sin subir del nivel cero. Más hondo mientras más lejos de la orilla.
        wet,_=nd.label(M<=0.5); wet=np.isin(wet,np.unique(wet[:,0][wet[:,0]>0])); m=8192/M.shape[0]
        far=nd.distance_transform_edt(~wet)*m; deep=nd.distance_transform_edt(wet)*m
        M=np.where(wet,-np.minimum(26,deep*0.06),1.8+smooth(0,900,far)*9+np.maximum(M,0)*k)
    else: M=(M-np.percentile(M,0.5))*k+14
    c=(np.arange(n)+0.5)/n*M.shape[0]-0.5; Y,X=np.meshgrid(c,c,indexing='ij')
    h=nd.map_coordinates(nd.gaussian_filter(M,max(0.6,M.shape[0]/n*0.45)),[Y,X],order=3,mode='nearest')
    write(name,h,0.5,f'DAKART: {note} (Arabia Saudita). {km} km de lado llevados a 8, con las alturas al {round(k*100)} %.')
if __name__=='__main__':
    for name in sys.argv[1:] or ARABIA:
        if name=='cocuy': Z=12; area('cocuy',6.43,-72.29,26); write('cocuy', window('cocuy.npy',38.0,2.0,5.0,16.384,384), 2, 'DAKART: la Sierra Nevada del Cocuy (Colombia), 16 km de lado, una altura cada 43 m.')
        elif name=='iquique': Z=12; area('iquique',-20.26,-70.08,22); write('iquique', window('iquique.npy',35.9,4.3,8.5,8.192,256), 1, 'DAKART: la costa de Iquique (Chile) y su gran duna, 8 km de lado, una altura cada 32 m.')
        else: arabia(name)
