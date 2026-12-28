// DAKART: el set desde donde se narra (D-152). Está abierto por delante y se ve también desde el campamento.

import { write } from './camp.ts';
import type { MeshData, V3 } from './gl.ts';
import { hex, Shape, type Mat3 } from './mesh.ts';

const clay = hex('#e4572e'), sun = hex('#f5a623'), pale = hex('#f3ead9'), night = hex('#1a1210');
/** Las luces del set van bajas y con el color un poco lavado: a plena potencia, en cámara se veía todo saturado. */
const lit = (color: V3, glow: number): Mat3 => { const g = color[0] * 0.3 + color[1] * 0.6 + color[2] * 0.1; return { color: [0, 1, 2].map((i) => color[i]! + (g - color[i]!) * 0.22) as V3, glow: glow * (glow < 0.1 ? 0.62 : 0.36), layer: 'brillo' }; }, mat = (color: V3, rough = 0.8, metal = 0): Mat3 => ({ color, rough, metal });
const steel = mat([0.4, 0.4, 0.42], 0.35, 1), dark = mat([0.014, 0.014, 0.017], 0.5), wood = mat(hex('#7a4526'), 0.55), glass: Mat3 = { color: [0.05, 0.08, 0.1], rough: 0.05, layer: 'vidrio' };
const mix = (a: V3, b: V3, t: number): V3 => { const k = Math.min(1, Math.max(0, t)); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
const W = 2.3, D = 1.5, F = 0.5, R = 3.05;

/** La pared de pantallas: atardecer, sol y las tres dunas del logo. */
function wall(s: Shape, x0: number, x1: number, y0: number, y1: number, z: number, ruta: boolean): void {
  const NX = 66, NY = 30, sky = [hex('#2a1230'), hex('#8a2f3a'), hex('#e4572e'), hex('#f5a623')];
  const dunes: [number, number, number, V3, V3][] = [[0.74, 0.5, 0.62, hex('#7a2a1c'), hex('#c4482a')], [0.2, 0.46, 0.5, hex('#4a1a16'), hex('#93331f')], [0.52, 0.62, 0.3, hex('#2a100f'), hex('#5e2016')]];
  const color = (u: number, v: number): V3 => {
    const a = (u - 0.6) * 2.35, b = v - 0.63; let c = v > 0.72 ? mix(sky[1]!, sky[0]!, (v - 0.72) / 0.28) : v > 0.5 ? mix(sky[2]!, sky[1]!, (v - 0.5) / 0.22) : mix(sky[3]!, sky[2]!, (v - 0.32) / 0.18);
    if (a * a + b * b < 0.024) c = hex('#ffe2a8');
    for (const [cx, half, h, lo, hi] of dunes) { const t = (u - cx) / half; if (Math.abs(t) < 1) { const top = h * Math.cos((t * Math.PI) / 2) ** 1.7; if (v < top) c = mix(lo, hi, (t < 0.02 ? 0.2 : 0.95) * (0.35 + 0.65 * (v / Math.max(0.05, top)))); } }
    return c;
  };
  for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
    const u0 = i / NX, u1 = (i + 1) / NX, v0 = j / NY, v1 = (j + 1) / NY, seam = (i % 11 === 10 ? 0.12 : 0) / NX, seamY = (j % 10 === 9 ? 0.12 : 0) / NY, X = (u: number): number => x0 + (x1 - x0) * u, Y = (v: number): number => y0 + (y1 - y0) * v;
    s.use(lit(color((u0 + u1) / 2, (v0 + v1) / 2), 0.075)).face([X(u0), Y(v0), z], [X(u1 - seam), Y(v0), z], [X(u1 - seam), Y(v1 - seamY), z], [X(u0), Y(v1 - seamY), z]);
  }
  if (ruta) {
    // La ruta de la etapa cruza las dunas, con sus puntos de paso.
    const P = (t: number): V3 => [x0 + (x1 - x0) * (0.06 + t * 0.88), y0 + (y1 - y0) * (0.2 + 0.13 * Math.sin(t * 7.5) + 0.16 * t), z + 0.012];
    s.use(lit(pale, 0.35)); for (let i = 0; i < 40; i++) if (i % 3 < 2) s.tube(P(i / 40), P((i + 1) / 40), 0.009, 0.009, 4);
    for (const [k, c] of [[0, sun], [0.33, pale], [0.66, pale], [1, clay]] as const) { const p = P(k); s.use(lit(c, 0.6)).with({ t: p, r: [Math.PI / 2, 0, 0] }, () => s.lathe([[0.035, 0], [0.035, 0.01], [0, 0.012]], 12)); }
  }
}
/** Un monitor vertical con tabla o perfil de alturas. */
function monitor(s: Shape, at: V3, turn: number, table: boolean): void {
  s.with({ t: at, r: [0, turn, 0] }, () => {
    s.use(dark).box(0.62, 1.02, 0.05); s.use(lit(night, 0.2)).face([-0.28, -0.48, 0.028], [0.28, -0.48, 0.028], [0.28, 0.48, 0.028], [-0.28, 0.48, 0.028]);
    write(s, table ? 'TABLA' : 'ETAPA', 0, 0.4, 0.034, 0.42, 0.075, lit(sun, 0.5));
    if (table) for (let i = 0; i < 7; i++) { const y = 0.27 - i * 0.105; s.use(lit(i ? hex('#5a4a42') : clay, i ? 0.12 : 0.5)).box(0.5, 0.075, 0.004, 0, y, 0.032); s.use(lit(pale, 0.5)).box(0.04, 0.035, 0.004, -0.21, y, 0.036).box(0.2 - (i % 3) * 0.03, 0.022, 0.004, -0.06 - (i % 3) * 0.015, y, 0.036).box(0.09, 0.022, 0.004, 0.18, y, 0.036); }
    else { const H = [0.1, 0.16, 0.14, 0.3, 0.42, 0.36, 0.52, 0.62, 0.5, 0.33, 0.24, 0.12]; for (let i = 1; i < H.length; i++) { const a = -0.25 + ((i - 1) / 11) * 0.5, b = -0.25 + (i / 11) * 0.5; s.use(lit(mix(clay, sun, i / 11), 0.3)).face([a, -0.42, 0.033], [b, -0.42, 0.033], [b, -0.42 + H[i]!, 0.033], [a, -0.42 + H[i - 1]!, 0.033]); } }
  });
}
function helmet(s: Shape, at: V3, turn: number, c: V3, c2: V3): void {
  s.with({ t: at, r: [0, turn, 0] }, () => { s.use(mat(c, 0.22)).with({ s: [0.92, 1, 1.08] }, () => s.blob(0.145, 9, 14, (_x, y) => (y < -0.72 ? 0.88 : 1))); s.use(mat(c2, 0.22)).box(0.05, 0.02, 0.2, 0, 0.142, 0); s.use(mat([0.01, 0.012, 0.016], 0.05)).with({ t: [0, 0.018, 0.03], s: [0.93, 0.42, 1.02] }, () => s.blob(0.135, 6, 12)); s.use(mat(c, 0.22)).box(0.19, 0.07, 0.09, 0, -0.075, 0.125, [0.95, 0.9]); });
}
function mic(s: Shape, x: number, z: number, y: number): void {
  s.use(steel).tube([x, y, z], [x, y + 0.02, z], 0.05, 0.05, 10).tube([x, y, z], [x + 0.06, y + 0.17, z], 0.008, 0.008, 5).tube([x + 0.06, y + 0.17, z], [x, y + 0.235, z - 0.09], 0.008, 0.008, 5);
  s.use(dark).with({ t: [x, y + 0.24, z - 0.12], s: [0.8, 0.8, 1.3] }, () => s.blob(0.04, 6, 10)); s.use(lit(clay, 0.9)).with({ t: [x, y + 0.237, z - 0.075], r: [Math.PI / 2, 0, 0] }, () => s.lathe([[0.03, -0.006], [0.03, 0.006]], 10));
}
/** Viga de celosía, como las de los conciertos. */
function truss(s: Shape, a: V3, b: V3, n: number, size = 0.09): void {
  const P = (t: number, dy: number, dz: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + dy, a[2] + (b[2] - a[2]) * t + dz], along = Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]), O = (t: number, u: number, w: number): V3 => (along ? P(t, u, w) : [P(t, u, 0)[0] + w, P(t, u, 0)[1], P(t, u, 0)[2]]);
  s.use(steel); const C: [number, number][] = [[size, size], [size, -size], [-size, 0]];
  for (const [u, w] of C) s.tube(O(0, u, w), O(1, u, w), 0.017, 0.017, 5);
  for (let i = 0; i < n; i++) C.forEach(([u, w], k) => { const [u2, w2] = C[(k + 1) % 3]!; s.tube(O(i / n, u, w), O((i + 1) / n, u2, w2), 0.009, 0.009, 4); });
}
function lampHead(s: Shape, x: number, y: number, z: number, tilt: number, c: V3): void {
  s.with({ t: [x, y, z], r: [tilt, 0, 0] }, () => { s.use(dark).lathe([[0.02, 0.14], [0.07, 0.12], [0.085, -0.08], [0.1, -0.12]], 10); s.use(lit(c, 0.9)).lathe([[0.082, -0.1], [0, -0.095]], 10); });
}
/** Taza con asa. */
const mug = (s: Shape, x: number, y: number, z: number, c: V3): void => { s.use(mat(c, 0.4)).with({ t: [x, y, z] }, () => { s.lathe([[0, 0], [0.036, 0], [0.038, 0.09], [0.032, 0.09], [0.03, 0.02], [0, 0.02]], 12); s.tube([0.036, 0.07, 0], [0.066, 0.05, 0], 0.006, 0.006, 4).tube([0.066, 0.05, 0], [0.036, 0.02, 0], 0.006, 0.006, 4); }); };

/** El set de la transmisión: tarima, pared de pantallas, mesa curva, monitores y techo de velas. */
export function boothModel(): MeshData {
  const s = new Shape();
  // Tarima de madera con borde de luz y un escalón.
  s.use(mat([0.05, 0.036, 0.032])).box(W * 2 + 0.3, F + 0.5, D * 2 + 0.2, 0, (F - 0.5) / 2 - 0.04, 0);
  for (let i = 0; i < 12; i++) s.use(mat(mix(hex('#5c3420'), hex('#8a5230'), ((i * 7) % 5) / 5), 0.4)).box(W * 2 + 0.3, 0.05, 0.245, 0, F - 0.03, -D + 0.02 + i * 0.262);
  s.use(lit(sun, 0.75)).box(W * 2 + 0.32, 0.035, 0.03, 0, F - 0.1, D + 0.11);
  s.use(mat([0.05, 0.036, 0.032])).box(1.7, 0.24, 0.42, 0, 0.1, D + 0.3); s.use(lit(clay, 0.6)).box(1.7, 0.025, 0.02, 0, 0.2, D + 0.515);
  // Fondo: pantallas al centro y listones de madera con luz detrás.
  s.use(dark).box(3.44, 1.62, 0.1, 0, 2.05, -D); wall(s, -1.68, 1.68, 1.28, 2.82, -D + 0.055, true);
  s.use(mat([0.03, 0.022, 0.02])).box(W * 2, R - F, 0.06, 0, (R + F) / 2, -D - 0.06);
  for (const k of [-1, 1]) { s.use(lit(sun, 0.32)).box(0.5, R - F - 0.1, 0.01, k * 2.03, (R + F) / 2, -D - 0.02); for (let i = 0; i < 6; i++) s.use(wood).box(0.055, R - F - 0.05, 0.09, k * (1.79 + i * 0.096), (R + F) / 2, -D + 0.05); }
  s.use(wood).box(3.44, 0.62, 0.07, 0, F + 0.4, -D + 0.02); s.use(lit(clay, 0.8)).box(3.44, 0.022, 0.03, 0, 1.225, -D + 0.07);
  write(s, 'DA', -1.33, 2.63, -D + 0.075, 0.34, 0.15, lit(pale, 0.9)); write(s, 'KART', -0.94, 2.63, -D + 0.075, 0.6, 0.15, lit(hex('#ffb38a'), 0.9));
  s.use(lit([0.9, 0.03, 0.02], 0.55)).box(0.62, 0.17, 0.012, 1.28, 2.63, -D + 0.07); write(s, 'EN VIVO', 1.28, 2.63, -D + 0.08, 0.52, 0.09, lit([1, 0.95, 0.9], 0.9));
  // Monitores a los lados, girados hacia la mesa.
  for (const k of [-1, 1]) s.use(steel).tube([k * 1.95, F, -1.05], [k * 1.95, 1.4, -1.05], 0.025, 0.025, 6);
  monitor(s, [-1.95, 1.85, -1.02], 0.42, true); monitor(s, [1.95, 1.85, -1.02], -0.42, false);
  // Mesa curva: frente de listones, borde de luz y el nombre.
  const N = 26, arc = (t: number, r: number): V3 => { const a = (t - 0.5) * 1.9; return [Math.sin(a) * r, 0, 0.36 - r + Math.cos(a) * r - 0.0]; }, Y = F + 0.76;
  const top = mat([0.02, 0.016, 0.016], 0.12);
  for (let i = 0; i < N; i++) {
    const a = arc(i / N, 1.95), b = arc((i + 1) / N, 1.95), c = arc((i + 1) / N, 1.42), d = arc(i / N, 1.42), up = (p: V3, y: number): V3 => [p[0], y, p[2] + 0.0], back = (p: V3): V3 => [p[0], p[1], p[2] - 0.02];
    const A = a, B = b, C = [c[0], 0, c[2] - 0.53] as V3, E = [d[0], 0, d[2] - 0.53] as V3;
    s.use(top).face(up(A, Y), up(B, Y), up(C, Y), up(E, Y)).face(up(A, Y - 0.05), up(B, Y - 0.05), up(B, Y), up(A, Y));
    s.use(lit(clay, 0.85)).face(back(up(A, Y - 0.085)), back(up(B, Y - 0.085)), back(up(B, Y - 0.052)), back(up(A, Y - 0.052)));
    s.use(i % 2 ? wood : mat(hex('#4a2a1a'), 0.6)).face(back(up(A, F + 0.05)), back(up(B, F + 0.05)), back(up(B, Y - 0.085)), back(up(A, Y - 0.085)));
    s.use(lit(sun, 0.7)).face(back(up(A, F + 0.015)), back(up(B, F + 0.015)), back(up(B, F + 0.05)), back(up(A, F + 0.05)));
  }
  s.use(dark).box(0.98, 0.3, 0.03, 0, F + 0.38, 0.375); write(s, 'DAKART', 0, F + 0.38, 0.395, 0.84, 0.17, lit(pale, 0.7));
  // Sobre la mesa.
  mic(s, 0.34, 0.12, Y); mic(s, -0.92, 0.02, Y); mug(s, 0.95, Y, 0.02, clay); mug(s, -0.36, Y, 0.16, sun);
  helmet(s, [0, Y + 0.13, 0.12], 0.35, pale, clay);
  for (const [x, t] of [[0.66, 0.1], [-0.62, -0.1]] as const) s.with({ t: [x, Y, 0.06], r: [0, t, 0] }, () => { s.use(steel).box(0.32, 0.014, 0.22, 0, 0.008, -0.06); s.with({ t: [0, 0.012, 0.05], r: [0.32, 0, 0] }, () => { s.use(mat([0.1, 0.09, 0.09], 0.35, 0.6)).box(0.32, 0.21, 0.01, 0, 0.105, 0); s.use(lit(sun, 0.6)).face([-0.05, 0.08, 0.007], [0.05, 0.08, 0.007], [0.012, 0.135, 0.007]); }); });
  s.use(mat(pale, 0.9)).box(0.2, 0.004, 0.14, 1.12, Y + 0.004, -0.14).box(0.2, 0.004, 0.14, -1.18, Y + 0.004, -0.16);
  // Llantas de competencia con un casco, y el trofeo en su pedestal.
  s.with({ t: [-2, F, 0.55] }, () => { for (let i = 0; i < 2; i++) { s.use({ color: [0.022, 0.022, 0.024], rough: 0.9, layer: 'caucho' }).with({ t: [0, 0.12 + i * 0.235, 0] }, () => { s.lathe([[0.17, -0.1], [0.29, -0.11], [0.32, -0.06], [0.32, 0.06], [0.29, 0.11], [0.17, 0.1]], 22, (a, k) => (k === 2 || k === 3 ? 1 + 0.03 * Math.sign(Math.sin(a * 138)) : 1)); s.use(mat(sun, 0.3, 0.7)).lathe([[0.17, -0.08], [0.17, 0.085], [0.05, 0.03], [0, 0.03]], 16); }); } });
  helmet(s, [-2, F + 0.62, 0.55], 0.5, clay, pale);
  s.use(wood).box(0.4, 0.62, 0.4, 2, F + 0.31, 0.55); s.use(lit(sun, 0.7)).box(0.41, 0.02, 0.41, 2, F + 0.6, 0.55);
  s.use(mat([0.9, 0.55, 0.16], 0.18, 1)).with({ t: [2, F + 0.63, 0.55] }, () => { s.lathe([[0, 0], [0.1, 0], [0.09, 0.04], [0.025, 0.07], [0.022, 0.16], [0.06, 0.2], [0.115, 0.3], [0.13, 0.42], [0.118, 0.42], [0.1, 0.3], [0, 0.22]], 18); s.both((k) => { s.tube([k * 0.12, 0.39, 0], [k * 0.19, 0.35, 0], 0.012, 0.012, 5).tube([k * 0.19, 0.35, 0], [k * 0.17, 0.26, 0], 0.012, 0.012, 5).tube([k * 0.17, 0.26, 0], [k * 0.1, 0.24, 0], 0.012, 0.012, 5); }); });
  // Costados de vidrio, para que se vea el campamento.
  for (const k of [-1, 1]) { s.use(dark).box(0.05, 0.06, D * 2, k * W, F + 0.05, 0).box(0.05, 0.05, D * 2, k * W, 1.5, 0); s.use(glass).box(0.02, 0.92, D * 2 - 0.1, k * W, 1.0, 0); }
  // Celosías con reflectores.
  for (const k of [-1, 1]) { for (const z of [D, -D]) s.use(steel).tube([k * W, F, z], [k * W, R + 0.1, z], 0.045, 0.045, 8); truss(s, [k * W, R + 0.12, -D], [k * W, R + 0.12, D], 8); }
  truss(s, [-W, R + 0.12, D], [W, R + 0.12, D], 13); truss(s, [-W, R + 0.12, 0.1], [W, R + 0.12, 0.1], 13);
  for (const [x, c] of [[-1.5, [1, 0.72, 0.42]], [-0.5, [1, 0.9, 0.74]], [0.5, [1, 0.9, 0.74]], [1.5, [1, 0.72, 0.42]]] as [number, V3][]) lampHead(s, x, R - 0.08, 0.1, 0.5, c);
  // Techo: tres velas, como las dunas del logo.
  const canopy = (x0: number, x1: number, rise: number, c: V3, z: number): void => { const n = 12, P = (u: number, v: number): V3 => [x0 + (x1 - x0) * u, R + 0.26 + rise * Math.sin(Math.PI * u) ** 1.2 * (0.55 + 0.45 * v), -D - 0.35 + (D * 2 + 0.95 + z) * v]; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const [u, U, v, V] = [i / n, (i + 1) / n, j / 4, (j + 1) / 4]; s.use(mat(mix(c, [0.02, 0.01, 0.01], 0.25 * (1 - Math.sin(Math.PI * u))), 0.85)).face(P(u, V), P(U, V), P(U, v), P(u, v)); } };
  canopy(-2.75, 0.55, 0.62, clay, 0); canopy(-0.75, 2.75, 0.95, sun, 0.12); canopy(-1.75, 1.55, 0.42, hex('#8a2f1c'), 0.22);
  // Letrero de afuera, antena y plato.
  s.use(dark).box(1.7, 0.36, 0.08, 0, R + 0.12, D + 0.14); s.use(lit([1, 0.03, 0.02], 1)).with({ t: [-0.68, R + 0.12, D + 0.19] }, () => s.blob(0.07, 5, 10)); write(s, 'EN VIVO', 0.1, R + 0.12, D + 0.19, 1.15, 0.2, lit([1, 0.95, 0.9], 0.7));
  s.use(steel).tube([2.1, R, -1.3], [2.1, R + 3, -1.3], 0.04, 0.02, 6);
  s.with({ t: [-2, R + 0.75, -1.2], r: [-0.8, 0.5, 0] }, () => { s.lathe([[0.02, -0.05], [0.3, 0.02], [0.55, 0.16], [0.7, 0.34], [0.68, 0.36], [0.5, 0.18], [0.02, 0]], 18); s.tube([0, 0, 0], [0, 0.5, 0], 0.02, 0.02, 5); });
  return s.done();
}

/** Las luces del set, medidas desde su centro: la de la mesa y una a cada lado. */
export const SPOTS: { p: V3; c: V3; reach: number }[] = [
  { p: [0, 2.75, 1], c: [1.15, 1, 0.82], reach: 5 },
  { p: [-1.9, 2.2, -0.9], c: [0.6, 0.32, 0.2], reach: 3 },
  { p: [1.9, 2.2, -0.9], c: [0.6, 0.38, 0.22], reach: 3 },
];
