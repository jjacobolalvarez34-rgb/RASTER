// DAKART: los pueblos del rally (D-153). La ruta pasa por la calle principal, así que no hay cómo rodearlos sin perder
// tiempo: casas a lado y lado, faroles, gente y una iglesia en la plaza. El hito del pueblo queda en la mitad.

import type { Prop } from './track.ts';
import { rng } from './util.ts';
import { cellAt, PLOT, PLOTS, SIDE, worldY, type World } from './world.ts';

export interface Town { /** Qué hito es (1 = el primero). */ at: number; /** Metros de calle, contados desde la plaza hacia cada lado. */ long: number; /** Abandonado: sin luces ni gente. */ empty?: boolean; /** Cuánto más inclinado puede ser el sitio de una casa: 1 es lo normal. Las de montaña traen la base honda. */ hang?: number }
type Path = { xs: number[]; zs: number[] };
/** De la mitad de la calle al centro de la primera casa. Deja nueve metros libres a cada lado. */
const FRONT = 13.2, EACH = 10;

/** Pone el pueblo en el mundo. `paths` son todas las rutas: ninguna casa queda encima de una. */
export function raise(w: World, town: Town, seed: number, paths: readonly Path[], stop: readonly [number, number], step: number): Prop[] {
  const { xs, zs } = paths[0]!, r = rng(seed * 53 + town.at), made: Prop[] = [];
  let mid = 0, best = Infinity;
  for (let i = 0; i < xs.length; i++) { const q = Math.hypot(xs[i]! - stop[0], zs[i]! - stop[1]); if (q < best) { best = q; mid = i; } }
  /** Puntos de cualquier ruta que pasan por el pueblo. */
  const near: [number, number][] = paths.flatMap((p) => p.xs.flatMap((x, i) => (Math.hypot(x - stop[0], p.zs[i]! - stop[1]) < town.long + 90 ? [[x, p.zs[i]!] as [number, number]] : [])));
  /** A `f` metros de la plaza y `d` hacia la izquierda; `turn` 0 mira a la calle. */
  const put = (kind: Prop['kind'], f: number, d: number, size: number, girth: number, gap: number): boolean => {
    const i = Math.round(mid + f / step), a = Math.max(0, i - 3), b = Math.min(xs.length - 1, i + 3);
    if (i < 80 || i > xs.length - 120) return false;
    const h = Math.atan2(xs[b]! - xs[a]!, zs[b]! - zs[a]!), x = xs[i]! + Math.cos(h) * d, z = zs[i]! - Math.sin(h) * d;
    if (near.some(([nx, nz]) => Math.hypot(nx - x, nz - z) < girth + gap)) return false;
    if (made.some((p) => Math.hypot(p.x - x, p.z - z) < (p.r + girth) * 0.92)) return false;
    // En una ladera la casa quedaría volando o enterrada: se asienta a media altura, sobre su base de piedra.
    const ys = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([u, v]) => worldY(w, x + u! * girth * 0.8, z + v! * girth * 0.8)), low = Math.min(...ys);
    const high = Math.max(...ys);
    if (high - low > (1.2 + girth * 0.3) * (town.hang ?? 1) || low < w.waterY + 1) return false;
    made.push({ kind, x, y: girth > 3 ? low + (high - low) * 0.45 : low - 0.05, z, s: i * step, d, size, rot: d > 0 ? h : h + Math.PI, r: girth, tint: r() });
    return true;
  };
  // La calle: tierra apisonada, y la plaza más ancha.
  for (let f = -town.long - 12; f <= town.long + 12; f += 2) {
    const i = Math.round(mid + f / step), half = Math.abs(f) < 24 ? 15 : 8.5;
    if (i < 0 || i >= xs.length) continue;
    for (let dx = -16; dx <= 16; dx += 4) for (let dz = -16; dz <= 16; dz += 4) {
      const q = Math.hypot(dx, dz), c = cellAt(xs[i]! + dx, zs[i]! + dz) * 4;
      if (q > half) continue;
      w.kind[c] = w.kind[c]! * 0.35; w.kind[c + 1] = 0; w.kind[c + 2] = Math.min(w.kind[c + 2]!, 60);
      w.kind[c + 3] = Math.max(w.kind[c + 3]!, 235 * (1 - Math.max(0, q - half + 5) / 7));
    }
  }
  for (const side of [1, -1]) if (!town.empty && put('iglesia', side * 6, side * 23, 1, 7, 4.5)) break;
  for (let f = -town.long; f <= town.long; f += EACH) for (const side of [1, -1]) {
    put('casa', f + (r() - 0.5) * 2, side * (FRONT + r() * 1.5), 0.92 + r() * 0.16, 4.7, 3.6);
    for (const back of [15, 30]) if (r() < (back > 20 ? 0.45 : 0.75)) put('casa', f + (r() - 0.5) * 6, side * (FRONT + back + r() * 7), 0.9 + r() * 0.3, 5, 4.5);
  }
  if (!town.empty) {
    for (let f = -town.long, k = 0; f <= town.long; f += 26, k++) put('farol', f, k % 2 ? 7.2 : -7.2, 0.85, 0.25, 5.4);
    for (let f = -60; f <= 60; f += 24) for (const side of [1, -1]) if (r() < 0.8) put('publico', f + 6, side * 8.6, 1, 0.9, 6.2);
  }
  // Se quita lo que creció donde ahora hay pueblo.
  const plot = (v: number): number => Math.max(0, Math.min(PLOTS - 1, Math.floor((v + SIDE / 2) / PLOT)));
  for (const list of new Set(made.flatMap((p) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => w.plots[plot(p.z + b * 20) * PLOTS + plot(p.x + a * 20)]!))))) {
    for (let i = list.length - 1; i >= 0; i--) { const q = list[i]!; if (made.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < p.r + 4)) list.splice(i, 1); }
  }
  // Las personas y los postes delgados no frenan un carro.
  for (const p of made) { if (p.kind === 'publico') p.r = 0; w.plots[plot(p.z) * PLOTS + plot(p.x)]!.push(p); }
  return made;
}
