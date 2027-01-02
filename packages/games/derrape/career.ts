// DAKART: el rally por etapas (D-153, D-210). Lo que se lleva de una a otra: el carro golpeado, los repuestos, la tabla
// general y lo que la historia recuerda. Aquí no se dibuja ni se guarda en disco.

import { CARS } from './cars.ts';
import { along, DENTS, PARTS, RIVALS, rank, type Race, type Racer } from './race.ts';
import { DAYS, type Year } from './maps.ts';
import { clamp } from './util.ts';
import { official } from './wire.ts';

/** Minutos que se le suman a quien no llega. */
export const PENALTY = 15 * 60;
/** Lo que arregla un repuesto en el campamento (de 0 a 1 de una parte). */
export const FIXES = 0.35;
const FULL = 9;

export interface Wear { health: number; parts: number[]; dents: number[]; wear: number; bent: number }
export interface Career {
  v: 1;
  /** Cuál rally es. Lo guardado antes de que hubiera dos es el de 2026. */
  year: Year;
  /** Etapa que sigue, desde 0. */
  stage: number;
  /** El carro que se lleva, y cómo va. Los otros que ya corrieron esperan en el camión, como quedaron (D-164). */
  car: string;
  body: Wear;
  parked: Record<string, Wear>;
  kits: number;
  /** Segundos acumulados: el jugador es "yo". */
  clock: Record<string, number>;
  flags: string[];
  /** Carreras extra ya corridas, por etapa. */
  extras: number[];
  /** Puesto en cada etapa terminada. */
  places: number[];
  /** Cuántas etapas ya se presentaron: la primera vez la presentación no se salta. */
  shown: number;
}
export const fresh = (): Wear => ({ health: 100, parts: PARTS.map(() => 0), dents: Array.from({ length: DENTS * 4 }, () => 0), wear: 0, bent: 0 });
/** Cuántas etapas tiene el rally que se corre. */
export const daysOf = (c: { year: Year }): number => DAYS[c.year];
export const done = (c: Career): boolean => c.stage >= daysOf(c);
export function newCareer(car: string, year: Year = 2026): Career {
  return { v: 1, year, stage: 0, car, body: fresh(), parked: {}, kits: 3, clock: Object.fromEntries([['yo', 0], ...RIVALS.map((v) => [v.name, 0] as const)]), flags: [], extras: [], places: [], shown: 0 };
}
const num = (v: unknown, a: number, b: number, or: number): number => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : or);
function readWear(v: unknown): Wear {
  const b = (v ?? {}) as Partial<Wear>, n = fresh();
  return { health: num(b.health, 5, 100, 100), parts: n.parts.map((_, i) => num(b.parts?.[i], 0, 1, 0)), dents: n.dents.map((_, i) => num(b.dents?.[i], -4, 4, 0)), wear: num(b.wear, 0, 1, 0), bent: num(b.bent, -1, 1, 0) };
}
/** Lee lo guardado. Lo que esté dañado vuelve a su valor de fábrica; si no hay nada que sirva, null. */
export function readCareer(raw: string | null): Career | null {
  try {
    const o = JSON.parse(raw ?? 'null') as Partial<Career> | null;
    if (o?.v !== 1 || !CARS.some((c) => c.id === o.car)) return null;
    const c = newCareer(o.car!, o.year === 2027 ? 2027 : 2026), days = daysOf(c), ints = (v: unknown, top: number): number[] => (Array.isArray(v) ? v : []).filter((n): n is number => Number.isInteger(n) && n >= 0 && n <= top).slice(0, days);
    c.stage = Math.floor(num(o.stage, 0, days, 0));
    c.kits = Math.floor(num(o.kits, 0, FULL, 0));
    c.body = readWear(o.body);
    for (const q of CARS) { const w = (o.parked as Record<string, unknown> | undefined)?.[q.id]; if (w && q.id !== c.car) c.parked[q.id] = readWear(w); }
    for (const k of Object.keys(c.clock)) c.clock[k] = num(o.clock?.[k], 0, 1e6, 0);
    c.flags = (Array.isArray(o.flags) ? o.flags : []).filter((f): f is string => typeof f === 'string' && f.length < 60).slice(0, 200);
    c.extras = ints(o.extras, days); c.places = ints(o.places, 20);
    // Lo guardado antes de que esto existiera: lo ya corrido ya se vio.
    c.shown = Math.floor(num(o.shown, 0, days, c.stage));
    return c;
  } catch { return null; }
}
/** Cambia de carro en el campamento. Cada uno conserva sus golpes; el que nunca ha corrido llega entero. */
export function swap(c: Career, car: string): void {
  if (car === c.car || !CARS.some((q) => q.id === car)) return;
  c.parked[c.car] = c.body;
  c.body = c.parked[car] ?? fresh();
  delete c.parked[car];
  c.car = car;
}
/** Sale a correr con el carro como quedó. */
export function board(c: Career, r: Race): void {
  const a = r.racers[0]!;
  a.health = c.body.health;
  a.parts.set(c.body.parts); a.dents.set(c.body.dents);
  a.car.wear = c.body.wear; a.car.bent = c.body.bent;
}
export const bodyOf = (a: Racer): Wear => ({ health: Math.max(5, a.health), parts: [...a.parts], dents: [...a.dents], wear: a.car.wear, bent: a.car.bent });
export const addKits = (c: Career, n: number): void => { c.kits = clamp(c.kits + n, 0, FULL); };

export interface Outcome { place: number; time: number; won: number; /** Puesto en la general, antes y después. */ was: number; now: number }
/** El que sigue corriendo cuando llega el jugador: se calcula a qué hora llegaría a su mismo ritmo. */
export function estimate(r: Race, a: Racer): number {
  if (a.finish) return official(a);
  if (a.out) return r.time + PENALTY;
  const s = Math.max(200, along(r, a));
  return r.time + a.fine + Math.max(0, r.finishS - s) / clamp(s / Math.max(30, r.time), 12, 45);
}
/** Cierra una etapa terminada. Si el carro no llegó, no cambia nada: se repite. */
export function settle(c: Career, r: Race): Outcome | null {
  const me = r.racers[0]!;
  if (!me.finish || me.out) return null;
  const was = standing(c), place = rank(r), won = place === 1 ? 4 : place <= 3 ? 3 : 2;
  c.clock.yo = (c.clock.yo ?? 0) + official(me);
  for (const a of r.racers.slice(1)) c.clock[a.name] = (c.clock[a.name] ?? 0) + estimate(r, a);
  c.body = bodyOf(me);
  if (r.tale) { c.kits = clamp(r.tale.kits, 0, FULL); c.flags = [...r.tale.flags].filter((f) => !/^(varado|va) /.test(f)); }
  addKits(c, won);
  c.places[c.stage] = place;
  c.stage = Math.min(daysOf(c), c.stage + 1);
  return { place, time: official(me), won, was, now: standing(c) };
}
/** Cierra una carrera extra: gasta el carro, y según el puesto da repuestos. Fuera de carrera no da nada. */
export function bonus(c: Career, r: Race): { place: number; won: number } {
  const me = r.racers[0]!, place = rank(r), won = me.out ? 0 : place === 1 ? 5 : place <= 3 ? 3 : place <= 5 ? 1 : 0;
  c.body = bodyOf(me);
  if (me.out) c.body.health = 15;
  addKits(c, won);
  if (!c.extras.includes(c.stage)) c.extras.push(c.stage);
  return { place, won };
}
/** La tabla general, del primero al último. */
export function table(c: Career): { name: string; time: number; gap: number }[] {
  const all = Object.entries(c.clock).map(([name, time]) => ({ name, time })).sort((a, b) => a.time - b.time || (a.name === 'yo' ? -1 : 1));
  return all.map((q) => ({ ...q, gap: q.time - all[0]!.time }));
}
export const standing = (c: Career): number => table(c).findIndex((q) => q.name === 'yo') + 1;
/** Gasta un repuesto en una parte (el índice de PARTS). Dice si sirvió. */
export function mend(c: Career, part: number): boolean {
  const b = c.body;
  if (c.kits < 1 || !(b.parts[part]! > 0.01)) return false;
  c.kits--;
  b.parts[part] = Math.max(0, b.parts[part]! - FIXES);
  if (part === 0) b.wear = Math.max(0, b.wear - FIXES);
  if (part === 1 || part === 2) b.bent *= 0.35;
  b.health = Math.min(100, b.health + 14);
  for (let k = 3; k < b.dents.length; k += 4) b.dents[k]! *= 0.7;
  if (b.parts.every((v) => v <= 0.01)) { b.health = 100; b.wear = 0; b.bent = 0; b.dents.fill(0); }
  return true;
}
export const broken = (c: Career): boolean => c.body.parts.some((v) => v > 0.01);
