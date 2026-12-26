// DAKART: las tierras de la Travesía. Cada una dice qué forma tiene, de qué está hecha, dónde quedan sus hitos y qué
// crece en ella. La primera sale entera de una semilla; el Nevado y la Gran Duna parten del relieve real de la Sierra
// Nevada del Cocuy (Colombia) y de la costa de Iquique (Chile), donde el Dakar bajó al mar entre 2010 y 2015.

import type { Surface } from './maps.ts';
import { COCUY } from './relief/cocuy.ts';
import { IQUIQUE } from './relief/iquique.ts';
import type { Town } from './town.ts';
import type { Prop } from './track.ts';
import { clamp, fbm, lerp, noise, rng, smooth } from './util.ts';

export const SIDE = 8192;
const HALF = SIDE / 2;
/** Puntos por lado del terreno grueso (8 m). */
export const LOW = 1024;
/** Terreno crudo: altura y, por punto, cuánto hay de tierra suelta (0), de costra (1) y de monte (2). */
export interface Raw { h: Float32Array; k: Float32Array }
export interface Stop { name: string; x: number; z: number }
export interface Hill { x: number; z: number; r: number; h: number }
/** Qué sale en un punto: `dice` y `grow` van de 0 a 1; lo demás es cuánto hay de cada tierra. */
type Sow = (dice: number, grow: number, steep: number, sand: number, salt: number, high: number) => [Prop['kind'], number] | null;
export interface Land {
  id: string; name: string; place: string; seed: number;
  /** Del rally: de qué tierra toma las fotos, la música y el terreno ya desgastado. */
  look?: string;
  town?: Town;
  /** Piso de cada tierra: suelta, costra, monte y lo que queda. */
  soils: readonly [Surface, Surface, Surface, Surface];
  sea: boolean;
  /** Salida e hitos de siempre, los de la campaña. */
  stops: readonly Stop[];
  /** Nombres para cuando los hitos salen al azar. */
  names: readonly string[];
  /** Con hitos al azar: dónde puede caer el que va de número `i` (0 = salida). */
  zone(i: number, last: boolean): [x0: number, z0: number, x1: number, z1: number];
  rough(seed: number): Raw;
  hills(seed: number): Hill[];
  /** Gotas de lluvia que desgastan el terreno. */
  drops: number;
  /** Pendiente que la ruta sube a gusto en cada tramo: lo que pase de ahí, lo rodea. */
  ease(leg: number, last: boolean): number;
  /** Lo más empinado que se deja el camino, en metros por metro. */
  grade: number;
  sow: Sow;
}

/** Franjas del mundo de sur a norte: cuánto hay de cada tierra. `v` va de 0 a 1. */
const lands = (v: number): { salt: number; dune: number; red: number; high: number } => ({
  salt: smooth(0.05, 0.09, v) * (1 - smooth(0.2, 0.25, v)),
  dune: smooth(0.2, 0.27, v) * (1 - smooth(0.42, 0.5, v)),
  red: smooth(0.42, 0.5, v) * (1 - smooth(0.74, 0.82, v)),
  high: smooth(0.74, 0.84, v),
});
const RAMP: [number, number][] = [[-0.1, -26], [0.05, -9], [0.085, 1.6], [0.2, 5], [0.34, 26], [0.5, 74], [0.68, 128], [0.8, 210], [1.1, 390]];
function ramp(v: number): number {
  for (let i = 1; i < RAMP.length; i++) {
    const [b, hb] = RAMP[i]!, [a, ha] = RAMP[i - 1]!;
    if (v < b) return lerp(ha, hb, clamp((v - a) / (b - a), 0, 1));
  }
  return 390;
}
/** Ruido de pendientes (Perlin), de -1 a 1. El de valor deja crestas cuadradas; este no. */
function swell(x: number, z: number, seed: number): number {
  const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi;
  const g = (a: number, b: number): number => {
    let q = Math.imul(xi + a, 374761393) + Math.imul(zi + b, 668265263) + Math.imul(seed, 1442695041);
    q = Math.imul(q ^ (q >>> 13), 1274126177);
    const t = (((q ^ (q >>> 16)) >>> 0) & 255) * 2;
    return SPIN[t]! * (fx - a) + SPIN[t + 1]! * (fz - b);
  };
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  return lerp(lerp(g(0, 0), g(1, 0), u), lerp(g(0, 1), g(1, 1), u), v) * 1.5;
}
const SPIN = Float32Array.from({ length: 512 }, (_, i) => (i & 1 ? Math.sin : Math.cos)(((i >> 1) / 256) * Math.PI * 2));
const ridge = (x: number, z: number, seed: number): number => { const n = 1 - Math.min(1, Math.abs(swell(x, z, seed)) * 1.25); return n * n; };

/** Cerros sueltos que salen de la arena y de la sal: se ven desde lejos y sirven para ubicarse. */
function domes(seed: number): Hill[] {
  const r = rng(seed * 131 + 5), out: Hill[] = [];
  for (let i = 0; i < 15; i++) out.push({ x: (r() - 0.5) * 7200, z: lerp(-3250, 300, r()), r: 110 + r() * 190, h: 45 + r() * 95 });
  return out;
}

/** Media luna de cada duna: sube suave a favor del viento y cae de golpe. */
function dunes(x: number, z: number, seed: number): number {
  const run = (x * 0.42 + z * 0.9) / 300 + fbm(x / 520, z / 520, seed + 11, 2) * 1.5, p = run - Math.floor(run), tall = 0.45 + 0.75 * (noise(x / 640, z / 640, seed + 12) * 0.5 + 0.5);
  return tall * 27 * (p < 0.74 ? smooth(0, 0.74, p) : 1 - smooth(0.74, 1, p)) + 2.6 * Math.abs(Math.sin((x * 0.6 + z * 0.8) / 26 + noise(x / 90, z / 90, seed + 13) * 2.2));
}

/** El mundo crudo, a ocho metros por punto. */
function roughTrek(seed: number): Raw {
  const h = new Float32Array(LOW * LOW), k = new Float32Array(LOW * LOW * 3), step = SIDE / LOW, hills = domes(seed);
  for (let gz = 0; gz < LOW; gz++) for (let gx = 0; gx < LOW; gx++) {
    const x = gx * step - HALF, z = gz * step - HALF, c = gz * LOW + gx;
    const bend = fbm(x / 1900, z / 1900, seed, 3), v = (z + HALF) / SIDE + bend * 0.1, L = lands(v);
    let y = ramp(v);
    if (L.salt < 1) y += fbm(x / 620, z / 620, seed + 3, 3) * 16 * (1 - L.salt) * smooth(0.0, 0.3, v);
    if (L.dune > 0) {
      y += L.dune * dunes(x, z, seed);
    }
    if (L.red > 0) {
      const mesa = smooth(0.04, 0.2, swell(x / 640, z / 640, seed + 21) * 0.7 + swell(x / 210, z / 210, seed + 26) * 0.22) * 56;
      const wx = x + swell(x / 260, z / 260, seed + 24) * 70, wz = z + swell(x / 260 + 9, z / 260, seed + 25) * 70;
      let q = mesa + ridge(wx / 470, wz / 470, seed + 22) * 52 + ridge(wx / 185, wz / 185, seed + 23) * 22;
      // Escalones: capas duras que aguantan más que las blandas.
      const S = 12.5, f = q / S - Math.floor(q / S);
      q = lerp(q, (Math.floor(q / S) + smooth(0.28, 0.78, f)) * S, 0.62);
      y += L.red * q;
    }
    if (L.high > 0) y += L.high * (ridge((x + bend * 700) / 1250, z / 1250, seed + 31) * 190 + ridge(x / 420, z / 420 + bend, seed + 32) * 60 + fbm(x / 210, z / 210, seed + 33, 2) * 18);
    // Los costados del mapa suben: son la pared del valle.
    const wall = smooth(0.4, 0.5, Math.abs(x) / SIDE + bend * 0.03) * smooth(0.1, 0.24, v);
    if (wall > 0) y += wall * (170 + ridge(x / 520, z / 520, seed + 41) * 210);
    let stone = 0;
    for (const d of hills) {
      const q = Math.hypot(x - d.x, z - d.z) / d.r;
      if (q > 1.5) continue;
      const m = q + noise(x / 70, z / 70, seed + 43) * 0.16;
      const up = smooth(1.05, 0.35, m);
      y += up * d.h * (0.82 + 0.18 * ridge(x / 60, z / 60, seed + 44));
      stone = Math.max(stone, smooth(1.12, 0.95, m));
    }
    h[c] = y;
    const bare = 1 - Math.max(stone, wall);
    k[c * 3] = L.dune * bare + smooth(0.03, 0.06, v) * (1 - smooth(0.07, 0.1, v)) + (1 - smooth(0.03, 0.06, v));
    k[c * 3 + 1] = L.salt * bare;
    k[c * 3 + 2] = L.high;
  }
  return { h, k };
}

/** La traen el navegador y Node. */
declare function atob(s: string): string;
/** Lee un relieve guardado: cada altura se anotó como la diferencia con lo que prometían sus vecinas. */
function unpack(r: { n: number; unit: number; data: string }): Float32Array {
  const s = atob(r.data), n = r.n, out = new Float32Array(n * n);
  let i = 0;
  for (let c = 0; c < n * n; c++) {
    let e = s.charCodeAt(i++);
    if (e === 255) { e = s.charCodeAt(i) * 256 + s.charCodeAt(i + 1); i += 2; }
    const x = c % n, a = x ? out[c - 1]! : 0, b = c >= n ? out[c - n]! : 0, d = x && c >= n ? out[c - n - 1]! : 0;
    out[c] = a + b - d + (e & 1 ? -(e + 1) / 2 : e / 2);
  }
  for (let c = 0; c < out.length; c++) out[c]! *= r.unit;
  return out;
}
/** El relieve a 8 m por punto, con una curva suave (spline cúbica) entre las alturas medidas. */
function spread(src: Float32Array, n: number): Float32Array {
  const W = new Float32Array(LOW * 4), I = new Int32Array(LOW), mid = new Float32Array(LOW * n), out = new Float32Array(LOW * LOW);
  for (let i = 0; i < LOW; i++) {
    const f = ((i + 0.5) / LOW) * n - 0.5, q = Math.floor(f), t = f - q;
    I[i] = q - 1;
    W.set([(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6], i * 4);
  }
  for (let z = 0; z < n; z++) for (let x = 0; x < LOW; x++) { let v = 0; for (let q = 0; q < 4; q++) v += src[z * n + clamp(I[x]! + q, 0, n - 1)]! * W[x * 4 + q]!; mid[z * LOW + x] = v; }
  for (let z = 0; z < LOW; z++) for (let x = 0; x < LOW; x++) { let v = 0; for (let q = 0; q < 4; q++) v += mid[clamp(I[z]! + q, 0, n - 1) * LOW + x]! * W[z * 4 + q]!; out[z * LOW + x] = v; }
  return out;
}
const tilt = (h: Float32Array, c: number, d: number): number => Math.hypot(h[c + d]! - h[c - d]!, h[c + d * LOW]! - h[c - d * LOW]!) / (d * 16);

/** Nevado: la Sierra a mitad de tamaño y con las alturas algo más bajas, para que un carro pueda con ella. */
const SNOW = 345;
function roughSnow(seed: number): Raw {
  const h = spread(unpack(COCUY), COCUY.n), k = new Float32Array(LOW * LOW * 3), base = new Float32Array(LOW * LOW);
  for (let c = 0; c < h.length; c++) base[c] = h[c] = (h[c]! - 3018) * 0.36 + 30;
  for (let gz = 0; gz < LOW; gz++) for (let gx = 0; gx < LOW; gx++) {
    const c = gz * LOW + gx, x = gx * 8 - HALF, z = gz * 8 - HALF, y = base[c]!;
    const s = gx > 6 && gz > 6 && gx < LOW - 7 && gz < LOW - 7 ? tilt(base, c, 4) : 0, hard = smooth(0.16, 0.5, s), white = smooth(SNOW - 45, SNOW + 45, y + fbm(x / 420, z / 420, seed + 5, 3) * 130);
    // Filos de piedra en lo empinado y lomas suaves donde se junta la nieve.
    let v = y + hard * (ridge(x / 230, z / 230, seed + 22) * 34 + ridge(x / 88, z / 88, seed + 23) * 11) + fbm(x / 150, z / 150, seed + 24, 2) * 5 * (1 - hard);
    v += white * (1 - hard) * 1.6 * Math.abs(Math.sin((x * 0.7 + z * 0.7) / 21 + noise(x / 80, z / 80, seed + 13) * 2.4));
    // Los bordes del mapa se cierran con más montaña.
    const rim = smooth(0.462, 0.5, Math.max(Math.abs(x), Math.abs(z)) / SIDE);
    h[c] = v + rim * (90 + ridge(x / 420, z / 420, seed + 41) * 110);
    k[c * 3] = white;
    k[c * 3 + 2] = 1 - white;
  }
  // Lagunas: en cada hueco llano y alto se junta el agua, y se congela.
  const spots: [number, number, number][] = [];
  for (let gz = 56; gz < LOW - 56; gz += 6) for (let gx = 56; gx < LOW - 56; gx += 6) { const c = gz * LOW + gx, s = tilt(base, c, 12); if (base[c]! > SNOW - 30 && s < 0.12) spots.push([s + (base[c]! > base[c + 16]! ? 0.02 : 0) + (base[c]! > base[c - 16]! ? 0.02 : 0), gx, gz]); }
  spots.sort((a, b) => a[0] - b[0]);
  const lakes: [number, number][] = [];
  for (const [, gx, gz] of spots) {
    if (lakes.length > 21) break;
    if (lakes.some(([a, b]) => Math.hypot(a - gx, b - gz) < 62)) continue;
    lakes.push([gx, gz]);
    let y = Infinity;
    const R = 9 + (noise(gx, gz, seed + 3) + 1) * 7;
    for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) y = Math.min(y, h[(gz + dz) * LOW + gx + dx]!);
    for (let dz = -48; dz <= 48; dz++) for (let dx = -48; dx <= 48; dx++) {
      const c = (gz + dz) * LOW + gx + dx, a = Math.atan2(dz, dx), q = Math.hypot(dx, dz) / (R * (1 + 0.28 * noise(Math.cos(a) * 1.7 + gx, Math.sin(a) * 1.7 + gz, seed + 4)));
      if (q > 1.65) continue;
      h[c] = lerp(y, h[c]!, smooth(0.95, 1.65, q));
      const ice = smooth(1.06, 0.94, q);
      k[c * 3 + 1] = Math.max(k[c * 3 + 1]!, ice); k[c * 3]! *= 1 - ice; k[c * 3 + 2]! *= 1 - ice;
    }
  }
  return { h, k };
}

/** La Gran Duna: el desierto alto de Iquique, el farallón de arena y la playa, a tamaño real. */
function roughCoast(seed: number): Raw {
  const h = spread(unpack(IQUIQUE), IQUIQUE.n), k = new Float32Array(LOW * LOW * 3), base = h.slice();
  // Mar: lo bajo que toca el borde oeste. Más hondo mientras más lejos de la orilla.
  const wet = new Int16Array(LOW * LOW).fill(-1);
  const line: number[] = [];
  for (let gz = 0; gz < LOW; gz++) if (base[gz * LOW + LOW - 1]! < 4) { line.push(gz * LOW + LOW - 1); wet[line[line.length - 1]!] = 0; }
  for (let i = 0; i < line.length; i++) { const c = line[i]!, x = c % LOW; for (const o of [c - 1, x < LOW - 1 ? c + 1 : c, c - LOW, c + LOW]) if (o >= 0 && o < wet.length && wet[o]! < 0 && base[o]! < 4) { wet[o] = 0; line.push(o); } }
  let edge = line.filter((c) => c > LOW && c < LOW * (LOW - 1) && [c - 1, c % LOW < LOW - 1 ? c + 1 : c, c - LOW, c + LOW].some((o) => wet[o]! < 0));
  for (const c of edge) wet[c] = 1;
  for (let d = 2; edge.length; d++) { const more: number[] = []; for (const c of edge) for (const o of [c - 1, c + 1, c - LOW, c + LOW]) if (o >= 0 && o < wet.length && wet[o] === 0) { wet[o] = d; more.push(o); } edge = more; }
  // Hasta dónde llega el farallón en cada fila, sin saltos de una a otra.
  const rows = new Float32Array(LOW), brink = new Float32Array(LOW);
  for (let gz = 0; gz < LOW; gz++) { let q = LOW - 1; while (q > 0 && base[gz * LOW + q]! < 430) q--; rows[gz] = q; }
  for (let gz = 0; gz < LOW; gz++) { let v = 0, w = 0; for (let d = -70; d <= 70; d += 2) { const g = 71 - Math.abs(d); v += rows[clamp(gz + d, 0, LOW - 1)]! * g; w += g; } brink[gz] = v / w; }
  for (let gz = 0; gz < LOW; gz++) {
    const top = brink[gz]!;
    for (let gx = 0; gx < LOW; gx++) {
      const c = gz * LOW + gx, x = gx * 8 - HALF, z = gz * 8 - HALF, y = base[c]!, in_ = gx > 6 && gz > 6 && gx < LOW - 7 && gz < LOW - 7;
      if (wet[c]! > 0) { h[c] = Math.max(-26, 1.5 - wet[c]! * 0.45); k[c * 3] = 1; continue; }
      const s = in_ ? tilt(base, c, 4) : 0, off = (top - gx) * 8 + fbm(x / 500, z / 500, seed + 7, 2) * 260, flat_ = smooth(0.2, 0.06, s);
      const veins = smooth(0.02, 0.3, fbm(x / 900 + 3, z / 620, seed + 8, 3)), face = smooth(60, -60, off) * smooth(-0.32, -0.12, fbm(z / 640, 2.5, seed + 9, 2) + 0.12), sand = Math.max(smooth(420, 40, off) * smooth(-60, 60, off), veins, y < 130 ? 1 : 0, face);
      const pan = smooth(0.12, 0.26, fbm(x / 760 + 9, z / 760, seed + 10, 3)) * smooth(0.09, 0.045, s) * (1 - sand) * smooth(380, 720, off);
      let v = Math.max(y, 1.8);
      v += (1 - sand) * (1 - pan) * (smooth(0.08, 0.35, s) * (ridge(x / 260, z / 260, seed + 22) * 26 + ridge(x / 95, z / 95, seed + 23) * 9) + fbm(x / 170, z / 170, seed + 24, 2) * 5);
      v += sand * smooth(12, 60, y) * flat_ * dunes(x, z, seed) * 0.8 + sand * (1 - flat_) * 1.1 * Math.abs(Math.sin((x * 0.3 + z) / 24 + noise(x / 90, z / 90, seed + 13) * 2.2));
      // Por tierra el mapa se cierra con cerros; por el mar queda abierto.
      const rim = smooth(0.462, 0.5, Math.max(-x, Math.abs(z)) / SIDE) * smooth(60, 300, y);
      h[c] = v + rim * (70 + ridge(x / 520, z / 520, seed + 41) * 120);
      k[c * 3] = sand * (1 - rim * 0.7);
      k[c * 3 + 1] = pan;
    }
  }
  return { h, k };
}

export const LANDS: readonly Land[] = [
  {
    id: 'travesia', name: 'Travesía', place: 'Del mar al páramo. La ruta la escoges tú.', seed: 4, soils: ['arena', 'sal', 'pasto', 'grava'], sea: true,
    stops: [
      { name: 'Salida', x: 1250, z: -3250 },
      { name: 'La Salina', x: -700, z: -2350 },
      { name: 'Ojo de Arena', x: 950, z: -950 },
      { name: 'Puerta Roja', x: -650, z: 450 },
      { name: 'El Laberinto', x: 800, z: 1750 },
      { name: 'Alto del Viento', x: -350, z: 3050 },
    ],
    names: ['Pozo Hondo', 'Cruz del Sur', 'Los Colorados', 'Boca de Lobo', 'Piedra Sola', 'La Ventana', 'Cerro Tuerto', 'Agua Mala', 'El Mirador'],
    zone: (i, last) => (i ? [-2900, -2700, 2900, 3200] : [-2600, -3350, 2600, last ? 3200 : -2700]),
    rough: roughTrek, hills: domes, drops: 130000, ease: () => 0.11, grade: 0.6,
    sow: (dice, grow, steep, sand, salt, high) => {
      if (salt > 0.5) return dice > 0.13 ? null : ['montonsal', 0.6 + grow * 0.9];
      if (sand > 0.5) return dice > 0.3 || steep > 0.35 ? null : [dice < 0.07 ? 'huesos' : dice < 0.16 ? 'dividivi' : dice < 0.2 ? 'piedra' : 'arbusto', 0.8 + grow * 0.7];
      if (high > 0.5) return steep > 0.8 ? null : [dice < 0.74 ? 'frailejon' : 'arbusto', 0.7 + grow * 0.8];
      if (dice > 0.7) return null;
      const kind = steep > 0.55 ? 'piedra' : dice < 0.3 ? 'cactus' : dice < 0.36 ? 'dividivi' : dice < 0.5 ? 'piedra' : 'arbusto';
      return [kind, kind === 'piedra' ? 0.6 + grow * grow * 2.4 : 0.8 + grow * 0.8];
    },
  },
  {
    id: 'nevado', name: 'Nevado', place: 'La Sierra Nevada del Cocuy, de los frailejones al hielo.', seed: 11, soils: ['nieve', 'hielo', 'pasto', 'roca'], sea: false,
    stops: [
      { name: 'Salida', x: 3000, z: -2600 },
      { name: 'Los Frailejones', x: 2300, z: -900 },
      { name: 'Laguna Quieta', x: 900, z: 300 },
      { name: 'Paso del Cóndor', x: 1900, z: 1900 },
      { name: 'Boquerón Blanco', x: 200, z: 2600 },
      { name: 'Techo de Hielo', x: -900, z: 900 },
    ],
    names: ['La Cornisa', 'Pico Dormido', 'Laguna Azul', 'Valle Hondo', 'Filo de Nieve', 'La Morrena', 'Campamento Alto', 'Cueva Larga', 'El Púlpito'],
    zone: () => [-3100, -3200, 3200, 3200],
    rough: roughSnow, hills: () => [], drops: 90000, ease: () => 0.14, grade: 0.4,
    sow: (dice, grow, steep, sand, salt, high) => {
      if (salt > 0.4) return null;
      if (sand > 0.5) return dice > 0.16 ? null : ['piedra', 0.5 + grow * grow * 2.6];
      if (high > 0.5) return steep > 0.7 ? (dice < 0.2 ? ['piedra', 0.6 + grow * grow * 2] : null) : [dice < 0.62 ? 'frailejon' : dice < 0.76 ? 'piedra' : 'arbusto', 0.6 + grow * 0.9];
      return null;
    },
  },
  {
    id: 'duna', name: 'La Gran Duna', place: 'Iquique: el desierto alto y una caída de arena hasta el mar.', seed: 8, soils: ['arena', 'sal', 'pasto', 'grava'], sea: true,
    stops: [
      { name: 'Salida', x: -3200, z: 2700 },
      { name: 'Pampa Alta', x: -2400, z: 900 },
      { name: 'Salar Viejo', x: -900, z: 2300 },
      { name: 'Los Médanos', x: -1300, z: -900 },
      { name: 'La Cornisa', x: 300, z: 300 },
      { name: 'Playa Larga', x: 2720, z: 300 },
    ],
    names: ['Pozo Seco', 'Oficina Vieja', 'Cerro Pardo', 'Las Rieles', 'El Espejismo', 'Tierra Amarilla', 'Animita', 'Paso del Viento', 'Punta de Fierro'],
    zone: (i, last) => (last ? [2250, -1400, 2800, 2200] : i === 4 ? [-700, -2500, 700, 2900] : [-3300, -3100, i ? -300 : -1800, 3100]),
    rough: roughCoast, hills: () => [], drops: 90000, ease: (_leg, last) => (last ? 0.19 : 0.12), grade: 0.34,
    sow: (dice, grow, steep, sand, salt) => {
      if (salt > 0.5) return dice > 0.05 ? null : ['montonsal', 0.4 + grow * 0.6];
      if (sand > 0.5) return dice > 0.045 || steep > 0.4 ? null : [dice < 0.02 ? 'huesos' : 'piedra', 0.6 + grow * 0.8];
      return dice > 0.34 ? null : [dice < 0.02 ? 'huesos' : 'piedra', 0.4 + grow * grow * 2.2];
    },
  },
];
const [SHORE, PEAKS, COAST] = LANDS as [Land, Land, Land];
/** Las etapas del rally (D-153). Cada una es su propio mundo: no salen en el menú de la Travesía. */
export const RALLY_LANDS: readonly Land[] = [
  {
    ...SHORE, id: 'rally1', name: 'Noche de sal', place: 'Etapa 1. De noche, del mar al campamento de San Brandón arriba.', seed: 23, look: 'travesia', town: { at: 3, long: 150 },
    stops: [
      { name: 'Salida', x: -2100, z: -3150 },
      { name: 'La Salmuera', x: -300, z: -2350 },
      { name: 'Ojo Ciego', x: 1500, z: -1500 },
      { name: 'San Brandón', x: 100, z: -250 },
      { name: 'Piedra Faro', x: 1500, z: 900 },
      { name: 'Campo Uno', x: -300, z: 1900 },
    ],
  },
  {
    ...PEAKS, id: 'rally2', name: 'Nubes abajo', place: 'Etapa 2. Al amanecer, de los frailejones al hielo.', look: 'nevado',
    stops: [
      { name: 'Salida', x: 1973, z: 2087 },
      { name: 'Las Señoras', x: 1674, z: -547 },
      { name: 'Laguna Sorda', x: 2615, z: -1558 },
      { name: 'La Cornisa', x: 2503, z: -3180 },
      { name: 'Boca Fría', x: -613, z: -2081 },
      { name: 'Campo Dos', x: -1102, z: 140 },
    ],
  },
  {
    ...COAST, id: 'rally3', name: 'El Descolgadero', place: 'Etapa 3. Al atardecer, del desierto alto a la playa.', look: 'duna', town: { at: 2, long: 80, empty: true },
    stops: [
      { name: 'Salida', x: -1940, z: 1748 },
      { name: 'Los Rieles', x: -644, z: 373 },
      { name: 'Oficina Muda', x: -1983, z: -1964 },
      { name: 'Animita', x: -666, z: -1915 },
      { name: 'El Filo', x: 71, z: 961 },
      { name: 'Campo Tres', x: 2594, z: -795 },
    ],
  },
];
export const landById = (id: string): Land => [...LANDS, ...RALLY_LANDS].find((l) => l.id === id) ?? LANDS[0]!;
