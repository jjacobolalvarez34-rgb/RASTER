// DAKART: el rally con amigos, lo que cada quien lleva de una etapa a otra (D-203): su carro como quedó y sus repuestos.
// Lo guarda cada computador, como guarda su propio rally. La tabla y los tiempos los lleva la sala.

import { addKits, bodyOf, newCareer, readCareer, swap, type Career } from './career.ts';
import type { Race } from './race.ts';
import { RIVALS } from './race.ts';
import type { Year } from './maps.ts';
import { RALLIES } from './rally.ts';
import type { Say } from './tale.ts';
import { clamp } from './util.ts';
import { official, yearOf, type Mate, type Tour } from './wire.ts';

export interface Convoy {
  /** De qué sala es. */
  code: string;
  /** Cuántas etapas llevaba la sala cuando se guardó. */
  ran: number;
  /** El carro, los que esperan en el camión y los repuestos. La tabla y la historia no se usan. */
  own: Career;
  /** Hasta qué etapa ya se vio la presentación. */
  seen: number;
  /** Lo que dejó la última etapa: repuestos ganados y si volvió remolcado. */
  last: { won: number; towed: boolean } | null;
}
/** Lo guardado, si es de este mismo rally; si no, uno nuevo. Quien entra a mitad empieza con el carro entero. */
export function convoyOf(raw: string | null, code: string, tour: Tour, car: string): Convoy {
  let was: Partial<Convoy> | null = null;
  try { was = JSON.parse(raw ?? 'null') as Partial<Convoy> | null; } catch { /* dañado: se empieza de nuevo */ }
  const own = was?.code === code && Number.isInteger(was.ran) && was.ran! <= tour.ran && tour.ran > 0 ? readCareer(JSON.stringify(was.own ?? null)) : null;
  const year = yearOf(tour), v: Convoy = own?.year === year ? { code, ran: tour.ran, own, seen: Number.isInteger(was!.seen) ? was!.seen! : -1, last: readLast(was!.last) } : { code, ran: tour.ran, own: newCareer(car, year), seen: -1, last: null };
  v.own.stage = Math.min(tour.stage, RALLIES[year].stages.length);
  swap(v.own, car);
  return v;
}
const readLast = (v: unknown): Convoy['last'] => { const l = v as Convoy['last']; return l && Number.isInteger(l.won) ? { won: clamp(l.won, 0, 9), towed: l.towed === true } : null; };
/** Lo que se gana en cada etapa: quien va atrás recibe más, para que un mal día no lo saque del rally. */
export const share = (place: number): number => (place === 1 ? 2 : 3);
/** La sala dio la etapa por corrida: el carro queda como llegó. Quien no llegó vuelve remolcado, a medio arreglar. */
export function stow(v: Convoy, r: Race, crew: readonly Mate[], me: number, tour: Tour): void {
  const a = r.racers[0]!, there = crew.filter((m) => m.racing && m.finish).sort((p, q) => official(p) - official(q)), place = there.findIndex((m) => m.id === me) + 1, b = bodyOf(a);
  if (!place) { b.health = Math.max(45, b.health); b.parts = b.parts.map((p) => p * 0.6); b.wear *= 0.6; b.bent *= 0.4; for (let k = 3; k < b.dents.length; k += 4) b.dents[k]! *= 0.7; }
  v.own.body = b;
  if (r.tale) v.own.kits = clamp(r.tale.kits, 0, 9);
  const had = v.own.kits;
  addKits(v.own, share(place));
  v.last = { won: v.own.kits - had, towed: !place };
  v.ran = tour.ran;
  v.own.stage = Math.min(tour.stage, RALLIES[yearOf(tour)].stages.length);
}
/** Lo que se dice de una etapa sin nombrar a quien no corre ni contar ocho carros cuando no son ocho. */
const fits = (text: string, names: readonly string[]): boolean => !RIVALS.some((v) => !names.includes(v.name) && text.includes(v.name)) && (names.length === 8 || !/\bocho (carros|motores)/i.test(text));
export const openWith = (stage: number, names: readonly string[], year: Year = 2026): Say[] => (RALLIES[year].stages[stage]?.open ?? []).filter(([, text]) => fits(text, names));
export const briefWith = (stage: number, names: readonly string[], year: Year = 2026): string => (RALLIES[year].stages[stage]?.brief.match(/[^.]+\.( |$)/g) ?? []).filter((s) => fits(s, names)).join('').trim();
