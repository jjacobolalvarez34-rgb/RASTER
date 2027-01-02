// APAGÓN: las fronteras. Cada rival queda de un lado del mapa; cuando las dos ciudades llegan a la segunda etapa, las cercas se tocan.
// Correr la cerca avisa con tiempo: quien la va a perder alcanza a poner barricadas de ese lado.
import { ERAS } from './catalog.ts';
import { between, clamp } from './rng.ts';
import { CENTER, LOTS, REACH, SIDE, TICKS, addMod, isOpen, lostAt, pact, tell, tellAbout, xOf, yOf, type City, type World } from './world.ts';

/** 0 norte, 1 oriente, 2 sur, 3 occidente. */
export type Edge = 0 | 1 | 2 | 3;
export const EDGE_NAME = ['norte', 'oriente', 'sur', 'occidente'] as const;
/** Un empujón en marcha. `at`: cuándo llega; `left`: cuántos golpes le quedan. */
export interface Clash { by: number; to: number; at: number; left: number }
/** Franjas que se pueden perder por cada lado, y a cuántos lotes de la línea sirve una barricada. */
export const MOST_LOST = 3, BAND = 4, WARNING = 3;
const TOUCH = 2;

/** De qué lado de su mapa ve una ciudad a otra. El lado del río queda libre. */
export function edgeOf(c: City, other: number): Edge {
  if (c.sides) return c.sides[other] ?? 0;
  const land: Edge = c.terrain.indexOf('river') % SIDE < xOf(CENTER) ? 1 : 3, i = [0, 1, 2, 3].filter((q) => q !== c.id).indexOf(other);
  return ([0, land, 2] as const)[clamp(i, 0, 2) as 0 | 1 | 2];
}
export const touching = (a: City, b: City): boolean => a !== b && a.era >= TOUCH && b.era >= TOUCH && !a.dead && !b.dead;
/** A cuántos lotes de la línea queda, hacia adentro. Menos de cero: del otro lado. */
export function inward(c: City, lot: number, e: Edge): number {
  const r = REACH[c.era]!, m = xOf(CENTER), x = xOf(lot), y = yOf(lot);
  return [y - (m - r), m + r - x, m + r - y, x - (m - r)][e]! - (c.lost?.[e] ?? 0);
}
export const inBand = (c: City, lot: number, e: Edge): boolean => { const d = inward(c, lot, e); return d >= 0 && d < BAND; };
/** Si ese lote sirve para una barricada: cerca de alguno de los tres lados con vecina. */
export const atFront = (c: City, lot: number): boolean => [0, 1, 2, 3].some((o) => o !== c.id && inBand(c, lot, edgeOf(c, o)));

const works = (b: City['buildings'][number]): boolean => (b.work <= 0 || b.next !== null) && b.hurt <= 0 && !b.idle;
const posts = (c: City): number => Math.min(4, c.buildings.filter((b) => b.kind === 'cuartel' && works(b)).length);
export const wallsOf = (c: City, e: Edge): City['buildings'] => c.buildings.filter((b) => b.kind === 'barricada' && works(b) && inBand(c, b.lot, e));
/** Con cuánta fuerza empuja y con cuánta aguanta por ese lado. */
export const pushOf = (c: City): number => 1.6 + 0.5 * c.era + 0.6 * posts(c);
export const holdOf = (c: City, e: Edge): number => 1 + 0.5 * c.era + 0.4 * posts(c) + 1.1 * wallsOf(c, e).length;
/** Franjas que una ciudad le tiene tomadas a las demás. */
export const wonBy = (w: World, c: City): number => w.cities.reduce((a, o) => a + (o === c ? 0 : (o.lost?.[edgeOf(o, c.id)] ?? 0)), 0);
export const clashOf = (w: World, a: number, b: number): Clash | undefined => w.clashes?.find((q) => (q.by === a && q.to === b) || (q.by === b && q.to === a));

/** Los lotes abiertos pegados a la línea de ese lado. */
export function lineOf(c: City, e: Edge): number[] { const out: number[] = []; for (let l = 0; l < LOTS; l++) if (c.terrain[l] !== 'river' && isOpen(c, l) && inward(c, l, e) === 0) out.push(l); return out; }
export interface Front { other: number; edge: Edge; /** Franjas que me tienen, y que yo le tengo. */ lost: number; won: number; /** 1 vienen, −1 voy yo, 0 quieto. */ dir: -1 | 0 | 1; /** Meses para que lleguen; 0 si ya están golpeando. */ months: number }
/** Cómo está cada frontera de una ciudad. Las que todavía no se tocan no salen. */
export function frontsOf(w: World, c: City): Front[] {
  return w.cities.filter((o) => touching(c, o)).map((o) => {
    const q = clashOf(w, c.id, o.id), edge = edgeOf(c, o.id);
    return { other: o.id, edge, lost: c.lost?.[edge] ?? 0, won: o.lost?.[edgeOf(o, c.id)] ?? 0, dir: !q ? 0 : q.to === c.id ? 1 : -1, months: q ? Math.max(0, Math.ceil((q.at - w.tick) / TICKS)) : 0 };
  });
}

/** Por qué no se puede empujar a esa ciudad, o nada si se puede. */
export function pushBar(w: World, c: City, t: City): string | null {
  if (!touching(c, t)) return `Las cercas se tocan cuando las dos lleguen a ${ERAS[TOUCH - 1]!.name}`;
  if (clashOf(w, c.id, t.id)) return 'Ya están chocando';
  if ((t.lost?.[edgeOf(t, c.id)] ?? 0) >= MOST_LOST) return 'Ya le quitaste todo lo que se podía';
  return null;
}
export function startPush(w: World, c: City, t: City): void {
  (w.clashes ??= []).push({ by: c.id, to: t.id, at: w.tick + WARNING * TICKS, left: 2 });
  const side = EDGE_NAME[edgeOf(t, c.id)];
  const title = `${c.name} va a correr la cerca de ${t.name}`; tellAbout(w, t, ['grave', title, `Llegan en ${String(WARNING)} meses por el ${side}. Pon barricadas de ese lado o firma la paz.`], ['rival', title, 'Ya se ven las antorchas del otro lado.']);
}
/** Cada mes: los que llegaron, golpean. */
export function stepFrontier(w: World): void {
  const keep: Clash[] = [];
  for (const q of w.clashes ?? []) {
    const c = w.cities[q.by], t = w.cities[q.to];
    if (!c || !t || c.dead || t.dead) continue;
    if (pact(w, c.id, t.id, 'paz')) { if (c.human || t.human) tell(w, 'bien', 'Se apagan las antorchas', `${c.name} y ${t.name} firmaron. Cada quien se queda donde está.`, w.desks ? t.id : 0); continue; }
    if (w.tick < q.at) { keep.push(q); continue; }
    const mine = edgeOf(t, c.id), side = EDGE_NAME[mine], walls = wallsOf(t, mine);
    if (pushOf(c) + between(w.rng, -0.5, 0.5) > holdOf(t, mine)) {
      const back = edgeOf(c, t.id), own = c.lost?.[back] ?? 0;
      // Primero se recupera lo propio.
      if (own > 0) (c.lost ??= [0, 0, 0, 0])[back] = own - 1; else { const l = (t.lost ??= [0, 0, 0, 0]); l[mine] = Math.min(MOST_LOST, (l[mine] ?? 0) + 1); }
      if (walls[0]) walls[0].hurt = 3 * TICKS;
      t.tally.hits++;
      if (t.human) tell(w, 'grave', `${c.name} corrió la cerca por el ${side}`, own > 0 ? 'Recuperó una franja que era suya.' : 'Perdiste una franja con todo lo que tenía encima. Se recupera empujando de vuelta, desde Región.', t.id, t.id);
      if (c.human && (w.desks || !t.human)) tell(w, 'bien', own > 0 ? `Recuperaste una franja de ${t.name}` : `Le corriste la cerca a ${t.name}`, own > 0 ? 'Lo que había encima vuelve a trabajar.' : 'Cada franja tomada sube 4 % tus negocios.', c.id, c.id);
      if (--q.left > 0 && (t.lost?.[mine] ?? 0) < MOST_LOST) keep.push(q);
    } else {
      addMod(w, c, 'rechazo', `Los devolvieron de ${t.name}`, 'obreros', -5, 5); addMod(w, t, 'aguante', `La cerca aguantó a ${c.name}`, 'barrios', 5, 5);
      for (const b of walls) b.wear = Math.min(1, b.wear + 0.18);
      if (t.human) tell(w, 'bien', `${t.name} aguantó por el ${side}`, `La gente de ${c.name} se devolvió. Las barricadas quedaron golpeadas.`, t.id, t.id);
      if (c.human && (w.desks || !t.human)) tell(w, 'mal', `No pasaron en ${t.name}`, 'Tenían más defensa que tú empuje. Con cuarteles se empuja más.', c.id, c.id);
    }
  }
  w.clashes = keep;
  for (const c of w.cities) { const n = wonBy(w, c); if (n > 0) addMod(w, c, 'tierra', 'Tierra ganada en la frontera', 'xMoney', 1 + 0.04 * n, 1.25); }
}
/** Lo que está en una franja perdida no trabaja. */
export function holdLost(c: City): void { if (c.lost?.some((n) => n > 0)) for (const b of c.buildings) if (lostAt(c, b.lot)) b.hurt = Math.max(b.hurt, 2); }
