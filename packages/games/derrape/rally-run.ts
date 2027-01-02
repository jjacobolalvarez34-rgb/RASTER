// DAKART: corre una etapa del rally de punta a punta, como la vería quien juega. Solo lo usan las pruebas, repartidas en
// varios archivos para que corran a la vez.

import { expect, it } from 'vitest';
import { newCareer } from './career.ts';
import { autopilot, newRace, stepRace, type Race } from './race.ts';
import type { Year } from './maps.ts';
import { RALLIES, taleOf } from './rally.ts';
import { buildTrek } from './trek.ts';

/** Corre la etapa `n` con piloto automático y su guion. Devuelve la carrera, lo que se dijo y quién quedó fuera. */
export function runStage(n: number, flags: string[] = [], skill = 0.9, year: Year = 2026): { r: Race; said: string[]; out: string[] } {
  const c = newCareer('colibri', year), map = RALLIES[year].stages[n]!.map, said: string[] = [], out: string[] = [];
  c.stage = n; c.flags = flags;
  const r = newRace({ map, car: c.car, level: 'normal', seed: 4, track: buildTrek(map), tale: taleOf(c) });
  while (!r.racers[0]!.finish && !r.racers[0]!.out && r.time < 620) {
    stepRace(r, autopilot(r, skill));
    for (const e of r.events) { if (e.type === 'voz') said.push(e.lines[0]![1]); else if (e.type === 'fuera') out.push(e.name); }
    r.events.length = 0;
  }
  return { r, said, out };
}

/** Las etapas que cruzan un pueblo. */
const TOWNS: Record<Year, ReadonlySet<number>> = { 2026: new Set([2, 6, 8, 11, 12, 13]), 2027: new Set([0, 2, 4, 5, 6, 8, 9]) };
/** Lo que se le pide a cada etapa: que se termine, que nadie quede por fuera él solo y que la historia salga completa. */
export function checkStage(n: number, year: Year = 2026): void {
  it(`etapa ${n + 1}, ${RALLIES[year].stages[n]!.camp}: se termina y la historia sale completa`, () => {
    const { r, said, out } = runStage(n, [], 0.9, year), k = r.tale!, me = r.racers[0]!;
    expect(me.finish).toBeGreaterThan(180);
    expect(me.finish).toBeLessThan(480);
    expect(out).toEqual([]);
    expect(said.length).toBeGreaterThan(5);
    // Al que le toca vararse, se vara: es lo que da la escogencia de ayudar o seguir.
    for (const q of k.cues) if ('flag' in q.when && q.when.flag.startsWith('varado ')) expect([...k.fired], q.id).toContain(q.id);
    // Las casas del pueblo no quedan encima de ninguna ruta.
    const houses = r.track.props.filter((p) => p.kind === 'casa' || p.kind === 'iglesia');
    if (TOWNS[year].has(n)) expect(houses.length).toBeGreaterThan(8);
    for (const w of [r.track, ...r.track.ways!]) for (const p of houses) {
      let gap = Infinity;
      for (let i = 0; i < w.n; i += 2) gap = Math.min(gap, Math.hypot(w.x[i]! - p.x, w.z[i]! - p.z));
      expect(gap).toBeGreaterThan(p.r + 2.5);
    }
  }, 120_000);
}
