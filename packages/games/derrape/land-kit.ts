// DAKART: lo que comparten las tierras hechas con fórmulas, las de los dos rallys: recorrer el terreno, cerrar el borde,
// hacer escalones, repartir manchas y sembrar.

import { LOW, SIDE, type Hill, type Land, type Raw } from './lands.ts';
import type { PropKind } from './maps.ts';
import { fbm, lerp, smooth } from './util.ts';

const HALF = SIDE / 2;
/** Recorre el terreno a ocho metros por punto. `at` devuelve altura, tierra suelta, costra y monte. */
export function paint(at: (x: number, z: number) => readonly [number, number, number, number]): Raw {
  const h = new Float32Array(LOW * LOW), k = new Float32Array(LOW * LOW * 3);
  for (let gz = 0, c = 0; gz < LOW; gz++) for (let gx = 0; gx < LOW; gx++, c++) {
    const [y, a, b, d] = at(gx * 8 - HALF, gz * 8 - HALF);
    h[c] = y; k[c * 3] = a; k[c * 3 + 1] = b; k[c * 3 + 2] = d;
  }
  return { h, k };
}
/** Cuánto se está en el borde del mapa, que se cierra con montaña. */
export const rim = (x: number, z: number, from = 0.44): number => smooth(from, 0.5, Math.max(Math.abs(x), Math.abs(z)) / SIDE);
/** Capas duras que aguantan y blandas que ceden: deja escalones de `size` metros. */
export const steps = (q: number, size: number, k: number): number => { const f = q / size - Math.floor(q / size); return lerp(q, (Math.floor(q / size) + smooth(0.3, 0.8, f)) * size, k); };
export const veil = (x: number, z: number, size: number, seed: number, a: number, b: number, n = 3): number => smooth(a, b, fbm(x / size, z / size, seed, n));

export type Sow = Land['sow'];
/** Un bosque: `trees` es qué parte de los puntos lleva árbol, y `mix` cuáles, de más a menos. */
export const wood = (trees: number, mix: readonly [PropKind, number, number, number][]): Sow => (dice, grow, steep, _sand, salt) => {
  if (salt > 0.35 || steep > 0.85 || dice > trees) return null;
  let q = dice / trees;
  for (const [kind, part, size, more] of mix) { if (q < part) return [kind, size + grow * more]; q -= part; }
  return null;
};
const none = (): Hill[] => [];
/** Lo que comparten las tierras con forma propia. */
export const base = { names: [] as readonly string[], zone: (): [number, number, number, number] => [-3100, -3100, 3100, 3100], hills: none, sea: false, ease: (): number => 0.13, grade: 0.38, drops: 60000 };
