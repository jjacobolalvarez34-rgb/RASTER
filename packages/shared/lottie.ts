// Animaciones Lottie (After Effects con Bodymovin) en el Estudio (Etapa 8, D-050): un lector propio
// de la parte de Lottie que usan los logos animados, sin dependencias y sin ejecutar nada del
// archivo (las "expresiones" de After Effects se ignoran: en otros lectores corren con eval).
//
// Entiende: capas de formas, sólidos, capas nulas (para padres) y precomposiciones; grupos, trazados,
// rectángulos y elipses; rellenos y contornos (los degradados, con su color promedio); posición,
// escala, giro, ancla y opacidad, quietos o con fotogramas clave (con su suavizado).
// No entiende (se avisa): máscaras, mates, texto, imágenes, efectos, recorte de trazados y
// repetidores. En el muro de 160 × 90 celdas no hace falta más.
//
// `lottieFrame` es pura: da, para un momento, la lista de cosas que pintar (trazados ya en
// coordenadas de la animación). El navegador las pinta en un canvas (`StudioSource`).

export interface LPoint {
  x: number;
  y: number;
}

/** Un trazado: vértices y tangentes de entrada y salida (ya absolutas, no relativas al vértice). */
export interface LPath {
  v: LPoint[];
  i: LPoint[];
  o: LPoint[];
  closed: boolean;
}

export interface LottieDraw {
  kind: 'fill' | 'stroke';
  paths: LPath[];
  /** 0–255, con la opacidad ya multiplicada en el alfa. */
  rgba: [number, number, number, number];
  width: number;
  rule: 'nonzero' | 'evenodd';
}

export interface LottieAnim {
  w: number;
  h: number;
  fr: number;
  ip: number;
  op: number;
  layers: unknown[];
  assets: Map<string, unknown[]>;
}

// TextDecoder existe en Node y en los navegadores; este paquete no carga los tipos de ninguno de los dos.
declare const TextDecoder: new (label?: string, opts?: { fatal?: boolean }) => { decode(b: Uint8Array): string };

/* eslint-disable @typescript-eslint/no-explicit-any -- el JSON de Lottie no tiene tipos: se lee con cuidado */
type Json = any;

const isObj = (v: unknown): v is Record<string, Json> => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** Lee el archivo. Devuelve la animación y qué cosas trae que no se dibujan, o un error en español. */
export function parseLottie(text: string): { anim: LottieAnim; unsupported: string[] } | string {
  let j: Json;
  try {
    j = JSON.parse(text);
  } catch {
    return 'No es un archivo Lottie (JSON)';
  }
  if (!isObj(j) || !Array.isArray(j.layers) || !(num(j.w) > 0) || !(num(j.h) > 0) || !(num(j.fr) > 0)) return 'No es un archivo Lottie (JSON)';
  if (num(j.w) > 8000 || num(j.h) > 8000) return 'La animación es demasiado grande';
  const assets = new Map<string, unknown[]>();
  if (Array.isArray(j.assets)) for (const a of j.assets) if (isObj(a) && typeof a.id === 'string' && Array.isArray(a.layers)) assets.set(a.id, a.layers);
  const ip = num(j.ip), op = num(j.op, ip + 1);
  const anim: LottieAnim = { w: j.w, h: j.h, fr: j.fr, ip, op: op > ip ? op : ip + 1, layers: j.layers, assets };
  return { anim, unsupported: unsupportedIn(anim) };
}

/** ¿Estos bytes son un Lottie? (para el servidor: se mira el contenido, no el nombre). */
export function isLottie(b: Uint8Array): boolean {
  let k = 0;
  while (k < b.length && (b[k] === 0x20 || b[k] === 0x0a || b[k] === 0x0d || b[k] === 0x09 || b[k] === 0xef || b[k] === 0xbb || b[k] === 0xbf)) k++;
  if (b[k] !== 0x7b) return false; // "{"
  try {
    return typeof parseLottie(new TextDecoder('utf-8', { fatal: true }).decode(b)) !== 'string';
  } catch {
    return false;
  }
}

const SHAPE_NAMES: Record<string, string> = { tm: 'recorte de trazados', rp: 'repetidores', mm: 'unir trazados', rd: 'esquinas redondeadas', sr: 'estrellas', pb: 'inflar' };

function unsupportedIn(anim: LottieAnim): string[] {
  const found = new Set<string>();
  const shapes = (items: unknown): void => {
    if (!Array.isArray(items)) return;
    for (const it of items) {
      if (!isObj(it)) continue;
      if (it.ty === 'gr') shapes(it.it);
      else if (SHAPE_NAMES[it.ty]) found.add(SHAPE_NAMES[it.ty]!);
    }
  };
  const layers = (ls: unknown[], depth: number): void => {
    for (const l of ls) {
      if (!isObj(l)) continue;
      if (l.hasMask || (Array.isArray(l.masksProperties) && l.masksProperties.length)) found.add('máscaras');
      if (l.tt) found.add('mates');
      if (Array.isArray(l.ef) && l.ef.length) found.add('efectos');
      if (l.ty === 5) found.add('texto');
      if (l.ty === 2) found.add('imágenes');
      if (l.ty === 4) shapes(l.shapes);
      if (l.ty === 0 && depth < 8) layers(anim.assets.get(l.refId) ?? [], depth + 1);
    }
  };
  layers(anim.layers, 0);
  return [...found];
}

// ─── Valores animados ───

/** x de una curva de suavizado (0–1) → y. Las curvas de Lottie son Bézier cúbicas de (0,0) a (1,1). */
function ease(ox: number, oy: number, ix: number, iy: number, u: number): number {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  const bez = (p1: number, p2: number, t: number) => 3 * (1 - t) * (1 - t) * t * p1 + 3 * (1 - t) * t * t * p2 + t * t * t;
  let lo = 0, hi = 1, t = u;
  for (let k = 0; k < 24; k++) {
    t = (lo + hi) / 2;
    if (bez(ox, ix, t) < u) lo = t;
    else hi = t;
  }
  return bez(oy, iy, t);
}

const first = (v: unknown, d: number): number => (Array.isArray(v) ? num(v[0], d) : num(v, d));

function lerp(a: Json, b: Json, k: number): Json {
  if (typeof a === 'number') return a + (num(b, a) - a) * k;
  if (Array.isArray(a)) return a.map((x, n) => lerp(x, Array.isArray(b) ? b[n] : x, k));
  if (isObj(a) && Array.isArray(a.v)) {
    // Trazado animado.
    const B = isObj(b) && Array.isArray(b.v) ? b : a;
    return { c: a.c, v: lerp(a.v, B.v, k), i: lerp(a.i, B.i, k), o: lerp(a.o, B.o, k) };
  }
  return a;
}

/** El valor de una propiedad en el fotograma `f` (quieta o con fotogramas clave). */
function value(prop: Json, f: number, d: Json): Json {
  if (!isObj(prop)) return d;
  const k = prop.k;
  const keyed = Array.isArray(k) && k.length > 0 && isObj(k[0]) && 't' in k[0];
  if (!keyed) return k ?? d;
  const kfs = k as Json[];
  if (f <= num(kfs[0].t)) return kfs[0].s ?? d;
  let n = 0;
  while (n + 1 < kfs.length && num(kfs[n + 1].t) <= f) n++;
  const kf = kfs[n], next = kfs[n + 1];
  const start = kf.s ?? kfs[n - 1]?.e ?? d;
  if (!next) return start;
  if (kf.h === 1) return start;
  const end = kf.e ?? next.s ?? start;
  const span = num(next.t) - num(kf.t);
  const u = span > 0 ? (f - num(kf.t)) / span : 1;
  const e = isObj(kf.o) && isObj(kf.i) ? ease(first(kf.o.x, 0), first(kf.o.y, 0), first(kf.i.x, 1), first(kf.i.y, 1), u) : u;
  return lerp(start, end, e);
}

const scalar = (prop: Json, f: number, d: number): number => first(value(prop, f, d), d);
const vec = (prop: Json, f: number, d: [number, number]): [number, number] => {
  const v = value(prop, f, d);
  return Array.isArray(v) ? [num(v[0], d[0]), num(v[1], d[1])] : d;
};

// ─── Transformaciones (matriz 2D: a b c d e f, como en canvas) ───

type Mat = [number, number, number, number, number, number];
const IDENT: Mat = [1, 0, 0, 1, 0, 0];
const mul = (m: Mat, n: Mat): Mat => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
const apply = (m: Mat, p: LPoint): LPoint => ({ x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] });

/** Transformación de Lottie: mover a la posición · girar · escalar · mover el ancla al origen. */
function transform(tr: Json, f: number): { m: Mat; o: number } {
  if (!isObj(tr)) return { m: IDENT, o: 1 };
  const [ax, ay] = vec(tr.a, f, [0, 0]);
  let px: number, py: number;
  if (isObj(tr.p) && tr.p.s) [px, py] = [scalar(tr.p.x, f, 0), scalar(tr.p.y, f, 0)];
  else [px, py] = vec(tr.p, f, [0, 0]);
  const [sx, sy] = vec(tr.s, f, [100, 100]);
  const r = (scalar(tr.r ?? tr.rz, f, 0) * Math.PI) / 180;
  const cos = Math.cos(r), sin = Math.sin(r);
  const m = mul(mul([1, 0, 0, 1, px, py], [cos, sin, -sin, cos, 0, 0]), mul([sx / 100, 0, 0, sy / 100, 0, 0], [1, 0, 0, 1, -ax, -ay]));
  return { m, o: Math.max(0, Math.min(1, scalar(tr.o, f, 100) / 100)) };
}

// ─── Formas ───

const KAPPA = 0.5522848;

function rectPath(p: [number, number], s: [number, number]): LPath {
  const [cx, cy] = p, hw = s[0] / 2, hh = s[1] / 2;
  const v = [
    { x: cx - hw, y: cy - hh },
    { x: cx + hw, y: cy - hh },
    { x: cx + hw, y: cy + hh },
    { x: cx - hw, y: cy + hh },
  ];
  return { v, i: v.map((q) => ({ ...q })), o: v.map((q) => ({ ...q })), closed: true };
}

function ellipsePath(p: [number, number], s: [number, number]): LPath {
  const [cx, cy] = p, rx = s[0] / 2, ry = s[1] / 2, kx = rx * KAPPA, ky = ry * KAPPA;
  const v = [
    { x: cx, y: cy - ry },
    { x: cx + rx, y: cy },
    { x: cx, y: cy + ry },
    { x: cx - rx, y: cy },
  ];
  const o = [
    { x: cx + kx, y: cy - ry },
    { x: cx + rx, y: cy + ky },
    { x: cx - kx, y: cy + ry },
    { x: cx - rx, y: cy - ky },
  ];
  const i = [
    { x: cx - kx, y: cy - ry },
    { x: cx + rx, y: cy - ky },
    { x: cx + kx, y: cy + ry },
    { x: cx - rx, y: cy + ky },
  ];
  return { v, i, o, closed: true };
}

function shapePath(sh: Json): LPath | null {
  if (!isObj(sh) || !Array.isArray(sh.v)) return null;
  const pt = (a: Json): LPoint => ({ x: num(a?.[0]), y: num(a?.[1]) });
  const v = (sh.v as Json[]).map(pt);
  const i = v.map((q, n) => {
    const d = pt(sh.i?.[n]);
    return { x: q.x + d.x, y: q.y + d.y };
  });
  const o = v.map((q, n) => {
    const d = pt(sh.o?.[n]);
    return { x: q.x + d.x, y: q.y + d.y };
  });
  return { v, i, o, closed: !!sh.c };
}

const toAbs = (m: Mat, p: LPath): LPath => ({ v: p.v.map((q) => apply(m, q)), i: p.i.map((q) => apply(m, q)), o: p.o.map((q) => apply(m, q)), closed: p.closed });

function color(c: Json, opacity: number): [number, number, number, number] {
  const a = Array.isArray(c) ? c : [1, 1, 1, 1];
  const k = a.slice(0, 3).some((x: Json) => num(x) > 1) ? 1 : 255;
  return [num(a[0]) * k, num(a[1]) * k, num(a[2]) * k, Math.max(0, Math.min(255, 255 * opacity))].map((x) => Math.round(Math.max(0, Math.min(255, x)))) as [number, number, number, number];
}

/** Color promedio de un degradado (en el muro se ve como un color). */
function gradientColor(g: Json, f: number): Json {
  const n = Math.max(1, num(g?.p, 2));
  const k = value(g?.k, f, []);
  if (!Array.isArray(k) || k.length < 4) return [1, 1, 1, 1];
  let r = 0, gg = 0, b = 0;
  for (let s = 0; s < n; s++) {
    r += num(k[s * 4 + 1]);
    gg += num(k[s * 4 + 2]);
    b += num(k[s * 4 + 3]);
  }
  return [r / n, gg / n, b / n, 1];
}

/**
 * Dibuja una lista de formas (las de una capa o un grupo). En Lottie un relleno pinta todos los
 * trazados que están antes que él en su grupo (y en los grupos de adentro), como una sola figura.
 * Devuelve lo que hay que pintar (de abajo hacia arriba) y los trazados del grupo.
 */
function shapes(items: Json, m: Mat, op: number, f: number, depth: number): { draws: LottieDraw[]; paths: LPath[] } {
  if (!Array.isArray(items) || depth > 16) return { draws: [], paths: [] };
  const layers: LottieDraw[][] = [];
  const paths: LPath[] = [];
  for (const it of items) {
    if (!isObj(it) || it.hd) {
      layers.push([]);
      continue;
    }
    switch (it.ty) {
      case 'gr': {
        const tr = (Array.isArray(it.it) ? it.it : []).find((x: Json) => isObj(x) && x.ty === 'tr');
        const t = transform(tr, f);
        const sub = shapes(it.it, mul(m, t.m), op * t.o, f, depth + 1);
        layers.push(sub.draws);
        paths.push(...sub.paths);
        break;
      }
      case 'sh': {
        const p = shapePath(value(it.ks, f, null));
        if (p) paths.push(toAbs(m, p));
        layers.push([]);
        break;
      }
      case 'rc':
        paths.push(toAbs(m, rectPath(vec(it.p, f, [0, 0]), vec(it.s, f, [0, 0]))));
        layers.push([]);
        break;
      case 'el':
        paths.push(toAbs(m, ellipsePath(vec(it.p, f, [0, 0]), vec(it.s, f, [0, 0]))));
        layers.push([]);
        break;
      case 'fl':
      case 'gf': {
        const o = op * (scalar(it.o, f, 100) / 100);
        const c = it.ty === 'fl' ? value(it.c, f, [1, 1, 1, 1]) : gradientColor(it.g, f);
        layers.push(paths.length && o > 0 ? [{ kind: 'fill', paths: [...paths], rgba: color(c, o), width: 0, rule: it.r === 2 ? 'evenodd' : 'nonzero' }] : []);
        break;
      }
      case 'st':
      case 'gs': {
        const o = op * (scalar(it.o, f, 100) / 100);
        const c = it.ty === 'st' ? value(it.c, f, [1, 1, 1, 1]) : gradientColor(it.g, f);
        const w = scalar(it.w, f, 1) * Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
        layers.push(paths.length && o > 0 && w > 0 ? [{ kind: 'stroke', paths: [...paths], rgba: color(c, o), width: w, rule: 'nonzero' }] : []);
        break;
      }
      default:
        layers.push([]);
    }
  }
  // Lo primero de la lista va arriba: se pinta de abajo hacia arriba.
  return { draws: layers.reverse().flat(), paths };
}

/** Matriz de una capa con la de sus padres (los padres no pasan su opacidad). */
function layerMatrix(l: Json, byInd: Map<number, Json>, f: number, depth = 0): Mat {
  const own = transform(l.ks, f).m;
  const parent = typeof l.parent === 'number' ? byInd.get(l.parent) : undefined;
  return parent && depth < 16 ? mul(layerMatrix(parent, byInd, f, depth + 1), own) : own;
}

function renderLayers(anim: LottieAnim, ls: unknown[], m: Mat, op: number, f: number, depth: number): LottieDraw[] {
  if (depth > 8) return [];
  const byInd = new Map<number, Json>();
  for (const l of ls) if (isObj(l) && typeof l.ind === 'number') byInd.set(l.ind, l);
  const out: LottieDraw[] = [];
  // La primera capa va arriba: se pinta desde la última.
  for (let n = ls.length - 1; n >= 0; n--) {
    const l = ls[n] as Json;
    if (!isObj(l) || l.hd || l.td) continue;
    if (f < num(l.ip, -Infinity) || f >= num(l.op, Infinity)) continue;
    const lm = mul(m, layerMatrix(l, byInd, f));
    const lo = op * transform(l.ks, f).o;
    if (lo <= 0) continue;
    if (l.ty === 4) out.push(...shapes(l.shapes, lm, lo, f, 0).draws);
    else if (l.ty === 1) {
      const sw = num(l.sw), sh = num(l.sh);
      const hex = /^#?([0-9a-f]{6})$/i.exec(String(l.sc ?? ''));
      if (sw > 0 && sh > 0 && hex) {
        const v = parseInt(hex[1]!, 16);
        out.push({ kind: 'fill', paths: [toAbs(lm, rectPath([sw / 2, sh / 2], [sw, sh]))], rgba: [(v >> 16) & 255, (v >> 8) & 255, v & 255, Math.round(255 * lo)], width: 0, rule: 'nonzero' });
      }
    } else if (l.ty === 0) {
      const inner = anim.assets.get(l.refId);
      const sr = num(l.sr, 1) || 1;
      if (inner) out.push(...renderLayers(anim, inner, lm, lo, (f - num(l.st)) / sr, depth + 1));
    }
  }
  return out;
}

/** El fotograma (con decimales) de la animación a los `t` segundos, en loop. */
export function lottieFrameAt(anim: LottieAnim, t: number): number {
  const len = anim.op - anim.ip;
  return anim.ip + ((((t * anim.fr) % len) + len) % len);
}

/** Lo que hay que pintar en el fotograma `f` (de abajo hacia arriba), en coordenadas de la animación (w × h). */
export function lottieFrame(anim: LottieAnim, f: number): LottieDraw[] {
  return renderLayers(anim, anim.layers, IDENT, 1, f, 0);
}
