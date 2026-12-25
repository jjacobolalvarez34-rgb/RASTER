// DERRAPE: el mundo abierto de la Travesía. Ocho por ocho kilómetros sin vía: costa y salinas al sur,
// un mar de dunas, un laberinto de tierra roja y, arriba, el páramo. Todo sale de una semilla.
// La altura se guarda cada cuatro metros; de esa misma cuadrícula salen el dibujo y lo que se pisa.
//
// Ejes: +z es el norte y +x el oeste (mirando al norte, x queda a la izquierda).

import type { Surface } from './maps.ts';
import type { Prop } from './track.ts';
import { clamp, fbm, lerp, noise, rng, smooth } from './util.ts';

export const SIDE = 8192;
export const GRID = 2048;
export const PACE = SIDE / GRID;
const HALF = SIDE / 2;
/** Los adornos se guardan por cuadros de este tamaño. */
export const PLOT = 128;
export const PLOTS = SIDE / PLOT;

/** Un hito: la torre que hay que encontrar. */
export interface Hito { name: string; x: number; y: number; z: number; /** Dónde queda en el camino, en metros. */ s: number }
export interface World {
  seed: number;
  height: Float32Array;
  /** Cuatro números por punto: arena, sal, páramo y huella vieja (0 a 255). Lo que falta es tierra roja. */
  kind: Uint8Array;
  waterY: number;
  hitos: Hito[];
  plots: Prop[][];
}

/** Altura del terreno, por los mismos dos triángulos que se dibujan. */
export function worldY(w: World, px: number, pz: number): number {
  const fx = clamp((px + HALF) / PACE, 0, GRID - 1.001), fz = clamp((pz + HALF) / PACE, 0, GRID - 1.001);
  const ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz, c = iz * GRID + ix, h = w.height;
  const a = h[c]!, b = h[c + 1]!, e = h[c + GRID]!, f = h[c + GRID + 1]!;
  return u + v < 1 ? a + (b - a) * u + (e - a) * v : f + (e - f) * (1 - u) + (b - f) * (1 - v);
}
const cellAt = (px: number, pz: number): number => clamp(Math.round((pz + HALF) / PACE), 0, GRID - 1) * GRID + clamp(Math.round((px + HALF) / PACE), 0, GRID - 1);
/** Piso en un punto. `ny` es qué tan plano está (1 = plano). */
export function worldSurface(w: World, px: number, pz: number, y: number, ny: number): Surface {
  if (y < w.waterY - 0.1) return 'agua';
  const o = cellAt(px, pz) * 4, k = w.kind;
  if (k[o + 3]! > 110) return 'grava';
  if (ny < 0.8) return 'roca';
  if (k[o + 1]! > 127) return 'sal';
  if (k[o]! > 127) return 'arena';
  return k[o + 2]! > 127 ? 'pasto' : 'grava';
}
/** Aspereza: se siente en la suspensión, no se dibuja. */
export function worldBump(w: World, px: number, pz: number): number {
  const o = cellAt(px, pz) * 4, k = w.kind, soft = Math.max(k[o]! * 0.7, k[o + 1]!, k[o + 3]! * 0.6) / 255;
  return lerp(0.045, 0.01, soft) * (noise(px * 0.42, pz * 0.42, 7) + 0.6 * noise(px * 0.95, pz * 0.95, 8));
}

const LOW = 1024;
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
function domes(seed: number): { x: number; z: number; r: number; h: number }[] {
  const r = rng(seed * 131 + 5), out: { x: number; z: number; r: number; h: number }[] = [];
  for (let i = 0; i < 15; i++) out.push({ x: (r() - 0.5) * 7200, z: lerp(-3250, 300, r()), r: 110 + r() * 190, h: 45 + r() * 95 });
  return out;
}

/** El mundo crudo, a ocho metros por punto. */
function rough(seed: number): { h: Float32Array; k: Float32Array } {
  const h = new Float32Array(LOW * LOW), k = new Float32Array(LOW * LOW * 3), step = SIDE / LOW, hills = domes(seed);
  for (let gz = 0; gz < LOW; gz++) for (let gx = 0; gx < LOW; gx++) {
    const x = gx * step - HALF, z = gz * step - HALF, c = gz * LOW + gx;
    const bend = fbm(x / 1900, z / 1900, seed, 3), v = (z + HALF) / SIDE + bend * 0.1, L = lands(v);
    let y = ramp(v);
    if (L.salt < 1) y += fbm(x / 620, z / 620, seed + 3, 3) * 16 * (1 - L.salt) * smooth(0.0, 0.3, v);
    if (L.dune > 0) {
      // Media luna de cada duna: sube suave a favor del viento y cae de golpe.
      const run = (x * 0.42 + z * 0.9) / 300 + fbm(x / 520, z / 520, seed + 11, 2) * 1.5, p = run - Math.floor(run), tall = 0.45 + 0.75 * (noise(x / 640, z / 640, seed + 12) * 0.5 + 0.5);
      y += L.dune * (tall * 27 * (p < 0.74 ? smooth(0, 0.74, p) : 1 - smooth(0.74, 1, p)) + 2.6 * Math.abs(Math.sin((x * 0.6 + z * 0.8) / 26 + noise(x / 90, z / 90, seed + 13) * 2.2)));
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

/** Lluvia de siglos: gotas que bajan, arrastran tierra y la dejan donde el agua se frena. No toca arena ni sal. */
function erode(h: Float32Array, k: Float32Array, seed: number, drops: number): void {
  const r = rng(seed * 17 + 9), N = LOW;
  for (let n = 0; n < drops; n++) {
    let x = 2 + r() * (N - 5), z = 2 + r() * (N - 5), dx = 0, dz = 0, speed = 1, water = 1, mud = 0;
    const first = (Math.floor(z) * N + Math.floor(x)) * 3;
    if (k[first]! + k[first + 1]! > 0.6) continue;
    for (let life = 0; life < 44; life++) {
      const ix = Math.floor(x), iz = Math.floor(z), u = x - ix, v = z - iz, c = iz * N + ix;
      const a = h[c]!, b = h[c + 1]!, e = h[c + N]!, f = h[c + N + 1]!;
      const gx = (b - a) * (1 - v) + (f - e) * v, gz = (e - a) * (1 - u) + (f - b) * u, y = a * (1 - u) * (1 - v) + b * u * (1 - v) + e * (1 - u) * v + f * u * v;
      dx = dx * 0.12 - gx * 0.88; dz = dz * 0.12 - gz * 0.88;
      const l = Math.sqrt(dx * dx + dz * dz);
      if (l < 1e-5) break;
      dx /= l; dz /= l; x += dx; z += dz;
      if (x < 2 || z < 2 || x > N - 4 || z > N - 4) break;
      const jx = Math.floor(x), jz = Math.floor(z), p = x - jx, q = z - jz, o = jz * N + jx;
      const drop = h[o]! * (1 - p) * (1 - q) + h[o + 1]! * p * (1 - q) + h[o + N]! * (1 - p) * q + h[o + N + 1]! * p * q - y;
      const hold = Math.max(-drop, 0.05) * speed * water * 1.6;
      if (mud > hold || drop > 0) {
        const put = drop > 0 ? Math.min(drop, mud) : (mud - hold) * 0.3;
        mud -= put;
        h[c]! += put * (1 - u) * (1 - v); h[c + 1]! += put * u * (1 - v); h[c + N]! += put * (1 - u) * v; h[c + N + 1]! += put * u * v;
      } else {
        const take = Math.min((hold - mud) * 0.3, -drop) * (1 - Math.min(1, k[c * 3]! + k[c * 3 + 1]!));
        mud += take;
        // Repartido en cruz: si no, cada gota deja un hueco.
        h[c]! -= take * 0.4; h[c + 1]! -= take * 0.15; h[c - 1]! -= take * 0.15; h[c + N]! -= take * 0.15; h[c - N]! -= take * 0.15;
      }
      speed = Math.sqrt(Math.max(0, speed * speed - drop * 0.6));
      water *= 0.97;
    }
  }
}

/** Al doble de puntos, con curva suave (subdivisión de una spline cúbica). */
function finer(h: Float32Array, n: number): Float32Array {
  const m = n * 2, mid = new Float32Array(m * n), out = new Float32Array(m * m);
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const o = z * n + x, a = h[o]!, b = x < n - 1 ? h[o + 1]! : a, p = x ? h[o - 1]! : a;
    mid[z * m + x * 2] = (p + 6 * a + b) / 8; mid[z * m + x * 2 + 1] = (a + b) / 2;
  }
  for (let z = 0; z < n; z++) {
    const up = z ? (z - 1) * m : 0, on = z * m, dn = z < n - 1 ? (z + 1) * m : on, o = z * 2 * m;
    for (let x = 0; x < m; x++) { const a = mid[on + x]!, b = mid[dn + x]!; out[o + x] = (mid[up + x]! + 6 * a + b) / 8; out[o + m + x] = (a + b) / 2; }
  }
  return out;
}

const WAY = 256, WAYSTEP = SIDE / WAY;
/** El camino que se puede hacer en carro entre dos puntos: rodea lo empinado y se aparta de las rutas ya usadas. */
function wander(h: Float32Array, from: [number, number], to: [number, number], used: Uint8Array): [number, number][] {
  const K = LOW / WAY, at = (x: number, z: number): number => h[clamp(z * K, 0, LOW - 1) * LOW + clamp(x * K, 0, LOW - 1)]!;
  const cell = ([x, z]: [number, number]): number => clamp(Math.round((z + HALF) / WAYSTEP), 2, WAY - 3) * WAY + clamp(Math.round((x + HALF) / WAYSTEP), 2, WAY - 3);
  const a = cell(from), b = cell(to), bx = b % WAY, bz = Math.floor(b / WAY), cost = new Float32Array(WAY * WAY).fill(Infinity), back = new Int32Array(WAY * WAY).fill(-1);
  const heap: [number, number][] = [[0, a]];
  cost[a] = 0;
  const add = (v: [number, number]): void => { let i = heap.length; heap.push(v); while (i) { const p = (i - 1) >> 1; if (heap[p]![0] <= v[0]) break; heap[i] = heap[p]!; i = p; } heap[i] = v; };
  const take = (): [number, number] => {
    const top = heap[0]!, last = heap.pop()!;
    if (heap.length) { let i = 0; for (;;) { let q = i * 2 + 1; if (q >= heap.length) break; if (q + 1 < heap.length && heap[q + 1]![0] < heap[q]![0]) q++; if (heap[q]![0] >= last[0]) break; heap[i] = heap[q]!; i = q; } heap[i] = last; }
    return top;
  };
  while (heap.length) {
    const [, c] = take();
    if (c === b) break;
    const x = c % WAY, z = Math.floor(c / WAY), y = at(x, z);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, nz = z + dz;
      if ((!dx && !dz) || nx < 2 || nz < 2 || nx > WAY - 3 || nz > WAY - 3) continue;
      const o = nz * WAY + nx, far = Math.hypot(dx, dz), q = at(nx, nz), slope = Math.abs(q - y) / (far * WAYSTEP);
      const g = cost[c]! + far * (1 + (slope / 0.11) ** 2 + (q < 1 ? 60 : 0) + used[o]! * 0.9);
      if (g < cost[o]!) { cost[o] = g; back[o] = c; add([g + Math.hypot(nx - bx, nz - bz), o]); }
    }
  }
  const out: [number, number][] = [];
  for (let c = b; c >= 0; c = back[c]!) out.push([(c % WAY) * WAYSTEP - HALF, Math.floor(c / WAY) * WAYSTEP - HALF]);
  return out.reverse();
}

const STOPS: { name: string; x: number; z: number }[] = [
  { name: 'Salida', x: 1250, z: -3250 },
  { name: 'La Salina', x: -700, z: -2350 },
  { name: 'Ojo de Arena', x: 950, z: -950 },
  { name: 'Puerta Roja', x: -650, z: 450 },
  { name: 'El Laberinto', x: 800, z: 1750 },
  { name: 'Alto del Viento', x: -350, z: 3050 },
];

/** `marks`: a qué altura de la ruta (m) queda cada hito. */
export interface Way { x: Float32Array; z: Float32Array; y: Float32Array; n: number; marks: number[] }
/** Rutas distintas entre los mismos hitos. La primera es la conocida; las demás las usan los rivales. */
export const ROUTES = 3;
/** Cuántos cuadros (de 32 m) se apartan las rutas entre sí. */
const APART = 5;
/** Una ruta que pasa por todas las paradas, con las esquinas redondeadas y puntos parejos. */
function trail(h: Float32Array, stops: [number, number][], step: number, used: Uint8Array): { xs: number[]; zs: number[] } {
  let line: [number, number][] = [];
  for (let i = 1; i < stops.length; i++) { const leg = wander(h, stops[i - 1]!, stops[i]!, used); line.push(...(i > 1 ? leg.slice(1) : leg)); }
  // Esquinas redondeadas y puntos parejos.
  // Las rutas que siguen se apartan de esta.
  for (const [x, z] of line) { const cx = Math.round((x + HALF) / WAYSTEP), cz = Math.round((z + HALF) / WAYSTEP); for (let b = -APART; b <= APART; b++) for (let a = -APART; a <= APART; a++) used[clamp(cz + b, 0, WAY - 1) * WAY + clamp(cx + a, 0, WAY - 1)] = 1; }
  const raw = line;
  line = raw.map((_, i) => { let x = 0, z = 0, w = 0; for (let d = -3; d <= 3; d++) { const p = raw[clamp(i + d, 0, raw.length - 1)]!, g = 4 - Math.abs(d); x += p[0] * g; z += p[1] * g; w += g; } return [x / w, z / w]; });
  for (let t = 0; t < 3; t++) { const out: [number, number][] = [line[0]!]; for (let i = 1; i < line.length; i++) { const a = line[i - 1]!, b = line[i]!; out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } out.push(line[line.length - 1]!); line = out; }
  // Unos metros más allá de la meta, para poder frenar.
  { const a = line[line.length - 6]!, b = line[line.length - 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; line.push([b[0] + ((b[0] - a[0]) / l) * 130, b[1] + ((b[1] - a[1]) / l) * 130]); }
  const xs: number[] = [], zs: number[] = [];
  let rest = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1]!, [bx, bz] = line[i]!, l = Math.hypot(bx - ax, bz - az);
    while (rest <= l && l > 0) { xs.push(ax + ((bx - ax) * rest) / l); zs.push(az + ((bz - az) * rest) / l); rest += step; }
    rest -= l;
  }
  return { xs, zs };
}

/** Arma el mundo y sus rutas. `step` = metros entre puntos del camino. */
export function buildWorld(seed: number, step: number): { world: World; ways: Way[] } {
  const { h, k } = rough(seed);
  erode(h, k, seed, 130000);
  const hills = domes(seed);
  // Cada hito busca cerca un sitio plano y algo alto.
  const snap = (p: { x: number; z: number }): [number, number] => {
    let best = Infinity, at: [number, number] = [p.x, p.z];
    for (let dz = -224; dz <= 224; dz += 32) for (let dx = -224; dx <= 224; dx += 32) {
      const gx = Math.round((p.x + dx + HALF) / 8), gz = Math.round((p.z + dz + HALF) / 8), c = gz * LOW + gx, y = h[c]!;
      const e = Math.hypot(h[c + 4]! - h[c - 4]!, h[c + 4 * LOW]! - h[c - 4 * LOW]!) * 1.6 - Math.min(y, 400) * 0.03 + Math.hypot(dx, dz) * 0.012 + (y < 2 ? 200 : 0) + hills.reduce((a, d) => a + (Math.hypot(p.x + dx - d.x, p.z + dz - d.z) < d.r * 1.25 ? 60 : 0), 0);
      if (e < best) { best = e; at = [p.x + dx, p.z + dz]; }
    }
    return at;
  };
  const stops = STOPS.map(snap);
  const used = new Uint8Array(WAY * WAY), trails = Array.from({ length: ROUTES }, () => trail(h, stops, step, used)), { xs, zs } = trails[0]!;
  const n = xs.length, height = finer(h, LOW), kind = new Uint8Array(GRID * GRID * 4);
  // Lo fino que la malla gruesa no trae: piedra viva en lo rojo, matas en el páramo.
  for (let gz = 0; gz < GRID; gz++) for (let gx = 0; gx < GRID; gx++) {
    const c = gz * GRID + gx, o = (gz >> 1) * LOW + (gx >> 1), o2 = Math.min(LOW - 1, (gz + 1) >> 1) * LOW + Math.min(LOW - 1, (gx + 1) >> 1);
    let soft = 0;
    for (let q = 0; q < 3; q++) { const v = (k[o * 3 + q]! + k[o2 * 3 + q]!) / 2; kind[c * 4 + q] = clamp(v, 0, 1) * 255; if (q < 2) soft += v; }
    if (soft < 0.9) height[c]! += (noise(gx * 0.17, gz * 0.17, seed + 61) * 1.5 + noise(gx * 0.43, gz * 0.43, seed + 62) * 0.55) * (1 - soft);
  }
  const world: World = { seed, height, kind, waterY: 0, hitos: [], plots: [] };
  // Las rutas, de una en una: se alisa su altura y el terreno se acomoda a ellas. Donde se encuentran manda la que ya
  // estaba; si no, quedarían escalones. A trechos se ve la huella de los que pasaron antes.
  const near = new Float32Array(GRID * GRID).fill(1e9), mine = new Float32Array(GRID * GRID), aim = new Float32Array(GRID * GRID), REACH = 34, cells = Math.ceil(REACH / PACE);
  for (const { xs, zs } of trails) {
    const n = xs.length, touched: number[] = [];
    let y = new Float32Array(n);
    for (let i = 0; i < n; i++) y[i] = Math.max(1.2, worldY(world, xs[i]!, zs[i]!));
    const steep = (): boolean => { for (let i = 1; i < n; i++) if (Math.abs(y[i]! - y[i - 1]!) > 0.6 * step) return true; return false; };
    // Tres pasadas, y más si queda una cuesta que un carro pesado no sube.
    for (let t = 0; t < 3 || (t < 16 && steep()); t++) { const out = new Float32Array(n), R = 9; let sum = 0; for (let d = -R; d <= R; d++) sum += y[clamp(d, 0, n - 1)]!; for (let i = 0; i < n; i++) { out[i] = sum / (2 * R + 1); sum += y[Math.min(n - 1, i + R + 1)]! - y[Math.max(0, i - R)]!; } y = out; }
    mine.fill(1e9);
    for (let i = 0; i < n; i += 2) {
      const cx = Math.round((xs[i]! + HALF) / PACE), cz = Math.round((zs[i]! + HALF) / PACE);
      for (let gz = Math.max(0, cz - cells); gz <= Math.min(GRID - 1, cz + cells); gz++) for (let gx = Math.max(0, cx - cells); gx <= Math.min(GRID - 1, cx + cells); gx++) {
        const q = Math.hypot(gx * PACE - HALF - xs[i]!, gz * PACE - HALF - zs[i]!), c = gz * GRID + gx;
        if (q > REACH || q >= mine[c]!) continue;
        if (mine[c] === 1e9) touched.push(c);
        mine[c] = q; aim[c] = y[i]!;
      }
    }
    for (const c of touched) {
      const q = mine[c]!, was = near[c]!;
      height[c] = lerp(height[c]!, aim[c]!, (1 - smooth(6, REACH, q)) * smooth(10, REACH, was));
      near[c] = Math.min(was, q);
    }
  }
  for (let c = 0; c < near.length; c++) {
    const q = near[c]!;
    if (q > REACH) continue;
    const gx = c % GRID, gz = (c - gx) / GRID;
    kind[c * 4 + 3] = 255 * (1 - smooth(3, 8.5, q)) * smooth(-0.15, 0.25, noise(gx / 60, gz / 60, seed + 71));
  }
  let from = 0;
  world.hitos = stops.slice(1).map(([x, z], i) => {
    let s = from, best = Infinity;
    for (let j = from; j < n; j++) { const q = Math.hypot(xs[j]! - x, zs[j]! - z); if (q < best) { best = q; s = j; } }
    from = s;
    // La torre va a un lado del camino para no taparlo; la última es la meta y va al frente.
    const a = Math.max(0, s - 3), b = Math.min(n - 1, s + 3), dx = xs[b]! - xs[a]!, dz = zs[b]! - zs[a]!, l = Math.hypot(dx, dz) || 1, px = xs[s]! + (dz / l) * 17, pz = zs[s]! - (dx / l) * 17;
    return { name: STOPS[i + 1]!.name, x: px, z: pz, y: worldY(world, px, pz), s: s * step };
  });
  world.plots = plant(world, near, seed);
  const ways = trails.map(({ xs, zs }): Way => {
    let from = 0;
    const marks = stops.slice(1).map(([x, z]) => {
      let s = from, best = Infinity;
      for (let j = from; j < xs.length; j++) { const q = Math.hypot(xs[j]! - x, zs[j]! - z); if (q < best) { best = q; s = j; } }
      from = s;
      return s * step;
    });
    return { x: Float32Array.from(xs), z: Float32Array.from(zs), y: Float32Array.from(xs, (x, i) => worldY(world, x, zs[i]!)), n: xs.length, marks };
  });
  return { world, ways };
}

/** Radio del choque de cada adorno a tamaño 1; sin él se atraviesa. */
const GIRTH: Partial<Record<Prop['kind'], number>> = { cactus: 0.35, dividivi: 0.4, piedra: 0.9, pilar: 1.1, frailejon: 0.3, montonsal: 1.9 };
function plant(w: World, near: Float32Array, seed: number): Prop[][] {
  const r = rng(seed * 7 + 3), plots: Prop[][] = Array.from({ length: PLOTS * PLOTS }, () => []);
  for (let pz = 0; pz < PLOTS; pz++) for (let px = 0; px < PLOTS; px++) {
    const list = plots[pz * PLOTS + px]!, clump = Array.from({ length: 3 }, () => [22 + r() * (PLOT - 44), 22 + r() * (PLOT - 44)] as const);
    for (let i = 0; i < 26; i++) {
      const g = clump[i % 3]!, tight = r() < 0.6;
      const x = clamp((tight ? g[0] + (r() - 0.5) * 44 : r() * PLOT) + px * PLOT, 1, SIDE - 9) - HALF, z = clamp((tight ? g[1] + (r() - 0.5) * 44 : r() * PLOT) + pz * PLOT, 1, SIDE - 9) - HALF;
      const c = cellAt(x, z), dice = r(), grow = r(), rot = r() * Math.PI * 2, tint = r();
      if (near[c]! < 8.5) continue;
      const y = worldY(w, x, z);
      if (y < w.waterY + 0.9) continue;
      const steep = Math.hypot(worldY(w, x + 3, z) - worldY(w, x - 3, z), worldY(w, x, z + 3) - worldY(w, x, z - 3)) / 6, sand = w.kind[c * 4]! / 255, salt = w.kind[c * 4 + 1]! / 255, high = w.kind[c * 4 + 2]! / 255;
      let kind: Prop['kind'], size: number;
      if (salt > 0.5) { if (dice > 0.13) continue; kind = 'montonsal'; size = 0.6 + grow * 0.9; }
      else if (sand > 0.5) { if (dice > 0.3 || steep > 0.35) continue; kind = dice < 0.07 ? 'huesos' : dice < 0.16 ? 'dividivi' : dice < 0.2 ? 'piedra' : 'arbusto'; size = 0.8 + grow * 0.7; }
      else if (high > 0.5) { if (steep > 0.8) continue; kind = dice < 0.74 ? 'frailejon' : 'arbusto'; size = 0.7 + grow * 0.8; }
      else { if (dice > 0.7) continue; kind = steep > 0.55 ? 'piedra' : dice < 0.3 ? 'cactus' : dice < 0.36 ? 'dividivi' : dice < 0.5 ? 'piedra' : 'arbusto'; size = kind === 'piedra' ? 0.6 + grow * grow * 2.4 : 0.8 + grow * 0.8; }
      list.push({ kind, x, y: y - 0.1, z, s: 0, d: 0, size, rot: kind === 'dividivi' ? 0.7 + (rot - 3) * 0.06 : rot, r: (GIRTH[kind] ?? 0) * size, tint });
    }
  }
  return plots;
}
