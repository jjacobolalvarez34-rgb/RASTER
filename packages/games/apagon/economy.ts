// APAGÓN: lo que le pasa a una ciudad en un paso (un cuarto de mes). Las cifras del informe van por mes.
import { BASE_PRICE, ERAS, RES, STOCKS, kind, type Family, type Grid, type Kind, type Res, type Stock } from './catalog.ts';
import { clamp } from './rng.ts';
import {
  BLOCS, CENTER, DT, addMod, around, debtOf, emptyReport, far, lostAt, modOf, pact, persona, tell, tellAbout, trip, winter,
  type Bloc, type Building, type City, type Flow, type Line, type Report, type World,
} from './world.ts';

/** Lo que gana al mes cada persona que trabaja, por etapa. De ahí sale el impuesto. */
export const WAGE = [0, 4, 4.7, 5.4, 6.2] as const;
/** Lo que gasta cada persona al mes en tiendas, bancos y oficinas: sin clientes, un negocio más no entra más. */
export const SPENDS = [0, 0.36, 0.44, 0.56, 0.74] as const;
/** De cada cien personas, las que pueden trabajar. */
export const WORKING = 0.55;
/** Lo que consume una persona al mes, por etapa. */
const EATS = 0.1;
const DRINKS = 0.1;
const WANTS = [0, 0, 0.022, 0.045, 0.075] as const;
const X: Record<Res, 'xEnergy' | 'xWater' | 'xFood' | 'xMaterial' | 'xGoods'> = { energy: 'xEnergy', water: 'xWater', food: 'xFood', material: 'xMaterial', goods: 'xGoods' };
/** A quien juega contra las máquinas, el nivel le cambia lo que ellas rinden, no lo que rinde quien juega. */
export const RIVAL_EDGE = { aprendiz: 0.75, normal: 0.9, dificil: 0.96, brutal: 1.12 } as const;

/** A cuántos lotes a la redonda reparte el centro, con carretas y a pie. */
export const TOWN = 4;
/** Lo que se pierde por cada lote de viaje que nadie reparte, y lo más que se puede perder. */
export const SPILL = 0.08, SPILL_MAX = 0.56;
/** Lotes que le sobran al viaje: de ese lote al sitio que reparte más cerca, menos lo que ese sitio alcanza. */
export function haul(c: City, lot: number): number {
  let d = trip(c, lot, CENTER) - TOWN;
  for (const b of c.buildings) {
    if (d <= 0) return 0;
    const r = kind(b.kind).reach;
    if (r && (b.work <= 0 || b.next) && !b.idle && b.hurt <= 0) d = Math.min(d, trip(c, lot, b.lot) - r);
  }
  return Math.max(0, d);
}
export const spillOf = (c: City, lot: number): number => Math.min(SPILL_MAX, haul(c, lot) * SPILL);

export interface Site { mult: number; notes: string[] }
/** Cuánto rinde un edificio en ese lote, y por qué. Sirve igual para uno construido que para uno por construir. */
export function siteOf(c: City, lot: number, id: string): Site {
  const kd = kind(id);
  const notes: string[] = [];
  let mult = 1;
  const near = around(lot);
  const fam = (f: Family): number => near.reduce((n, l) => { const b = builtAt(c, l); return n + (b && kind(b.kind).family === f ? 1 : 0); }, 0);
  const s = kd.site;
  if (s?.terrain) { if (c.terrain[lot] === s.terrain) { mult *= s.mult; notes.push(s.hint); } }
  else if (s?.near) {
    if (near.some((l) => c.terrain[l] === s.near)) { mult *= s.mult; if (s.mult > 1) notes.push(s.hint); } else if (s.else !== undefined) { mult *= s.else; notes.push(s.hint); }
  } else if (id === 'molino') { if (near.length - near.filter((l) => c.lots[l]).length >= 6) { mult *= 1.5; notes.push('Espacio abierto: +50 %'); } }
  else if (id === 'tienda') { if (fam('homes') >= 3) { mult *= 1.4; notes.push('Rodeada de viviendas: +40 %'); } }
  else if (id === 'reuso') { if (fam('homes') >= 3) { mult *= 1.6; notes.push('Entre viviendas: +60 %'); } }
  else if (id === 'portal') { if (far(lot, CENTER) >= 7) { mult *= 1.4; notes.push('En las afueras: +40 %'); } }
  // Quien reparte no pierde nada, y a un árbol le da igual.
  if (!kd.reach && id !== 'parque') { const x = spillOf(c, lot); if (x > 0) { mult *= 1 - x; notes.push(`Lejos del reparto: −${String(Math.round(x * 100))} %`); } }
  if (id === 'oficinas') {
    const n = Math.min(3, near.filter((l) => builtAt(c, l)?.kind === 'oficinas').length);
    if (n) { mult *= 1 + 0.12 * n; notes.push(`${String(n)} ${n === 1 ? 'torre vecina' : 'torres vecinas'}: +${String(12 * n)} %`); }
  }
  if (kd.family === 'goods' && fam('trade') > 0) { mult *= 1.12; notes.push('Junto al comercio: +12 %'); }
  if (kd.family === 'money' && fam('services') > 0) { mult *= 1.08; notes.push('Junto a un servicio: +8 %'); }
  if (kd.family === 'trade' || kd.family === 'money') {
    // Los negocios repetidos se quitan la clientela.
    const n = c.buildings.reduce((a, b) => a + (b.kind === id && b.lot !== lot ? 1 : 0), 0) - 4;
    if (n > 0) { const m = 1 / (1 + 0.07 * n); mult *= m; notes.push(`Ya hay ${String(n + 4)} iguales: −${String(Math.round((1 - m) * 100))} %`); }
  }
  return { mult, notes };
}
const byLot = new WeakMap<Building[], Map<number, Building>>();
function builtAt(c: City, lot: number): Building | undefined {
  let m = byLot.get(c.buildings);
  if (!m || m.size !== c.buildings.length) { m = new Map(c.buildings.map((b) => [b.lot, b])); byLot.set(c.buildings, m); }
  return m.get(lot);
}

/** Humo que llega a un lote. Menos de cero no hay: una arboleda no perfuma. */
export function smokeAt(c: City, lot: number): number {
  let s = 0;
  const mod = modOf(c, 'xSmoke');
  for (const b of c.buildings) {
    if (b.lot === lot || (b.work > 0 && !b.next) || b.idle) continue;
    const e = kind(b.kind).smoke;
    if (!e) continue;
    const d = far(b.lot, lot), reach = e > 0 ? 3 : 2;
    if (d <= reach) s += e * (e > 0 ? mod : 1) * (1 - (d - 1) / (reach + 0.5));
  }
  return Math.max(0, s);
}

/** Rebaja o recarga al comprar y vender. */
export function feeOf(w: World, c: City): number {
  let f = 0.18 + modOf(c, 'fee');
  for (const o of w.cities) if (o !== c && pact(w, c.id, o.id, 'comercio')) f -= 0.045;
  const top = Math.max(0, ...c.buildings.filter((b) => b.work === 0).map((b) => (kind(b.kind).family === 'trade' ? kind(b.kind).era : 0)));
  return clamp(f - top * 0.015, 0.03, 0.6);
}
export const siegeOn = (w: World, c: City, r: Res): boolean => c.expelled > w.tick || w.sieges.some((s) => s.to === c.id && s.res === r && s.until > w.tick);
/** Lo que gasta la gente de cada cosa al mes. */
export function peopleNeed(w: World, c: City, r: Stock): number {
  if (r === 'food') return c.people * EATS * modOf(c, 'xFoodUse') * (c.policy.ration ? 0.72 : 1);
  if (r === 'water') return c.people * DRINKS * modOf(c, 'xWaterUse') * (c.policy.ration ? 0.75 : 1);
  if (r === 'goods') return c.people * WANTS[c.era];
  return 0;
}
/** Hasta cuánto le prestan. */
export function creditOf(c: City): number {
  const banks = c.buildings.filter((b) => b.work === 0 && (b.kind === 'banco' || b.kind === 'bolsa')).length;
  return Math.round(300 + c.rep.gdp * 2.6 + banks * 120 * c.era);
}
export const rateOf = (c: City): number => 0.012 + 0.014 * clamp(debtOf(c) / Math.max(1, creditOf(c)), 0, 1);
/** Material que se guarda por cada punto de reserva, por etapa. Con la reserva normal alcanza para pasar a la siguiente. */
export const MATERIAL_KEEP = [0, 52, 145, 340, 420] as const;
/** Parte de lo que mueve al mes que paga una ciudad bloqueada. */
export const TOLL = 0.035;
export const DARK_EFF = 0.15;
/** Lo que cobra al mes cada cuadrilla contratada. */
export const crewWage = (c: City): number => 6 * c.era ** 2;
/** Parte del cupo de comercio que cabe como energía. */
export const WIRE = 0.35;

function unrest(c: City): number { return c.confidence < 20 ? 0.5 : c.confidence < 40 ? 0.8 : c.confidence > 78 ? 1.06 : 1; }

/** Un paso completo de una ciudad. */
export function stepCity(w: World, c: City): void {
  const rep: Report = emptyReport();
  const f = rep.flow;
  c.mods = c.mods.filter((m) => m.until > w.tick);
  const edge = c.human ? 1 : RIVAL_EDGE[w.difficulty];
  const cold = winter(w);

  // Obras y daños.
  for (const b of c.buildings) {
    if (b.work > 0 && --b.work === 0) {
      if (b.next) { b.kind = b.next; b.next = null; }
      b.wear = 0;
      c.tally.built++;
    }
    if (b.hurt > 0) b.hurt--;
  }
  if (c.eraWork > 0 && --c.eraWork === 0) {
    c.era = Math.min(4, c.era + 1) as City['era'];
    c.needsDoctrine = c.era;
    if (c.human) tell(w, 'bien', 'La cerca se corrió', `Con la etapa ${ERAS[c.era - 1]?.name ?? ''} se abrió terreno alrededor de la ciudad.`, c.id, c.id);
  }

  const ready = c.buildings.filter((b) => b.work === 0 || b.next !== null);
  const info = new Map<Building, Kind>(ready.map((b) => [b, kind(b.kind)]));
  const K = (b: Building): Kind => info.get(b) as Kind;

  // Gente y empleo: primero se llena lo esencial.
  for (const b of ready) { const kd = K(b); if (!b.idle) rep.jobs += kd.jobs; rep.homes += kd.homes && !lostAt(c, b.lot) ? kd.homes * (1 - spillOf(c, b.lot)) : 0; }
  rep.workers = c.people * WORKING;
  const vital = ready.reduce((a, b) => a + (K(b).grid === 'essential' && !b.idle ? K(b).jobs : 0), 0);
  const s1 = vital ? clamp(rep.workers / vital, 0, 1) : 1;
  const rest = rep.jobs - vital;
  const s2 = rest > 0 ? clamp((rep.workers - vital * s1) / rest, 0, 1) : 1;
  rep.staff = [s1, s2];
  const employed = Math.min(rep.workers, rep.jobs);
  const idleShare = rep.workers > 0 ? 1 - employed / rep.workers : 0;
  const mood = unrest(c);

  for (const b of ready) {
    const kd = K(b);
    const staff = kd.jobs ? (kd.grid === 'essential' ? s1 : s2) : 1;
    b.eff = b.idle || b.hurt > 0 ? 0 : staff * (kd.grid === 'essential' ? 0.5 + 0.5 * mood : mood) * (1 - 0.55 * b.wear) * siteOf(c, b.lot, b.kind).mult * (b.next ? 0.5 : 1) * edge;
  }

  // Energía: lo que se genera, lo guardado y lo que se compra afuera.
  const usesOf = (r: Res): number => ready.reduce((a, b) => a + (b.idle || b.hurt > 0 ? 0 : (K(b).uses?.[r] ?? 0)), 0);
  const plants = ready.filter((b) => K(b).gives?.energy);
  const needMat = plants.reduce((a, b) => a + (K(b).uses?.material ?? 0) * (b.idle ? 0 : 1), 0) * DT;
  const needWat = plants.reduce((a, b) => a + (K(b).uses?.water ?? 0) * (b.idle ? 0 : 1), 0) * DT;
  const quota = ready.reduce((a, b) => a + (K(b).quota ?? 0) * b.eff * (b.lit || !K(b).uses?.energy ? 1 : DARK_EFF), 0) * modOf(c, 'xQuota');
  rep.quota = quota;
  let free = quota * DT;
  const money: Record<string, number> = {};
  const pay = (label: string, v: number): void => { money[label] = (money[label] ?? 0) + v; };
  const fee = feeOf(w, c);
  const buys = (r: Res): boolean => (c.policy.trade[r] === 'auto' || c.policy.trade[r] === 'compra') && !siegeOn(w, c, r);
  const sells = (r: Res): boolean => (c.policy.trade[r] === 'auto' || c.policy.trade[r] === 'vende') && !siegeOn(w, c, r);
  const buy = (r: Res, n: number): number => {
    const p = w.market.price[r] * (1 + fee);
    const got = Math.min(n, free, Math.max(0, (c.money + 120) / p));
    if (got <= 0) return 0;
    free -= got; w.market.flow[r] -= got; f[r].bought += got / DT; c.tally.bought += got;
    c.money -= got * p; pay('Compras afuera', -got * p / DT);
    return got;
  };
  const sell = (r: Res, n: number): number => {
    const p = w.market.price[r] * (1 - fee);
    const out = Math.min(n, free);
    if (out <= 0) return 0;
    free -= out; w.market.flow[r] += out; f[r].sold += out / DT; c.tally.sold += out;
    c.money += out * p; pay('Ventas afuera', out * p / DT);
    return out;
  };
  // El combustible va antes que cualquier otra compra: sin carbón no hay planta, y comprar la energía hecha gasta diez veces más cupo.
  if (c.stock.material < needMat * 2 && buys('material')) c.stock.material += buy('material', needMat * 3 - c.stock.material);
  if (c.stock.water < needWat * 1.2 && buys('water')) c.stock.water += buy('water', needWat * 2 - c.stock.water);
  const fuelM = needMat ? clamp(c.stock.material / needMat, 0, 1) : 1, fuelW = needWat ? clamp(c.stock.water / needWat, 0, 1) : 1;
  for (const b of plants) {
    const u = K(b).uses;
    const fuel = Math.min(u?.material ? fuelM : 1, u?.water ? fuelW : 1);
    b.eff *= fuel;
    f.energy.made += (K(b).gives?.energy ?? 0) * b.eff * (1 - (K(b).cold ?? 0) * cold) * modOf(c, 'xEnergy');
  }
  const fill = rep.homes ? clamp(c.people / rep.homes, 0, 1) : 0;
  const xUse = modOf(c, 'xEnergyUse');
  const users = ready.filter((b) => K(b).uses?.energy && !b.idle && b.hurt === 0).map((b) => {
    const kd = K(b);
    const need = (kd.uses?.energy ?? 0) * xUse * (kd.homes ? (0.25 + 0.75 * fill) * (1 + 0.35 * cold) : 1 + 0.08 * cold) * (b.next ? 0.5 : 1);
    return { b, need, rank: c.policy.order.indexOf(kd.grid), d: plants.length ? Math.min(...plants.map((p) => far(p.lot, b.lot))) : 9 };
  });
  const demand = users.reduce((a, u) => a + u.need, 0);
  f.energy.need = demand;
  let have = f.energy.made * DT;
  const want = demand * DT;
  rep.store = ready.reduce((a, b) => a + (K(b).store ?? 0) * (b.hurt || b.idle ? 0 : 1), 0);
  if (have < want && c.charge > 0) { const x = Math.min(c.charge, want - have); c.charge -= x; have += x; }
  // La línea con las otras ciudades es delgada: ayuda, pero no reemplaza a una planta grande.
  if (have < want && buys('energy')) have += buy('energy', Math.min(want - have, quota * DT * WIRE));
  let left = have;
  const order = [...users].sort((a, b) => a.rank - b.rank || a.d - b.d || a.b.id - b.b.id);
  const cut: Partial<Record<Grid, number>> = {};
  for (const u of order) {
    const n = u.need * DT;
    const ok = left >= n * 0.995;
    if (ok) left -= n; else { rep.dark++; const g = K(u.b).grid; cut[g] = (cut[g] ?? 0) + (K(u.b).homes ?? 1); }
    if (u.b.lit && !ok && c.human) c.tally.blackouts++;
    u.b.lit = ok;
    if (!ok) u.b.eff *= DARK_EFF;
  }
  for (const b of ready) if (!K(b).uses?.energy) b.lit = true;
  f.energy.used = (have - left) / DT;
  f.energy.short = Math.max(0, demand - f.energy.used);
  let spare = 0; // la luz que sobra se vende al final: si se vende antes, se come el cupo con que se compra lo que falta
  if (left > 0) {
    const room = Math.max(0, rep.store - c.charge), x = Math.min(room, left);
    c.charge += x; left -= x;
    if (sells('energy') && left > 0.5) spare = left * 0.9;
  }
  c.charge = Math.min(c.charge, rep.store);

  // Lo que se produce, en orden: agua, material, comida, bienes. Cada uno gasta lo que haya del anterior.
  const made = (r: Res): number => ready.reduce((a, b) => a + (K(b).gives?.[r] ?? 0) * b.eff, 0) * modOf(c, X[r]);
  const ratio: Record<Stock, number> = { water: 1, food: 1, material: 1, goods: 1 };
  const spend = (r: Stock, make: number): void => {
    const g: Flow = f[r];
    g.made = make;
    const ppl = peopleNeed(w, c, r), shop = usesOf(r);
    g.need = ppl + shop;
    let s = c.stock[r] + make * DT;
    const a = Math.min(s, ppl * DT); s -= a;
    const keep = r === 'material' ? needMat : r === 'water' ? needWat : 0, b = Math.min(Math.max(0, s - keep), shop * DT); s -= b;
    ratio[r] = shop > 0 ? b / (shop * DT) : 1;
    g.used = (a + b) / DT;
    g.short = Math.max(0, ppl - a / DT);
    c.stock[r] = s;
  };
  const choke = (r: Stock): void => { if (ratio[r] < 1) for (const b of ready) if (K(b).uses?.[r] && !K(b).gives?.energy) b.eff *= 0.1 + 0.9 * ratio[r]; };
  spend('water', made('water')); choke('water');
  spend('material', made('material')); choke('material');
  spend('food', ready.reduce((a, b) => a + (K(b).gives?.food ?? 0) * b.eff * (1 - (K(b).cold ?? 0) * cold), 0) * modOf(c, 'xFood'));
  spend('goods', made('goods')); choke('goods');

  // Comercio automático: primero lo que falta, luego lo que sobra.
  // El material no se gasta mes a mes sino en obras: se guarda para la próxima etapa y solo se compra lo mínimo.
  const target = (r: Stock): number => (r === 'material' ? (MATERIAL_KEEP[c.era] ?? 0) * c.policy.keep.material + f.material.need : f[r].need * c.policy.keep[r]);
  // Con la gente lista para la etapa siguiente, se compra también el material que pide el paso.
  const next = ERAS[c.era], step = next && c.eraWork === 0 && c.people >= next.people ? next.mat * 1.05 : 0;
  const months = (r: Stock): number => c.stock[r] / ((r === 'material' ? Math.max(1, needMat / DT) : f[r].need) + 1);
  const urgent = [...STOCKS].filter(buys).sort((a, b) => months(a) - months(b));
  for (const r of urgent) {
    const fuel = needMat / DT;
    const shop = r === 'goods' ? usesOf('goods') : 0;
    let gap = (r === 'material' ? Math.max(target(r) * 0.3, fuel * 2.5, step) : target(r)) - c.stock[r];
    if (gap <= 0) continue;
    // Lo de comer y beber, y el carbón de las plantas, se compran aunque duela; lo demás, solo si hay con qué.
    // Los bienes de las tiendas también: sin mercancía no venden, y sin vender no hay cómo salir de la quiebra.
    if (r !== 'food' && r !== 'water' && !(r === 'material' && c.stock.material < fuel * 1.2) && c.money < 60) { gap = Math.min(gap, shop * 1.1 * DT - c.stock.goods); if (r !== 'goods' || gap <= 0) continue; }
    const got = buy(r, Math.min(gap, (f[r].need * 1.3 + gap * 0.5) * DT));
    c.stock[r] += got;
    if (f[r].short > 0 && got > 0) { const x = Math.min(got, f[r].short * DT); c.stock[r] -= x; f[r].short -= x / DT; f[r].used += x / DT; }
  }
  // Lo que sobra sale por lo que mejor se paga: el cupo es uno solo para todo.
  for (const r of (['energy', ...STOCKS] as const).filter(sells).sort((a, b) => w.market.price[b] - w.market.price[a])) {
    if (r === 'energy') { sell(r, spare); continue; }
    const over = c.stock[r] - target(r) * 1.1 - 8;
    if (over > 0) c.stock[r] -= sell(r, Math.min(over, over * 0.5 + f[r].made * DT));
  }
  for (const r of STOCKS) {
    const cap = 160 + target(r) * 3 + c.people * 0.2;
    if (c.stock[r] > cap) c.stock[r] = cap;
  }
  c.stock.food *= 1 - 0.02 * DT;
  rep.quotaUsed = quota - free / DT;

  // Servicios, seguridad y humo donde vive la gente.
  rep.serves = ready.reduce((a, b) => a + (K(b).serves ?? 0) * b.eff, 0);
  rep.security = Math.max(0, ready.reduce((a, b) => a + (K(b).security ?? 0) * b.eff, 0) + modOf(c, 'security'));
  const homes = ready.filter((b) => K(b).homes);
  rep.smoke = rep.homes ? homes.reduce((a, b) => a + smokeAt(c, b.lot) * (K(b).homes ?? 0), 0) / rep.homes : 0;
  const darkHomes = rep.homes ? (cut.homes ?? 0) / rep.homes : 0;
  const darkShops = rep.dark && users.length ? (rep.dark - homes.filter((b) => !b.lit).length) / Math.max(1, users.length - homes.length) : 0;

  // Dinero.
  const tolls: Line[] = [];
  const wage = WAGE[c.era];
  pay('Impuestos', employed * wage * (c.policy.tax / 100) * modOf(c, 'xTax') * modOf(c, 'xWage') * (0.7 + 0.3 * mood));
  const shops = ready.reduce((a, b) => a + (K(b).money ?? 0) * b.eff, 0);
  rep.clients = shops > 0 ? Math.min(1, (c.people * SPENDS[c.era]) / shops) : 1;
  pay('Negocios', shops * rep.clients * modOf(c, 'xMoney'));
  // Una ciudad grande cuesta más que la suma de sus partes: oficinas, papeles y gente que los firma.
  pay('Gobierno', -(c.people * 0.03 * c.era + Math.pow(ready.length, 1.45) * 0.05 * c.era));
  if (c.hired) pay('Cuadrillas contratadas', -c.hired * crewWage(c));
  // Un edificio sin gente cuesta menos: así quien construyó de más puede levantarse.
  pay('Mantenimiento', -ready.reduce((a, b) => a + upkeepOf(w, c, b), 0));
  for (const s of w.sieges) if (s.to === c.id && s.until > w.tick) {
    const by = w.cities[s.by], toll = c.rep.gdp * TOLL;
    if (by) { by.money += toll * DT; pay(`Peaje de ${by.name}`, -toll); }
  }
  for (const s of w.sieges) if (s.by === c.id && s.until > w.tick) { const o = w.cities[s.to]; if (o) tolls.push({ label: `Peaje a ${o.name}`, value: o.rep.gdp * TOLL }); }
  if (c.policy.ration) pay('Racionamiento', -c.people * 0.04);
  const debt = debtOf(c);
  if (debt > 0.5) {
    const r = rateOf(c);
    pay('Intereses', -debt * r);
    pay('Abono a la deuda', -debt * 0.025);
    for (const d of c.debts) {
      const o = w.cities[d.owner];
      if (o) o.money += d.left * (r + 0.025) * DT;
      d.left *= 1 - 0.025 * DT;
    }
    c.debts = c.debts.filter((d) => d.left > 1);
  }
  for (const [label, v] of Object.entries(money)) if (label !== 'Compras afuera' && label !== 'Ventas afuera') c.money += v * DT;
  rep.money = [...Object.entries(money).filter(([, v]) => Math.abs(v) > 0.05).map(([label, value]) => ({ label, value })), ...tolls];
  rep.fuel = needMat > 0 ? c.stock.material / (needMat / DT) : 99;
  rep.gdp = employed * wage + shops * rep.clients + RES.reduce((a, r) => a + f[r].made * BASE_PRICE[r] * 0.6, 0);

  // Desgaste.
  const rot = [0.022, 0.0045, -0.014][c.policy.care] ?? 0;
  for (const b of ready) b.wear = clamp(b.wear + rot * DT * (b.idle ? 0.5 : 1), 0, 1);

  // Influencia.
  rep.influence = (0.7 + (c.confidence > 70 ? 0.6 : 0) + ready.reduce((a, b) => a + (K(b).influence ?? 0) * b.eff, 0)) * modOf(c, 'xInfluence');
  c.influence = clamp(c.influence + rep.influence * DT, 0, 200);

  // Los cuatro grupos: cada uno mira lo suyo y dice por qué.
  const lines: Record<Bloc, Line[]> = rep.blocs;
  const add = (b: Bloc, label: string, v: number): void => { if (Math.abs(v) >= 0.5) lines[b].push({ label, value: v }); };
  const shortFood = clamp(f.food.short / Math.max(1, c.people * EATS), 0, 1), shortWater = clamp(f.water.short / Math.max(1, c.people * DRINKS), 0, 1), shortGoods = f.goods.need > 0 ? clamp(f.goods.short / Math.max(0.1, peopleNeed(w, c, 'goods')), 0, 1) : 0;
  const care = clamp(rep.serves / Math.max(1, c.people), 0, 1.25);
  const infl = w.market.inflation * 100;
  const crime = clamp(c.people / 700 + idleShare * 2.2 - rep.security * 0.75, 0, 3);
  const crowd = rep.homes ? clamp(c.people / rep.homes - 1, 0, 1) : 1;
  const over = c.policy.tax - 20;
  add('barrios', 'Sin comida', -95 * shortFood); add('barrios', 'Sin agua', -80 * shortWater); add('barrios', 'Casas a oscuras', -62 * darkHomes);
  add('barrios', care >= 1 ? 'Buenos servicios' : 'Faltan servicios', care >= 1 ? 8 + 28 * (care - 1) : -30 * (1 - care));
  add('barrios', 'Humo donde viven', -9 * Math.min(4, rep.smoke)); add('barrios', 'Sin techo', -70 * crowd); add('barrios', 'Robos', -5 * crime);
  if (over > 6) add('barrios', 'Impuestos altos', -0.8 * (over - 6));
  if (rep.security > c.people / 260 + 2) add('barrios', 'Demasiada vigilancia', -6 * (rep.security - c.people / 260 - 2));
  add('obreros', idleShare > 0.04 ? 'Sin empleo' : 'Hay trabajo', idleShare > 0.04 ? -95 * (idleShare - 0.04) : 9);
  add('obreros', 'Todo está caro', -0.34 * Math.max(0, infl - 6)); add('obreros', 'Sin comida', -85 * shortFood); add('obreros', 'Fábricas paradas', -26 * darkShops);
  add('obreros', over > 0 ? 'Impuestos altos' : 'Impuestos bajos', -0.7 * over); add('obreros', 'Edificios que se caen', -28 * Math.max(0, (ready.reduce((a, b) => a + b.wear, 0) / Math.max(1, ready.length)) - 0.15));
  add('comerciantes', over > 0 ? 'Impuestos altos' : 'Impuestos bajos', -1.55 * over); add('comerciantes', 'Negocios a oscuras', -58 * darkShops); add('comerciantes', 'Robos', -8 * crime);
  add('comerciantes', 'No hay qué vender', -24 * shortGoods);
  const reach = quota / Math.max(1, c.people * 0.12);
  add('comerciantes', reach >= 1 ? 'Buen comercio' : 'Poco comercio', reach >= 1 ? Math.min(9, 4 + 2 * reach) : -14 * (1 - reach));
  const learned = ready.reduce((a, b) => a + (K(b).family === 'services' && K(b).era >= 2 ? (K(b).serves ?? 0) * (K(b).teaches ?? 1) * b.eff : 0), 0) / Math.max(1, c.people);
  add('tecnicos', learned >= 0.8 ? 'Buena educación' : 'Faltan escuelas', learned >= 0.8 ? 9 : -24 * (0.8 - learned)); add('tecnicos', 'Apagones', -52 * Math.max(darkHomes, darkShops)); add('tecnicos', 'Sin bienes', -22 * shortGoods);
  add('tecnicos', 'Humo', -5 * Math.min(4, rep.smoke)); if (over > 4) add('tecnicos', 'Impuestos altos', -0.7 * (over - 4));
  if (c.policy.ration) { add('barrios', 'Racionamiento', -11); add('obreros', 'Racionamiento', -8); add('tecnicos', 'Racionamiento', -4); }
  for (const b of BLOCS) add(b, 'Decisiones y sucesos', modOf(c, b));
  for (const b of BLOCS) {
    const goal = clamp(60 + lines[b].reduce((a, l) => a + l.value, 0), 0, 100);
    c.blocs[b] += (goal - c.blocs[b]) * 0.2 * DT;
  }
  const W = weights(c);
  c.confidence = BLOCS.reduce((a, b) => a + c.blocs[b] * W[b], 0);

  // Gente que llega y gente que se va.
  const pull = clamp((c.confidence - 41) / 26, -1.2, 1.4) - Math.max(0, idleShare - 0.12) * 3;
  const room = rep.homes - c.people;
  if (pull > 0) c.people += Math.min(Math.max(0, room), (c.people * 0.085 + 2) * pull * modOf(c, 'xGrowth')) * DT;
  else {
    // Quien se va no desaparece: se muda a la ciudad donde mejor se vive.
    const gone = -c.people * 0.05 * pull * DT;
    c.people -= gone;
    const to = w.cities.filter((o) => o !== c && o.confidence > c.confidence + 5 && o.rep.homes > o.people + gone).sort((a, b) => b.confidence - a.confidence)[0];
    if (to) { to.people += gone * 0.8; to.told.came = (to.told.came ?? 0) + gone * 0.8; }
  }
  if (room < 0) c.people += room * 0.3 * DT;
  c.people = Math.max(12, c.people);

  // Cuentas: el sobregiro se vuelve deuda; pasado el tope, intervienen la ciudad.
  rep.limit = creditOf({ ...c, rep });
  if (c.money < 0) {
    const lack = -c.money + 20;
    if (debt + lack <= rep.limit) { borrow(c, lack); c.money = 20; } else bail(w, c);
  }
  c.rep = rep;
}

export function weights(c: City): Record<Bloc, number> {
  return ([{ barrios: 0.42, obreros: 0.38, comerciantes: 0.2, tecnicos: 0 }, { barrios: 0.33, obreros: 0.37, comerciantes: 0.2, tecnicos: 0.1 }, { barrios: 0.3, obreros: 0.28, comerciantes: 0.22, tecnicos: 0.2 }, { barrios: 0.27, obreros: 0.24, comerciantes: 0.24, tecnicos: 0.25 }] as const)[c.era - 1] as Record<Bloc, number>;
}
export function borrow(c: City, n: number, owner = -1): void {
  const d = c.debts.find((x) => x.owner === owner);
  if (d) d.left += n; else c.debts.push({ owner, left: n });
}
/** La Liga interviene: perdona parte, manda condiciones y le cobra a la confianza. */
export function bail(w: World, c: City): void {
  c.bailouts++;
  c.debts.forEach((d) => { d.left *= 0.6; });
  c.money = 220 * c.era * c.era;
  for (const b of BLOCS) c.blocs[b] = Math.max(5, c.blocs[b] - 14);
  addMod(w, c, 'intervenida', 'La Liga manda en las cuentas', 'xBuild', 1.3, 12);
  addMod(w, c, 'intervenida', 'La Liga manda en las cuentas', 'comerciantes', -10, 12);
  const title = `La Liga interviene ${c.name}`; tellAbout(w, c, ['grave', title, 'No había con qué pagar. Perdonan parte de la deuda y las obras cuestan 30 % más durante un año. A la tercera, pierdes la ciudad.'], ['rival', title, `${persona(c.persona)?.name ?? c.name} no pudo pagar sus deudas.`]);
}

/** Lo que cuesta mantener un edificio este mes: con su gente, su desgaste y el cuidado que se escogió. */
export function upkeepOf(w: World, c: City, b: Building): number {
  const kd = kind(b.kind), [s1, s2] = c.rep.staff ?? [1, 1], staff = kd.jobs ? (kd.grid === 'essential' ? s1 : s2) : 1;
  return kd.upkeep * (b.idle ? 0.4 : 0.4 + 0.6 * staff) * (1 + 0.6 * b.wear) * (kd.era > 2 ? 1.35 : 1) * ([0.62, 1, 1.55][c.policy.care] ?? 1) * modOf(c, 'xUpkeep') * (1 + 0.35 * clamp(w.market.inflation, 0, 1));
}
/** Lo que un edificio deja y lo que se come al mes, a los precios de hoy. No cuenta lo que no se vende: techo, salud o votos. */
export function balanceOf(w: World, c: City, b: Building): { gives: number; costs: number } {
  const kd = kind(b.kind); if (b.work && !b.next) return { gives: 0, costs: 0 };
  let gives = 0, costs = upkeepOf(w, c, b); if (b.idle) return { gives, costs };
  gives += (kd.money ?? 0) * b.eff * c.rep.clients * modOf(c, 'xMoney');
  for (const r of RES) { gives += (kd.gives?.[r] ?? 0) * b.eff * w.market.price[r]; costs += (kd.uses?.[r] ?? 0) * w.market.price[r]; }
  return { gives, costs };
}
