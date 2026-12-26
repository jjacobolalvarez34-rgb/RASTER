// DAKART: quienes narran y quienes cargan la cámara, en dos familias que se intercalan al azar (D-143).
// "Una seña": gente de caricatura, con un rasgo enorme por persona. "Cabeza de señal": aparatos con cara de luces.
// Nada realista. Narra Chucho (1) y comenta Marisol (0).

import type { MeshData, V3 } from './gl.ts';
import { hex, Shape, type Mat3 } from './mesh.ts';

/** 0 callado, 1 hablando, 2 parpadeando. */
export type Face = 0 | 1 | 2;
/** 0 gente de caricatura, 1 aparatos. */
export type Family = 0 | 1;
/** Qué familia le toca a cada quien: sale de la semilla, para que en una sala todos vean lo mismo. */
export function familyOf(seed: number, who: number): Family {
  let h = Math.imul((seed | 0) ^ Math.imul(who + 1, 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) & 1) as Family;
}
/** La cara de este instante: abre y cierra la boca mientras habla, y parpadea de vez en cuando. */
export function faceAt(time: number, who: number, talks: boolean): Face {
  if (talks && Math.sin(time * 19 + who) + Math.sin(time * 31.7) > 0) return 1;
  return (time * 0.27 + who * 0.37) % 1 < 0.035 ? 2 : 0;
}

const clay = hex('#e4572e'), lit = (color: V3, glow: number): Mat3 => ({ color, glow, layer: 'brillo' });
const m3 = (c: V3 | string, rough = 0.85, extra: Partial<Mat3> = {}): Mat3 => ({ color: typeof c === 'string' ? hex(c) : c, rough, ...extra });
/** En la cabina hay luces de estudio: la figura se enciende un poco para que se lea la cara. */
const LAMP = 0.03;
const studio = (s: Shape): Shape => { const v = s.v.bind(s); s.v = (x, y, z, m = s.mat): number => v(x, y, z, m.glow ? m : { ...m, layer: 'brillo', glow: m === skinA || m === skinB ? 0.075 : LAMP }); return s; };
const NIGHT = m3('#1a1210', 0.7), WHITE = m3('#efe8dc', 0.9), CLAY = m3('#e4572e'), SUN = m3('#f5a623'), PALE = m3('#f3ead9'), INK = m3([0.012, 0.012, 0.015], 0.35);
type Warp = (x: number, y: number, z: number) => number;
const ball = (s: Shape, m: Mat3, x: number, y: number, z: number, rx: number, ry = rx, rz = rx, warp?: Warp, n = 10): void => { s.use(m).with({ t: [x, y, z], s: [rx, ry, rz] }, () => s.blob(1, n, n + 6, warp)); };
const line = (s: Shape, m: Mat3, pts: V3[], ra: number, rb = ra, sides = 8): void => { s.use(m); const n = pts.length - 1; for (let i = 0; i < n; i++) { const r = (k: number): number => ra + ((rb - ra) * k) / n; s.tube(pts[i]!, pts[i + 1]!, r(i), r(i + 1), sides); if (i) s.with({ t: pts[i]! }, () => s.blob(r(i), 6, sides)); } };
const hoop = (s: Shape, m: Mat3, x: number, y: number, z: number, r: number, t: number): void => { s.use(m); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.2832, b = ((i + 1) / 14) * 6.2832; s.tube([x + Math.sin(a) * r, y + Math.cos(a) * r, z], [x + Math.sin(b) * r, y + Math.cos(b) * r, z], t, t, 5); } };
const disc = (s: Shape, m: Mat3, x: number, y: number, z: number, r: number, deep = 0.02): void => { s.use(m).tube([x, y, z], [x, y, z + deep], r, r, 18); };
/** Vasija torneada con dibujo: el color sale de la fila y la columna, como un tejido. */
const pot = (s: Shape, prof: [number, number][], paint: (row: number, k: number) => Mat3, flat = 1, N = 28): void => { s.loft(prof.map(([r, y]) => Array.from({ length: N }, (_, i): V3 => { const a = (i / N) * 6.2832; return [Math.sin(a) * r, y, Math.cos(a) * r * flat]; })), true, paint); };
/** Contorno suave entre puntos de control, para tener filas finas. */
const fine = (c: [number, number][], n: number): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const u = (i / n) * (c.length - 1), k = Math.min(c.length - 2, Math.floor(u)), f = u - k, p = (q: number): [number, number] => c[Math.max(0, Math.min(c.length - 1, q))]!; const cr = (j: 0 | 1): number => { const [a, b, d, e] = [p(k - 1)[j], p(k)[j], p(k + 1)[j], p(k + 2)[j]]; return b + 0.5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a))); }; return [Math.max(0, cr(0)), cr(1)]; });
const boom = (s: Shape, x: number, y: number, z0: number, z1: number): void => { line(s, INK, [[x * 2.2, y + 0.04, 0], [x, y - 0.02, z0], [0.03, y - 0.03, z1]], 0.009); ball(s, INK, 0.02, y - 0.03, z1, 0.024); };
const cans = (s: Shape, x: number, y: number, r: number, c: Mat3 = CLAY): void => { for (const k of [-1, 1]) { s.use(NIGHT).tube([k * x, y, 0], [k * (x + 0.05), y, 0], r, r * 0.92, 14); s.use({ ...c, glow: 0.5, layer: 'brillo' }).tube([k * (x + 0.05), y, 0], [k * (x + 0.058), y, 0], r * 0.55, r * 0.5, 12); } };
/** Cámara de televisión, con el lente hacia +z y el centro en el origen. */
const tvCam = (s: Shape, k: number, body: Mat3, trim: Mat3): void => { s.with({ s: k }, () => {
  s.use(body).box(0.26, 0.3, 0.62, 0, 0, 0); s.use(trim).box(0.268, 0.06, 0.63, 0, -0.05, 0);
  s.use(INK).tube([0, 0.02, 0.3], [0, 0.02, 0.5], 0.11, 0.13, 16).tube([0, 0.02, 0.5], [0, 0.02, 0.62], 0.16, 0.18, 16);
  disc(s, m3([0.02, 0.03, 0.05], 0.12), 0, 0.02, 0.612, 0.15, 0.01); disc(s, m3([0.03, 0.12, 0.16], 0.1), 0, 0.02, 0.616, 0.105, 0.01); disc(s, m3([0.005, 0.006, 0.01], 0.1), 0, 0.02, 0.62, 0.062, 0.01); disc(s, WHITE, -0.05, 0.075, 0.626, 0.022, 0.006); disc(s, WHITE, -0.022, 0.045, 0.626, 0.01, 0.006); hoop(s, { ...trim, glow: 0.25 }, 0, 0.02, 0.625, 0.168, 0.012);
  s.use(INK).box(0.07, 0.09, 0.2, -0.17, 0.1, 0.05); s.use({ color: [1, 0.04, 0.03], glow: 1, layer: 'brillo' }).box(0.07, 0.05, 0.04, 0, 0.185, 0.26);
  ball(s, m3([0.05, 0.048, 0.05], 1), 0, 0.27, 0.12, 0.058, 0.058, 0.24, undefined, 12); for (let i = 0; i < 3; i++) hoop(s, trim, 0, 0.27, 0.0 + i * 0.12, 0.057, 0.006); s.use(INK).tube([0, 0.15, 0.1], [0, 0.22, 0.1], 0.015, 0.015, 5);
}); };
const legs = (s: Shape, m: Mat3, shoe: Mat3, w: number, hip: number, r: number): void => { for (const k of [-1, 1]) { s.use(m).tube([k * w * 0.8, hip, 0], [k * w, 0.08, 0], r, r * 0.8, 10); ball(s, shoe, k * w, 0.06, 0.05, r * 1.15, 0.07, r * 1.8); } };
const sticks = (s: Shape, top: V3, spread: number, m: Mat3, band: Mat3): void => { for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.2832 + 0.5, e: V3 = [top[0] + Math.sin(a) * spread, 0, top[2] + Math.cos(a) * spread], q = (u: number): V3 => [top[0] + (e[0] - top[0]) * u, top[1] * (1 - u), top[2] + (e[2] - top[2]) * u]; s.use(m).tube(top, e, 0.03, 0.022, 7); s.use(band).tube(q(0.55), q(0.66), 0.036, 0.034, 7); } };

const MOUTH = m3([0.09, 0.012, 0.012], 0.7), TONGUE = m3([0.62, 0.13, 0.11], 0.6), LIPS = m3([0.6, 0.03, 0.04], 0.4);

// ── Una seña ──
const skinA = m3([0.56, 0.29, 0.17], 0.75), skinB = m3([0.42, 0.19, 0.1], 0.75);
function hatA(s: Shape, y: number, k = 1): void {
  s.with({ t: [0, y, -0.01], r: [-0.12, 0, 0], s: k }, () => {
    const rim: [number, number][] = [[0.17, 0.03], [0.23, 0.0], [0.27, -0.008], [0.31, -0.008], [0.35, 0.0], [0.39, 0.018], [0.42, 0.045]];
    s.loft(rim.map(([r, h]) => Array.from({ length: 28 }, (_, i): V3 => { const a = (i / 28) * 6.2832; return [Math.sin(a) * r, h + 0.05 * (Math.sin(a) ** 2) * (r / 0.42), Math.cos(a) * r]; })), true, (r) => (r % 2 ? INK : PALE));
    s.loft(rim.slice().reverse().map(([r, h]) => Array.from({ length: 28 }, (_, i): V3 => { const a = (i / 28) * 6.2832; return [Math.sin(a) * r, h - 0.008 + 0.05 * (Math.sin(a) ** 2) * (r / 0.42), Math.cos(a) * r]; })), true, () => PALE);
    pot(s, [[0.19, 0], [0.195, 0.04], [0.19, 0.08], [0.185, 0.12], [0.17, 0.17], [0.12, 0.2], [0, 0.18]], (r) => (r === 1 || r === 3 ? INK : PALE));
  });
}
function hostA(n: number, face: Face): MeshData {
  const s = studio(new Shape());
  if (n) { // Chucho: bigote y sombrero
    pot(s, fine([[0.28, -0.08], [0.39, 0.1], [0.37, 0.3], [0.23, 0.47], [0.1, 0.53]], 10), (_r, k) => (k === 25 || k === 2 || k === 22 || k === 5 ? CLAY : PALE), 0.8);
    ball(s, CLAY, 0, 0.52, 0.02, 0.19, 0.07, 0.17); s.use(CLAY).box(0.12, 0.13, 0.03, 0.02, 0.43, 0.2, [0.3, 1]);
    ball(s, skinA, 0, 0.75, 0.02, 0.215, 0.2, 0.2); ball(s, m3([0.62, 0.24, 0.15], 0.6), 0, 0.76, 0.23, 0.066, 0.058, 0.06);
    for (const k of [-1, 1]) { line(s, WHITE, [[0, 0.7, 0.225], [k * 0.12, 0.665, 0.215], [k * 0.23, 0.68, 0.14], [k * 0.29, 0.76, 0.1]], 0.062, 0.008, 9); ball(s, INK, k * 0.085, 0.815, 0.195, 0.024, face === 2 ? 0.005 : 0.03, 0.02); line(s, WHITE, [[k * 0.035, 0.865, 0.2], [k * 0.14, 0.885, 0.165]], 0.026, 0.016); }
    if (face === 1) { ball(s, MOUTH, 0, 0.632, 0.178, 0.075, 0.05, 0.035); ball(s, TONGUE, 0, 0.608, 0.2, 0.04, 0.018, 0.02); }
    hatA(s, 0.89); cans(s, 0.19, 0.76, 0.085);
    for (const k of [-1, 1]) { line(s, PALE, [[k * 0.27, 0.4, 0], [k * 0.43, 0.2, 0.12], [k * 0.4, k < 0 ? 0.42 : 0.23, 0.36]], 0.085, 0.06); ball(s, skinA, k * 0.4, k < 0 ? 0.5 : 0.23, k < 0 ? 0.4 : 0.44, 0.075); }
  } else { // Marisol: pelo y gafas
    s.use(CLAY).box(0.27, 0.56, 0.22, 0, 0.22, 0, [1.95, 1.1]); s.use(NIGHT).box(0.12, 0.34, 0.03, 0, 0.36, 0.115, [1.6, 1]);
    line(s, skinB, [[0, 0.48, 0], [0, 0.72, 0.02]], 0.058, 0.05);
    ball(s, skinB, 0, 0.85, 0.05, 0.135, 0.18, 0.14);
    ball(s, m3([0.06, 0.02, 0.07], 0.55), 0, 0.97, -0.06, 0.32, 0.25, 0.24, (x, y, z) => (z > 0.55 && y < -0.1 ? 0.72 : 1) * (1 + 0.06 * Math.sin(x * 9) * Math.cos(y * 7 + 1)), 16);
    for (const k of [-1, 1]) ball(s, m3([0.06, 0.02, 0.07], 0.55), k * 0.23, 0.83, -0.04, 0.13, 0.18, 0.14);
    ball(s, SUN, 0.1, 1.09, 0.1, 0.12, 0.09, 0.1);
    for (const k of [-1, 1]) { disc(s, SUN, k * 0.088, 0.88, 0.165, 0.092, 0.025); disc(s, m3([0.02, 0.012, 0.02], 0.08, { metal: 0.3 }), k * 0.088, 0.88, 0.186, 0.07, 0.012); s.use(WHITE).box(0.035, 0.012, 0.004, k * 0.088 - 0.02, 0.915, 0.2); hoop(s, { ...SUN, metal: 0.4, rough: 0.3 }, k * 0.17, 0.66, 0.07, 0.065, 0.012); }
    if (face === 1) { ball(s, LIPS, 0, 0.745, 0.165, 0.05, 0.043, 0.02); ball(s, MOUTH, 0, 0.745, 0.177, 0.034, 0.028, 0.013); } else ball(s, LIPS, 0, 0.752, 0.17, 0.045, 0.02, 0.02); boom(s, 0.09, 0.75, 0.16, 0.24);
    line(s, CLAY, [[0.26, 0.46, 0], [0.36, 0.2, 0.1], [0.14, 0.19, 0.42]], 0.062, 0.045); ball(s, skinB, 0.12, 0.2, 0.46, 0.05);
    line(s, CLAY, [[-0.26, 0.46, 0], [-0.4, 0.24, 0.14], [-0.35, 0.5, 0.32]], 0.062, 0.045); ball(s, skinB, -0.35, 0.56, 0.35, 0.05); line(s, skinB, [[-0.35, 0.58, 0.35], [-0.34, 0.68, 0.37]], 0.017, 0.014);
  }
  return s.done();
}
function crewA(n: number): MeshData {
  const s = new Shape(), vest = n ? CLAY : SUN, sleeve = n ? SUN : CLAY, pouch = m3(n ? '#a83c1c' : '#c98310');
  legs(s, m3('#5a4a34'), NIGHT, 0.17, 0.5, 0.1);
  ball(s, vest, 0, 0.86, 0, 0.37, 0.42, 0.34, undefined, 14); s.use(sleeve); for (let i = 0; i < 9; i++) { const u = -0.8 + i * 0.2, q = (v: number): V3 => [0, 0.86 + 0.42 * v, 0.345 * Math.sqrt(Math.max(0.02, 1 - v * v))]; const [a, b] = [q(u), q(Math.min(0.98, u + 0.2))]; s.face([-0.045, a[1], a[2] + 0.006], [0.045, a[1], a[2] + 0.006], [0.045, b[1], b[2] + 0.006], [-0.045, b[1], b[2] + 0.006]); }
  for (const k of [-1, 1]) { s.use(pouch).with({ t: [k * 0.2, 0.74, 0.295], r: [0, k * 0.55, 0] }, () => { s.box(0.17, 0.16, 0.07); s.use(PALE).box(0.18, 0.035, 0.08, 0, 0.07, 0); }); }
  s.use(NIGHT).box(0.4, 0.46, 0.2, 0, 0.95, -0.38); line(s, INK, [[-0.14, 1.15, -0.4], [-0.2, 1.95, -0.45]], 0.012, 0.006); ball(s, { ...CLAY, glow: 0.8, layer: 'brillo' }, -0.2, 1.97, -0.45, 0.03);
  ball(s, skinA, -0.06, 1.36, 0.03, 0.19, 0.18, 0.18); ball(s, PALE, -0.06, 1.3, 0.05, 0.2, 0.13, 0.19); s.use(PALE).box(0.2, 0.16, 0.03, -0.06, 1.18, 0.2, [1, 1]);
  ball(s, INK, -0.14, 1.41, 0.185, 0.028, 0.034, 0.02); ball(s, INK, -0.0, 1.41, 0.19, 0.028, 0.034, 0.02); line(s, INK, [[-0.21, 1.475, 0.15], [-0.09, 1.47, 0.2]], 0.016); s.use(PALE).box(0.06, 0.1, 0.05, -0.14, 1.12, 0.3);
  ball(s, CLAY, -0.06, 1.44, 0, 0.2, 0.15, 0.2, (_x, y) => (y < -0.1 ? 0.7 : 1)); s.use(CLAY).box(0.2, 0.025, 0.16, -0.06, 1.47, -0.24);
  s.with({ t: [0.27, 1.5, 0.02] }, () => tvCam(s, 1.12, NIGHT, CLAY));
  line(s, sleeve, [[0.3, 1.1, 0], [0.5, 1.0, 0.2], [0.33, 1.3, 0.5]], 0.09, 0.06); ball(s, skinA, 0.3, 1.34, 0.52, 0.075);
  line(s, sleeve, [[-0.31, 1.08, 0], [-0.47, 0.86, 0.16], [-0.3, 1.02, 0.36]], 0.09, 0.06); ball(s, skinA, -0.27, 1.06, 0.4, 0.075);
  return s.done();
}

// ── Cabeza de señal ──
/** Las caras en luces, una por gesto: callado, hablando y parpadeando. */
const CHUCHO: Record<Face, string[]> = {
  0: ['..###.....###..', '...............', '...##.....##...', '...##.....##...', '...............', '...####.####...', '.#############.', '.##..#####..##.', '......###......'],
  1: ['..###.....###..', '...##.....##...', '...##.....##...', '...............', '...####.####...', '.#############.', '.##.#######.##.', '.....#...#.....', '......###......'],
  2: ['...............', '..###.....###..', '...............', '..####...####..', '...............', '...####.####...', '.#############.', '.##..#####..##.', '......###......'],
};
const MARISOL: Record<Face, string[]> = {
  0: ['..##.....##..', '#####...#####', '.#..#...#..#.', '.............', '.............', '..#.......#..', '..##.....##..', '...#######...', '....#####....'],
  1: ['..##.....##..', '#####...#####', '.#..#...#..#.', '.............', '..#########..', '..#.......#..', '..##.....##..', '...#######...', '....#####....'],
  2: ['.............', '#####...#####', '.............', '.............', '.............', '..#.......#..', '..##.....##..', '...#######...', '....#####....'],
};
const dots = (s: Shape, rows: string[], y: number, z: number, q: number, c: V3): void => { const w = rows[0]!.length; s.use(lit(c, 0.95)); rows.forEach((l, j) => [...l].forEach((k, i) => { if (k === '#') s.box(q * 0.84, q * 0.84, 0.006, (i - (w - 1) / 2) * q, y + ((rows.length - 1) / 2 - j) * q, z); })); };
function hostB(n: number, face: Face): MeshData {
  const s = studio(new Shape());
  if (n) {
    s.use(SUN).box(0.5, 0.56, 0.27, 0, 0.23, 0, [1.12, 0.9]); s.use(PALE).box(0.15, 0.3, 0.02, 0, 0.36, 0.13, [1.7, 1]); s.use(CLAY).box(0.05, 0.27, 0.02, 0, 0.33, 0.148, [1.5, 1]);
    line(s, NIGHT, [[0, 0.5, 0], [0, 0.63, 0]], 0.06);
    s.use(PALE).box(0.6, 0.46, 0.34, 0, 0.86, 0, [0.96, 0.92]).box(0.4, 0.32, 0.12, 0, 0.86, -0.2, [0.9, 0.9]); s.use(INK).box(0.47, 0.37, 0.02, -0.035, 0.86, 0.167);
    dots(s, CHUCHO[face], 0.865, 0.182, 0.0305, [1, 0.62, 0.12]);
    disc(s, CLAY, 0.24, 0.97, 0.155, 0.028, 0.03); disc(s, NIGHT, 0.24, 0.89, 0.155, 0.022, 0.03); s.use(NIGHT); for (let i = 0; i < 4; i++) s.box(0.055, 0.01, 0.01, 0.24, 0.8 - i * 0.026, 0.166);
    for (const k of [-1, 1]) { line(s, m3([0.5, 0.5, 0.52], 0.3, { metal: 1 }), [[k * 0.03, 1.08, -0.04], [k * 0.22, 1.27, -0.06]], 0.011, 0.007); ball(s, lit(clay, 0.9), k * 0.22, 1.28, -0.06, 0.026); }
    line(s, SUN, [[0.29, 0.45, 0], [0.42, 0.2, 0.1], [0.2, 0.19, 0.42]], 0.075, 0.06); ball(s, PALE, 0.17, 0.2, 0.46, 0.06);
    line(s, SUN, [[-0.29, 0.45, 0], [-0.45, 0.25, 0.12], [-0.42, 0.52, 0.3]], 0.075, 0.06); ball(s, PALE, -0.42, 0.59, 0.33, 0.06);
  } else {
    s.use(CLAY).box(0.3, 0.56, 0.22, 0, 0.23, 0, [1.75, 1.05]); s.use(NIGHT).box(0.1, 0.34, 0.02, 0, 0.36, 0.115, [2, 1]);
    line(s, NIGHT, [[0, 0.5, 0], [0, 0.68, 0]], 0.04);
    s.use(CLAY).tube([0, 0.96, -0.07], [0, 0.96, 0.09], 0.29, 0.29, 26); disc(s, INK, 0, 0.96, 0.085, 0.25, 0.02); hoop(s, SUN, 0, 0.96, 0.1, 0.262, 0.014);
    dots(s, MARISOL[face], 0.955, 0.11, 0.0315, [1, 0.3, 0.22]);
    cans(s, 0.28, 0.96, 0.1, SUN); for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * 1.1; line(s, SUN, [[Math.sin(a) * 0.29, 0.96 + Math.cos(a) * 0.29, 0], [Math.sin(a) * 0.38, 0.96 + Math.cos(a) * 0.38, 0]], 0.018, 0.005); }
    line(s, CLAY, [[0.25, 0.46, 0], [0.36, 0.2, 0.1], [0.14, 0.19, 0.42]], 0.062, 0.045); ball(s, NIGHT, 0.12, 0.2, 0.46, 0.05);
    line(s, CLAY, [[-0.25, 0.46, 0], [-0.36, 0.2, 0.1], [-0.14, 0.19, 0.42]], 0.062, 0.045); ball(s, NIGHT, -0.12, 0.2, 0.46, 0.05);
  }
  return s.done();
}
function crewB(n: number): MeshData {
  const s = new Shape(), suit = n ? CLAY : SUN, pouch = m3(n ? '#a83c1c' : '#c98310');
  sticks(s, [0, 0.95, 0], 0.46, NIGHT, CLAY); ball(s, suit, 0, 1.04, 0, 0.19, 0.2, 0.17); s.use(pouch).box(0.1, 0.11, 0.05, 0.09, 1.0, 0.15).box(0.1, 0.11, 0.05, -0.09, 1.0, 0.15); line(s, NIGHT, [[0, 1.2, 0], [0, 1.36, 0]], 0.05);
  s.with({ t: [0, 1.56, 0] }, () => tvCam(s, 1.45, PALE, n ? SUN : CLAY));
  s.use(n ? SUN : CLAY).with({ t: [0, 1.84, 0.76], r: [0.35, 0, 0] }, () => s.box(0.52, 0.03, 0.3)); // la visera hace de ceja
  line(s, suit, [[0.16, 1.12, 0], [0.42, 1.0, 0.08], [0.4, 1.32, 0.3]], 0.05, 0.04); ball(s, PALE, 0.4, 1.38, 0.33, 0.055);
  line(s, suit, [[-0.16, 1.12, 0], [-0.4, 0.95, 0.02], [-0.3, 0.72, 0.12]], 0.05, 0.04); ball(s, PALE, -0.29, 0.67, 0.14, 0.055);
  line(s, INK, [[0, 1.45, -0.42], [0.02, 1.1, -0.6], [0.1, 0.4, -0.5], [0.25, 0.03, -0.75]], 0.02, 0.014);
  return s.done();
}

/** Quien narra (1 Chucho, 0 Marisol), sentado, con la cadera en el origen y mirando hacia +z. */
export const hostModel = (n: number, family: Family, face: Face = 0): MeshData => (family ? hostB : hostA)(n, face);
/** Quien carga la cámara, con los pies en el origen y el lente hacia +z. `n` cambia los colores. */
export const crewModel = (n: number, family: Family): MeshData => (family ? crewB : crewA)(n);
