// DAKART: las luces de los carros. Dónde queda cada faro (sale de la malla, no de una lista aparte), cuáles se apagaron
// por un golpe, y los resplandores y haces que se dibujan encima del humo.

import type { V3 } from './gl.ts';
import { LAYER, type Shape } from './mesh.ts';
import { KIND, type Grain } from './particles.ts';

export interface Lamp { p: V3; r: number; c: V3; rear: boolean }
/** Los que alumbran la vía a la vez (la calidad usa menos). */
export const HEADS = 4;

/** Busca los faros en una carrocería recién armada: las piezas que brillan, blancas o amarillas adelante y rojas atrás. */
export function lampsOf(s: Pick<Shape, 'p' | 'c' | 'm'>): Lamp[] {
  const out: (Lamp & { n: number; lo: V3; hi: V3 })[] = [];
  for (let i = 0; i < s.p.length / 3; i++) {
    if (s.m[i * 4 + 3] !== LAYER.brillo) continue;
    const p: V3 = [s.p[i * 3]!, s.p[i * 3 + 1]!, s.p[i * 3 + 2]!], c: V3 = [s.c[i * 4]!, s.c[i * 4 + 1]!, s.c[i * 4 + 2]!], rear = c[1] < 0.3;
    // Adelante no hay rojos y atrás solo cuentan los rojos: las direccionales no alumbran.
    if (rear !== p[2] < 0) continue;
    let at = out.find((l) => l.rear === rear && l.c[2] === c[2] && l.lo.every((v, k) => p[k]! > l.hi[k]! - 0.27 && p[k]! < v + 0.27));
    if (!at) out.push((at = { p: [0, 0, 0], r: 0, c, rear, n: 0, lo: [...p], hi: [...p] }));
    at.n++;
    for (let k = 0; k < 3; k++) { at.lo[k] = Math.min(at.lo[k]!, p[k]!); at.hi[k] = Math.max(at.hi[k]!, p[k]!); }
  }
  return out.map(({ lo, hi, c, rear }) => ({ p: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, rear ? lo[2] : hi[2]], r: Math.max(0.05, Math.min(hi[0] - lo[0], hi[1] - lo[1]) / 2), c, rear }));
}
/** Un golpe hondo encima apaga el faro (el shader hace la misma cuenta para oscurecer el bombillo). */
export function burnt(l: Lamp, dents: Float32Array): boolean {
  for (let k = 0; k < dents.length; k += 4) { const w = dents[k + 3]!; if (w > 0.2 && Math.hypot(dents[k]! - l.p[0], dents[k + 1]! - l.p[1], dents[k + 2]! - l.p[2]) < 0.2 + w * 0.8) return true; }
  return false;
}
/** Cuánto humo hay entre dos puntos: 0 limpio, 1 casi no se ve. */
export function haze(list: readonly Grain[], from: V3, to: V3): number {
  const d: V3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], l = Math.hypot(...d) || 1;
  let sum = 0;
  for (const g of list) {
    if (g.kind !== KIND.humo) continue;
    const x = g.x - from[0], y = g.y - from[1], z = g.z - from[2], t = (x * d[0] + y * d[1] + z * d[2]) / l;
    if (t < 1 || t > l) continue;
    const off = x * x + y * y + z * z - t * t, r = g.size * 1.1;
    if (off < r * r) sum += g.a * (1 - g.age / g.life) * (1 - off / (r * r));
  }
  return 1 - Math.exp(-sum * 0.7);
}
/** Qué tanto se ve el haz en el aire según el clima. */
export const airOf = (rain: string | undefined, mist: number): number => ({ lluvia: 0.2, nieve: 0.24, ceniza: 0.26, polvo: 0.16 }[rain ?? ''] ?? 0.08) + Math.min(0.2, mist * 12);
/** Un resplandor o un haz, con la forma que esperan las partículas. */
export const flare = (kind: number, p: V3, v: V3, c: V3, a: number, size: number): Grain => ({ x: p[0], y: p[1], z: p[2], vx: v[0], vy: v[1], vz: v[2], size, grow: 0, life: 1, age: 0, r: c[0], g: c[1], b: c[2], a, kind, fall: 0, drag: 0, seed: 0 });
