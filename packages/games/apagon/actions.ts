// APAGÓN: todo lo que una ciudad puede hacer. El mundo manda: cada orden dice si se pudo y, si no, por qué.
import { DOCTRINES, ERAS, RES, RES_NAME, RES_THE, kind, nextTier, type Grid, type Kind, type Res, type Stock } from './catalog.ts';
import { between, clamp, roll } from './rng.ts';
import {
  BLOCS, BLOC_NAME, SIDE, TICKS, addMod, around, at, bankOf, bridged, debtOf, lostAt, opensAt, roadTo, modOf, monthOf, pact, place, tell, tellAbout,
  type Bloc, type City, type TradeMode, type World,
} from './world.ts';
import { atFront, pushBar, startPush } from './frontier.ts';
import { borrow, creditOf, feeOf, siegeOn } from './economy.ts';

export type Op = 'spy' | 'siege' | 'dump' | 'lure' | 'propaganda' | 'sabotage' | 'debt' | 'hack' | 'push';
export type Cmd =
  | { t: 'build'; id: string; lot: number } | { t: 'upgrade'; lot: number } | { t: 'demolish'; lot: number } | { t: 'idle'; lot: number } | { t: 'repair'; lot: number }
  | { t: 'tax'; v: number } | { t: 'care'; v: number } | { t: 'ration'; v: boolean } | { t: 'order'; v: Grid[] } | { t: 'trade'; res: Res; v: TradeMode } | { t: 'keep'; res: Stock; v: number }
  | { t: 'loan'; n: number } | { t: 'repay'; n: number } | { t: 'spot'; res: Stock; n: number }
  | { t: 'crew'; n: 1 | -1 }
  | { t: 'advance' } | { t: 'doctrine'; id: string }
  | { t: 'op'; op: Op; to: number; res?: Res; bloc?: Bloc } | { t: 'pact'; kind: 'comercio' | 'paz'; to: number } | { t: 'gift'; to: number } | { t: 'bid'; n: number };
export type Result = { ok: true; note?: string } | { ok: false; why: string };
const no = (why: string): Result => ({ ok: false, why });
const yes = (note?: string): Result => (note === undefined ? { ok: true } : { ok: true, note });
const n0 = (x: number): string => Math.round(x).toLocaleString('es-CO');

/** Obras que se pueden llevar a la vez. */
export const crews = (c: City): number => ([0, 2, 3, 4, 5][c.era] ?? 2) + (c.hired ?? 0);
export const MAX_HIRED = 3;
/** Lo que cuesta contratar otra cuadrilla. Cada una cobra además todos los meses. */
export const crewPrice = (c: City): number => Math.round((160 * c.era ** 2 * (1 + 0.8 * (c.hired ?? 0))) / 10) * 10;
export const busy = (c: City): number => c.buildings.filter((b) => b.work > 0).length;
export interface Price { money: number; mat: number }
export function priceOf(w: World, c: City, kd: Kind, reform = false): Price {
  const m = modOf(c, 'xBuild') * (1 + 0.35 * clamp(w.market.inflation, -0.3, 2)) * (reform ? 0.72 : 1);
  return { money: Math.round(kd.cost * m), mat: Math.round(kd.mat * (reform ? 0.75 : 1)) };
}
/** Si falta material, la obra lo compra afuera, más caro que por el comercio normal. */
export function topUp(w: World, c: City, p: Price): number {
  const lack = p.mat - c.stock.material;
  return lack > 0 ? Math.ceil(lack * w.market.price.material * (1.25 + feeOf(w, c))) : 0;
}
function afford(w: World, c: City, p: Price): Result {
  const extra = topUp(w, c, p);
  if (extra && siegeOn(w, c, 'material')) return no(`Faltan ${n0(p.mat - c.stock.material)} de material, y está bloqueado`);
  if (c.money < p.money + extra) return no(`Faltan ${n0(p.money + extra - c.money)} de dinero${extra ? ' (incluye comprar material)' : ''}`);
  return yes();
}
function charge(w: World, c: City, p: Price): void {
  const extra = topUp(w, c, p);
  if (extra) { const n = p.mat - c.stock.material; w.market.flow.material -= n; c.stock.material = p.mat; c.tally.bought += n; }
  c.money -= p.money + extra; c.stock.material -= p.mat;
}
/** Lo que cuesta abrir el camino hasta un lote apartado. */
export const roadPrice = (c: City, lot: number): number => Math.round(roadTo(c, lot) * [0, 8, 18, 40, 80][c.era]!);
export function canPlace(c: City, id: string, lot: number): Result {
  if (lot < 0 || lot >= SIDE * SIDE || !Number.isInteger(lot)) return no('Fuera del mapa');
  const bridge = id === 'puente', side = bankOf(c.terrain, lot);
  if (c.lots[lot]) return no('Ese lote está ocupado');
  if (opensAt(lot) > c.era) return no(`Ese terreno se abre en la etapa ${ERAS[opensAt(lot) - 1]?.name ?? ''}`);
  if (lostAt(c, lot)) return no('Ese lado lo tiene tomado una vecina');
  if (id === 'barricada' && !atFront(c, lot)) return no('Va cerca de la cerca con una vecina');
  if (side === 0 && !bridge) return no('Es el río: ahí solo va un puente');
  if (side !== 0 && bridge) return no('El puente va sobre el río');
  if (side < 0 && !bridged(c)) return no('Es la otra orilla: primero hace falta un puente');
  if (kind(id).site?.must && !around(lot).some((l) => c.terrain[l] === kind(id).site?.near)) return no('Tiene que ir junto al río');
  if (kind(id).unique && c.buildings.some((b) => b.kind === id || b.next === id)) return no('Solo puede haber una');
  return yes();
}
export function canBuild(w: World, c: City, id: string): Result {
  const kd = kind(id);
  if (kd.era > c.era) return no(`Se abre en la etapa ${ERAS[kd.era - 1]?.name ?? ''}`);
  if (kd.unique && c.buildings.some((b) => b.kind === id || b.next === id)) return no('Solo puede haber una');
  if (busy(c) >= crews(c)) return no(`Las ${String(crews(c))} cuadrillas están ocupadas${(c.hired ?? 0) < MAX_HIRED ? '. En Economía puedes contratar otra' : ''}`);
  return afford(w, c, priceOf(w, c, kd));
}
export function canUpgrade(w: World, c: City, lot: number): Result {
  const b = at(c, lot);
  if (!b) return no('Ahí no hay nada');
  const n = nextTier(b.kind);
  if (!n) return no('Ya es lo más grande que puede ser');
  if (b.work > 0) return no('Está en obra');
  if (n.era > c.era) return no(`Se abre en la etapa ${ERAS[n.era - 1]?.name ?? ''}`);
  if (n.unique && c.buildings.some((x) => x.kind === n.id || x.next === n.id)) return no('Solo puede haber una');
  if (busy(c) >= crews(c)) return no(`Las ${String(crews(c))} cuadrillas están ocupadas${(c.hired ?? 0) < MAX_HIRED ? '. En Economía puedes contratar otra' : ''}`);
  return afford(w, c, priceOf(w, c, n, true));
}
export interface Need { label: string; have: number; want: number; ok: boolean }
export function eraNeeds(c: City): Need[] {
  const e = ERAS[c.era];
  if (!e) return [];
  const variety = new Set(c.buildings.filter((b) => b.work === 0).map((b) => b.kind)).size;
  return [
    { label: 'Habitantes', have: Math.round(c.people * 10), want: e.people * 10, ok: c.people >= e.people },
    { label: 'Tipos de edificio', have: variety, want: e.variety, ok: variety >= e.variety },
    { label: 'Confianza', have: Math.round(c.confidence), want: 45, ok: c.confidence >= 45 },
    { label: 'Dinero', have: Math.floor(c.money), want: e.money, ok: c.money >= e.money },
    { label: 'Material', have: Math.floor(c.stock.material), want: e.mat, ok: c.stock.material >= e.mat },
  ];
}

export interface OpInfo { op: Op; name: string; says: string; era: number; influence: number; money: (c: City) => number; needs?: string; wait: number }
/** Meter la mano en otra ciudad. Todo cuesta, y casi todo deja huella. */
export const OPS: readonly OpInfo[] = [
  { op: 'spy', name: 'Espiar', says: 'Ves sus cuentas de verdad y su ciudad durante 12 meses. Y con alguien adentro es la mitad de fácil que te descubran.', era: 2, influence: 8, money: (c) => 16 * c.era * c.era, wait: 2 },
  { op: 'push', name: 'Correr la cerca', says: 'En 3 meses tu gente empuja la frontera, hasta dos franjas. Cada franja sube 4 % tus negocios y a ella se le para lo que tenga encima. Con cuarteles empujas más; la frenan sus barricadas.', era: 2, influence: 8, money: (c) => 30 * c.era * c.era, wait: 10 },
  { op: 'propaganda', name: 'Propaganda', says: 'Le quita 12 puntos a uno de sus grupos durante 6 meses.', era: 2, influence: 14, money: (c) => 24 * c.era * c.era, needs: 'radio', wait: 5 },
  { op: 'lure', name: 'Llevarse gente', says: 'Hasta 7 % de su gente se muda contigo, si aquí se vive mejor y hay casas.', era: 2, influence: 12, money: (c) => 26 * c.era * c.era, wait: 6 },
  { op: 'siege', name: 'Bloqueo', says: 'Esa ciudad no compra ni vende una cosa durante 4 meses. Lo que ella movía pasa por ti: le cobras peaje cada mes y te sube el cupo 20 %.', era: 2, influence: 18, money: (c) => 22 * c.era * c.era, needs: 'trade', wait: 6 },
  { op: 'dump', name: 'Inundar el mercado', says: 'Botas la mitad de tu reserva de una cosa: el precio se hunde y quien vive de venderla se queda sin entradas.', era: 2, influence: 6, money: () => 0, needs: 'trade', wait: 4 },
  { op: 'sabotage', name: 'Sabotaje', says: 'Para uno de sus edificios grandes de energía o agua por 3 meses. Sus clientes te buscan a ti: negocios +10 %.', era: 3, influence: 26, money: (c) => 36 * c.era * c.era, needs: 'agencia', wait: 6 },
  { op: 'debt', name: 'Comprar su deuda', says: 'Le compras al banco un tercio de lo que esa ciudad debe. Desde hoy te paga a ti.', era: 3, influence: 10, money: () => 0, needs: 'banco', wait: 3 },
  { op: 'hack', name: 'Apagón', says: 'Le quitas 45 % de la energía durante 2 meses. Tú vendes lo que ella no puede: negocios +16 %. Si te descubren, la región entera se entera.', era: 4, influence: 45, money: (c) => 50 * c.era * c.era, needs: 'agencia', wait: 12 },
];
export const opInfo = (op: Op): OpInfo => OPS.find((o) => o.op === op) as OpInfo;
/** Lo que el banco tiene de la deuda de una ciudad. */
export const bankDebt = (c: City): number => c.debts.find((d) => d.owner === -1)?.left ?? 0;
export function opPrice(c: City, o: OpInfo, to: City): Price {
  return { money: o.op === 'debt' ? Math.round((bankDebt(to) / 3) * 1.08) : Math.round(o.money(c)), mat: 0 };
}
export function canOp(w: World, c: City, op: Op, to: number): Result {
  const o = opInfo(op), t = w.cities[to];
  if (!t || (t === c && op !== 'dump')) return no('Escoge otra ciudad');
  if (c.era < o.era) return no(`Se abre en la etapa ${ERAS[o.era - 1]?.name ?? ''}`);
  if (o.needs === 'trade' ? !c.buildings.some((b) => b.work === 0 && kind(b.kind).family === 'trade') : o.needs && !c.buildings.some((b) => b.work === 0 && b.eff > 0 && (b.kind === o.needs || (o.needs === 'banco' && b.kind === 'bolsa')))) return no(`Necesitas ${o.needs === 'trade' ? 'un mercado' : kind(o.needs as string).name.toLowerCase()} funcionando`);
  const until = c.told[`op:${op}`] ?? 0;
  if (until > w.tick) return no(`Listo en ${String(Math.ceil((until - w.tick) / TICKS))} meses`);
  if (pact(w, c.id, to, 'paz') && op !== 'spy' && op !== 'dump' && op !== 'debt') return no('Tienen un pacto de paz');
  if (c.influence < o.influence) return no(`Faltan ${n0(o.influence - c.influence)} de influencia`);
  if (op === 'push') { const x = pushBar(w, c, t); if (x) return no(x); }
  if (op === 'debt' && bankDebt(t) < 60) return no('Le debe muy poco al banco');
  if (op === 'lure' && c.confidence < t.confidence - 4) return no('Allá se vive mejor que aquí');
  if (op === 'lure' && c.rep.homes - c.people < 4) return no('No tienes casas para recibirlos');
  const p = opPrice(c, o, t);
  if (c.money < p.money) return no(`Faltan ${n0(p.money - c.money)} de dinero`);
  return yes();
}
/** Qué tan fácil es que descubran a quien ataca. */
export const caughtChance = (t: City): number => clamp(0.3 + 0.13 * t.rep.security, 0.2, 0.85);

function grudge(w: World, by: City, to: City, much: number): void {
  to.likes[by.id] = clamp((to.likes[by.id] ?? 0) - much, -100, 100);
  for (const o of w.cities) if (o !== by && o !== to) o.likes[by.id] = clamp((o.likes[by.id] ?? 0) - much * 0.25, -100, 100);
}

function doOp(w: World, c: City, cmd: Extract<Cmd, { t: 'op' }>): Result {
  const can = canOp(w, c, cmd.op, cmd.to);
  if (!can.ok) return can;
  const o = opInfo(cmd.op), t = w.cities[cmd.to] as City;
  // En línea quien ataca no ve por dentro a la otra ciudad: si no escoge, le pegan donde más duele, igual que contra la máquina.
  if (w.desks && cmd.op === 'siege' && !cmd.res) cmd = { ...cmd, res: [...RES].sort((a, b) => t.rep.flow[b].bought * w.market.price[b] - t.rep.flow[a].bought * w.market.price[a])[0] as Res };
  if (w.desks && cmd.op === 'propaganda' && !cmd.bloc) cmd = { ...cmd, bloc: [...BLOCS].sort((a, b) => t.blocs[a] - t.blocs[b])[0] as Bloc };
  if ((cmd.op === 'siege' || cmd.op === 'dump') && !cmd.res) return no('Escoge qué cosa');
  if (cmd.op === 'dump' && (cmd.res === 'energy' || c.stock[cmd.res as Stock] < 12)) return no('No tienes suficiente reserva para eso');
  if (cmd.op === 'propaganda' && !cmd.bloc) return no('Escoge a qué grupo');
  c.influence -= o.influence;
  const p = opPrice(c, o, t);
  c.money -= p.money;
  c.told[`op:${cmd.op}`] = w.tick + o.wait * TICKS;
  if (cmd.op !== 'spy' && cmd.op !== 'dump' && cmd.op !== 'debt') { c.tally.attacks++; w.tension = clamp(w.tension + 4, 0, 100); }
  const inside = w.seen.some((s) => s.by === c.id && s.of === t.id);
  const caught = roll(w.rng) < caughtChance(t) * (inside && cmd.op !== 'spy' ? 0.5 : 1);
  const who = caught ? c.name : 'Alguien';
  const felt = (title: string, mine: string, other = mine): void => { tellAbout(w, t, ['grave', title, mine], ['rival', title, other]); };
  switch (cmd.op) {
    case 'spy':
      w.seen = w.seen.filter((s) => !(s.by === c.id && s.of === t.id));
      w.seen.push({ by: c.id, of: t.id, until: w.tick + 12 * TICKS });
      if (caught && t.human) tell(w, 'mal', `Agarraron a un espía de ${c.name}`, 'Alcanzó a mandar copia de las cuentas.', t.id, t.id);
      if (caught) grudge(w, c, t, 6);
      return yes(`Tienes ojos en ${t.name} por 12 meses`);
    case 'siege': {
      const r = cmd.res as Res;
      w.sieges.push({ by: c.id, to: t.id, res: r, until: w.tick + 4 * TICKS });
      addMod(w, c, 'bloqueando', `Bloqueas a ${t.name}`, 'fee', -0.05, 4);
      addMod(w, c, 'bloqueando', `Bloqueas a ${t.name}`, 'xQuota', 1.2, 4);
      grudge(w, c, t, 30);
      t.tally.hits++;
      felt(`${c.name} bloquea ${RES_THE[r]} de ${t.name}`, `Durante 4 meses no puedes comprar ni vender ${RES_NAME[r].toLowerCase()}. Vive de tu reserva o produce.`, 'Los barcos dan la vuelta en la bahía.');
      return yes(`${t.name} no comercia ${RES_NAME[r].toLowerCase()} por 4 meses`);
    }
    case 'dump': {
      const r = cmd.res as Stock, n = c.stock[r] * 0.5;
      const price = w.market.price[r];
      c.stock[r] -= n;
      const people = w.cities.reduce((a, x) => a + x.people, 0);
      const fall = clamp(n / (people * 0.12 + 20), 0.06, 0.6);
      c.money += n * price * (1 - feeOf(w, c)) * (1 - fall * 0.6);
      w.market.price[r] = price * (1 - fall);
      for (const x of w.cities) if (x !== c && x.rep.flow[r].sold > 1) { grudge(w, c, x, 10); }
      tell(w, 'rival', `${c.name} inunda el mercado de ${RES_NAME[r].toLowerCase()}`, `El precio cae ${String(Math.round(fall * 100))} %.`, c.id);
      return yes(`El precio cayó ${String(Math.round(fall * 100))} %`);
    }
    case 'lure': {
      const n = Math.min(t.people * 0.07, c.rep.homes - c.people);
      t.people -= n; c.people += n; t.tally.hits++;
      grudge(w, c, t, 16);
      felt(`${n0(n * 10)} personas se van de ${t.name}`, `Prometieron casa y trabajo en ${c.name}.`);
      return yes(`Llegaron ${n0(n * 10)} personas de ${t.name}`);
    }
    case 'propaganda': {
      const b = cmd.bloc as Bloc;
      addMod(w, t, `prop${String(c.id)}`, caught ? `Propaganda de ${c.name}` : 'Rumores que nadie firma', b, -12, 6);
      t.tally.hits++;
      if (caught) grudge(w, c, t, 18);
      felt(`${who} le habla al oído a los ${BLOC_NAME[b].toLowerCase()} de ${t.name}`, 'Los carteles aparecieron de un día para otro.');
      return yes(caught ? 'Funcionó, pero saben que fuiste tú' : 'Funcionó y nadie sabe de dónde vino');
    }
    case 'sabotage': {
      const list = t.buildings.filter((b) => b.work === 0 && b.hurt === 0 && ['energy', 'water'].includes(kind(b.kind).family) && b.kind !== 'bateria').sort((a, b) => kind(b.kind).cost - kind(a.kind).cost);
      const guard = clamp(0.12 * t.rep.security, 0, 0.6);
      if (!list[0] || roll(w.rng) < guard) {
        grudge(w, c, t, 28);
        const said: [string, string] = [`Frustran un sabotaje en ${t.name}`, `Los detenidos venían de ${c.name}.`]; tellAbout(w, t, ['bien', ...said], ['rival', ...said]);
        return yes('Los agarraron antes de llegar');
      }
      const hit = list[Math.min(list.length - 1, Math.floor(roll(w.rng) * 2))] ?? list[0];
      hit.hurt = 3 * TICKS; t.tally.hits++;
      addMod(w, c, 'clientes', `Clientes que eran de ${t.name}`, 'xMoney', 1.1, 3);
      grudge(w, c, t, caught ? 45 : 8);
      felt(`Explota ${kind(hit.kind).name.toLowerCase()} en ${t.name}`, `${caught ? `Todo apunta a ${c.name}.` : 'Nadie se atribuye nada.'} Queda parada 3 meses.`);
      return yes(`${kind(hit.kind).name} parada 3 meses${caught ? ', pero saben que fuiste tú' : ''}`);
    }
    case 'push': startPush(w, c, t); grudge(w, c, t, 22); return yes(`En 3 meses empujan a ${t.name}`);
    case 'debt': {
      const n = bankDebt(t) / 3;
      const d = t.debts.find((x) => x.owner === -1);
      if (d) d.left -= n;
      borrow(t, n, c.id);
      felt(`${c.name} compra deuda de ${t.name}`, `Ahora le pagas a ${c.name} ${n0(n)} más intereses.`, `Ahora le paga a ${c.name} ${n0(n)} más intereses.`);
      return yes(`${t.name} te debe ${n0(t.debts.find((x) => x.owner === c.id)?.left ?? 0)}`);
    }
    case 'hack':
      addMod(w, c, 'clientes', `Clientes que eran de ${t.name}`, 'xMoney', 1.16, 2);
      addMod(w, t, 'apagon', caught ? `El apagón de ${c.name}` : 'Falla en cascada', 'xEnergy', 0.55, 2);
      t.tally.hits++;
      if (caught) grudge(w, c, t, 70);
      felt(`Apagón en ${t.name}`, `Cae la red en cascada: 45 % menos energía por 2 meses. ${caught ? `Fue ${c.name}.` : 'Nadie sabe quién fue.'}`);
      return yes(caught ? 'Se apagó, y saben que fuiste tú' : 'Se apagó. Nadie sabe quién fue');
  }
}

/** Si una ciudad acepta un pacto: le cae bien, le sirve o le teme. */
export function pactMood(w: World, from: City, to: City, k: 'comercio' | 'paz'): number {
  const like = to.likes[from.id] ?? 0;
  const gain = k === 'comercio' ? Math.min(22, from.rep.quota * 0.08) : from.tally.attacks * 2 + (to.confidence < 45 ? 14 : 0);
  const lead = from.rep.gdp > to.rep.gdp * 1.6 ? -18 : 0;
  return like + gain + lead + 6;
}
export const giftPrice = (c: City): number => 60 * c.era * c.era;

/** Hace una orden. Si no se puede, el mundo queda igual. */
export function act(w: World, id: number, cmd: Cmd): Result {
  const c = w.cities[id];
  if (!c || w.over || c.dead) return no('La partida terminó');
  switch (cmd.t) {
    case 'build': {
      const a = canPlace(c, cmd.id, cmd.lot); if (!a.ok) return a;
      const b = canBuild(w, c, cmd.id); if (!b.ok) return b;
      const road = roadPrice(c, cmd.lot), p = priceOf(w, c, kind(cmd.id)); p.money += road;
      if (road) { const x = afford(w, c, p); if (!x.ok) return no(`${x.why}, contando el camino (${n0(road)})`); }
      charge(w, c, p);
      if (c.terrain[cmd.lot] === 'wood' && cmd.id !== 'parque') c.stock.material += 5;
      place(w, c, cmd.id, cmd.lot);
      return yes();
    }
    case 'upgrade': {
      const a = canUpgrade(w, c, cmd.lot); if (!a.ok) return a;
      const b = at(c, cmd.lot), n = b && nextTier(b.kind);
      if (!b || !n) return no('No se puede');
      charge(w, c, priceOf(w, c, n, true));
      b.next = n.id; b.work = n.months * TICKS; b.idle = false;
      return yes();
    }
    case 'demolish': {
      const b = at(c, cmd.lot); if (!b) return no('Ahí no hay nada');
      if (b.kind === 'puente' && !b.work && c.buildings.filter((x) => x.kind === 'puente' && !x.work).length === 1 && c.buildings.some((x) => bankOf(c.terrain, x.lot) < 0)) return no('Es el único paso a la otra orilla, y allá hay edificios');
      c.stock.material += kind(b.kind).mat * 0.35;
      c.buildings = c.buildings.filter((x) => x !== b); c.lots[cmd.lot] = 0;
      return yes();
    }
    case 'idle': { const b = at(c, cmd.lot); if (!b) return no('Ahí no hay nada'); if (b.work > 0 && !b.next) return no('Está en obra'); b.idle = !b.idle; return yes(b.idle ? 'Apagado' : 'Prendido'); }
    case 'repair': {
      const b = at(c, cmd.lot); if (!b) return no('Ahí no hay nada');
      const price = repairPrice(w, c, cmd.lot);
      if (lostAt(c, b.lot)) return no('Ese lado lo tiene tomado una vecina');
      if (b.wear < 0.03 && !b.hurt) return no('Está como nuevo');
      if (c.money < price) return no(`Faltan ${n0(price - c.money)} de dinero`);
      c.money -= price; b.wear = 0; b.hurt = Math.min(b.hurt, TICKS);
      return yes('Reparado');
    }
    case 'crew': {
      const now = c.hired ?? 0;
      if (cmd.n < 0) { if (!now) return no('Solo están las de siempre'); if (busy(c) >= crews(c)) return no('Todas están en obra'); c.hired = now - 1; return yes('Una cuadrilla menos'); }
      if (now >= MAX_HIRED) return no('No hay más gente que sepa de obra');
      const price = crewPrice(c); if (c.money < price) return no(`Faltan ${n0(price - c.money)} de dinero`);
      c.money -= price; c.hired = now + 1; return yes('Llegó otra cuadrilla');
    }
    case 'tax': c.policy.tax = clamp(Math.round(cmd.v), 5, 45); return yes();
    case 'care': c.policy.care = clamp(Math.round(cmd.v), 0, 2); return yes();
    case 'ration': c.policy.ration = Boolean(cmd.v); return yes();
    case 'order': if (cmd.v.length !== 5 || new Set(cmd.v).size !== 5) return no('Orden incompleto'); c.policy.order = [...cmd.v]; return yes();
    case 'trade': c.policy.trade[cmd.res] = cmd.v; return yes();
    case 'keep': c.policy.keep[cmd.res] = clamp(Math.round(cmd.v), 0, 8); return yes();
    case 'loan': {
      const room = creditOf(c) - debtOf(c), n = Math.min(Math.round(cmd.n), Math.floor(room));
      if (n < 20) return no('Nadie te presta más');
      borrow(c, n); c.money += n;
      return yes(`Entraron ${n0(n)}. Pagas intereses cada mes`);
    }
    case 'repay': {
      let n = Math.min(cmd.n, c.money, debtOf(c));
      if (n < 1) return no('No hay deuda o no hay con qué');
      const paid = n;
      for (const d of [...c.debts].sort((a, b) => b.owner - a.owner)) { const x = Math.min(d.left, n); d.left -= x; n -= x; c.money -= x; const o = w.cities[d.owner]; if (o) o.money += x; }
      c.debts = c.debts.filter((d) => d.left > 1);
      return yes(`Pagaste ${n0(paid)}`);
    }
    case 'spot': {
      if (siegeOn(w, c, cmd.res)) return no('Está bloqueado');
      const used = c.told.spot ?? 0, room = Math.max(0, c.rep.quota * 1.5 - used);
      const n = Math.min(Math.abs(cmd.n), room);
      if (n < 1) return no('Ya usaste el cupo de comercio de este mes');
      const p = w.market.price[cmd.res], fee = feeOf(w, c) + 0.04;
      if (cmd.n > 0) {
        const cost = n * p * (1 + fee);
        if (c.money < cost) return no(`Faltan ${n0(cost - c.money)} de dinero`);
        c.money -= cost; c.stock[cmd.res] += n; w.market.flow[cmd.res] -= n; c.tally.bought += n;
      } else {
        if (c.stock[cmd.res] < n) return no('No tienes tanto');
        c.stock[cmd.res] -= n; c.money += n * p * (1 - fee); w.market.flow[cmd.res] += n; c.tally.sold += n;
      }
      c.told.spot = used + n;
      return yes();
    }
    case 'advance': {
      if (c.era >= 4) return no('Ya estás en la última etapa');
      if (c.eraWork > 0) return no('Ya van en camino');
      const bad = eraNeeds(c).find((n) => !n.ok);
      if (bad) return no(`${bad.label}: tienes ${n0(bad.have)} de ${n0(bad.want)}`);
      const e = ERAS[c.era]; if (!e) return no('No se puede');
      c.money -= e.money; c.stock.material -= e.mat; c.eraWork = e.months * TICKS;
      const said: [string, string] = [`${c.name} entra en obra mayor`, `En ${String(e.months)} meses empieza la etapa ${e.name}.`]; tellAbout(w, c, ['bien', ...said], ['rival', ...said]);
      return yes();
    }
    case 'doctrine': {
      const d = DOCTRINES.find((x) => x.id === cmd.id);
      if (!d || c.needsDoctrine !== d.era) return no('No es momento de escoger eso');
      c.doctrines.push(d.id); c.needsDoctrine = null;
      return yes(d.name);
    }
    case 'op': return doOp(w, c, cmd);
    case 'pact': {
      const t = w.cities[cmd.to];
      if (!t || t === c) return no('Escoge otra ciudad');
      if (pact(w, c.id, t.id, cmd.kind)) return no('Ya lo tienen');
      const cost = cmd.kind === 'paz' ? 12 : 8;
      if (c.influence < cost) return no(`Faltan ${n0(cost - c.influence)} de influencia`);
      const wait = c.told[`pact${String(t.id)}`] ?? 0;
      if (wait > w.tick) return no('Acaban de decir que no: espera unos meses');
      if (t.human) {
        if (!w.desks) return no('Eso lo decide la otra persona');
        c.influence -= cost; c.told[`pact${String(t.id)}`] = w.tick + 4 * TICKS; (w.offers ??= []).push({ from: c.id, to: t.id, kind: cmd.kind, until: w.tick + 6 * TICKS });
        return yes(`La propuesta va para ${t.name}. Contesta ${t.by ?? 'quien la maneja'}`);
      }
      c.influence -= cost;
      if (pactMood(w, c, t, cmd.kind) + between(w.rng, -8, 8) < (cmd.kind === 'paz' ? 14 : 4)) {
        c.told[`pact${String(t.id)}`] = w.tick + 4 * TICKS;
        return yes(`${t.name} dijo que no`);
      }
      w.pacts.push({ kind: cmd.kind, a: c.id, b: t.id, until: w.tick + (cmd.kind === 'paz' ? 18 : 24) * TICKS });
      t.likes[c.id] = clamp((t.likes[c.id] ?? 0) + 8, -100, 100);
      tell(w, 'bien', `${c.name} y ${t.name} firman`, cmd.kind === 'paz' ? 'Un año y medio sin atacarse.' : 'Dos años de tarifas más bajas para las dos.', c.id);
      return yes('Firmado');
    }
    case 'gift': {
      const t = w.cities[cmd.to]; if (!t || t === c) return no('Escoge otra ciudad');
      const p = giftPrice(c); if (c.money < p) return no(`Faltan ${n0(p - c.money)} de dinero`);
      c.money -= p; t.money += p * 0.8; t.likes[c.id] = clamp((t.likes[c.id] ?? 0) + 14, -100, 100);
      return yes(`${t.name} lo agradece`);
    }
    case 'bid': c.told.bid = clamp(Math.round(cmd.n), 0, Math.floor(c.influence)); return yes();
  }
}
export function repairPrice(w: World, c: City, lot: number): number {
  const b = at(c, lot); if (!b) return 0;
  return Math.max(8, Math.round(priceOf(w, c, kind(b.kind)).money * (0.32 * b.wear + (b.hurt ? 0.16 : 0))));
}
export { monthOf };
