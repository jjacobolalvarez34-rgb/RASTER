// APAGÓN: cómo piensan las otras ciudades. También sirve de consejero: es la misma cuenta, dicha en voz alta.
import { DOCTRINES, KINDS, kind, nextTier, type Family, type Kind, type Res, type Stock } from './catalog.ts';
import { between, clamp, pick, roll } from './rng.ts';
import { BLOCS, CENTER, LOTS, PEOPLE, around, debtOf, far, freeLots, opensAt, pact, persona, roadTo, winter, type City, type World } from './world.ts';
import { WORKING, balanceOf, creditOf, peopleNeed, siteOf, smokeAt } from './economy.ts';
import { goalOf } from './rounds.ts';
import { edgeOf, holdOf, inBand, pushBar, pushOf } from './frontier.ts';
import { MAX_HIRED, act, bankDebt, busy, canBuild, canPlace, canUpgrade, crewPrice, crews, eraNeeds, type Op } from './actions.ts';

/** Qué tan seguido molestan las rivales. */
const HEAT = { aprendiz: 0.35, normal: 0.75, dificil: 1.05, brutal: 1.4 } as const;

export interface Want { family: Family; weight: number; why: string; id?: string }
/** Lo que ya viene en camino cuenta como si estuviera. */
function coming(c: City, r: Res): number {
  return c.buildings.reduce((a, b) => { if (b.work <= 0) return a; const k1 = kind(b.next ?? b.kind).gives?.[r] ?? 0, k0 = b.next ? (kind(b.kind).gives?.[r] ?? 0) * 0.5 : 0; return a + k1 * 0.95 - k0; }, 0);
}
const comingOf = (c: City, get: (k: Kind) => number): number => c.buildings.reduce((a, b) => (b.work > 0 ? a + get(kind(b.next ?? b.kind)) - (b.next ? get(kind(b.kind)) : 0) : a), 0);

/** Qué le falta a la ciudad, de lo más urgente a lo menos. */
export function wants(w: World, c: City): Want[] {
  const f = c.rep.flow, out: Want[] = [];
  const cold = winter(w) > 0 ? 1 : 1.12;
  const grow = 1.12;
  const gap = (r: Res): number => {
    const more = r === 'energy' ? comingOf(c, (k) => k.uses?.energy ?? 0) : comingOf(c, (k) => k.uses?.[r] ?? 0) + (r === 'food' || r === 'water' ? comingOf(c, (k) => (k.homes ?? 0) * 0.1) : 0);
    const need = f[r].need * grow * (r === 'energy' ? cold : 1) + more;
    return (need - f[r].made - coming(c, r)) / Math.max(6, need);
  };
  const e = gap('energy'), wa = gap('water'), fo = gap('food');
  if (e > 0) out.push({ family: 'energy', weight: 2.2 + e * 5 + (c.rep.dark ? 2.5 : 0), why: c.rep.dark ? 'Hay edificios a oscuras' : 'La energía va justa' });
  if (wa > 0) out.push({ family: 'water', weight: 2 + wa * 5 + (f.water.short > 0 ? 2.5 : 0), why: 'Se está gastando más agua de la que entra' });
  if (fo > 0) out.push({ family: 'food', weight: 2 + fo * 5 + (f.food.short > 0 ? 3 : 0), why: 'Se come más de lo que se cosecha' });
  const homes = c.rep.homes + comingOf(c, (k) => k.homes ?? 0), jobs = c.rep.jobs + comingOf(c, (k) => k.jobs);
  const full = c.people / Math.max(1, homes);
  const work = jobs / Math.max(1, c.people * WORKING);
  if (full > 0.84 && c.confidence > 44) out.push({ family: 'homes', weight: 1.2 + (full - 0.84) * 9 + clamp(work - 1, 0, 1) * 3, why: work > 1.12 ? 'Hay más empleos que gente' : 'No hay dónde meter más gente' });
  if (work < 1.02) out.push({ family: 'money', weight: (1.4 + (1.02 - work) * 8) * (c.rep.clients < 0.95 ? 0.6 : 1), why: 'Hay gente sin empleo' }, { family: 'goods', weight: 1.2 + (1.02 - work) * 7, why: 'Hay gente sin empleo' });
  const care = (c.rep.serves + comingOf(c, (k) => k.serves ?? 0)) / Math.max(1, c.people);
  if (care < 1) out.push({ family: 'services', weight: 1.1 + (1 - care) * 4.5, why: 'Los servicios no alcanzan para todos' });
  const g = gap('goods');
  if (c.era >= 2 && g > 0) out.push({ family: 'goods', weight: 1.1 + g * 2, why: 'Faltan bienes en las tiendas' });
  const quota = c.rep.quota + comingOf(c, (k) => k.quota ?? 0);
  if ((c.rep.quotaUsed > c.rep.quota * 0.88 && quota < c.people * (0.16 + 0.05 * c.era)) || quota < c.people * 0.12) out.push({ family: 'trade', weight: 1.4, why: 'El comercio va al tope' });
  // Sin mercado no entra ni sale nada: ni mercancía para las tiendas ni plata por lo que sobra.
  if (quota < 1 && c.people > 55) out.push({ family: 'trade', weight: 3, why: 'Sin mercado no se compra ni se vende' });
  const m = f.material.made + coming(c, 'material') - f.material.need - comingOf(c, (k) => k.uses?.material ?? 0);
  if (m < ([0, 7, 20, 48, 90][c.era] ?? 0)) out.push({ family: 'material', weight: 1.9 + (c.stock.material < 30 * c.era ? 1.2 : 0), why: c.stock.material < 30 * c.era * c.era ? 'Sin material no hay obras' : 'Entra poco material para tantas obras' });
  if (c.rep.smoke > 1.1 && c.buildings.filter((b) => b.kind === 'parque').length < 4 + c.era * 2) out.push({ family: 'power', id: 'parque', weight: 1 + (c.rep.smoke - 1) * 0.9, why: 'El humo llega a las casas' });
  const count = (id: string): number => c.buildings.filter((b) => b.kind === id || b.next === id).length;
  if (c.era >= 2 && c.rep.security < c.people / 520 && c.people > 300) out.push({ family: 'power', id: 'policia', weight: 1.1, why: 'Hay muchos robos' });
  // Las máquinas también se arman para la frontera. A una persona eso se lo dice el gabinete solo cuando la empujan.
  if (!c.human && c.era >= 2 && c.people > 300 && count('cuartel') < c.era - 1) out.push({ family: 'power', id: 'cuartel', weight: 1.2, why: 'La frontera está sola' });
  if (c.era >= 2 && count('radio') < 1) out.push({ family: 'power', id: 'radio', weight: 1, why: 'Sin influencia nadie te oye' });
  if (c.era >= 3 && count('agencia') < 1) out.push({ family: 'power', id: 'agencia', weight: 1.1, why: 'Te espían y tú no' });
  // Se acaba el terreno de este lado: hay que cruzar.
  if (c.era >= 2 && count('puente') < 1 && freeLots(c) < 14) out.push({ family: 'trade', id: 'puente', weight: 1.7, why: 'Se acaba el terreno a este lado del río' });
  if (work >= 1.02 && full < 0.84 && c.rep.clients > 0.9) out.push({ family: 'money', weight: 0.8, why: 'Hace falta entrar más dinero' });
  // Por rondas, las rivales también van por la meta.
  const goal = w.round && !c.human ? goalOf(w.round.goal) : null;
  if (goal) { const x = out.find((q) => q.family === goal.build && !q.id); if (x) x.weight += 1.3; else out.push({ family: goal.build, weight: 1.6, why: goal.name, ...(goal.build === 'power' ? { id: c.era > 2 ? 'agencia' : c.era > 1 ? 'radio' : 'parque' } : {}) }); }
  if (!out.length) out.push({ family: 'money', weight: 0.9, why: 'Hace falta entrar más dinero' }, { family: 'homes', weight: 0.8, why: 'La ciudad puede crecer' });
  return out.sort((a, b) => b.weight - a.weight);
}

export interface WayOut { says: string; to: 'economy' | 'trade' | 'goods' | 'homes' }
/** Cuando se gasta más de lo que entra: la salida que más sirve hoy, con su cifra. */
export function wayOut(w: World, c: City): WayOut {
  const r = c.rep, f = r.flow, quota = r.quota + comingOf(c, (k) => k.quota ?? 0), n = (v: number): string => Math.round(v).toLocaleString('es-CO');
  const pile = (['material', 'food', 'goods', 'water'] as Stock[]).map((x) => ({ x, v: Math.max(0, c.stock[x] - f[x].need * 3) * w.market.price[x] })).sort((a, b) => b.v - a.v)[0]!;
  const shops = c.buildings.filter((b) => !b.work && !b.idle && kind(b.kind).money && kind(b.kind).uses?.goods).length;
  const name = { material: 'material', food: 'comida', goods: 'bienes', water: 'agua' }[pile.x as 'food'];
  if (quota < 1) return { says: 'Un mercado deja vender lo que sobra y surte las tiendas', to: 'trade' };
  if (pile.v > 90 * c.era * c.era) return { says: `Tienes ${n(c.stock[pile.x])} de ${name}. Vende una parte en Economía`, to: 'economy' };
  if (shops > 1 && c.stock.goods < 1 && f.goods.made + f.goods.bought < f.goods.need * 0.6) return { says: 'Las tiendas no tienen qué vender. Produce bienes o sube el cupo', to: r.quotaUsed > r.quota * 0.9 ? 'trade' : 'goods' };
  if (r.jobs > r.workers * 1.3) return { says: `${n((r.jobs - r.workers) * PEOPLE)} empleos vacíos. Apaga o tumba lo que más se come`, to: 'economy' };
  if (c.policy.tax < 16 && c.confidence > 50) return { says: `El impuesto está en ${n(c.policy.tax)} %. La gente aguanta un poco más`, to: 'economy' };
  const room = creditOf(c) - debtOf(c); if (debtOf(c) < creditOf(c) * 0.35 && room > 60) return { says: `Te prestan hasta ${n(room)}. Sirve si es para algo que deje plata`, to: 'economy' };
  return { says: 'Mira en Economía qué se la está comiendo', to: 'economy' };
}

/** El mejor lote para un edificio, o −1. */
export function bestLot(c: City, id: string, ok: (lot: number) => boolean = () => true): number {
  const kd = kind(id), seek = Boolean(kd.site?.terrain ?? kd.site?.near) || id === 'puente' || id === 'portal' || id === 'barricada';
  let best = -1, top = -1e9;
  for (let l = 0; l < LOTS; l++) {
    // Lejos solo se mira lo que busca un suelo especial: lo demás crece pegado.
    if (c.lots[l] || opensAt(l) > c.era || (!seek && !around(l).some((m) => c.lots[m])) || !canPlace(c, id, l).ok || !ok(l)) continue;
    let s = siteOf(c, l, id).mult * 10 - far(l, CENTER) * 0.35 - (seek ? roadTo(c, l) * 0.9 : 0);
    const near = around(l);
    if (kd.homes || kd.family === 'services') s -= smokeAt(c, l) * 2.2;
    if ((kd.smoke ?? 0) > 0) s -= around(l, 3).reduce((a, m) => { const b = c.lots[m] ? c.buildings.find((x) => x.lot === m) : undefined; return a + (b && kind(b.kind).homes ? 1.1 / far(m, l) : 0); }, 0) * (kd.smoke ?? 0);
    if (id === 'parque') s += smokeAt(c, l) * 2 + near.filter((m) => c.lots[m]).length * 0.4;
    // No tapar lo que sirve para otra cosa.
    if (c.terrain[l] === 'fertile' && kd.family !== 'food') s -= 4;
    if (c.terrain[l] === 'ore' && kd.family !== 'material') s -= 4;
    if (kd.family !== 'water' && near.some((m) => c.terrain[m] === 'river')) s -= 1.2;
    if (c.terrain[l] === 'wood' && id !== 'parque') s -= 0.6;
    if (s > top) { top = s; best = l; }
  }
  return best;
}

/** Construye o reforma algo de esa familia. Devuelve si había con qué, o si toca ahorrar. */
export function buildFor(w: World, c: City, x: Want): 'done' | 'save' | 'no' {
  // Primero el carbón de las plantas; las obras pueden esperar.
  if (c.rep.fuel < 1.5 && x.weight < 5) return 'save';
  const fam = KINDS.filter((k) => (x.id ? k.id === x.id : k.family === x.family && !k.side && !['bolsa', 'vela', 'parque'].includes(k.id)) && k.era <= c.era);
  if (x.family === 'money' && c.era === 4 && !c.buildings.some((b) => b.kind === 'bolsa' || b.next === 'bolsa')) fam.push(kind('bolsa'));
  // Reformar lo viejo sale más barato y no gasta lote.
  if (!x.id) for (const b of c.buildings) {
    const n = nextTier(b.kind);
    if (!n || n.family !== x.family || n.era > c.era || b.work > 0) continue;
    if (canUpgrade(w, c, b.lot).ok) return act(w, c.id, { t: 'upgrade', lot: b.lot }).ok ? 'done' : 'no';
  }
  const top = fam.sort((a, b) => b.era - a.era)[0];
  if (!top) return 'no';
  // A veces, la otra manera: represa si hay río, bosque si hay bosque. Solo donde rinde de verdad.
  if (!x.id && roll(w.rng) < (c.era > 1 ? 0.3 : 0.2)) {
    const other = KINDS.filter((k) => k.side && k.family === x.family && k.id !== 'bateria' && k.id !== 'puente' && k.era <= c.era && k.era >= top.era - 1 && canBuild(w, c, k.id).ok);
    const kd = other.length ? pick(w.rng, other) : null, lot = kd ? bestLot(c, kd.id) : -1;
    if (kd && lot >= 0) { const m = siteOf(c, lot, kd.id).mult; if (m >= 1 && (!kd.site?.terrain || m > 1.2)) return act(w, c.id, { t: 'build', id: kd.id, lot }).ok ? 'done' : 'no'; }
  }
  for (const kd of fam) {
    if (kd !== top && x.weight < 3.4 && !(kd.era === top.era)) continue;
    const can = canBuild(w, c, kd.id);
    if (!can.ok) continue;
    const lot = bestLot(c, kd.id);
    if (lot >= 0) return act(w, c.id, { t: 'build', id: kd.id, lot }).ok ? 'done' : 'no';
  }
  return 'save';
}

/** Con la mitad de los empleos vacíos, cada edificio de más le quita gente a los demás: se tumba el que peor cuenta deja. */
function prune(w: World, c: City): void {
  const f = c.rep.flow, spare = (r: Res): boolean => f[r].made > f[r].need * 1.5;
  const of = c.buildings.filter((b) => { const k = kind(b.kind); return !b.work && !k.homes && !k.unique && k.jobs > 0 && k.family !== 'services' && !(['energy', 'water', 'food', 'material', 'goods'] as Res[]).some((r) => (k.gives?.[r] ?? 0) > 0 && !spare(r)); });
  const left = (b: City['buildings'][number]): number => { const v = balanceOf(w, c, b); return v.gives - v.costs; };
  const x = of.sort((a, b) => left(a) - left(b))[0]; if (x && left(x) < 0) act(w, c.id, { t: 'demolish', lot: x.lot });
}

/** Un mes de una ciudad manejada por la máquina. `skill` de 0 a 1: qué tanto acierta. */
export function think(w: World, c: City, skill = 1): void {
  const p = persona(c.persona), r = w.rng;
  if (c.needsDoctrine) {
    const list = DOCTRINES.filter((d) => d.era === c.needsDoctrine);
    act(w, c.id, { t: 'doctrine', id: (list.find((d) => p?.taste.includes(d.id)) ?? pick(r, list)).id });
  }
  // Impuestos: lo que aguante la gente.
  const income = c.rep.money.reduce((a, l) => a + Math.max(0, l.value), 0);
  // Sin plata se aprieta: impuesto más alto, se vende el material guardado y no se pide más.
  const t = c.policy.tax, net = c.rep.money.reduce((a, l) => a + l.value, 0), broke = c.money < 45 * c.era && (net < 0 || debtOf(c) > creditOf(c) * 0.4);
  c.policy.keep.material = broke ? 0.4 : 2;
  if (broke && c.confidence > 38 && t < 24) act(w, c.id, { t: 'tax', v: t + 1 });
  // Casi todo lo que entra son impuestos: solo se bajan si de verdad hay inconformes, o si la caja lo aguanta.
  else if (t > 12 && (c.confidence < 36 || (!broke && c.confidence < 46 && (net > income * 0.12 || c.confidence < 40)))) act(w, c.id, { t: 'tax', v: t - 2 });
  else if (c.confidence > 60 && t < 26) act(w, c.id, { t: 'tax', v: t + 1 });
  const short = c.rep.flow.food.short + c.rep.flow.water.short;
  if (c.policy.ration ? short === 0 && c.stock.food > c.rep.flow.food.need : short > 1) act(w, c.id, { t: 'ration', v: !c.policy.ration });
  const wear = c.buildings.reduce((a, b) => a + b.wear, 0) / Math.max(1, c.buildings.length);
  act(w, c.id, { t: 'care', v: broke ? 1 : wear > 0.2 && c.money > 200 ? 2 : wear < 0.03 ? 1 : c.policy.care });
  c.policy.keep.food = 3; c.policy.keep.water = 2;
  if (broke && c.rep.jobs > c.rep.workers * 1.3) prune(w, c);
  // Deuda: se pide para crecer, no para sobrevivir.
  const debt = debtOf(c), lim = creditOf(c);
  if (c.money < 130 * c.era * c.era && debt < lim * 0.45 && c.confidence > 45 && !broke) act(w, c.id, { t: 'loan', n: lim * 0.22 });
  else if (c.money > 420 * c.era * c.era && debt > 0) act(w, c.id, { t: 'repay', n: c.money * 0.35 });

  defend(w, c, skill);
  const needs = eraNeeds(c);
  const near = c.era < 4 && c.eraWork === 0 && needs.slice(0, 2).every((n) => n.have >= n.want * 0.97);
  if (near && act(w, c.id, { t: 'advance' }).ok) return;
  const saving = near && c.confidence > 45;
  if ((c.hired ?? 0) < MAX_HIRED && busy(c) >= crews(c) && !near && c.money > crewPrice(c) * 3) act(w, c.id, { t: 'crew', n: 1 });
  else if (c.hired && c.money < 40 * c.era && busy(c) < crews(c)) act(w, c.id, { t: 'crew', n: -1 });
  for (let i = 0; i < 3 && busy(c) < crews(c); i++) {
    const list = wants(w, c).map((x) => ({ ...x, weight: x.weight * (p?.build[x.id === 'parque' ? 'parque' : x.id ? 'power' : x.family] ?? 1) * between(r, 1 - 0.5 * (1.1 - skill), 1 + 0.5 * (1.1 - skill)) })).sort((a, b) => b.weight - a.weight);
    if (saving) { const first = list[0]; if (!first || first.weight < 3.2) break; }
    let did = false;
    for (const x of list.slice(0, skill > 0.6 ? 4 : 2)) {
      const res = buildFor(w, c, x);
      if (res === 'done') { did = true; break; }
      if (res === 'save' && x.weight > 2.6) break;
    }
    if (!did) break;
  }
  if (w.mode === 'partida' && c.era === 4 && c.money > 4200 && c.stock.material > 420 && !c.buildings.some((b) => b.kind === 'vela') && c.rep.flow.energy.made > c.rep.flow.energy.need + 60) {
    const lot = bestLot(c, 'vela'); if (lot >= 0) act(w, c.id, { t: 'build', id: 'vela', lot });
  }
  if (p) { border(w, c, p.bold); scheme(w, c, p.bold, p.trade, p.money); }
}

/** Si una vecina viene a correr la cerca, barricadas de ese lado. */
function defend(w: World, c: City, skill: number): void {
  for (const q of w.clashes ?? []) {
    const by = w.cities[q.by]; if (q.to !== c.id || !by) continue;
    const e = edgeOf(c, q.by), soon = c.buildings.filter((b) => b.kind === 'barricada' && b.work > 0 && inBand(c, b.lot, e)).length;
    if (holdOf(c, e) + 1.1 * soon > pushOf(by) + 0.5 || roll(w.rng) > 0.25 + skill * 0.7) continue;
    const lot = bestLot(c, 'barricada', (l) => inBand(c, l, e)); if (lot >= 0) act(w, c.id, { t: 'build', id: 'barricada', lot });
  }
}

/** La frontera: se empuja a quien esté flojo de ese lado, y antes a quien tenga algo tomado. */
function border(w: World, c: City, bold: number): void {
  if (w.tick < 24 * 4 || roll(w.rng) > 0.13 * bold * HEAT[w.difficulty]) return;
  const t = w.cities.filter((o) => o !== c && !pushBar(w, c, o) && !pact(w, c.id, o.id, 'paz')).map((o) => {
    const mine = (c.lost?.[edgeOf(c, o.id)] ?? 0) > 0;
    return { o, s: pushOf(c) - holdOf(o, edgeOf(o, c.id)) + (mine ? 1 : 0) - (c.likes[o.id] ?? 0) * 0.01 + between(w.rng, 0, 0.8) };
  }).sort((a, b) => b.s - a.s)[0];
  if (t && t.s > 0.3) act(w, c.id, { t: 'op', op: 'push', to: t.o.id });
}

/** La parte fea: a quién molestar, con qué y cuándo. */
function scheme(w: World, c: City, bold: number, trade: number, money: number): void {
  const r = w.rng;
  const heat = HEAT[w.difficulty];
  if (w.tick < 24 * 4) heatless(w, c); // los dos primeros años nadie ataca
  else if (roll(r) < 0.34 * bold * heat) {
    const foes = w.cities.filter((o) => o !== c && !pact(w, c.id, o.id, 'paz'));
    const total = w.cities.reduce((a, o) => a + o.rep.gdp, 0);
    const target = foes.map((o) => ({ o, s: o.rep.gdp / Math.max(1, total) * 60 - (c.likes[o.id] ?? 0) * 0.5 + o.reign * 12 + o.candle * 8 + o.presidencies * 10 + between(r, 0, 16) })).sort((a, b) => b.s - a.s)[0]?.o;
    if (target) {
      const f = target.rep.flow;
      const weak = (['food', 'energy', 'water', 'material', 'goods'] as Res[]).map((x) => ({ x, s: f[x].bought - (x === 'energy' ? 0 : target.stock[x as Stock] * 0.2) })).sort((a, b) => b.s - a.s)[0]?.x ?? 'food';
      const low = [...BLOCS].sort((a, b) => target.blocs[a] - target.blocs[b])[0] ?? 'barrios';
      const list: Op[] = ['hack', 'sabotage', 'siege', 'propaganda', 'lure'];
      const order = trade > 1.2 ? (['siege', 'hack', 'propaganda', 'sabotage', 'lure'] as Op[]) : list;
      for (const op of order) if (roll(r) < 0.6 && act(w, c.id, { t: 'op', op, to: target.id, res: weak, bloc: low }).ok) break;
    }
  }
  if (c.era >= 3 && roll(r) < 0.22 * money) {
    const t = w.cities.filter((o) => o !== c && bankDebt(o) > 150).sort((a, b) => bankDebt(b) - bankDebt(a))[0];
    if (t && c.money > (bankDebt(t) / 3) * 2.2) act(w, c.id, { t: 'op', op: 'debt', to: t.id });
  }
  if (roll(r) < 0.05 * trade) {
    const big = (['food', 'material', 'goods', 'water'] as Stock[]).filter((s) => c.rep.flow[s].made > c.rep.flow[s].need * 1.6 && w.market.price[s] > 1).sort((a, b) => c.stock[b] - c.stock[a])[0];
    if (big && c.stock[big] > 60) act(w, c.id, { t: 'op', op: 'dump', to: c.id, res: big });
  }
  heatless(w, c);
}
function heatless(w: World, c: City): void {
  for (const o of w.cities) if (o !== c && !o.human && roll(w.rng) < 0.03 && (c.likes[o.id] ?? 0) > -15 && !pact(w, c.id, o.id, 'comercio')) act(w, c.id, { t: 'pact', kind: 'comercio', to: o.id });
  // Si alguien está cerca de gobernar, todas ponen lo que tengan para que no pase.
  const close = Math.max(...w.cities.filter((o) => o !== c).map((o) => o.presidencies));
  c.told.bid = Math.floor(c.influence * (close >= 2 || c.presidencies >= 2 ? 1 : c.persona === 'cenit' ? 0.75 : 0.55));
}

/** Para el informe de espionaje. */
export function planOf(w: World, c: City): string {
  const x = wants(w, c)[0];
  if (c.buildings.some((b) => b.kind === 'vela')) return `Lleva ${String(c.candle)} de 12 meses con la Gran Vela prendida.`;
  if (c.reign > 0) return `Mueve más de lo que mueve cualquiera: ${String(c.reign)} de 6 meses de hegemonía.`;
  const worst = w.cities.filter((o) => o !== c).sort((a, b) => (c.likes[a.id] ?? 0) - (c.likes[b.id] ?? 0))[0];
  return `Le preocupa esto: ${x ? x.why.toLowerCase() : 'nada'}. A quien menos quiere es a ${worst?.name ?? 'nadie'}.`;
}
export { peopleNeed };
