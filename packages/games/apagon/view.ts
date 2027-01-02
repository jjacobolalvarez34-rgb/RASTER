// APAGÓN en línea: lo que recibe cada persona. Es el mismo mundo, con su ciudad de primera y sin lo que solo se sabe espiando.
import { RES } from './catalog.ts';
import { eventOf } from './events.ts';
import { edgeOf, type Edge } from './frontier.ts';
import { rankOf } from './index.ts';
import { atDesk, emptyFlow, defaultPolicy, type City, type World } from './world.ts';

/** El número que tiene una ciudad en la copia de `me`. La propia es la cero y las demás quedan en orden. */
export const shown = (me: number, id: number): number => (id < 0 ? id : id === me ? 0 : id < me ? id + 1 : id);
/** De vuelta: qué ciudad es la que esa persona ve con el número `id`. */
export const real = (me: number, id: number): number => (id < 0 || id > 3 ? id : id === 0 ? me : id <= me ? id - 1 : id);

const round = (v: number): number => Math.round(v * 1e4) / 1e4;
/** Una copia de verdad, con los decimales que se alcanzan a notar. */
function copy<T>(v: T): T {
  if (typeof v === 'number') return (Number.isInteger(v) ? v : round(v)) as T;
  if (Array.isArray(v)) return v.map(copy) as T;
  if (v && typeof v === 'object') { const o: Record<string, unknown> = {}; for (const [k, x] of Object.entries(v)) if (x !== undefined) o[k] = copy(x); return o as T; }
  return v;
}
/** Le quita a una ciudad ajena lo que sus dueños no contarían. Lo demás se ve desde afuera: gente, etapa, índice, deuda y edificios. */
function veil(c: City): void {
  c.money = c.influence = c.charge = 0; c.stock = { water: 0, food: 0, material: 0, goods: 0 }; c.policy = defaultPolicy(); c.mods = [];
  c.hist.money = []; c.hist.energy = []; c.doctrines = []; c.tally = { ...c.tally, bought: 0, sold: 0 }; delete c.hired;
  for (const r of RES) c.rep.flow[r] = emptyFlow();
  c.rep.money = []; c.rep.blocs = { barrios: [], obreros: [], comerciantes: [], tecnicos: [] }; c.rep.influence = c.rep.store = 0; for (const b of Object.keys(c.blocs) as (keyof City['blocs'])[]) c.blocs[b] = c.confidence;
  // Cuántas barricadas tiene se averigua espiando.
  const hidden = new Set(c.buildings.filter((b) => b.kind === 'barricada').map((b) => b.id)); if (hidden.size) { c.buildings = c.buildings.filter((b) => !hidden.has(b.id)); c.lots = c.lots.map((id) => (hidden.has(id) ? 0 : id)); }
  for (const b of c.buildings) { b.wear = 0; b.eff = 1; }
}

/** El mundo como lo puede ver la ciudad `me`. No comparte nada con el original. */
export function viewFor(w: World, me: number): World {
  const at = (id: number): number => shown(me, id), order = [0, 1, 2, 3].map((id) => real(me, id)), seats = <T>(l: readonly T[]): T[] => order.map((id) => l[id] as T);
  const mine = w.cities[me]!, spied = new Set(w.seen.filter((s) => s.by === me && s.until > w.tick).map((s) => s.of)), desk = w.desks?.[me] ?? null;
  const v = copy({ ...w, desks: undefined, offers: undefined, only: undefined, cities: seats(w.cities), news: w.news.filter((n) => (n.to === undefined || n.to === me) && n.not !== me).slice(-120) }) as World;
  // El azar no viaja: con él se sabría lo que va a pasar.
  v.rng = { s: w.tick * 7919 }; v.seed = (w.seed * 31 + 7) | 0;
  v.cities.forEach((c, i) => {
    const was = w.cities[order[i]!]!; c.id = i; c.human = i === 0; c.likes = seats(was.likes.map(round)); for (const d of c.debts) d.owner = at(d.owner);
    c.sides = order.map((o) => (o === was.id ? 0 : edgeOf(was, o))) as Edge[];
    if (i === 0) c.told = Object.fromEntries(Object.entries(was.told).filter(([k]) => /^(op:|pact|bid$|spot$)/.test(k)).map(([k, x]) => [k.replace(/^pact(\d)$/, (_, n: string) => `pact${String(at(Number(n)))}`), x]));
    else { c.told = {}; if (!spied.has(was.id)) veil(c); }
  });
  for (const n of v.news) { n.city = at(n.city); delete n.to; delete n.not; }
  for (const p of v.pacts) { p.a = at(p.a); p.b = at(p.b); }
  for (const s of v.sieges) { s.by = at(s.by); s.to = at(s.to); }
  v.seen = v.seen.filter((s) => s.by === me).map((s) => ({ ...s, by: 0, of: at(s.of) }));
  for (const q of v.clashes ?? []) { q.by = at(q.by); q.to = at(q.to); }
  for (const p of v.powers) p.favor = seats(p.favor);
  if (v.vote) { v.vote.bids = seats(v.vote.bids); v.vote.winner = at(v.vote.winner); }
  if (v.round) { const r = v.round; r.base = seats(r.base); r.sum = seats(r.sum); r.points = seats(r.points); for (const l of r.log) for (const q of l.rows) q.city = at(q.city); }
  if (v.recess) { for (const q of v.recess.log.rows) q.city = at(q.city); if (v.recess.done?.includes(me) || !mine.human) v.recess = null; else delete v.recess.done; }
  v.pending = null; v.nextEvent = 1e9; v.doneEvents = {}; v.chose = [];
  if (desk) {
    v.chose = copy(desk.chose);
    if (desk.pending) atDesk(w, mine, () => { const p = w.pending!, e = eventOf(p.event), by = e?.by?.(w, mine); v.pending = { event: p.event, data: {}, until: p.until, ...(e ? { body: e.body(w, mine) } : {}), ...(by ? { by: at(by.id) } : {}) }; v.doneEvents = p.event in w.doneEvents ? { [p.event]: w.doneEvents[p.event]! } : {}; });
  }
  if (v.over) v.over.winner = at(v.over.winner);
  else if (mine.fell) v.over = { ...mine.fell, winner: at(rankOf(w).find((c) => c !== mine)!.id) };
  return v;
}

/** Lo que cambió entre dos copias. `[v]` cambia todo por `v`, `0` lo borra, y un objeto dice qué cambió adentro. */
export type Patch = [unknown] | 0 | { [key: string]: Patch };
export function diff(a: unknown, b: unknown): Patch | undefined {
  if (a === b) return undefined;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return [b];
  const x = a as Record<string, unknown>, y = b as Record<string, unknown>, out: Record<string, Patch> = {}; let any = false;
  // Una lista que se acortó o se corrió cambia casi toda: sale más barato mandarla de nuevo.
  if (Array.isArray(a) && Array.isArray(b) && (b.length < a.length || (a.length && typeof a[0] === 'object' && a[0]?.id !== b[0]?.id))) return [b];
  for (const k of Object.keys(y)) { if (!(k in x)) { out[k] = [y[k]]; any = true; continue; } const d = diff(x[k], y[k]); if (d !== undefined) { out[k] = d; any = true; } }
  for (const k of Object.keys(x)) if (!(k in y)) { out[k] = 0; any = true; }
  return any ? out : undefined;
}
/** Aplica los cambios sobre `a` y devuelve el resultado. Lo que no cambió queda compartido. */
export function patch(a: unknown, d: Patch | undefined): unknown {
  if (d === undefined) return a; if (Array.isArray(d)) return d[0]; if (d === 0) return undefined;
  const out = (Array.isArray(a) ? [...(a as unknown[])] : { ...(a as object) }) as Record<string, unknown>;
  for (const [k, q] of Object.entries(d)) { if (k === '__proto__') continue; if (q === 0) delete out[k]; else out[k] = patch(out[k], q); }
  return out;
}
