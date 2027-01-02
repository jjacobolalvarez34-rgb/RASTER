// APAGÓN: los programas de dibujo. La base (fachadas, bruma, luces de letrero, desenfoque hexagonal y acumulado)
// es la del prototipo del dueño; el suelo, las calles, el río, la obra y el corte de luz por lote son del juego.

import { SIDE } from './rules.ts';
const MID = (SIDE - 1) / 2;
const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;
float h1(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
uniform float st,T,fz,zo;uniform vec3 TM[11];uniform vec4 TP[2];uniform vec3 TG[8];
#define LO TM[7]
#define HI TM[8]
float snow(float n){float k=TP[0].z;return smoothstep(.78-.68*k,.98-.62*k,n)*min(1.,k*2.5);}
vec3 haze(float y){vec3 l=mix(LO*vec3(1.35,.42,.30),LO,smoothstep(.0,.6,st));return mix(l,HI,smoothstep(-10.,115.,y));}
`;
/** Lo que comparte todo lo que recibe luz. */
const LIT = `uniform vec3 eye,L,Lc;uniform mat4 LVP;uniform sampler2DShadow sh;uniform sampler2D no;
float shade(vec3 w,vec3 n){vec4 a=LVP*vec4(w+n*.14,1);vec3 s=a.xyz*.5+.5;return all(lessThan(abs(s-.5),vec3(.499)))?texture(sh,vec3(s.xy,s.z-.0014)):1.;}
vec3 fogged(vec3 c,vec3 E,vec3 w,float D){float hu=1.-exp(-max(D-90.-fz,0.)*.0040*TP[1].w*(.55+.45*exp(-max(w.y-10.,0.)/70.)));float he=1.-exp(-max(D-55.-fz,0.)*.0026);return min(c*(1.-hu)+E*(1.-he)+haze(w.y)*hu*1.15,vec3(14.));}
`;
export const CUBE_VS = `${HEAD}
layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 iP;layout(location=3)in vec3 iS;layout(location=4)in vec4 iC;layout(location=5)in vec4 iA;
uniform mat4 VP;uniform vec3 uO;uniform vec2 uR;uniform float uGrow;
out vec3 w,lp;flat out vec3 N,Nw,S;flat out vec4 C,A;
void main(){float hh=min(iS.y,uGrow-iP.y);vec3 s=vec3(iS.x,max(hh,0.),iS.z);lp=p*s;vec3 q=iP+lp;w=vec3(q.x*uR.x-q.z*uR.y,q.y,q.x*uR.y+q.z*uR.x)+uO;N=n;Nw=vec3(n.x*uR.x-n.z*uR.y,n.y,n.x*uR.y+n.z*uR.x);S=iS;C=iC;A=iA;gl_Position=hh<=0.?vec4(2.,2.,2.,1.):VP*vec4(w,1);}`;
export const DEPTH_VS = `#version 300 es
layout(location=0)in vec3 p;layout(location=2)in vec3 iP;layout(location=3)in vec3 iS;uniform mat4 VP;uniform vec3 uO;uniform vec2 uR;uniform float uGrow;void main(){float hh=min(iS.y,uGrow-iP.y);vec3 q=iP+p*vec3(iS.x,max(hh,0.),iS.z);gl_Position=hh<=0.?vec4(2.,2.,2.,1.):VP*vec4(vec3(q.x*uR.x-q.z*uR.y,q.y,q.x*uR.y+q.z*uR.x)+uO,1);}`;
export const DEPTH_FS = `#version 300 es
precision mediump float;void main(){}`;
export const CUBE_FS = `${HEAD}${LIT}
in vec3 w,lp;flat in vec3 N,Nw,S;flat in vec4 C,A;out vec4 O;
uniform sampler2D at,lu,lm;uniform vec4 uS;uniform vec4 uTint;uniform float uCity;
/* uS: luz del lote (0 a 1), desgaste, encendido de letreros, cómo se ve la ciudad (-1 descuidada, 0 normal, 1 cuidada) */
vec3 paint(vec3 c){return mix(vec3(dot(c,vec3(.3,.55,.15))),c,TG[7].x)*TG[6];}
vec3 pal(vec3 c){return c.r>=9.5?paint(vec3(c.r-10.,c.gb)):c.r<.5?mix(TM[0],TM[1],c.g):c.r<1.5?TM[2]*(.35+1.3*c.g):c.r<2.5?TM[3]:c.g<.25?TM[4]:c.g<.75?TM[5]:TM[6];}
vec3 neon(float i,vec3 n){if(i<0.)return vec3(0);vec4 a=texelFetch(lu,ivec2(int(i),0),0),b=texelFetch(lu,ivec2(int(i),1),0);vec3 d=a.xyz-w;float q=dot(d,d);d/=sqrt(q);vec3 c=mix(vec3(dot(b.rgb,vec3(.33))),b.rgb,TP[1].x)*(.25+.75*TP[0].y)*b.a*2.0/(7.+q*.26);
 /* Al lado del letrero la luz se frena, y una cara de lado recibe mucha menos: así no se borran las juntas ni las esquinas. */
 float k=smoothstep(.3,1.,TP[0].y);c/=1.+max(c.r,max(c.g,c.b))*.75*k;return c*mix(max(dot(n,d),0.)*.8+.2,max(dot(n,d),0.)*.70+.07,k);}
void main(){float K=C.a,sd=A.x,on=step(A.y,uS.x*1.25-.02);vec3 n=N,b=pal(C.rgb),E=vec3(0);float D=length(eye-w),g=0.;
 vec2 u;float W;if(abs(n.x)>.5){u=vec2(lp.z,lp.y);W=S.z;}else if(abs(n.z)>.5){u=vec2(lp.x,lp.y);W=S.x;}else{u=lp.xz;W=S.x;}u.x+=W*.5;
 vec2 q=(abs(Nw.y)>.5?w.xz:vec2(abs(Nw.x)>.5?w.z:w.x,w.y));float De=D*zo,ce=clamp(1.6-De/140.,0.,1.),cn=clamp(1.7-De/95.,0.,1.);
 vec4 z=texture(no,q*.031),z2=texture(no,q*.17);bool soft=C.r>=9.5;
 vec2 cu=floor(q*2.),cf=fract(q*2.);float ju=step(cf.x,.09)+step(cf.y,.09);b*=1.+(h1(cu+sd)-.5)*(soft?.34:.5)*ce*(1.-.75*cn);b*=1.-(soft?.16:.38)*min(ju,1.)*ce*(1.-.92*cn);
 b*=.55+.9*z.r;if(abs(n.y)<.5&&!soft)b*=1.-(.45+.4*uS.y)*smoothstep(.45,.75,texture(no,vec2(q.x*.09,q.y*.008)).g);
 if(K<.5){vec2 pn=floor(q/vec2(4.,3.));b*=.8+.4*h1(pn+7.);if(cn>0.&&!soft){vec2 pf=fract(q/vec2(4.,3.))*vec2(4.,3.);float jn=min(min(pf.x,4.-pf.x),min(pf.y,3.-pf.y));b*=1.-.42*cn*smoothstep(.09,.04,jn);vec2 th=abs(abs(pf-vec2(2.,1.5))-vec2(1.2,.85));b*=1.-.55*cn*smoothstep(.13,.08,length(th));b*=1.+.22*cn*(texture(no,q*.83).r-.5);if(abs(n.y)<.5)b*=1.-.30*cn*smoothstep(.62,.8,texture(no,vec2(q.x*.35,q.y*.02)).r);}if(!soft)b=mix(b,b*vec3(1.5,.72,.42),smoothstep(.60-.25*uS.y,.78,z2.r*.5+z.g*.6)*.7*max(TP[1].z,uS.y));}
 else if(K<1.5&&abs(n.y)<.5){
  float ti=floor(fract(sd*9.7)*4.);vec2 t=ti<1.?vec2(1.,2.):ti<2.?vec2(3.,2.5):ti<3.?vec2(1.5,3.):vec2(1.,1.);float nx=max(1.,floor(W/t.x));vec2 c=vec2(u.x/(W/nx),u.y/t.y),i=floor(c),f=fract(c);
  vec4 m=ti<1.?vec4(.18,.25,.82,.75):ti<2.?vec4(.06,.3,.94,.68):ti<3.?vec4(.2,.12,.8,.88):vec4(.25,.3,.75,.7);
  float e=step(m.x,f.x)*step(f.x,m.z)*step(m.y,f.y)*step(f.y,m.w)*step(i.y*t.y+t.y,S.y+.01);
  float gr=step(h1(vec2(i.y,sd*77.)),.72),gp=step(h1(vec2(floor(i.x/3.),i.y)+sd*31.),.66),li=gr*gp*step(h1(i+sd*13.),mix(.25,1.,st)*TP[0].x)*on;
  float r=h1(vec2(floor(i.x/4.),floor(i.y/2.))+sd*5.);float mz=.55*(1.-TP[1].x);vec3 lc=r<.70+mz*.5?TM[4]:r<.86+mz*.24?TM[4]*vec3(1.,.72,.45):r<.94+mz*.1?TM[6]:TM[5];
  if(e>.5){b=vec3(.012,.014,.016);g=.5;E+=li*lc*(.55+1.1*h1(i+3.))*1.25*(.65+.35*f.y);}else{b*=.8;if(cn>0.){float un=step(m.x-.03,f.x)*step(f.x,m.z+.03)*step(f.y,m.y)*step(m.y-.09,f.y);b*=1.+.9*cn*un;b*=1.-.35*cn*step(m.x,f.x)*step(f.x,m.z)*step(f.y,m.y-.09)*smoothstep(m.y-.30,m.y-.09,f.y);}}
  if(e>.5&&cn>0.){vec2 fw=(f-m.xy)/(m.zw-m.xy),sz=vec2(W/nx*(m.z-m.x),t.y*(m.w-m.y)),pe=min(fw,1.-fw)*sz;float hh=h1(i+sd*41.),h2=h1(i+sd*7.7),fr=max(step(min(pe.x,pe.y),.075),step(abs(fw.x-.5)*sz.x,.04)*step(1.1,sz.x));
   float bl=step(1.-(hh<.45?h2*.8:0.),fw.y);float body=step(.72,h2)*max(step(length((fw-vec2(.3+.4*hh,.52))*sz*vec2(1.,.9)),.17),step(abs(fw.x-.3-.4*hh)*sz.x,.24)*step(fw.y,.40));float lamp=step(.55,hh)*step(abs(fw.x-.5)*sz.x,.30)*step(.80,fw.y)*step(fw.y,.90);
   E=mix(E,E*(.55+.75*fw.y)*(1.-.72*bl*step(.5,fract(fw.y*sz.y*5.)))*(1.-.85*body*(1.-bl))+li*lc*lamp*1.2,cn);E*=1.-.95*cn*fr;b=mix(b,vec3(.055,.056,.058),cn*fr);g*=1.-cn*fr;}}
 else if(K>1.5&&K<2.5){float s=abs(n.y)>.5?fract(u.x*2.):fract(u.y*2.);b*=mix(.22,1.1,step(.45,s));}
 else if(K>2.5&&K<3.5)E+=b*3.0*step(.04,uS.x)*(.4+.6*on);
 else if(K>3.5&&K<4.5){
  bool an=S.x>S.z;bool fr=an?abs(n.z)>.5:abs(n.x)>.5;float id=floor(sd+.5);if(fr){vec2 v=vec2((an?lp.x*sign(n.z):-lp.z*sign(n.x))/max(S.x,S.z)+.5,1.-lp.y/S.y);if(S.y>max(S.x,S.z)*1.3)v=vec2(1.-v.y,v.x),v.x=1.-v.x,v.y=1.-v.y;
   vec3 t=texture(at,(vec2(mod(id,2.),floor(id/2.))+clamp(v,.01,.99))/vec2(2.,10.)).rgb;vec2 px=fract(vec2(max(S.x,S.z),S.y)*v*4.);t=mix(vec3(dot(t,vec3(.3,.6,.1))),t,max(TP[1].x,.55));t*=.72+.28*step(.14,px.x)*step(.14,px.y);b=t*.25;E+=t*2.1*uS.z*max(TP[1].y,.4);}else b=vec3(.03);}
 else if(K>5.5&&K<6.5){float li=step(h1(vec2(sd*91.,A.y*37.)),mix(.3,1.,st)*TP[0].x+.12)*step(.05,uS.x)*step(A.y*.6,uS.x);vec2 fr=abs(fract(u/vec2(W,S.y))-.5);b=mix(vec3(.05,.045,.04),vec3(.02,.02,.022),step(max(fr.x,fr.y),.42));g=.35;E+=li*TM[4]*(.7+.9*h1(vec2(sd*7.,3.)))*step(max(fr.x,fr.y),.44)*step(.04,fr.x)*1.15;}
 else if(K>7.5){vec2 br=q/vec2(.5,.25);br.x+=.5*mod(floor(br.y),2.);vec2 bf=fract(br);b*=1.-.22*max(step(bf.x,.10),step(bf.y,.16))*ce;b*=.86+.28*h1(floor(br)+sd);}
 /* La nieve no tapa el techo entero: deja libre el borde, se derrite por parches y en tejas, escalones y matas queda poca. Así cada edificio conserva su color. */
 if(n.y>.5){float ls=min(S.x,S.z),rm=min(S.x*.5-abs(lp.x),S.z*.5-abs(lp.z)),sn=snow(z.r*.6+z2.g*.5);sn*=ls>3.?smoothstep(.35,.75,rm)*mix(.35,1.,smoothstep(.40,.52,z.g*.6+z2.r*.4)):.42;if(soft)sn*=.62;b=mix(b,vec3(.74,.79,.85)*TG[7].z,sn);}else if(K<.5||K>7.5)b=mix(b,vec3(.6,.65,.7)*TG[7].z,TP[0].z*.6*smoothstep(1.5,.2,w.y+z2.r*1.2));
 /* La ciudad que confía se pinta y pone matas en las ventanas. La que no, se descascara, se mancha desde el piso y clava tablas. */
 if(abs(uS.w)>.02&&K<1.6||K>7.5&&abs(uS.w)>.02){float ba=max(-uS.w,0.),go=max(uS.w,0.),lu_=dot(b,vec3(.3,.55,.15));float wa=(1.-step(.5,abs(Nw.y)))*(soft?0.:1.);bool wall=wa>.5;
  b=mix(b,vec3(lu_)*vec3(.98,.86,.70)*.74,ba*.62);
  /* Chorreones que bajan y mugre que sube desde el andén: solo en las paredes. */
  {float st2=texture(no,vec2(q.x*.21,q.y*.018)).r*.6+texture(no,vec2(q.x*.06,q.y*.05)).g*.4,mu=1.-smoothstep(0.,7.,w.y+z.r*6.-2.);b*=1.-wa*ba*(.62*smoothstep(.46,.66,st2)+.55*mu);}
  b+=(b-lu_)*.42*go;b*=1.+.20*go;if(wall)b*=1.+.10*go*smoothstep(0.,1.2,w.y);
  if(K>.5&&K<1.5&&wall){vec2 t2=vec2(2.6,3.),ci=floor(vec2(u.x,u.y)/t2);float h=h1(ci+sd*19.);
   if(h<.34*ba){vec2 f2=fract(vec2(u.x,u.y)/t2);float pl=step(.10,fract(f2.y*5.))*step(.10,f2.x)*step(f2.x,.90)*step(.14,f2.y)*step(f2.y,.86);if(pl>.5){b=vec3(.20,.135,.080)*(.6+.7*h1(vec2(floor(f2.y*5.),h*50.)));E=vec3(0);g=0.;}}
   else if(h>1.-.40*go&&cn>.05){vec2 f2=fract(vec2(u.x,u.y)/t2);float bo=step(.18,f2.x)*step(f2.x,.82)*step(.12,f2.y)*step(f2.y,.30);if(bo>.5){vec2 pt=floor(vec2(u.x,u.y)*7.);float pf=h1(pt+sd);b=f2.y<.18?vec3(.20,.10,.06):pf<.58?vec3(.07,.17,.05):pf<.80?vec3(.72,.42,.10):vec3(.70,.66,.58);g=0.;E*=.3;}}}}
 float vi=shade(w,Nw);
 vec3 I=Lc*vi*max(dot(Nw,L),0.)*2.6+haze(w.y)*1.6;
 vec3 lmC=texture(lm,w.xz/uCity+.5).rgb;
 float yy=exp(-max(w.y,0.)/13.);I+=mix(TM[10]*vec3(1.1,.4,.3),TM[10],smoothstep(0.,.6,st))*yy*(.35+.65*max(.35-Nw.y*.5,0.))*(.35+.65*st)*1.1*uS.x;I+=lmC*yy*(.55+.45*max(-Nw.y+.5,0.))*1.4;
 I+=neon(A.z,Nw)+neon(A.w,Nw);
 /* Las aristas de cada bloque: un filo claro arriba y a los lados, una junta oscura abajo. */
 {float k=max(max(smoothstep(.3,1.,TP[0].y),.5*ce),.9*TP[0].z);if(k>0.&&min(S.x,min(S.y,S.z))>.7){bool lid=abs(n.y)>.5;float hy=lid?S.z*.5-abs(lp.z):S.y-lp.y,wx=.5*W-abs(u.x-.5*W),t=max(.11,De*.0012),fa=k*clamp(1.7-De/220.,0.,1.);float up=1.-smoothstep(t*.6,t*1.3,min(hy,wx)),dn=lid?0.:1.-smoothstep(t,t*2.6,lp.y);b*=1.-.42*dn*fa;b=mix(b,mix(b*1.55+.012,b*.42,TP[0].z*step(.5,n.y)),up*(1.-dn)*fa);}}
 b=mix(b,uTint.rgb*(.25+.9*dot(b,vec3(.6))),uTint.a);
 vec3 c=b*I;if(uTint.a>.01)c+=uTint.rgb*uTint.a*.10;if(g>0.){vec3 R=reflect(normalize(w-eye),Nw);E+=haze(60.+R.y*150.)*g*(.2+.8*pow(1.-abs(dot(R,Nw)),3.))*.6;}
 O=vec4(fogged(c,E*(1.-uTint.a*.75),w,D),1);}`;

export const GROUND_VS = `${HEAD}
layout(location=0)in vec2 p;uniform mat4 VP;out vec3 w;void main(){w=vec3(p.x,0.,p.y);gl_Position=VP*vec4(w,1);}`;
export const GROUND_FS = `${HEAD}${LIT}
in vec3 w;out vec4 O;
uniform sampler2D tG,tW,tO,lm;uniform float rv[${SIDE + 4}];uniform float uEra,uCity,uTraffic,uSea,uCare;
/* tG: r construido, g luz, b camino por la izquierda, a camino por arriba. tW: r fértil, g veta, b bosque, a sin abrir. tO: color de aviso por lote. */
const float P=34.;
vec4 lot(vec2 i){if(any(lessThan(i,vec2(0)))||any(greaterThan(i,vec2(${SIDE - 1}.))))return vec4(0);return texelFetch(tG,ivec2(i),0);}
float river(vec2 q){float t=clamp(q.y/P+${MID + 2}.,0.,${SIDE + 2}.999);float i=floor(t),f=t-i;f=f*f*(3.-2.*f);float a=rv[int(i)],b=rv[int(i)+1];float sl=(b-a)/P;return abs(q.x-mix(a,b,f)-sin(q.y*.07)*1.4)*inversesqrt(1.+sl*sl*1.4);}
float frame(vec2 a,float r,float th){vec2 k=abs(a);float d=max(max(k.x,k.y)-r,(k.x+k.y)*.7071-r*1.24);return smoothstep(th,0.,abs(d));}
void main(){vec2 g=w.xz;float D=length(eye-w);
 /* El agua del frente de la portada tapa media pantalla: va derecho, sin calcular calles ni pasto que no se ven. */
 if(uSea<1000.&&g.y>uSea+.6){vec4 n1=mix(texture(no,g*.06),texture(no,g*vec2(.02,.12)),.8);vec3 lq=texture(lm,g/uCity+.5).rgb,V=normalize(w-eye),I=Lc*shade(w,vec3(0,1,0))*L.y*1.3+haze(0.)*1.6+lq*3.2,R=reflect(V,normalize(vec3((n1.r-.5)*.5,1.,(n1.g-.5)*.5)));
  vec3 E=haze(10.+R.y*170.)*(.06+.94*pow(1.-max(-V.y,0.),4.))*1.3+lq*1.7*(.4+n1.g);float si=(.30+.45*pow(1.-max(-V.y,0.),3.))*(.62+.76*smoothstep(.3,.7,texture(no,g*vec2(.012,.16)).r));O=vec4(fogged(TG[4]*.35*I,E,w,D),1.-min(si,.9));return;}
 vec2 lc=g/P+${MID}.5,li=floor(lc),a=(fract(lc)-.5)*P;bool in_=all(greaterThanEqual(li,vec2(0)))&&all(lessThan(li,vec2(${SIDE})));
 vec4 z=texture(no,g*.013),z1=texture(no,g*.06),z2=texture(no,g*.31);vec4 tw=texture(tW,g/uCity+.5);if(!in_)tw=vec4(0,0,.25*z.g,1);
 vec3 E=vec3(0);float gl=0.;
 vec3 b=mix(TG[0],TG[0]*vec3(1.20,1.12,.78),smoothstep(.35,.7,z.r));b*=.62+.75*z1.r;if(!in_&&uSea>1000.){vec4 zz=texture(no,g*.0009+.37),z4=texture(no,g*.0031);b*=.55+.55*zz.r;b=mix(b,b*vec3(1.32,1.02,.74),smoothstep(.42,.66,z4.r*.6+zz.g*.4));}b*=.75+.5*z2.g;
 float fur=.5+.5*sin((g.x*.35+g.y)*2.1);b*=.82+.36*texture(no,g*.11+.3).g;b=mix(b,mix(TG[1],TG[2],.55*fur+.3*z1.g),smoothstep(.25,.7,tw.r+(z1.r-.5)*.5));
 b=mix(b,TG[3]*(.6+.8*z2.r),smoothstep(.3,.7,tw.g+(z1.g-.5)*.6));b=mix(b,b*vec3(.55,.62,.5),smoothstep(.2,.8,tw.b));
 vec4 me=lot(li);vec2 sx=sign(a);float bx=max(me.r,lot(li+vec2(sx.x,0)).r),bz=max(me.r,lot(li+vec2(0,sx.y)).r),bd=max(max(bx,bz),lot(li+sx).r);
 vec2 k=abs(a),nn_=li+step(vec2(0),a);vec4 nw=lot(nn_);bx=max(bx,lot(vec2(nn_.x,li.y)).b);bz=max(bz,lot(vec2(li.x,nn_.y)).a);bd=max(bd,max(max(nw.b,nw.a),max(lot(nn_-vec2(0,1)).b,lot(nn_-vec2(1,0)).a)));float r1=step(12.2,k.x)*bx,r2=step(12.2,k.y)*bz,r3=step(12.2,k.x)*step(12.2,k.y)*bd;float road=max(max(r1,r2),r3);
 vec2 e=17.-k;float dist=min(r1>.5||r3>.5?e.x:9.,r2>.5||r3>.5?e.y:9.);
 vec3 dirt=vec3(.092,.082,.070)*(.75+.5*z1.r)*(.85+.3*z2.r),tar=vec3(.020,.022,.024)*(.8+.5*z1.g);
 float paved=clamp(uEra-1.,0.,1.);vec3 way=mix(dirt,tar,paved);
 if(road>.5){float side=smoothstep(3.5,3.7,dist);vec3 walk=mix(vec3(.215,.200,.170)*(.85+.3*z2.r),vec3(.105,.103,.098)*(.8+.4*step(.08,fract(g.x*.5))*step(.08,fract(g.y*.5))),paved);b=mix(way,walk,side);b=mix(b,walk*1.45,step(3.32,dist)*step(dist,3.62));gl=paved*(1.-side)*.5*(.5+z1.r);
  float dash=step(fract((r1>.5?g.y:g.x)*.16),.5);b+=vec3(.10)*paved*(1.-side)*smoothstep(.13,.05,dist)*dash*step(min(e.x+step(r1+r3,.5)*9.,e.y+step(r2+r3,.5)*9.),.2);}
 else if(me.r>.5)b=mix(vec3(.105,.098,.078),vec3(.050,.050,.048),paved)*(.7+.6*z1.r);
 if(tw.a>.01&&road<.5){b=mix(b,b*vec3(.40,.46,.44),smoothstep(.35,.65,tw.a));if(in_)b=mix(b,vec3(.62,.57,.46),smoothstep(.030,.018,abs(tw.a-.5))*step(.42,fract((g.x+g.y)*.09)));}
 {float De=D*zo,cn=clamp(1.7-De/105.,0.,1.);if(cn>0.&&in_&&tw.a<.5){if(road>.5&&dist<3.3){b*=1.+cn*.5*(texture(no,g*1.7).r-.5);b*=1.-cn*.45*paved*smoothstep(.035,.0,abs(texture(no,g*.045+.2).g-.5))*step(.55,z.g+z1.r*.3);vec2 mh=vec2(e.x-1.7,k.y-7.);float md=r1>.5&&r3<.5?length(mh):9.;b=mix(b,vec3(.055,.056,.056)*(.6+.8*step(.5,fract((g.x+g.y)*2.2))),cn*paved*step(md,.62));b*=1.-cn*.6*paved*step(.62,md)*step(md,.74);
   /* paso de cebra en cada esquina */ float zb=r3<.5?(r1>.5?step(10.3,k.y)*step(k.y,11.9)*step(.5,fract(e.x*.72+.1)):r2>.5?step(10.3,k.x)*step(k.x,11.9)*step(.5,fract(e.y*.72+.1)):0.):0.;b=mix(b,vec3(.30,.295,.28)*(.7+.5*z2.r),cn*paved*zb*.8);}
  else if(road<.5&&me.r>.5){vec2 tl=fract(g*.5);b*=1.-cn*.35*max(step(tl.x,.05),step(tl.y,.05));b*=1.+cn*.24*(h1(floor(g*.5))-.5);}
  else if(road<.5)b*=1.+cn*.7*(texture(no,g*1.1).g-.5);}}
 /* El suelo también cuenta cómo va la ciudad: pasto seco, basura y huecos, o pasto verde, matas y andén limpio. */
 {float ba=max(-uCare,0.)*float(in_),go=max(uCare,0.)*float(in_),De=D*zo,cn=clamp(1.7-De/150.,0.,1.);
  if(road<.5&&tw.a<.5){b=mix(b,dot(b,vec3(.3,.55,.15))*vec3(1.42,1.14,.72),ba*.75);b=mix(b,b*vec3(.80,1.28,.66),go*.7);if(me.r>.5)b=mix(b,vec3(.060,.105,.040)*(.6+.8*z2.r),go*.55*smoothstep(.42,.56,z1.r*.5+z.g*.5));vec2 fi=floor(g*1.6);float fh=h1(fi);if(fh<.07*go*step(.48,z1.g)&&length(fract(g*1.6)-.5)<.36)b=mix(b,fh<.03*go?vec3(.62,.36,.09):vec3(.58,.55,.48),cn);}
  else if(road>.5){if(dist>3.5)b*=1.+.28*go-.30*ba;else{float hu=smoothstep(.66,.72,z1.r*.55+z2.g*.45);b=mix(b,vec3(.050,.040,.032)*(.6+.8*z2.r),hu*ba*.85);gl*=1.-hu*ba;}}
  vec2 ti=floor(g*1.15),tf=fract(g*1.15)-.5;float th=h1(ti+3.7),near_=road>.5?step(2.9,dist):me.r;tf+=(vec2(h1(ti+1.),h1(ti+2.))-.5)*.4;if(th<.20*ba*near_*step(.40,z1.g)&&max(abs(tf.x),abs(tf.y*1.5))<.24)b=mix(b,th<.07?vec3(.40,.38,.34):th<.13?vec3(.045,.045,.05):vec3(.26,.19,.11),cn);}
 float rd=river(g);float hw=9.+min(uSea<1000.?26.:5.,max(0.,max(abs(g.x),abs(g.y))-${(SIDE * 34) / 2 + 19}.)*.08);float wet=0.;
 if(rd<hw+3.4){float bank=rd+(z1.r-.5)*2.6;if(road>.5&&rd<hw+1.){b=mix(b,mix(vec3(.16,.11,.07),TM[0],paved)*(.75+.5*step(.1,fract(g.x*.5+g.y*.5))),.8);}else{b=mix(b,TG[3]*.8,smoothstep(hw+3.,hw+1.,bank));wet=smoothstep(hw+.5,hw-.4,bank);b=mix(b,TG[4]*(.6+.5*z.r),wet);}}
 /* Por la calle pasan carros: queda despejada, con la nieve a los lados. Y el suelo va más oscuro que los techos, para que no se peguen. */
 {float lane=road*(1.-smoothstep(2.5,3.5,dist));b=mix(b,vec3(.37,.42,.49)*TG[7].z,(1.-wet)*mix(1.-road*.3,.08+.26*smoothstep(.45,.75,z1.r),lane)*snow(z1.r*.6+z2.g*.45));}
 float mar=step(uSea+(uSea<1000.?0.:sin(g.x*.006)*46.+sin(g.x*.017+1.)*19.+(z.r-.5)*60.),g.y);if(mar>.5){b=mix(TG[3]*.35,TG[4]*.35,smoothstep(uSea,uSea+.6,g.y));road=0.;gl=0.;wet=smoothstep(uSea,uSea+.6,g.y);z1=mix(z1,texture(no,g*vec2(.02,.12)),.8);}
 float vi=shade(w,vec3(0,1,0));vec3 I=Lc*vi*L.y*2.6*(1.-.5*wet)+haze(0.)*1.6;
 vec3 lmC=texture(lm,g/uCity+.5).rgb;I+=lmC*3.2;
 if(road>.5){
  /* faroles: uno por cuadra a cada lado */ vec2 lp=vec2(e.x-2.6,k.y-1.),lq=vec2(k.x-1.,e.y-2.6);float po=0.;if(r1>.5)po+=exp(-dot(lp,lp)*.055);if(r2>.5)po+=exp(-dot(lq,lq)*.055);/* y con la gente cansada, uno de cada dos faroles no se arregla */ po*=1.-max(-uCare,0.)*step(h1(li+floor(k*.04)),.5);I+=TM[4]*po*1.6*mix(.12,1.,st)*max(me.g,.15);
  /* luces de los carros sobre el piso */ float tr=r1*exp(-pow((e.x-1.7)*1.1,2.))+r2*exp(-pow((e.y-1.7)*1.1,2.));vec3 tc=mix(TM[4],vec3(1.,.09,.04),step(0.,r1>.5?a.x:a.y));E+=tc*tr*mix(.02,.5,st)*TG[7].y*(.3+1.2*z.g)*min(uTraffic,1.2)*paved;}
 vec3 c=b*I;if(wet>.01||gl>.01){vec3 nn=normalize(vec3((z1.r-.5)*.5,1.,(z1.g-.5)*.5));vec3 R=reflect(normalize(w-eye),nn);float fr=.06+.94*pow(1.-max(dot(-normalize(w-eye),vec3(0,1,0)),0.),4.);E+=haze(10.+R.y*170.)*fr*(wet*1.3+gl*.35)+lmC*wet*1.7*(.4+z1.g);}
 vec4 ov=in_?texelFetch(tO,ivec2(li),0):vec4(0);
 if(ov.a>.01){float hat=step(.5,fract((a.x+a.y)*.16));float in2=step(max(k.x,k.y),13.2);E+=ov.rgb*ov.a*in2*(.16+.12*hat+.9*frame(a,13.,.5));c*=1.-.45*ov.a*in2;}
 float si=mar*wet*(.30+.45*pow(1.-max(dot(normalize(eye-w),vec3(0,1,0)),0.),3.))*(.62+.76*smoothstep(.3,.7,texture(no,g*vec2(.012,.16)).r));
 O=vec4(fogged(c,E,w,D),1.-min(si,.9));}`;

export const QUAD_VS = `#version 300 es
out vec2 u;void main(){u=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(u*2.-1.,.99999,1);}`;
export const SKY_FS = `${HEAD}in vec2 u;out vec4 O;uniform vec3 F,R,U,uSun;uniform vec2 ta;uniform sampler2D no;void main(){vec2 q=(u*2.-1.)*ta;vec3 d=normalize(F+R*q.x+U*q.y);float n=texture(no,d.xz/(abs(d.y)+.25)*.07+.2).r*.6+texture(no,d.xz/(abs(d.y)+.25)*.2).g*.4;
 float s=max(dot(d,normalize(vec3(uSun.x,.10,uSun.z))),0.);
 O=vec4(haze(20.+d.y*330.)*(1.+smoothstep(.35,.75,n)*.9*smoothstep(-.05,.3,d.y))*1.1+TG[5]*(pow(s,7.)*.55+pow(s,60.)*1.1)*(.7+.6*n),1);}`;

/** Luces vivas, carros, fuego y humo. Se dibujan cada cuadro encima de la imagen quieta. */
export const SPARK_VS = `${HEAD}layout(location=2)in vec4 a;layout(location=3)in vec4 b;uniform mat4 VP;uniform sampler2D dz;uniform vec2 res;uniform vec4 le;uniform vec3 eye;uniform float fo;out vec2 q;flat out vec3 co;flat out float ty,al,de,li;
float lin(float d){return le.z*le.w/(le.w-d*(le.w-le.z));}
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=c;ty=a.w;vec3 P=a.xyz;float s=b.x,k=1.,r0=.16;co=b.y<.5?vec3(1.,.08,.04):b.y<1.5?vec3(.22,.95,.86):b.y<2.5?vec3(1.,.52,.12):b.y<3.5?vec3(1.,.80,.52):vec3(1.,.3,.6);co=mix(vec3(dot(co,vec3(.4,.45,.15)))*vec3(1.05,.95,.85),co,b.y<.5?max(TP[1].x,.85):max(TP[1].x,.5));
 if(ty<.5){k=b.y>2.5&&b.y<3.5?1.:.35+.65*smoothstep(.2,.5,abs(fract(T*(.16+.2*fract(s*7.))+s)-.5)*2.);if(b.w>1.)k=0.;}
 else if(ty<2.5){float n=abs(P.y),d=mod(b.z*T+s*n,n);if(P.y<0.)d=n-d;if(ty<1.5)P=vec3(a.x+d,1.2,a.z);else P=vec3(a.x,1.2,a.z+d);if(ty<1.5)P.x+=sign(a.y)*(b.y>1.5?2.3:-2.3);else P.z+=sign(a.y)*(b.y>1.5?2.3:-2.3);k=b.w*smoothstep(0.,5.,d)*smoothstep(n,n-5.,d);r0=.24;}
 else if(ty<3.5){float t=T*b.z+s*50.;P+=vec3(sin(t)*22.,sin(t*1.7+s*9.)*5.,cos(t*.8)*22.);r0=.18;k=step(b.w,1.);}
 float px=1.,tall=1.;li=0.;if(ty>11.5)co=vec3(b.y);
 /* 10: soldadura y luces de emergencia. 11: brillo del río. Son puntos, como los faroles. */
 /* 12: nube de humo estancada sobre un barrio. Va despacio, se infla y se deshace. */
 if(ty>11.5){li=fract(T*.014*(.8+.4*s)+s);P+=vec3((li-.5)*22.,sin(T*.22+s*40.)*1.1,(li-.5)*11.);r0=b.z*(.80+.3*sin(3.1416*li));tall=.68;}
 else if(ty>10.5){P.z+=fract(T*.035*(.6+s)+s)*22.;P.x+=sin(P.z*.21+s*30.)*1.1;float w=sin(T*(1.1+s)+s*80.);k=smoothstep(.35,1.,w)*.55;r0=.26+.16*s;co=mix(TM[4],vec3(.8,.9,1.),.45);ty=0.;}
 else if(ty>9.5){float f=b.y<.5||b.y>5.?step(.5,fract(T*1.6+s)):step(.35,h1(vec2(floor(T*22.),s*97.)))*step(.45,fract(T*.23+s));k=f*2.2;r0=.34*max(b.z,1.);co=b.y<.5?vec3(1.,.05,.02):b.y>5.?vec3(.08,.30,1.):vec3(.75,.9,1.2);ty=0.;}
 else if(ty>3.5){if(ty<4.5){float q=max(b.z,1.);li=fract(T*.75*(.8+.4*s)+s*7.);P+=vec3(sin(s*90.+T*3.)*.5*q+li*1.4,li*6.4*q,cos(s*70.+T*2.6)*.5*q);r0=2.3*q*(1.-li*.62);tall=1.45;co=mix(vec3(2.6,1.35,.34),vec3(1.5,.20,.02),smoothstep(.05,.7,li));}
  else{bool ne=ty>6.5&&ty<7.5,co_=ty>7.5&&ty<8.5,po=ty>8.5;float sp=ne?.10:co_?.13:po?.42:.05,up=ne?44.:co_?9.:po?4.5:ty<5.5?34.:24.,q=ne||po?max(b.z,.5):1.;li=fract(T*sp+b.w);vec2 dr=co_?vec2(4.,2.):po?vec2(1.5,1.)*(s-.5):vec2(26.,12.)*(ne?.85:1.);
   P+=vec3(li*li*dr.x+sin(s*60.+li*5.)*1.6*li,li*up*(ne?.6+.4*q:1.),li*li*dr.y);r0=ne?(1.7+10.*li)*q:co_?.32+1.9*li:po?(.8+3.*li)*q:ty<5.5?1.5+10.*li:3.+7.*li;}
  k=ty<4.5?step(b.w,1.):1.;}
 vec4 v=VP*vec4(P,1);float z=v.w,h=res.y*.5*le.y;if(z<2.||k<=0.){gl_Position=vec4(0,0,9,1);ty=0.;al=0.;de=0.;co=vec3(0);return;}
 vec2 uv=v.xy/z*.5+.5;float dd=lin(texture(dz,uv).r);de=z;if(ty<3.5&&dd<z-1.6)k=0.;
 float coc=le.x*h*abs(1./fo-1./z);float r=r0*h/z;px=ty>3.5?r+coc*.6:max(r,1.1)+coc;float ba=ty<3.5?max(r,1.1)/px:1.;al=k*(ty<3.5?pow(ba,1.05)*1.9+.05*step(4.,px):1.)*exp(-max(z-55.,0.)*.0030);if(ty<3.5&&px<1.15)al*=.8;if(ty>11.5)al=k;px*=ty<3.5?1.18:1.;
 gl_Position=vec4((v.xy/z+c*vec2(1.,tall)*px/res*2.),0,1);}`;
export const SPARK_FS = `${HEAD}in vec2 q;flat in vec3 co;flat in float ty,al,de,li;out vec4 O;uniform sampler2D dz,no;uniform vec2 res;uniform vec4 le;
float ball(vec2 p,vec2 c,float r){return 1.-length(p-c)/r;}
void main(){if(ty<3.5){vec2 a=abs(q);float x=max(a.x*.866+a.y*.5,a.y);if(x>.92)discard;O=vec4(co*al*(1.+.45*smoothstep(.70,.9,x)),0);return;}
 float r=length(q);if(r>1.)discard;float d=texture(dz,gl_FragCoord.xy/res).r,z=le.z*le.w/(le.w-d*(le.w-le.z)),so=clamp((z-de+3.)/5.,0.,1.);float n=texture(no,q*.12+vec2(li*.2+de*.013,-li*.4)).r*.6+texture(no,q*.3+li).g*.4;
 if(ty>11.5){/* Cinco bolas pegadas, cada una con su luz de arriba: una nubecita, no una mancha. */
  float w=(n-.45)*.30,h=-9.,lu=0.;for(int i=0;i<5;i++){vec3 c=i==0?vec3(-.50,-.20,.36):i==1?vec3(.48,-.22,.34):i==2?vec3(-.14,.16,.46):i==3?vec3(.24,.02,.42):vec3(0.,-.30,.44);c.xy+=.10*vec2(sin(de*3.1+float(i)*2.),cos(de*2.3+float(i)*4.))*.6;float b=ball(q,c.xy,c.z);if(b>h){h=b;lu=(q.y-c.y)/c.z*.55-(q.x-c.x)/c.z*.25;}}
  float k=smoothstep(-.02,.16,h+w)*so*al*min(1.,3.2*sin(3.1416*li))*(.42+.26*co.r);vec3 g=mix(vec3(.30,.265,.235),mix(vec3(.88,.83,.76),vec3(.60,.53,.46),co.r),smoothstep(-.75,.65,lu+w*2.))*mix(1.,.42,smoothstep(.3,1.,TP[0].y));O=vec4(g*k,k);return;}
 float f=smoothstep(1.,.1,r+(n-.45)*1.4)*so*al;if(ty<4.5){f*=(1.-li)*smoothstep(0.,.1,li);O=vec4(co*f*1.3,f*.25);}
 else if(ty<5.5){f*=sin(3.1416*sqrt(li))*.42;O=vec4(mix(vec3(.10,.085,.075),haze(60.)*.9,.45+.4*li)*f*2.*TP[0].w,f);}
 else if(ty<6.5){f*=sin(3.1416*sqrt(li))*.34;O=vec4((haze(90.)*1.6+vec3(.16,.17,.18))*f,f);}
 else if(ty<7.5){f*=sin(3.1416*sqrt(li))*.8;O=vec4(mix(vec3(.018,.015,.013),haze(60.)*.45,li*.75)*f*2.,f);}
 else if(ty<8.5){f*=sin(3.1416*sqrt(li))*.42;O=vec4((haze(70.)+vec3(.26,.25,.24))*f,f);}
 else{f*=sin(3.1416*sqrt(li))*.45;O=vec4((haze(20.)*1.3+vec3(.20,.17,.13))*f,f);}}`;
/** Lo que se mueve hecho de cajas: aspas, carros, grúas, gente, pájaros. Va por encima de la ciudad quieta, midiendo contra su profundidad. `e.x` dice cómo se mueve (MOVE, en alive.ts). */
export const MOVER_VS = `${HEAD}layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec4 a;layout(location=3)in vec4 b;layout(location=4)in vec4 c;layout(location=5)in vec4 e;uniform mat4 VP;out vec3 w,N;flat out vec3 C;
vec3 spin(vec3 v,float r){float k=cos(r),s=sin(r);return vec3(v.x*k-v.z*s,v.y,v.x*s+v.z*k);}
void main(){C=c.rgb;float K=e.x;vec3 l=p*b.xyz;
 if(K>.5){vec3 P=a.xyz,q=n;float ph=b.w;
  if(K<2.5){float m=abs(e.y),d=mod(c.w*T+ph*m,m),sc=smoothstep(0.,5.,d)*smoothstep(m,m-5.,d),g=sign(e.y);if(g<0.)d=m-d;l*=sc;d+=e.z*g*sc+l.x*g;q.xz*=g;float si=l.z*g,y=e.w*sc+l.y;if(K<1.5)w=P+vec3(d,y,si);else{w=P+vec3(-si,y,d);q=vec3(-q.z,q.y,q.x);}}
  else if(K<5.5){float r=a.w+.85*sin(T*c.w*2.+ph*6.28)+.28*sin(T*c.w*.77+ph*17.),tr=K>3.5?-4.*(.5+.5*sin(T*.21+ph*9.)):0.,L=mix(2.5,e.w,.5+.5*sin(T*.33+ph*31.));
   if(K<3.5)l+=vec3(e.y,e.z,0.);else if(K<4.5)l+=vec3(e.y+tr,e.z-L-b.y,0.);else l=vec3(l.x+e.y+tr,e.z-L*p.y,l.z);w=spin(l,r)+P;q=spin(q,r);}
  else if(K<6.5){float R=e.y,s=mod(ph*8.*R+c.w*T,8.*R),k=floor(s/(2.*R)),f=s-k*2.*R-R;vec2 o=k<.5?vec2(f,-R):k<1.5?vec2(R,f):k<2.5?vec2(-f,R):vec2(-R,-f);if(mod(k,2.)<.5)l=vec3(l.z,l.y,l.x),q=q.zyx;w=P+vec3(o.x,e.z+(e.z>.1?abs(sin(T*6.+ph*40.))*.12:0.),o.y)+l;}
  else if(K<7.5){float t=(T*c.w+ph)*6.2832,fl=sin(T*(8.+e.w*3.)+ph*90.)*.7*smoothstep(-.4,.3,sin(T*.5+ph*13.+e.w*3.))+.12;l=vec3(l.x,0.,(p.z+.5)*b.z*e.z);l=vec3(l.x-abs(l.z)*.3,abs(l.z)*sin(fl)+p.y*b.y,l.z*cos(fl));float r=t+1.5708;w=P+vec3(cos(t)*e.y,sin(T*.4+ph*20.)*2.,sin(t)*e.y)+spin(l,r);q=spin(q,r);}
  else if(K<8.5){float t=T*c.w+ph*31.;w=P+vec3(sin(t)*e.y,e.z+(e.z>.1?abs(sin(T*5.+ph*50.))*.13:0.),sin(t*.63+ph*9.)*.35)+l;}
  else{w=P+spin(l,a.w);q=spin(q,a.w);}
  N=q;gl_Position=VP*vec4(w,1);return;}
 float an=(T*c.w+b.w)*6.2832;if(b.x>1.)l.x+=b.x*.5;l.y+=.6;float cs=cos(an),sn=sin(an);l=vec3(l.x*cs-l.y*sn,l.x*sn+l.y*cs,l.z);vec3 nn=vec3(n.x*cs-n.y*sn,n.x*sn+n.y*cs,n.z);float r=a.w;vec2 R=vec2(cos(r),sin(r));w=vec3(l.x*R.x-l.z*R.y,l.y,l.x*R.y+l.z*R.x)+a.xyz;N=vec3(nn.x*R.x-nn.z*R.y,nn.y,nn.x*R.y+nn.z*R.x);gl_Position=VP*vec4(w,1);}`;
export const MOVER_FS = `${HEAD}in vec3 w,N;flat in vec3 C;out vec4 O;uniform sampler2D dz;uniform vec2 res;uniform vec4 le;uniform vec3 eye,L,Lc;
void main(){float d=texture(dz,gl_FragCoord.xy/res).r,z=le.z*le.w/(le.w-d*(le.w-le.z)),m=le.z*le.w/(le.w-gl_FragCoord.z*(le.w-le.z));if(z<m-.4)discard;vec3 n=normalize(N);vec3 c=C*TG[6]*(Lc*max(dot(n,L),0.)*1.7+haze(w.y)*1.7);c*=1.55*TP[0].w;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);O=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1);}`;

export const BLUR_FS = `#version 300 es
precision highp float;in vec2 u;out vec4 O;uniform sampler2D t;uniform vec2 d;void main(){if(d.x>5.){vec3 c=texture(t,u).rgb;float l=max(c.r,max(c.g,c.b));if(!(l<1e4)){O=vec4(0,0,0,1);return;}O=vec4(min(c*smoothstep(.35,1.3,l),vec3(5)),1);return;}vec3 c=texture(t,u).rgb*.227;c+=(texture(t,u+d*1.385).rgb+texture(t,u-d*1.385).rgb)*.316+(texture(t,u+d*3.23).rgb+texture(t,u-d*3.23).rgb)*.07;O=vec4(c,1);}`;
export const FINAL_FS = `${HEAD}in vec2 u;out vec4 O;uniform sampler2D t,tv,b1,b2;uniform float mz,uDim;uniform vec2 res;void main(){vec3 c=texture(t,u).rgb;if(mz<.999){vec2 q=1./res;vec3 k=texture(tv,u).rgb,e=(texture(tv,u+vec2(q.x,0)).rgb+texture(tv,u-vec2(q.x,0)).rgb+texture(tv,u+vec2(0,q.y)).rgb+texture(tv,u-vec2(0,q.y)).rgb)*.25;c=mix(max(k+clamp((k-e)*.7,-.25*k,.35*k),vec3(0)),c,mz);}c+=(texture(b1,u).rgb*.30+texture(b2,u).rgb*.42)*(1.-.55*smoothstep(.3,1.,TP[0].y));c*=1.55*TP[0].w*uDim;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=clamp(c,0.,1.);c=mix(c,c*c*(3.-2.*c),.25);float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,1.08);c=max(c,vec3(.006,.010,.012));c=pow(c,vec3(1./2.2));vec2 v=u-.5;c*=1.-dot(v,v)*.75;c+=(h1(u*res)-.5)*.022;O=vec4(c,1);}`;
export const NOISE_FS = `#version 300 es
precision highp float;in vec2 u;out vec4 O;float h(vec2 p){p=fract(p*vec2(.1031,.1130)+.013);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float n(vec2 p,float P){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=mod(i,P),b=mod(i+1.,P);return mix(mix(h(a),h(vec2(b.x,a.y)),f.x),mix(h(vec2(a.x,b.y)),h(b),f.x),f.y);}
float fb(vec2 x,float P){float a=0.,b=.5;for(int i=0;i<5;i++){a+=b*n(x*P,P);P*=2.;b*=.5;x+=.137;}return clamp((a-.5)*1.6+.5,0.,1.);}void main(){O=vec4(fb(u,4.),fb(u+.4,8.),0,1);}`;
export const TAA_FS = `#version 300 es
precision highp float;in vec2 u;out vec4 O;uniform sampler2D t,dz,hi;uniform mat4 IV,PV;uniform vec2 px;uniform float re;
// Leer lo anterior con una curva y no con un promedio: así no se va lavando cuadro a cuadro.
vec3 cr(vec2 p){vec2 z=vec2(textureSize(hi,0)),s=p*z,q=floor(s-.5)+.5,f=s-q,a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),c=f*(.5+f*(2.-1.5*f)),d=f*f*(-.5+.5*f),e=b+c,x=(q-1.)/z,y=(q+2.)/z,m=(q+c/e)/z;vec4 r=vec4(texture(hi,vec2(m.x,x.y)).rgb,1)*e.x*a.y+vec4(texture(hi,vec2(x.x,m.y)).rgb,1)*a.x*e.y+vec4(texture(hi,m).rgb,1)*e.x*e.y+vec4(texture(hi,vec2(y.x,m.y)).rgb,1)*d.x*e.y+vec4(texture(hi,vec2(m.x,y.y)).rgb,1)*e.x*d.y;return max(r.rgb/r.a,vec3(0));}
void main(){vec3 c=texture(t,u).rgb,mn=c,mx=c;float d=texture(dz,u).r;for(int i=0;i<9;i++){vec2 o=u+(vec2(i%3,i/3)-1.)*px;vec3 k=texture(t,o).rgb;mn=min(mn,k);mx=max(mx,k);float e=texture(dz,o).r;if(e<d)d=e;}
 vec4 w=IV*vec4(u*2.-1.,d*2.-1.,1);w/=w.w;vec4 v=PV*w;vec2 p=v.xy/v.w*.5+.5;bool mal=re>.5||!(p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.)||v.w<=0.;vec3 h=mal?c:cr(p);if(!(dot(h,h)<1e6))h=c;vec3 m=(mx-mn)*.06;h=clamp(h,mn-m,mx+m);float a=mal?1.:.20;float lc=1./(1.+max(c.r,max(c.g,c.b))),lh=1./(1.+max(h.r,max(h.g,h.b)));O=vec4((c*a*lc+h*(1.-a)*lh)/(a*lc+(1.-a)*lh),1);}`;
export const COPY_FS = `#version 300 es
precision highp float;in vec2 u;out vec4 O;uniform sampler2D t;void main(){O=texture(t,u);}`;

/** Marcos en el suelo: dónde está el ratón, qué lote está escogido. Van en la capa viva. */
export const FRAME_VS = `${HEAD}layout(location=0)in vec2 p;uniform mat4 VP;uniform vec4 uF;out vec2 a;out float vz;void main(){a=p*17.;gl_Position=VP*vec4(uF.x+a.x,.12,uF.y+a.y,1);vz=gl_Position.w;}`;
export const FRAME_FS = `${HEAD}in vec2 a;in float vz;out vec4 O;uniform sampler2D dz;uniform vec2 res;uniform vec4 le,uC,uF;
void main(){vec2 k=abs(a);float r=uF.z,d=max(max(k.x,k.y)-r,(k.x+k.y)*.7071-r*1.27),px=max(vz*2./(res.y*le.y),.02);float th=max(uF.w,px*1.1);float f=1.-smoothstep(th-px,th+px,abs(d));float corner=step(r*.42,min(k.x,k.y));f*=mix(.5,1.,corner);float in_=step(d,0.)*.13*(.6+.4*step(.5,fract((a.x+a.y)*.12)));
 float t=texture(dz,gl_FragCoord.xy/res).r,z=le.z*le.w/(le.w-t*(le.w-le.z));float see=z<vz-1.2?.20:1.;float al=(f+in_)*uC.a*see;O=vec4(uC.rgb*al,al*.55);}`;
/** Lo que se va a construir, antes de pagarlo. */
export const GHOST_FS = `${HEAD}in vec3 w,lp;flat in vec3 N,Nw,S;flat in vec4 C,A;out vec4 O;uniform sampler2D dz;uniform vec2 res;uniform vec4 le,uC;
void main(){float t=texture(dz,gl_FragCoord.xy/res).r,z=le.z*le.w/(le.w-t*(le.w-le.z)),m=le.z*le.w/(le.w-gl_FragCoord.z*(le.w-le.z));if(z<m-1.5)discard;float s=.42+.38*max(Nw.y,0.)+.22*max(dot(Nw,normalize(vec3(.6,.2,.5))),0.);float li=.86+.14*step(.35,fract(w.y*1.1-T*.6));vec3 c=uC.rgb*s*li;if(C.a>.5&&C.a<1.5||C.a>2.5&&C.a<3.5||C.a>5.5&&C.a<6.5)c*=1.35;O=vec4(c*uC.a,uC.a);}`;
