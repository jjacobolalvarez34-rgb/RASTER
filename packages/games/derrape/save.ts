// DAKART: lo que se guarda en la cuenta y cómo se junta con lo de este equipo (D-166). Sin red ni disco.
//
// `last` es como quedó la última vez que se juntaron. Con eso se sabe qué es nuevo de este equipo: al entrar con otra
// cuenta, lo de la anterior no se le pega.

import { daysOf, type Career } from './career.ts';
import { MAPS, TREK_IDS } from './maps.ts';
import { newProgress, type Progress } from './story.ts';

export interface Look { name: string; car: string; paint: number; land: string; tunes: Record<string, unknown> }
export interface Save { look: Look; progress: Progress; rally: Career | null; /** El rally 2027 (D-210). */ next: Career | null }

/** La base devuelve las llaves en otro orden: se comparan sin mirarlo. */
const flat = (v: unknown): string => JSON.stringify(v, (_, q: unknown) => (q && typeof q === 'object' && !Array.isArray(q) ? Object.fromEntries(Object.entries(q).sort(([a], [b]) => (a < b ? -1 : 1))) : q));
export const same = (a: unknown, b: unknown): boolean => flat(a) === flat(b);
/** Lo mejor de los dos. */
export function best(a: Progress, b: Progress): Progress {
  const p = newProgress(), low = (x?: number, y?: number): number => Math.min(x ?? Infinity, y ?? Infinity);
  p.days = Math.max(a.days, b.days);
  for (const id of [...MAPS.map((m) => m.id), ...TREK_IDS]) {
    const s = Math.max(a.stars[id] ?? -1, b.stars[id] ?? -1), n = low(a.best[id], b.best[id]), t = low(a.times[id], b.times[id]);
    if (s >= 0) p.stars[id] = s;
    if (n < Infinity) p.best[id] = n;
    if (t < Infinity) p.times[id] = t;
  }
  return p;
}
/** Lo que hay aquí y no estaba la última vez. */
export function gained(here: Progress, last: Progress | null): Progress {
  if (!last) return here;
  const p = newProgress();
  if (here.days !== last.days) p.days = here.days;
  for (const k of ['stars', 'best', 'times'] as const) for (const id in here[k]) if (here[k][id] !== last[k][id]) p[k][id] = here[k][id]!;
  return p;
}
/** Qué tan lejos va un rally: la etapa, y dentro de la etapa, si ya corrió la extra. */
const far = (c: Career): number => c.stage * (daysOf(c) + 1) + c.extras.length;
/** De un rally: el que se siguió. Si se siguió en los dos equipos, el que va más lejos. */
function further(here: Career | null, last: Career | null, cloud: Career | null): Career | null {
  if (!here || same(here, last)) return cloud;
  return cloud && !same(cloud, last) && far(cloud) > far(here) ? cloud : here;
}
/** Junta lo de este equipo con lo de la cuenta. Sin cuenta todavía, sube lo de aquí. */
export function join(here: Save, last: Save | null, cloud: Save | null): Save {
  const progress = best(gained(here.progress, last?.progress ?? null), cloud?.progress ?? newProgress());
  if (!cloud) return { look: here.look, progress: last ? progress : here.progress, rally: here.rally, next: here.next };
  const look = last && !same(here.look, last.look) ? here.look : cloud.look;
  return { look, progress, rally: further(here.rally, last?.rally ?? null, cloud.rally), next: further(here.next, last?.next ?? null, cloud.next) };
}
