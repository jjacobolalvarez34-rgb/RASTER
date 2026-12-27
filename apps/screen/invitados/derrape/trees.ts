// DAKART: los árboles (D-152). Especies de acá, hechas con código: pino pátula, ceiba, yarumo, guayacán, palma de cera,
// cocotero y frailejón. Cada uno tiene su versión lejana, con la misma silueta y muchos menos triángulos.

import { rng } from '../../../../packages/games/derrape/util.ts';
import type { V3 } from './gl.ts';
import { hex, Shape, type Mat3 } from './mesh.ts';

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mixc = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const leafy = (c: V3, rough = 0.6): Mat3 => ({ color: c, rough, layer: 'hoja' });
const bark = (h: string): Mat3 => ({ color: hex(h), rough: 0.9, layer: 'corteza' });
const flat = (c: V3, rough = 0.85): Mat3 => ({ color: c, rough });

/** Hoja en punta doblada por el nervio: cuatro triángulos con sombra en la base. */
function leaf(s: Shape, at: V3, dir: V3, out: V3, len: number, wide: number, m: Mat3, dark = 0.45, fold = 0.25): void {
  const side = unit(cross(dir, out)), mid = add(add(at, dir, len * 0.42), out, len * 0.1), tip = add(at, dir, len);
  const L = add(add(mid, side, wide / 2), out, -wide * fold), R = add(add(mid, side, -wide / 2), out, -wide * fold), was = s.shade;
  s.use(m);
  const v = (p: V3, k: number): number => { s.shade = () => k; return s.v(...p); };
  const a = v(at, dark), l = v(L, 0.86), r = v(R, 0.86), c = v(mid, 0.8), t = v(tip, 1);
  s.tri.push(a, l, c, a, c, r, c, l, t, c, t, r);
  s.shade = was;
}
/** Racimo de hojas grandes sobre una bola: se ve tupido y con borde de verdad. */
function clump(s: Shape, c: V3, rad: V3, count: number, len: number, a: V3, b: V3, r: () => number, wide = 0.62): void {
  s.shade = () => 0.24;
  s.with({ t: c, s: [rad[0] * 0.7, rad[1] * 0.7, rad[2] * 0.7] }, () => s.use(leafy(mixc(a, b, 0.2))).blob(1, 5, 8));
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count, q = Math.sqrt(1 - y * y), h = i * 2.399 + r() * 0.5, n: V3 = [Math.sin(h) * q, y, Math.cos(h) * q];
    const p = add(c, [n[0] * rad[0], n[1] * rad[1], n[2] * rad[2]], 0.66 + r() * 0.24), down: V3 = [n[0] * 0.75 + (r() - 0.5) * 0.7, n[1] * 0.5 - 0.35, n[2] * 0.75 + (r() - 0.5) * 0.7];
    leaf(s, p, unit(down), n, len * (0.8 + r() * 0.45), len * wide, leafy(mixc(a, b, Math.min(1, Math.max(0, 0.45 + y * 0.4 + (r() - 0.5) * 0.5)))), 0.4 + 0.2 * (y + 1) / 2);
  }
  s.shade = () => 1;
}
const trunk = (s: Shape, pts: [V3, number][], m: Mat3, sides = 8): void => { s.use(m); for (let i = 1; i < pts.length; i++) s.tube(pts[i - 1]![0], pts[i]![0], pts[i - 1]![1], pts[i]![1], sides); };
const ring = (h: number): V3 => [Math.sin(h), 0, Math.cos(h)];
const white = leafy(hex('#e8f0fa'), 0.65);

/** Pino pátula: ramas largas que se vencen. Con nieve, el lomo de cada rama va blanco. */
function pine(s: Shape, form: number, snow: boolean): void {
  const r = rng(form ? 29 : 5), a = hex('#1c3b22'), b = hex('#6f9448');
  trunk(s, [[[0, -0.4, 0], 0.3], [[0.06, 3, 0], 0.2], [[0, 8.6, 0], 0.04]], bark('#6b3f28'), 8);
  const levels = 14;
  for (let i = 0; i < levels; i++) {
    const t = i / (levels - 1), y = 1.7 + t * 6.4, n = 8 - Math.floor(t * 3), len = (2.55 - t * 2.05) * (0.9 + r() * 0.2);
    for (let k = 0; k < n; k++) {
      const h = (k / n) * 6.283 + i * 1.1 + r() * 0.4, o = ring(h), side = ring(h + Math.PI / 2), l = len * (0.82 + r() * 0.36), c = mixc(a, b, 0.2 + t * 0.35 + r() * 0.35);
      const spine = (u: number): V3 => add([0, y + 0.42 * Math.sin(u * 2.2) * l * 0.35 - u * u * l * 0.62, 0], o, u * l), rows: number[][] = [], green = leafy(snow ? mixc(c, white.color, 0.4) : c), spineMat = snow ? white : green;
      s.shade = (x, _y, z) => Math.min(1, 0.3 + (Math.hypot(x, z) / len) * 0.75);
      for (const [u, w] of [[0.05, 0.08], [0.36, 0.36], [0.5, 0.2], [0.72, 0.3], [1, 0.02]] as const) { const m = spine(u); rows.push([s.v(...add(add(m, side, w * l), [0, -w * l * 0.62, 0]), green), s.v(...m, spineMat), s.v(...add(add(m, side, -w * l), [0, -w * l * 0.62, 0]), green)]); }
      for (let q = 1; q < rows.length; q++) for (let e = 1; e < 3; e++) s.quad(rows[q - 1]![e - 1]!, rows[q]![e - 1]!, rows[q]![e]!, rows[q - 1]![e]!);
    }
  }
  s.shade = () => 1;
  leaf(s, [0, 8.1, 0], [0, 1, 0], [0, 0, 1], 1.1, 0.4, snow ? white : leafy(b));
}
/** Ceiba: raíces como tablas y una sombrilla enorme. */
function ceiba(s: Shape): void {
  const r = rng(8), a = hex('#21401a'), b = hex('#86a63a'), g = bark('#8d8371');
  trunk(s, [[[0, -0.4, 0], 0.62], [[0, 1.2, 0], 0.46], [[0.12, 3.9, 0], 0.4]], g, 11);
  for (let k = 0; k < 6; k++) { const o = ring(k * 1.047 + 0.3), q = ring(k * 1.047 + 0.3 + Math.PI / 2), P = (d: number, y: number, w: number): V3 => add(add([0, y, 0], o, d), q, w); s.face(P(0.3, 2, 0.05), P(1.5, -0.2, 0.05), P(0.3, -0.2, 0.09)).face(P(0.3, -0.2, -0.09), P(1.5, -0.2, -0.05), P(0.3, 2, -0.05)); }
  for (let k = 0; k < 7; k++) {
    const o = ring(k * 0.898), d = k % 2 ? 3.1 : 2.2, e = add([0.12, 5.6 + (k % 3) * 0.35, 0], o, d);
    trunk(s, [[[0.12, 3.6, 0], 0.22], [add([0.12, 4.9, 0], o, d * 0.55), 0.13], [e, 0.06]], g, 6);
    clump(s, add(e, [0, 0.35, 0]), [1.65, 0.8, 1.65], 46, 0.72, a, b, r);
  }
  clump(s, [0.12, 6.7, 0], [2.1, 0.95, 2.1], 60, 0.75, a, b, r);
}
/** Árbol de copa redonda y tupida: el de los bosques cerrados. Los colores los pone la etapa. */
function round(s: Shape, a: V3, b: V3): void {
  const r = rng(17), g = bark('#5e4a3a');
  trunk(s, [[[0, -0.4, 0], 0.42], [[0.05, 1.4, 0], 0.29], [[-0.06, 3.4, 0.05], 0.22], [[0, 5.6, 0], 0.1]], g, 9);
  for (let k = 0; k < 6; k++) { const o = ring(k * 1.047 + 0.4), d = 1.35 + (k % 2) * 0.45, e = add([0, 3.7 + (k % 3) * 0.55, 0], o, d); trunk(s, [[[0, 2.6 + (k % 3) * 0.3, 0], 0.13], [e, 0.05]], g, 5); clump(s, e, [1.4, 1.15, 1.4], 42, 0.58, a, b, r, 0.75); }
  for (let k = 0; k < 3; k++) clump(s, add([0, 5.7, 0], ring(k * 2.09), 0.75), [1.25, 1.1, 1.25], 38, 0.56, a, b, r, 0.75);
  clump(s, [0, 6.9, 0], [1.1, 0.95, 1.1], 38, 0.52, a, b, r, 0.75);
}
/** Guayacán amarillo: florece sin hojas. */
function guayacan(s: Shape): void {
  const r = rng(11), a = hex('#c98a08'), b = hex('#ffd83a'), g = bark('#5a4634');
  trunk(s, [[[0, -0.4, 0], 0.36], [[0.1, 1.5, 0.05], 0.24], [[0, 2.5, 0], 0.2]], g, 8);
  for (let k = 0; k < 6; k++) { const o = ring(k * 1.047 + 0.2), d = 1.35 + (k % 2) * 0.5, e = add([0, 4.4 + (k % 3) * 0.45, 0], o, d); trunk(s, [[[0, 2.3, 0], 0.14], [add([0, 3.3, 0], o, d * 0.6), 0.09], [e, 0.04]], g, 5); clump(s, e, [1.12, 0.85, 1.12], 40, 0.5, a, b, r, 0.8); }
  clump(s, [0, 5.7, 0], [1.35, 0.95, 1.35], 46, 0.5, a, b, r, 0.8);
  // Flores caídas alrededor.
  for (let i = 0; i < 46; i++) { const h = i * 2.399, d = 0.6 + Math.sqrt(i / 46) * 2.7; leaf(s, add([0, 0.05, 0], ring(h), d), ring(h * 1.7), [0, 1, 0], 0.2, 0.15, leafy(b), 0.9, 0); }
}
/** Yarumo: hojas plateadas como manos abiertas. */
function yarumo(s: Shape): void {
  const r = rng(21), a = hex('#7f9a8a'), b = hex('#e6ece4'), g = bark('#a39a88');
  trunk(s, [[[0, -0.3, 0], 0.17], [[0.1, 3.6, 0], 0.12]], g, 7);
  for (let k = 0; k < 7; k++) {
    const o = ring(k * 0.898 + 0.3), d = k === 6 ? 0.1 : 1 + (k % 3) * 0.45, e = add([0.1, 5 + (k % 4) * 0.5 + (k === 6 ? 1 : 0), 0], o, d);
    trunk(s, [[[0.1, 3.4, 0], 0.08], [add([0.1, 4.3, 0], o, d * 0.7), 0.06], [e, 0.035]], g, 5);
    for (let j = 0; j < 5; j++) { const c = add(add(e, ring(j * 1.257 + k), j ? 0.55 : 0), [0, j ? 0.1 * j - 0.1 : 0.45, 0]), tilt = ring(j * 1.257 + k); for (let q = 0; q < 7; q++) leaf(s, c, unit([Math.sin(q * 0.898), -0.35 - 0.5 * r(), Math.cos(q * 0.898)]), unit(add([0, 1, 0], tilt, 0.5)), 1.05, 0.44, leafy(mixc(a, b, 0.25 + r() * 0.75), 0.6), 0.6); }
  }
}
/** Las hojas de una palma: largas, con los bordes picados y dobladas por el nervio. */
function crown(s: Shape, top: V3, count: number, long: number, a: V3, b: V3, r: () => number): void {
  for (let k = 0; k < count; k++) {
    const h = k * 2.399, o = ring(h), side = ring(h + Math.PI / 2), up = 1.5 - (k / count) * 1.9, len = long + r() * 0.5, rows: V3[][] = [], N = 7;
    for (let i = 0; i <= N; i++) { const u = i / N, m = add(add(top, [0, up * u * 1.2 - 1.7 * u * u, 0]), o, len * u * (1 - 0.12 * u)), w = 0.46 * Math.sin(Math.min(1, u * 0.9 + 0.12) * Math.PI) * (i % 2 ? 1.18 : 0.8); rows.push([add(add(m, side, w), [0, -w * 0.75, 0]), m, add(add(m, side, -w), [0, -w * 0.75, 0])]); }
    s.shade = (x, _y, z) => Math.min(1, 0.45 + Math.hypot(x - top[0], z - top[2]) * 0.3);
    s.use(leafy(mixc(a, b, 0.3 + r() * 0.5))).loft(rows);
  }
  s.shade = () => 1;
}
/** Palma de cera: la más alta del mundo, tronco claro con anillos. */
function waxPalm(s: Shape): void {
  const r = rng(3), H = 12.5;
  for (let i = 0; i < 16; i++) { const y = -0.3 + (i / 16) * H; trunk(s, [[[0, y, 0], 0.2 - i * 0.004], [[0, y + H / 16 - 0.09, 0], 0.196 - i * 0.004]], { color: hex('#c9c2ae'), rough: 0.6, layer: 'corteza' }, 8); trunk(s, [[[0, y + H / 16 - 0.09, 0], 0.17 - i * 0.004], [[0, y + H / 16, 0], 0.17 - i * 0.004]], bark('#4a4438'), 8); }
  const top: V3 = [0, H - 0.3, 0], dark = hex('#1f4a34'), pale = hex('#8fae86');
  trunk(s, [[[0, H - 0.6, 0], 0.24], [[0, H + 0.2, 0], 0.12]], leafy(dark), 7);
  crown(s, top, 17, 3, dark, pale, r);
}
/** Cocotero: tronco inclinado, el de la playa. */
function coconut(s: Shape): void {
  const r = rng(6), p = (t: number): V3 => [Math.sin(t * 1.3) * 1.5, t * 7.4 - 0.3, 0], g = bark('#8a7358');
  for (let i = 0; i < 10; i++) trunk(s, [[p(i / 10), 0.25 - i * 0.011], [p((i + 0.96) / 10), 0.2 - i * 0.008]], g, 7);
  for (let i = 0; i < 6; i++) s.use(flat(hex(i % 2 ? '#7d8a34' : '#8a5a2a'), 0.5)).with({ t: add(add(p(1), ring(i * 1.05), 0.27), [0, -0.22, 0]) }, () => s.blob(0.16, 4, 6));
  crown(s, p(1), 14, 3, hex('#27531f'), hex('#94b04a'), r);
}
/** Frailejón: el del páramo, con abrigo de hojas secas. */
function frailejon(s: Shape): void {
  const r = rng(31), H = 1.9, dry = hex('#5b4630'), old = hex('#8a7350');
  trunk(s, [[[0, -0.2, 0], 0.2], [[0, H, 0], 0.24]], bark('#3f3122'), 8);
  for (let i = 0; i < 70; i++) { const o = ring(i * 2.399), y = 0.25 + (i / 70) * (H - 0.1); leaf(s, add([0, y, 0], o, 0.19), unit(add([0, -1, 0], o, 0.35)), o, 0.46, 0.17, leafy(mixc(dry, old, r())), 0.4); }
  for (let i = 0; i < 46; i++) { const t = i / 46, o = ring(i * 2.399); leaf(s, add([0, H - 0.05 + t * 0.12, 0], o, 0.08), unit(add([0, 0.15 + t * 1.5, 0], o, 1)), [0, 1, 0], 0.95 - t * 0.35, 0.2, leafy(mixc(hex('#8fa08a'), hex('#c6d0ae'), r() * 0.6 + t * 0.4), 0.55), 0.55); }
  for (let i = 0; i < 6; i++) { const o = ring(i * 1.05 + 0.3), e = add([0, H + 1.15 + (i % 2) * 0.2, 0], o, 0.42); trunk(s, [[[0, H, 0], 0.018], [e, 0.012]], leafy(hex('#a8b08c')), 4); for (let q = 0; q < 7; q++) leaf(s, e, unit([Math.sin(q * 0.9), 0.25, Math.cos(q * 0.9)]), [0, 1, 0], 0.17, 0.09, leafy(hex('#f5b81e')), 0.9); }
}

/** De lejos, un pino es una torre de faldas con picos que caen. */
function farPine(s: Shape, snow: boolean): void {
  const a = hex('#1c3b22'), b = hex('#6f9448'), n = 6;
  trunk(s, [[[0, -0.4, 0], 0.26], [[0, 3, 0], 0.18]], bark('#6b3f28'), 4);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), y = 2.4 + t * 5.4, w = 2.2 - t * 1.75;
    s.shade = (x, _y, z) => Math.min(1, 0.36 + (Math.hypot(x, z) / w) * 0.6);
    s.use(leafy(mixc(mixc(a, b, 0.32 + t * 0.35), white.color, snow ? 0.5 : 0))).with({ r: [0, i * 1.1, 0] }, () => s.lathe([[w, y - w * 0.42], [0.03, y + 1.25]], 10));
    // Los picos: una punta sí y otra no.
    const row = s.p.length / 3 - 20;
    for (let k = 0; k < 10; k += 2) { s.p[(row + k) * 3] = s.p[(row + k) * 3]! * 0.58; s.p[(row + k) * 3 + 2] = s.p[(row + k) * 3 + 2]! * 0.58; s.p[(row + k) * 3 + 1] = s.p[(row + k) * 3 + 1]! + w * 0.2; }
  }
  s.shade = () => 1;
}
/** Copa lejana: una bola achatada por racimo. */
function farCrown(s: Shape, list: [at: V3, rad: V3][], a: V3, b: V3, rough = 0.6): void {
  for (const [c, rad] of list) { s.shade = (_x, y) => Math.min(1, Math.max(0.35, 0.68 + ((y - c[1]) / rad[1]) * 0.32)); s.use(leafy(mixc(a, b, 0.5), rough)).with({ t: c, s: rad }, () => s.blob(1, 4, 7, (x, y, z) => 0.92 + 0.14 * Math.sin(x * 7 + y * 5 + z * 9))); }
  s.shade = () => 1;
}
function farPalm(s: Shape, top: V3, mid: V3 | null, m: Mat3, long: number, a: V3, b: V3): void {
  trunk(s, [[[0, -0.3, 0], 0.22], ...(mid ? [[mid, 0.17] as [V3, number]] : []), [top, 0.14]], m, 4);
  for (let k = 0; k < 9; k++) {
    const o = ring(k * 2.399), side = ring(k * 2.399 + Math.PI / 2), up = 1.4 - (k / 9) * 1.8;
    const rows = [0, 0.5, 1].map((u): V3[] => { const c = add(add(top, [0, up * u * 1.2 - 1.7 * u * u, 0]), o, long * u * (1 - 0.12 * u)), w = u === 0.5 ? 0.46 : 0.06; return [add(add(c, side, w), [0, -w * 0.7, 0]), c, add(add(c, side, -w), [0, -w * 0.7, 0])]; });
    s.shade = (x, _y, z) => Math.min(1, 0.5 + Math.hypot(x - top[0], z - top[2]) * 0.25);
    s.use(leafy(mixc(a, b, 0.35 + (k % 3) * 0.15))).loft(rows);
  }
  s.shade = () => 1;
}

export type TreeKind = 'pino' | 'pinonevado' | 'roble' | 'palma' | 'frailejon';
/** `form` escoge la especie (o la variante) y `beach` dice si la palma es de playa. */
export function tree(s: Shape, kind: TreeKind, far: boolean, form: number, beach: boolean, leaves?: [V3, V3]): void {
  s.shade = () => 1;
  // La copa redonda reemplaza a la ceiba. En un bosque que cambia de color, las otras dos formas también lo hacen.
  if (leaves && kind === 'roble' && (form === 0 || leaves[0][0] > leaves[0][1])) {
    const [a, b] = form === 1 ? [mixc(leaves[0], hex('#c88a20'), 0.6), mixc(leaves[1], hex('#f0c040'), 0.7)] : form === 2 ? [mixc(leaves[0], hex('#5a1410'), 0.5), mixc(leaves[1], hex('#c03a1c'), 0.7)] : leaves;
    if (!far) return round(s, a, b);
    trunk(s, [[[0, -0.4, 0], 0.42], [[0, 4, 0], 0.2]], bark('#5e4a3a'), 5);
    return farCrown(s, [[[1.4, 4.2, 0.6], [1.6, 1.3, 1.6]], [[-1.3, 4.4, 1], [1.6, 1.3, 1.6]], [[-0.2, 4.3, -1.6], [1.6, 1.3, 1.6]], [[0, 6.1, 0], [1.9, 1.7, 1.9]]], a, b);
  }
  if (kind === 'pino' || kind === 'pinonevado') { const snow = kind === 'pinonevado'; return far ? farPine(s, snow) : pine(s, form, snow); }
  if (kind === 'palma') {
    if (beach) return far ? farPalm(s, [1.45, 7.1, 0], [0.9, 3.4, 0], bark('#8a7358'), 3.2, hex('#27531f'), hex('#94b04a')) : coconut(s);
    return far ? farPalm(s, [0, 12.2, 0], null, { color: hex('#b9b29e'), rough: 0.6, layer: 'corteza' }, 3.2, hex('#1f4a34'), hex('#8fae86')) : waxPalm(s);
  }
  if (kind === 'frailejon') {
    if (!far) return frailejon(s);
    s.use(leafy(hex('#6b563a'))).lathe([[0.24, -0.2], [0.34, 1.5], [0.16, 1.95]], 6);
    for (let k = 0; k < 9; k++) { const o = ring(k * 2.399); leaf(s, [0, 1.85, 0], unit(add([0, 0.15 + (k / 9) * 1.3, 0], o)), [0, 1, 0], 0.95, 0.34, leafy(hex('#b9c4ab'), 0.55), 0.6); }
    return;
  }
  if (form === 1) {
    if (!far) return void s.with({ s: 1.3 }, () => yarumo(s));
    trunk(s, [[[0, -0.3, 0], 0.24], [[0.13, 6, 0], 0.12]], bark('#a39a88'), 4);
    return farCrown(s, [[[1.5, 7.4, 0.5], [1.7, 0.8, 1.7]], [[-1.4, 7, 0.9], [1.6, 0.75, 1.6]], [[0.1, 8.1, -1.2], [1.7, 0.85, 1.7]]], hex('#7f9a8a'), hex('#e6ece4'), 0.6);
  }
  if (form === 2) {
    if (!far) return guayacan(s);
    trunk(s, [[[0, -0.4, 0], 0.34], [[0, 3.6, 0], 0.18]], bark('#5a4634'), 5);
    return farCrown(s, [[[1.4, 4.7, 0.5], [1.4, 1, 1.4]], [[-1.2, 4.9, 1], [1.4, 1, 1.4]], [[-0.3, 4.6, -1.5], [1.4, 1, 1.4]], [[0, 5.7, 0], [1.4, 1, 1.4]]], hex('#c98a08'), hex('#ffd83a'));
  }
  if (!far) return ceiba(s);
  trunk(s, [[[0, -0.4, 0], 0.75], [[0, 1.3, 0], 0.44], [[0.12, 5.2, 0], 0.32]], bark('#8d8371'), 5);
  farCrown(s, [0, 1, 2, 3, 4].map((k): [V3, V3] => [add([0.12, 6 + (k % 2) * 0.4, 0], ring(k * 1.257), 2.7), [2, 0.85, 2]]).concat([[[0.12, 6.9, 0], [2.4, 1, 2.4]]]), hex('#21401a'), hex('#86a63a'));
}
