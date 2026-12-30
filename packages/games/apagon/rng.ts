/** Azar repetible: la misma semilla y el mismo número de pasos dan lo mismo en cualquier equipo. */
export interface Rng { s: number }
export function roll(r: Rng): number {
  r.s = (r.s + 0x6d2b79f5) | 0;
  let t = Math.imul(r.s ^ (r.s >>> 15), 1 | r.s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const between = (r: Rng, a: number, b: number): number => a + roll(r) * (b - a);
export const pick = <T>(r: Rng, list: readonly T[]): T => list[Math.floor(roll(r) * list.length)] as T;
export const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
export const seedOf = (a: number, b: number): number => (Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663)) | 0;
