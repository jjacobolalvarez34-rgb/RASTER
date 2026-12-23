// El terreno de RISCO, pintado punto por punto una sola vez por sala (no cuesta nada al jugar).
// Cada bioma tiene su material: ladrillo con losa (Noche), tierra con piedras y raíces (Selva),
// roca quebrada con vetas tibias (Brasa) y paneles de metal (Neón). La luz viene de arriba a la
// izquierda, se apaga hacia adentro del bloque, y las lámparas, el fuego y la lava tiñen la roca
// que tienen cerca. Colores: los de la marca mezclados entre sí y con negro.

import type { Biome } from '../../../../packages/games/risco/world.ts';

type RGB = readonly [number, number, number];
const BLUE: RGB = [46, 107, 255], BLUE_T: RGB = [92, 139, 255], GREEN: RGB = [0, 255, 133], AMBER: RGB = [255, 176, 32], RED: RGB = [255, 45, 85], GRAY: RGB = [133, 133, 133], WHITE: RGB = [242, 242, 242];
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/** Del más hondo al filo con luz. Lo oscuro tira a frío y lo claro a la luz del bioma. */
const RAMPS: Record<Biome, RGB[]> = {
  noche: [shade(BLUE, 0.045), shade(BLUE, 0.1), shade(BLUE, 0.17), shade(BLUE, 0.26), shade(mix(BLUE, BLUE_T, 0.5), 0.37), shade(BLUE_T, 0.5), shade(BLUE_T, 0.8), mix(BLUE_T, WHITE, 0.25)],
  selva: (() => {
    const earth = mix(GREEN, AMBER, 0.42), cold = mix(GREEN, BLUE, 0.4);
    return [shade(cold, 0.04), shade(cold, 0.08), shade(mix(cold, earth, 0.4), 0.13), shade(earth, 0.19), shade(earth, 0.27), shade(earth, 0.38), shade(mix(earth, GREEN, 0.5), 0.55), shade(GREEN, 0.8)];
  })(),
  brasa: (() => {
    const rock = mix(AMBER, RED, 0.22), cold = mix(RED, BLUE, 0.35);
    return [shade(cold, 0.045), shade(cold, 0.09), shade(mix(cold, rock, 0.5), 0.14), shade(rock, 0.2), shade(rock, 0.29), shade(rock, 0.4), shade(AMBER, 0.55), shade(AMBER, 0.78)];
  })(),
  neon: (() => {
    const steel = mix(GRAY, BLUE, 0.35);
    return [shade(steel, 0.09), shade(steel, 0.16), shade(steel, 0.25), shade(steel, 0.35), shade(steel, 0.48), shade(steel, 0.66), shade(BLUE_T, 0.8), mix(BLUE_T, WHITE, 0.35)];
  })(),
};

/** Una luz que tiñe la roca de alrededor. `k`: cuánto (0 a 1). */
export interface RockLight {
  x: number;
  y: number;
  r: number;
  color: RGB;
  k: number;
}
export const LIGHT_COLOR = { blanco: mix(WHITE, BLUE_T, 0.35), ambar: AMBER, rojo: mix(RED, AMBER, 0.35), azul: BLUE_T, verde: GREEN } as const;

const S = 128; // las texturas se repiten sin costura cada 128 puntos
const BT = [0.5, 8.5, 2.5, 10.5, 12.5, 4.5, 14.5, 6.5, 3.5, 11.5, 1.5, 9.5, 15.5, 7.5, 13.5, 5.5].map((v) => v / 16);
const hash = (x: number, y: number, k: number) => {
  let h = (x * 374761393 + y * 668265263 + k * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const wrap = (v: number, n: number) => ((v % n) + n) % n;
/** Ruido suave que se repite: `n` celdas en los 128 puntos. */
const noise = (x: number, y: number, n: number, k: number) => {
  const gx = (x / S) * n, gy = (y / S) * n, x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(wrap(x0, n), wrap(y0, n), k), b = hash(wrap(x0 + 1, n), wrap(y0, n), k), c = hash(wrap(x0, n), wrap(y0 + 1, n), k), d = hash(wrap(x0 + 1, n), wrap(y0 + 1, n), k);
  return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v;
};
/** Piedras: distancia a la junta más cercana, y cuál piedra es. */
const cells = (x: number, y: number, nx: number, ny: number, k: number) => {
  const gx = (x / S) * nx, gy = (y / S) * ny, cx = Math.floor(gx), cy = Math.floor(gy);
  let d1 = 9, d2 = 9, id = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const ix = wrap(cx + i, nx), iy = wrap(cy + j, ny);
      const d = Math.hypot(cx + i + 0.15 + hash(ix, iy, k) * 0.7 - gx, cy + j + 0.15 + hash(ix, iy, k + 1) * 0.7 - gy);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = hash(ix, iy, k + 2);
      } else if (d < d2) d2 = d;
    }
  return { gap: d2 - d1, id };
};

interface Texture {
  /** Luz de la textura en cada punto (alrededor de 0). */
  tone: Float32Array;
  /** Vetas que brillan (Brasa) o rendijas de luz (Neón): 0 a 1. */
  vein: Float32Array;
}
const made = new Map<Biome, Texture>();
function textureOf(biome: Biome): Texture {
  const old = made.get(biome);
  if (old) return old;
  const h = new Float32Array(S * S), flat = new Float32Array(S * S), vein = new Float32Array(S * S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      if (biome === 'noche') {
        // Ladrillo: cada pieza con su tono, juntas hundidas, y tramos rotos donde asoma la piedra.
        const row = Math.floor(y / 8), bx = Math.floor(wrap(x + (row % 2) * 8, S) / 16), mx = wrap(x + (row % 2) * 8, 16), my = y % 8;
        if (noise(x, y, 7, 21) > 0.68) {
          const c = cells(x, y, 14, 16, 31);
          h[i] = Math.min(1, c.gap * 3) * 1.6;
          flat[i] = (c.id - 0.6) * 0.16 - (c.gap < 0.12 ? 0.16 : 0);
        } else {
          h[i] = mx === 0 || my === 0 ? 0 : 1.6 + noise(x, y, 32, 5) * 0.8;
          flat[i] = (hash(bx, row, 3) - 0.5) * 0.2 - (mx === 0 || my === 0 ? 0.2 : 0);
        }
      } else if (biome === 'selva') {
        // Tierra con piedras redondas y raíces finas que bajan.
        const c = cells(x, y, 8, 9, 41), stone = c.id > 0.42 && c.gap > 0.16;
        h[i] = stone ? Math.min(1, (c.gap - 0.16) * 2.6) * 3 : noise(x, y, 26, 7) * 0.9;
        flat[i] = stone ? 0.04 + (c.id - 0.7) * 0.2 : -0.1 + (noise(x, y, 12, 9) - 0.5) * 0.14;
        const root = Math.abs(noise(x, y * 0.25, 10, 13) - 0.5);
        if (!stone && root < 0.035) flat[i] = flat[i]! + 0.16;
      } else if (biome === 'brasa') {
        // Roca quebrada en placas; entre algunas placas queda una veta tibia.
        const c = cells(x, y, 7, 10, 51), f = cells(x, y, 17, 22, 61);
        h[i] = Math.min(1, c.gap * 2.4) * 2.6 + (c.id - 0.5) * 0.1 * (x % 16) + Math.min(1, f.gap * 3) * 0.7;
        flat[i] = (c.id - 0.5) * 0.18 - (c.gap < 0.08 ? 0.2 : f.gap < 0.07 ? 0.08 : 0);
        if (c.gap < 0.075 && noise(x, y, 6, 71) > 0.52) vein[i] = 1 - c.gap * 8;
      } else {
        // Paneles de metal con junta, remaches, rejillas y alguna rendija con luz.
        const row = Math.floor(y / 16), px = wrap(x + (row % 2) * 16, 32), py = y % 16, id = hash(Math.floor(wrap(x + (row % 2) * 16, S) / 32), row, 5);
        const seam = px === 0 || py === 0;
        h[i] = seam ? 0 : 1.2;
        flat[i] = (id - 0.5) * 0.16 - (seam ? 0.2 : 0);
        if ((px === 3 || px === 29) && (py === 3 || py === 13)) h[i] = 2.4;
        if (id > 0.62 && id < 0.8 && px > 7 && px < 25 && py > 4 && py < 13 && py % 3 === 0) flat[i] = flat[i]! - 0.22;
        if (id > 0.88 && px > 7 && px < 25 && py === 8) vein[i] = 1;
      }
    }
  const tone = new Float32Array(S * S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const at = (i: number, j: number) => h[wrap(y + j, S) * S + wrap(x + i, S)]!;
      const slope = at(1, 0) - at(-1, 0) + (at(0, 1) - at(0, -1)); // sube hacia la derecha y abajo = mira a la luz
      tone[y * S + x] = flat[y * S + x]! + Math.max(-0.2, Math.min(0.2, slope * 0.07));
    }
  const t = { tone, vein };
  made.set(biome, t);
  return t;
}

/** Hasta dónde llega el detalle hacia adentro del bloque, en puntos. */
const DEEP = 40;

/**
 * Pinta los bloques en `g`. `solid` dice si una celda es bloque (fuera de la sala cuenta como
 * bloque: ahí no hay borde). Las esquinas que dan al aire quedan apenas redondeadas.
 */
export function paintRock(g: CanvasRenderingContext2D, cols: number, rows: number, tile: number, solid: (cx: number, cy: number) => boolean, biome: Biome, seed: number, lights: readonly RockLight[]): void {
  const W = cols * tile, H = rows * tile;
  const full = new Uint8Array(W * H);
  const inside = (cx: number, cy: number) => cx < 0 || cy < 0 || cx >= cols || cy >= rows || solid(cx, cy);
  const cut = biome === 'neon' ? 1 : 2;
  for (let cy = 0; cy < rows; cy++)
    for (let cx = 0; cx < cols; cx++) {
      if (!solid(cx, cy)) continue;
      for (let y = 0; y < tile; y++) full.fill(1, (cy * tile + y) * W + cx * tile, (cy * tile + y) * W + (cx + 1) * tile);
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        if (inside(cx + sx, cy) || inside(cx, cy + sy)) continue;
        for (let j = 0; j < cut; j++) for (let i = 0; i < cut - j; i++) full[(cy * tile + (sy < 0 ? j : tile - 1 - j)) * W + cx * tile + (sx < 0 ? i : tile - 1 - i)] = 0;
      }
    }
  // Distancia al aire (en puntos), la roca que hay encima y la que hay debajo.
  const dist = new Float32Array(W * H), up = new Uint8Array(W * H), down = new Uint8Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!full[i]) continue;
      let m = DEEP;
      if (x > 0) m = Math.min(m, dist[i - 1]! + 1);
      if (y > 0) m = Math.min(m, dist[i - W]! + 1, x > 0 ? dist[i - W - 1]! + 1.4 : DEEP, x < W - 1 ? dist[i - W + 1]! + 1.4 : DEEP);
      dist[i] = m;
      up[i] = y === 0 ? DEEP : Math.min(DEEP, up[i - W]! + 1);
    }
  for (let y = H - 1; y >= 0; y--)
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (!full[i]) continue;
      let m = dist[i]!;
      if (x < W - 1) m = Math.min(m, dist[i + 1]! + 1);
      if (y < H - 1) m = Math.min(m, dist[i + W]! + 1, x < W - 1 ? dist[i + W + 1]! + 1.4 : DEEP, x > 0 ? dist[i + W - 1]! + 1.4 : DEEP);
      dist[i] = m;
      down[i] = y === H - 1 ? DEEP : Math.min(DEEP, down[i + W]! + 1);
    }

  const fadeD = Float32Array.from({ length: DEEP * 4 + 1 }, (_, q) => 0.3 * Math.exp(-q / 4 / 13));
  const fadeU = Float32Array.from({ length: DEEP + 1 }, (_, q) => 0.24 * Math.exp(-(q - 1) / 6)), fadeW = Float32Array.from({ length: DEEP + 1 }, (_, q) => 0.16 * Math.exp(-(q - 1) / 3));
  const { tone, vein } = textureOf(biome);
  const ramp = RAMPS[biome], N = ramp.length;
  const img = g.getImageData(0, 0, W, H), px = img.data;
  const ox = (seed * 37) % S, oy = biome === 'noche' || biome === 'neon' ? 0 : (seed * 53) % S; // ladrillos y paneles, alineados al piso
  const cap = biome === 'noche' ? 6 : biome === 'neon' ? 5 : 0; // losa de arriba
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!full[i]) continue;
      const d = dist[i]!, u = up[i]!, w = down[i]!, bt = BT[((y & 3) << 2) | (x & 3)]!;
      const ti = ((y + oy) % S) * S + ((x + ox) % S);
      let v = 0.1 + fadeD[Math.round(d * 4)]! + fadeU[u]! - fadeW[w]!;
      const depthK = Math.max(0.25, 1 - d / DEEP);
      if (cap && u <= cap) {
        // Losa: lisa, con juntas cada tanto y una línea de sombra debajo.
        const joint = (x + ox) % 24 === 0;
        v = u === cap ? 0.16 : 0.58 - u * 0.035 - (joint ? 0.16 : 0) + (hash((x + ox) >> 3, 0, 9) - 0.5) * 0.06;
      } else v += tone[ti]! * depthK * 1.15;
      let k: number;
      if (u === 1) k = N - 2; // filo de arriba: lo primero que se tiene que leer
      else if (d <= 1.01) k = w === 1 ? 1 : full[i - 1] ? 3 : N - 3; // abajo en sombra; izquierda con luz, derecha menos
      else {
        const f = Math.max(0, Math.min(0.999, v)) * (N - 2), lo = Math.floor(f);
        k = Math.min(N - 3, lo + (f - lo > 0.36 + bt * 0.44 ? 1 : 0)); // escalones planos, tramado solo en la junta
      }
      const c0 = ramp[k]!;
      let r = c0[0], gr = c0[1], b = c0[2];
      const e = vein[ti]!;
      if (e > 0 && d > 2 && u > cap + 1) {
        const a = (biome === 'brasa' ? 0.62 : 0.5) * e * Math.max(0, 1 - d / 30), c = biome === 'brasa' ? LIGHT_COLOR.rojo : BLUE_T;
        r += c[0] * a;
        gr += c[1] * a;
        b += c[2] * a;
      }
      px[i * 4] = r;
      px[i * 4 + 1] = gr;
      px[i * 4 + 2] = b;
      px[i * 4 + 3] = 255;
    }
  // Las luces: tiñen por escalones tramados, más donde la roca ya mira hacia afuera.
  for (const L of lights) {
    const x0 = Math.max(0, Math.floor(L.x - L.r)), x1 = Math.min(W - 1, Math.ceil(L.x + L.r)), y0 = Math.max(0, Math.floor(L.y - L.r)), y1 = Math.min(H - 1, Math.ceil(L.y + L.r));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const i = y * W + x;
        if (!full[i]) continue;
        const near = 1 - Math.hypot(x - L.x, y - L.y) / L.r;
        if (near <= 0) continue;
        const lv = Math.floor(near * near * Math.exp(-dist[i]! / 11) * 9 + BT[((y & 3) << 2) | (x & 3)]!) / 9;
        if (lv <= 0) continue;
        const ti = ((y + oy) % S) * S + ((x + ox) % S), a = lv * L.k * Math.max(0.35, 1 + tone[ti]! * 2.4);
        px[i * 4] = Math.min(255, px[i * 4]! + L.color[0] * a);
        px[i * 4 + 1] = Math.min(255, px[i * 4 + 1]! + L.color[1] * a);
        px[i * 4 + 2] = Math.min(255, px[i * 4 + 2]! + L.color[2] * a);
      }
  }
  g.putImageData(img, 0, 0);
}
