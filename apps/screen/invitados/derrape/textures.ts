// DERRAPE: texturas hechas con ruido al abrir el juego. Una capa por material; cada píxel guarda
// cuánto aclara u oscurece (R), hacia dónde se inclina la superficie (G y B) y qué tan áspera es (A).
// Se repiten sin costura.

import type { GL } from './gl.ts';

const N = 256;
/** Ruido que se repite cada `period` celdas. */
function tiled(x: number, y: number, period: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const h = (a: number, b: number): number => {
    let q = Math.imul(((a % period) + period) % period, 374761393) + Math.imul(((b % period) + period) % period, 668265263) + seed * 1013;
    q = Math.imul(q ^ (q >>> 13), 1274126177);
    return ((q ^ (q >>> 16)) >>> 0) / 4294967296;
  };
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function layers(x: number, y: number, period: number, seed: number, octaves = 4, gain = 0.5): number {
  let s = 0, a = 1, t = 0;
  for (let i = 0; i < octaves; i++) { s += tiled(x * period, y * period, period, seed + i) * a; t += a; a *= gain; period *= 2; }
  return s / t;
}
/** Celdas: distancia al punto más cercano y al segundo (piedras, grietas). */
function cells(x: number, y: number, period: number, seed: number): [number, number] {
  const px = x * period, py = y * period, xi = Math.floor(px), yi = Math.floor(py);
  let a = 9, b = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j;
    const ox = tiled(cx, cy, period, seed), oy = tiled(cx, cy, period, seed + 7);
    const d = Math.hypot(cx + ox - px, cy + oy - py);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return [a, b];
}
const ss = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

type Look = (x: number, y: number) => [height: number, tone: number, rough: number];
const LOOKS: [Look, bump: number][] = [
  // liso (pintura, plástico): apenas polvo
  [(x, y) => { const n = layers(x, y, 8, 1); return [n * 0.1, 0.5 + (n - 0.5) * 0.16, 0.5 + (n - 0.5) * 0.4]; }, 0.4],
  // grava: piedritas
  [(x, y) => { const [a, b] = cells(x, y, 22, 3), [c] = cells(x, y, 48, 5), n = layers(x, y, 6, 9); const h = ss(0, 0.32, b - a) * (1 - a * 0.6) * 0.8 + (1 - c) * 0.25; return [h, 0.28 + h * 0.34 + (n - 0.5) * 0.3, 0.62 + (n - 0.5) * 0.3]; }, 2.2],
  // barro: grumos y zonas mojadas lisas
  [(x, y) => { const n = layers(x, y, 7, 13, 5, 0.6), m = layers(x, y, 3, 19); const wet = ss(0.55, 0.42, m); return [n * (1 - wet * 0.75), 0.5 + (n - 0.5) * 0.5 - wet * 0.16, 0.7 - wet * 0.55]; }, 2.4],
  // arena: ondas del viento
  [(x, y) => { const n = layers(x, y, 5, 23), w = Math.sin((y * 14 + n * 2.6) * Math.PI * 2) * 0.5 + 0.5, g = layers(x, y, 64, 27, 2); return [w * 0.4 + g * 0.22, 0.5 + (w - 0.5) * 0.12 + (n - 0.5) * 0.2 + (g - 0.5) * 0.12, 0.6]; }, 1.3],
  // roca: capas y grietas
  [(x, y) => { const n = layers(x, y, 5, 31, 6, 0.56), [a, b] = cells(x, y, 6, 37); const crack = ss(0.0, 0.09, b - a); const h = n * 0.8 + crack * 0.35; return [h, 0.36 + n * 0.3 * 1.1 + (crack - 1) * 0.22, 0.62 + (n - 0.5) * 0.4]; }, 3],
  // nieve: lomas blandas con cristales sueltos
  [(x, y) => { const n = layers(x, y, 4, 41, 3), g = tiled(x * 128, y * 128, 128, 43); return [n * 0.6 + (g > 0.9 ? 0.06 : 0), 0.5 + (n - 0.5) * 0.12, g > 0.94 ? 0.1 : 0.6]; }, 0.9],
  // asfalto
  [(x, y) => { const g = layers(x, y, 90, 47, 2), n = layers(x, y, 5, 51), [a, b] = cells(x, y, 3, 53); const crack = ss(0, 0.018, b - a); return [g * 0.5 + crack * 0.2, 0.5 + (g - 0.5) * 0.3 + (n - 0.5) * 0.26 + (crack - 1) * 0.24, 0.55 + (n - 0.5) * 0.5]; }, 1],
  // pasto: hebras
  [(x, y) => { const n = layers(x, y, 60, 57, 2), s = tiled(x * 90, y * 24, 24 * 90, 59), m = layers(x, y, 5, 61); return [n * 0.6 + s * 0.4, 0.4 + n * 0.22 + (m - 0.5) * 0.4, 0.7]; }, 1.8],
  // corteza: surcos a lo largo
  [(x, y) => { const n = layers(x, y, 6, 67), w = Math.abs(Math.sin((x * 9 + n * 1.3) * Math.PI * 2)); return [w * 0.7 + n * 0.3, 0.35 + w * 0.26 + (n - 0.5) * 0.2, 0.7]; }, 2.6],
  // hoja: racimos
  [(x, y) => { const [a, b] = cells(x, y, 16, 71), n = layers(x, y, 5, 73); const h = ss(0, 0.4, b - a) * (1 - a); return [h, 0.26 + h * 0.5 + (n - 0.5) * 0.3, 0.55]; }, 2.6],
  // óxido y lata golpeada
  [(x, y) => { const n = layers(x, y, 5, 79, 5, 0.6), k = ss(0.46, 0.6, n), g = layers(x, y, 40, 83, 2); return [n * 0.25 + k * 0.25 + g * 0.1, 0.62 - k * 0.32 + (g - 0.5) * 0.2, 0.3 + k * 0.5]; }, 1.2],
  // concreto
  [(x, y) => { const n = layers(x, y, 4, 89, 5), p = tiled(x * 70, y * 70, 70, 91); const line = Math.min(ss(0, 0.012, Math.abs(((x * 2) % 1) - 0.5) * -1 + 0.5), ss(0, 0.012, 0.5 - Math.abs(((y * 2) % 1) - 0.5))); return [n * 0.3 + (p > 0.93 ? -0.2 : 0) + line * 0.25, 0.45 + (n - 0.5) * 0.4 + (line - 1) * 0.2, 0.66]; }, 1.2],
  // hielo: grietas blancas por dentro
  [(x, y) => { const [a, b] = cells(x, y, 5, 97), n = layers(x, y, 5, 101); const c = 1 - ss(0, 0.05, b - a); return [n * 0.2, 0.42 + c * 0.42 + (n - 0.5) * 0.16, 0.12 + c * 0.4]; }, 0.7],
];

export const LAYERS = LOOKS.length;

export function materials(gl: GL): WebGLTexture {
  const tex = gl.createTexture(), data = new Uint8Array(N * N * 4 * LAYERS), h = new Float32Array(N * N);
  LOOKS.forEach(([look, bump], l) => {
    const base = l * N * N * 4;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const [a, tone, rough] = look(x / N, y / N), i = y * N + x;
      h[i] = a;
      data[base + i * 4] = Math.min(255, Math.max(0, tone * 255));
      data[base + i * 4 + 3] = Math.min(255, Math.max(0, rough * 255));
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, dx = h[y * N + ((x + 1) % N)]! - h[y * N + ((x + N - 1) % N)]!, dy = h[((y + 1) % N) * N + x]! - h[((y + N - 1) % N) * N + x]!;
      data[base + i * 4 + 1] = Math.min(255, Math.max(0, 128 - dx * bump * 180));
      data[base + i * 4 + 2] = Math.min(255, Math.max(0, 128 - dy * bump * 180));
    }
  });
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
  gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, N, N, LAYERS, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  return tex;
}
/** Ruido suelto para nubes, niebla y agua (cuatro capas distintas en los cuatro canales). */
export function noiseTexture(gl: GL): WebGLTexture {
  const tex = gl.createTexture(), data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, u = x / N, v = y / N, [a, b] = cells(u, v, 8, 211);
    data[i] = layers(u, v, 4, 201, 6) * 255;
    data[i + 1] = layers(u, v, 8, 203, 5) * 255;
    data[i + 2] = Math.min(255, (b - a) * 255);
    data[i + 3] = tiled(u * N, v * N, N, 207) * 255;
  }
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  return tex;
}
