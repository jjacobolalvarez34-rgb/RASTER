// DAKART: el mundo abierto de la Travesía. Ocho por ocho kilómetros sin vía. La forma de cada tierra está en lands.ts;
// aquí se desgasta con lluvia, se buscan las rutas entre los hitos y se siembra.
// La altura se guarda cada cuatro metros; de esa misma cuadrícula salen el dibujo y lo que se pisa.
//
// Ejes: +z es el norte y +x el oeste (mirando al norte, x queda a la izquierda).

import { LOW, SIDE, type Land, type Raw, type Stop } from './lands.ts';
import type { Surface } from './maps.ts';
import { raise } from './town.ts';
import type { Prop } from './track.ts';
import { clamp, lerp, noise, rng, smooth } from './util.ts';

export { SIDE };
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
  land: string;
  /** Piso de cada tierra: suelta, costra, monte y lo que queda. */
  soils: Land['soils'];
  height: Float32Array;
  /** Cuatro números por punto: tierra suelta (arena, nieve), costra (sal, hielo), monte y huella vieja (0 a 255). */
  kind: Uint8Array;
  waterY: number;
  hitos: Hito[];
  /** El arco de la meta y el rumbo de la frenada. */
  goal: { x: number; z: number; h: number };
  plots: Prop[][];
}

/** Altura del terreno, por los mismos dos triángulos que se dibujan. */
export function worldY(w: World, px: number, pz: number): number {
  const fx = clamp((px + HALF) / PACE, 0, GRID - 1.001), fz = clamp((pz + HALF) / PACE, 0, GRID - 1.001);
  const ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz, c = iz * GRID + ix, h = w.height;
  const a = h[c]!, b = h[c + 1]!, e = h[c + GRID]!, f = h[c + GRID + 1]!;
  return u + v < 1 ? a + (b - a) * u + (e - a) * v : f + (e - f) * (1 - u) + (b - f) * (1 - v);
}
/** La salida: a cuántos metros queda la fila y qué tan ancho y largo es el piso parejo a su alrededor. */
export const LINE = 34;
const PAD = { side: 34, back: 26, front: 44, blend: 48 };
/** Metros desde el arco de la meta hasta el control donde se para: la meta se cruza a fondo y después se va frenando. */
export const RUNOFF = 130;
/** La frenada y el campamento de la meta: piso parejo desde el arco hacia adelante. Antes del arco el terreno queda como estaba. */
const CAMP = { side: 32, from: 5, to: RUNOFF + 80, blend: 44, front: 80, back: 18 };
export const cellAt = (px: number, pz: number): number => clamp(Math.round((pz + HALF) / PACE), 0, GRID - 1) * GRID + clamp(Math.round((px + HALF) / PACE), 0, GRID - 1);
/** Piso en un punto. `ny` es qué tan plano está (1 = plano). */
export function worldSurface(w: World, px: number, pz: number, y: number, ny: number): Surface {
  if (y < w.waterY - 0.1) return 'agua';
  const o = cellAt(px, pz) * 4, k = w.kind;
  if (k[o + 3]! > 110) return 'grava';
  if (ny < 0.8) return 'roca';
  if (k[o + 1]! > 127) return w.soils[1];
  if (k[o]! > 127) return w.soils[0];
  return k[o + 2]! > 127 ? w.soils[2] : w.soils[3];
}
/** Si aquí hay nieve encima, aunque debajo vaya una huella de tierra. */
export const snowy = (w: World, px: number, pz: number): boolean => w.soils[0] === 'nieve' && w.kind[cellAt(px, pz) * 4]! > 100;
/** Aspereza: se siente en la suspensión, no se dibuja. */
export function worldBump(w: World, px: number, pz: number): number {
  const o = cellAt(px, pz) * 4, k = w.kind, soft = Math.max(k[o]! * 0.7, k[o + 1]!, k[o + 3]! * 0.6) / 255;
  return lerp(0.045, 0.01, soft) * (noise(px * 0.42, pz * 0.42, 7) + 0.6 * noise(px * 0.95, pz * 0.95, 8));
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
function wander(h: Float32Array, from: [number, number], to: [number, number], used: Uint8Array, ease: number): [number, number][] {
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
      // Redondeado como se guarda: si no, en lo plano el mismo costo parece menor una y otra vez y no termina nunca.
      const g = Math.fround(cost[c]! + far * (1 + (slope / ease) ** 2 + (q < 1 ? 60 : 0) + used[o]! * 0.9));
      if (g < cost[o]!) { cost[o] = g; back[o] = c; add([g + Math.hypot(nx - bx, nz - bz), o]); }
    }
  }
  const out: [number, number][] = [];
  for (let c = b; c >= 0; c = back[c]!) out.push([(c % WAY) * WAYSTEP - HALF, Math.floor(c / WAY) * WAYSTEP - HALF]);
  return out.reverse();
}

/** `marks`: a qué altura de la ruta (m) queda cada hito. */
export interface Way { x: Float32Array; z: Float32Array; y: Float32Array; n: number; marks: number[] }
/** Rutas distintas entre los mismos hitos. La primera es la conocida; las demás las usan los rivales. */
export const ROUTES = 3;
/** Cuántos cuadros (de 32 m) se apartan las rutas entre sí. */
const APART = 5;
/** Una ruta que pasa por todas las paradas, con las esquinas redondeadas y puntos parejos. */
function trail(h: Float32Array, stops: [number, number][], step: number, used: Uint8Array, ease: Land['ease']): { xs: number[]; zs: number[] } {
  let line: [number, number][] = [];
  for (let i = 1; i < stops.length; i++) { const leg = wander(h, stops[i - 1]!, stops[i]!, used, ease(i, i === stops.length - 1)); line.push(...(i > 1 ? leg.slice(1) : leg)); }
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

/** Lo último que se desgastó: cambiar los hitos no obliga a repetirlo. */
let kept: { id: string; raw: Raw } | null = null;
/** Salida e hitos al azar, siempre los mismos para el mismo número. Ni pegados entre sí ni en una ladera. */
export function shuffle(land: Land, { h, k }: Raw, luck: number): Stop[] {
  const r = rng(luck * 7919 + 13), names = [...land.names], out: Stop[] = [], count = land.stops.length;
  for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [names[i], names[j]] = [names[j]!, names[i]!]; }
  for (let i = 0; i < count; i++) {
    const last = i === count - 1, [x0, z0, x1, z1] = land.zone(i, last), was = out[i - 1];
    let best = Infinity, at: [number, number] = [(x0 + x1) / 2, (z0 + z1) / 2];
    for (let n = 0; n < 90; n++) {
      const x = lerp(x0, x1, r()), z = lerp(z0, z1, r()), c = Math.round((z + HALF) / 8) * LOW + Math.round((x + HALF) / 8), y = h[c]!;
      const slope = Math.hypot(h[c + 8]! - h[c - 8]!, h[c + 8 * LOW]! - h[c - 8 * LOW]!) / 128, far = was ? Math.hypot(x - was.x, z - was.z) : 2200;
      let e = r() * 1.2 + slope * 9 + (y < 3 ? 50 : 0) + k[c * 3 + 1]! + (far < 1400 ? (1400 - far) / 120 : far > 2900 ? (far - 2900) / 500 : 0);
      // Sin devolverse por donde venía: ahí la ruta haría una horquilla que ningún carro toma bien.
      if (was && i > 1) { const p = out[i - 2]!, turn = ((x - was.x) * (was.x - p.x) + (z - was.z) * (was.z - p.z)) / (far * Math.hypot(was.x - p.x, was.z - p.z) || 1); e += Math.max(0, -0.1 - turn) * 9; }
      for (const o of out) e += Math.max(0, 1150 - Math.hypot(x - o.x, z - o.z)) / 130;
      if (e < best) { best = e; at = [x, z]; }
    }
    out.push({ name: i ? names[i - 1]! : 'Salida', x: at[0], z: at[1] });
  }
  return out;
}
/** Arma el mundo y sus rutas. `step` = metros entre puntos del camino; con `luck`, los hitos salen al azar. */
export function buildWorld(land: Land, step: number, luck?: number): { world: World; ways: Way[] } {
  const seed = land.seed;
  // Dos tierras con la misma forma y semilla son el mismo terreno: solo cambian las paradas.
  const same = `${land.look ?? land.id} ${seed}`;
  if (kept?.id !== same) { kept = null; const raw = land.rough(seed); erode(raw.h, raw.k, seed, land.drops); kept = { id: same, raw }; }
  const { h, k } = kept.raw, hills = land.hills(seed), STOPS = luck === undefined ? land.stops : shuffle(land, kept.raw, luck);
  // Cada hito busca cerca un sitio plano y algo alto.
  const snap = (p: { x: number; z: number }): [number, number] => {
    let best = Infinity, at: [number, number] = [p.x, p.z];
    for (let dz = -224; dz <= 224; dz += 32) for (let dx = -224; dx <= 224; dx += 32) {
      const gx = Math.round((p.x + dx + HALF) / 8), gz = Math.round((p.z + dz + HALF) / 8), c = gz * LOW + gx, y = h[c]!;
      const e = Math.hypot(h[c + 4]! - h[c - 4]!, h[c + 4 * LOW]! - h[c - 4 * LOW]!) * 1.6 - Math.min(y, 400) * (land.low ? -0.09 : 0.03) + Math.hypot(dx, dz) * 0.012 + (y < 2 ? 200 : 0) + k[c * 3 + 1]! * (land.sea ? 0 : 9) + hills.reduce((a, d) => a + (Math.hypot(p.x + dx - d.x, p.z + dz - d.z) < d.r * 1.25 ? 60 : 0), 0);
      if (e < best) { best = e; at = [p.x + dx, p.z + dz]; }
    }
    return at;
  };
  const stops = STOPS.map(snap);
  const used = new Uint8Array(WAY * WAY), trails = Array.from({ length: ROUTES }, () => trail(h, stops, step, used, land.ease)), { xs, zs } = trails[0]!;
  const n = xs.length, height = finer(h, LOW), kind = new Uint8Array(GRID * GRID * 4);
  // Lo fino que la malla gruesa no trae: piedra viva en lo rojo, matas en el páramo.
  for (let gz = 0; gz < GRID; gz++) for (let gx = 0; gx < GRID; gx++) {
    const c = gz * GRID + gx, o = (gz >> 1) * LOW + (gx >> 1), o2 = Math.min(LOW - 1, (gz + 1) >> 1) * LOW + Math.min(LOW - 1, (gx + 1) >> 1);
    let soft = 0;
    for (let q = 0; q < 3; q++) { const v = (k[o * 3 + q]! + k[o2 * 3 + q]!) / 2; kind[c * 4 + q] = clamp(v, 0, 1) * 255; if (q < 2) soft += v; }
    if (soft < 0.9) height[c]! += (noise(gx * 0.17, gz * 0.17, seed + 61) * 1.5 + noise(gx * 0.43, gz * 0.43, seed + 62) * 0.55) * (1 - soft);
  }
  const world: World = { seed, land: land.palette ?? land.look ?? land.id, soils: land.soils, height, kind, waterY: land.sea ? 0 : -60, hitos: [], goal: { x: 0, z: 0, h: 0 }, plots: [] };
  // Las rutas, de una en una: se alisa su altura y el terreno se acomoda a ellas. Donde se encuentran manda la que ya
  // estaba; si no, quedarían escalones. A trechos se ve la huella de los que pasaron antes.
  const near = new Float32Array(GRID * GRID).fill(1e9), mine = new Float32Array(GRID * GRID), aim = new Float32Array(GRID * GRID), REACH = 34, cells = Math.ceil(REACH / PACE);
  for (const { xs, zs } of trails) {
    const n = xs.length, touched: number[] = [];
    let y = new Float32Array(n);
    for (let i = 0; i < n; i++) y[i] = Math.max(1.2, worldY(world, xs[i]!, zs[i]!));
    const steep = (): boolean => { for (let i = 1; i < n; i++) if (Math.abs(y[i]! - y[i - 1]!) > land.grade * step) return true; return false; };
    // Con `tied`, donde se encuentra con una ruta ya hecha llega a la altura de esa, y la diferencia se reparte en una cuesta.
    const hold = land.tied ? Float32Array.from(xs, (x, i) => 1 - smooth(8, 26, near[Math.round((zs[i]! + HALF) / PACE) * GRID + Math.round((x + HALF) / PACE)]!)) : null, set = y;
    const tie = (): void => { if (hold) for (let i = 0; i < n; i++) y[i] = lerp(y[i]!, set[i]!, hold[i]!); };
    // Tres pasadas, y más si queda una cuesta que un carro pesado no sube.
    for (let t = 0; t < 3 || (t < (land.tied ? 90 : 26) && steep()); t++) { const out = new Float32Array(n), R = 9; let sum = 0; for (let d = -R; d <= R; d++) sum += y[clamp(d, 0, n - 1)]!; for (let i = 0; i < n; i++) { out[i] = sum / (2 * R + 1); sum += y[Math.min(n - 1, i + R + 1)]! - y[Math.max(0, i - R)]!; } y = out; tie(); }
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
  // El campamento de la salida: piso parejo y despejado, para que quepan todos en fila con sus carpas.
  {
    const at = Math.round(LINE / step), px = xs[at]!, pz = zs[at]!, h = Math.atan2(xs[at + 2]! - xs[at - 2]!, zs[at + 2]! - zs[at - 2]!), sin = Math.sin(h), cos = Math.cos(h), y = Math.max(1.6, worldY(world, px, pz)), R = Math.ceil((PAD.side + PAD.front + PAD.blend) / PACE), cx = Math.round((px + HALF) / PACE), cz = Math.round((pz + HALF) / PACE);
    for (let gz = Math.max(0, cz - R); gz <= Math.min(GRID - 1, cz + R); gz++) for (let gx = Math.max(0, cx - R); gx <= Math.min(GRID - 1, cx + R); gx++) {
      const dx = gx * PACE - HALF - px, dz = gz * PACE - HALF - pz, side = dx * cos - dz * sin, along = dx * sin + dz * cos, q = Math.hypot(Math.max(0, Math.abs(side) - PAD.side), Math.max(0, along - PAD.front, -PAD.back - along)), c = gz * GRID + gx;
      if (q >= PAD.blend) continue;
      height[c] = lerp(y, height[c]!, smooth(0, PAD.blend, q));
      if (q < 3) near[c] = 0;
    }
  }
  // Y el de la meta: el tramo para ir frenando y el campamento. Sigue de frente a como se llega,
  // con un giro leve si así el terreno queda más parecido a como era.
  {
    const [gx0, gz0] = stops[stops.length - 1]!;
    let at = n - 1, best = Infinity;
    for (let i = Math.max(0, n - Math.round(400 / step)); i < n; i++) { const q = Math.hypot(xs[i]! - gx0, zs[i]! - gz0); if (q < best) { best = q; at = i; } }
    const px = xs[at]!, pz = zs[at]!, a = Math.max(0, at - Math.round(36 / step)), way = Math.atan2(px - xs[a]!, pz - zs[a]!);
    const low = land.sea ? 1.8 : -1e9, y = Math.max(low, worldY(world, px, pz)), f0 = clamp((y - worldY(world, px - Math.sin(way) * 12, pz - Math.cos(way) * 12)) / 12, -0.15, 0.15);
    // Arranca con la pendiente que trae la ruta, sigue con `f1` en la frenada y `f2` en el campamento, sin quiebres.
    const ease = (v: number): number => (v <= 0 ? 0 : v < 40 ? (v * v) / 80 : v - 20), line = (v: number, f1: number, f2: number): number => Math.max(low, y + f0 * (v - ease(v)) + f1 * (ease(v) - ease(v - RUNOFF + 20)) + f2 * ease(v - RUNOFF + 20));
    let h = way, f1 = 0, f2 = 0;
    best = Infinity;
    for (let o = -20; o <= 20; o += 10) {
      const q = way + (o * Math.PI) / 180, sin = Math.sin(q), cos = Math.cos(q), was: [number, number][] = [];
      for (let v = 15; v <= CAMP.to + 30; v += 15) for (const d of [-26, 0, 26]) was.push([Math.min(v, CAMP.to), worldY(world, px + sin * v + cos * d, pz + cos * v - sin * d)]);
      for (let u = -4; u <= 4; u++) for (let v = -2; v <= 2; v++) {
        let cost = 0;
        for (const [k, g] of was) cost = Math.max(cost, Math.abs(line(k, u * 0.03, v * 0.03) - g));
        cost += Math.abs(o) * 0.15 + Math.abs(u) * 0.2;
        if (cost < best) { best = cost; h = q; f1 = u * 0.03; f2 = v * 0.03; }
      }
    }
    world.goal = { x: px, z: pz, h };
    // Entre más haya que mover, más ancha la ladera que lo une con lo de alrededor.
    const sin = Math.sin(h), cos = Math.cos(h), blend = clamp(best * 2, CAMP.blend, 90), R = Math.ceil((CAMP.to + CAMP.front) / PACE) + 2, cx = Math.round((px + HALF) / PACE), cz = Math.round((pz + HALF) / PACE);
    for (let gz = Math.max(0, cz - R); gz <= Math.min(GRID - 1, cz + R); gz++) for (let gx = Math.max(0, cx - R); gx <= Math.min(GRID - 1, cx + R); gx++) {
      const dx = gx * PACE - HALF - px, dz = gz * PACE - HALF - pz, side = Math.abs(dx * cos - dz * sin), along = dx * sin + dz * cos, c = gz * GRID + gx, wide = lerp(20, CAMP.side, smooth(RUNOFF - 50, RUNOFF, along));
      const q = Math.hypot(Math.max(0, side - wide) / blend, Math.max(0, along - CAMP.to) / CAMP.front, Math.max(0, CAMP.from - along) / CAMP.back);
      if (q >= 1) continue;
      height[c] = lerp(line(clamp(along, 0, CAMP.to), f1, f2), height[c]!, smooth(0, 1, q));
      if (q < 0.06) near[c] = 0;
      // La huella de todos los que ya frenaron por ahí.
      if (along > 0 && along < CAMP.to - 12) kind[c * 4 + 3] = Math.max(kind[c * 4 + 3]!, 215 * (1 - smooth(4, 9, side)));
    }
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
  world.plots = plant(world, near, seed, land.sow, land.thick);
  if (land.town) raise(world, land.town, seed, trails, stops[land.town.at]!, step);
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
const GIRTH: Partial<Record<Prop['kind'], number>> = { cactus: 0.35, dividivi: 0.4, piedra: 0.9, pilar: 1.1, frailejon: 0.3, montonsal: 1.9, roble: 0.42, pino: 0.38, pinonevado: 0.38, palma: 0.32, colmillo: 0.7, hielo: 0.8, camello: 0.75 };
function plant(w: World, near: Float32Array, seed: number, sow: Land['sow'], thick = 26): Prop[][] {
  const r = rng(seed * 7 + 3), plots: Prop[][] = Array.from({ length: PLOTS * PLOTS }, () => []);
  for (let pz = 0; pz < PLOTS; pz++) for (let px = 0; px < PLOTS; px++) {
    const list = plots[pz * PLOTS + px]!, clump = Array.from({ length: 3 }, () => [22 + r() * (PLOT - 44), 22 + r() * (PLOT - 44)] as const);
    for (let i = 0; i < thick; i++) {
      const g = clump[i % 3]!, tight = r() < 0.6;
      const x = clamp((tight ? g[0] + (r() - 0.5) * 44 : r() * PLOT) + px * PLOT, 1, SIDE - 9) - HALF, z = clamp((tight ? g[1] + (r() - 0.5) * 44 : r() * PLOT) + pz * PLOT, 1, SIDE - 9) - HALF;
      const c = cellAt(x, z), dice = r(), grow = r(), rot = r() * Math.PI * 2, tint = r();
      if (near[c]! < 8.5) continue;
      const y = worldY(w, x, z);
      if (y < w.waterY + 0.9) continue;
      const steep = Math.hypot(worldY(w, x + 3, z) - worldY(w, x - 3, z), worldY(w, x, z + 3) - worldY(w, x, z - 3)) / 6, sand = w.kind[c * 4]! / 255, salt = w.kind[c * 4 + 1]! / 255, high = w.kind[c * 4 + 2]! / 255;
      const what = sow(dice, grow, steep, sand, salt, high);
      if (!what) continue;
      const [kind, size] = what;
      // Lo grande, más lejos del camino.
      if (near[c]! < 9 + (GIRTH[kind] ?? 0) * size * 3) continue;
      list.push({ kind, x, y: y - 0.1, z, s: 0, d: 0, size, rot: kind === 'dividivi' ? 0.7 + (rot - 3) * 0.06 : rot, r: (GIRTH[kind] ?? 0) * size, tint });
    }
  }
  return plots;
}
