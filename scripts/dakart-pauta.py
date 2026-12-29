# DAKART: convierte los nombres y las frases de cada marca de Mamut Herd en trazos SVG, con la letra de su propia página (D-192).
import sys, os
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
F='D:/Repositorios/MamutherdPage/assets/fonts/'; OUT='D:/Repositorios/RASTER/apps/screen/public/invitados/derrape/pauta/'
os.makedirs(OUT,exist_ok=True)
def font(n,w=None):
    f=TTFont(F+n)
    if w: f=instancer.instantiateVariableFont(f,{'wght':w})
    return f
fonts={'bricolage':font('bricolage-800.woff2'),'manrope':font('manrope-var.woff',800),'serif':font('instrumentserif.woff'),'grotesk':font('spacegrotesk-700.woff2'),'unbounded':font('unbounded-800.woff')}
def kern(f):
    # Pares de GPOS tipo 2, formatos 1 y 2: suficiente para letras latinas.
    look={}
    if 'GPOS' not in f: return lambda a,b:0
    subs=[]
    g=f['GPOS'].table
    idx={i for fr in g.FeatureList.FeatureRecord if fr.FeatureTag=='kern' for i in fr.Feature.LookupListIndex}
    for i in sorted(idx):
        for st in g.LookupList.Lookup[i].SubTable:
            if st.LookupType==9: st=st.ExtSubTable
            if st.LookupType==2: subs.append(st)
    def k(a,b):
        for st in subs:
            if a not in st.Coverage.glyphs: continue
            if st.Format==1:
                for r in st.PairSet[st.Coverage.glyphs.index(a)].PairValueRecord:
                    if r.SecondGlyph==b: return (r.Value1.XAdvance if r.Value1 and hasattr(r.Value1,'XAdvance') else 0)
            else:
                v=st.Class1Record[st.ClassDef1.classDefs.get(a,0)].Class2Record[st.ClassDef2.classDefs.get(b,0)].Value1
                return v.XAdvance if v and hasattr(v,'XAdvance') else 0
        return 0
    return k
def svg(name,fk,lines,color,track=0,lead=1.12):
    f=fonts[fk];up=f['head'].unitsPerEm;cm=f.getBestCmap();gs=f.getGlyphSet();k=kern(f);pen=SVGPathPen(gs,lambda v:str(round(v,1)).rstrip('0').rstrip('.') if '.' in str(round(v,1)) else str(v));bp=BoundsPen(gs)
    s=100/up
    for n,l in enumerate(lines):
        x=0;prev=None
        for ch in l:
            g=cm[ord(ch)]
            if prev: x+=k(prev,g)
            t=(s,0,0,-s,x*s,n*100*lead)
            gs[g].draw(TransformPen(pen,t));gs[g].draw(TransformPen(bp,t))
            x+=gs[g].width+track*up;prev=g
    a,b,c,d=bp.bounds
    open(OUT+name+'.svg','w',encoding='utf-8',newline='\n').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{a:.1f} {b:.1f} {c-a:.1f} {d-b:.1f}"><path fill="{color}" d="{pen.getCommands()}"/></svg>\n')
svg('nef-frase','bricolage',['Clientes','que vuelven.'],'#F5F1EA',-.03,1.0)
svg('tino-frase','manrope',['Cada noche, punto','por punto, sabes si','la plata cuadró.'],'#74305F',-.02,1.18)
svg('antesala-nombre','serif',['ANTESALA'],'#111B33',.08)
svg('antesala-frase','serif',['Su lugar, antes','de llegar.'],'#111B33',0,1.08)
svg('raster-frase','unbounded',['Tu pared es','una consola.'],'#F2F2F2',-.01,1.2)
svg('prodigia-nombre','grotesk',['Prodigia'],'#F4F6FB',-.02)
svg('prodigia-frase','grotesk',['Entrena tu cabeza','en 60 segundos.'],'#A794FF',-.02,1.14)
svg('impromptu-nombre','manrope',['impromptu'],'#E8E4DC',-.04)
svg('impromptu-frase','manrope',['Videos de piano','con notas cayendo.'],'#FF9F1C',-.02,1.18)
svg('medida-nombre','unbounded',['Mamut a la medida'],'#EEF3F6',-.01)
svg('medida-frase','manrope',['Tu página web','o tu software,','hecho a la medida.'],'#EEF3F6',-.02,1.18)
