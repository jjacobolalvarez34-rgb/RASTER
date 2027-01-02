// APAGÓN: el estado del mundo. Todo es JSON: se guarda, se copia y se manda por la red tal cual.
import { BASE_PRICE, GRIDS, RES, doctrine, kind, type Era, type Grid, type ModKey, type Res, type Stock, type Terrain } from './catalog.ts';
import { between, clamp, pick, roll, seedOf, type Rng } from './rng.ts';
import type { Recess, Round } from './rounds.ts';
import type { Clash, Edge } from './frontier.ts';

/** Lotes por lado. */
export const SIDE = 21;
export const LOTS = SIDE * SIDE;
export const CENTER = (LOTS - 1) / 2;
/** Cuatro pasos por mes. A velocidad normal un paso dura cinco segundos: 120 meses son 40 minutos. */
export const TICKS = 4;
export const DT = 1 / TICKS;
export const TICK_SECONDS = 5;
export const MATCH_MONTHS = 120;
/** En pantalla la gente va por diez: una casa de tres no llena una ciudad. */
export const PEOPLE = 10;

export type Difficulty = 'aprendiz' | 'normal' | 'dificil' | 'brutal';
export type Mode = 'partida' | 'rondas' | 'infinito';
export type Bloc = 'barrios' | 'obreros' | 'comerciantes' | 'tecnicos';
export const BLOCS: readonly Bloc[] = ['barrios', 'obreros', 'comerciantes', 'tecnicos'];
export const BLOC_NAME: Record<Bloc, string> = { barrios: 'Barrios', obreros: 'Obreros', comerciantes: 'Comerciantes', tecnicos: 'Técnicos' };

export interface Building {
  id: number; kind: string; lot: number; seed: number;
  /** Pasos que le faltan a la obra. */
  work: number;
  /** Si se está reformando: en qué se convierte. */
  next: string | null;
  /** Desgaste, de 0 a 1. */
  wear: number;
  /** Pasos que le faltan para volver de un daño. */
  hurt: number;
  /** Con luz en este paso. */
  lit: boolean;
  /** Cuánto rinde (1 = lo que dice su ficha). */
  eff: number;
  /** El jugador lo apagó. */
  idle: boolean;
}
export interface Mod { id: string; label: string; key: ModKey; value: number; until: number }
export interface Line { label: string; value: number }
export interface Flow { made: number; used: number; need: number; bought: number; sold: number; short: number }
export type TradeMode = 'auto' | 'solo' | 'vende' | 'compra';
export interface Policy {
  tax: number;
  /** 0 abandono, 1 normal, 2 a fondo. */
  care: number;
  /** Racionar comida y agua. */
  ration: boolean;
  /** A quién se protege primero en un apagón. */
  order: Grid[];
  trade: Record<Res, TradeMode>;
  /** Meses de reserva que se quieren tener de cada cosa. */
  keep: Record<Stock, number>;
}
export interface Debt { owner: number; left: number }
export interface Report {
  flow: Record<Res, Flow>;
  money: Line[];
  blocs: Record<Bloc, Line[]>;
  jobs: number; workers: number; homes: number; serves: number; quota: number; quotaUsed: number; security: number; influence: number; store: number; smoke: number;
  gdp: number; dark: number; limit: number;
  /** Qué parte de lo que ofrecen los negocios encuentra quien lo compre. */
  clients: number;
  /** Meses de carbón que les quedan a las plantas. 99 si no queman nada. */
  fuel: number;
  /** Qué parte de sus empleos llenan los esenciales y los demás. */
  staff?: [number, number];
}
export interface Persona { id: string; name: string; says: string; bold: number; trade: number; money: number; build: Partial<Record<string, number>>; taste: string[] }
export interface City {
  id: number; name: string; human: boolean; persona: string;
  era: Era; eraWork: number; doctrines: string[]; needsDoctrine: Era | null;
  money: number; influence: number; debts: Debt[]; bailouts: number;
  stock: Record<Stock, number>; charge: number;
  /** Cuadrillas contratadas aparte de las de la etapa. */
  hired?: number;
  people: number; blocs: Record<Bloc, number>; confidence: number;
  terrain: Terrain[]; buildings: Building[]; lots: number[];
  policy: Policy; mods: Mod[];
  rep: Report;
  /** Meses seguidos con la confianza por el piso, con la hegemonía y con la vela prendida. */
  fear: number; reign: number; candle: number;
  presidencies: number; expelled: number;
  /** Qué tan bien se llevan los demás con esta ciudad, de −100 a 100. */
  likes: number[];
  hist: Hist;
  dead: boolean;
  /** Franjas perdidas por cada lado: norte, oriente, sur y occidente. */
  lost?: number[];
  /** En línea: quién la maneja, si se fue y la cuida la máquina, y cómo cayó si ya perdió. */
  by?: string; away?: boolean; fell?: { how: 'caida' | 'quiebra'; month: number };
  /** En la copia que recibe cada persona las ciudades cambian de número: de qué lado queda cada una. */
  sides?: Edge[];
  /** Lo que ya le han avisado, para no repetir. */
  told: Record<string, number>;
  /** Lo que ha hecho en la partida. */
  tally: { built: number; attacks: number; hits: number; blackouts: number; bought: number; sold: number };
}
export interface Hist { people: number[]; confidence: number[]; gdp: number[]; money: number[]; energy: number[]; /** Puntos del índice y etapa en cada mes: con esto se cuenta la partida al final. */ index?: number[]; era?: number[] }
export interface Market { price: Record<Res, number>; flow: Record<Res, number>; hist: Record<Res, number[]>; inflation: number }
export type NewsTone = 'bien' | 'mal' | 'grave' | 'dato' | 'rival';
export interface News { month: number; tone: NewsTone; title: string; body: string; city: number; /** Número de orden: con él se sabe cuáles son nuevas aunque las viejas se borren. */ n?: number; /** En línea: la única ciudad que la lee, o la única que no. */ to?: number; not?: number }
export interface Pact { kind: 'comercio' | 'paz'; a: number; b: number; until: number }
export interface Siege { by: number; to: number; res: Res; until: number }
export interface Seen { by: number; of: number; until: number }
export interface Power { id: 'boreas' | 'austral'; name: string; says: string; favor: number[] }
export interface Pending { event: string; data: Record<string, number | string>; until: number; /** En línea el texto ya viene escrito: la copia de cada persona no trae los datos de donde sale. */ body?: string; by?: number }
/** Lo que espera a cada persona cuando juegan varias. Con una sola, está suelto en el mundo. */
export interface Desk { pending: Pending | null; nextEvent: number; doneEvents: Record<string, number>; chose: [month: number, event: string, choice: number][] }
/** Un trato que otra persona tiene que contestar. */
export interface Offer { from: number; to: number; kind: Pact['kind']; until: number }
export interface Over { winner: number; how: 'hegemonia' | 'acreedor' | 'liga' | 'vela' | 'indice' | 'caida' | 'quiebra' | 'rondas'; month: number }
export interface World {
  v: 1; seed: number; rng: Rng; tick: number; difficulty: Difficulty; mode: Mode;
  cities: City[]; market: Market; news: News[]; pacts: Pact[]; sieges: Siege[]; seen: Seen[];
  powers: Power[]; tension: number;
  /** Lo que espera respuesta de la persona que juega. */
  pending: Pending | null; nextEvent: number; doneEvents: Record<string, number>;
  /** Lo que se ha decidido: mes, suceso y salida. Con esto se cuenta la partida al final. */
  chose?: [month: number, event: string, choice: number][];
  over: Over | null; uid: number; /** Noticias contadas en toda la partida. */ said?: number;
  /** Ciudades empujándose la cerca. */
  clashes?: Clash[];
  /** Solo en el modo por rondas. */
  round?: Round; recess?: Recess | null;
  /** En línea: el escritorio de cada ciudad con persona, los tratos sin contestar y a quién se le está hablando. */
  desks?: (Desk | null)[]; offers?: Offer[]; only?: number;
  /** La partida ya nació con la policía aparte del cuartel. */
  police?: boolean;
  /** Capítulo del tutorial. Esas ciudades no se guardan ni cuentan como partida. */
  lesson?: number;
  /** Una copia para calcular qué pasaría: nadie decide nada, no hay sucesos ni noticias. */
  draft?: boolean;
  /** Reparto del último voto de la Liga. */
  vote: { month: number; bids: number[]; winner: number } | null;
}

export const PERSONAS: readonly Persona[] = [
  { id: 'ferralia', name: 'Ferralia', says: 'Hornos y orgullo. Si algo sobra en el mercado, lo inundó ella.', bold: 0.55, trade: 0.9, money: 0.9, build: { material: 1.5, goods: 1.5, energy: 1.2 }, taste: ['oficio', 'carbon', 'plan', 'red'] },
  { id: 'umbra', name: 'Puerto Umbra', says: 'Sonríe, firma y cierra el puerto. Vive de lo que a ti te falta.', bold: 0.9, trade: 1.5, money: 1, build: { trade: 1.5, power: 1.3, money: 1.3, parque: 0.7 }, taste: ['puerto', 'banca', 'secreto', 'paraiso'] },
  { id: 'cenit', name: 'Cénit', says: 'Compra deudas como quien compra pan. Nunca grita.', bold: 0.65, trade: 1, money: 1.6, build: { money: 1.6, services: 1.3 }, taste: ['campo', 'banca', 'jardin', 'cabildo'] },
];
export const persona = (id: string): Persona | undefined => PERSONAS.find((p) => p.id === id);

export const xOf = (lot: number): number => lot % SIDE;
export const yOf = (lot: number): number => Math.floor(lot / SIDE);
export const far = (a: number, b: number): number => Math.max(Math.abs(xOf(a) - xOf(b)), Math.abs(yOf(a) - yOf(b)));
const AROUND: number[][][] = [];
/** Lotes a `r` o menos, sin contar el propio. */
export function around(lot: number, r = 1): number[] {
  const key = lot * 4 + r;
  const cache = (AROUND[0] ??= []) as unknown as number[][];
  const got = cache[key];
  if (got) return got;
  const out: number[] = [];
  for (let y = yOf(lot) - r; y <= yOf(lot) + r; y++) for (let x = xOf(lot) - r; x <= xOf(lot) + r; x++) {
    const l = y * SIDE + x;
    if (x >= 0 && y >= 0 && x < SIDE && y < SIDE && l !== lot) out.push(l);
  }
  cache[key] = out;
  return out;
}
/** La etapa en que se abre un lote: la ciudad nace en un cuadro de once por once y cada etapa corre la cerca. */
export const opensAt = (lot: number): Era => clamp(Math.ceil((far(lot, CENTER) - 3) / 2), 1, 4) as Era;
/** Lotes desde el centro hasta la cerca, en cada etapa. */
export const REACH = [0, 5, 7, 9, 10] as const;
/** Si ese lote quedó del otro lado de la cerca que corrió una vecina. */
export function lostAt(c: City, lot: number): boolean {
  const n = c.lost; if (!n) return false;
  const r = REACH[c.era], m = xOf(CENTER), x = xOf(lot), y = yOf(lot);
  return y < m - r + (n[0] ?? 0) || x > m + r - (n[1] ?? 0) || y > m + r - (n[2] ?? 0) || x < m - r + (n[3] ?? 0);
}
/** De qué lado del río queda: 0 es el río, 1 la orilla donde nace la ciudad, −1 la otra. */
export function bankOf(terrain: readonly Terrain[], lot: number): -1 | 0 | 1 {
  if (terrain[lot] === 'river') return 0;
  const y = yOf(lot) * SIDE, x = terrain.indexOf('river', y) - y;
  return x < 0 || x >= SIDE || (xOf(lot) > x) === (xOf(CENTER) > x) ? 1 : -1;
}
const spans = (c: City): number[] => c.buildings.filter((b) => b.kind === 'puente' && b.work <= 0).map((b) => b.lot);
export const bridged = (c: City): boolean => c.buildings.some((b) => b.kind === 'puente' && b.work <= 0);
/** Si ese lote ya es parte del terreno de la ciudad. */
export const isOpen = (c: City, lot: number): boolean => opensAt(lot) <= c.era && !lostAt(c, lot) && (bankOf(c.terrain, lot) >= 0 || bridged(c));
/** Lotes de viaje entre dos puntos. Para pasar a la otra orilla toca ir hasta un puente. */
export function trip(c: City, a: number, b: number): number {
  const p = bankOf(c.terrain, a), q = bankOf(c.terrain, b);
  return p * q >= 0 ? far(a, b) : Math.min(99, ...spans(c).map((s) => far(a, s) + far(s, b)));
}
/** Cuántos lotes de camino hay que abrir para llegar hasta ahí. Pegado a la ciudad, ninguno. */
export function roadTo(c: City, lot: number): number {
  let best = 99;
  for (const b of c.buildings) { if (far(b.lot, lot) - 1 >= best) continue; best = Math.min(best, trip(c, b.lot, lot) - 1); if (best <= 0) return 0; }
  return best;
}
export interface Roads { /** Camino por el borde de arriba de cada lote. */ h: Uint8Array; /** Y por el borde izquierdo. */ v: Uint8Array }
/** Los caminos que unen los barrios sueltos con el resto. Salen solos de dónde está construido: no se guardan. */
export function roadsOf(c: City): Roads {
  const h = new Uint8Array(LOTS), v = new Uint8Array(LOTS), left = new Set(c.lots.flatMap((id, l) => (id ? [l] : []))), groups: number[][] = [];
  while (left.size) {
    const g = [left.values().next().value as number]; left.delete(g[0]!);
    for (const l of g) for (const m of around(l)) if (left.delete(m)) g.push(m);
    groups.push(g);
  }
  groups.sort((a, b) => b.length - a.length);
  const net = groups.shift() ?? [];
  while (groups.length) {
    let top = 1e9, pair: [number, number, number] | null = null;
    groups.forEach((g, i) => { for (const a of g) for (const b of net) { const d = Math.abs(xOf(a) - xOf(b)) + Math.abs(yOf(a) - yOf(b)) + (bankOf(c.terrain, a) * bankOf(c.terrain, b) < 0 ? 200 : 0); if (d < top) { top = d; pair = [a, b, i]; } } });
    if (!pair) break;
    const [a, b, i] = pair as [number, number, number];
    // De la esquina más cercana de uno a la del otro, por los bordes de los lotes.
    const side = (p: number, q: number): [number, number] => (p < q ? [p + 1, q] : p > q ? [p, q + 1] : [p, p]);
    const [x0, x1] = side(xOf(a), xOf(b)), [y0, y1] = side(yOf(a), yOf(b));
    for (let x = Math.min(x0, x1); x < Math.max(x0, x1); x++) h[y0 * SIDE + x] = 1;
    for (let y = Math.min(y0, y1); y < Math.max(y0, y1); y++) v[y * SIDE + x1] = 1;
    net.push(...(groups.splice(i, 1)[0] ?? []));
  }
  return { h, v };
}
/** Lotes libres donde todavía se puede construir. */
export const freeLots = (c: City): number => c.lots.reduce((a, id, l) => a + (!id && c.terrain[l] !== 'river' && isOpen(c, l) ? 1 : 0), 0);

/** El suelo: un río que cruza, tierra fértil cerca, una veta de piedra lejos y bosque suelto. */
export function makeTerrain(seed: number): Terrain[] {
  const r: Rng = { s: seedOf(seed, 7) };
  const t: Terrain[] = Array.from({ length: LOTS }, () => 'plain');
  // El río se queda de un solo lado: nunca pasa por el centro, donde nace la ciudad, y siempre toca el terreno de la primera etapa.
  const west = roll(r) < 0.5, lo = west ? 5 : 12, hi = west ? 8 : 15;
  let x = west ? between(r, 5.4, 7.4) : between(r, 12.6, 14.6);
  const lean = between(r, -0.12, 0.12);
  for (let y = 0; y < SIDE; y++) {
    t[y * SIDE + Math.round(clamp(x, lo, hi))] = 'river';
    const before = Math.round(clamp(x, lo, hi));
    x = clamp(x + lean + between(r, -0.75, 0.75), lo, hi);
    const now = Math.round(x);
    if (y < SIDE - 1 && Math.abs(now - before) > 1) x = before + Math.sign(now - before);
  }
  const blob = (kindOf: Terrain, n: number, size: number, ok: (l: number) => boolean): void => {
    for (let i = 0, guard = 0; i < n && guard < 900; guard++) {
      const l = Math.floor(roll(r) * LOTS);
      if (t[l] !== 'plain' || !ok(l)) continue;
      t[l] = kindOf; i++;
      for (const m of around(l)) if (t[m] === 'plain' && roll(r) < size) t[m] = kindOf;
    }
  };
  const river = (l: number): boolean => around(l, 2).some((m) => t[m] === 'river');
  blob('fertile', 9, 0.42, (l) => river(l) && far(l, CENTER) > 1);
  blob('fertile', 1, 0.3, (l) => far(l, CENTER) === 2);
  blob('fertile', 3, 0.5, (l) => !river(l) && far(l, CENTER) > 6);
  blob('ore', 5, 0.45, (l) => !river(l) && far(l, CENTER) >= 5);
  blob('ore', 1, 0.4, (l) => !river(l) && far(l, CENTER) >= 3 && far(l, CENTER) <= 4);
  blob('ore', 1, 0.15, (l) => far(l, CENTER) === 2);
  // La otra orilla vale el puente: una veta grande y tierra buena.
  blob('ore', 1, 0.55, (l) => bankOf(t, l) < 0 && far(l, CENTER) <= 7);
  blob('fertile', 1, 0.5, (l) => bankOf(t, l) < 0);
  blob('wood', 2, 0.5, (l) => far(l, CENTER) > 1 && far(l, CENTER) < 5 && bankOf(t, l) > 0);
  blob('wood', 20, 0.45, (l) => far(l, CENTER) > 2);
  if (t[CENTER] !== 'river') t[CENTER] = 'plain';
  return t;
}

export const emptyFlow = (): Flow => ({ made: 0, used: 0, need: 0, bought: 0, sold: 0, short: 0 });
export function emptyReport(): Report {
  return {
    flow: { energy: emptyFlow(), water: emptyFlow(), food: emptyFlow(), material: emptyFlow(), goods: emptyFlow() },
    money: [], blocs: { barrios: [], obreros: [], comerciantes: [], tecnicos: [] },
    jobs: 0, workers: 0, homes: 0, serves: 0, quota: 0, quotaUsed: 0, security: 0, influence: 0, store: 0, smoke: 0, gdp: 0, dark: 0, limit: 0, clients: 1, fuel: 99,
  };
}
export function defaultPolicy(): Policy {
  return {
    tax: 20, care: 1, ration: false, order: [...GRIDS],
    trade: { energy: 'auto', water: 'auto', food: 'auto', material: 'auto', goods: 'auto' },
    keep: { water: 2, food: 2, material: 2, goods: 1 },
  };
}

function makeCity(w: World, id: number, name: string, human: boolean, who: string): City {
  const c: City = {
    id, name, human, persona: who, era: 1, eraWork: 0, doctrines: [], needsDoctrine: 1,
    money: 620, influence: 10, debts: [], bailouts: 0,
    stock: { water: 60, food: 90, material: 95, goods: 16 }, charge: 0,
    people: 62, blocs: { barrios: 62, obreros: 62, comerciantes: 60, tecnicos: 60 }, confidence: 62,
    terrain: makeTerrain(seedOf(w.seed, id + 1)), buildings: [], lots: Array.from({ length: LOTS }, () => 0),
    policy: defaultPolicy(), mods: [], rep: emptyReport(), fear: 0, reign: 0, candle: 0, presidencies: 0, expelled: 0,
    likes: [0, 0, 0, 0], hist: { people: [], confidence: [], gdp: [], money: [], energy: [] }, dead: false, told: {},
    tally: { built: 0, attacks: 0, hits: 0, blackouts: 0, bought: 0, sold: 0 },
  };
  // Lo que ya había: dos caseríos, un pozo, una huerta, un molino y unas tiendas alrededor del centro.
  const spots = [CENTER, ...around(CENTER), ...around(CENTER, 2)].filter((l) => c.terrain[l] !== 'river');
  const take = (id2: string, want: (l: number) => number): void => {
    const free = spots.filter((l) => !c.lots[l]).sort((a, b) => want(b) - want(a) || far(a, CENTER) - far(b, CENTER));
    const lot = free[0];
    if (lot !== undefined) place(w, c, id2, lot, true);
  };
  take('caserio', (l) => (l === CENTER ? 1 : 0));
  take('caserio', () => 0);
  take('huerta', (l) => (c.terrain[l] === 'fertile' ? 1 : 0));
  take('pozo', (l) => (around(l).some((m) => c.terrain[m] === 'river') ? 1 : 0));
  take('molino', (l) => far(l, CENTER));
  take('tienda', () => 0);
  return c;
}

export function place(w: World, c: City, id: string, lot: number, done = false): Building {
  const kd = kind(id);
  const b: Building = { id: ++w.uid, kind: id, lot, seed: Math.floor(roll(w.rng) * 1e9), work: done ? 0 : kd.months * TICKS, next: null, wear: 0, hurt: 0, lit: true, eff: 1, idle: false };
  c.buildings.push(b);
  c.lots[lot] = b.id;
  return b;
}
export const at = (c: City, lot: number): Building | undefined => { const id = c.lots[lot]; return id ? c.buildings.find((b) => b.id === id) : undefined; };

/** Las partidas guardadas con el mapa de antes, de trece por trece, quedan en el centro del grande. */
export function widen(w: World): World {
  // Antes el cuartel también cuidaba de los robos. A las partidas viejas les quedan dos años de patrullas, para alcanzar a poner la estación.
  if (!w.police) { w.police = true; for (const c of w.cities) { const n = c.buildings.filter((b) => b.kind === 'cuartel' && b.work <= 0).length; if (n) addMod(w, c, 'relevo', 'Patrullas del cuartel', 'security', 0.6 * n, 24); } }
  const OLD = 13, off = (SIDE - OLD) / 2;
  for (const c of w.cities) {
    if (c.lots.length !== OLD * OLD) continue;
    const was = c.terrain, to = (l: number): number => (Math.floor(l / OLD) + off) * SIDE + (l % OLD) + off, land = makeTerrain(seedOf(w.seed, c.id + 1)).map<Terrain>((t) => (t === 'river' ? 'plain' : t));
    was.forEach((t, l) => { land[to(l)] = t; });
    // El río sigue derecho hacia los bordes nuevos.
    for (let y = 0; y < SIDE; y++) { const from = clamp(y - off, 0, OLD - 1); if (y - off !== from) land[y * SIDE + off + was.slice(from * OLD, (from + 1) * OLD).indexOf('river')] = 'river'; }
    c.terrain = land; c.lots = Array.from({ length: LOTS }, () => 0);
    for (const b of c.buildings) { b.lot = to(b.lot); c.lots[b.lot] = b.id; }
  }
  return w;
}

/** Con `people` hay varias personas: una ciudad para cada una y la máquina lleva las que sobren. */
export function makeWorld(opt: { seed: number; name?: string; difficulty?: Difficulty; mode?: Mode; people?: readonly { city: string; by: string }[] }): World {
  const price = Object.fromEntries(RES.map((r) => [r, BASE_PRICE[r]])) as Record<Res, number>;
  const w: World = {
    v: 1, seed: opt.seed, rng: { s: seedOf(opt.seed, 1) }, tick: 0, difficulty: opt.difficulty ?? 'normal', mode: opt.mode ?? 'partida',
    cities: [], market: { price, flow: { energy: 0, water: 0, food: 0, material: 0, goods: 0 }, hist: Object.fromEntries(RES.map((r) => [r, [BASE_PRICE[r]]])) as Record<Res, number[]>, inflation: 0 },
    news: [], pacts: [], sieges: [], seen: [],
    powers: [
      { id: 'boreas', name: 'Bloque Bóreas', says: 'Presta energía y pide silencio.', favor: [0, 0, 0, 0] },
      { id: 'austral', name: 'Unión Austral', says: 'Presta dinero y pide votos.', favor: [0, 0, 0, 0] },
    ],
    tension: 20, pending: null, nextEvent: 5, doneEvents: {}, over: null, uid: 0, vote: null, police: true,
  };
  const team = opt.people?.slice(0, 4) ?? [];
  w.cities.push(makeCity(w, 0, (team[0]?.city ?? opt.name)?.trim() || 'Vela', true, ''));
  PERSONAS.forEach((p, i) => { const q = team[i + 1]; w.cities.push(makeCity(w, i + 1, q?.city ?? p.name, !!q, q ? '' : p.id)); });
  if (team.length) { w.desks = w.cities.map((c) => (c.human ? { pending: null, nextEvent: w.nextEvent, doneEvents: {}, chose: [] } : null)); w.nextEvent = 1e9; team.forEach((q, i) => { w.cities[i]!.by = q.by; }); }
  return w;
}

export const monthOf = (w: World): number => Math.floor(w.tick / TICKS);
/** 0 enero … 11 diciembre. La partida arranca en marzo: hay tiempo antes del invierno. */
export const seasonMonth = (w: World): number => (monthOf(w) + 2) % 12;
/** Qué tan invierno es, de 0 a 1. */
export const winter = (w: World): number => { const m = seasonMonth(w); return m === 11 || m === 0 || m === 1 ? 1 : m === 10 || m === 2 ? 0.45 : 0; };
export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'] as const;
/** La fecha de un mes cualquiera de la partida, contando desde cero. */
export const dateAt = (m: number): string => `${MONTHS[(m + 2) % 12] ?? ''} del año ${Math.floor((m + 2) / 12) + 1}`;
export const dateOf = (w: World): string => `${MONTHS[seasonMonth(w)] ?? ''}, año ${Math.floor((monthOf(w) + 2) / 12) + 1}`;

export function modOf(c: City, key: ModKey): number {
  const times = key.startsWith('x');
  let v = times ? 1 : 0;
  for (const id of c.doctrines) { const m = doctrine(id)?.mods[key]; if (m !== undefined) v = times ? v * m : v + m; }
  for (const m of c.mods) if (m.key === key) v = times ? v * m.value : v + m.value;
  return v;
}
export function addMod(w: World, c: City, id: string, label: string, key: ModKey, value: number, months: number): void {
  c.mods = c.mods.filter((m) => !(m.id === id && m.key === key));
  c.mods.push({ id, label, key, value, until: w.tick + Math.round(months * TICKS) });
}
/** `to`: la única ciudad que lo lee, y `not`: la única que no. Solo cuentan cuando juegan varias personas. */
export function tell(w: World, tone: NewsTone, title: string, body: string, city = 0, to = w.only, not?: number): void {
  w.news.push({ month: monthOf(w), tone, title, body, city, n: (w.said = (w.said ?? 0) + 1), ...(w.desks && to !== undefined ? { to } : {}), ...(w.desks && not !== undefined ? { not } : {}) });
  const most = w.desks ? 400 : 160; if (w.news.length > most) w.news.splice(0, w.news.length - most);
}
/** Una noticia que se cuenta distinto si la ciudad es de quien lee. `other` nulo: a las demás no les importa. */
export function tellAbout(w: World, c: City, mine: [NewsTone, string, string], other: [NewsTone, string, string] | null): void {
  if (c.human) tell(w, ...mine, c.id, c.id);
  if (other && (!c.human || w.desks)) tell(w, ...other, c.id, undefined, c.human ? c.id : undefined);
}
/** Atiende a una ciudad: mientras tanto, lo que espera respuesta en el mundo es lo suyo y lo que se cuenta solo lo lee ella. */
export function atDesk<T>(w: World, c: City, f: () => T): T {
  const d = w.desks?.[c.id]; if (!d) return f();
  const was: Desk = { pending: w.pending, nextEvent: w.nextEvent, doneEvents: w.doneEvents, chose: w.chose ?? [] }; Object.assign(w, d); w.only = c.id;
  try { return f(); } finally { d.pending = w.pending; d.nextEvent = w.nextEvent; d.doneEvents = w.doneEvents; d.chose = w.chose ?? []; Object.assign(w, was); delete w.only; }
}
export const debtOf = (c: City): number => c.debts.reduce((a, d) => a + d.left, 0);
export const pact = (w: World, a: number, b: number, k: Pact['kind']): Pact | undefined => w.pacts.find((p) => p.kind === k && ((p.a === a && p.b === b) || (p.a === b && p.b === a)));
export { pick, roll, between };
