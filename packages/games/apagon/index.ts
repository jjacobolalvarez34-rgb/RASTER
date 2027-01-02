// APAGÓN: el reloj de la partida. Un paso mueve las cuatro ciudades, el mercado y lo que pasa entre ellas.
import { RES, RES_NAME } from './catalog.ts';
import { clamp } from './rng.ts';
import { BLOCS, BLOC_NAME, MATCH_MONTHS, TICKS, addMod, atDesk, debtOf, monthOf, pact, seasonMonth, tell, tellAbout, type City, type Over, type World } from './world.ts';
import { bail, stepCity } from './economy.ts';
import { stepMarket } from './market.ts';
import { think } from './rivals.ts';
import { deliver, rivalLuck, rollEvent } from './events.ts';
import { lift } from './happen.ts';
import { loadOf, stepGrid } from './grid.ts';
import { holdLost, stepFrontier } from './frontier.ts';
import { champion, monthOfRound, startRounds } from './rounds.ts';

export * from './catalog.ts';
export * from './world.ts';
export * from './economy.ts';
export * from './actions.ts';
export * from './rivals.ts';
export * from './events.ts';
export * from './grid.ts';
export * from './rounds.ts';
export * from './frontier.ts';
export * from './lesson.ts';
export * from './advice.ts';

/** Cuánto hay que mover del dinero de la región, y por cuántos meses, para ganar por economía. */
export const HEGEMONY = 0.42;
export const REIGN = 6;
export const CANDLE = 12;
/** En Sin final nadie gana: cada doce meses prendida, la Gran Vela da esto. */
export const CANDLE_GIFT = { trust: 6, influence: 30 };
/** Veces que la Liga puede intervenir tu ciudad antes de quedarse con ella. */
export const BAILOUTS = 3;
export const VOTES = 4;
/** Cada año hay votación, desde el cuarto. */
export const FIRST_VOTE = 48;
export const isVoteMonth = (m: number): boolean => m >= FIRST_VOTE && m % 12 === 0;
export const nextVote = (m: number): number => Math.max(FIRST_VOTE, (Math.floor(m / 12) + 1) * 12);
/** Con esta confianza se cuentan los meses para caer. */
export const FALL = 20;
export const FALL_MONTHS = 6;

const SKILL = { aprendiz: 0.45, normal: 0.55, dificil: 0.92, brutal: 1 } as const;

export function step(w: World): void {
  if (w.over || w.recess) return;
  if (w.mode === 'rondas' && !w.round) startRounds(w);
  w.tick++;
  w.sieges = w.sieges.filter((s) => s.until > w.tick);
  w.pacts = w.pacts.filter((p) => p.until > w.tick);
  w.seen = w.seen.filter((s) => s.until > w.tick);
  for (const c of w.cities) { holdLost(c); stepCity(w, c); }
  stepMarket(w); if (w.offers?.length) deliver(w);
  if (w.tick % TICKS === 0) month(w);
}

function month(w: World): void {
  const m = monthOf(w);
  w.tension = clamp(w.tension + (20 - w.tension) * 0.03, 0, 100);
  for (const c of w.cities) {
    c.told.spot = 0;
    for (const o of w.cities) c.likes[o.id] = (c.likes[o.id] ?? 0) * 0.985 + (o !== c && pact(w, c.id, o.id, 'comercio') ? 0.4 : 0);
    const h = c.hist;
    h.people.push(Math.round(c.people)); h.confidence.push(Math.round(c.confidence)); h.gdp.push(Math.round(c.rep.gdp)); h.money.push(Math.round(c.money));
    h.energy.push(Math.round(c.rep.flow.energy.made - c.rep.flow.energy.need) || 0);
    (h.index ??= []).push(indexOf(w, c)); (h.era ??= []).push(c.era);
    c.fear = c.confidence < FALL ? c.fear + 1 : 0;
    if (c.human && c.fear > 0) tell(w, 'grave', `${String(FALL_MONTHS - c.fear)} meses para perder la ciudad`, 'La confianza está por el piso. Mira en Gente qué grupo no aguanta más.', c.id, c.id);
    if (!c.human && c.fear >= 4) { bail(w, c); for (const b of BLOCS) c.blocs[b] = 48; c.people *= 0.85; c.fear = 0; }
  }
  for (const r of RES) { const h = w.market.hist[r]; h.push(Math.round(w.market.price[r] * 100) / 100); if (h.length > 400) h.shift(); }
  for (const c of w.cities) stepGrid(w, c);
  stepFrontier(w);
  if (isVoteMonth(m)) vote(w);
  if (w.draft) return;
  for (const c of w.cities) if (!c.human) { think(w, c, SKILL[w.difficulty]); rivalLuck(w, c); } else if (c.away) think(w, c, SKILL.normal);
  for (const c of w.desks ? w.cities.filter((o) => o.human) : w.cities.slice(0, 1)) atDesk(w, c, () => {
    bulletin(w, c);
    if (w.pending && w.pending.until <= w.tick) w.pending.until = w.tick + TICKS; // un suceso espera lo que haga falta
    rollEvent(w, c);
  });
  monthOfRound(w);
  w.over = judge(w);
}

export const shareOf = (w: World, c: City): number => c.rep.gdp / Math.max(1, w.cities.reduce((a, o) => a + o.rep.gdp, 0));
/** Votos que tendría hoy: su gente, lo que la quieren, y la influencia que ponga. */
export const votesOf = (w: World, c: City, bid: number): number => {
  const all = w.cities.reduce((a, o) => a + o.people, 0);
  const like = w.cities.reduce((a, o) => (o === c ? a : a + (o.likes[c.id] ?? 0)), 0) / 3;
  return Math.max(0, 40 * (c.people / Math.max(1, all)) + like * 0.35 + 3.1 * Math.sqrt(bid) + (c.confidence - 50) * 0.25
    // Nadie quiere dueños: cada presidencia pesa, y repetir seguido pesa más.
    - 12 * c.presidencies - (w.vote?.winner === c.id ? 14 : 0));
};
function vote(w: World): void {
  const bids = w.cities.map((c) => Math.min(Math.floor(c.influence), c.told.bid ?? 0));
  const pts = w.cities.map((c, i) => (c.expelled > w.tick ? 0 : votesOf(w, c, bids[i] ?? 0)));
  const win = pts.indexOf(Math.max(...pts));
  w.cities.forEach((c, i) => { c.influence -= bids[i] ?? 0; c.told.bid = 0; });
  const c = w.cities[win];
  if (!c) return;
  c.presidencies++;
  w.vote = { month: monthOf(w), bids, winner: win };
  addMod(w, c, 'presidencia', 'Preside la Liga', 'fee', -0.05, 12);
  addMod(w, c, 'presidencia', 'Preside la Liga', 'comerciantes', 4, 12);
  const won: [string, string] = [`${c.name} preside la Liga`, w.mode !== 'partida' ? 'Un año con el peaje más bajo y los comerciantes contentos.' : `Va por ${String(c.presidencies)} de ${String(VOTES)}. Quien llegue a ${String(VOTES)} gobierna la región.`]; tellAbout(w, c, ['bien', ...won], ['rival', ...won]);
  // A quien más atacó, si nadie lo quiere, lo sacan de la mesa.
  const bully = w.cities.map((o) => ({ o, l: w.cities.reduce((a, x) => (x === o ? a : a + (x.likes[o.id] ?? 0)), 0) / 3 })).sort((a, b) => a.l - b.l)[0];
  if (bully && bully.l < -38 && bully.o !== c) {
    bully.o.expelled = w.tick + 5 * TICKS;
    const out: [string, string] = [`La Liga expulsa a ${bully.o.name}`, 'Cinco meses sin comerciar con nadie.']; tellAbout(w, bully.o, ['grave', ...out], ['rival', ...out]);
  }
}

export type IndexPart = 'economia' | 'gente' | 'confianza' | 'liga' | 'etapa' | 'rescates';
/** De qué está hecho el índice. La suma de las partes es el índice. */
export function indexParts(w: World, c: City): Record<IndexPart, number> {
  const ppl = c.people / Math.max(1, w.cities.reduce((a, o) => a + o.people, 0));
  return { economia: 300 * Math.min(1, shareOf(w, c) / 0.42), gente: 200 * Math.min(1, ppl / 0.42), confianza: 320 * (c.confidence / 100), liga: 40 * Math.min(3, c.presidencies), etapa: 11 * c.era, rescates: -60 * c.bailouts };
}
/** Puntos para cuando se acaba el tiempo, de 0 a 1000. */
export const indexOf = (w: World, c: City): number => Math.max(0, Math.round(Object.values(indexParts(w, c)).reduce((a, v) => a + v, 0)));
/** Cuántas ciudades le deben a esta más de la mitad de lo que deben. */
export function creditorOf(w: World, c: City): City[] {
  return w.cities.filter((o) => { if (o === c) return false; const all = debtOf(o); return all > Math.max(300, o.rep.gdp * 0.6) && (o.debts.find((d) => d.owner === c.id)?.left ?? 0) > all / 2; });
}
/** Una forma de ganar y qué tan cerca está alguien: 0 es nada y 1 es ganada. */
export interface Way { id: 'hegemonia' | 'acreedor' | 'liga' | 'vela'; name: string; v: number; says: string; left: string }
/** Desde aquí ya hay que preocuparse. */
export const NEAR = 0.5;
/** Lo que una ciudad lleva de cada victoria, de lo más cercano a lo más lejano. Todo se ve desde afuera: no hay que espiar. */
export function waysOf(w: World, c: City): Way[] {
  const share = shareOf(w, c), pctOf = (v: number): string => `${String(Math.round(v * 100))} %`;
  const owed = w.cities.filter((o) => o !== c).map((o) => { const all = debtOf(o); return all > Math.max(300, o.rep.gdp * 0.6) ? Math.min(1, (o.debts.find((d) => d.owner === c.id)?.left ?? 0) / (all / 2)) : 0; }).sort((a, b) => b - a), own = creditorOf(w, c).length;
  const v = c.buildings.find((b) => b.kind === 'vela'), up = !!v && v.work === 0;
  const list: Way[] = [
    { id: 'hegemonia', name: 'Hegemonía', v: 0.6 * clamp((share - 0.25) / (HEGEMONY - 0.25), 0, 1) + 0.4 * Math.min(1, c.reign / REIGN), says: c.reign ? `${String(c.reign)} de ${String(REIGN)} meses` : pctOf(share), left: c.reign ? `Le faltan ${String(REIGN - c.reign)} meses con más de ${pctOf(HEGEMONY)}` : `Mueve ${pctOf(share)} de la región. Con ${pctOf(HEGEMONY)} por ${String(REIGN)} meses gana` },
    { id: 'acreedor', name: 'Acreedor', v: ((owed[0] ?? 0) + (owed[1] ?? 0)) / 2, says: `${String(own)} de 2 ciudades`, left: own ? 'Ya es dueña de la deuda de una ciudad. Con otra gana' : 'Está comprando deudas. Con las de dos ciudades gana' },
    { id: 'liga', name: 'Liga', v: Math.min(1, c.presidencies / VOTES), says: `${String(c.presidencies)} de ${String(VOTES)} votos`, left: `Ha presidido ${String(c.presidencies)} de ${String(VOTES)} veces` },
    { id: 'vela', name: 'Gran Vela', v: up ? NEAR + (1 - NEAR) * Math.min(1, c.candle / CANDLE) : v ? NEAR : 0, says: up ? `${String(c.candle)} de ${String(CANDLE)} meses` : v ? 'En obra' : 'Sin empezar', left: up ? `Lleva ${String(c.candle)} de ${String(CANDLE)} meses prendida` : 'La está construyendo. Prendida un año, gana' },
  ];
  return list.sort((a, b) => b.v - a.v);
}
/** Las cuatro, de la que va mejor a la que va peor. En rondas mandan los puntos. */
export function rankOf(w: World): City[] {
  const p = (c: City): number => (w.round ? (w.round.points[c.id] ?? 0) * 1000 : 0) + indexOf(w, c);
  return w.cities.map((c) => ({ c, p: p(c) })).sort((a, b) => b.p - a.p || a.c.id - b.c.id).map((q) => q.c);
}
function judge(w: World): Over | null {
  const month0 = monthOf(w);
  const over = (winner: number, how: Over['how']): Over => ({ winner, how, month: month0 });
  for (const c of w.cities) {
    const how = !c.human ? null : c.fear >= FALL_MONTHS ? 'caida' : c.bailouts >= BAILOUTS ? 'quiebra' : null; if (!how) continue;
    if (!w.desks) return over(best(w, 1), how);
    fall(w, c, how); if (!w.cities.some((o) => o.human)) return over(best(w, 0), how);
  }
  for (const c of w.cities) {
    c.reign = c.era >= 4 && shareOf(w, c) >= HEGEMONY ? c.reign + 1 : 0;
    if (c.reign === 1 && w.mode === 'partida') { const t = `${c.name} mueve ${String(Math.round(shareOf(w, c) * 100))} % de la región`; tellAbout(w, c, ['bien', t, `Sostenlo ${String(REIGN)} meses y ganas.`], ['grave', t, `Si lo sostiene ${String(REIGN)} meses, gana. Hay que frenarla.`]); }
    const v = c.buildings.find((b) => b.kind === 'vela' && b.work === 0);
    if (v && v.lit && v.hurt === 0 && !v.idle) c.candle++; else if (v) c.candle = Math.max(0, c.candle - 1);
    if (v && c.candle === 1 && w.mode === 'partida') { const lit: [string, string] = [`Prenden la Gran Vela en ${c.name}`, `Doce meses sin que se apague, y gana ${c.name}.`]; tellAbout(w, c, ['bien', ...lit], ['grave', ...lit]); }
  }
  if (w.mode === 'rondas') { const won = champion(w, (c) => indexOf(w, c)); return won === null ? null : over(won, 'rondas'); }
  if (w.mode === 'infinito') { for (const c of w.cities) if (c.candle >= CANDLE) anniversary(w, c); return null; }
  for (const c of w.cities) {
    if (c.reign >= REIGN) return over(c.id, 'hegemonia');
    if (c.candle >= CANDLE) return over(c.id, 'vela');
    if (c.presidencies >= VOTES) return over(c.id, 'liga');
    if (creditorOf(w, c).length >= 2) return over(c.id, 'acreedor');
  }
  if (month0 >= MATCH_MONTHS) return over(best(w, 0), 'indice');
  return null;
}
/** La Gran Vela cumple un año en Sin final: da su premio y vuelve a contar. */
function anniversary(w: World, c: City): void {
  const n = (c.told.velas ?? 0) + 1; c.told.velas = n; c.candle = 0; lift(c, 'todos', CANDLE_GIFT.trust); c.influence = Math.min(200, c.influence + CANDLE_GIFT.influence);
  const t = `La Gran Vela de ${c.name} cumple ${n === 1 ? 'un año' : `${String(n)} años`} prendida`; tellAbout(w, c, ['bien', t, `La gente confía más, y ganas ${String(CANDLE_GIFT.influence)} de influencia.`], ['dato', t, `Toda la región habla de ${c.name}.`]);
}
/** En línea, quien pierde la ciudad no acaba la partida de los demás: la Liga la entrega a la máquina. */
function fall(w: World, c: City, how: 'caida' | 'quiebra'): void {
  c.fell = { how, month: monthOf(w) }; c.human = false; bail(w, c); for (const b of BLOCS) c.blocs[b] = 48; c.people *= 0.85; c.fear = 0; w.desks![c.id] = null;
  if (w.recess) w.recess.done = w.recess.done?.filter((i) => i !== c.id);
  tell(w, 'grave', `${c.by ?? c.name} perdió ${c.name}`, how === 'caida' ? 'Seis meses con la confianza por el piso. Desde hoy la gobierna la Liga.' : 'Tres intervenciones. Desde hoy la gobierna la Liga.', c.id);
}
function best(w: World, from: number): number {
  return w.cities.slice(from).map((c) => ({ id: c.id, p: indexOf(w, c) })).sort((a, b) => b.p - a.p)[0]?.id ?? 0;
}

/** El diario: solo cuenta lo que cambió de verdad. */
function bulletin(w: World, c: City): void {
  const m = monthOf(w), f = c.rep.flow, t = c.told;
  const once = (key: string, on: boolean, rest: number, say: () => void): void => { if (on && (t[key] ?? -99) + rest <= m) { t[key] = m; say(); } };
  once('dark', c.rep.dark > 0, 3, () => { tell(w, 'mal', `Faltan ${String(Math.ceil(f.energy.short))} de energía`, `${String(c.rep.dark)} ${c.rep.dark === 1 ? 'edificio' : 'edificios'} a oscuras. En Gente puedes escoger a quién se le corta primero.`); });
  once('load', m >= 10 && c.rep.dark === 0 && loadOf(c) > 0.96, 9, () => { tell(w, 'mal', `La red va al ${String(Math.round(loadOf(c) * 100))} % de su carga`, 'Pasando de 90 %, una planta se puede disparar y llevarse a otras. Deja margen, repara o pon baterías.'); });
  once('fuel', c.rep.fuel < 1, 4, () => { tell(w, 'grave', 'A las plantas se les acaba el material', 'Queman material para dar energía. Compra o guarda más antes de seguir construyendo.'); });
  once('food', f.food.short > 0.5, 3, () => { tell(w, 'grave', 'No alcanza la comida', `Faltan ${String(Math.ceil(f.food.short))} al mes. Es lo que más rápido tumba la confianza.`); });
  once('water', f.water.short > 0.5, 3, () => { tell(w, 'grave', 'Los tanques están vacíos', `Faltan ${String(Math.ceil(f.water.short))} de agua al mes.`); });
  for (const b of BLOCS) once(`bloc:${b}`, c.blocs[b] < 34 && (b !== 'tecnicos' || c.era > 1), 5, () => { const why = [...c.rep.blocs[b]].sort((x, y) => x.value - y.value)[0]; tell(w, 'mal', `Los ${BLOC_NAME[b].toLowerCase()} salen a protestar`, why ? `Lo primero que gritan: ${why.label.toLowerCase()}.` : 'Llenaron la plaza.'); });
  for (const r of RES) {
    const h = w.market.hist[r], now = h[h.length - 1] ?? 1, old = h[Math.max(0, h.length - 5)] ?? now;
    once(`up:${r}`, now > old * 1.42, 6, () => { tell(w, 'dato', `${RES_NAME[r]}: el precio subió ${String(Math.round((now / old - 1) * 100))} %`, 'En cuatro meses. Quien tenga de sobra, que venda.'); });
    once(`down:${r}`, now < old * 0.66, 6, () => { tell(w, 'dato', `${RES_NAME[r]}: el precio cayó ${String(Math.round((1 - now / old) * 100))} %`, 'En cuatro meses. Buen momento para llenar la bodega.'); });
  }
  const s = seasonMonth(w);
  once('winter', s === 9, 6, () => { tell(w, 'dato', 'En dos meses llega el frío', 'Las casas gastan 35 % más energía, y huertas y granjas dan 40 % menos.'); });
  for (const mark of [100, 250, 500, 1000, 2000, 4000]) once(`ppl${String(mark)}`, c.people >= mark, 9999, () => { tell(w, 'bien', `Ya somos ${(mark * 10).toLocaleString('es-CO')}`, 'El registro civil pidió otra mesa.'); });
  once('vote', isVoteMonth(m + 2), 6, () => { tell(w, 'dato', 'En dos meses vota la Liga', w.mode === 'partida' ? 'Pon influencia en Región. Cuatro presidencias y gobiernas.' : 'Pon influencia en Región: presidir baja el peaje.'); });
  // Cómo van las otras: se cuenta antes de que ganen, no cuando ya ganaron.
  if (w.mode === 'partida') for (const o of w.cities) if (o !== c) for (const q of waysOf(w, o)) if (q.id !== 'liga') once(`cerca${String(o.id)}:${q.id}`, q.v >= NEAR && o.reign === 0 && o.candle === 0, 18, () => { tell(w, 'grave', `${o.name} puede ganar por ${q.name}`, `${q.left}.`, o.id); });
  if (w.mode !== 'rondas') once('anuario', m >= 9 && seasonMonth(w) === 0, 6, () => { const r = rankOf(w), i = r.indexOf(c); tell(w, i === 0 ? 'bien' : 'dato', `El año en la región: vas ${['de primera', 'de segunda', 'de tercera', 'de última'][i] ?? ''}`, `${r.map((o, n) => `${String(n + 1)}. ${o.name}, ${String(indexOf(w, o))} puntos`).join('. ')}.`); });
  for (const o of w.cities) if (o !== c) once(`era${String(o.id)}:${String(o.era)}`, o.era > 1 && o.eraWork === 0, 9999, () => { tell(w, 'rival', `${o.name} entra en otra etapa`, `Ya va por ${['', 'Barrio', 'Industria', 'Concreto', 'Neón'][o.era] ?? ''}.`, o.id); });
}
