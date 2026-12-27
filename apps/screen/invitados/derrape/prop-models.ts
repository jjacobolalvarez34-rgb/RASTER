// DAKART: lo que hay al borde de la vía y lo que se mueve en ella. Todo hecho con código. Cada cosa
// tiene dos versiones: cercana y lejana (menos lados), para que lo de lejos no cueste.

import type { HazardKind, PropKind } from '../../../../packages/games/derrape/maps.ts';
import { fbm, noise, rng } from '../../../../packages/games/derrape/util.ts';
import type { MeshData, V3 } from './gl.ts';
import { hex, Shape, type Mat3 } from './mesh.ts';
import type { Mood } from './moods.ts';
import { tree } from './trees.ts';

const STEEL: Mat3 = { color: [0.3, 0.3, 0.32], rough: 0.4, metal: 0.9, layer: 'oxido' };
const RUST: Mat3 = { color: [0.28, 0.12, 0.05], rough: 0.8, metal: 0.3, layer: 'oxido' };
const DARK: Mat3 = { color: [0.02, 0.02, 0.022], rough: 0.7, layer: 'caucho' };
const BARK: Mat3 = { color: hex('#5a4330'), rough: 0.9, layer: 'corteza' };
const CONCRETE: Mat3 = { color: hex('#77756f'), rough: 0.85, layer: 'concreto' };
const lamp = (c: V3, glow = 0.6): Mat3 => ({ color: c, glow, layer: 'brillo' });
const scaled = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k];

/** Hoja larga que se dobla: palmas y helechos. */
function frond(s: Shape, len: number, wide: number, lift: number, droop: number, parts: number, m: Mat3): void {
  s.use(m);
  const rows: V3[][] = [];
  for (let i = 0; i <= parts; i++) {
    const t = i / parts, w = wide * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) * 0.5 + 0.01, y = lift * t - droop * t * t, z = len * t * (1 - 0.15 * t);
    rows.push([[w, y - w * 0.35, z], [0, y, z], [-w, y - w * 0.35, z]]);
  }
  s.loft(rows);
}
function rock(s: Shape, r: number, seed: number, rows: number, sides: number, m: Mat3, squash: V3 = [1, 0.8, 1]): void {
  s.use(m).with({ s: squash }, () => s.blob(r, rows, sides, (x, y, z) => 0.78 + 0.42 * (fbm(x * 1.4 + z * 0.7, y * 1.4 - z, seed, 3) + 0.35)));
}

/** De algunas cosas hay varios modelos. Los cortes dicen cuánto sale cada uno: el primero va de 0 al primer corte. */
const FORMS: Partial<Record<PropKind, number[]>> = { edificio: [1 / 3, 2 / 3], pino: [0.5], pinonevado: [0.5], roble: [0.6, 0.87], casa: [0.4, 0.62, 0.82] };
export const formOf = (p: { kind: PropKind; tint: number }): number => (FORMS[p.kind] ?? []).filter((cut) => p.tint >= cut).length;

const BRICKS = ['#a4512f', '#b5714a', '#8c3f2c'].map(hex);
/** Los edificios de la ciudad. Todo cae en la cuadrícula de las ventanas: 2,4 m a lo ancho y pisos de 3 m desde los 4 m. */
function building(s: Shape, form: number, far: boolean, r: () => number): void {
  const top: Mat3 = { color: hex('#4a463f'), rough: 0.9, layer: 'concreto' }, trim: Mat3 = { color: hex('#8a8172'), rough: 0.85, layer: 'concreto' };
  const brick = (c: V3): Mat3 => ({ color: c, rough: 0.85, glow: 0.5, layer: 'fachada' }), glass: Mat3 = { color: hex('#2b2c36'), rough: 0.5, glow: 0.5, layer: 'ventana' };
  const floor = (n: number): number => 4 + n * 3;
  s.shade = (_x, y) => Math.min(1, 0.5 + Math.max(0, y) * 0.08);
  /** Un cuerpo entre dos pisos, con su remate. */
  const body = (m: Mat3, w: number, d: number, x: number, z: number, from: number, to: number): void => {
    s.use(m).box(w, floor(to) - floor(from), d, x, (floor(to) + floor(from)) / 2, z);
    s.use(trim).box(w + 0.5, 0.35, d + 0.5, x, floor(to) + 0.1, z);
    if (!far) s.use(top).box(w + 0.1, 0.9, 0.2, x, floor(to) + 0.6, z + d / 2 - 0.1).box(w + 0.1, 0.9, 0.2, x, floor(to) + 0.6, z - d / 2 + 0.1).box(0.2, 0.9, d - 0.2, x + w / 2 - 0.05, floor(to) + 0.6, z).box(0.2, 0.9, d - 0.2, x - w / 2 + 0.05, floor(to) + 0.6, z);
  };
  /** Lo mismo en las cuatro caras; `out` crece hacia la calle. */
  const sides = (draw: () => void): void => { for (let i = 0; i < 4; i++) s.with({ r: [0, (i * Math.PI) / 2, 0] }, draw); };
  const wall = (w: number, h: number, x: number, y: number, z: number): void => { s.face([x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]); };
  // El primer piso: vitrinas, toldos y puerta.
  s.use(top).box(12, 5, 12, 0, 1.5, 0);
  s.use(trim).box(12.5, 0.35, 12.5, 0, 3.95, 0);
  const shop = [hex('#ffb060'), hex('#ffd9a0'), hex('#9fd8ff')][form]!, awn = [hex('#e4572e'), hex('#f5a623'), hex('#2f7a6a')][form]!;
  if (far) sides(() => { s.use(lamp(shop, 0.12)).face([-5, 0.4, 6.03], [5, 0.4, 6.03], [5, 2.6, 6.03], [-5, 2.6, 6.03]); });
  else sides(() => {
    for (const x of [-3.9, 0, 3.9]) {
      s.use(lamp(shop, 0.09 + r() * 0.1)); wall(2.9, 2.1, x, 1.5, 6.03);
      // Marcos planos: a la velocidad del carro nadie les ve el canto.
      s.use(DARK); wall(3.1, 0.14, x, 0.42, 6.07); wall(0.1, 2.2, x, 1.5, 6.07); wall(0.12, 2.2, x - 1.5, 1.5, 6.07); wall(0.12, 2.2, x + 1.5, 1.5, 6.07);
      s.use({ color: awn, rough: 0.8 }).face([x - 1.7, 2.75, 6.05], [x - 1.7, 2.3, 7.1], [x + 1.7, 2.3, 7.1], [x + 1.7, 2.75, 6.05]).face([x - 1.7, 2.08, 7.1], [x + 1.7, 2.08, 7.1], [x + 1.7, 2.3, 7.1], [x - 1.7, 2.3, 7.1]).face([x - 1.7, 2.3, 7.1], [x - 1.7, 2.75, 6.05], [x + 1.7, 2.75, 6.05], [x + 1.7, 2.3, 7.1]);
    }
  });
  const tank = (y: number): void => { s.use(DARK).lathe([[0.95, y], [1, y + 1.5], [0.75, y + 1.9], [0.01, y + 2]], 9); };
  if (form === 0) {
    // Bloque de ladrillo con balcones y cornisas.
    body(brick(BRICKS[0]!), 12, 12, 0, 0, 0, 7);
    body(brick(BRICKS[1]!), 7.2, 7.2, 0, 0, 7, 9);
    if (far) return;
    sides(() => {
      s.use(trim).box(0.5, 21, 0.3, -5.9, floor(3.5), 6.08).box(12.3, 0.28, 0.3, 0, floor(2), 6.1).box(12.3, 0.28, 0.3, 0, floor(5), 6.1);
      for (const k of [1, 3]) for (let n = 0; n < 7; n++) {
        const x = -4.8 + k * 2.4, y = floor(n) + 0.42;
        const a = x - 1.05, b = x + 1.05, z = 7, top = y + 0.95;
        s.use(trim).face([a, y, 6], [a, y, z], [b, y, z], [b, y, 6]).face([a, y - 0.18, 6], [b, y - 0.18, 6], [b, y - 0.18, z], [a, y - 0.18, z]); wall(2.1, 0.18, x, y - 0.09, z);
        // La baranda: dos barras y los lados, por dentro y por fuera.
        s.use(DARK); wall(2.1, 0.07, x, top, z); wall(2.1, 0.05, x, y + 0.5, z); for (let i = 0; i < 5; i++) wall(0.045, 0.9, a + 0.05 + i * 0.5, y + 0.5, z);
        s.face([b, top - 0.06, z], [b, top - 0.06, 6], [b, top, 6], [b, top, z]).face([a, top - 0.06, 6], [a, top - 0.06, z], [a, top, z], [a, top, 6]);
        if (r() < 0.3) s.use({ color: hex('#3f6a2c'), rough: 0.6, layer: 'hoja' }).with({ t: [x + 0.6 - r() * 1.2, y + 0.45, 6.75], s: [1, 0.8, 0.6] }, () => s.blob(0.38, 3, 5, (a, b, c) => 0.8 + 0.4 * noise(a * 3, b * 3 + c * 3, 5)));
      }
    });
    tank(floor(9));
    s.use(STEEL).tube([2.4, floor(9), 1], [2.4, floor(9) + 5, 1], 0.06, 0.03, 5).tube([1.6, floor(9) + 4, 1], [3.2, floor(9) + 4, 1], 0.03, 0.03, 4).tube([1.9, floor(9) + 3.4, 1], [2.9, floor(9) + 3.4, 1], 0.03, 0.03, 4);
  } else if (form === 1) {
    // Torre de vidrio, con aletas y corona.
    body(glass, 12, 12, 0, 0, 0, 8);
    body(glass, 7.2, 7.2, 0, 0, 8, 12);
    s.use(lamp(hex('#26c6ff'), 0.42)).box(7.8, 0.12, 0.12, 0, floor(12) + 0.35, 3.85).box(7.8, 0.12, 0.12, 0, floor(12) + 0.35, -3.85).box(0.12, 0.12, 7.8, 3.85, floor(12) + 0.35, 0).box(0.12, 0.12, 7.8, -3.85, floor(12) + 0.35, 0);
    s.use(lamp(hex('#ff2d8a'), 0.42)).box(0.14, 21, 0.14, -6.15, 15, 6.15);
    if (far) return;
    sides(() => { for (let k = 0; k <= 5; k++) s.use(STEEL).box(0.12, 24, 0.42, -6 + k * 2.4, 16, 6.15); s.use(STEEL).box(12.4, 0.16, 0.3, 0, floor(4), 6.12); });
    s.use(STEEL).tube([1, floor(12), 0], [1, floor(12) + 9, 0], 0.12, 0.04, 5);
    s.use(lamp([1, 0.06, 0.04], 0.6)).box(0.3, 0.3, 0.3, 1, floor(12) + 9, 0);
    s.use(top).box(2.4, 1.6, 3, 4.4, floor(8) + 0.9, 3).box(1.6, 1.4, 1.6, -4.6, floor(8) + 0.9, -3);
  } else {
    // Ladrillo escalonado, con jardines en las terrazas.
    const c = brick(BRICKS[2]!);
    body(c, 12, 12, 0, 0, 0, 3);
    body(c, 9.6, 9.6, 1.2, 1.2, 3, 6);
    body(c, 7.2, 7.2, 2.4, 2.4, 6, 9);
    body(c, 4.8, 4.8, 3.6, 3.6, 9, 11);
    const leaf: Mat3 = { color: hex('#4a7a34'), rough: 0.6, layer: 'hoja' };
    for (const [n, edge, wide] of [[3, -6, 12], [6, -3.6, 9.6], [9, -1.2, 7.2]] as const) {
      const y = floor(n) + 0.7;
      if (far) { s.use(leaf).box(wide - 1, 0.9, 0.8, edge + wide / 2, y, edge + 0.8).box(0.8, 0.9, wide - 1, edge + 0.8, y, edge + wide / 2); continue; }
      for (let i = 0; i < wide / 1.7 - 1; i++) for (const flip of [0, 1]) { const a = edge + 1 + i * 1.7, b = edge + 0.75, k = 0.55 + r() * 0.4; s.use(leaf).with({ t: flip ? [a, y, b] : [b, y, a], s: [1, 0.9 + r() * 0.8, 1] }, () => s.blob(k, 3, 5, (x, q, z) => 0.75 + 0.5 * noise(x * 3 + i, q * 3 + z * 3, 7))); }
    }
    if (!far) { s.with({ t: [3.6, 0, 3.6] }, () => tank(floor(11))); s.use(lamp([1, 0.62, 0.25], 0.3)); for (const [n, e] of [[3, -5.6], [6, -3.2], [9, -0.8]] as const) for (let i = 0; i < 3; i++) s.box(0.14, 0.14, 0.14, e + 1.2 + i * 2.6, floor(n) + 1.25, e).box(0.14, 0.14, 0.14, e, floor(n) + 1.25, e + 1.2 + i * 2.6); }
  }
}

export function propModel(kind: PropKind, far: boolean, mood: Mood, down = false, form = 0): MeshData {
  const s = new Shape(), r = rng(kind.length * 977 + kind.charCodeAt(0)), leaf: Mat3 = { color: mood.leaf, rough: 0.8, layer: 'hoja' };
  const stone: Mat3 = { color: mood.land.steep, rough: 0.88, layer: 'roca' };
  // La base se oscurece: parece apoyada en el piso.
  s.shade = (_x, y) => Math.min(1, 0.45 + Math.max(0, y) * 0.6);
  switch (kind) {
    case 'pino':
    case 'pinonevado':
    case 'roble':
    case 'palma':
    case 'frailejon':
      // La única tierra con agua y sin nada en el aire es la costa: ahí la palma es de coco.
      tree(s, kind, far, form, !!mood.water && !mood.rain, mood.crown);
      break;
    case 'cactus': {
      const m: Mat3 = { color: hex('#4f6b34'), rough: 0.8, layer: 'hoja' }, sides = far ? 5 : 10, rib = (a: number): number => 1 + 0.1 * Math.cos(a * Math.PI * 2 * 5);
      s.use(m).lathe([[0.3, -0.3], [0.33, 0.6], [0.32, 2.6], [0.2, 3.05], [0.01, 3.2]], sides, rib);
      s.both((k) => { s.tube([k * 0.25, 1.2 + k * 0.2, 0], [k * 0.95, 1.4 + k * 0.2, 0], 0.17, 0.17, sides).tube([k * 0.95, 1.3 + k * 0.2, 0], [k * 0.95, 2.4 + k * 0.3, 0], 0.18, 0.12, sides); });
      break;
    }
    case 'arbusto':
      s.with({ s: [1.1, 0.75, 1.1], t: [0, 0.3, 0] }, () => s.use(leaf).blob(0.8, far ? 3 : 6, far ? 5 : 9, (x, y, z) => 0.75 + 0.6 * noise(x * 3.2, y * 3 + z * 3.4, 5)));
      break;
    case 'helecho':
      s.shade = (_x, y) => Math.min(1, 0.4 + Math.max(0, y) * 1.2);
      for (let i = 0; i < (far ? 4 : 9); i++) s.with({ r: [0, i * 2.4, 0] }, () => frond(s, 1.1 + (i % 3) * 0.25, 0.34, 0.95, 0.9 + (i % 2) * 0.3, far ? 2 : 5, leaf));
      break;
    case 'piedra':
      s.with({ t: [0, 0.2, 0] }, () => rock(s, 1, 4, far ? 4 : 9, far ? 6 : 13, stone));
      break;
    case 'pilar': {
      const sides = far ? 7 : 15, rows = far ? 6 : 16;
      s.shade = (_x, y) => Math.min(1, 0.55 + Math.max(0, y) * 0.05);
      s.use(stone).lathe(Array.from({ length: rows + 1 }, (_, i): [number, number] => { const t = i / rows; return [i === rows ? 0.05 : 3.3 - t * 1.4 + 0.45 * noise(t * 9, 2, 8) + (t > 0.82 ? 0.7 - (t - 0.82) * 5 : 0), -1.5 + t * 17]; }), sides, (a, k) => 1 + 0.22 * noise(Math.sin(a * 6.283) * 2 + k * 0.12, Math.cos(a * 6.283) * 2, 21));
      break;
    }
    case 'tronco':
      s.with({ r: [Math.PI / 2, 0, 0], t: [0, 0.42, 0] }, () => { s.use(BARK).lathe([[0.02, -2.2], [0.44, -2.2], [0.48, 0], [0.4, 2.2], [0.02, 2.2]], far ? 6 : 12, (a) => 1 + 0.08 * Math.sin(a * 40)); });
      if (!far) { s.use(BARK).tube([0.3, 0.6, 0.4], [0.9, 1.3, 0.7], 0.12, 0.05, 6).tube([-0.3, 0.5, -0.9], [-0.8, 1.1, -1.2], 0.1, 0.04, 6); s.with({ s: [1, 0.35, 2.6], t: [0, 0.72, 0] }, () => s.use(leaf).blob(0.42, 5, 8)); }
      break;
    case 'edificio': building(s, form, far, r); break;
    case 'farol':
      s.use(STEEL).tube([0, -0.4, 0], [0, 7, 0], 0.1, 0.07, far ? 4 : 8).tube([0, 7, 0], [-2.1, 7.4, 0], 0.06, 0.05, far ? 4 : 6);
      s.use(CONCRETE).box(0.5, 0.5, 0.5, 0, 0.1, 0);
      s.use(DARK).box(0.8, 0.12, 0.34, -2.2, 7.44, 0).use(lamp([1, 0.72, 0.4], 0.75)).box(0.64, 0.05, 0.24, -2.2, 7.36, 0);
      break;
    case 'aviso': {
      s.use(STEEL).tube([0, -0.4, -1.4], [0, 3, -1.4], 0.1, 0.1, 6).tube([0, -0.4, 1.4], [0, 3, 1.4], 0.1, 0.1, 6);
      s.use(DARK).box(0.24, 2.4, 5, 0, 4, 0);
      const a = hex('#ff8a1e'), b = hex('#f2f2f2');
      s.use(lamp(a, 0.24)).box(0.05, 2.1, 4.7, -0.13, 4, 0);
      s.use(DARK);
      for (let i = 0; i < 3; i++) s.with({ t: [-0.17, 4, -1.3 + i * 1.3] }, () => s.face([0, -0.75, -0.1], [0, -0.75, 0.4], [0, 0, 0.9], [0, 0, 0.4]).face([0, 0, 0.4], [0, 0, 0.9], [0, 0.75, 0.4], [0, 0.75, -0.1]));
      s.use(lamp(b, 0.3)).box(0.1, 0.06, 5.1, -0.1, 5.26, 0);
      break;
    }
    case 'contenedor': {
      const colors = ['#8a3b22', '#2c5a78', '#7a7440'];
      for (let i = 0; i < 2; i++) {
        const m: Mat3 = { color: hex(colors[(i * 2 + 1) % 3]!), rough: 0.65, metal: 0.2, layer: 'oxido' };
        s.with({ r: [0, i ? 0.06 : 0, 0], t: [i ? 0.2 : 0, 1.3 + i * 2.62, 0] }, () => {
          s.use(m).box(2.4, 2.56, 6.05);
          if (far) return;
          s.both((k) => { for (let j = 0; j < 14; j++) s.box(0.07, 2.2, 0.2, k * 1.22, 0, -2.75 + j * 0.42); });
          for (const y of [-1.24, 1.24]) for (const x of [-1.2, 1.2]) s.box(0.14, 0.14, 6.1, x, y, 0);
          s.use(STEEL).tube([0.4, -1.1, 3.08], [0.4, 1.1, 3.08], 0.03, 0.03, 5).tube([-0.4, -1.1, 3.08], [-0.4, 1.1, 3.08], 0.03, 0.03, 5);
        });
      }
      break;
    }
    case 'grua': {
      const m: Mat3 = { color: hex('#c98a1a'), rough: 0.55, metal: 0.2, layer: 'oxido' }, H = 26;
      s.use(m);
      for (const x of [-1, 1]) for (const z of [-1, 1]) s.tube([x, -0.5, z], [x, H, z], 0.13, 0.11, 4);
      const n = far ? 4 : 11;
      for (let i = 0; i < n; i++) { const a = (H * i) / n, b = (H * (i + 1)) / n, k = i % 2 ? 1 : -1; s.tube([-1, a, k], [1, b, k], 0.06, 0.06, 4).tube([k, a, -1], [k, b, 1], 0.06, 0.06, 4); }
      s.box(2.4, 2, 2.4, 0, H + 1, 0).box(0.9, 0.9, 18, -0.2, H + 2.4, 5).box(1.6, 1.6, 2.4, 0, H + 2, -5);
      s.use(STEEL).tube([0, H + 2, 11], [0, H - 8, 11], 0.05, 0.05, 4).use(lamp([1, 0.08, 0.04], 0.8)).box(0.4, 0.4, 0.4, 0, H + 3.1, 13.6);
      break;
    }
    case 'tanque': {
      const m: Mat3 = { color: hex('#8a8378'), rough: 0.55, metal: 0.3, layer: 'oxido' }, sides = far ? 10 : 24;
      s.use(m).lathe([[6.6, -0.6], [6.6, 9], [6.2, 9.4], [0.2, 11]], sides);
      s.use({ ...m, color: hex('#a83a1c') }).lathe([[6.66, 6.4], [6.66, 7.6]], sides);
      if (!far) { s.use(STEEL).lathe([[6.72, 3], [6.8, 3.05], [6.72, 3.1]], sides); for (let i = 0; i < 18; i++) { const a = i * 0.16, y = i * 0.5 + 0.3; s.box(1, 0.06, 0.4, Math.sin(a) * 7, y, Math.cos(a) * 7); } }
      s.use(lamp([1, 0.5, 0.16], 0.6)).box(0.5, 0.2, 0.5, 6.5, 9.4, 0).box(0.5, 0.2, 0.5, -6.5, 9.4, 0);
      break;
    }
    case 'chatarra':
      for (let i = 0; i < (far ? 3 : 7); i++) s.with({ r: [r() * 0.8 - 0.4, r() * 6, r() * 0.8 - 0.4], t: [(r() - 0.5) * 2, 0.35 + i * 0.32, (r() - 0.5) * 2] }, () => s.use(i % 3 === 1 ? STEEL : RUST).box(1.5 + r(), 0.5 + r() * 0.4, 2 + r() * 1.2, 0, 0, 0, [0.75, 0.7]));
      if (!far) for (let i = 0; i < 4; i++) s.with({ r: [r() * 1.4, r() * 6, 0], t: [(r() - 0.5) * 3.4, 0.35 + r(), (r() - 0.5) * 3.4] }, () => s.use(DARK).lathe([[0.2, -0.12], [0.4, -0.12], [0.44, 0], [0.4, 0.12], [0.2, 0.12]], 10));
      s.use(RUST).tube([0.4, 1, 0], [1.6, 4.2, 0.6], 0.08, 0.03, 5).tube([-0.6, 1, 0.3], [-1.4, 3.4, -0.4], 0.07, 0.03, 5);
      break;
    case 'hielo': {
      const m: Mat3 = { color: hex('#9fd0ee'), rough: 0.12, layer: 'hielo' };
      for (let i = 0; i < (far ? 3 : 7); i++) { const a = i * 2.4, q = i ? 0.8 : 0, h = i ? 1.4 + r() * 1.6 : 4; s.use(m).tube([Math.sin(a) * q * 0.6, -0.3, Math.cos(a) * q * 0.6], [Math.sin(a) * q * 1.7, h, Math.cos(a) * q * 1.7], 0.55 - (i ? 0.15 : 0), 0.02, 6); }
      break;
    }
    case 'colmillo': {
      const m: Mat3 = { color: hex('#1c1719'), rough: 0.32, layer: 'roca' };
      for (let i = 0; i < (far ? 3 : 6); i++) { const a = i * 2.4 + 0.4, q = i ? 1 : 0, h = i ? 1.6 + r() * 1.8 : 5.4; s.use(m).tube([Math.sin(a) * q * 0.7, -0.5, Math.cos(a) * q * 0.7], [Math.sin(a) * q * 1.5 + 0.3, h, Math.cos(a) * q * 1.5], i ? 0.62 : 1.05, 0.05, far ? 5 : 7); }
      break;
    }
    case 'huesos': {
      const m: Mat3 = { color: hex('#d8cba8'), rough: 0.7, layer: 'concreto' };
      s.use(m);
      for (let i = 0; i < 6; i++) s.both((k) => {
        const z = i * 0.95 - 2.4, h = 2.5 - Math.abs(i - 2) * 0.35, p = (t: number): V3 => [k * Math.sin(t * 2.5) * h * 0.72, h * (1 - Math.cos(t * 2.2)) * 0.62 - 0.2, z];
        for (let j = 0; j < (far ? 2 : 5); j++) { const n = far ? 2 : 5; s.tube(p(1 - j / n), p(1 - (j + 1) / n), 0.05 + (j / n) * 0.09, 0.05 + ((j + 1) / n) * 0.09, 5); }
      });
      s.tube([0, 0, -3.4], [0, 0.1, 3], 0.16, 0.22, 6).with({ t: [0, 0.6, 3.6], s: [0.8, 0.7, 1.2] }, () => s.blob(0.9, 5, 8));
      break;
    }
    case 'casa': {
      const snow = mood.snow, night = mood.head && !snow ? 0.2 : 0, wood: Mat3 = { color: hex(['#2f5d6e', '#6a3a22', '#7a2f24', '#3c5a3a'][form]!), rough: 0.7, glow: night, layer: 'corteza' }, wall: Mat3 = { color: snow ? hex('#6a4a34') : hex(['#d8cdb8', '#c9a06a', '#7fa3a0', '#b8604a'][form]!), rough: 0.85, glow: night, layer: snow ? 'corteza' : 'cal' }, roof: Mat3 = { color: hex('#a8553a'), rough: 0.85, layer: snow ? 'oxido' : 'teja' };
      s.use(wall).box(7, 3.4, 8, 0, 1.4, 0);
      // La base de piedra tapa el hueco cuando el terreno cae.
      if (!snow) s.use(stone).box(7.2, 1.9, 8.2, 0, -0.8, 0);
      const glass = (): void => {
        s.use({ color: hex('#1b2129'), rough: 0.18, glow: mood.head ? 0.2 : 0, layer: 'cuarto' });
        for (const z of [-2.2, 2.2]) s.box(0.06, 1.1, 1.2, -3.52, 1.8, z).box(0.06, 1.1, 1.2, 3.52, 1.8, z);
        // Marco y cruz de madera: sin ellos una ventana prendida es un cuadro blanco.
        if (!far) for (const z of [-2.2, 2.2]) for (const x of [-3.56, 3.56]) {
          s.use(wood).box(0.08, 1.14, 0.05, x, 1.8, z).box(0.08, 0.05, 1.2, x, 1.98, z);
          for (const k of [-0.65, 0.65]) s.box(0.14, 1.3, 0.1, x, 1.8, z + k);
          s.box(0.14, 0.1, 1.4, x, 2.4, z).box(0.26, 0.1, 1.5, x, 1.2, z);
        }
        // La puerta, con marco, escalón y su bombillo.
        s.use(wood).box(0.1, 2.05, 1.05, -3.53, 0.95, 0);
        if (far) return;
        s.use({ ...wall, layer: 'concreto', color: hex('#cfc6b4') }).box(0.2, 2.2, 0.14, -3.55, 1, 0.62).box(0.2, 2.2, 0.14, -3.55, 1, -0.62).box(0.2, 0.16, 1.38, -3.55, 2.06, 0);
        s.use({ ...CONCRETE, glow: night }).box(0.9, 0.3, 1.7, -3.95, -0.12, 0);
        for (const k of [-0.26, 0.26]) for (const y of [0.5, 1.35]) s.use(wood).box(0.04, 0.66, 0.4, -3.6, y, k);
        if (night) s.use(lamp([1, 0.62, 0.28], 0.5)).with({ t: [-3.78, 2.42, 0] }, () => s.blob(0.075, 5, 7));
        // Una matera a un lado.
        s.use({ color: hex('#9a4a2c'), rough: 0.9, glow: night }).with({ t: [-3.95, 0, 1.15] }, () => s.lathe([[0.16, 0], [0.22, 0.34], [0.01, 0.34]], 8));
        s.use(leaf).with({ t: [-3.95, 0.55, 1.15] }, () => s.blob(0.3, 5, 7, (x, y, z) => 0.7 + 0.6 * noise(x * 5, y * 5 + z * 5, 3)));
      };
      if (!snow && form % 2) {
        // De azotea: antepecho, vigas que asoman y un alero de caña sobre la puerta.
        s.use(wall).box(7.2, 0.7, 0.24, 0, 3.4, 3.95).box(7.2, 0.7, 0.24, 0, 3.4, -3.95).box(0.24, 0.7, 8, 3.48, 3.4, 0).box(0.24, 0.7, 8, -3.48, 3.4, 0);
        s.use({ color: hex('#6d6257'), rough: 0.9, layer: 'concreto' }).box(6.8, 0.1, 7.8, 0, 3.12, 0);
        if (!far) for (let z = -3.2; z < 3.6; z += 1.28) s.use(BARK).box(0.5, 0.16, 0.16, -3.7, 2.86, z);
        s.use({ color: hex('#8a6b45'), rough: 0.95, layer: 'corteza' }).face([-3.5, 2.6, 2], [-5, 2.2, 2], [-5, 2.2, -2], [-3.5, 2.6, -2]).face([-3.5, 2.56, -2], [-5, 2.16, -2], [-5, 2.16, 2], [-3.5, 2.56, 2]);
        for (const z of [-1.9, 1.9]) s.use(BARK).tube([-4.9, -0.6, z], [-4.9, 2.2, z], 0.07, 0.06, far ? 3 : 5);
        if (!far) s.use({ color: hex('#2f6fae'), rough: 0.5 }).with({ t: [1.6, 3.2, 1.4] }, () => s.lathe([[0.62, 0], [0.7, 0.2], [0.7, 1.15], [0.05, 1.3]], 10));
        glass();
        break;
      }
      s.use(wall).face([-3.5, 3.1, 4], [3.5, 3.1, 4], [0, 5.2, 4]).face([3.5, 3.1, -4], [-3.5, 3.1, -4], [0, 5.2, -4]);
      s.use(roof).face([-4, 2.8, 4.5], [-4, 2.8, -4.5], [0, 5.3, -4.5], [0, 5.3, 4.5]).face([4, 2.8, -4.5], [4, 2.8, 4.5], [0, 5.3, 4.5], [0, 5.3, -4.5]);
      glass();
      if (!far) s.use(CONCRETE).box(0.7, 1.6, 0.7, 1.8, 5, -1.6);
      break;
    }
    case 'iglesia': {
      // Encalada, con una torre y su campana. La puerta mira a la calle (−x).
      const lime: Mat3 = { color: hex('#e6dfce'), rough: 0.85, layer: 'cal' }, tile: Mat3 = { color: hex('#a8553a'), rough: 0.85, layer: 'teja' }, lit: Mat3 = mood.head ? lamp([1, 0.62, 0.28], 0.2) : { color: hex('#1b2129'), rough: 0.18 }, n = far ? 6 : 12;
      s.use(stone).box(13.3, 2.4, 7.3, 1.5, -1, 0).box(4.3, 2.4, 4.3, -4.2, -1, 0);
      s.use(lime).box(13, 6.4, 7, 1.5, 3, 0).box(4, 11.4, 4, -4.2, 5.5, 0);
      s.face([8, 6.2, -3.5], [8, 6.2, 3.5], [8, 9, 0]);
      s.use(tile).face([-3, 5.9, 4.1], [8.5, 5.9, 4.1], [8.5, 9.1, 0], [-3, 9.1, 0]).face([8.5, 5.9, -4.1], [-3, 5.9, -4.1], [-3, 9.1, 0], [8.5, 9.1, 0]);
      s.with({ t: [-4.2, 11.2, 0] }, () => s.use(tile).lathe([[2.7, 0], [2.2, 0.7], [0.05, 3]], 4));
      s.use(DARK).box(0.12, 3, 1.9, -6.22, 1.4, 0);
      if (!far) for (const [x, z] of [[-6.2, 0], [-4.2, 2], [-4.2, -2]] as const) s.use(DARK).box(z ? 1.3 : 0.12, 1.8, z ? 0.12 : 1.3, x, 9.5, z);
      s.use(lit).with({ t: [-6.23, 5.4, 0], r: [0, 0, Math.PI / 2] }, () => s.lathe([[0.75, 0.05], [0.01, 0.06]], n));
      s.use({ color: hex('#1b2129'), rough: 0.32, glow: mood.head ? 0.2 : 0, layer: 'cuarto' });
      for (const x of [-0.6, 2.2, 5]) s.box(0.8, 1.9, 0.06, x, 3.6, 3.52).box(0.8, 1.9, 0.06, x, 3.6, -3.52);
      s.use(STEEL).box(0.12, 1.7, 0.12, -4.2, 14.8, 0).box(0.12, 0.12, 0.9, -4.2, 15.1, 0);
      break;
    }
    case 'dividivi': {
      // El viento del norte lo dobló de por vida: tronco torcido y copa peinada hacia un lado.
      const p = (t: number): V3 => [t * t * 1.9, t * 2.5 - 0.3, Math.sin(t * 5) * 0.16], n = far ? 2 : 6;
      s.use(BARK);
      for (let i = 0; i < n; i++) s.tube(p(i / n), p((i + 1) / n), 0.23 - (i / n) * 0.11, 0.23 - ((i + 1) / n) * 0.11, far ? 4 : 7);
      if (!far) for (let i = 0; i < 6; i++) { const a = p(0.55 + i * 0.08); s.tube(a, [a[0] + 1.3 + (i % 3) * 0.7, a[1] + 0.55 + (i % 2) * 0.35, a[2] + (i - 2.5) * 0.5], 0.08, 0.02, 4); }
      s.shade = (_x, y) => Math.min(1, 0.35 + Math.max(0, y - 1.7) * 0.6);
      for (let i = 0; i < (far ? 2 : 6); i++) s.with({ t: [2.3 + i * (far ? 1.4 : 0.52), 2.62 + (i % 2) * 0.24 - i * 0.03, (i % 3 - 1) * (far ? 0.2 : 0.62)], s: [1.25, 0.34, 0.9] }, () => s.use(leaf).blob(1.05 - i * 0.05, far ? 3 : 5, far ? 6 : 10, (x, y, z) => 0.72 + 0.65 * noise(x * 3.4 + i * 4, y * 3 + z * 3.4, 12)));
      break;
    }
    case 'montonsal':
      // Sal recogida a pala, esperando el camión.
      s.shade = (_x, y) => Math.min(1, 0.6 + Math.max(0, y) * 0.4);
      s.use({ color: hex('#efe6e2'), rough: 0.6, layer: 'nieve' }).lathe([[2.5, -0.3], [2.1, 0.12], [1.35, 0.85], [0.55, 1.55], [0.02, 1.8]], far ? 7 : 16, (a, k) => 1 + 0.12 * noise(Math.sin(a * 6.283) * 2 + k, Math.cos(a * 6.283) * 2, 31));
      break;
    case 'poste':
      s.use(BARK).tube([0, -0.4, 0], [0, 8, 0], 0.14, 0.1, far ? 4 : 7).box(2.2, 0.14, 0.14, 0, 7.4, 0);
      // Caído ya no lleva los cables.
      if (!down) s.use(DARK).tube([-1, 7.45, -21], [-1, 7.45, 21], 0.02, 0.02, 3).tube([1, 7.45, -21], [1, 7.45, 21], 0.02, 0.02, 3);
      break;
    case 'publico': {
      const cloth = ['#d8362a', '#e8b020', '#2a6fd0', '#e8e4da', '#2a8a5a'];
      for (let i = 0; i < 5; i++) s.with({ t: [Math.abs(Math.sin(i * 3)) * 0.8, 0, (i - 2) * 0.85], r: [0, i * 0.4 - 0.8, 0] }, () => {
        const up = i % 2;
        s.use({ color: hex('#23242c'), rough: 0.9 }).both((k) => s.tube([k * 0.1, 0, 0], [k * 0.1, 0.85, 0], 0.09, 0.1, 5));
        s.use({ color: hex(cloth[i]!), rough: 0.9 }).tube([0, 0.8, 0], [0, 1.42, 0], 0.17, 0.21, 7);
        s.both((k) => s.tube([k * 0.22, 1.36, 0], up ? [k * 0.42, 1.98, 0.05] : [k * 0.34, 0.95, 0.12], 0.06, 0.05, 5));
        s.use({ color: hex('#a87454'), rough: 0.8 }).with({ t: [0, 1.62, 0] }, () => s.blob(0.13, far ? 3 : 6, far ? 5 : 8));
      });
      s.use({ color: hex('#e8e4da'), rough: 0.8 }).box(0.02, 0.1, 6, -0.7, 0.9, 0).use({ color: hex('#d8362a'), rough: 0.8 });
      for (let i = 0; i < 6; i++) s.box(0.03, 0.1, 0.5, -0.7, 0.9, -2.7 + i);
      break;
    }
  }
  return s.done(far ? 60 : 40);
}

export type Thing =
  | 'roca' | 'bola' | 'cadena' | 'portico' | 'prensa' | 'tren' | 'boca' | 'meteoro' | 'pie' | 'torre' | 'barril' | 'ola' | 'nitro' | 'arreglo' | 'caja' | 'llanta' | 'cono' | 'meta' | 'frente' | 'demoledor' | 'taller' | 'senal' | 'hito';

/** Los modelos de lo que se mueve. Medidos en metros salvo los que se estiran con la matriz. */
export function thingModel(kind: Thing, mood: Mood, half: number, map: string): MeshData {
  const s = new Shape(), stone: Mat3 = { color: scaled(mood.land.steep, 1.1), rough: 0.85, layer: mood.snow ? 'nieve' : 'roca' };
  const danger: Mat3 = { color: hex('#e0a010'), rough: 0.5, layer: 'oxido' }, warn = lamp([1, 0.28, 0.05], 0.7), wild = map === 'selva' || map === 'bosque' || map === 'canon' || map === 'nieve';
  switch (kind) {
    case 'roca': s.use(stone).blob(1, 10, 15, (x, y, z) => 0.9 + 0.26 * fbm(x * 1.7 + z, y * 1.7 - z * 0.8, 6, 3)); break;
    case 'meteoro':
      s.use({ color: hex('#2a1c18'), rough: 0.8, layer: 'roca' }).blob(1, 9, 13, (x, y, z) => 0.9 + 0.3 * fbm(x * 2 + z, y * 2 - z, 9, 3));
      s.use({ color: [1, 0.4, 0.1], layer: 'lava' }).blob(0.94, 9, 13);
      break;
    case 'bola':
      s.use({ color: hex('#38383c'), rough: 0.42, metal: 0.8, layer: 'oxido' }).blob(1.5, 14, 20);
      for (let i = 0; i < 14; i++) { const y = 1 - (i / 13) * 1.8, q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4, d: V3 = [Math.sin(a) * q, y - 0.05, Math.cos(a) * q]; s.use(STEEL).tube([d[0] * 1.4, d[1] * 1.4, d[2] * 1.4], [d[0] * 1.95, d[1] * 1.95, d[2] * 1.95], 0.16, 0.01, 6); }
      break;
    case 'cadena': // un metro hacia arriba; se estira
      s.use(STEEL).tube([0, 0, 0], [0, 1, 0], 0.09, 0.09, 6);
      break;
    case 'portico': {
      const w = half + 3, H = 13.4;
      s.use(danger).both((k) => {
        for (const z of [-0.7, 0.7]) s.tube([k * w, -1, z * 1.6], [k * w, H + 0.6, z * 0.6], 0.2, 0.16, 6);
        for (let i = 0; i < 6; i++) s.tube([k * w, i * 2.2, -0.9 + i * 0.08], [k * w, i * 2.2 + 2.2, 0.9 - i * 0.08], 0.07, 0.07, 4);
      });
      s.box(w * 2 + 1, 0.7, 1, 0, H + 0.7, 0).use(DARK).box(1.4, 0.8, 1.6, 0, H + 0.2, 0);
      s.use(warn).both((k) => s.box(0.3, 0.3, 0.3, k * w, H + 1.2, 0));
      break;
    }
    case 'prensa': // caja de 2x2x2; se estira
      s.use({ color: hex('#4a4a50'), rough: 0.5, metal: 0.6, layer: 'oxido' }).box(2, 2, 2);
      for (let i = 0; i < 5; i++) s.use(i % 2 ? DARK : danger).box(2.03, 0.14, 0.42, 0, 0.92, -0.84 + i * 0.42);
      s.use(warn).box(2.04, 0.1, 0.08, 0, 0.4, 1).box(2.04, 0.1, 0.08, 0, 0.4, -1);
      break;
    case 'tren': {
      const m: Mat3 = { color: hex(map === 'sal' ? '#5a3a26' : '#3a4252'), rough: 0.55, metal: 0.4, layer: 'oxido' };
      s.use(m).box(2.9, 2.5, 5.6, 0, 0.35, -3).box(2.9, 2.2, 5.4, 0, 0.2, 3, [0.92, 0.94]);
      s.use(DARK).box(2.2, 0.8, 11.6, 0, -1.1, 0).use(STEEL).face([-1.4, -1.5, 5.8], [1.4, -1.5, 5.8], [1.1, 0.2, 6.3], [-1.1, 0.2, 6.3]);
      for (const z of [-5, -3.4, -1, 1, 3.4, 5]) s.both((k) => s.with({ r: [0, 0, Math.PI / 2], t: [k * 1.1, -1.35, z] }, () => s.use(DARK).lathe([[0.02, -0.12], [0.52, -0.12], [0.52, 0.12], [0.02, 0.12]], 12)));
      s.both((k) => { s.use(lamp([1, 0.9, 0.7], 0.9)).box(0.5, 0.3, 0.1, k * 0.8, 0.1, 5.75); for (let i = 0; i < 6; i++) s.use(warn).box(0.06, 0.16, 0.5, k * 1.47, -0.6, -5 + i * 2); });
      s.use(danger).both((k) => s.box(0.05, 0.3, 11, k * 1.46, -0.25, 0));
      break;
    }
    case 'boca':
      s.use(stone).lathe([[2.7, -0.3], [2.3, 0.14], [1.6, 0.3], [1.2, 0.1], [0.9, -0.4]], 18, (a, k) => 1 + 0.12 * Math.sin(a * 37 + k));
      s.use(map === 'volcan' ? { color: [1, 0.4, 0.1], layer: 'lava' } : { color: hex('#8ae0d0'), rough: 0.1, glow: 0.04, layer: 'hielo' }).lathe([[1.25, 0.06], [0.01, 0.06]], 16);
      break;
    case 'pie': {
      // Pie, pierna y, arriba en la niebla, la panza con sus ojos.
      const m: Mat3 = wild ? { color: hex('#4a4a38'), rough: 0.9, layer: 'roca' } : { color: hex('#34363e'), rough: 0.45, metal: 0.6, layer: 'oxido' };
      s.use(m).lathe([[2.7, -1.85], [2.8, -1.2], [2.2, 0.2], [1.3, 1.1], [1.1, 2]], wild ? 11 : 14, (a, k) => (wild ? 1 + 0.12 * noise(a * 9, k, 4) : 1));
      for (let i = 0; i < 3; i++) { const a = (i - 1) * 0.7 + Math.PI; s.box(1, 1, 1.6, Math.sin(a) * 2.5, -1.4, Math.cos(a) * 2.5, [0.7, 0.6]); }
      s.tube([0, 1.6, 0], [0, 12, 1.6], 0.95, 1.15, 10).tube([0, 12, 1.6], [0, 26, -1], 1.3, 1.6, 10).with({ t: [0, 12, 1.6] }, () => s.blob(1.7, 7, 10));
      if (!wild) { s.use(STEEL).tube([0.9, 2, 0.4], [0.9, 10.6, 1.9], 0.22, 0.22, 7).tube([-0.9, 2, 0.4], [-0.9, 10.6, 1.9], 0.22, 0.22, 7).use(warn).lathe([[1.16, 0.9], [1.24, 1], [1.16, 1.1]], 14); }
      else s.use({ color: mood.leaf, rough: 0.8, layer: 'hoja' }).with({ t: [0, 13.4, 1.4], s: [1.3, 0.5, 1.3] }, () => s.blob(1.6, 5, 9));
      break;
    }
    case 'torre': // acostada a lo largo de z, de -1 a 1; se estira
      if (wild) {
        s.use(mood.snow ? { color: hex('#b8d4ec'), rough: 0.2, layer: 'hielo' } : map === 'canon' ? stone : BARK).with({ r: [Math.PI / 2, 0, 0] }, () => s.lathe([[0.01, -1], [0.85, -1], [0.75, -0.3], [0.7, 0.5], [0.45, 0.98], [0.01, 1]], 12, (a, k) => 1 + 0.16 * noise(a * 12, k * 1.3, 6)));
        if (!mood.snow && map !== 'canon') for (let i = 0; i < 5; i++) s.with({ t: [Math.sin(i * 2) * 0.6, Math.cos(i * 2) * 0.5, 0.5 + i * 0.1], s: [1, 1, 0.24] }, () => s.use({ color: mood.leaf, rough: 0.8, layer: 'hoja' }).blob(0.9, 4, 7, (x, y, z) => 0.8 + 0.5 * noise(x * 3, y * 3 + z, 2)));
      } else {
        s.use(danger);
        for (const x of [-0.6, 0.6]) for (const y of [-0.6, 0.6]) s.box(0.16, 0.16, 2, x, y, 0);
        for (let i = 0; i < 9; i++) { const z = -0.95 + i * 0.235, k = i % 2 ? 1 : -1; s.box(1.3, 0.12, 0.03, 0, 0.6 * k, z).box(0.12, 1.3, 0.03, 0.6 * k, 0, z); }
        s.use(warn).box(0.5, 0.5, 0.06, 0, 0, 0.98);
      }
      break;
    case 'barril':
      s.use({ color: hex('#b8401a'), rough: 0.5, metal: 0.2, layer: 'oxido' }).lathe([[0.01, -0.46], [0.32, -0.46], [0.36, -0.2], [0.33, 0], [0.36, 0.2], [0.32, 0.46], [0.01, 0.46]], 14);
      s.use(danger).lathe([[0.345, -0.08], [0.35, 0], [0.345, 0.08]], 14);
      break;
    case 'ola': { // rompe hacia -x; de largo 2 (se estira), alto 1
      const rows: V3[][] = [];
      for (let i = 0; i <= 26; i++) {
        const z = -1 + i / 13, e = Math.sqrt(Math.max(0, 1 - z * z * 0.96)), w = 0.85 + 0.2 * Math.sin(i * 1.7);
        rows.push([[6, 0, z], [3, 0.35 * e, z], [1.1, 0.95 * e * w, z], [0.2, 1.2 * e * w, z], [-0.55, 1.06 * e * w, z], [-0.72, 0.7 * e * w, z], [-0.35, 0.3 * e, z], [-0.7, 0, z]]);
      }
      s.loft(rows, false, (_r, k) => (k >= 2 && k <= 4 ? { color: hex('#eef8f6'), rough: 0.4, layer: 'nieve' } : { color: scaled(mood.water?.color ?? hex('#3fa7a4'), 0.85), rough: 0.08, layer: 'hielo' }));
      break;
    }
    case 'nitro':
      s.use({ color: hex('#1f6fff'), rough: 0.2, metal: 0.5 }).lathe([[0.01, -0.5], [0.24, -0.46], [0.26, 0.3], [0.12, 0.44], [0.1, 0.56], [0.01, 0.56]], 14);
      s.use(lamp([0.2, 0.6, 1], 0.9)).lathe([[0.275, -0.1], [0.29, 0], [0.275, 0.1]], 14).lathe([[0.62, -0.03], [0.68, 0], [0.62, 0.03]], 20);
      break;
    case 'arreglo':
      s.use({ color: hex('#e8e8ea'), rough: 0.3 }).box(0.62, 0.62, 0.3);
      s.use(lamp([0.1, 1, 0.45], 0.8)).box(0.44, 0.14, 0.34).box(0.14, 0.44, 0.34).lathe([[0.62, -0.03], [0.68, 0], [0.62, 0.03]], 20);
      break;
    case 'caja': s.use({ color: hex('#a87a48'), rough: 0.85, layer: 'corteza' }).box(0.8, 0.8, 0.8, 0, 0.4, 0).use({ color: hex('#7a5430'), rough: 0.85, layer: 'corteza' }); for (const y of [0.06, 0.74]) s.box(0.86, 0.1, 0.86, 0, y, 0); break;
    case 'llanta': for (let i = 0; i < 3; i++) s.with({ t: [0, 0.14 + i * 0.27, 0] }, () => s.use(i % 2 ? { color: hex('#d8d8d4'), rough: 0.8, layer: 'caucho' } : DARK).lathe([[0.2, -0.13], [0.38, -0.13], [0.42, 0], [0.38, 0.13], [0.2, 0.13]], 14)); break;
    case 'cono': s.use({ color: hex('#f0541a'), rough: 0.6 }).box(0.5, 0.05, 0.5, 0, 0.03, 0).lathe([[0.2, 0.05], [0.03, 0.72], [0.001, 0.72]], 12).use({ color: hex('#f4f4f0'), rough: 0.4 }).lathe([[0.135, 0.3], [0.09, 0.48]], 12); break;
    case 'meta': {
      const w = half + 2.4;
      s.use(STEEL).both((k) => { for (const z of [-0.5, 0.5]) s.tube([k * w, -1, z], [k * w, 7, z], 0.12, 0.12, 6); for (let i = 0; i < 5; i++) s.tube([k * w, i * 1.4, -0.5], [k * w, i * 1.4 + 1.4, 0.5], 0.05, 0.05, 4); });
      s.use(DARK).box(w * 2 + 0.8, 1.7, 0.9, 0, 6.6, 0);
      const n = Math.floor(w * 2 / 0.6);
      for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) s.use(lamp([1, 1, 1], 0.22)).box(0.6, 0.6, 1, -w + 0.3 + i * 0.6, 6.3 + j * 0.6, 0);
      s.use(lamp([1, 0.12, 0.2], 0.6)).box(w * 2, 0.08, 1, 0, 5.66, 0).box(w * 2, 0.08, 1, 0, 7.52, 0);
      break;
    }
    case 'frente': { // muro que avanza: nieve o lava. Medio ancho 1, alto 1.
      const lava = map === 'volcan';
      for (let i = 0; i < 26; i++) { const x = -1.15 + ((i * 0.618) % 1) * 2.3, z = -((i * 0.37) % 1) * 9, h = 0.55 + ((i * 0.77) % 1) * 0.6; s.with({ t: [x, h * 0.35, z], s: [0.3, h * 0.7, 2.6] }, () => s.use(lava ? { color: [1, 0.4, 0.1], layer: 'lava' } : { color: hex('#dfe8f6'), rough: 0.8, layer: 'nieve' }).blob(1, 7, 10, (a, b, c) => 0.8 + 0.5 * noise(a * 3 + i, b * 3 + c * 2, 5))); }
      break;
    }
    case 'demoledor': {
      const w = half + 1, m: Mat3 = { color: hex('#2c2a30'), rough: 0.45, metal: 0.7, layer: 'oxido' };
      s.with({ r: [0, 0, Math.PI / 2], t: [0, 2.6, 0] }, () => { s.use(STEEL).lathe([[0.1, -w], [2.4, -w], [2.4, w], [0.1, w]], 20); for (let i = 0; i < 60; i++) { const a = i * 2.4, y = -w + (i / 60) * w * 2; s.tube([Math.sin(a) * 2.3, y, Math.cos(a) * 2.3], [Math.sin(a) * 3.1, y, Math.cos(a) * 3.1], 0.22, 0.02, 5); } });
      s.use(m).both((k) => s.box(1, 1.2, 9, k * (w + 0.4), 3, -4.2)).box(w * 2 + 1.6, 6, 8, 0, 5, -9.5, [0.86, 0.9]).box(w * 1.2, 4, 5, 0, 10, -9.5, [0.8, 0.8]);
      s.use(lamp([1, 0.1, 0.03], 1)).both((k) => s.box(1.9, 0.6, 0.2, k * 2, 10.4, -7)).box(w * 2, 0.2, 0.2, 0, 7.2, -5.6);
      s.use(CHROME2).both((k) => s.tube([k * w * 0.8, 7, -12], [k * w * 0.8, 14, -12.6], 0.5, 0.6, 10));
      break;
    }
    case 'taller': {
      // Piso y luces del garaje del menú.
      s.use({ color: hex('#26262b'), rough: 0.28, layer: 'concreto' }).lathe([[14, -0.02], [0.01, -0.02]], 40);
      s.use({ color: hex('#3a3a42'), rough: 0.3, metal: 0.5, layer: 'oxido' }).lathe([[3.5, -0.02], [3.4, 0.06], [0.01, 0.06]], 48).use(lamp([1, 0.18, 0.33], 0.5)).lathe([[3.56, 0], [3.52, 0.05], [3.46, 0.065]], 48);
      for (let i = 0; i < 5; i++) s.use(lamp([0.85, 0.92, 1], 0.55)).box(0.24, 0.06, 5, -4 + i * 2, 5.4, 0).use(DARK).box(0.44, 0.1, 5.2, -4 + i * 2, 5.48, 0);
      break;
    }
    case 'hito': {
      // Una mira de topógrafo gigante: bandas rojas y blancas sobre un montón de piedras, con su bandera.
      const red: Mat3 = { color: hex('#d8261c'), rough: 0.5 }, white: Mat3 = { color: hex('#f2ede2'), rough: 0.55 };
      for (let i = 0; i < 9; i++) s.with({ t: [Math.sin(i * 2.4) * (1.1 + (i % 3) * 0.5), 0.25, Math.cos(i * 2.4) * (1.1 + (i % 3) * 0.5)] }, () => rock(s, 0.75, 40 + i, 5, 8, stone));
      for (let i = 0; i < 13; i++) s.use(i % 2 ? white : red).tube([0, i * 2, 0], [0, i * 2 + 2, 0], 0.62 - i * 0.022, 0.62 - (i + 1) * 0.022, 8);
      s.use(STEEL);
      for (let i = 0; i < 3; i++) { const a = i * 2.094; s.tube([0, 17, 0], [Math.sin(a) * 8, 0, Math.cos(a) * 8], 0.045, 0.045, 4); }
      s.use(red).loft([0, 1, 2, 3, 4].map((i): V3[] => [[0.3 + i * 1.3, 25.6 - i * 0.1, Math.sin(i * 1.4) * 0.45], [0.3 + i * 1.3, 22.4 + i * 0.25, Math.sin(i * 1.4 + 0.5) * 0.45]]));
      s.use(lamp([1, 0.2, 0.08], 0.9)).with({ t: [0, 26.5, 0] }, () => s.blob(0.55, 5, 9));
      break;
    }
    case 'senal': {
      s.use(STEEL).tube([0, -0.4, 0], [0, 2.2, 0], 0.05, 0.05, 6).use(DARK).box(1.3, 1.3, 0.08, 0, 2.6, 0).use(lamp([1, 0.75, 0.1], 0.3));
      s.face([-0.15, 2.15, -0.06], [0.25, 2.15, -0.06], [0.5, 2.6, -0.06], [0.1, 2.6, -0.06]).face([0.1, 2.6, -0.06], [0.5, 2.6, -0.06], [0.25, 3.05, -0.06], [-0.15, 3.05, -0.06]);
      s.face([-0.55, 2.15, -0.06], [-0.3, 2.15, -0.06], [-0.05, 2.6, -0.06], [-0.3, 2.6, -0.06]).face([-0.3, 2.6, -0.06], [-0.05, 2.6, -0.06], [-0.3, 3.05, -0.06], [-0.55, 3.05, -0.06]);
      break;
    }
  }
  return s.done(38);
}
const CHROME2: Mat3 = { color: [0.5, 0.5, 0.52], rough: 0.25, metal: 1, layer: 'oxido' };
export const THING_OF: Partial<Record<HazardKind, Thing>> = { roca: 'roca', bola: 'bola', prensa: 'prensa', cruce: 'tren', geiser: 'boca', meteoro: 'meteoro', pisada: 'pie', torre: 'torre', barriles: 'barril', ola: 'ola' };
