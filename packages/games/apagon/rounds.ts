// APAGÓN por rondas: ocho metas, una tras otra. Las cuatro ciudades compiten por la misma, y al cerrar cada ronda se escoge una ayuda.
import type { Family, ModKey } from './catalog.ts';
import { pick, roll } from './rng.ts';
import { addMod, debtOf, tellAbout, type City, type World } from './world.ts';

export const ROUNDS = 8;
export const ROUND_MONTHS = 9;
/** Puntos por puesto. La última ronda vale el doble: nadie está perdido antes de tiempo. */
export const PRIZE = [4, 2, 1, 0] as const;

export interface Goal {
  id: string; name: string; says: string; unit: string;
  /** Cómo se mide: lo que cambió en la ronda, el promedio de los meses, lo que se junta o como se termina. */
  how: 'cambio' | 'promedio' | 'suma' | 'final';
  of: (c: City) => number;
  /** Gana el número más bajo. */
  low?: boolean; digits?: number;
  /** Desde qué ronda tiene sentido. */
  from: number;
  /** Lo que las rivales construyen con más ganas mientras dura. */
  build: Family;
}
export const GOALS: readonly Goal[] = [
  { id: 'gente', name: 'Llega gente', says: 'Gana la ciudad que más habitantes sume en la ronda.', unit: 'personas', how: 'cambio', of: (c) => c.people * 10, from: 1, build: 'homes' },
  { id: 'obras', name: 'Pura obra', says: 'Gana la que más obras termine.', unit: 'obras', how: 'cambio', of: (c) => c.tally.built, from: 1, build: 'homes' },
  { id: 'plaza', name: 'La plaza contenta', says: 'Gana la confianza más alta, en promedio de los nueve meses.', unit: 'de confianza', how: 'promedio', digits: 1, of: (c) => c.confidence, from: 1, build: 'services' },
  { id: 'luz', name: 'Luz de sobra', says: 'Gana la que más energía genere por encima de lo que gasta. Un apagón pesa.', unit: '% de sobra', how: 'promedio', of: (c) => { const e = c.rep.flow.energy; return Math.min(400, 100 * (e.made / Math.max(5, e.need) - 1)) - (c.rep.dark ? 40 : 0); }, from: 1, build: 'energy' },
  { id: 'plata', name: 'Que se mueva la plata', says: 'Gana la que más dinero mueva en toda la ronda.', unit: 'de movimiento', how: 'suma', of: (c) => c.rep.gdp, from: 2, build: 'money' },
  { id: 'caja', name: 'La caja llena', says: 'Cuenta el dinero que tengas el último día, menos lo que debas.', unit: 'en caja', how: 'final', of: (c) => c.money - debtOf(c), from: 2, build: 'money' },
  { id: 'afuera', name: 'Vender afuera', says: 'Gana la que más unidades venda a las otras ciudades.', unit: 'vendidas', how: 'cambio', of: (c) => c.tally.sold, from: 2, build: 'trade' },
  { id: 'aire', name: 'Aire limpio', says: 'Gana la que menos humo meta en las casas. Las arboledas se lo tragan.', unit: 'de humo', how: 'promedio', low: true, digits: 2, of: (c) => c.rep.smoke, from: 4, build: 'services' },
  { id: 'voz', name: 'Que se oiga', says: 'Gana la que más influencia junte. Gastarla no resta.', unit: 'de influencia', how: 'suma', digits: 1, of: (c) => c.rep.influence, from: 3, build: 'power' },
  { id: 'techo', name: 'Techo para todos', says: 'Gana la que más cupos de vivienda agregue.', unit: 'cupos', how: 'cambio', of: (c) => c.rep.homes * 10, from: 2, build: 'homes' },
];
export const goalOf = (id: string): Goal => GOALS.find((g) => g.id === id) ?? GOALS[0]!;

export interface Perk {
  id: string; name: string; says: string;
  /** Metas a las que les sirve de frente. En cada descanso sale al menos una que le sirva a la que sigue. */
  fit: readonly string[];
  give?: (c: City) => void; mods?: [ModKey, number][];
}
const era2 = (c: City): number => c.era * c.era;
export const PERKS: readonly Perk[] = [
  { id: 'subsidio', name: 'Subsidio', says: 'Dinero ya: 200 por cada escalón de la etapa', fit: ['caja', 'obras', 'techo'], give: (c) => { c.money += 200 * era2(c); } },
  { id: 'bodega', name: 'Bodega llena', says: 'Material ya, para obras grandes', fit: ['obras', 'techo'], give: (c) => { c.stock.material += 45 * era2(c); } },
  { id: 'voz', name: 'Buena prensa', says: 'Influencia +40 % toda la ronda', fit: ['voz'], mods: [['xInfluence', 1.4]] },
  { id: 'maestros', name: 'Maestros de obra', says: 'Construir cuesta 20 % menos toda la ronda', fit: ['obras', 'techo', 'caja'], mods: [['xBuild', 0.8]] },
  { id: 'aduana', name: 'Aduana abierta', says: 'Cupo de comercio +35 % toda la ronda', fit: ['afuera'], mods: [['xQuota', 1.35]] },
  { id: 'feria', name: 'Feria', says: 'Negocios +18 % toda la ronda', fit: ['plata', 'caja'], mods: [['xMoney', 1.18]] },
  { id: 'lluvia', name: 'Buenas lluvias', says: 'Comida y agua +25 % toda la ronda', fit: ['afuera'], mods: [['xFood', 1.25], ['xWater', 1.25]] },
  { id: 'turbina', name: 'Turbinas nuevas', says: 'Energía +18 % toda la ronda', fit: ['luz'], mods: [['xEnergy', 1.18]] },
  { id: 'fiesta', name: 'Fiestas', says: 'Barrios y obreros +7 toda la ronda', fit: ['plaza', 'gente'], mods: [['barrios', 7], ['obreros', 7]] },
  { id: 'filtros', name: 'Filtros', says: 'Humo a la mitad toda la ronda', fit: ['aire', 'plaza'], mods: [['xSmoke', 0.5]] },
  { id: 'tren', name: 'Tren gratis', says: 'La gente llega 40 % más rápido toda la ronda', fit: ['gente'], mods: [['xGrowth', 1.4]] },
  { id: 'horno', name: 'Horno alquilado', says: 'Material y bienes +20 % toda la ronda', fit: ['afuera'], mods: [['xMaterial', 1.2], ['xGoods', 1.2]] },
];

export interface RoundRow { city: number; value: number; points: number }
export interface RoundLog { goal: string; rows: RoundRow[] }
export interface Round { n: number; goal: string; base: number[]; sum: number[]; months: number; points: number[]; log: RoundLog[] }
/** El descanso entre rondas: mientras exista, el tiempo no corre. */
export interface Recess { log: RoundLog; next: string; perks: string[]; /** En línea: las ciudades que ya escogieron. */ done?: number[] }

const draw = (w: World, n: number, used: string[]): string => pick(w.rng, GOALS.filter((g) => g.from <= n && !used.includes(g.id))).id;
const begin = (w: World, r: Round, n: number, goal: string): void => { const g = goalOf(goal); r.n = n; r.goal = goal; r.months = 0; r.base = w.cities.map((c) => g.of(c)); r.sum = w.cities.map(() => 0); };

export function startRounds(w: World): void {
  w.round = { n: 1, goal: '', base: [], sum: [], months: 0, points: w.cities.map(() => 0), log: [] };
  begin(w, w.round, 1, draw(w, 1, []));
  // Ocho rondas son menos meses que una partida entera: todo va un poco más rápido, para las cuatro.
  for (const c of w.cities) { c.money += 180; addMod(w, c, 'rondas', 'Ritmo de rondas', 'xGrowth', 1.35, 999); addMod(w, c, 'rondas', 'Ritmo de rondas', 'xBuild', 0.85, 999); addMod(w, c, 'rondas', 'Ritmo de rondas', 'xMoney', 1.15, 999); }
}
/** Cómo va cada ciudad en la meta de ahora, de primera a última. */
export function standing(w: World): { city: number; value: number }[] {
  const r = w.round; if (!r) return []; const g = goalOf(r.goal), k = Math.max(1, r.months);
  const v = w.cities.map((c, i) => ({ city: c.id, value: g.how === 'final' ? g.of(c) : g.how === 'cambio' ? g.of(c) - (r.base[i] ?? 0) : g.how === 'suma' ? (r.sum[i] ?? 0) : (r.sum[i] ?? 0) / k }));
  return v.sort((a, b) => (g.low ? a.value - b.value : b.value - a.value) || a.city - b.city);
}
/** Quién ganó una ronda, o quiénes, si empataron. */
export const winners = (w: World, q: RoundLog): string => { const n = q.rows.filter((x) => x.points === q.rows[0]!.points).map((x) => w.cities[x.city]!.name); return n.length > 1 ? `${n.slice(0, -1).join(', ')} y ${n[n.length - 1]!}` : n[0]!; };
export function monthOfRound(w: World): void {
  const r = w.round; if (!r) return; const g = goalOf(r.goal);
  w.cities.forEach((c, i) => { r.sum[i] = (r.sum[i] ?? 0) + g.of(c); }); r.months++;
  if (r.months < ROUND_MONTHS) return;
  const last = r.n >= ROUNDS, list = standing(w), at = (v: number): number => list.findIndex((q) => Math.abs(q.value - v) < 0.05);
  // Empate: las dos se llevan el puesto de arriba.
  const rows = list.map((q) => ({ ...q, points: PRIZE[at(q.value) as 0 | 1 | 2 | 3] * (last ? 2 : 1) })), log: RoundLog = { goal: r.goal, rows };
  for (const q of rows) r.points[q.city] = (r.points[q.city] ?? 0) + q.points; r.log.push(log);
  const first = w.cities[rows[0]!.city]!, both = winners(w, log), said: [string, string] = [`Ronda ${String(r.n)}: ${both}`, `${both === first.name ? 'Ganó' : 'Ganaron'} "${g.name}" y se ${both === first.name ? 'lleva' : 'llevan'} ${String(rows[0]!.points)} puntos.`]; tellAbout(w, first, ['bien', ...said], ['rival', ...said]);
  if (last) return;
  const used = r.log.map((q) => q.goal), next = draw(w, r.n + 1, used), good = PERKS.filter((p) => p.fit.includes(next)), sure = pick(w.rng, good), bag = PERKS.filter((p) => p !== sure), perks = [sure.id];
  while (perks.length < 3) perks.push(bag.splice(Math.floor(roll(w.rng) * bag.length), 1)[0]!.id);
  perks.sort();
  for (const c of w.cities) if (!c.human) give(w, c, pick(w.rng, roll(w.rng) < 0.5 ? good : PERKS));
  w.recess = { log, next, perks };
}
function give(w: World, c: City, p: Perk): void { p.give?.(c); for (const [key, v] of p.mods ?? []) addMod(w, c, `ayuda:${p.id}`, p.name, key, v, ROUND_MONTHS); }
/** La persona escoge su ayuda y empieza la ronda siguiente. Si juegan varias, empieza cuando escoja la última. */
export function takePerk(w: World, id: string, c = w.cities.find((x) => x.human)): string | null {
  const q = w.recess, r = w.round, p = PERKS.find((x) => x.id === id); if (!q || !r || !p || !q.perks.includes(id)) return null;
  if (w.desks && c) { if (!c.human || q.done?.includes(c.id)) return null; (q.done ??= []).push(c.id); }
  if (c) give(w, c, p); if (w.desks && w.cities.some((x) => x.human && !q.done?.includes(x.id))) return p.name;
  w.recess = null; begin(w, r, r.n + 1, q.next); return p.name;
}
/** Quién ganó, si ya se jugaron todas. `tie`: con qué se desempata. */
export function champion(w: World, tie: (c: City) => number): number | null {
  const r = w.round; if (!r || r.log.length < ROUNDS) return null;
  return [...w.cities].sort((a, b) => (r.points[b.id] ?? 0) - (r.points[a.id] ?? 0) || tie(b) - tie(a))[0]!.id;
}
/** Meses que le quedan a la ronda. */
export const roundLeft = (w: World): number => ROUND_MONTHS - (w.round?.months ?? 0);
export const roundMonths = ROUNDS * ROUND_MONTHS;
