// DAKART: arma la pista de un mapa. De la lista de tramos sale la línea del centro cada dos metros;
// de ahí, el terreno (una cuadrícula de alturas) y una sola función, `ground`, que dice qué hay debajo
// de cualquier punto. La usan la física y el dibujo: lo que se ve es lo que se pisa.
//
// Ejes: x a la izquierda cuando se mira hacia +z, y arriba. Rumbo 0 = +z. Curva positiva = izquierda.

import type { MapDef, PropKind, Surface } from './maps.ts';
import { clamp, fbm, lerp, noise, rng, smooth } from './util.ts';
import { worldBump, worldSurface, worldY, type World } from './world.ts';

export const STEP = 2;
export const CELL = 4;
/** Hombro de la vía: aquí la vía se funde con el terreno. */
export const SHOULDER = 5;

export interface Jump {
  /** Donde termina la rampa. */
  at: number;
  height: number;
  /** Largo del vacío (0 = salto simple). */
  gap: number;
}
export interface Prop {
  kind: PropKind;
  x: number;
  y: number;
  z: number;
  s: number;
  d: number;
  size: number;
  rot: number;
  /** 0 = se atraviesa. */
  r: number;
  tint: number;
}
export interface Track {
  map: MapDef;
  /** Mundo abierto (la Travesía): la altura y el piso salen de aquí y no de la vía. */
  world?: World;
  /** Cuántas muestras hay, una cada STEP metros. */
  n: number;
  length: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  h: Float32Array;
  k: Float32Array;
  bank: Float32Array;
  /** Altura sin rampas de salto: la que sigue el terreno. */
  base: Float32Array;
  hole: Uint8Array;
  ford: Uint8Array;
  surface: Surface[];
  jumps: Jump[];
  fords: [number, number][];
  waterY: number;
  /** Línea buena (metros desde el centro) y velocidad a la que se puede pasar. */
  /** Solo en la Travesía: dónde queda cada hito en esta ruta, y las otras rutas entre los mismos hitos. */
  marks?: number[];
  /** A qué velocidad se pasa cada lomo sin salir volando. No depende de qué tan bien se maneje. */
  lift?: Float32Array;
  ways?: Track[];
  line: Float32Array;
  pace: Float32Array;
  grid: { x0: number; z0: number; w: number; d: number; height: Float32Array; dist: Float32Array; near: Int32Array };
  props: Prop[];
  /** Adornos con choque, por tramo de 16 m. */
  solids: Prop[][];
}
export interface Ground {
  y: number;
  nx: number;
  ny: number;
  nz: number;
  s: number;
  d: number;
  i: number;
  surface: Surface;
}

export const GRIP: Record<Surface, number> = {
  asfalto: 1.12,
  metal: 0.94,
  roca: 0.96,
  grava: 0.88,
  sal: 0.9,
  arena: 0.76,
  barro: 0.76,
  pasto: 0.68,
  nieve: 0.6,
  hielo: 0.4,
  agua: 0.55,
};
/** Freno al rodar: cuánto se hunde la llanta. */
export const DRAG: Record<Surface, number> = {
  asfalto: 0.012,
  metal: 0.012,
  roca: 0.018,
  grava: 0.022,
  sal: 0.018,
  arena: 0.045,
  barro: 0.036,
  pasto: 0.05,
  nieve: 0.034,
  hielo: 0.012,
  agua: 0.13,
};

interface Plan {
  k: number[];
  jumps: Jump[];
  fords: [number, number][];
}
function readPlan(plan: string): Plan {
  const k: number[] = [], jumps: Jump[] = [], fords: [number, number][] = [];
  const push = (meters: number, v: number): void => {
    for (let i = 0, n = Math.round(meters / STEP); i < n; i++) k.push(v);
  };
  for (const token of plan.trim().split(/\s+/)) {
    const type = token[0]!;
    const [a = 0, b = 60] = token.slice(1).split('/').map(Number);
    if (type === 's') push(a, 0);
    else if (type === 'l') push(((a * Math.PI) / 180) * b, 1 / b);
    else if (type === 'r') push(((a * Math.PI) / 180) * b, -1 / b);
    else if (type === 'j') {
      push(34, 0);
      jumps.push({ at: k.length * STEP, height: a, gap: 0 });
      push(56, 0);
    } else if (type === 'g') {
      push(46, 0);
      jumps.push({ at: k.length * STEP, height: 2.3, gap: a });
      push(a + 62, 0);
    } else if (type === 'w') {
      push(10, 0);
      fords.push([k.length * STEP, k.length * STEP + a]);
      push(a + 10, 0);
    } else throw new Error(`Tramo desconocido: ${token}`);
  }
  return { k, jumps, fords };
}

function blur(a: ArrayLike<number>, r: number, times: number): Float32Array {
  let src = Float32Array.from(a as ArrayLike<number>);
  const n = src.length;
  for (let t = 0; t < times; t++) {
    const out = new Float32Array(n);
    let sum = 0;
    for (let i = -r; i <= r; i++) sum += src[clamp(i, 0, n - 1)]!;
    for (let i = 0; i < n; i++) {
      out[i] = sum / (2 * r + 1);
      sum += src[clamp(i + r + 1, 0, n - 1)]! - src[clamp(i - r, 0, n - 1)]!;
    }
    src = out;
  }
  return src;
}

const RAMP = 16;

export function buildTrack(map: MapDef): Track {
  const plan = readPlan(map.plan);
  const n = plan.k.length;
  const k = blur(plan.k, 4, 2);
  const x = new Float32Array(n), z = new Float32Array(n), h = new Float32Array(n);
  let head = 0;
  for (let i = 1; i < n; i++) {
    head += ((k[i - 1]! + k[i]!) / 2) * STEP;
    h[i] = head;
    const mid = (h[i - 1]! + head) / 2;
    x[i] = x[i - 1]! + Math.sin(mid) * STEP;
    z[i] = z[i - 1]! + Math.cos(mid) * STEP;
  }

  // Altura: lomas suaves, bajada general y vados a la altura del agua.
  const raw = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const s = i * STEP;
    raw[i] = fbm(s / map.wave, 3.7, map.seed, 3) * map.hills * 1.7 + (map.fall ?? 0) * s;
  }
  let base = blur(raw, 8, 2);
  let low = Infinity;
  for (const v of base) low = Math.min(low, v);
  const waterY = map.sea ? low - 2.2 : low - 0.4;
  if (plan.fords.length) {
    for (let i = 0; i < n; i++) {
      const s = i * STEP;
      for (const [a, b] of plan.fords) {
        const away = s < a ? a - s : s > b ? s - b : 0;
        base[i] = lerp(waterY - 0.34, base[i]!, smooth(0, 70, away));
      }
    }
    base = blur(base, 3, 1);
  }
  const y = Float32Array.from(base);
  const hole = new Uint8Array(n), ford = new Uint8Array(n);
  for (const j of plan.jumps) {
    for (let i = Math.floor((j.at - RAMP) / STEP); i * STEP <= j.at; i++) {
      const t = clamp((i * STEP - (j.at - RAMP)) / RAMP, 0, 1);
      y[i]! += j.height * t * t * (1.5 - 0.5 * t);
    }
    for (let i = Math.floor(j.at / STEP) + 1; i * STEP < j.at + j.gap; i++) hole[i] = 1;
  }
  for (const [a, b] of plan.fords) for (let i = Math.floor(a / STEP); i * STEP <= b; i++) ford[i] = 1;

  const bank = new Float32Array(n);
  for (let i = 0; i < n; i++) bank[i] = clamp(k[i]! * -3.2, -0.09, 0.09);
  const surface: Surface[] = [];
  for (let i = 0; i < n; i++) {
    let now = map.road;
    for (const [from, what] of map.parts ?? []) if (i / n >= from) now = what;
    surface.push(now);
  }

  const grid = buildGrid(map, n, x, z, h, base, hole, waterY);
  const track: Track = {
    map, n, length: (n - 1) * STEP, x, y, z, h, k, bank, base, hole, ford, surface,
    jumps: plan.jumps, fords: plan.fords, waterY,
    line: new Float32Array(n), pace: new Float32Array(n), grid, props: [], solids: [],
  };
  racingLine(track);
  scatter(track);
  return track;
}

/** Terreno: cerca de la vía sigue su altura; lejos, las lomas y paredes del mapa. */
function buildGrid(map: MapDef, n: number, x: Float32Array, z: Float32Array, h: Float32Array, base: Float32Array, hole: Uint8Array, waterY: number): Track['grid'] {
  const margin = 220;
  let ax = Infinity, bx = -Infinity, az = Infinity, bz = -Infinity;
  for (let i = 0; i < n; i++) {
    ax = Math.min(ax, x[i]!); bx = Math.max(bx, x[i]!);
    az = Math.min(az, z[i]!); bz = Math.max(bz, z[i]!);
  }
  const x0 = Math.floor((ax - margin) / CELL) * CELL, z0 = Math.floor((az - margin) / CELL) * CELL;
  const w = Math.ceil((bx + margin - x0) / CELL) + 1, d = Math.ceil((bz + margin - z0) / CELL) + 1;
  const near = new Int32Array(w * d).fill(-1);
  const best = new Float32Array(w * d).fill(1e9);
  const sum = new Float32Array(w * d), weight = new Float32Array(w * d);
  const R = 72;
  const paint = (step: number, radius: number, blend: boolean): void => {
    const cells = Math.ceil(radius / CELL);
    for (let i = 0; i < n; i += step) {
      const cx = Math.round((x[i]! - x0) / CELL), cz = Math.round((z[i]! - z0) / CELL);
      for (let gz = Math.max(0, cz - cells); gz <= Math.min(d - 1, cz + cells); gz++) {
        const dz = z0 + gz * CELL - z[i]!;
        for (let gx = Math.max(0, cx - cells); gx <= Math.min(w - 1, cx + cells); gx++) {
          const dx = x0 + gx * CELL - x[i]!;
          const q = dx * dx + dz * dz;
          if (q > radius * radius) continue;
          const c = gz * w + gx;
          if (q < best[c]!) { best[c] = q; near[c] = i; }
          if (blend) {
            const f = 1 / ((q + 4) * (q + 4));
            sum[c]! += base[i]! * f;
            weight[c]! += f;
          }
        }
      }
    }
  };
  paint(2, R, true);
  paint(1, 12, false);
  paint(14, margin, false);
  const height = new Float32Array(w * d), dist = new Float32Array(w * d);
  const land = map.land;
  let mean = 0;
  for (const v of base) mean += v / n;
  for (let gz = 0; gz < d; gz++) {
    for (let gx = 0; gx < w; gx++) {
      const c = gz * w + gx;
      const px = x0 + gx * CELL, pz = z0 + gz * CELL;
      const i = near[c]!;
      const away = i < 0 ? margin : Math.sqrt(best[c]!);
      dist[c] = away;
      const road = weight[c]! > 0 ? sum[c]! / weight[c]! : i >= 0 ? base[i]! : mean;
      const wild = fbm(px / land.size, pz / land.size, map.seed + 5, 4) * land.amp;
      const edge = away - map.half;
      let far = road + wild * 0.75 + smooth(land.at, land.at + land.rise, edge) * land.wall * (0.75 + 0.5 * noise(px / 46, pz / 46, map.seed + 9));
      far += smooth(60, 200, edge) * (land.amp * 0.8 + land.wall * 0.3);
      if (map.sea && i >= 0) {
        const side = (px - x[i]!) * Math.cos(h[i]!) - (pz - z[i]!) * Math.sin(h[i]!);
        if (side * map.sea > 0) far = road - 1.2 - smooth(6, 44, edge) * 9 + wild * 0.12;
      }
      let y = lerp(road, far, smooth(3, 16 + land.at * 0.4, edge));
      // Junto a la vía el terreno queda apenas por debajo: ahí se ve y se pisa la vía.
      if (edge < 3) y = road - 0.55;
      if (i >= 0 && hole[i] && edge < 40) y = Math.min(y, road - 11);
      if (map.water && !map.sea && away > R) y = Math.max(y, waterY + 1);
      height[c] = y;
    }
  }
  return { x0, z0, w, d, height, dist, near };
}

export function gridHeight(t: Track, px: number, pz: number): number {
  if (t.world) return worldY(t.world, px, pz);
  const g = t.grid;
  const fx = clamp((px - g.x0) / CELL, 0, g.w - 1.001), fz = clamp((pz - g.z0) / CELL, 0, g.d - 1.001);
  const ix = Math.floor(fx), iz = Math.floor(fz);
  const u = fx - ix, v = fz - iz, c = iz * g.w + ix;
  const a = g.height[c]!, b = g.height[c + 1]!, e = g.height[c + g.w]!, f = g.height[c + g.w + 1]!;
  // Los mismos dos triángulos que se dibujan.
  return u + v < 1 ? a + (b - a) * u + (e - a) * v : f + (e - f) * (1 - u) + (b - f) * (1 - v);
}

/** Muestra de la vía más cercana. Con `hint` busca solo alrededor; en un mundo abierto, `low` y `high` dicen en qué tramo. */
export function nearest(t: Track, px: number, pz: number, hint = -1, low = 0, high = t.n - 1): number {
  let from = 0, to = t.n - 1;
  if (t.world && hint < 0) {
    let q = Infinity, best = low;
    for (let i = low; i <= high; i += 8) { const e = (px - t.x[i]!) ** 2 + (pz - t.z[i]!) ** 2; if (e < q) { q = e; best = i; } }
    from = Math.max(low, best - 8);
    to = Math.min(high, best + 8);
  } else if (hint >= 0) {
    from = Math.max(0, hint - 5);
    to = Math.min(t.n - 1, hint + 5);
  } else {
    const g = t.grid;
    const gx = clamp(Math.round((px - g.x0) / CELL), 0, g.w - 1), gz = clamp(Math.round((pz - g.z0) / CELL), 0, g.d - 1);
    const i = g.near[gz * g.w + gx]!;
    if (i >= 0) {
      from = Math.max(0, i - 16);
      to = Math.min(t.n - 1, i + 16);
    }
  }
  let best = from, q = Infinity;
  for (let i = from; i <= to; i++) {
    const dx = px - t.x[i]!, dz = pz - t.z[i]!, e = dx * dx + dz * dz;
    if (e < q) { q = e; best = i; }
  }
  return best;
}

/** De un punto del mundo a la vía: metros recorridos y metros desde el centro. */
export function project(t: Track, px: number, pz: number, hint: number, out: { s: number; d: number; i: number }): void {
  const i = nearest(t, px, pz, hint);
  const sin = Math.sin(t.h[i]!), cos = Math.cos(t.h[i]!);
  const dx = px - t.x[i]!, dz = pz - t.z[i]!;
  const d = dx * cos - dz * sin;
  const along = (dx * sin + dz * cos) / Math.max(0.3, 1 - t.k[i]! * d);
  out.i = i;
  out.d = d;
  out.s = clamp(i * STEP + clamp(along, -STEP, STEP), 0, t.length);
}

function sample(a: Float32Array, s: number): number {
  const f = clamp(s / STEP, 0, a.length - 1.001), i = Math.floor(f);
  return a[i]! + (a[i + 1]! - a[i]!) * (f - i);
}
/** De la vía al mundo. */
export function place(t: Track, s: number, d: number): { x: number; y: number; z: number; h: number } {
  const h = sample(t.h, s);
  const x = sample(t.x, s) + Math.cos(h) * d, z = sample(t.z, s) - Math.sin(h) * d;
  return { x, y: heightAt(t, s, d, x, z), z, h };
}

/** Altura del piso, sabiendo dónde queda en la vía. */
export function heightAt(t: Track, s: number, d: number, px: number, pz: number): number {
  if (t.world) return worldY(t.world, px, pz);
  const off = Math.abs(d) - t.map.half;
  const f = clamp(s / STEP, 0, t.n - 1.001), i = Math.floor(f);
  if (off >= SHOULDER || (t.hole[i]! | t.hole[i + 1]!) !== 0) return gridHeight(t, px, pz);
  // La rampa cae de golpe al terminar: entre esa muestra y la siguiente no se promedia.
  const a = t.y[i]!, b = t.y[i + 1]!;
  const center = b - a < -0.9 ? (f - i < 0.5 ? a : b) : a + (b - a) * (f - i);
  const road = center + (t.bank[i]! + (t.bank[i + 1]! - t.bank[i]!) * (f - i)) * d - (d * d) / (t.map.half * t.map.half) * 0.05;
  if (off <= 0) return road;
  return lerp(road, gridHeight(t, px, pz) - 0.06, smooth(0, SHOULDER, off));
}

/** Baches: se sienten en la suspensión; no se dibujan. */
export function bump(t: Track, s: number, d: number): number {
  const rough = t.map.bumps * (Math.abs(d) > t.map.half ? 2.2 : 1);
  return rough * (noise(s * 0.42, d * 0.5, 7) + 0.6 * noise(s * 0.95, d * 1.1, 8));
}

const EPS = 0.45;
const where = { s: 0, d: 0, i: 0 };
/** Qué hay debajo de un punto: altura, inclinación y piso. */
export function ground(t: Track, px: number, pz: number, hint: number, out: Ground, rough = true): Ground {
  project(t, px, pz, hint, where);
  const { s, d, i } = where;
  if (t.world) {
    const w = t.world, y = worldY(w, px, pz), gx = clamp((worldY(w, px + 0.7, pz) - worldY(w, px - 0.7, pz)) / 1.4, -1.6, 1.6), gz = clamp((worldY(w, px, pz + 0.7) - worldY(w, px, pz - 0.7)) / 1.4, -1.6, 1.6), l = Math.sqrt(gx * gx + 1 + gz * gz);
    out.y = rough ? y + worldBump(w, px, pz) : y;
    out.nx = -gx / l; out.ny = 1 / l; out.nz = -gz / l;
    out.s = s; out.d = d; out.i = i;
    out.surface = worldSurface(w, px, pz, y, out.ny);
    return out;
  }
  const sin = Math.sin(t.h[i]!), cos = Math.cos(t.h[i]!);
  // Sin funciones de paso: esto corre miles de veces por segundo y cada una sería basura por recoger.
  let y = heightAt(t, s, d, px, pz);
  let ys = heightAt(t, s + EPS, d, px + sin * EPS, pz + cos * EPS), yd = heightAt(t, s, d + EPS, px + cos * EPS, pz - sin * EPS);
  if (rough) { y += bump(t, s, d); ys += bump(t, s + EPS, d); yd += bump(t, s, d + EPS); }
  const gs = clamp((ys - y) / EPS, -1.6, 1.6), gd = clamp((yd - y) / EPS, -1.6, 1.6);
  const nx = -(gs * sin + gd * cos), nz = -(gs * cos - gd * sin);
  const len = Math.sqrt(nx * nx + 1 + nz * nz);
  out.y = y;
  out.nx = nx / len;
  out.ny = 1 / len;
  out.nz = nz / len;
  out.s = s;
  out.d = d;
  out.i = i;
  const off = Math.abs(d) - t.map.half;
  out.surface = (t.ford[i] && off < 8) || (t.map.water && y < t.waterY - 0.1) ? 'agua' : off > 0.6 ? t.map.off : t.surface[i]!;
  return out;
}

/** Línea de carrera: el camino más recto que cabe en la vía, y a qué velocidad se puede tomar. */
function racingLine(t: Track): void {
  const { n, line, pace } = t;
  const room = t.map.half - 1.5;
  for (let round = 0; round < 260; round++) {
    const stride = round < 90 ? 12 : round < 180 ? 6 : 2;
    for (let i = stride; i < n - stride; i++) {
      const a = i - stride, b = i + stride;
      const ax = t.x[a]! + Math.cos(t.h[a]!) * line[a]!, az = t.z[a]! - Math.sin(t.h[a]!) * line[a]!;
      const bx = t.x[b]! + Math.cos(t.h[b]!) * line[b]!, bz = t.z[b]! - Math.sin(t.h[b]!) * line[b]!;
      const cos = Math.cos(t.h[i]!), sin = Math.sin(t.h[i]!);
      const want = ((ax + bx) / 2 - t.x[i]!) * cos - ((az + bz) / 2 - t.z[i]!) * sin;
      line[i] = clamp(line[i]! + (want - line[i]!) * 0.55, -room, room);
    }
  }
  // En los saltos se entra derecho y por el centro.
  for (const j of t.jumps) {
    for (let i = Math.floor((j.at - 40) / STEP); i * STEP < j.at + j.gap + 24 && i < n; i++) {
      const s = i * STEP;
      const w = Math.min(smooth(j.at - 40, j.at - 22, s), 1 - smooth(j.at + j.gap, j.at + j.gap + 24, s));
      if (i >= 0) line[i]! *= 1 - w;
    }
  }
  const smoothLine = blur(line, 5, 2);
  line.set(smoothLine);
  const path = new Float32Array(n);
  for (let i = 3; i < n - 3; i++) {
    const at = (j: number): [number, number] => [t.x[j]! + Math.cos(t.h[j]!) * line[j]!, t.z[j]! - Math.sin(t.h[j]!) * line[j]!];
    const [ax, az] = at(i - 3), [bx, bz] = at(i), [cx, cz] = at(i + 3);
    const h1 = Math.atan2(bx - ax, bz - az), h2 = Math.atan2(cx - bx, cz - bz);
    path[i] = Math.abs(h2 - h1) / (3 * STEP);
  }
  const bend = blur(path, 3, 1);
  for (let i = 0; i < n; i++) {
    const mu = GRIP[t.ford[i] ? 'agua' : t.surface[i]!];
    pace[i] = Math.min(70, Math.sqrt((mu * 9.81 * 0.98) / Math.max(1e-4, bend[i]!)));
  }
  for (const j of t.jumps) for (let i = Math.floor((j.at - 14) / STEP); i * STEP <= j.at; i++) pace[i] = Math.min(pace[i]!, j.gap ? 31 : 27);
  for (let i = n - 2; i >= 0; i--) {
    const mu = GRIP[t.surface[i]!], s = i * STEP;
    // En el aire no se frena.
    const flying = t.jumps.some((j) => s > j.at - 4 && s < j.at + Math.max(j.gap, 22) + 8);
    pace[i] = Math.min(pace[i]!, Math.sqrt(pace[i + 1]! ** 2 + (flying ? 0 : 2 * mu * 9.81 * 0.5 * STEP)));
  }
}

function scatter(t: Track): void {
  const { map } = t;
  const r = rng(map.seed * 7919);
  const props: Prop[] = [];
  for (const what of map.props) {
    for (let s = 10; s < t.length - 4; s += what.every * (0.6 + r() * 0.8)) {
      for (const side of [1, -1] as const) {
        if (what.side && what.side !== side) continue;
        if (map.sea === side && what.kind !== 'piedra') continue;
        const far = what.near + (what.far - what.near) * r() ** 1.7;
        const at = s + (r() - 0.5) * what.every, size = lerp(what.size[0], what.size[1], r()), rot = r() * Math.PI * 2, tint = r();
        if (at < 8 || at > t.length - 8) continue;
        const reach = (what.r ?? 0) * size;
        const d = side * (map.half + far + reach);
        const h = sample(t.h, at);
        const px = sample(t.x, at) + Math.cos(h) * d, pz = sample(t.z, at) - Math.sin(h) * d;
        // Del otro lado de una horquilla puede haber vía: ahí no se pone nada.
        const i = nearest(t, px, pz);
        const real = Math.hypot(px - t.x[i]!, pz - t.z[i]!);
        if (real < map.half + Math.min(far, 2.4) + reach - 0.4) continue;
        const from = Math.max(0, i - 3), to = Math.min(t.n - 1, i + 3);
        let hollow = false;
        for (let j = from; j <= to; j++) if (t.hole[j]) hollow = true;
        if (hollow) continue;
        project(t, px, pz, i, where);
        const y = heightAt(t, where.s, where.d, px, pz);
        if (map.water && y < t.waterY - (map.sea ? 5 : 0.1)) continue;
        const along = what.kind === 'edificio' || what.kind === 'contenedor' || what.kind === 'casa' || what.kind === 'publico' || what.kind === 'farol' || what.kind === 'aviso' || what.kind === 'grua' || what.kind === 'poste';
        props.push({ kind: what.kind, x: px, y, z: pz, s: where.s, d: where.d, size, rot: along ? t.h[i]! + (side > 0 !== (what.kind === 'casa') ? Math.PI : 0) : rot, r: reach, tint });
      }
    }
  }
  props.sort((a, b) => a.s - b.s);
  t.props = props;
  t.solids = Array.from({ length: Math.ceil(t.length / 16) + 1 }, () => []);
  for (const p of props) {
    if (p.r <= 0 || Math.abs(p.d) - p.r > map.limit + 2) continue;
    for (let b = Math.floor((p.s - p.r - 3) / 16); b <= Math.floor((p.s + p.r + 3) / 16); b++) t.solids[b]?.push(p);
  }
}
