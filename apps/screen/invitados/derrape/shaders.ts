// DAKART: programas de dibujo. Lo que no cabe en un equipo lento está detrás de una palabra
// (SHADOW, DETAIL, LIGHTS, MIRROR, HDR...): el programa se arma sin eso y no cuesta nada.

const FRAME = `
uniform vec3 uEye, uSun, uSunCol, uSkyTop, uSkyMid, uSkyLow, uFogCol;
uniform vec4 uFog; // densidad, alto, baja con la altura, brillo hacia el sol
uniform float uTime;
`;

/** Cielo sin nubes: también es lo que reflejan la pintura, el vidrio y los charcos. */
const SKY = `
vec3 skyAt(vec3 d) {
  float h = clamp(d.y, -1.0, 1.0);
  vec3 c = mix(uSkyMid, uSkyTop, pow(max(h, 0.0), 0.55));
  c = mix(c, uSkyLow, smoothstep(0.02, -0.25, h));
  float s = max(dot(d, uSun), 0.0);
  return c + uSunCol * (0.06 * pow(s, 6.0) + 0.16 * pow(s, 60.0));
}
`;
const TONE = `
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
#ifdef GRADE
// El color de cada lugar puesto al pintar: da casi lo mismo que juntarlo todo al final y no cuesta otra pasada.
uniform vec4 uLook; // exposición, contraste, saturación, viñeta
uniform vec3 uTint;
uniform vec2 uView;
vec3 toScreen(vec3 c) {
  c = mix(vec3(0.5), pow(aces(c * uLook.x * uTint), vec3(1.0 / 2.2)), uLook.y);
  c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, uLook.z);
  vec2 mid = gl_FragCoord.xy / uView - vec2(0.5, 0.52);
  return max(c * (1.0 - uLook.w * smoothstep(0.12, 0.62, dot(mid, mid))), 0.0);
}
#else
vec3 toScreen(vec3 c) { return pow(aces(c), vec3(1.0 / 2.2)); }
#endif
`;

/** El dibujo de una grieta: rayos que salen del golpe, arcos que los unen y el centro molido.
 *  Devuelve (línea fina, borde oscuro de la línea, número del pedazo, molido). `p` en metros desde el golpe. */
const CRACK = `
float ch(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
vec4 crackAt(vec2 p, float s, float seed, float px) {
  float r = length(p), reach = 0.14 + s * 0.95;
  if (s <= 0.0 || r > reach * 1.3) return vec4(0.0, 0.0, 0.5, 0.0);
  float n = 13.0 + floor(ch(seed) * 6.0), a = atan(p.y, p.x) / 6.28318 * n + n, i = mod(floor(a), n), f = fract(a);
  float h = ch(i + seed * 17.0), g = ch(i * 3.7 + seed * 5.0), wide = r * 6.28318 / n;
  // Cada rayo va casi recto, con quiebres secos de milímetros, y llega hasta donde le alcanzó la fuerza.
  float bend = abs(fract(r * (3.1 + 2.0 * h) + g) - 0.5) * 0.034 + abs(fract(r * (11.0 + 9.0 * g) + h) - 0.5) * 0.009 - 0.0107;
  float at = 0.5 + (h - 0.5) * 0.6;
  float far = reach * (0.4 + 0.85 * g), w = mix(0.0013, 0.0002, clamp(r / far, 0.0, 1.0)) * (0.7 + 0.6 * s);
  float d = r < far ? abs((f - at) * wide + bend * smoothstep(0.03, 0.2, r)) : 1.0, j = mod(i + step(at, f), n);
  // Arcos: rectos entre rayo y rayo, a alturas distintas en cada gajo.
  float step1 = reach * 0.17, q = r / step1 + (f - at) * (ch(j * 1.9 + seed) - 0.5) * 0.9 + ch(j + seed * 3.0) * 0.7, k = floor(q);
  if (r < reach * 0.75 && ch(j * 7.0 + k * 13.0 + seed) > 0.3 + 0.6 * r / reach) d = min(d, abs(fract(q) - 0.5) * step1 + 0.0004);
  float thin = min(1.0, w * 3.0 / (w + px)), line = (1.0 - smoothstep(w, w + px, d)) * thin, halo = (1.0 - smoothstep(w, w * 2.6 + px * 1.3, d)) * thin;
  float dust = 1.0 - smoothstep(0.3, 1.0, r / (0.018 + 0.06 * s) + ch(floor(p.x * 260.0) + floor(p.y * 260.0) * 57.0) * 0.55);
  return vec4(line, halo, ch(j * 5.0 + k * 11.0 + seed), dust);
}
`;

/** Los faros de los carros: cuánta luz llega a un punto. El haz es ancho y bajo, con el centro más fuerte, y se corta arriba. */
export const BEAM = `
#ifdef HEADS
uniform vec4 uHead[HEADS]; // lugar y fuerza
uniform vec3 uHeadDir[HEADS];
const vec3 LAMP = vec3(1.0, 0.92, 0.78);
#ifdef DETAIL
#define WETGLINT 1.0
#else
#define WETGLINT 0.16 // sin relieve en el piso, el reflejo sería una lengua blanca
#endif
float beamAt(vec3 p, int i, out vec3 L) {
  vec3 v = p - uHead[i].xyz, d = uHeadDir[i];
  float q = length(v);
  v /= q; L = -v;
  float c = dot(v, d);
  if (c < 0.3 || q > 130.0) return 0.0;
  float x = dot(v, normalize(vec3(d.z, 0.0, -d.x))) / c, y = v.y / c - d.y;
  // La luz llega casi rasante al piso: quien la usa le sube el ángulo (elevado a 0,6) para que se lea sobre el asfalto.
  float hot = exp(-x * x * 9.0 - y * y * 80.0), flood = exp(-x * x * 2.4 - y * y * 16.0);
  // De cerca se frena: si no, el carro que viene pegado quema toda la imagen.
  float f = (i == 0 ? 1.0 : mix(0.06, 1.0, smoothstep(0.5, 13.0, q))) * (hot + 0.32 * flood) * mix(1.0, 0.3, smoothstep(0.03, 0.12, y)) * uHead[i].w * 260.0 / (40.0 + q * q) * smoothstep(130.0, 60.0, q);
  return f / (1.0 + f * 0.09); // sobre la nieve no se quema
}
#endif
`;

const SHADE = `
#ifdef SHADOW
float shadowAt(vec3 q) {
  vec2 e = abs(q.xy - 0.5) * 2.0;
  float edge = max(e.x, e.y);
  if (edge > 0.98 || q.z > 1.0) return 1.0;
  float z = q.z - 0.0009, s = 0.0;
#if SHADOW > 1
  float a = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))) * 6.283;
  vec2 r = vec2(cos(a), sin(a)) * uShadowPx;
  for (int i = 0; i < 9; i++) {
    float f = sqrt((float(i) + 0.5) / 9.0) * 2.6, t = float(i) * 2.39996;
    vec2 o = vec2(cos(t), sin(t)) * f;
    s += texture(uShadow, vec3(q.xy + vec2(o.x * r.x - o.y * r.y, o.x * r.y + o.y * r.x), z));
  }
  s /= 9.0;
#else
  s = 0.25 * (texture(uShadow, vec3(q.xy + vec2(-0.7, -0.4) * uShadowPx, z)) + texture(uShadow, vec3(q.xy + vec2(0.7, -0.4) * uShadowPx, z))
    + texture(uShadow, vec3(q.xy + vec2(0.4, 0.8) * uShadowPx, z)) + texture(uShadow, vec3(q.xy + vec2(-0.4, 0.8) * uShadowPx, z)));
#endif
  return mix(s, 1.0, smoothstep(0.8, 0.98, edge));
}
#endif
`;
/** Lo común con el terreno del mundo abierto (ground.ts). */
export const COMMON = FRAME + SKY + TONE + SHADE;

/** La cabina por dentro (cockpit.ts). El techo tapa el cielo: la luz solo entra por las ventanas, y eso se calcula con las medidas
 *  del carro, sin mapa de sombras. Por eso el sol dibuja el parabrisas en el tablero y se corre al girar. */
const INTERIOR = `
uniform mat4 uCar;
uniform vec4 uCab[3]; // (atrás, adelante, atrás arriba, adelante arriba), (techo, cintura, ancho abajo, ancho arriba) y la luz de los relojes
vec3 toCar(vec3 v) { return v * mat3(uCar); }
// Un rayo que sale desde adentro: 1 si se va por un vidrio, 0 si pega en lata. \`soft\`: qué tan borroso es el borde, por metro.
float paneAt(vec3 p, vec3 l, float soft) {
  vec4 a = uCab[0], b = uCab[1];
  float tall = b.x - b.y, up = p.y - b.y, sx = l.x < 0.0 ? -1.0 : 1.0;
  float kf = (a.w - a.y) / tall, kb = (a.z - a.x) / tall, ks = (b.w - b.z) / tall;
  float dF = l.z - kf * l.y, dB = kb * l.y - l.z, dS = sx * l.x - ks * l.y;
  float tF = dF > 0.0001 ? max(a.y + kf * up - p.z, 0.0) / dF : 100.0, tB = dB > 0.0001 ? max(p.z - a.x - kb * up, 0.0) / dB : 100.0, tS = dS > 0.0001 ? max(b.z + ks * up - sx * p.x, 0.0) / dS : 100.0;
  float t = min(tF, min(tB, tS)), e = 0.004 + soft * t;
  vec3 q = p + l * t;
  float y = q.y - b.y, h = clamp(y / tall, 0.0, 1.0), d;
  if (t == tS) { float zf = a.y + kf * y - q.z, zb = q.z - a.x - kb * y, post = abs(q.z - mix(mix(a.x, a.y, 0.46), mix(a.z, a.w, 0.5), h)); d = min(min(zf, zb) - 0.07, post - 0.045); }
  else d = b.z + ks * y - abs(q.x) - 0.07;
  d = min(d, min(y - 0.02, tall - y - 0.07));
  return smoothstep(-e, e, d);
}
// Lo que alumbra cada ventana según su tamaño, qué tan lejos queda y hacia dónde mira la pieza.
vec3 glow4(vec3 p, vec3 n, vec3 sky, vec3 land) {
  vec4 a = uCab[0], b = uCab[1];
  float tall = b.x - b.y, y = b.y + tall * 0.5, w = (b.z + b.w) * 0.5, zf = (a.y + a.w) * 0.5, zb = (a.x + a.z) * 0.5, span = zf - zb;
  vec3 sum = (sky + land) * 0.035;
  for (int i = 0; i < 4; i++) {
    vec3 c = i == 0 ? vec3(0.0, y, zf) : i == 1 ? vec3(0.0, y, zb) : vec3(i == 2 ? w : -w, y, (zf + zb) * 0.5), v = c - p;
    float area = i < 2 ? 2.0 * w * tall : span * tall * 0.8, q = dot(v, v), r = sqrt(q);
    v /= r;
    float face = max(dot(n, v) * 0.82 + 0.18, 0.0), out1 = i < 2 ? abs(v.z) : abs(v.x);
    sum += mix(land, sky, smoothstep(-0.3, 0.45, v.y + 0.12 + n.y * 0.25)) * area * face * (0.25 + 0.75 * out1) / (3.1416 * q + area);
  }
  return sum;
}
`;

export const SCENE_VERT = `
in vec3 aPos; in vec4 aNormal; in vec4 aColor; in vec4 aMat;
#ifdef INST
in vec4 aInst; in vec4 aTurn;
#ifdef WORLD
uniform vec2 uReach; // de dónde a dónde se encoge un adorno al alejarse
uniform vec3 uEye;
#endif
#endif
#ifdef ROAD
in vec2 aRoad;
out vec2 vRoad;
#endif
uniform mat4 uVP, uModel;
invariant gl_Position; // la cabina se dibuja dos veces y tiene que caer en el mismo punto
uniform float uTime;
uniform vec4 uWind; // fuerza x, z, ráfaga
#ifdef SKIN
uniform vec4 uDent[8]; // abolladuras: lugar en el carro y hondura
#endif
#ifdef CABIN
uniform vec3 uSun, uSunCol, uSkyTop, uSkyMid, uDirt;
out vec3 vIn, vSky, vLand;
${INTERIOR}
#endif
uniform vec3 uSink; // cuánto se hunde lo lejano (curva del horizonte)
out vec3 vPos, vLocal, vNormal;
out vec4 vColor;
out vec4 vMat;
flat out int vLayer;
flat out float vSeed;
flat out vec3 vTurn; // giro y tamaño: lo necesitan las ventanas para saber hacia dónde queda el cuarto
#ifdef SHADOW
uniform mat4 uShadowVP;
out vec3 vShadow;
#endif
#ifdef CLIP
uniform float uClip;
out float vClip;
#endif
void main() {
  int layer = int(aMat.w + 0.5);
  vec3 p = aPos, n = aNormal.xyz;
  vSeed = 0.0; vTurn = vec3(uModel[0][0], uModel[2][0], 1.0);
#ifdef INST
  p *= aInst.w;
  vLocal = p;
#ifdef WORLD
  p *= 1.0 - smoothstep(uReach.x, uReach.y, distance(aInst.xz, uEye.xz));
#endif
  if (layer == 9) {
    float g = sin(uTime * 1.7 + aTurn.w * 6.28 + p.y * 0.35) + 0.5 * sin(uTime * 3.9 + aTurn.w * 17.0 + p.x);
    p.xz += uWind.xy * g * 0.012 * max(p.y, 0.0);
    p.y += 0.02 * g * uWind.z;
  }
  p = vec3(p.x * aTurn.x + p.z * aTurn.y, p.y, -p.x * aTurn.y + p.z * aTurn.x) + aInst.xyz;
  n = vec3(n.x * aTurn.x + n.z * aTurn.y, n.y, -n.x * aTurn.y + n.z * aTurn.x);
  vSeed = aTurn.w; vTurn = vec3(aTurn.xy, aInst.w);
  vColor = vec4(aColor.rgb * aColor.rgb * (0.78 + 0.44 * aTurn.z), aColor.a);
#else
  vLocal = p;
#ifdef SKIN
  // La lata cede donde pegaron: se hunde hacia adentro y queda arrugada.
  for (int i = 0; i < 8; i++) {
    vec4 d = uDent[i];
    if (d.w <= 0.0) continue;
    float near = 1.0 - smoothstep(0.1, 0.55 + d.w * 1.7, distance(p, d.xyz));
    if (near <= 0.0) continue;
    vec3 way = normalize(-d.xyz * vec3(1.0, 0.35, 1.0) - vec3(0.0, 0.0001, 0.0));
    vec3 crease = sin(vLocal.yzx * vec3(19.0, 23.0, 17.0) + vLocal.zxy * vec3(11.0, 7.0, 13.0));
    p += (way * (0.8 + 0.35 * crease.x) + crease * 0.16) * d.w * near;
    n = normalize(n + crease * near * min(0.7, d.w * 2.6));
  }
#endif
  p = (uModel * vec4(p, 1.0)).xyz;
  n = mat3(uModel) * n;
  vColor = vec4(aColor.rgb * aColor.rgb, aColor.a);
#endif
#ifdef ROAD
  vRoad = aRoad;
#endif
  vPos = p; vNormal = n;
#ifdef CABIN
  // La luz de las ventanas cambia despacio: se calcula en los vértices y casi no cuesta.
  vIn = toCar(p - uCar[3].xyz);
  // El piso le devuelve su color a la cabina: arena tibia en el desierto, verde apagado en el bosque.
  vLand = mix(uDirt, vec3(dot(uDirt, vec3(0.3, 0.59, 0.11))), 0.45) * (uSkyMid * 0.6 + uSunCol * max(uSun.y, 0.0) * 0.75);
  vSky = uCab[1].z > 0.0 ? glow4(vIn, toCar(normalize(n)), mix(uSkyMid, uSkyTop, 0.3), vLand) * 2.9 : mix(vLand, uSkyMid, 0.5 + 0.3 * n.y) * 0.75;
  vec3 g = uCab[2].xyz - vIn; vSky += vec3(1.0, 0.62, 0.32) * 0.0035 / (0.012 + dot(g, g));
#endif
  vMat = vec4(aMat.xyz / 255.0, 0.0);
  vLayer = layer;
#ifdef SKIN
  // Un golpe hondo encima apaga el faro (lamps.ts hace la misma cuenta).
  if (layer == 15) for (int i = 0; i < 8; i++) if (uDent[i].w > 0.2 && distance(vLocal, uDent[i].xyz) < 0.2 + uDent[i].w * 0.8) vMat.z = 0.0;
#endif
#ifdef SHADOW
  vec3 at = p + normalize(n) * 0.06;
#ifdef CABIN
  // Por dentro, el techo y los parales los calcula paneAt: aquí solo importa lo que tape al carro entero (un árbol, un muro).
  if (uCab[1].z > 0.0) at = p + uSun * 3.4;
#endif
  vec4 q = uShadowVP * vec4(at, 1.0);
  vShadow = q.xyz * 0.5 + 0.5;
#endif
#ifdef CLIP
  vClip = p.y - uClip;
#endif
  gl_Position = uVP * vec4(p, 1.0);
}`;

export const SCENE_FRAG = `
in vec3 vPos, vLocal, vNormal;
in vec4 vColor, vMat;
flat in int vLayer;
flat in float vSeed;
flat in vec3 vTurn;
#ifdef ROAD
in vec2 vRoad;
uniform float uHalf;
uniform vec4 uOff; // color del borde y su capa
#endif
#ifdef CLIP
in float vClip;
#endif
#ifdef WORLD
uniform sampler2D uBake;
uniform vec4 uWorld;
#endif
${FRAME}
uniform sampler2DArray uMats;
uniform sampler2D uNoise;
uniform vec3 uPaint, uPaint2;
uniform vec3 uLamp; // luces de atrás, daño, brillo de contorno
uniform vec4 uSteep; // color de lo empinado y su capa
uniform float uWet, uWaterY, uSnow, uCaustic, uHot;
#ifdef SHADOW
in vec3 vShadow;
uniform sampler2DShadow uShadow;
uniform float uShadowPx;
#endif
#ifdef LIGHTS
uniform vec4 uLight[LIGHTS];
uniform vec4 uLightCol[LIGHTS];
#endif
#ifdef MIRROR
uniform sampler2D uMirror;
uniform vec2 uPx;
uniform float uMirrorY;
#endif
#ifdef SKIN
uniform sampler2D uSkin;
uniform vec4 uBox;  // de metros a la piel (0 = sin piel) y a qué altura está el piso
uniform vec4 uCoat; // óxido, metalizado, mugre, luces que refleja
uniform vec3 uDirt;
uniform vec4 uCrack[4]; // vidrio roto: lugar en el carro y cuánto
uniform float uFront; // qué tan prendidos van los faros
uniform float uIndoor; // 1 en la cabina propia: la lata tapa los faros de los demás
#endif
#ifdef CABIN
in vec3 vIn, vSky, vLand;
uniform vec3 uDirt;
${INTERIOR}
#endif
out vec4 frag;
${SKY}
${TONE}
#ifdef SKIN
${CRACK}
// La piel del carro (livery.ts): cada cara tiene su franja. Las derivadas van a mano para que no se note el corte.
vec4 skinAt(vec3 p, vec3 n, out vec2 m) {
  vec3 a = abs(n), dx = dFdx(p), dy = dFdy(p);
  float y = 1.0 - (p.y - uBox.w) * uBox.y;
  vec2 q, gx, gy;
  if (a.y > 0.62) { m = p.xz; q = vec2(0.5 - p.z * uBox.x, 2.5 + p.x * uBox.z); gx = vec2(dx.z * uBox.x, dx.x * uBox.z); gy = vec2(dy.z * uBox.x, dy.x * uBox.z); }
  else if (a.x > a.z * 0.8) { m = p.zy; float s = n.x > 0.0 ? -1.0 : 1.0; q = vec2(0.5 + s * p.z * uBox.x, y + (n.x > 0.0 ? 0.0 : 1.0)); gx = vec2(dx.z * uBox.x, dx.y * uBox.y); gy = vec2(dy.z * uBox.x, dy.y * uBox.y); }
  else { m = p.xy; float s = n.z > 0.0 ? 1.0 : -1.0; q = vec2(0.5 - s * 0.25 + s * p.x * uBox.z * 0.5, y + 3.0); gx = vec2(dx.x * uBox.z * 0.5, dx.y * uBox.y); gy = vec2(dy.x * uBox.z * 0.5, dy.y * uBox.y); }
  vec2 k = vec2(1.0, 0.25);
  return uBox.x > 0.0 ? textureGrad(uSkin, q * k, gx * k, gy * k) : vec4(0.0, 1.0, 0.0, 1.0);
}
// Lo que se ve en la laca: cielo con nubes, el borde del monte y el piso; en el garaje, lámparas largas.
vec3 around(vec3 r) {
  vec2 go = vPos.xz * 0.006;
  float ridge = 0.02 + 0.2 * texture(uNoise, vec2(r.x / (abs(r.x) + abs(r.z) + 0.01) * 0.35 + go.x + go.y, 0.37)).r;
  vec2 up = r.xz / max(r.y + 0.12, 0.08);
  vec3 c = skyAt(r) * (0.55 + 0.9 * texture(uNoise, up * 0.06 + go).r);
  c = mix((uSkyLow + uFogCol) * 0.16, c, smoothstep(ridge - 0.02, ridge + 0.04, r.y));
  if (uCoat.w > 1.0) {
    vec2 b = abs(fract(vec2(up.x * 0.55, up.y * 0.2 + 0.5)) - 0.5);
    c += uCoat.w * smoothstep(0.2, 0.16, b.x) * smoothstep(0.42, 0.4, b.y) * smoothstep(0.1, 0.2, r.y) * smoothstep(3.6, 2.6, max(abs(up.x), abs(up.y)));
  } else if (uCoat.w > 0.0) {
    float s = abs(fract(up.y * 0.4 + (vPos.x + vPos.z) * 0.06) - 0.5);
    c += vec3(1.0, 0.75, 0.5) * uCoat.w * smoothstep(0.1, 0.03, s) * smoothstep(1.5, 0.7, abs(up.x)) * smoothstep(0.1, 0.3, r.y) * 1.6;
  }
  return c;
}
#endif

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }

// Textura por la cara que más mira: arriba y abajo usa x,z; los lados, la pared.
vec4 texel(int layer, vec3 p, vec3 n, float scale, out vec2 uv, out int axis) {
  vec3 a = abs(n);
  axis = a.y > 0.62 ? 1 : (a.x > a.z ? 0 : 2);
  uv = (axis == 1 ? p.xz : axis == 0 ? p.zy : p.xy) * scale;
  return texture(uMats, vec3(uv, float(layer)));
}
${SHADE}
${BEAM}
void main() {
#ifdef CLIP
  if (vClip < 0.0) discard;
#endif
  vec3 V = uEye - vPos;
  float dist = length(V);
  V /= dist;
  vec3 N = normalize(vNormal);
  if (dot(N, V) < 0.0 && vLayer != 9) N = -N;
  vec3 G = N;
  vec3 col = vColor.rgb;
  float ao = vColor.a, rough = vMat.x, metal = vMat.y, glow = vMat.z;
  int layer = vLayer, tex = layer;
  float scale = 0.28, detail = 1.0;
  vec3 emit = vec3(0.0);
  float mirror = 0.0, rim = 0.0, sss = 0.0;

  vec3 U = N;
#if !defined(ROAD) && !defined(LAND)
  U = normalize(cross(dFdx(vLocal), dFdy(vLocal)));
#endif
#ifdef SKIN
  float coat = 0.0, coat0 = 0.04, spark = 0.0;
  if (uCoat.x > 0.0 && layer != 15) {
    vec2 m;
    vec4 k = skinAt(vLocal, U, m);
    vec4 n1 = texture(uNoise, m * 0.42 + 0.13), n2 = texture(uNoise, m * 2.1);
    float high = vLocal.y - uBox.w, worn = n1.r * 0.62 + n2.g * 0.38;
    if (layer == 14) {
      col = mix(uPaint, uPaint2, max(k.r, step(col.r, 0.5)));
      col = mix(col, vec3(0.84), k.b) * mix(0.03, 1.0, k.g);
      // El metalizado se apaga de canto y chispea de frente.
      float shiny = uCoat.y * (1.0 - k.b) * k.g;
      spark = shiny * pow(texture(uNoise, m * 9.0).a, 9.0) * smoothstep(9.0, 2.5, dist);
      metal = shiny * 0.55; rough = 0.42;
      coat = 1.0;
      // Óxido: primero salta la laca, luego asoma lata pelada y al centro la costra.
      float t0 = mix(0.8, 0.44, uCoat.x) - uLamp.y * 0.16 - smoothstep(0.6, 0.2, high) * 0.06 * step(0.1, uCoat.x), r1 = smoothstep(t0, t0 + 0.02, worn), r2 = smoothstep(t0 + 0.025, t0 + 0.07, worn);
      col = mix(col * mix(1.0, 0.8 + 0.4 * n1.g, uCoat.x), vec3(0.3, 0.29, 0.28), r1);
      col = mix(col, mix(vec3(0.075, 0.026, 0.012), vec3(0.32, 0.115, 0.035), n2.r * 1.5 - 0.25), r2);
      metal = mix(metal, 0.8, r1 * (1.0 - r2)); rough = mix(rough, 0.86, r2);
      coat *= (1.0 - r1) * (1.0 - uCoat.x * 0.55);
    } else if (layer == 16) {
      col = mix(col, vec3(0.8), k.b * step(0.0, vLocal.z)); coat = 1.0; coat0 = 0.09;
      if (uCrack[0].w > 0.0) {
        vec3 tx = normalize(cross(vec3(0.0, 1.0, 0.0), U)), ty = cross(U, tx);
        float px = length(fwidth(vLocal)) * 0.6;
        for (int i = 0; i < 4; i++) {
          vec4 q = uCrack[i];
          vec3 d = vLocal - q.xyz;
          if (q.w <= 0.0 || abs(dot(d, U)) > 0.14) continue;
          vec4 c = crackAt(vec2(dot(d, tx), dot(d, ty)), q.w, floor(q.x * 97.0) + 3.0, px);
          float r = length(d), in1 = 1.0 - smoothstep(0.4, 1.0, r / (0.14 + q.w * 0.95));
          // Los de los lados son templados: con un golpe duro se desgranan y queda el hueco con el borde en puntas.
          float hole = abs(U.x) > 0.6 ? step(r + (c.z - 0.5) * 0.3 * q.w, (q.w - 0.4) * 1.25) : 0.0;
          col = mix(col, vec3(0.62, 0.68, 0.68), max(c.x, c.w * 0.85) * 0.85 + in1 * q.w * 0.1);
          rough = mix(rough, 0.75, max(c.x, c.w)); coat *= 1.0 - 0.7 * max(c.y, c.w);
          // Cada pedazo mira para otro lado: el reflejo se parte.
          N = normalize(N + (tx * (c.z - 0.5) + ty * (ch(c.z * 91.0) - 0.5)) * 0.34 * in1);
          col = mix(col, vec3(0.006), hole); coat *= 1.0 - hole; rough = mix(rough, 1.0, hole);
        }
      }
    } else if (layer == 10 && metal < 0.6) {
      col = mix(vec3(0.05, 0.02, 0.012), vec3(0.36, 0.13, 0.04), clamp(worn * 2.6 - 0.8, 0.0, 1.0));
      col = mix(col, vec3(0.2, 0.19, 0.18), smoothstep(0.58, 0.62, n1.g)); rough = 0.85;
    }
    // Barro y polvo: suben desde el zócalo y se quedan en lo plano.
    float mud = clamp(uCoat.z * (smoothstep(0.95, 0.12, high) * 1.5 + 0.35 * max(U.y, 0.0) + 0.25) * (0.35 + 1.3 * n1.g) - (1.0 - uCoat.z) * 0.25 - (n2.r - 0.4) * 0.6 * uCoat.z, 0.0, 1.0);
    if (layer == 16) mud *= 0.55;
    col = mix(col, uDirt * (0.5 + n2.g), mud * 0.92); rough = mix(rough, 0.92, mud); metal *= 1.0 - mud; coat *= 1.0 - mud * 0.95; spark *= 1.0 - mud;
  }
#endif
  if (layer == 14) {
#ifndef SKIN
    col = mix(uPaint2, uPaint, step(0.5, col.r)) * (0.25 + 0.75 * col.g);
#else
    if (uCoat.x <= 0.0) col = mix(uPaint2, uPaint, step(0.5, col.r)) * (0.25 + 0.75 * col.g);
#endif
    tex = 0; detail = 0.0; rim = uLamp.z * 0.35; scale = 0.8;
  }
  else if (layer == 13) { tex = 11; scale = 0.12; }
  else if (layer == 19) { tex = 15; scale = 0.4; }
  else if (layer == 16) { tex = 0; detail = 0.0; rim = uLamp.z * 0.35; }
  else if (layer == 15) { tex = 0; detail = 0.0; float back = step(col.g * 3.0, col.r) * step(0.2, col.r); emit = col * glow * 9.0 * mix(1.0, uLamp.x, back * step(0.001, uLamp.x));
#ifdef SKIN
    emit *= mix(uFront, 1.0, back); if (glow < 0.004) { col *= 0.05; rough = 0.3; }
#endif
  }
  else if (layer == 17) { tex = 4; }
  else if (layer == 18) { tex = 0; }
  else if (layer == 20) { tex = 5; scale = 0.55; }
  else if (layer == 21) { tex = 0; detail = 0.0; }
  else if (layer == 22) { tex = 2; scale = 0.5; }
  else if (layer >= 23) { tex = 0; detail = 0.0; }
  else if (layer == 9) { sss = 1.0; scale = 0.5; detail = rough < 0.7 ? 0.3 : 1.0; } // las hojas sueltas ya traen su forma; el dibujo de racimos es para copas enteras
  else if (layer == 5) { sss = 0.5; scale = 0.16; }
  else if (layer == 7) scale = 0.32;
  else if (layer == 4) scale = 0.11;
  else if (layer == 10) scale = 0.5;

  vec2 uv; int axis;
#ifdef ROAD
  float side = abs(vRoad.x);
  vec4 wide = texture(uNoise, vPos.xz * 0.021);
  float edge = smoothstep(0.92, 1.16, side + (wide.g - 0.5) * 0.32);
  vec4 t = texel(layer, vPos, N, layer == 6 ? 0.2 : 0.3, uv, axis);
  float d = side * uHalf, rut = exp(-pow((abs(d - uHalf * 0.0) - 0.95) * 2.6, 2.0)) * (1.0 - edge);
  bool hard = layer == 6 || layer == 10;
  if (hard) {
    col *= 0.86 + 0.3 * wide.r;
    float dash = step(0.5, fract(vRoad.y / 9.0)) * smoothstep(0.1, 0.07, d);
    float line = smoothstep(0.09, 0.06, abs(d - uHalf * 0.93));
    float worn = smoothstep(0.3, 0.55, wide.b + t.r * 0.3);
    if (layer == 6) col = mix(col, vec3(0.62, 0.58, 0.48), max(dash, line) * worn * 0.85);
    else col *= 0.75 + 0.5 * step(0.04, fract(vRoad.y / 3.0));
    col *= 1.0 - rut * 0.18;
  } else {
    col *= 1.0 - rut * 0.3;
    rough = mix(rough, rough * 0.8, rut);
    col *= 1.0 + 0.16 * exp(-d * d * 3.0) + (wide.r - 0.5) * 0.4;
  }
  if (edge > 0.01) {
    vec2 uv2; int ax2;
    vec4 t2 = texel(int(uOff.w), vPos, N, 0.28, uv2, ax2);
    t = mix(t, t2, edge);
    col = mix(col, uOff.rgb * (0.75 + 0.5 * wide.r), edge);
    rough = mix(rough, 0.85, edge);
  }
#else
  vec4 t = texel(tex, vLocal, U, scale, uv, axis);
#ifdef HOUSE
  // Pared encalada: zócalo pintado, cal caída que deja ver el adobe, chorreones bajo el techo y polvo abajo.
  vec3 q0 = vLocal / max(vTurn.z, 0.01);
  if (layer == 20 && axis != 1) {
    vec2 w = vec2(axis == 0 ? q0.z : q0.x, q0.y);
    vec4 a = texture(uNoise, w * 0.075 + vSeed * 7.3), b = texture(uNoise, w * 0.31 + vSeed * 3.1);
    float luck = hash(vec2(vSeed * 53.0, 7.0)), low = smoothstep(1.7, -0.1, w.y);
    vec3 band = luck > 0.75 ? vec3(0.03, 0.1, 0.2) : luck > 0.5 ? vec3(0.24, 0.045, 0.025) : vec3(0.05, 0.12, 0.08);
    col = mix(col, band, step(0.3, luck) * smoothstep(0.76, 0.74, w.y + (b.g - 0.5) * 0.03) * smoothstep(-0.5, -0.4, w.y));
    float fall = a.r * 0.42 + b.r * 0.3 + texture(uNoise, w * 1.4 + vSeed).g * 0.28 + low * 0.15 - 0.1 * luck, bare = smoothstep(0.575, 0.59, fall);
    rough = 0.9;
    t = mix(t, texture(uMats, vec3(uv, 15.0)), bare);
    col = mix(col, vec3(0.27, 0.14, 0.075) * (0.7 + 0.6 * b.g), bare);
    // El borde de la cal caída tiene grosor: una línea de sombra arriba.
    col *= 1.0 - 0.5 * bare * (1.0 - smoothstep(0.59, 0.62, fall));
    col *= 1.0 - 0.45 * smoothstep(0.45, 0.75, texture(uNoise, vec2(w.x * 0.2 + vSeed * 5.0, w.y * 0.02)).r) * smoothstep(0.6, 3.2, w.y);
    col *= 0.84 + 0.32 * a.g;
    col = mix(col, uSteep.rgb * 0.8, low * low * 0.6 * (0.45 + b.b));
    ao *= mix(0.62, 1.0, smoothstep(3.1, 2.5, w.y));
  } else if (layer == 22) {
    // Teja de barro: hileras acostadas, una sobre otra, cada una de su tono.
    vec2 r = abs(U.x) > abs(U.z) ? q0.zx : q0.xz, k = vec2(r.x / 0.3, abs(r.y) / 0.46);
    float each = hash(floor(k) + floor(vSeed * 91.0)), across = fract(k.x) - 0.5, near = smoothstep(75.0, 25.0, dist);
    col *= mix(1.0, (0.62 + 0.7 * each) * (0.32 + 0.85 * cos(across * 3.0)) * mix(0.55, 1.0, smoothstep(0.0, 0.22, fract(k.y))), near);
    col = mix(col, vec3(0.07, 0.065, 0.045), 0.7 * smoothstep(0.55, 0.75, texture(uNoise, r * 0.17 + vSeed * 9.0).r));
    vec3 side = abs(U.x) > abs(U.z) ? vec3(vTurn.y, 0.0, vTurn.x) : vec3(vTurn.x, 0.0, -vTurn.y);
    N = normalize(N + side * sin(across * 3.1416) * 0.75 * near);
  }
#endif
#ifdef LAND
  float steep = smoothstep(0.86, 0.66, N.y + (t.r - 0.5) * 0.12);
  if (steep > 0.01) {
    vec2 uv2; int ax2;
    vec4 t2 = texel(int(uSteep.w), vPos, N, 0.09, uv2, ax2);
    t = mix(t, t2, steep);
    float band = texture(uNoise, vec2(vPos.y * 0.05, (vPos.x + vPos.z) * 0.002)).r;
    col = mix(col, uSteep.rgb * (0.6 + 0.8 * band), steep);
    if (axis == 1) uv = uv2;
  }
  col *= 0.72 + 0.56 * texture(uNoise, vPos.xz * 0.0063).r;
#endif
#endif
  // Lo lejano se ve parejo: el detalle fino solo parpadea.
  float fine = detail * smoothstep(170.0, 20.0, dist);
  col *= mix(1.0, t.r * 2.0, detail * mix(0.55, 1.0, fine));
#ifdef DETAIL
  rough = clamp(rough + (t.a - 0.55) * 0.55 * detail, 0.04, 1.0);
  if (layer != 14 && layer != 16 && detail > 0.0) {
    // Relieve: inclina la normal según la textura, con el marco sacado de la pantalla.
    vec2 b = (t.gb * 2.0 - 1.0) * fine;
    vec3 dp1 = dFdx(vPos), dp2 = dFdy(vPos);
    vec2 du1 = dFdx(uv), du2 = dFdy(uv);
    vec3 p2 = cross(dp2, N), p1 = cross(N, dp1);
    vec3 T = p2 * du1.x + p1 * du2.x, B = p2 * du1.y + p1 * du2.y;
    float inv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
    N = normalize(N + (T * b.x + B * b.y) * inv);
  }
#endif

#if defined(CABIN) && defined(DETAIL)
  // Forros de la cabina, a su tamaño real: grano de cuero, tela tejida y carbono.
  if (layer >= 23) {
    vec2 q = uv / scale, e = vec2(0.00035, 0.0);
    float px = length(fwidth(q)), near = smoothstep(0.0022, 0.0005, px);
    vec3 T = axis == 0 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), B = axis == 1 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
    T = mat3(uCar) * T; B = mat3(uCar) * B;
    vec4 soil = texture(uNoise, q * 1.7), fine2 = texture(uNoise, q * 9.0);
    if (layer == 23) {
#ifndef FINE
      // En Media, el grano solo se pinta.
      float h0 = min(texture(uNoise, q * 38.0).b, 0.35);
#else
      float h0 = min(texture(uNoise, q * 38.0).b, 0.35), hx = min(texture(uNoise, (q + e.xy) * 38.0).b, 0.35), hy = min(texture(uNoise, (q + e.yx) * 38.0).b, 0.35);
      N = normalize(N - (T * (hx - h0) + B * (hy - h0)) * 1.5 * near);
#endif
      col *= mix(1.0, 0.7 + h0, near) * (0.88 + 0.24 * soil.r);
      rough = clamp(rough + (0.2 - h0) * 0.3 * near + (soil.g - 0.5) * 0.22, 0.05, 1.0);
    } else if (layer == 24) {
      vec2 w = q * 620.0, c = fract(w) - 0.5; float over = step(0.5, fract((floor(w.x) + floor(w.y)) * 0.5)), h = over > 0.5 ? cos(c.x * 3.1416) : cos(c.y * 3.1416);
      float show = smoothstep(0.0011, 0.0003, px);
      N = normalize(N + (T * (over > 0.5 ? c.x : 0.0) + B * (over > 0.5 ? 0.0 : c.y)) * 0.9 * show);
      col *= mix(1.0, 0.45 + 0.8 * h, show) * (0.8 + 0.4 * soil.r) * (0.9 + 0.2 * fine2.g);
      // La tela prende el borde con la luz de lado.
      sss = 0.35; rim = 0.1; rough = 1.0;
    } else if (layer == 25) {
      vec2 w = q * 240.0; float d = floor(w.y), run = fract((w.x + d) * 0.25), up = step(0.5, run);
      float show = smoothstep(0.004, 0.0012, px), bend = up > 0.5 ? cos((fract(w.y) - 0.5) * 2.6) : cos((fract(w.x) - 0.5) * 2.6);
      N = normalize(N + (up > 0.5 ? B * (fract(w.y) - 0.5) : T * (fract(w.x) - 0.5)) * 0.35 * show);
      col *= mix(1.0, (0.35 + 0.9 * up) * bend, show * 0.8); rough = 0.16;
    }
    // Polvo de la ruta: se posa en lo que mira hacia arriba y se junta en los rincones.
    float dusty = clamp((G.y * 0.8 + 0.05) * (0.25 + 1.2 * soil.r * fine2.r * 1.6) - 0.14, 0.0, 0.5) * uCab[2].w * 0.5 * smoothstep(1.02, 0.6, ao);
    col = mix(col, uDirt * 0.55, dusty); rough = mix(rough, 0.95, dusty);
  }
#endif

#ifdef HOUSE
  // El bombillo de la puerta alumbra su pared. No es una luz de la escena: se calcula aquí, y por eso cada casa tiene la suya.
  float home = hash(vec2(vSeed * 71.0, 3.0));
  if (glow > 0.1 && layer != 15 && layer != 21 && q0.x < -3.3) {
    vec3 L = q0 - vec3(-3.85, 2.42, 0.0);
    emit += col * vec3(1.0, 0.56, 0.22) * step(0.22, home) * 9.0 / (1.0 + 2.2 * dot(L, L));
  }
  if (layer == 21) {
    // El cuarto de una casa: piso de baldosa, zócalo, un cuadro, la mesa, el bombillo colgando y las cortinas.
    bool church = vMat.x > 0.25;
    vec2 m = church ? vec2(0.8, 1.9) : vec2(1.2, 1.1);
    float h = axis == 0 ? q0.z : q0.x, cell = church ? floor((h + 2.0) / 2.8) : floor(h / 4.4 + 1.0);
    vec2 f = vec2(church ? mod(h + 2.0, 2.8) - 1.4 : mod(h + 4.4, 4.4) - 2.2, q0.y - (church ? 3.6 : 1.8)) / m + 0.5;
    float face = sign(axis == 0 ? q0.x : q0.z), dice = hash(vec2(cell + face * 5.0, floor(vSeed * 97.0)));
    vec4 luck = fract(dice * vec4(417.3, 733.1, 1291.7, 57.3));
    float on = church ? 1.0 : step(0.3, dice) * step(0.12, home);
    vec3 warm = mix(vec3(1.0, 0.5, 0.18), vec3(1.0, 0.68, 0.36), luck.w);
    float far = smoothstep(80.0, 130.0, dist);
    vec3 seen = vec3(0.5);
    if (far < 1.0) {
      vec3 d = vec3(-V.x * vTurn.x + V.z * vTurn.y, -V.y, -V.x * vTurn.y - V.z * vTurn.x), r = axis == 0 ? vec3(d.z, d.y, abs(d.x)) : vec3(d.x, d.y, abs(d.z));
      r.z = max(r.z, 0.06); r.xy += step(abs(r.xy), vec2(0.001)) * 0.002;
      // El cuarto es más ancho que la ventana: 3,2 de lado a lado, 2,5 de alto y el piso un metro más abajo.
      vec3 room = church ? vec3(6.0, 6.0, 6.4) : vec3(3.2, 2.5, 2.6 + 0.9 * luck.x), P = vec3(f.x * m.x + (room.x - m.x) * 0.5, f.y * m.y + 0.95, 0.0);
      vec3 reach = (step(0.0, r) * room - P) / r;
      float q = min(reach.x, min(reach.y, reach.z));
      vec3 H = P + r * q, bulb = vec3(room.x * 0.5, room.y - 0.62, room.z * 0.5), lamp = H - bulb;
      vec3 paint = luck.z > 0.66 ? vec3(0.2, 0.42, 0.4) : luck.z > 0.33 ? vec3(0.62, 0.4, 0.2) : vec3(0.6, 0.52, 0.4);
      vec3 wall = mix(paint * 0.35, paint, smoothstep(0.84, 0.86, H.y));
      if (q == reach.y) wall = r.y < 0.0 ? mix(vec3(0.34, 0.1, 0.05), vec3(0.42, 0.36, 0.26), step(0.5, fract(floor(H.x / 0.33) * 0.5 + floor(H.z / 0.33) * 0.5))) : vec3(0.24, 0.15, 0.08) * (0.6 + 0.4 * step(0.18, fract(H.z / 0.6)));
      else if (q == reach.z) {
        vec2 b = H.xy - vec2(0.55 + 2.0 * step(0.5, luck.y), 0.0), c = H.xy - vec2(room.x - 0.5 - 2.0 * step(0.5, luck.y), 1.55);
        wall = mix(wall, vec3(0.1, 0.05, 0.025), step(abs(b.x), 0.42) * step(b.y, 1.95));
        wall = mix(wall, mix(vec3(0.5, 0.36, 0.14), vec3(0.06, 0.16, 0.22), step(max(abs(c.x) - 0.24, abs(c.y) - 0.18), 0.0)), step(max(abs(c.x) - 0.3, abs(c.y) - 0.24), 0.0));
      }
      seen = wall * (0.1 + 1.25 / (1.0 + 0.8 * dot(lamp, lamp)));
      // Lo que está en la mitad del cuarto: la mesa con su mantel y, a veces, alguien sentado o de pie.
      vec3 M = P + r * (room.z * 0.55);
      if (room.z * 0.55 < q && !church) {
        float table = step(abs(M.x - 1.6), 0.75) * step(abs(M.y - 0.62), 0.14);
        vec2 who = vec2(M.x - 1.0 - 1.2 * luck.w, M.y - 1.1 - 0.2 * step(0.75, luck.y));
        who.x += 0.02 * sin(uTime * 1.3 + dice * 30.0);
        float body = step(0.55, luck.x) * step(min(length(who - vec2(0.0, 0.33)) - 0.13, length(vec2(who.x, max(abs(who.y + 0.22) - 0.22, 0.0))) - 0.21), 0.0);
        seen = mix(seen, vec3(0.5, 0.12, 0.09) * (0.4 + 0.4 * step(0.5, fract(M.x * 5.0))), table);
        seen = mix(seen, vec3(0.035, 0.022, 0.016), body);
      }
      // El bombillo y su cable.
      vec3 B = bulb - P; float along = dot(B, r) / dot(r, r); vec3 miss = B - r * along;
      seen += step(along, q) * (3.0 * exp(-dot(miss, miss) * 900.0) + 0.22 * exp(-dot(miss, miss) * 26.0)) * on;
      // Dos cortinas recogidas a los lados, con pliegues.
      float open = 0.2 + 0.2 * luck.y, pleat = 0.55 + 0.45 * sin(f.x * 55.0 + 2.0 * sin(f.y * 4.0));
      float cloth = church ? 0.0 : step(0.35, luck.w) * step(open + 0.06 * sin(f.y * 3.1416), abs(f.x - 0.5)) * step(0.0, f.y);
      seen = mix(seen, mix(vec3(0.62, 0.55, 0.42), vec3(0.5, 0.14, 0.1), step(0.7, luck.z)) * (0.16 + 0.3 * pleat), cloth);
      if (church) seen = mix(vec3(0.7, 0.1, 0.05), vec3(0.08, 0.2, 0.6), step(0.5, fract(f.x * 2.0 + floor(f.y * 5.0) * 0.5))) * (0.5 + 0.7 * f.y) * smoothstep(0.02, 0.05, abs(fract(f.y * 5.0) - 0.5));
    }
    seen = mix(seen, vec3(0.42), far);
    emit += seen * warm * on * glow * 15.0;
    // De día, o con la luz apagada, el cuarto se ve oscuro detrás del vidrio.
    col = seen * mix(0.42, 0.02, on * step(0.1, glow));
    rough = 0.07;
  }
#endif

  // Ventanas de edificio. La cuadrícula sigue al modelo: 2,4 m de ancho y 3 de alto; en los edificios más
  // grandes caben más ventanas, no ventanas más grandes.
#ifdef WINDOWS
  if (layer == 13 || layer == 19) {
    float big = max(vTurn.z, 0.01), many = max(1.0, floor(big + 0.5));
    vec2 size = vec2(2.4, 3.0) / many, w = (vec2((axis == 0 ? vLocal.z : vLocal.x) + 6.0 * big, vLocal.y - 4.0 * big) / big) / size;
    vec2 cell = floor(w), f = fract(w), aa = fwidth(w);
    vec4 hole = layer == 19 ? vec4(0.2, 0.24, 0.8, 0.8) : vec4(0.04, 0.1, 0.96, 0.95);
    vec2 e = smoothstep(hole.xy - aa, hole.xy + aa, f) * (1.0 - smoothstep(hole.zw - aa, hole.zw + aa, f));
    float pane = axis == 1 || w.y < 0.0 ? 0.0 : e.x * e.y, dice = hash(cell + floor(vSeed * 97.0) + float(axis) * 13.0), other = fract(dice * 91.7);
    vec4 luck = fract(dice * vec4(417.3, 733.1, 1291.7, 57.3)); // más suertes sin volver a calcular
    float on = step(0.55, dice) * step(0.18, hash(vec2(cell.y, vSeed * 31.0))) * (0.45 + 0.55 * other);
    vec3 warm = dice > 0.985 ? vec3(0.25, 0.75, 1.0) : dice > 0.97 ? vec3(1.0, 0.25, 0.55) : dice > 0.7 ? vec3(1.0, 0.6, 0.28) : vec3(1.0, 0.82, 0.58);
    // De lejos basta el color de la luz.
    float far = smoothstep(70.0, 120.0, dist);
    emit += warm * on * glow * mix(pane * 0.8, 0.26 * (axis == 1 || w.y < 0.0 ? 0.0 : 1.0), smoothstep(110.0, 320.0, dist)) * far;
#ifdef LIGHTS
    if (pane > 0.01 && far < 1.0) {
      // El cuarto no existe: se calcula dónde pegaría la mirada dentro de una caja detrás del vidrio.
      vec3 d = vec3(-V.x * vTurn.x + V.z * vTurn.y, -V.y, -V.x * vTurn.y - V.z * vTurn.x), r = axis == 0 ? vec3(d.z, d.y, abs(d.x)) : vec3(d.x, d.y, abs(d.z));
      r.z = max(r.z, 0.06); r.xy += step(abs(r.xy), vec2(0.001)) * 0.002;
      vec2 m = size * big, g = f + r.xy / r.z * 0.14 / m, inner = (g - hole.xy) / (hole.zw - hole.xy);
      float glass = step(0.0, min(min(inner.x, inner.y), min(1.0 - inner.x, 1.0 - inner.y)));
      float bars = max(step(abs(inner.x - 0.5), 0.022), max(step(0.965, max(inner.x, 1.0 - inner.x)), step(0.965, max(inner.y, 1.0 - inner.y))));
      vec3 room = vec3(m, 2.6 + 1.6 * other), P = vec3(g * m, 0.0), reach = (step(0.0, r) * room - P) / r;
      float q = min(reach.x, min(reach.y, reach.z));
      vec3 H = P + r * q, lamp = H - vec3(room.x * 0.5, room.y * 0.94, room.z * 0.45);
      vec3 wall = mix(mix(vec3(0.62, 0.5, 0.36), vec3(0.38, 0.5, 0.5), step(0.5, other)), vec3(0.6, 0.3, 0.22), step(0.8, other));
      vec2 back = H.xy / room.xy;
      if (q == reach.y) wall = r.y < 0.0 ? vec3(0.2, 0.11, 0.06) : vec3(0.75);
      else if (q == reach.z) {
        float door = step(abs(back.x - 0.22 - 0.5 * dice), 0.1) * step(back.y, 0.72), frame = step(abs(back.x - 0.75 + 0.5 * dice), 0.12) * step(abs(back.y - 0.6), 0.12);
        wall = mix(mix(wall, vec3(0.13, 0.07, 0.04), door), vec3(0.08, 0.2, 0.24), frame * (1.0 - door));
      }
      // Un mueble bajo contra el vidrio y, en algunas, alguien de pie.
      vec3 near = P + r * 0.9; vec2 who = (near.xy / m - vec2(0.3 + 0.4 * other, 0.42)) * m;
      float body = step(0.86, luck.x) * step(min(length(who - vec2(0.0, 0.5)) - 0.13, length(vec2(who.x, max(abs(who.y + 0.1) - 0.3, 0.0))) - 0.2), 0.0);
      float curtain = step(0.45, luck.y) * step(0.62 - 0.45 * other, abs(inner.x - 0.5) * 2.0);
      vec3 seen = wall * (0.12 + 1.5 / (1.0 + 0.9 * dot(lamp, lamp)));
      seen = mix(seen, vec3(0.015), body);
      seen = mix(seen, vec3(0.7, 0.62, 0.5) * (0.42 + 0.16 * sin(inner.x * 70.0)), curtain);
      float tele = step(0.93, luck.z), tv = tele * (0.6 + 0.4 * sin(uTime * 7.0 + dice * 40.0) * sin(uTime * 3.1));
      vec3 bulb = mix(warm, vec3(0.4, 0.6, 1.0), tele) * max(on, tv * 0.5);
      emit += seen * bulb * glow * 3.4 * pane * glass * (1.0 - bars) * (1.0 - far);
      col = mix(col, mix(col * 0.4, mix(seen * 0.03, vec3(0.05), bars), glass), pane);
      rough = mix(rough, 0.06, pane * glass * (1.0 - bars));
    } else
#else
    emit += warm * on * glow * pane * 0.8 * (1.0 - far);
#endif
    { rough = mix(rough, 0.12, pane); col = mix(col, vec3(0.02), pane); }
    // Debajo de cada ventana escurre el agua y se mancha la pared.
    if (layer == 19) col *= 1.0 - 0.35 * (1.0 - pane) * smoothstep(0.24, 0.05, f.y) * step(abs(f.x - 0.5), 0.3) * (1.0 - far);
  }
#endif
  if (layer == 17) {
    vec2 q = vPos.xz * 0.05 + vec2(0.0, uTime * 0.03);
    float a = texture(uNoise, q).r, b = texture(uNoise, q * 2.7 - uTime * 0.02).b;
    float hot = smoothstep(0.5, 0.05, b) * smoothstep(0.3, 0.7, a) + smoothstep(0.62, 0.85, a);
    emit += mix(vec3(0.5, 0.03, 0.0), vec3(4.5, 1.3, 0.16), hot) * hot * 1.8;
    col *= 0.15;
  }
#ifdef LAND
  // Grietas de lava en la tierra del volcán.
  if (uHot > 0.0) {
    vec2 q = vPos.xz * 0.013;
    float a = texture(uNoise, q).b, b = texture(uNoise, vPos.xz * 0.06 + uTime * 0.004).r;
    float hot = smoothstep(0.2, 0.03, a) * smoothstep(0.25, 0.6, b + 0.2) * uHot;
    emit += mix(vec3(1.1, 0.07, 0.0), vec3(6.0, 1.9, 0.25), hot * b * 1.5) * hot;
    col *= 1.0 - hot * 0.9;
  }
#endif
  if (uSnow > 0.0 && layer != 15 && layer != 5) { float s = smoothstep(0.35, 0.8, G.y + (t.r - 0.5) * 0.5) * uSnow; col = mix(col, vec3(0.78, 0.84, 0.92), s); rough = mix(rough, 0.7, s); sss = max(sss, s * 0.5); }

  // Mojado: oscurece, alisa y en lo hondo deja charcos que reflejan.
  float puddle = 0.0;
#ifndef CABIN
  if (uWet > 0.0) {
    float open = smoothstep(0.3, 0.9, G.y);
#ifdef ROAD
    puddle = smoothstep(0.52, 0.62, texture(uNoise, vPos.xz * 0.017 + 0.31).r + rut * 0.05 - edge * 0.2) * open * uWet * smoothstep(0.985, 0.998, G.y);
#endif
    float w = uWet * open;
    col *= 1.0 - 0.42 * w * (1.0 - metal);
    rough = mix(rough, rough * 0.45, w);
    rough = mix(rough, 0.03, puddle);
    N = normalize(mix(N, G, puddle));
    N.xz += (texture(uNoise, vPos.xz * 0.6 + uTime * vec2(0.31, 0.27)).rg - 0.5) * 0.05 * puddle;
  }
#endif
  col = max(col, 0.0);
  if (uLamp.y > 0.0 && (layer == 14 || layer == 10)) col *= 1.0 - uLamp.y * smoothstep(0.25, 0.75, texture(uNoise, vLocal.xz * 0.35 + vLocal.y * 0.3).r) * 0.6;

  // Luz.
  float sun = dot(N, uSun), wrap = mix(max(sun, 0.0), clamp((sun + 0.5) / 1.5, 0.0, 1.0), sss);
  float shade = 1.0;
#ifdef SHADOW
  shade = shadowAt(vShadow);
#endif
#ifdef WORLD
  // La sombra de los cerros ya viene calculada con el terreno.
  shade *= texture(uBake, (vPos.xz - uWorld.xy) * uWorld.z).b;
#endif
  vec3 sky = mix(uSkyLow * 0.55, mix(uSkyMid, uSkyTop, 0.55), N.y * 0.5 + 0.5);
#ifdef CABIN
  bool box = uCab[1].z > 0.0;
  if (box) shade *= paneAt(vIn, toCar(uSun), 0.03);
  sky = vSky;
#endif
  vec3 spec0 = mix(vec3(0.04), col, metal), base = col * (1.0 - metal);
  vec3 light = base * (sky * ao + uSunCol * wrap * shade);
  // Luz que atraviesa hojas y nieve desde atrás.
  if (sss > 0.0) light += base * uSunCol * vec3(1.0, 0.95, 0.6) * pow(max(dot(-V, uSun), 0.0), 3.0) * 0.55 * sss * mix(0.35, 1.0, shade);
  float nv = max(dot(N, V), 0.001);
  vec3 H = normalize(uSun + V);
  float a2 = max(rough * rough, 0.003); a2 *= a2;
  float nh = max(dot(N, H), 0.0), dd = nh * nh * (a2 - 1.0) + 1.0;
  float gg = 0.5 / mix(2.0 * max(sun, 0.0) * nv, max(sun, 0.0) + nv, max(rough, 0.05));
  vec3 F = spec0 + (1.0 - spec0) * pow(1.0 - max(dot(H, V), 0.0), 5.0);
  light += uSunCol * F * min(a2 / (3.1416 * dd * dd) * gg, 24.0) * max(sun, 0.0) * shade;
  // Reflejo del ambiente, más fuerte de canto (Fresnel).
  float fres = pow(1.0 - nv, 5.0), gloss = (1.0 - rough) * (1.0 - rough);
  vec3 env = spec0 + (max(vec3(1.0 - rough), spec0) - spec0) * fres;
#ifndef SKIN
  if (layer == 14) env = max(env, vec3(0.05 + 0.5 * fres));
  if (layer == 16) env = max(env, vec3(0.1 + 0.8 * fres));
#endif
  vec3 R = reflect(-V, N), seen = skyAt(R);
  // Bajo el horizonte refleja la tierra, no el cielo.
  seen = mix(seen, mix(sky, seen, gloss), step(0.0, 1.0 - metal));
#ifdef CABIN
  // Adentro solo refleja el paisaje lo que mira hacia una ventana; lo demás refleja la cabina a oscuras.
#ifdef DETAIL
  float win = box ? paneAt(vIn, toCar(R), 0.03 + rough * 0.5) : 0.8;
#else
  float win = 0.25;
#endif
  seen = mix(sky * 0.4, mix(vLand, skyAt(R), smoothstep(-0.12 - rough * 0.3, 0.05 + rough * 0.3, R.y)), win);
#endif
#ifdef MIRROR
  if (puddle > 0.02 || (uWet > 0.4 && G.y > 0.96 && rough < 0.6)) {
    float level = smoothstep(1.3, 0.1, abs(vPos.y - uMirrorY));
    vec2 suv = gl_FragCoord.xy * uPx + N.xz * vec2(0.35, 0.8) * (0.4 + rough);
    vec3 m = texture(uMirror, clamp(suv, 0.002, 0.998)).rgb;
    seen = mix(seen, m, level * smoothstep(0.62, 0.1, rough));
  }
#endif
  light += env * seen * mix(0.35, 1.0, ao) * mix(0.35, 1.0, gloss) *
#ifdef CABIN
    1.0;
#else
    mix(0.55, 1.0, shade);
#endif
#ifdef SKIN
  // Laca: una capa lisa encima de la pintura, con su propio reflejo y una piel de naranja casi invisible.
  if (coat > 0.01) {
    vec3 C = normalize(G + (texture(uNoise, vLocal.zy * 1.3 + vLocal.x).rgb - 0.5) * (layer == 14 ? 0.014 : 0.0));
    float cv = max(dot(C, V), 0.001), fc = (coat0 + (1.0 - coat0) * pow(1.0 - cv, 5.0)) * coat, ch = max(dot(C, H), 0.0);
    float cd = ch * ch * (0.00016 - 1.0) + 1.0;
    light = light * (1.0 - fc) + around(reflect(-V, C)) * fc * mix(0.3, 1.0, ao) * mix(0.6, 1.0, shade);
    light += uSunCol * coat * coat0 * min(0.00016 / (3.1416 * cd * cd) * 0.25, 40.0) * max(sun, 0.0) * shade;
    light += spark * (uSunCol * pow(ch, 40.0) * shade * 5.0 + sky * 1.2);
  }
#endif
  light += rim * fres * (uSkyMid * 1.2 + uSunCol * 0.25 * max(dot(-V, uSun), 0.0));
#ifdef LIGHTS
  for (int i = 0; i < LIGHTS; i++) {
    vec3 L = uLight[i].xyz - vPos;
    float q = length(L), k = uLight[i].w;
    if (q > k) continue;
    L /= q;
    float f = pow(1.0 - q / k, 2.0) * 14.0 / (6.0 + q * q);
#ifdef CABIN
    // Los postes y las explosiones entran por las ventanas y barren la cabina.
    if (box) f *= paneAt(vIn, toCar(L), 0.1) * 0.7;
#endif
    float nl = mix(max(dot(N, L), 0.0), 0.5, sss * 0.5);
    light += uLightCol[i].rgb * f * (base * nl + spec0 * pow(max(dot(N, normalize(L + V)), 0.0), mix(180.0, 8.0, rough)) * (1.5 - rough) * 3.0);
  }
#endif
#if defined(HEADS) && !defined(CABIN)
  for (int i = 0; i < HEADS; i++) {
    if (uHead[i].w <= 0.0) continue;
    vec3 L;
    float f = beamAt(vPos, i, L);
#ifdef SKIN
    f *= 1.0 - 0.85 * uIndoor;
#endif
    if (f > 0.002) light += LAMP * f * (base * mix(pow(max(dot(N, L), 0.0), 0.6), 0.5, sss * 0.6) + spec0 * pow(max(dot(N, normalize(L + V)), 0.0), mix(140.0, 12.0, rough)) * (1.4 - rough) * WETGLINT);
  }
#endif
  // Cáusticas: la red de luz en el fondo del agua.
  if (uCaustic > 0.0 && vPos.y < uWaterY) {
    float deep = uWaterY - vPos.y;
    vec2 q = vPos.xz * 0.16;
    float c = min(texture(uNoise, q + uTime * vec2(0.021, 0.013)).b, texture(uNoise, q * 1.13 - uTime * vec2(0.017, 0.022)).b);
    light += base * uSunCol * pow(1.0 - c, 7.0) * 2.6 * exp(-deep * 0.35) * smoothstep(0.0, 0.25, deep) * shade * uCaustic;
    light *= mix(vec3(1.0), vec3(0.42, 0.78, 0.8), 1.0 - exp(-deep * 0.5));
  }
  light += emit;

  // Niebla: más densa abajo, y se enciende mirando al sol.
  float hgt = clamp(exp(-(vPos.y - uFog.y) * uFog.z), 0.15, 3.0);
  float f = 1.0 - exp(-pow(dist * uFog.x, 1.35) * hgt);
  vec3 fc = uFogCol + uSunCol * uFog.w * pow(max(dot(-V, uSun), 0.0), 5.0);
  light = mix(light, fc, clamp(f, 0.0, 1.0));
#ifdef HDR
  frag = vec4(min(light, 60.0), clamp(110.0 / max(distance(vPos, uEye), 1.0), 0.0, 1.0)); // el cuarto canal: cuánto se corre al ir rápido
#else
  frag = vec4(toScreen(light), 1.0);
#endif
}`;

/** El parabrisas roto desde la cabina: transparente, solo se pintan las grietas y los pedazos. */
export const CRACK_VERT = `
uniform mat4 uVP, uModel;
uniform vec3 uPane[4];
out vec3 vPos, vAt;
void main() {
  vAt = uPane[gl_VertexID];
  vec4 p = uModel * vec4(vAt, 1.0);
  vPos = p.xyz;
  gl_Position = uVP * p;
}`;
export const CRACK_FRAG = `
in vec3 vPos, vAt;
${FRAME}
uniform vec4 uCrack[4];
uniform vec3 uPane[4];
out vec4 frag;
${SKY}
${TONE}
${CRACK}
void main() {
  vec3 up = normalize(uPane[2] + uPane[3] - uPane[0] - uPane[1]), V = normalize(vPos - uEye);
  float px = length(fwidth(vAt)) * 0.6, line = 0.0, halo = 0.0, dust = 0.0, tint = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 k = uCrack[i];
    if (k.w <= 0.0) continue;
    vec3 d = vAt - k.xyz;
    vec4 c = crackAt(vec2(d.x, dot(d, up)), k.w, floor(k.x * 97.0) + 3.0, px);
    float in1 = 1.0 - smoothstep(0.35, 1.0, length(d) / (0.14 + k.w * 0.95));
    line = max(line, c.x); halo = max(halo, c.y); dust = max(dust, c.w);
    tint = max(tint, in1 * (0.25 + c.z) * k.w);
  }
  if (halo + dust + tint < 0.004) discard;
  // La grieta recoge la luz de todos lados y, contra el sol, se enciende.
  float sun = pow(max(dot(V, uSun), 0.0), 5.0);
  vec3 sky = uSkyMid * 0.55 + uSkyTop * 0.3 + uFogCol * 0.25, glow = sky * 1.15 + uSunCol * (0.05 + 0.5 * sun);
  // Contra la arena clara se lee oscura; contra el cielo, clara.
  glow *= mix(0.42, 1.0, smoothstep(-0.16, 0.04, V.y));
  vec3 c = mix(glow * 0.06, glow, clamp(line * 0.85 + dust, 0.0, 1.0));
  float a = max(max(line * 0.9, halo * 0.55), dust * 0.8);
  // Cada pedazo quedó girado un pelo: refleja un poco más o un poco menos de cielo.
  float shard = tint * (0.05 + 0.12 * sun);
  c = mix(c, glow, shard * (1.0 - a)); a = a + shard * (1.0 - a);
#ifdef HDR
  frag = vec4(c, a);
#else
  frag = vec4(toScreen(c), a);
#endif
}`;

/** El parabrisas entero visto desde adentro: polvo con la marca de las plumillas, reflejo del tablero, franja de arriba y gotas. */
export const PANE_FRAG = `
in vec3 vPos, vAt;
${FRAME}
uniform sampler2D uNoise;
uniform vec3 uPane[4], uDirt;
uniform vec4 uWipe;  // dónde nacen las dos plumillas y qué tan largas son
uniform float uRain, uGrime, uRush;
out vec4 frag;
${SKY}
${TONE}
float drop1(vec2 p, float cells, float seed, out vec2 tilt) {
  vec2 q = p * cells, c = floor(q), f = fract(q) - 0.5;
  vec4 r = texture(uNoise, (c + 0.5 + seed * 17.0) / 256.0 * 7.0);
  float life = fract(uTime * (0.12 + 0.3 * r.g) + r.r * 7.0), size = (0.1 + 0.26 * r.b) * step(0.55 - 0.25 * uRain, fract(r.r * 13.7 + r.g * 5.1)) * smoothstep(0.0, 0.05, life) * smoothstep(1.0, 0.7, life);
  vec2 d = f - (vec2(r.g, r.r) - 0.5) * 0.45 - vec2(0.0, life * uRush * 0.25);
  d.y *= mix(1.0, 0.6, uRush);
  float k = length(d);
  tilt = d / max(size, 0.001);
  return size > 0.02 ? smoothstep(size, size * 0.78, k) : 0.0;
}
void main() {
  vec3 right = normalize(uPane[0] - uPane[1]), low = (uPane[0] + uPane[1]) * 0.5, up = (uPane[2] + uPane[3]) * 0.5 - low;
  float tall = length(up); up /= tall;
  vec3 V = normalize(vPos - uEye);
  vec2 p = vec2(dot(vAt - low, right), dot(vAt - low, up));
  float sun = max(dot(V, uSun), 0.0), glare = 0.12 * pow(sun, 3.0) + 0.9 * pow(sun, 24.0);
  vec3 day = uSkyMid * 0.5 + uSkyTop * 0.2, lit = day * 0.5 + uSunCol * glare;
  // Las plumillas barren dos abanicos: adentro queda casi limpio y en el borde se arruma el polvo.
  vec2 a = p - vec2(uWipe.x, -0.03), b = p - vec2(uWipe.y, -0.03);
  float ra = length(a), rb = length(b), la = uWipe.z, lb = uWipe.w;
  float in1 = max(smoothstep(la + 0.012, la - 0.012, ra), smoothstep(lb + 0.012, lb - 0.012, rb)), rib = max(exp(-pow((ra - la) / 0.011, 2.0)) * step(la, rb + la - lb), exp(-pow((rb - lb) / 0.011, 2.0)) * step(lb, ra + lb - la));
  vec4 n1 = texture(uNoise, p * 0.8 + 0.3), n2 = texture(uNoise, p * 5.0);
  float arc = texture(uNoise, vec2(min(ra, rb) * 9.0, 0.37)).r;
  float grime = uGrime * ((1.0 - in1) * (0.1 + 0.34 * n1.r * n2.g * 1.7 + 0.2 * smoothstep(0.25, 0.0, tall - p.y) + 0.25 * smoothstep(0.14, 0.0, p.y)) + in1 * smoothstep(0.5, 0.75, arc) * 0.035 + rib * 0.16);
  // Mugrecitas y bichos.
  float spot = smoothstep(0.93, 0.985, texture(uNoise, p * 0.9).a * (0.86 + 0.14 * n2.r)) * uGrime * 0.5;
  vec3 c = uDirt * (day * 0.9 + uSunCol * (0.1 + glare * 0.8));
  float k = clamp(grime * (0.5 + 0.8 * glare) + spot * 0.4, 0.0, 0.5);
  vec3 sum = c * k;
  // El tablero se refleja en el vidrio inclinado, sobre todo abajo.
  float refl = 0.028 * smoothstep(tall * 0.8, 0.0, p.y) * (0.6 + 0.8 * n1.g);
  sum += (uDirt * 0.3 + 0.1) * (day + uSunCol * max(uSun.y, 0.0) * 0.8) * refl; k = k + refl * 0.5 * (1.0 - k);
  // Franja oscura de arriba.
  float band = smoothstep(tall - 0.13, tall - 0.045, p.y) * 0.82;
  sum *= 1.0 - band; k = k + band * (1.0 - k);
  if (uRain > 0.0) {
    vec2 t1, t2; float w1 = drop1(p, 26.0, 1.0, t1), w2 = drop1(p + 0.37, 58.0, 2.0, t2) * 0.8;
    float wipe = mix(1.0, 0.45, in1), wet = max(w1, w2) * wipe; vec2 t = w1 > w2 ? t1 : t2;
    // Cada gota es un lente: muestra el paisaje al revés, claro abajo y oscuro arriba, con un brillo.
    vec3 g = mix(uSkyLow * 0.35, uSkyMid * 1.15, smoothstep(0.5, -0.7, t.y)) + (uSkyTop + uSkyMid) * 0.9 * smoothstep(0.35, 0.05, length(t - vec2(-0.3, 0.42)));
    float film = wet * 0.72;
    sum = mix(sum, g, film); k = k + film * (1.0 - k);
  }
#ifdef HDR
  frag = vec4(sum, k);
#else
  frag = vec4(toScreen(sum / max(k, 0.02)) * k, k);
#endif
}`;

/** El cristal del retrovisor: un rectángulo de puntas redondas con lo que hay atrás, volteado como en un espejo. */
export const GLASS_VERT = `
uniform mat4 uVP, uModel;
uniform vec2 uSize;
out vec2 vUv;
void main() {
  vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vUv = p;
  gl_Position = uVP * uModel * vec4((p * 2.0 - 1.0) * uSize, 0.0, 1.0);
}`;
export const GLASS_FRAG = `
in vec2 vUv;
uniform sampler2D uRear;
uniform vec2 uSize;
uniform float uBroken;
out vec4 frag;
${CRACK}
void main() {
  vec2 q = abs(vUv * 2.0 - 1.0) * uSize, r = vec2(uSize.y * 0.55);
  float edge = length(max(q - uSize + r, 0.0)) - r.x;
  if (edge > 0.0) discard;
  vec3 c = texture(uRear, vec2(1.0 - vUv.x, vUv.y)).rgb;
  if (uBroken > 0.0) {
    // Partido por un golpe muy duro: cada pedazo muestra su pedazo, corrido.
    vec2 p = (vUv * 2.0 - 1.0) * uSize - vec2(-0.045, 0.008);
    vec4 k = crackAt(p, uBroken * 0.16, 5.0, length(fwidth(p)) * 0.6);
    c = texture(uRear, vec2(1.0 - vUv.x, vUv.y) + (vec2(k.z, ch(k.z * 91.0)) - 0.5) * vec2(0.05, 0.12) * uBroken).rgb;
    c = mix(c * (1.0 - 0.6 * k.y), vec3(dot(c, vec3(0.4)) + 0.06), k.x * 0.7);
  }
  // El vidrio se come un poco de luz y tiene el borde biselado.
  frag = vec4(c * vec3(0.86, 0.9, 0.92) * mix(0.35, 1.0, smoothstep(0.0, uSize.y * 0.09, -edge)), 1.0);
}`;

export const SHADOW_FRAG = `void main() {}`;

export const FULL_VERT = `
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.99999, 1.0);
}`;

export const SKY_FRAG = `
in vec2 vUv;
${FRAME}
uniform mat4 uBack;
uniform sampler2D uNoise;
uniform vec4 uCloud; // cuánto cubre, brillo, velocidad, estrellas (más de 1: también la Vía Láctea)
uniform vec4 uRidge; // alto, aspereza, segunda fila, luces de ciudad
uniform vec3 uRidgeCol, uAurora;
out vec4 frag;
${SKY}
${TONE}
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
// Sin seno: con él, en varias tarjetas las estrellas salían en fila.
vec3 dice(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
void main() {
  vec4 q = uBack * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 d = normalize(q.xyz / q.w - uEye);
  vec3 c = skyAt(d);
  float s = max(dot(d, uSun), 0.0);
  float up = max(d.y, 0.0);
  if (uCloud.w > 0.0) {
    float way = 0.0, on = min(uCloud.w, 1.0), clear = smoothstep(0.03, 0.3, d.y);
    if (uCloud.w > 1.0) {
      float off = dot(d, normalize(vec3(0.62, 0.42, -0.66))), cloud = texture(uNoise, d.xy * 0.9 + d.z * 0.37).r * 0.6 + texture(uNoise, d.zy * 2.3 + 0.3).g * 0.4;
      way = exp(-off * off * 26.0) * smoothstep(0.3, 0.75, cloud) * (1.0 - 0.75 * exp(-off * off * 420.0) * smoothstep(0.4, 0.62, cloud)) * clear;
      c += vec3(0.25, 0.27, 0.38) * way * (uCloud.w - 1.0);
    }
    vec2 g = vec2(atan(d.x, d.z) * 90.0, d.y * 120.0);
    for (int i = 0; i < 2; i++) {
      // Pocas grandes y muchas chiquitas, cada una corrida de su casilla y con su tono.
      vec2 k = i == 0 ? g : g * 2.3 + 17.0, cell = floor(k);
      vec3 r = dice(cell);
      float few = i == 0 ? 0.986 : 0.972 - way * 0.16, lum = fract(r.x * 977.0), size = (i == 0 ? 0.2 + 0.16 * lum : 0.3);
      c += mix(vec3(1.0, 0.86, 0.72), vec3(0.78, 0.88, 1.0), fract(r.y * 53.0)) * on * step(few, r.x) * smoothstep(size, 0.0, length(fract(k) - 0.5 - (r.yz - 0.5) * 0.4)) * clear * (i == 0 ? 0.5 + 1.0 * lum : 0.45) * (0.75 + 0.25 * sin(uTime * (1.0 + 2.0 * r.y) + r.z * 90.0));
    }
  }
  if (uAurora.x + uAurora.y > 0.0 && d.y > 0.02) {
    vec2 a = d.xz / (d.y + 0.25);
    float w = texture(uNoise, a * 0.12 + uTime * 0.004).r;
    float band = smoothstep(0.1, 0.0, abs(w - 0.5)) * (0.5 + 0.5 * texture(uNoise, vec2(a.x * 1.4, uTime * 0.02)).g);
    c += mix(uAurora, uAurora.zxy, smoothstep(0.1, 0.7, d.y)) * band * smoothstep(0.02, 0.25, d.y) * 1.5;
  }
  c += uSunCol * smoothstep(0.9993, 0.9997, s) * 7.0 * (1.0 - uCloud.x);
  if (uCloud.x > 0.0 && d.y > 0.0) {
    vec2 go = uTime * uCloud.z * vec2(0.004, 0.002), p = d.xz / (d.y + 0.12) * 0.11 + go;
#ifdef DETAIL
    // Bordes que se enroscan y pedazos cada vez más chicos: sin eso es una mancha estirada.
    p += (texture(uNoise, p * 1.7 + go * 0.5).rg - 0.5) * 0.09;
    float n = texture(uNoise, p).r * 0.56 + texture(uNoise, p * 2.7 + 0.4).g * 0.27 + texture(uNoise, p * 6.9 + go * 2.0).r * 0.17;
    n = clamp((n - 0.5) * 1.35 + 0.5, 0.0, 1.0);
#else
    float n = texture(uNoise, p).r * 0.65 + texture(uNoise, p * 3.1 + 0.4).g * 0.35;
#endif
    float k = smoothstep(1.0 - uCloud.x, 1.35 - uCloud.x, n + 0.28) * smoothstep(0.0, 0.16, d.y);
    float lit = texture(uNoise, p + uSun.xz * 0.02).r;
    vec3 cc = mix(uSkyMid * 0.75, uSunCol * 0.55 + uSkyMid, clamp((n - lit) * 3.0 + 0.45, 0.0, 1.0)) * uCloud.y;
#ifdef DETAIL
    // Cielo cerrado: panzas oscuras y claros entre una y otra, y jirones bajos que corren más rápido.
    float shut = smoothstep(0.7, 1.0, uCloud.x);
    cc *= mix(1.0, mix(1.45, 0.62, smoothstep(0.32, 0.68, n)), shut);
    float rag = texture(uNoise, d.xz / (d.y + 0.16) * 0.17 + uTime * vec2(0.013, 0.006)).g;
    cc *= 1.0 - 0.3 * shut * smoothstep(0.5, 0.72, rag);
#endif
    c = mix(c, cc + uSunCol * 0.35 * pow(s, 12.0), k * 0.92);
  }
  // Montañas (o torres) al fondo: dos filas de silueta metidas en la niebla.
  float az = atan(d.x, d.z) / 6.2832;
  for (int i = 0; i < 2; i++) {
    float o = float(i), h;
    if (uRidge.w > 0.0) {
      float k = 90.0 + o * 60.0, id = floor(az * k);
      h = uRidge.x * (0.25 + 0.95 * pow(hash(vec2(id, o)), 2.2)) * (1.0 - o * 0.45);
      if (d.y < h && d.y > -0.05) {
        vec3 b = mix(uRidgeCol, uFogCol, 0.35 + 0.4 * (1.0 - o));
        vec2 w = vec2(fract(az * k) * 7.0, d.y * 260.0);
        float on = step(0.72, hash(floor(w) + id)) * step(0.25, fract(w.x)) * step(0.3, fract(w.y));
        float r = hash(vec2(id, 3.0));
        b += (r > 0.6 ? vec3(1.0, 0.25, 0.5) : r > 0.3 ? vec3(0.2, 0.7, 1.0) : vec3(1.0, 0.7, 0.35)) * on * uRidge.w * 0.5;
        c = b;
      }
    } else {
      float w = texture(uNoise, vec2(az * (3.0 - o) + o * 0.37, 0.13 + o * 0.4)).r * 0.75 + texture(uNoise, vec2(az * 14.0, 0.7 + o * 0.1)).g * 0.25 * uRidge.y;
      h = uRidge.x * (w * 1.7 - 0.35) * (1.0 - o * uRidge.z);
      if (d.y < h) c = mix(uRidgeCol, uFogCol, clamp(0.72 - o * 0.3 + (1.0 - d.y / max(h, 0.001)) * 0.4, 0.0, 1.0));
    }
  }
  c = mix(uFogCol + uSunCol * uFog.w * pow(s, 5.0), c, smoothstep(-0.02, 0.11, d.y));
#ifdef HDR
  frag = vec4(c, 0.0); // con la velocidad, el cielo no se corre
#else
  frag = vec4(toScreen(c), 1.0);
#endif
}`;

export const WATER_FRAG = `
in vec3 vPos, vLocal, vNormal;
in vec4 vColor, vMat;
flat in int vLayer;
flat in float vSeed;
${FRAME}
uniform sampler2D uNoise;
uniform vec3 uWaterCol, uWaterDeep;
#ifdef MIRROR
uniform sampler2D uMirror;
#endif
#ifdef DEPTH
uniform sampler2D uDepth;
uniform vec2 uClipZ;
#endif
#ifdef SHADOW
in vec3 vShadow;
#endif
uniform vec2 uPx;
out vec4 frag;
${SKY}
${TONE}
void main() {
  vec3 V = uEye - vPos;
  float dist = length(V);
  V /= dist;
  vec2 p = vPos.xz;
  vec2 a = texture(uNoise, p * 0.021 + uTime * vec2(0.011, 0.007)).rg, b = texture(uNoise, p * 0.083 - uTime * vec2(0.019, 0.023)).gr, e = texture(uNoise, p * 0.31 + uTime * 0.04).rg;
  vec2 w = (a - 0.5) * 0.5 + (b - 0.5) * 0.45 + (e - 0.5) * 0.22 * smoothstep(90.0, 10.0, dist);
  // Muy lejos las olas no se distinguen: sin esto se nota que el dibujo se repite.
  w *= mix(1.0, 0.18, smoothstep(250.0, 2200.0, dist));
  vec3 N = normalize(vec3(w.x * 0.6, 1.0, w.y * 0.6));
  float fres = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 R = reflect(-V, N);
  R.y = abs(R.y);
  vec3 seen = skyAt(R);
  float deep = 3.0;
  vec2 suv = gl_FragCoord.xy * uPx;
#ifdef DEPTH
  float z = texture(uDepth, suv).r * 2.0 - 1.0;
  float far = 2.0 * uClipZ.x * uClipZ.y / (uClipZ.y + uClipZ.x - z * (uClipZ.y - uClipZ.x));
  float own = 2.0 * uClipZ.x * uClipZ.y / (uClipZ.y + uClipZ.x - (gl_FragCoord.z * 2.0 - 1.0) * (uClipZ.y - uClipZ.x));
  deep = max(far - own, 0.0) * max(V.y, 0.08);
#endif
#ifdef MIRROR
  seen = texture(uMirror, clamp(suv + N.xz * vec2(0.09, 0.2), 0.002, 0.998)).rgb;
#endif
  vec3 body = mix(uWaterCol, uWaterDeep, 1.0 - exp(-deep * 0.5)) * (uSkyMid * 0.7 + uSunCol * 0.35);
  vec3 c = mix(body, seen, fres);
  vec3 H = normalize(uSun + V);
  c += uSunCol * pow(max(dot(N, H), 0.0), 420.0) * 9.0;
  // Espuma en la orilla y en las crestas.
  float foam = (smoothstep(0.12, 0.02, deep) * 0.8 + smoothstep(0.6, 0.1, deep) * 0.3) * smoothstep(0.42, 0.66, e.x + 0.16 * sin(deep * 9.0 - uTime * 2.0)) + smoothstep(0.62, 0.74, a.x * 0.6 + b.x * 0.42) * 0.35;
  c = mix(c, (uSkyMid + uSunCol) * 0.62, clamp(foam, 0.0, 0.85));
  float f = 1.0 - exp(-pow(dist * uFog.x, 1.35) * clamp(exp(-(vPos.y - uFog.y) * uFog.z), 0.15, 3.0));
  c = mix(c, uFogCol + uSunCol * uFog.w * pow(max(dot(-V, uSun), 0.0), 5.0), clamp(f, 0.0, 1.0));
  float alpha = mix(clamp(0.45 + deep * 0.4 + fres, 0.0, 1.0), 1.0, clamp(f + foam, 0.0, 1.0));
#ifdef HDR
  frag = vec4(min(c, 40.0), alpha);
#else
  frag = vec4(toScreen(c), alpha);
#endif
}`;

/** Partículas: un cuadro de cara a la cámara (o estirado según su velocidad) por grano. */
export const SPARK_VERT = `
layout(location = 0) in vec4 aA; // lugar, tamaño
layout(location = 1) in vec4 aB; // color, opacidad
layout(location = 2) in vec4 aC; // velocidad, clase
uniform mat4 uVP;
uniform vec3 uEye, uRight, uUp;
uniform float uInside; // dentro de la cabina no llueve ni entran chispas
out vec2 vQ;
out vec4 vC;
out float vKind;
out vec3 vPos;
flat out vec3 vLit;
${BEAM}
#ifdef LIGHTS
uniform vec4 uLight[LIGHTS];
uniform vec4 uLightCol[LIGHTS];
#endif
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vQ = q; vC = aB; vKind = aC.w;
  if (uInside > 0.0) vC.a *= smoothstep(uInside * 0.75, uInside, distance(aA.xyz, uEye));
  vec3 p = aA.xyz;
  // La luz que atrapa cada grano. Contra la luz se enciende mucho más: por eso un faro se ve venir entre el polvo.
  vLit = vec3(0.0);
  if (aC.w < 3.5) {
    vec3 look = normalize(uEye - p);
#ifdef HEADS
    for (int i = 0; i < HEADS; i++) {
      if (uHead[i].w <= 0.0) continue;
      vec3 L;
      float f = beamAt(p, i, L);
      vLit += LAMP * f * (0.14 + 0.8 * pow(max(dot(-L, look), 0.0), 5.0));
    }
#endif
#ifdef LIGHTS
    for (int i = 0; i < LIGHTS; i++) {
      float d = distance(uLight[i].xyz, p), r = uLight[i].w;
      if (d < r) vLit += uLightCol[i].rgb * pow(1.0 - d / r, 2.0) * 6.0 / (6.0 + d * d);
    }
#endif
    vLit = vLit / (1.0 + vLit * 0.55);
  }
  if (aC.w > 4.5) {
    // Haz: nace angosto en el faro y se abre. De frente no se dibuja: ahí manda el resplandor.
    vec3 v = aC.xyz, to = normalize(p - uEye), side = cross(normalize(v), to);
    float s = length(side), t = q.y * 0.5 + 0.5;
    float w = mix(0.12, aA.w, t);
    vQ = vec2(q.x * w, t); vLit.x = aA.w;
    vC.a *= smoothstep(0.08, 0.4, s);
    p += v * t + side / max(s, 0.001) * q.x * w;
  } else if (aC.w > 0.5 && aC.w < 1.5) {
    vec3 v = aC.xyz, side = normalize(cross(v, p - uEye) + 1e-4);
    // Más fino que un punto de la pantalla titila: se dibuja de un punto, y más transparente.
    float thin = distance(p, uEye) * 0.0009, w = max(aA.w, thin);
    vC.a *= aA.w / w;
    p += side * q.x * w + v * q.y * 0.5;
  } else {
    float t = aC.x + aC.y, s = sin(t), c = cos(t);
    vec2 r = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
    p += (uRight * r.x + uUp * r.y) * aA.w;
  }
  vPos = p;
  gl_Position = uVP * vec4(p, 1.0);
}`;
export const SPARK_FRAG = `
in vec2 vQ; in vec4 vC; in float vKind; in vec3 vPos; flat in vec3 vLit;
${FRAME}
uniform sampler2D uNoise;
#ifdef DEPTH
uniform sampler2D uDepth;
uniform vec2 uPx, uClipZ;
#endif
out vec4 frag;
${TONE}
void main() {
  float r = length(vQ), a;
  vec3 c = vC.rgb;
  if (vKind < 0.5) { // humo y polvo
    float n = texture(uNoise, vQ * 0.16 + vC.xy * 3.0 + vPos.xz * 0.01).r;
    a = smoothstep(1.0, 0.15, r + (n - 0.5) * 0.9);
    c *= (uSkyMid * 0.75 + uSunCol * (0.35 + 0.3 * vQ.y)) + vLit * (0.7 + 0.6 * n);
  } else if (vKind < 1.5) { a = (1.0 - abs(vQ.x)) * (1.0 - vQ.y * vQ.y); c += min(c, vec3(1.0)) * vLit; }
  else if (vKind < 2.5) { a = smoothstep(1.0, 0.0, r); a *= a; }
  else if (vKind < 3.5) { a = step(max(abs(vQ.x), abs(vQ.y)), 0.9); c *= uSkyMid + uSunCol * 0.6 + vLit; }
  else if (vKind < 4.5) { // resplandor de un faro: centro encendido y halo largo
    float g = max(1.0 - r, 0.0);
    a = smoothstep(0.16, 0.02, r) + 0.26 * g * g * g + 0.035 * g * g;
    a *= step(r, 1.0);
  } else { // haz en el aire
    float n = texture(uNoise, vPos.xz * 0.07 + vec2(uTime * 0.05, vPos.y * 0.16)).r, x = vQ.x / mix(0.12, vLit.x, vQ.y), k = max(1.0 - x * x, 0.0);
    a = k * k * smoothstep(1.0, 6.0, distance(vPos, uEye)) * pow(1.0 - vQ.y, 1.7) * (0.45 + 1.1 * n) * smoothstep(0.0, 0.03, vQ.y);
  }
  a *= vC.a;
#ifdef DEPTH
  float z = texture(uDepth, gl_FragCoord.xy * uPx).r * 2.0 - 1.0;
  float far = 2.0 * uClipZ.x * uClipZ.y / (uClipZ.y + uClipZ.x - z * (uClipZ.y - uClipZ.x));
  float own = 2.0 * uClipZ.x * uClipZ.y / (uClipZ.y + uClipZ.x - (gl_FragCoord.z * 2.0 - 1.0) * (uClipZ.y - uClipZ.x));
  a *= vKind < 0.5 ? clamp((far - own) * 0.9, 0.0, 1.0) : vKind > 3.5 ? clamp((far - own) * 2.5 + 0.6, 0.0, 1.0) : step(own, far + 0.05);
#endif
  if (a < 0.004) discard;
#ifndef HDR
  c = toScreen(c);
  // Sin resplandor de toda la imagen, el halo lo pone el propio faro, y más cálido: sumado sobre lo oscuro se ve azul.
  if (vKind > 3.5) { a = vKind < 4.5 ? pow(a, 0.62) : a * 0.8; c *= mix(vec3(1.0), vec3(1.0, 0.84, 0.56), clamp(1.4 - a * 1.4, 0.0, 1.0)); }
#endif
  // Lo que brilla suma; lo que tapa, tapa.
  float solid = vKind < 0.5 || (vKind > 2.5 && vKind < 3.5) ? 1.0 : 0.0;
  frag = vec4(c * a, a * solid);
}`;

/** Huellas de llanta y sombra redonda bajo los carros. */
export const MARK_VERT = `
layout(location = 0) in vec4 aA; // lugar, opacidad
layout(location = 1) in vec2 aB; // de lado a lado, clase
uniform mat4 uVP;
out vec3 vM; out vec3 vPos;
void main() { vM = vec3(aA.w, aB); vPos = aA.xyz; gl_Position = uVP * vec4(aA.xyz, 1.0); gl_Position.z -= 0.0012 * gl_Position.w; }`;
export const MARK_FRAG = `
in vec3 vM; in vec3 vPos;
uniform vec4 uMark;
uniform vec3 uEye;
out vec4 frag;
void main() {
  float a = vM.x;
  if (vM.z > 0.5) a *= smoothstep(1.0, 0.1, length(vec2(vM.y, vM.z - 2.0)));
  else a *= smoothstep(1.0, 0.7, abs(vM.y));
  a *= smoothstep(150.0, 60.0, distance(uEye, vPos));
  frag = vec4(vM.z > 0.5 ? vec3(0.0) : uMark.rgb, a * (vM.z > 0.5 ? 1.0 : uMark.a));
}`;

const DEPTH = `
uniform sampler2D uDepth;
uniform mat4 uBack;
uniform vec3 uEye;
vec3 worldAt(vec2 uv) {
  vec4 q = uBack * vec4(uv * 2.0 - 1.0, texture(uDepth, uv).r * 2.0 - 1.0, 1.0);
  return q.xyz / q.w;
}`;

export const SSAO_FRAG = `
in vec2 vUv;
${DEPTH}
uniform vec2 uPx;
uniform float uTall; // píxeles que mide un metro a un metro
uniform float uIn;   // dentro de la cabina las piezas son chicas: la sombra de contacto también
out vec4 frag;
void main() {
  vec2 at = (floor(vUv / uPx + 0.25) + 0.5) * uPx;
  vec3 p = worldAt(at);
  float dist = distance(p, uEye);
  if (dist > 160.0) { frag = vec4(1.0); return; }
  // La inclinación se mide a dos puntos: a uno, un error de milímetros la tuerce.
  vec2 s = uPx * 2.0;
  vec3 px = worldAt(at + vec2(s.x, 0.0)), mx = worldAt(at - vec2(s.x, 0.0)), py = worldAt(at + vec2(0.0, s.y)), my = worldAt(at - vec2(0.0, s.y));
  vec3 dx = distance(px, p) < distance(mx, p) ? px - p : p - mx, dy = distance(py, p) < distance(my, p) ? py - p : p - my;
  vec3 n = normalize(cross(dx, dy));
  bool tiny = uIn > 0.0 && dist < 1.7;
  float R = tiny ? 0.16 : 0.9, rad = clamp(R * uTall / dist, 2.0 * uPx.y, 0.12), skip = tiny ? 0.004 : 0.02;
  // El giro se repite cada 4 x 4 puntos: al juntarlos en el último paso no queda grano.
  ivec2 g = ivec2(gl_FragCoord.xy) & 3;
  float a = float((g.x * 5 + g.y * 9 + ((g.x ^ g.y) & 1) * 3) & 15) / 16.0 * 6.283, sum = 0.0;
  for (int i = 0; i < 10; i++) {
    float t = a + float(i) * 2.39996, f = sqrt((float(i) + 0.5) / 10.0);
    vec3 v = worldAt(vUv + vec2(cos(t) * uPx.x / uPx.y, sin(t)) * f * rad) - p;
    float q = dot(v, v);
    sum += max(dot(v, n) - skip - dist * 0.0012 - sqrt(q) * 0.07, 0.0) / (q + skip * skip * 40.0 + (tiny ? 0.0 : 0.004)) * (tiny ? 0.2 : 1.0) * smoothstep(R * R * 2.2, 0.0, q);
  }
  frag = vec4(clamp(1.0 - sum * 0.34, 0.0, 1.0));
}`;

export const FOG_FRAG = `
in vec2 vUv;
${DEPTH}
uniform vec3 uSun, uSunCol, uSkyMid;
uniform mat4 uShadowVP;
uniform sampler2DShadow uShadow;
uniform sampler2D uNoise;
uniform vec4 uVol; // densidad, alto, caída con la altura, luces
uniform float uTime;
uniform vec4 uLight[LIGHTS];
uniform vec4 uLightCol[LIGHTS];
out vec4 frag;
void main() {
  vec3 end = worldAt(vUv), d = end - uEye;
  float len = min(length(d), 95.0);
  d = normalize(d);
  float jit = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
  float c = dot(d, uSun), g = 0.6, phase = 0.03 + 0.05 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5);
  vec3 sum = vec3(0.0);
  const int STEPS = 14;
  for (int i = 0; i < STEPS; i++) {
    float t = len * (float(i) + jit) / float(STEPS);
    vec3 p = uEye + d * t;
    vec3 q = (uShadowVP * vec4(p, 1.0)).xyz * 0.5 + 0.5;
    float lit = abs(q.x - 0.5) < 0.49 && abs(q.y - 0.5) < 0.49 ? texture(uShadow, vec3(q.xy, q.z - 0.001)) : 1.0;
    float thick = uVol.x * exp(-max(p.y - uVol.y, 0.0) * uVol.z) * (0.45 + 1.1 * texture(uNoise, p.xz * 0.02 + vec2(uTime * 0.012, p.y * 0.05)).r);
    sum += (uSunCol * phase * lit + uSkyMid * 0.02) * thick;
  }
  sum *= len / float(STEPS);
  // Halo de cada luz cercana: la integral exacta de su brillo a lo largo de la mirada.
  for (int i = 0; i < LIGHTS; i++) {
    if (uLight[i].w <= 0.0) continue;
    vec3 o = uLight[i].xyz - uEye;
    float b = dot(o, d), h = sqrt(max(dot(o, o) - b * b, 0.02));
    sum += uLightCol[i].rgb * (atan((len - b) / h) + atan(b / h)) / h * 0.012 * uVol.w * uLightCol[i].a * smoothstep(uLight[i].w * 1.6, 0.0, h);
  }
  frag = vec4(sum, 1.0);
}`;

export const DOWN_FRAG = `
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uPx;
uniform float uFirst;
out vec4 frag;
vec3 s(float x, float y) { return texture(uTex, vUv + vec2(x, y) * uPx).rgb; }
void main() {
  vec3 c = s(0.0, 0.0) * 4.0 + s(-1.0, -1.0) + s(1.0, -1.0) + s(-1.0, 1.0) + s(1.0, 1.0);
  c /= 8.0;
  if (uFirst > 0.5) {
    float l = max(c.r, max(c.g, c.b));
    c *= smoothstep(0.85, 2.4, l);
    c = min(c, 12.0);
  }
  frag = vec4(c, 1.0);
}`;
export const UP_FRAG = `
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uPx;
uniform float uGain;
out vec4 frag;
vec3 s(float x, float y) { return texture(uTex, vUv + vec2(x, y) * uPx).rgb; }
void main() {
  vec3 c = s(-1.0, 0.0) + s(1.0, 0.0) + s(0.0, -1.0) + s(0.0, 1.0);
  c = c * 2.0 + s(-1.0, -1.0) + s(1.0, -1.0) + s(-1.0, 1.0) + s(1.0, 1.0);
  frag = vec4(c / 12.0 * uGain, 1.0);
}`;

/** Junta todo: sombra de contacto, niebla con luz, resplandor, estela de velocidad, curva ACES y grano. */
export const FINAL_FRAG = `
in vec2 vUv;
uniform sampler2D uTex, uAo, uVolume, uBloom;
uniform vec4 uOn; // sombra de contacto, niebla, resplandor, estela
uniform vec4 uLook; // exposición, contraste, saturación, viñeta
uniform vec3 uTint;
uniform vec2 uPx;
uniform float uTime, uHurt;
out vec4 frag;
${TONE}
float ig(vec2 p) { return fract(52.9829 * fract(dot(p, vec2(0.06711, 0.00584)))); }
void main() {
  vec2 mid = vUv - vec2(0.5, 0.52);
  float r2 = dot(mid, mid);
  vec3 c;
  vec4 here = texture(uTex, vUv);
  vec2 v = mid * uOn.w * smoothstep(0.02, 0.4, r2) * here.a, far = abs(v) / uPx;
  // El centro, el cielo y lo lejano no se corren: ahí basta una lectura, y lo que se ahorra paga las de los bordes.
  if (max(far.x, far.y) > 1.5) {
    c = vec3(0.0);
    float j = ig(gl_FragCoord.xy);
    for (int i = 0; i < 12; i++) c += texture(uTex, vUv - v * (float(i) + j) / 12.0).rgb;
    c /= 12.0;
  } else c = here.rgb;
  if (uOn.x > 0.0) {
    float a = 0.0;
    // Cuatro lecturas justo en las esquinas de sus puntos: así juntan los 4 x 4 giros completos. Corridas, dejaban una trama en la sal y la nieve.
    vec2 hp = 1.0 / vec2(textureSize(uAo, 0)), c0 = round(vUv / hp) * hp;
    for (int i = 0; i < 4; i++) a += texture(uAo, c0 + (vec2(i & 1, i >> 1) * 2.0 - 1.0) * hp).r;
    a *= 0.25;
    float l = dot(c, vec3(0.3, 0.6, 0.1));
    c *= mix(1.0, a, uOn.x * smoothstep(3.0, 0.4, l));
  }
  if (uOn.y > 0.0) {
    vec3 v = vec3(0.0);
    for (int i = 0; i < 4; i++) v += texture(uVolume, vUv + (vec2(i & 1, i >> 1) * 2.0 - 1.0) * uPx * 2.5).rgb;
    c += v * 0.25 * uOn.y;
  }
  if (uOn.z > 0.0) c += texture(uBloom, vUv).rgb * uOn.z;
  c *= uLook.x * uTint;
  c = toScreen(c);
  c = mix(vec3(0.5), c, uLook.y);
  c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, uLook.z);
  c *= 1.0 - uLook.w * smoothstep(0.12, 0.62, r2);
  c = mix(c, vec3(0.75, 0.05, 0.05), uHurt * smoothstep(0.1, 0.5, r2));
  c += (ig(gl_FragCoord.xy + fract(uTime) * 60.0) - 0.5) * 0.028;
  frag = vec4(max(c, 0.0), 1.0);
}`;
