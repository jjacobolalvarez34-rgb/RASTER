// Escaneo, paso 2: visión clásica sobre la foto enderezada (Etapa 9, D-052). Busca lo que no es
// pared (repisas, cuadros, globos, muebles) y lo devuelve como objetos del montaje, ya en
// coordenadas de la ventana del proyector, para que el operador los corrija desde el celular.
//
// Sin OpenCV: la pared es el color que más se repite; lo que se aparta de él (sobre todo en color,
// algo menos en brillo, para no confundir sombras) es "algo". Se limpia el ruido, se juntan las
// manchas y cada una se clasifica por su forma. Puro: recibe pixeles RGBA.

import type { NormPoint, ObjectRole } from './protocol.ts';
import { SCAN_MARKER_SIZE, SCAN_MARKERS } from './scan.ts';
import { ellipsePoints, type ObjectClass } from './spacemap.ts';

export interface WallFinding {
  clase: ObjectClass;
  role: ObjectRole;
  shape: 'rect' | 'libre';
  /** En coordenadas de la ventana (0–1). */
  points: NormPoint[];
  /** Qué tan seguro (0–1): qué tan bien encaja la forma con la clase. */
  confianza: number;
}

/** Hasta cuántas cosas se devuelven (las más grandes). */
export const MAX_FINDINGS = 12;

function median(values: Uint8Array, n: number): number {
  const hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) hist[values[i]!]!++;
  let acc = 0;
  for (let v = 0; v < 256; v++) {
    acc += hist[v]!;
    if (acc * 2 >= n) return v;
  }
  return 0;
}

/** Erosión o dilatación de 3 × 3 sobre una máscara 0/1. */
function morph(m: Uint8Array, w: number, h: number, grow: boolean): Uint8Array {
  const out = new Uint8Array(m.length);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let any = 0, all = 1;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          const v = xx < 0 || yy < 0 || xx >= w || yy >= h ? 0 : m[yy * w + xx]!;
          any |= v;
          all &= v;
        }
      out[y * w + x] = grow ? any : all;
    }
  return out;
}

/**
 * Busca objetos en la foto enderezada (RGBA, w × h, como la ve el proyector). Lo negro puro es
 * "fuera de la foto" y se ignora, igual que las 4 marcas verdes.
 */
export function findWallObjects(px: Uint8ClampedArray, w: number, h: number): WallFinding[] {
  const n = w * h;
  const valid = new Uint8Array(n);
  for (let i = 0; i < n; i++) valid[i] = px[i * 4]! + px[i * 4 + 1]! + px[i * 4 + 2]! > 6 ? 1 : 0;
  // Sin las marcas (con un margen).
  const half = SCAN_MARKER_SIZE * 0.75;
  for (const m of SCAN_MARKERS)
    for (let y = Math.max(0, Math.floor((m.y - half) * h)); y < Math.min(h, Math.ceil((m.y + half) * h)); y++)
      for (let x = Math.max(0, Math.floor((m.x - half * (h / w)) * w)); x < Math.min(w, Math.ceil((m.x + half * (h / w)) * w)); x++) valid[y * w + x] = 0;
  // Color de la pared: la mediana de cada canal.
  const ch = [new Uint8Array(n), new Uint8Array(n), new Uint8Array(n)];
  let nv = 0;
  for (let i = 0; i < n; i++)
    if (valid[i]) {
      ch[0]![nv] = px[i * 4]!;
      ch[1]![nv] = px[i * 4 + 1]!;
      ch[2]![nv] = px[i * 4 + 2]!;
      nv++;
    }
  if (nv < n * 0.2) return [];
  const wall = ch.map((c) => median(c, nv));
  const wallLum = (wall[0]! + wall[1]! + wall[2]!) / 3;
  // Qué tanto se aparta cada pixel: color (sin brillo) pesa entero, el brillo pesa la mitad.
  const dist = new Float32Array(n);
  const ds: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!valid[i]) continue;
    const r = px[i * 4]!, g = px[i * 4 + 1]!, b = px[i * 4 + 2]!;
    const lum = (r + g + b) / 3;
    const k = lum > 4 ? wallLum / lum : 1;
    const chroma = Math.hypot(r * k - wall[0]!, g * k - wall[1]!, b * k - wall[2]!);
    const d = chroma + Math.abs(lum - wallLum) * 0.5;
    dist[i] = d;
    if ((i & 7) === 0) ds.push(d);
  }
  ds.sort((a, b) => a - b);
  const typical = ds[Math.floor(ds.length * 0.5)] ?? 0;
  const th = Math.max(26, typical * 3);
  let mask: Uint8Array = new Uint8Array(n);
  for (let i = 0; i < n; i++) mask[i] = valid[i] && dist[i]! > th ? 1 : 0;
  // Limpiar: quitar puntitos sueltos y cerrar huecos chicos.
  mask = morph(morph(mask, w, h, false), w, h, true);
  mask = morph(morph(mask, w, h, true), w, h, false);
  // Manchas, con su centro y cómo se reparten (para saber hacia dónde apuntan).
  const label = new Int32Array(n).fill(-1);
  const found: Blob[] = [];
  const stack: number[] = [];
  for (let st = 0; st < n; st++) {
    if (!mask[st] || label[st] !== -1) continue;
    const b: Blob = { area: 0, sx: 0, sy: 0, sxx: 0, syy: 0, sxy: 0, u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity, cx: 0, cy: 0, cos: 1, sin: 0 };
    label[st] = found.length;
    stack.push(st);
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % w, y = (i - x) / w;
      b.area++;
      b.sx += x;
      b.sy += y;
      b.sxx += x * x;
      b.syy += y * y;
      b.sxy += x * y;
      const visit = (j: number) => {
        if (!mask[j] || label[j] !== -1) return;
        label[j] = found.length;
        stack.push(j);
      };
      if (x > 0) visit(i - 1);
      if (x < w - 1) visit(i + 1);
      if (y > 0) visit(i - w);
      if (y < h - 1) visit(i + w);
    }
    // Eje principal (por los momentos de segundo orden).
    b.cx = b.sx / b.area;
    b.cy = b.sy / b.area;
    const cxx = b.sxx / b.area - b.cx * b.cx, cyy = b.syy / b.area - b.cy * b.cy, cxy = b.sxy / b.area - b.cx * b.cy;
    const th = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
    b.cos = Math.cos(th);
    b.sin = Math.sin(th);
    found.push(b);
  }
  // Segunda pasada: hasta dónde llega cada mancha a lo largo de su eje y de través.
  for (let i = 0; i < n; i++) {
    const id = label[i]!;
    if (id < 0) continue;
    const b = found[id]!;
    const x = (i % w) - b.cx, y = Math.floor(i / w) - b.cy;
    const u = x * b.cos + y * b.sin, v = -x * b.sin + y * b.cos;
    if (u < b.u0) b.u0 = u;
    if (u > b.u1) b.u1 = u;
    if (v < b.v0) b.v0 = v;
    if (v > b.v1) b.v1 = v;
  }
  const minArea = n * 0.002;
  return found
    .filter((b) => b.area >= minArea && b.area < n * 0.6)
    .sort((a, b) => b.area - a.area)
    .slice(0, MAX_FINDINGS)
    .map((b) => classify(b, w, h));
}

interface Blob {
  area: number;
  sx: number;
  sy: number;
  sxx: number;
  syy: number;
  sxy: number;
  /** Extremos a lo largo del eje principal (u) y de través (v), desde el centro. */
  u0: number;
  u1: number;
  v0: number;
  v1: number;
  cx: number;
  cy: number;
  cos: number;
  sin: number;
}

function classify(b: Blob, w: number, h: number): WallFinding {
  // La caja de la mancha en su propia inclinación (una foto un poco girada no cambia lo que es).
  const len = b.u1 - b.u0 + 1, thick = b.v1 - b.v0 + 1;
  const fill = b.area / (len * thick);
  const ratio = len / thick;
  const tilt = Math.abs(Math.atan2(b.sin, b.cos));
  const flat = Math.min(tilt, Math.PI - tilt); // qué tan lejos de horizontal
  const corner = (u: number, v: number): NormPoint => ({
    x: Math.round(((b.cx + 0.5 + u * b.cos - v * b.sin) / w) * 10000) / 10000,
    y: Math.round(((b.cy + 0.5 + u * b.sin + v * b.cos) / h) * 10000) / 10000,
  });
  const box = [corner(b.u0 - 0.5, b.v0 - 0.5), corner(b.u1 + 0.5, b.v0 - 0.5), corner(b.u1 + 0.5, b.v1 + 0.5), corner(b.u0 - 0.5, b.v1 + 0.5)];
  const conf = (c: number) => Math.round(Math.max(0, Math.min(1, c)) * 100) / 100;
  const straight = flat < (3 * Math.PI) / 180 || Math.abs(flat - Math.PI / 2) < (3 * Math.PI) / 180;
  const rect = (clase: ObjectClass, confianza: number): WallFinding => {
    if (!straight) return { clase, role: 'plataforma', shape: 'libre', points: box, confianza: conf(confianza) };
    const xs = box.map((p) => p.x), ys = box.map((p) => p.y);
    const x1 = Math.min(...xs), x2 = Math.max(...xs), y1 = Math.min(...ys), y2 = Math.max(...ys);
    return {
      clase,
      role: 'plataforma',
      shape: 'rect',
      points: [
        { x: x1, y: y1 },
        { x: x2, y: y1 },
        { x: x2, y: y2 },
        { x: x1, y: y2 },
      ],
      confianza: conf(confianza),
    };
  };
  // Repisa: larga, delgada y casi acostada.
  if (thick <= h * 0.08 && ratio >= 3 && flat < (20 * Math.PI) / 180) return rect('repisa', 0.6 + 0.4 * Math.min(1, (ratio - 3) / 6) * fill);
  // Globo: redondo (llena ~78 % de su caja).
  if (ratio < 1.45 && fill > 0.62 && fill < 0.86) {
    const r = { x1: (b.cx + 0.5 - len / 2) / w, x2: (b.cx + 0.5 + len / 2) / w, y1: (b.cy + 0.5 - thick / 2) / h, y2: (b.cy + 0.5 + thick / 2) / h };
    if (Math.abs(b.sin) > Math.abs(b.cos)) [r.x1, r.x2, r.y1, r.y2] = [(b.cx + 0.5 - thick / 2) / w, (b.cx + 0.5 + thick / 2) / w, (b.cy + 0.5 - len / 2) / h, (b.cy + 0.5 + len / 2) / h];
    return { clase: 'globo', role: 'plataforma', shape: 'libre', points: ellipsePoints(r, 16), confianza: conf(1 - Math.abs(fill - 0.785) * 4) };
  }
  // Cuadro: un rectángulo lleno.
  if (fill >= 0.86) return rect('cuadro', fill);
  return rect('otro', 0.4);
}
