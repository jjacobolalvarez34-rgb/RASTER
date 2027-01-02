// APAGÓN: el gabinete. Cuatro personas miran las mismas cuentas que el juego y cada una jala para su lado.
// Aquí no hay azar ni se cambia nada: solo se lee el mundo. Lo que se simula corre en una copia.
import { ERAS, KINDS, RES, RES_THE, kind, nextTier, type Family, type Kind, type Res, type Stock } from './catalog.ts';
import { clamp } from './rng.ts';
import { BLOCS, BLOC_NAME, PEOPLE, TICKS, debtOf, monthOf, pact, type City, type World } from './world.ts';
import { WORKING, balanceOf, creditOf, crewWage, feeOf, rateOf, siegeOn, spillOf, weights } from './economy.ts';
import { loadOf } from './grid.ts';
import { EDGE_NAME, frontsOf, holdOf, inBand, pushOf } from './frontier.ts';
import { MAX_HIRED, act, busy, canBuild, canOp, canUpgrade, crewPrice, crews, eraNeeds, giftPrice, pactMood, priceOf, repairPrice, topUp, type Cmd } from './actions.ts';
import { bestLot, wants, type Want } from './rivals.ts';
import { CANDLE, NEAR, indexParts, nextVote, step, votesOf, waysOf, type IndexPart } from './index.ts';

export type Seat = 'hacienda' | 'obras' | 'barrios' | 'relaciones';
export interface Adviser { id: Seat; name: string; role: string; looks: string }
/** Personas inventadas. Ninguna tiene toda la razón: cada una defiende lo suyo. */
export const CABINET: readonly Adviser[] = [
  { id: 'hacienda', name: 'Nora Baena', role: 'Hacienda', looks: 'Dinero, precios y deuda' },
  { id: 'obras', name: 'Elías Toro', role: 'Obras', looks: 'Energía, agua, reparto y desgaste' },
  { id: 'barrios', name: 'Amparo Ríos', role: 'Barrios', looks: 'Lo que siente la gente' },
  { id: 'relaciones', name: 'Simón Duarte', role: 'Relaciones', looks: 'Las otras tres, la Liga y las fronteras' },
];
/** Dónde se ve la cifra: un despacho y lo que hay que señalar en él, o una capa del mapa. */
export type Look = { desk: 'economy' | 'people' | 'region'; mark: string; rival?: number } | { layer: 'energy' | 'smoke' | 'wear' | 'reach' | 'front'; lot?: number };
export interface Advice {
  by: Seat; key: string; weight: number;
  /** Qué hacer, en una frase corta. */
  title: string;
  /** Por qué, siempre con su cifra. */
  why: string;
  look: Look;
  /** La orden exacta. Sin orden, hay que ahorrar o escoger. */
  cmd?: Cmd;
  /** Qué familia abrir cuando es una obra que todavía no se puede pagar. */
  family?: Family;
  /** Lo que ya se dice en Avisos con otras palabras. */
  same?: string;
}

const n0 = (v: number): string => Math.round(v).toLocaleString('es-CO');
const n1 = (v: number): string => v.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const heads = (v: number): string => n0(v * PEOPLE);
const months = (n: number): string => `${String(n)} ${n === 1 ? 'mes' : 'meses'}`;
const THING: Record<Stock, string> = { water: 'agua', food: 'comida', material: 'material', goods: 'bienes' };
const STOCKS: readonly Stock[] = ['material', 'food', 'goods', 'water'];

/** La obra que mejor responde a lo que falta, sin azar: reformar si se puede, y si no la más nueva que alcance. */
export function planFor(w: World, c: City, x: { family: Family; id?: string }): Cmd | null {
  if (!x.id) {
    const up = c.buildings.filter((b) => { const n = nextTier(b.kind); return n?.family === x.family && canUpgrade(w, c, b.lot).ok; }).sort((a, b) => b.wear - a.wear)[0];
    if (up) return { t: 'upgrade', lot: up.lot };
  }
  const list = KINDS.filter((k) => (x.id ? k.id === x.id : k.family === x.family && !k.side && !k.unique && k.id !== 'parque') && k.era <= c.era).sort((a, b) => b.era - a.era);
  for (const k of list) { if (!canBuild(w, c, k.id).ok) continue; const lot = bestLot(c, k.id); if (lot >= 0 && can(w, c, { t: 'build', id: k.id, lot })) return { t: 'build', id: k.id, lot }; }
  return null;
}
/** Un paso de la Gran Vela: cuánto hay de lo que pide. */
export interface CandleStep { id: 'era' | 'money' | 'material' | 'energy' | 'work' | 'lit'; name: string; have: number; want: number; says: string; ok: boolean }
/** La Gran Vela, paso a paso: qué pide, cuánto hay hoy y en cuál va. Lo cumplido antes de empezar la obra no se vuelve a pedir. */
export function candleSteps(w: World, c: City): CandleStep[] {
  const kd = kind('vela'), p = priceOf(w, c, kd), v = c.buildings.find((b) => b.kind === 'vela'), e = c.rep.flow.energy, up = !!v && v.work === 0;
  // Mientras no esté prendida, su gasto todavía no sale en la cuenta: lo que importa es lo que sobra hoy.
  const bought = c.stock.material < p.mat && c.money >= p.money + topUp(w, c, p) && !siegeOn(w, c, 'material'), spare = Math.max(0, e.made - e.need), uses = kd.uses?.energy ?? 0, lit = up && v.lit && v.hurt === 0 && !v.idle, built = v ? (up ? kd.months : clamp(kd.months - Math.ceil(v.work / TICKS), 0, kd.months)) : 0;
  const q = (id: CandleStep['id'], name: string, have: number, want: number, says: string, ok = have >= want): CandleStep => ({ id, name, have: ok ? want : Math.min(have, want), want, says, ok });
  return [
    q('era', `Etapa ${ERAS[kd.era - 1]!.name}`, c.era, kd.era, c.era >= kd.era ? 'Ya llegaste' : `Vas en ${ERAS[c.era - 1]!.name}`),
    q('money', 'Dinero', c.money, p.money, v ? 'Pagado' : `${n0(Math.min(c.money, p.money))} de ${n0(p.money)}`, !!v || c.money >= p.money),
    q('material', 'Material', c.stock.material, p.mat, v ? 'Entregado' : `${n0(Math.min(c.stock.material, p.mat))} de ${n0(p.mat)}${bought ? '. Lo demás se compra' : ''}`, !!v || bought || c.stock.material >= p.mat),
    q('energy', 'Energía que sobre', spare, uses, lit ? 'Le alcanza' : `${n0(Math.min(spare, uses))} de ${n0(uses)}`, lit || spare >= uses),
    q('work', 'La obra', built, kd.months, v ? (up ? 'Terminada' : `${String(built)} de ${months(kd.months)}`) : `Tarda ${months(kd.months)}`, up),
    q('lit', 'Prendida sin parar', c.candle, CANDLE, `${String(c.candle)} de ${months(CANDLE)}${up && !lit ? '. Está apagada' : ''}`, c.candle >= CANDLE),
  ];
}
/** El mundo entero es JSON: copiarlo así sirve en cualquier parte. */
const copyOf = (w: World): World => JSON.parse(JSON.stringify({ ...w, news: [] })) as World;
/** Prueba la orden en una copia: así nunca se aconseja algo que el juego no deja. */
function can(w: World, c: City, cmd: Cmd): boolean { return act(copyOf(w), c.id, cmd).ok; }
const nameOf = (c: City, cmd: Cmd): string => {
  if (cmd.t === 'build') return `Construye ${kind(cmd.id).name}`;
  if (cmd.t !== 'upgrade') return '';
  const b = c.buildings.find((q) => q.lot === cmd.lot), n = b && nextTier(b.kind); return b && n ? `Mejora ${kind(b.kind).name} a ${n.name}` : '';
};
/** Lo mejor de una familia, para nombrarla cuando no hay con qué. */
const target = (c: City, x: Want): Kind | undefined => (x.id ? kind(x.id) : KINDS.filter((k) => k.family === x.family && !k.side && !k.unique && k.id !== 'parque' && k.era <= c.era).sort((a, b) => b.era - a.era)[0]);

/** Todo lo que el gabinete diría hoy, de lo más urgente a lo menos. */
export function adviceOf(w: World, c: City): Advice[] {
  const out: Advice[] = [], add = (a: Advice): void => { out.push(a); };
  const r = c.rep, f = r.flow, era2 = c.era * c.era, net = r.money.reduce((a, l) => a + l.value, 0), price = w.market.price, free = busy(c) < crews(c);
  if (monthOf(w) < 1) return out;

  // ---------- Obras y Barrios: lo que falta en la ciudad ----------
  const figure = (x: Want): { why: string; look: Look; by: Seat } => {
    const res = (['energy', 'water', 'food', 'material', 'goods'] as Res[]).find((q) => q === x.family);
    if (x.why === 'Hay gente sin empleo') return { by: 'barrios', why: `Hay empleo para ${heads(r.jobs)} y buscan ${heads(c.people * WORKING)}.`, look: { desk: 'people', mark: 'jobs' } };
    if (res) return { by: 'obras', why: res === 'energy' ? `Se generan ${n0(f.energy.made)} y se necesitan ${n0(f.energy.need)}. La red va al ${n0(loadOf(c) * 100)} %.` : `Entran ${n1(f[res].made)} de ${THING[res as Stock]} al mes y se gastan ${n1(f[res].need)}. Hay ${n0(c.stock[res as Stock])} guardados.`, look: { desk: 'economy', mark: `res:${res}` } };
    if (x.id === 'parque') return { by: 'barrios', why: 'El humo de las fábricas llega a las casas y tumba la confianza.', look: { layer: 'smoke' } };
    if (x.id === 'policia') return { by: 'barrios', why: `Hay seguridad ${n1(r.security)} para ${heads(c.people)} personas.`, look: { desk: 'people', mark: 'bloc:barrios' } };
    if (x.id === 'radio' || x.id === 'agencia') return { by: 'relaciones', why: `Entran ${n1(r.influence)} de influencia al mes. Con ella se pacta, se espía y se vota.`, look: { desk: 'region', mark: 'vote' } };
    if (x.family === 'homes') return { by: 'barrios', why: `Hay techo para ${heads(r.homes)} y ya son ${heads(c.people)}. Sin casas no llega nadie.`, look: { desk: 'people', mark: 'homes' } };
    if (x.family === 'services') return { by: 'barrios', why: `Los servicios alcanzan para ${heads(r.serves)} de ${heads(c.people)} personas.`, look: { desk: 'people', mark: 'serves' } };
    if (x.family === 'trade') return { by: 'obras', why: x.id === 'puente' ? 'Casi no quedan lotes de este lado del río.' : `Pasan ${n0(r.quotaUsed)} de ${n0(r.quota)} que caben. Lo demás no se vende ni se compra.`, look: { desk: 'economy', mark: 'res:material' } };
    return { by: 'hacienda', why: net >= 0 ? `Quedan ${n0(net)} al mes. Un negocio más hace crecer la economía.` : `Se pierden ${n0(-net)} al mes.`, look: { desk: 'economy', mark: 'net' } };
  };
  const heard = new Set<string>();
  for (const x of wants(w, c)) {
    if (heard.has(x.why)) continue; heard.add(x.why);
    const q = figure(x), cmd = planFor(w, c, x), kd = target(c, x); if (!cmd && !kd) continue;
    add({ ...q, key: `want:${x.id ?? x.family}`, weight: x.weight * (cmd ? 1 : 0.55), title: cmd ? nameOf(c, cmd) : free ? `Ahorra para ${kd!.name}` : `Lo siguiente: ${kd!.name}`, same: x.why, family: x.id ? 'power' : x.family, ...(cmd ? { cmd } : {}) });
  }

  // ---------- Obras: la red, el desgaste y el viaje ----------
  const hurt = c.buildings.filter((b) => b.hurt > 0 && (kind(b.kind).gives?.energy ?? 0) > 0).sort((a, b) => (kind(b.kind).gives?.energy ?? 0) - (kind(a.kind).gives?.energy ?? 0))[0];
  if (hurt && can(w, c, { t: 'repair', lot: hurt.lot })) add({ by: 'obras', key: 'repair', weight: r.dark ? 7 : 4.6, title: `Repara ${kind(hurt.kind).name}`, why: `Está por fuera ${months(Math.ceil(hurt.hurt / TICKS))}. Cuesta ${n0(repairPrice(w, c, hurt.lot))} y vuelve antes.`, look: { layer: 'energy', lot: hurt.lot }, cmd: { t: 'repair', lot: hurt.lot } });
  const wear = c.buildings.reduce((a, b) => a + b.wear, 0) / Math.max(1, c.buildings.length);
  if (wear > 0.22 && c.policy.care < 2 && c.money > 90 * era2) add({ by: 'obras', key: 'care', weight: 1.6 + wear * 4, title: 'Sube el mantenimiento a fondo', why: `El desgaste promedio va en ${n0(wear * 100)} %. Lo gastado rinde menos y se daña más.`, look: { desk: 'people', mark: 'care' }, cmd: { t: 'care', v: 2 } });
  const lost = c.buildings.filter((b) => !b.work && !b.idle && spillOf(c, b.lot) > 0.2);
  if (lost.length > 4) { const cmd = planFor(w, c, { family: 'trade' }); if (cmd) add({ by: 'obras', key: 'reach', weight: 1.3 + lost.length * 0.05, title: `${nameOf(c, cmd)} cerca de lo que queda lejos`, why: `${String(lost.length)} edificios pierden más de 20 % en el viaje.`, look: { layer: 'reach', lot: lost.sort((a, b) => spillOf(c, b.lot) - spillOf(c, a.lot))[0]!.lot }, cmd, family: 'trade' }); }
  // La Gran Vela gana la partida de diez años, y en Sin final da un premio cada año. Se dice desde que empieza Neón: qué falta, con su cifra.
  if (w.mode !== 'rondas' && c.era === 4) {
    const wins = w.mode === 'partida', v = c.buildings.find((b) => b.kind === 'vela'), need = candleSteps(w, c).find((s) => !s.ok && s.id !== 'work' && s.id !== 'lit'), cmd = v || need ? null : planFor(w, c, { family: 'power', id: 'vela' }), look: Look = { desk: 'region', mark: 'vela' };
    if (cmd) add({ by: 'obras', key: 'vela', weight: wins ? 5.2 : 3, title: 'Construye la Gran Vela', why: `Ya alcanza para todo. Son ${months(kind('vela').months)} de obra. ${wins ? `${months(CANDLE)} prendida ganan la partida` : 'Cada doce meses prendida, da confianza e influencia'}.`, look, family: 'power', cmd });
    else if (!v && need) add({ by: 'obras', key: 'vela', weight: wins ? 2.4 : 1.2, title: need.id === 'energy' ? 'Deja energía libre para la Gran Vela' : 'Ahorra para la Gran Vela', why: `${need.name}: ${need.says}. ${wins ? `Prendida ${months(CANDLE)}, ganas` : 'Cada doce meses prendida, da confianza e influencia'}.`, look, family: need.id === 'energy' ? 'energy' : 'power' });
  }
  if (c.era < 4 && !c.eraWork && can(w, c, { t: 'advance' })) add({ by: 'obras', key: 'advance', weight: 5, title: `Empieza la obra mayor a ${ERAS[c.era]!.name}`, why: `Ya están los ${String(eraNeeds(c).length)} requisitos. Tarda ${months(ERAS[c.era]!.months)}.`, look: { desk: 'people', mark: 'folk' }, cmd: { t: 'advance' } });

  // ---------- Hacienda ----------
  const debt = debtOf(c), lim = creditOf(c), poor = net < 0;
  if (poor) {
    // El que más se come sin servirle a nadie: solo si el recurso que da sobra.
    const spare = (x: Res): boolean => f[x].made > f[x].need * 1.4;
    const eat = c.buildings.filter((b) => { const k = kind(b.kind); return !b.work && !b.idle && !k.homes && !k.unique && k.family !== 'services' && k.family !== 'trade' && k.family !== 'power' && !RES.some((x) => (k.gives?.[x] ?? 0) > 0 && !spare(x)); }).map((b) => { const v = balanceOf(w, c, b); return { b, left: v.gives - v.costs }; }).sort((a, b) => a.left - b.left)[0];
    if (eat && eat.left < -2 * c.era) add({ by: 'hacienda', key: 'idle', weight: 3.2 + clamp(-net / (30 * era2), 0, 2), title: `Apaga ${kind(eat.b.kind).name}`, why: `Se come ${n0(-eat.left)} al mes y lo que da ya sobra.`, look: { desk: 'economy', mark: 'eat' }, cmd: { t: 'idle', lot: eat.b.lot } });
    if ((c.hired ?? 0) > 0 && busy(c) < crews(c)) add({ by: 'hacienda', key: 'fire', weight: 2.6, title: 'Despide una cuadrilla', why: `Hay cuadrillas quietas y cada contratada cuesta ${n0(crewWage(c))} al mes.`, look: { desk: 'economy', mark: 'crew' }, cmd: { t: 'crew', n: -1 } });
  }
  if (c.policy.tax < 26 && (poor ? c.confidence > 42 : c.confidence > 62)) {
    const tax = r.money.find((l) => l.label === 'Impuestos')?.value ?? 0, v = Math.min(26, c.policy.tax + 2);
    if (tax > 0) add({ by: 'hacienda', key: 'tax+', weight: poor ? 3.4 : 1.5, title: `Sube el impuesto a ${String(v)} %`, why: `Está en ${String(c.policy.tax)} % y la confianza en ${n0(c.confidence)}. Entrarían unos ${n0((tax * (v - c.policy.tax)) / Math.max(1, c.policy.tax))} más al mes.`, look: { desk: 'economy', mark: 'tax' }, cmd: { t: 'tax', v } });
  }
  const room = Math.max(0, r.quota * 1.5 - (c.told.spot ?? 0));
  for (const s of STOCKS) {
    if (siegeOn(w, c, s) || room < 1) continue;
    const h = w.market.hist[s].slice(-13), mean = h.reduce((a, v) => a + v, 0) / Math.max(1, h.length), over = price[s] / Math.max(0.01, mean) - 1, need = f[s].need, keep = Math.max(need * 4, s === 'material' ? 55 * era2 : 0);
    const n = Math.floor(Math.min(room, c.stock[s] - keep)), worth = n * price[s] * (1 - feeOf(w, c) - 0.04);
    if (n > 5 && worth > 22 * era2 && (poor || over > -0.05)) add({ by: 'hacienda', key: `sell:${s}`, weight: (poor ? 3 : 1.2) + clamp(over, 0, 1) * 2.5 + Math.min(1, worth / (200 * era2)), title: `Vende ${n0(n)} de ${THING[s]}`, why: `Sobran, y el precio está en ${n1(price[s])}${Math.abs(over) >= 0.03 ? `, ${n0(Math.abs(over) * 100)} % ${over > 0 ? 'más' : 'menos'} que en el último año` : ', como todo el año'}. Entran ${n0(worth)}.`, look: { desk: 'economy', mark: `res:${s}` }, cmd: { t: 'spot', res: s, n: -n } });
    const lack = Math.floor(Math.min(room, need * 3 - c.stock[s])), cost = lack * price[s] * (1 + feeOf(w, c) + 0.04);
    if (lack > 3 && c.stock[s] < need * 1.2 && f[s].made + f[s].bought < need && c.money > cost * 1.6) add({ by: 'hacienda', key: `buy:${s}`, weight: 2.2 + (f[s].short > 0.5 ? 2.6 : 0), title: `Compra ${n0(lack)} de ${THING[s]}`, why: `${RES_THE[s][0]!.toUpperCase()}${RES_THE[s].slice(1)} alcanza para menos de ${c.stock[s] < need ? 'un mes' : 'dos meses'}. Cuesta ${n0(cost)}.`, look: { desk: 'economy', mark: `res:${s}` }, cmd: { t: 'spot', res: s, n: lack } });
  }
  if (debt > 40 * c.era && c.money > 260 * era2 && net > 0) { const n = Math.round(Math.min(debt, c.money * 0.4)); add({ by: 'hacienda', key: 'repay', weight: 1.4 + (debt / Math.max(1, lim)) * 1.6, title: `Paga ${n0(n)} de la deuda`, why: `Debes ${n0(debt)}. Con eso te ahorras ${n0(n * rateOf(c))} de intereses al mes.`, look: { desk: 'economy', mark: 'debt' }, cmd: { t: 'repay', n } }); }
  if (!free && (c.hired ?? 0) < MAX_HIRED && c.money > crewPrice(c) * 3 && net > crewWage(c) * 2) add({ by: 'hacienda', key: 'crew', weight: 2.3, title: 'Contrata otra cuadrilla', why: `Hay ${n0(c.money)} guardados y las ${String(crews(c))} cuadrillas están ocupadas. Cuesta ${n0(crewPrice(c))}.`, look: { desk: 'economy', mark: 'crew' }, cmd: { t: 'crew', n: 1 } });
  if (free && c.money < 110 * era2 && debt < lim * 0.35 && net > 4 * era2 && lim - debt > 60) { const n = Math.round(((lim - debt) * 0.3) / 10) * 10; if (n >= 20) add({ by: 'hacienda', key: 'loan', weight: 1.7, title: `Pide ${n0(n)} prestados para construir`, why: `Quedan ${n0(net)} al mes y el interés serían ${n0(n * rateOf(c))}. Hay cuadrillas quietas.`, look: { desk: 'economy', mark: 'debt' }, cmd: { t: 'loan', n } }); }

  // ---------- Barrios ----------
  const w8 = weights(c), low = BLOCS.filter((b) => w8[b] > 0).sort((a, b) => c.blocs[a] - c.blocs[b])[0]!, sore = [...r.blocs[low]].sort((a, b) => a.value - b.value)[0];
  if (c.policy.tax > 12 && c.confidence < 50 && !(poor && c.money < 60 * era2)) add({ by: 'barrios', key: 'tax-', weight: 1.8 + (50 - c.confidence) * 0.09, title: `Baja el impuesto a ${String(Math.max(12, c.policy.tax - 3))} %`, why: `La confianza va en ${n0(c.confidence)}. Los ${BLOC_NAME[low].toLowerCase()} están en ${n0(c.blocs[low])}${sore && sore.value < 0 ? ` y lo que más les pesa es: ${sore.label.toLowerCase()}` : ''}.`, look: { desk: 'people', mark: `bloc:${low}` }, cmd: { t: 'tax', v: Math.max(12, c.policy.tax - 3) } });
  if (c.policy.ration && f.food.short + f.water.short < 0.2 && c.stock.food > f.food.need && c.stock.water > f.water.need) add({ by: 'barrios', key: 'ration-', weight: 3, title: 'Quita el racionamiento', why: `Hay comida para ${n1(c.stock.food / Math.max(0.1, f.food.need))} meses. Racionar molesta a todos.`, look: { desk: 'people', mark: 'ration' }, cmd: { t: 'ration', v: false } });
  if (!c.policy.ration && f.food.short + f.water.short > 1) add({ by: 'barrios', key: 'ration+', weight: 3.4, title: 'Raciona mientras llega más', why: `Faltan ${n1(f.food.short)} de comida y ${n1(f.water.short)} de agua al mes. Con hambre la confianza cae más rápido.`, look: { desk: 'people', mark: 'ration' }, cmd: { t: 'ration', v: true } });

  // ---------- Relaciones ----------
  for (const q of frontsOf(w, c)) {
    const o = w.cities[q.other]!, mine = holdOf(c, q.edge), hers = pushOf(o); if (q.dir <= 0 || mine >= hers + 0.5) continue;
    const lot = canBuild(w, c, 'barricada').ok ? bestLot(c, 'barricada', (l) => inBand(c, l, q.edge)) : -1, look: Look = { layer: 'front' };
    if (lot >= 0) add({ by: 'relaciones', key: `wall:${String(o.id)}`, weight: 5.4, title: `Barricada por el ${EDGE_NAME[q.edge]}`, why: `${o.name} empuja con ${n1(hers)} y ese lado aguanta ${n1(mine)}. Cada barricada suma 1,1.`, look, cmd: { t: 'build', id: 'barricada', lot }, family: 'power' });
    else if (!pact(w, c.id, o.id, 'paz') && can(w, c, { t: 'pact', kind: 'paz', to: o.id }) && pactMood(w, c, o, 'paz') > 10) add({ by: 'relaciones', key: `peace:${String(o.id)}`, weight: 5, title: `Firma la paz con ${o.name}`, why: `Empuja con ${n1(hers)} y ese lado aguanta ${n1(mine)}. Cuesta 12 de influencia.`, look: { desk: 'region', mark: 'rival', rival: o.id }, cmd: { t: 'pact', kind: 'paz', to: o.id } });
  }
  const others = w.cities.filter((o) => o !== c && !o.dead);
  if (w.mode === 'partida') for (const o of others) {
    const way = waysOf(w, o)[0]!; if (way.v < NEAR) continue;
    // Lo que frena, de lo más suave a lo más duro. Sin saber sus cuentas, primero se mira.
    const seen = w.seen.some((s) => s.by === c.id && s.of === o.id), op = (seen ? (['hack', 'sabotage', 'siege'] as const) : (['spy', 'siege'] as const)).find((x) => canOp(w, c, x, o.id).ok); if (!op) continue;
    const res = RES.filter((x) => !siegeOn(w, o, x)).sort((a, b) => o.rep.flow[b].bought * price[b] - o.rep.flow[a].bought * price[a])[0] ?? 'food';
    add({ by: 'relaciones', key: `stop:${String(o.id)}`, weight: 3 + way.v * 2.5, title: { spy: `Espía a ${o.name}`, siege: `Bloquéale ${RES_THE[res]} a ${o.name}`, sabotage: `Sabotea a ${o.name}`, hack: `Provoca un apagón en ${o.name}` }[op], why: `Puede ganar por ${way.name}: ${way.says}.`, look: { desk: 'region', mark: 'race', rival: o.id }, cmd: { t: 'op', op, to: o.id, ...(op === 'siege' ? { res } : {}) } });
  }
  const friend = others.filter((o) => !pact(w, c.id, o.id, 'comercio') && (c.told[`pact${String(o.id)}`] ?? 0) <= w.tick).map((o) => ({ o, m: pactMood(w, c, o, 'comercio') })).sort((a, b) => b.m - a.m)[0];
  if (friend && friend.m > 13 && c.influence >= 8 && r.quota > 1) add({ by: 'relaciones', key: `pact:${String(friend.o.id)}`, weight: 1.9, title: `Pacto comercial con ${friend.o.name}`, why: `Dirían que sí. El peaje va en ${n0(feeOf(w, c) * 100)} % y baja dos años. Cuesta 8 de influencia.`, look: { desk: 'region', mark: 'rival', rival: friend.o.id }, cmd: { t: 'pact', kind: 'comercio', to: friend.o.id } });
  else if (friend && friend.m > -10 && friend.m <= 13 && c.money > giftPrice(c) * 5 && r.quota > 1) add({ by: 'relaciones', key: `gift:${String(friend.o.id)}`, weight: 1.1, title: `Mándale un regalo a ${friend.o.name}`, why: `Todavía no firmaría un pacto. Un regalo de ${n0(giftPrice(c))} sube 14 lo que te aprecian.`, look: { desk: 'region', mark: 'rival', rival: friend.o.id }, cmd: { t: 'gift', to: friend.o.id } });
  const left = nextVote(monthOf(w)) - monthOf(w), bid = Math.floor(c.influence);
  if (left <= 3 && bid >= 10 && (c.told.bid ?? 0) < bid * 0.6 && c.expelled <= w.tick) {
    const foe = others.map((o) => ({ o, v: votesOf(w, o, Math.floor(o.influence * 0.55)) })).sort((a, b) => b.v - a.v)[0]!, mine = votesOf(w, c, bid);
    if (mine > foe.v * 0.92) { let n = bid; while (n > 10 && votesOf(w, c, n - 5) > foe.v * 1.12) n -= 5; add({ by: 'relaciones', key: 'bid', weight: 4.2, title: `Pon ${n0(n)} de influencia en la Liga`, why: `Se vota en ${months(left)}. Tendrías ${n1(votesOf(w, c, n))} votos y ${foe.o.name}, la que sigue, unos ${n1(foe.v)}.`, look: { desk: 'region', mark: 'vote' }, cmd: { t: 'bid', n } }); }
  }
  return out.sort((a, b) => b.weight - a.weight || (a.key < b.key ? -1 : 1));
}

/** Meses que se queda callado un consejo después de decirse, y después de que lo rechacen. */
export const REST = { said: 7, refused: 16 } as const;
/** El consejo del mes: el más urgente que no se haya dicho hace poco, y sin que hable siempre la misma persona. */
export function pickAdvice(w: World, c: City, list = adviceOf(w, c)): Advice | null {
  const m = monthOf(w), ok = list.filter((a) => a.cmd && (c.told[`gab:${a.key}`] ?? -99) <= m);
  const s = (a: Advice): number => a.weight * (c.told['gab:last'] === CABINET.findIndex((q) => q.id === a.by) ? 0.72 : 1);
  return ok.sort((a, b) => s(b) - s(a))[0] ?? null;
}
export function markAdvice(w: World, c: City, a: Advice, rest: number): void { c.told[`gab:${a.key}`] = monthOf(w) + rest; c.told['gab:last'] = CABINET.findIndex((q) => q.id === a.by); }

// ---------- ¿Y si…? ----------
export interface Outcome { net: number; confidence: number; people: number; energy: number; index: number }
export interface WhatIf { months: number; now: Outcome; without: Outcome; with: Outcome; parts: Record<IndexPart, number> }
const outcome = (w: World, c: City): Outcome => ({ net: c.rep.money.reduce((a, l) => a + l.value, 0), confidence: c.confidence, people: c.people, energy: c.rep.flow.energy.made - c.rep.flow.energy.need, index: Object.values(indexParts(w, c)).reduce((a, v) => a + v, 0) });
/** Cuánto hay que esperar para que se note: seis meses, o lo que tarde la obra y dos más. */
export function horizon(c: City, cmd: Cmd): number {
  const b = cmd.t === 'upgrade' ? c.buildings.find((q) => q.lot === cmd.lot) : undefined, k = cmd.t === 'build' ? kind(cmd.id) : b ? nextTier(b.kind) : undefined;
  return Math.max(6, (k?.months ?? 0) + 2, cmd.t === 'advance' ? (ERAS[c.era]?.months ?? 0) + 2 : 0);
}
interface End { o: Outcome; p: Record<IndexPart, number> }
/** Un futuro posible, en una copia: sin sucesos y sin que nadie más decida nada. Nulo si la orden no se puede. */
function future(w: World, c: City, cmd: Cmd | null, span: number, turn: number): End | null {
  const q = copyOf(w), me = q.cities[c.id]!; q.pending = q.recess = null; q.draft = true; q.rng.s = (w.rng.s + turn * 7919) | 0;
  if (cmd && !act(q, c.id, cmd).ok) return null;
  // El mismo azar con la orden y sin ella: la diferencia es de la orden.
  q.rng.s = (w.rng.s + turn * 7919) | 0; for (let t = 0; t < span * TICKS; t++) step(q);
  return { o: outcome(q, me), p: indexParts(q, me) };
}
const PARTS: readonly IndexPart[] = ['economia', 'gente', 'confianza', 'liga', 'etapa', 'rescates'];
/** Qué cambia con una orden. Es una estimación: el juego de verdad trae sucesos y rivales que se mueven. */
export function whatIf(w: World, c: City, cmd: Cmd, span = horizon(c, cmd), runs = 2): WhatIf | null {
  const zero = (): Outcome => ({ net: 0, confidence: 0, people: 0, energy: 0, index: 0 }), a = zero(), b = zero(), parts = { economia: 0, gente: 0, confianza: 0, liga: 0, etapa: 0, rescates: 0 };
  for (let i = 0; i < runs; i++) {
    const y = future(w, c, cmd, span, i), x = y && future(w, c, null, span, i); if (!x || !y) return null;
    for (const k of Object.keys(a) as (keyof Outcome)[]) { a[k] += x.o[k] / runs; b[k] += y.o[k] / runs; }
    for (const k of PARTS) parts[k] += (y.p[k] - x.p[k]) / runs;
  }
  return { months: span, now: outcome(w, c), without: a, with: b, parts };
}

// ---------- ¿Cómo alcanzo a la primera? ----------
export const PART_NAME: Record<IndexPart, string> = { economia: 'Economía', gente: 'Gente', confianza: 'Confianza', liga: 'Presidencias', etapa: 'Etapa', rescates: 'Rescates de la Liga' };
export interface GapPart { id: IndexPart; name: string; mine: number; hers: number; gap: number; says: string }
export interface Gap { rival: City; ahead: boolean; total: number; parts: GapPart[] }
/** La diferencia con la primera, o con la segunda si ya vas de primera, partida en lo que cuenta el índice. */
export function gapOf(w: World, c: City): Gap {
  const rank = [...w.cities].sort((a, b) => sumOf(w, b) - sumOf(w, a)), o = rank.find((q) => q !== c)!, ahead = sumOf(w, c) >= sumOf(w, o), a = indexParts(w, c), b = indexParts(w, o);
  const all = w.cities.reduce((n, q) => n + q.people, 0), gdp = w.cities.reduce((n, q) => n + q.rep.gdp, 0), pc = (v: number, t: number): string => `${n0((v / Math.max(1, t)) * 100)} %`;
  const sore = BLOCS.filter((x) => weights(c)[x] > 0).flatMap((x) => c.rep.blocs[x].map((l) => ({ ...l, x }))).sort((p, q) => p.value * weights(c)[p.x] - q.value * weights(c)[q.x])[0];
  const says: Record<IndexPart, string> = {
    economia: `Mueves ${pc(c.rep.gdp, gdp)} del dinero de la región y ${o.name} ${pc(o.rep.gdp, gdp)}. Cada 1 % vale 7 puntos, hasta 42 %.`,
    gente: `Tienes ${heads(c.people)} habitantes y ${o.name} ${heads(o.people)}: ${pc(c.people, all)} contra ${pc(o.people, all)} de la región.`,
    confianza: `Vas en ${n0(c.confidence)} y ${o.name} en ${n0(o.confidence)}. Cada punto vale 3,2.${sore && sore.value < 0 ? ` Lo que más te resta: ${sore.label.toLowerCase()}.` : ''}`,
    liga: `Has presidido ${String(c.presidencies)} y ${o.name} ${String(o.presidencies)}. Cada una vale 40, hasta tres. Se vota en ${months(nextVote(monthOf(w)) - monthOf(w))}.`,
    etapa: `Estás en ${ERAS[c.era - 1]!.name} y ${o.name} en ${ERAS[o.era - 1]!.name}. Cada etapa vale 11.`,
    rescates: `La Liga te rescató ${String(c.bailouts)} veces y a ${o.name} ${String(o.bailouts)}. Cada una quita 60.`,
  };
  const parts = PARTS.map((id) => ({ id, name: PART_NAME[id], mine: a[id], hers: b[id], gap: b[id] - a[id], says: says[id] })).filter((q) => Math.abs(q.mine) + Math.abs(q.hers) > 0.01);
  return { rival: o, ahead, total: parts.reduce((n, q) => n + q.gap, 0), parts };
}
const sumOf = (w: World, c: City): number => Object.values(indexParts(w, c)).reduce((a, v) => a + v, 0);
export interface Shortcut { advice: Advice; gain: number; months: number; part: IndexPart }
/** De lo que se puede hacer hoy, lo que más puntos da: se prueba cada consejo en una copia, todos con el mismo plazo. */
export function shortcut(w: World, c: City, most = 5): Shortcut | null {
  const list = adviceOf(w, c).filter((a) => a.cmd).slice(0, most); if (!list.length) return null;
  const span = Math.min(12, Math.max(...list.map((a) => horizon(c, a.cmd!)))), base = future(w, c, null, span, 0)!;
  const best = list.map((advice) => { const y = future(w, c, advice.cmd!, span, 0); return y && { advice, months: span, gain: y.o.index - base.o.index, part: [...PARTS].sort((p, q) => y.p[q] - base.p[q] - (y.p[p] - base.p[p]))[0]! }; }).filter((q): q is Shortcut => q !== null).sort((p, q) => q.gain - p.gain)[0];
  return best && best.gain >= 1 ? best : null;
}
