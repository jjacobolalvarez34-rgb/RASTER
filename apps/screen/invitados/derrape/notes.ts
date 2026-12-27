// DAKART: las notas del copiloto. Lee la pista y dice qué viene: curvas (de 1, cerrada, a 6, abierta),
// saltos, vados y peligros.

import type { HazardKind } from '../../../../packages/games/derrape/maps.ts';
import type { Race } from '../../../../packages/games/derrape/race.ts';
import { STEP } from '../../../../packages/games/derrape/track.ts';

export interface Note { s: number; end: number; text: string; hot: 0 | 1 | 2; icon: string }
const NAMES: Record<HazardKind, string> = { roca: 'Rocas', bola: 'Bola', prensa: 'Prensas', cruce: 'Cruce', geiser: 'Géiser', meteoro: 'Fuego', pisada: 'Pisadas', torre: 'Cae', barriles: 'Barriles', ola: 'Ola' };
const svg = (path: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const ALERT = svg('M12 3 22 20H2zM12 9v5M12 16v2');

/** Qué tan cerrada es una curva, de 1 (cerrada) a 6 (abierta), por su curvatura. */
export const gradeOf = (k: number): number => { const R = 1 / Math.abs(k); return R < 27 ? 1 : R < 34 ? 2 : R < 45 ? 3 : R < 60 ? 4 : R < 80 ? 5 : 6; };
export function readNotes(r: Race): Note[] {
  const t = r.track, out: Note[] = [];
  let from = -1, top = 0, sum = 0;
  for (let i = 20; i < t.n; i++) {
    const k = t.k[i]!, on = Math.abs(k) > 1 / 105 && (from < 0 || Math.sign(k) === Math.sign(top));
    if (on) { if (from < 0) from = i; if (Math.abs(k) > Math.abs(top)) top = k; sum += Math.abs(k) * STEP; }
    if ((!on || i === t.n - 1) && from >= 0) {
      if (sum > 0.3) {
        const n = gradeOf(top), side = top > 0 ? -1 : 1, x = (v: number): number => 12 + v * side;
        const bend = [10, 9, 7.5, 6, 5, 3.5][n - 1]!, y = [14, 9, 7, 5, 4, 3][n - 1]!;
        out.push({ s: from * STEP, end: i * STEP, text: String(n), hot: n < 3 ? 2 : n < 5 ? 1 : 0, icon: svg(`M${x(-4)} 22V13Q${x(-4)} ${y} ${x(bend - 1)} ${y}M${x(bend - 5)} ${y - 4}L${x(bend)} ${y}L${x(bend - 5)} ${y + 4}`) });
      }
      from = -1; top = 0; sum = 0;
    }
  }
  for (const j of t.jumps) out.push({ s: j.at, end: j.at + j.gap, text: j.gap ? 'Vacío' : 'Salto', hot: j.gap ? 2 : 1, icon: svg('M2 20Q12-2 21 14M15 14h6V8') });
  for (const [a, b] of t.fords) out.push({ s: a, end: b, text: 'Agua', hot: 1, icon: svg('M2 9q5-5 10 0t10 0M2 16q5-5 10 0t10 0') });
  for (const h of r.hazards) out.push({ s: h.s, end: h.s + 4, text: NAMES[h.kind], hot: 2, icon: ALERT });
  return out.sort((a, b) => a.s - b.s);
}
