import { describe, expect, it } from 'vitest';
import {
  BLOCS, CENTER, DOCTRINES, ERAS, EVENTS, GOALS, KINDS, LOTS, OPS, PERKS, RES, ROUNDS, ROUND_MONTHS, SIDE, TICKS, act, addMod, around, at, bankOf, bestLot, canPlace, choose, debtOf, edgeOf, far, freeLots, fundLesson, busy, crews, eraNeeds, LESSONS, growLesson, goalOf, haul, inBand, inward, isOpen, kind, lostAt, makeTerrain, makeWorld, monthOf, nextTier, opensAt, place, priceOf, roadPrice, roadTo, roadsOf, siteOf, smokeAt, step, stepFrontier, takePerk, think, upkeepOf, wants, wayOut, widen, wonBy, type City, type World,
  REIGN, indexOf, rankOf, waysOf,
  CABINET, REST, adviceOf, candleSteps, pushOf, gapOf, markAdvice, pickAdvice, shortcut, whatIf,
} from './index.ts';
import { play } from './sim.ts';

const months = (w: World, n: number): void => { for (let i = 0; i < n * TICKS; i++) { w.pending = null; step(w); } };
const you = (w: World): City => w.cities[0]!;
const fresh = (seed = 5): World => { const w = makeWorld({ seed, name: 'Vela' }); act(w, 0, { t: 'doctrine', id: 'campo' }); return w; };

describe('APAGÓN: lo que se construye', () => {
  it('hay algo pequeño de cada familia desde el principio y todo crece hasta la última etapa', () => {
    const first = KINDS.filter((k) => k.era === 1);
    expect(new Set(first.map((k) => k.family)).size).toBe(10);
    expect(KINDS.length).toBeGreaterThanOrEqual(38);
    for (const k of first) if (k.family !== 'power' && !k.side) {
      let n = k, steps = 0;
      for (let x = nextTier(n.id); x; x = nextTier(n.id)) { expect(x.era).toBe(n.era + 1); expect(x.cost).toBeGreaterThan(n.cost); n = x; steps++; }
      expect(steps).toBe(3);
    }
  });
  it('las alternativas no se cruzan con la línea que se reforma, y las que piden río rinden solo ahí', () => {
    const side = KINDS.filter((k) => k.side);
    expect(side.length).toBeGreaterThanOrEqual(20);
    for (const k of side) expect(nextTier(k.id)).toBeNull();
    for (const k of KINDS) expect(nextTier(k.id)?.side ?? false).toBe(false);
    const c = you(fresh()), wet = c.terrain.findIndex((t, l) => t !== 'river' && haul(c, l) === 0 && around(l).some((m) => c.terrain[m] === 'river')), dry = c.terrain.findIndex((t, l) => t !== 'river' && !around(l).some((m) => c.terrain[m] === 'river'));
    for (const id of ['represa', 'pesquera', 'muelle', 'embarcadero']) { expect(siteOf(c, wet, id).mult).toBeCloseTo(1); expect(siteOf(c, dry, id).mult).toBeLessThan(0.5); }
  });
  it('el índice y la etapa quedan anotados cada mes para contar la partida al final', () => {
    const w = fresh(); months(w, 5);
    for (const c of w.cities) { expect(c.hist.index).toHaveLength(c.hist.people.length); expect(c.hist.era?.at(-1)).toBe(c.era); expect(Math.min(...c.hist.index!)).toBeGreaterThanOrEqual(0); }
  });
  it('la policía baja los robos, el cuartel cuida la frontera, y una partida vieja no amanece con robos', () => {
    const w = fresh(), c = you(w), o = w.cities[1]!; c.era = 2; expect(kind('policia').security!).toBeGreaterThan(kind('cuartel').security! * 2);
    const safe = (id: string): [number, number] => { const q = JSON.parse(JSON.stringify(w)) as World, d = you(q); place(q, d, id, bestLot(d, id), true); months(q, 1); return [d.rep.security, pushOf(d)]; };
    const [pa, pb] = safe('policia'), [ca, cb] = safe('cuartel'); expect(pa).toBeGreaterThan(ca); expect(cb).toBeGreaterThan(pb);
    c.people = 900; c.rep.security = 0; expect(wants(w, c).some((x) => x.id === 'policia')).toBe(true); expect(wants(w, c).some((x) => x.id === 'cuartel')).toBe(false); o.era = 3; o.people = 900; expect(wants(w, o).some((x) => x.id === 'cuartel')).toBe(true);
    const old = fresh(); delete old.police; place(old, you(old), 'cuartel', bestLot(you(old), 'cuartel'), true); widen(old); widen(old); expect(you(old).mods.filter((m) => m.key === 'security').reduce((a, m) => a + m.value, 0)).toBeCloseTo(0.6);
  });
  it('ningún edificio ni doctrina repite nombre, y cada etapa ofrece tres doctrinas', () => {
    expect(new Set(KINDS.map((k) => k.name)).size).toBe(KINDS.length);
    for (const e of ERAS) expect(DOCTRINES.filter((d) => d.era === e.era)).toHaveLength(3);
  });
  it('el río cruza el mapa entero y el centro queda libre', () => {
    for (let s = 1; s < 60; s++) {
      const t = makeTerrain(s);
      expect(t).toHaveLength(LOTS);
      for (let y = 0; y < SIDE; y++) expect(t.slice(y * SIDE, (y + 1) * SIDE)).toContain('river');
      expect(t[CENTER]).not.toBe('river');
      expect(t).toContain('fertile'); expect(t).toContain('ore');
    }
  });
  it('se construye al lado de la ciudad, no en el río ni encima de otro', () => {
    const w = fresh(), c = you(w);
    expect(canPlace(c, 'huerta', CENTER).ok).toBe(false);
    expect(canPlace(c, 'huerta', 0).ok).toBe(false);
    const river = c.terrain.findIndex((t) => t === 'river');
    expect(canPlace(c, 'huerta', river).ok).toBe(false);
    const lot = bestLot(c, 'huerta');
    expect(act(w, 0, { t: 'build', id: 'huerta', lot })).toEqual({ ok: true });
    expect(at(c, lot)?.work).toBe(TICKS);
    expect(act(w, 0, { t: 'build', id: 'losa', lot: bestLot(c, 'losa') }).ok).toBe(false); // es de otra etapa
  });
  it('el terreno crece con cada etapa y siempre alcanza para empezar', () => {
    for (let s = 1; s < 60; s++) {
      const c = you(makeWorld({ seed: s })), open: number[] = [];
      for (const era of [1, 2, 3, 4] as const) { c.era = era; open.push(freeLots(c)); }
      expect(open[0]).toBeGreaterThan(24); for (let i = 1; i < 4; i++) expect(open[i]!).toBeGreaterThan(open[i - 1]! + 10);
      c.era = 1; const first = c.terrain.filter((_, l) => isOpen(c, l));
      for (const t of ['fertile', 'ore', 'wood', 'river'] as const) expect(first).toContain(t);
      expect(c.terrain.some((_, l) => isOpen(c, l) && around(l).some((m) => c.terrain[m] === 'river'))).toBe(true);
    }
    const w = fresh(), c = you(w), out = c.terrain.findIndex((_, l) => opensAt(l) === 2 && bankOf(c.terrain, l) > 0);
    const why = canPlace(c, 'huerta', out); expect(why.ok ? '' : why.why).toContain('Industria');
  });
  it('los puertos van junto al río, y un puente abre la otra orilla', () => {
    const w = fresh(), c = you(w); c.era = 2; c.money = 5000; c.stock.material = 900;
    const wet = (l: number): boolean => around(l).some((m) => c.terrain[m] === 'river');
    for (const id of ['muelle', 'embarcadero', 'represa', 'pesquera']) for (let l = 0; l < LOTS; l++) if (canPlace(c, id, l).ok) expect(wet(l)).toBe(true);
    const over = (): number[] => c.lots.map((_, l) => l).filter((l) => bankOf(c.terrain, l) < 0 && canPlace(c, 'huerta', l).ok);
    const at0 = bestLot(c, 'puente'); expect(c.terrain[at0]).toBe('river'); expect(over()).toHaveLength(0);
    expect(act(w, 0, { t: 'build', id: 'puente', lot: at0 }).ok).toBe(true); expect(over()).toHaveLength(0);
    at(c, at0)!.work = 0; const there = over(); expect(there.length).toBeGreaterThan(0);
    place(w, c, 'huerta', there[0]!, true); expect(act(w, 0, { t: 'demolish', lot: at0 }).ok).toBe(false);
  });
  it('se puede construir lejos: cuesta el camino, se pierde en el viaje y un mercado lo arregla', () => {
    const w = fresh(), c = you(w); c.money = 900; c.stock.material = 300;
    const lot = c.lots.map((_, l) => l).filter((l) => canPlace(c, 'taller', l).ok && canPlace(c, 'mercado', l - 1).ok && haul(c, l) > 0).sort((a, b) => far(b, CENTER) - far(a, CENTER))[0]!;
    const road = roadPrice(c, lot), was = c.money, p = priceOf(w, c, kind('taller')).money; expect(road).toBeGreaterThan(0);
    expect(act(w, 0, { t: 'build', id: 'taller', lot }).ok).toBe(true); expect(was - c.money).toBe(p + road);
    expect(roadsOf(c).h.some((x) => x) || roadsOf(c).v.some((x) => x)).toBe(true); expect(roadTo(c, lot - 1)).toBe(0);
    const before = siteOf(c, lot, 'taller').mult; expect(before).toBeLessThan(1);
    place(w, c, 'mercado', lot - 1, true); expect(siteOf(c, lot, 'taller').mult).toBeGreaterThan(before); expect(haul(c, lot)).toBe(0);
  });
  it('una partida guardada con el mapa viejo pasa al grande sin perder nada', () => {
    const w = fresh(), c = you(w), keep = c.buildings.length, off = 4, small = (l: number): number => (Math.floor(l / SIDE) - off) * 13 + (l % SIDE) - off;
    for (const q of w.cities) { const t = q.terrain, lots = q.lots, ids = [...Array(LOTS).keys()].filter((l) => { const x = l % SIDE - off, y = Math.floor(l / SIDE) - off; return x >= 0 && y >= 0 && x < 13 && y < 13; }); q.terrain = ids.map((l) => t[l]!); q.lots = ids.map((l) => lots[l]!); for (const b of q.buildings) b.lot = small(b.lot); }
    widen(w); expect(c.lots).toHaveLength(LOTS); expect(c.buildings).toHaveLength(keep); expect(c.buildings.every((b) => c.lots[b.lot] === b.id && c.terrain[b.lot] !== 'river')).toBe(true);
    for (let y = 0; y < SIDE; y++) expect(c.terrain.slice(y * SIDE, (y + 1) * SIDE).filter((t) => t === 'river').length).toBeGreaterThan(0);
    months(w, 2);
  });
  it('una huerta rinde más en tierra fértil y el molino en espacio abierto', () => {
    const c = you(fresh());
    const f = c.terrain.findIndex((t, l) => t === 'fertile' && haul(c, l) === 0 && !c.lots[l]);
    expect(siteOf(c, f, 'huerta').mult).toBeCloseTo(1.5);
    expect(siteOf(c, f, 'huerta').notes[0]).toContain('fértil');
  });
});

describe('APAGÓN: la economía', () => {
  it('la ciudad del comienzo aguanta sola varios meses', () => {
    const w = fresh(); months(w, 6);
    expect(you(w).confidence).toBeGreaterThan(38);
    expect(w.over).toBeNull();
  });
  it('sin energía se apagan primero los que el jugador dejó de últimos', () => {
    const w = fresh(3), c = you(w);
    for (const b of c.buildings) if (b.kind === 'molino') b.idle = true;
    c.policy.trade.energy = 'solo';
    c.policy.order = ['homes', 'essential', 'services', 'commerce', 'industry'];
    step(w);
    expect(c.rep.dark).toBeGreaterThan(0);
    expect(c.rep.flow.energy.short).toBeGreaterThan(0);
  });
  it('sin comida la confianza cae, y dice que es por la comida', () => {
    const w = fresh(4), c = you(w);
    c.stock.food = 0; c.policy.trade.food = 'solo';
    for (const b of c.buildings) if (b.kind === 'huerta') b.idle = true;
    const was = c.confidence;
    for (let i = 0; i < 8; i++) { c.stock.food = 0; step(w); }
    expect(c.confidence).toBeLessThan(was - 8);
    expect(c.rep.blocs.barrios[0]?.label).toBe('Sin comida');
  });
  it('el humo se siente cerca y una arboleda lo baja', () => {
    const w = fresh(6), c = you(w);
    c.era = 3; c.money = 1e5; c.stock.material = 1e4;
    act(w, 0, { t: 'build', id: 'central', lot: bestLot(c, 'central') });
    months(w, 4);
    const plant = c.buildings.find((b) => b.kind === 'central')!;
    const near = around(plant.lot)[0]!;
    const dirty = smokeAt(c, near);
    expect(dirty).toBeGreaterThan(1);
    expect(smokeAt(c, plant.lot === 0 ? LOTS - 1 : 0)).toBeLessThan(dirty);
  });
  it('gastar más de lo que hay se vuelve deuda, y pasarse del tope trae a la Liga', () => {
    const w = fresh(7), c = you(w);
    c.money = -50; step(w);
    expect(debtOf(c)).toBeGreaterThan(40);
    expect(c.money).toBeGreaterThanOrEqual(0);
    c.money = -99999; step(w);
    expect(c.bailouts).toBe(1);
  });
  it('nada se vuelve NaN ni negativo en una partida larga', () => {
    const w = play(11, 'normal', 0.7);
    for (const c of w.cities) {
      for (const v of [c.money, c.people, c.confidence, c.influence, ...Object.values(c.stock), ...Object.values(c.blocs)]) { expect(Number.isFinite(v)).toBe(true); expect(v).toBeGreaterThanOrEqual(0); }
    }
    for (const r of RES) expect(w.market.price[r]).toBeGreaterThan(0);
    expect(JSON.parse(JSON.stringify(w))).toEqual(w);
  }, 30000);
});

describe('APAGÓN: entre ciudades', () => {
  const ready = (): World => { const w = fresh(9); for (const c of w.cities) { c.era = 4; c.influence = 200; c.money = 1e5; } months(w, 1); return w; };
  it('un bloqueo corta el comercio de esa cosa, le cobra peaje a la otra y deja rencor', () => {
    const w = ready(), foe = w.cities[1]!;
    const c = you(w);
    act(w, 0, { t: 'build', id: 'mercado', lot: bestLot(c, 'mercado') }); months(w, 2);
    expect(act(w, 0, { t: 'op', op: 'siege', to: 1, res: 'food' }).ok).toBe(true);
    foe.stock.food = 0; step(w);
    expect(foe.rep.flow.food.bought).toBe(0);
    expect(foe.rep.money.some((l) => l.label.startsWith('Peaje') && l.value < 0)).toBe(true);
    expect(c.rep.money.some((l) => l.label.startsWith('Peaje') && l.value > 0)).toBe(true);
    expect(foe.likes[0]).toBeLessThan(-20);
    expect(act(w, 0, { t: 'op', op: 'siege', to: 2, res: 'food' }).ok).toBe(false); // hay que esperar
  });
  it('correr la cerca avisa, las barricadas aguantan y lo perdido se recupera', () => {
    const set = (): [World, City, City] => { const w = fresh(9), c = you(w), o = w.cities[1]!; for (const q of [c, o]) { q.era = 3; q.money = 9000; q.influence = 300; q.stock.material = 900; } return [w, c, o]; };
    const [w, c, o] = set(), e = edgeOf(c, o.id);
    for (const q of [o, c]) for (let i = 0; i < 4; i++) { const l = bestLot(q, 'cuartel'); if (q === o || i < 1) place(w, q, 'cuartel', l, true); }
    c.era = 1; expect(act(w, 1, { t: 'op', op: 'push', to: 0 }).ok).toBe(false); c.era = 3;
    const row = c.lots.map((_, l) => l).filter((l) => inward(c, l, e) === 0 && canPlace(c, 'huerta', l).ok)[0]!; place(w, c, 'huerta', row, true);
    expect(act(w, 1, { t: 'op', op: 'push', to: 0 }).ok).toBe(true); expect(c.lost).toBeUndefined();
    for (let i = 0; i < 5; i++) { w.tick += TICKS; stepFrontier(w); }
    expect(c.lost![e]).toBeGreaterThan(0); expect(isOpen(c, row)).toBe(false); expect(lostAt(c, row)).toBe(true); expect(wonBy(w, o)).toBe(c.lost![e]);
    for (let i = 0; i < 5; i++) place(w, c, 'cuartel', bestLot(c, 'cuartel'), true); o.buildings = o.buildings.filter((b) => b.kind !== 'cuartel');
    w.clashes = []; const was = c.lost![e]!; expect(act(w, 0, { t: 'op', op: 'push', to: 1 }).ok).toBe(true); for (let i = 0; i < 5; i++) { w.tick += TICKS; stepFrontier(w); } expect(c.lost![e]).toBeLessThan(was);
    // Otra vez, pero con barricadas a tiempo.
    const [w2, c2, o2] = set(); for (let i = 0; i < 4; i++) place(w2, o2, 'cuartel', bestLot(o2, 'cuartel'), true);
    expect(act(w2, 1, { t: 'op', op: 'push', to: 0 }).ok).toBe(true);
    for (let i = 0; i < 4; i++) { const l = bestLot(c2, 'barricada', (q) => inBand(c2, q, e)); expect(l).toBeGreaterThanOrEqual(0); place(w2, c2, 'barricada', l, true); }
    for (let i = 0; i < 5; i++) { w2.tick += TICKS; stepFrontier(w2); }
    expect(c2.lost?.[e] ?? 0).toBe(0); expect(w2.clashes).toHaveLength(0);
  });
  it('con un pacto de paz no se ataca', () => {
    const w = ready();
    w.pacts.push({ kind: 'paz', a: 0, b: 1, until: 1e6 });
    expect(act(w, 0, { t: 'op', op: 'lure', to: 1 })).toMatchObject({ ok: false, why: 'Tienen un pacto de paz' });
  });
  it('todo lo que se puede hacer contra otra ciudad cuesta influencia', () => { for (const o of OPS) expect(o.influence).toBeGreaterThan(0); });
  it('cada suceso tiene al menos dos salidas y todas dicen lo que cuestan', () => {
    for (const e of EVENTS) {
      expect(e.choices.length).toBeGreaterThanOrEqual(2);
      for (let i = 0; i < e.choices.length; i++) {
        const w = ready(); w.pending = { event: e.id, data: {}, until: 0 };
        expect(e.choices[i]!.hint.length).toBeGreaterThan(8);
        if (!e.by) expect(e.body(w, you(w)).length).toBeGreaterThan(20);
        if (choose(w, i) !== null) expect(w.pending).toBeNull();
        for (const b of BLOCS) expect(Number.isFinite(you(w).blocs[b])).toBe(true);
      }
    }
  });
  it('lo que se escoge en una historia vuelve meses después, una sola vez', () => {
    const first: [string, number, string, number][] = [['tunel', 0, 'tunel2', 7], ['tunel', 1, 'gotera', 7], ['nota', 1, 'nota2', 5], ['semilla', 0, 'semilla2', 9], ['vecina', 0, 'vecina2', 8], ['ninos', 0, 'grado', 22]];
    for (const [id, i, back, months] of first) {
      const w = ready(), c = you(w), again = EVENTS.find((e) => e.id === back)!;
      expect(again.when(w, c)).toBe(0);
      c.money = 1e5; w.pending = { event: id, data: {}, until: 0 };
      expect(choose(w, i), id).not.toBeNull();
      expect(again.when(w, c)).toBe(0);
      w.tick += months * TICKS;
      expect(again.when(w, c), back).toBeGreaterThan(5);
      for (let k = 0; k < again.choices.length; k++) { const x = (JSON.parse(JSON.stringify(w)) as typeof w); x.pending = { event: back, data: {}, until: 0 }; expect(choose(x, k), back).not.toBeNull(); expect(again.when(x, you(x)), back).toBe(0); }
    }
  });
  it('las cartas tienen remitente, hablan con su voz y dejan firmado lo que dicen', () => {
    const stage: Record<string, (w: World) => void> = {
      cartaComercio: () => undefined,
      cartaPaz: (w) => { w.cities[1]!.likes[0] = -50; },
      cartaAmenaza: (w) => { w.cities[1]!.rep.gdp = you(w).rep.gdp * 3 + 50; },
      cartaAlianza: (w) => { w.cities[1]!.rep.gdp = you(w).rep.gdp * 6 + 500; },
      cartaMaterial: (w) => { you(w).stock.material = 400; w.cities[2]!.stock.material = 0; },
      cartaVoto: () => undefined,
    };
    // El trato entre personas solo sale en línea y se prueba allá.
    const all = EVENTS.filter((e) => e.by && e.id !== 'trato'); expect(all.map((e) => e.id).sort()).toEqual(Object.keys(stage).sort());
    for (const e of all) for (let i = 0; i < e.choices.length; i++) {
      const w = ready(), c = you(w); w.tick = 43 * TICKS; c.money = 1e5; c.influence = 100; stage[e.id]!(w);
      const who = e.by!(w, c)!; expect(e.when(w, c), e.id).toBeGreaterThan(0); expect(who.human).toBe(false); expect(e.body(w, c)).toContain('«');
      w.pending = { event: e.id, data: {}, until: 0 }; choose(w, i);
      for (const o of w.cities) { expect(o.money, e.id).toBeGreaterThanOrEqual(0); expect(o.stock.material).toBeGreaterThanOrEqual(0); }
      if (i === 0 && e.id === 'cartaComercio') expect(w.pacts).toContainEqual(expect.objectContaining({ kind: 'comercio', b: who.id }));
      if (i === 0 && e.id !== 'cartaComercio' && ['cartaPaz', 'cartaAmenaza'].includes(e.id)) expect(w.pacts).toContainEqual(expect.objectContaining({ kind: 'paz', b: who.id }));
    }
  });
  it('la luz que sobra no se come el cupo: primero se compra lo que falta y después sale lo que mejor se paga', () => {
    const w = fresh(7), c = you(w); for (let i = 0; i < 60; i++) { think(w, c, 0.9); step(w); w.pending = null; }
    addMod(w, c, 'prueba', 'Luz de sobra', 'xEnergy', 40, 12);
    c.money = 5000; c.stock.goods = 0; c.stock.food = 900; c.stock.water = 900; c.stock.material = 3000; w.market.price.material = 3; w.market.price.energy = 0.8;
    step(w);
    const f = c.rep.flow; expect(f.energy.made).toBeGreaterThan(f.energy.need + c.rep.quota);
    expect(f.goods.bought).toBeGreaterThan(0);
    expect(f.material.sold).toBeGreaterThan(0); expect(f.energy.sold).toBeLessThan(f.material.sold);
  });
  it('un préstamo se cobra por lo que se prestó, aunque la ciudad haya crecido', () => {
    const w = ready(), c = you(w); c.era = 1; c.money = 1000; w.pending = { event: 'vecina', data: {}, until: 0 };
    choose(w, 0); const lent = 1000 - c.money; c.era = 4; const before = c.money;
    w.pending = { event: 'vecina2', data: {}, until: 0 }; choose(w, 1);
    expect(c.money - before).toBe(lent);
  });
});

describe('APAGÓN: la partida', { timeout: 40000 }, () => {
  it('la misma semilla da la misma partida', () => {
    const a = play(21, 'normal', 0.8), b = play(21, 'normal', 0.8);
    expect(a.over).toEqual(b.over); expect(a.cities[2]!.people).toBe(b.cities[2]!.people);
  });
  it('dura lo que tiene que durar y pasa por las cuatro etapas', () => {
    const at4: number[] = [];
    const ends = [31, 32, 33].map((s) => { let seen = false; const w = play(s, 'normal', 0.9, (x) => { if (!seen && x.cities.some((c) => c.era === 4)) { seen = true; at4.push(monthOf(x)); } }); return w.over!.month; });
    for (const m of ends) { expect(m).toBeGreaterThan(70); expect(m).toBeLessThanOrEqual(120); }
    for (const m of at4) { expect(m).toBeGreaterThan(55); expect(m).toBeLessThan(110); }
  });
  it('quien no hace nada pierde', () => {
    const w = play(41, 'normal', -1);
    expect(w.over!.winner).not.toBe(0);
  });
  it('sin un peso, las tiendas igual consiguen mercancía: de la quiebra se puede salir', () => {
    const w = fresh(9), c = you(w); expect(act(w, 0, { t: 'build', id: 'mercado', lot: bestLot(c, 'mercado') }).ok).toBe(true); months(w, 8); c.money = 15; c.stock.goods = 0; for (const b of c.buildings) if (kind(b.kind).gives?.goods) b.idle = true;
    const shops = c.buildings.filter((b) => b.kind === 'tienda' && !b.work).length; expect(shops).toBeGreaterThan(0);
    months(w, 1); expect(c.rep.flow.goods.bought).toBeGreaterThan(0);
  });
  it('cuando se gasta más de lo que entra, dice una salida que sirve', () => {
    const w = fresh(9), c = you(w); months(w, 1); expect(wayOut(w, c).to).toBe('trade');
    act(w, 0, { t: 'build', id: 'mercado', lot: bestLot(c, 'mercado') }); months(w, 6); c.stock.material = 400; expect(wayOut(w, c).says).toContain('material');
    c.stock.material = c.stock.food = c.stock.water = 10; c.policy.tax = 8; c.confidence = 70; expect(wayOut(w, c).says).toContain('impuesto');
  });
  it('lo que cuesta cada edificio suma lo mismo que el renglón de mantenimiento', () => {
    const w = play(5, 'normal', 0.9, (x) => { if (monthOf(x) === 40) x.over = { winner: 0, how: 'indice', month: 40 }; }), c = you(w); w.over = null; w.pending = null; w.recess = null; step(w);
    const line = c.rep.money.find((l) => l.label === 'Mantenimiento')!.value, sum = c.buildings.filter((b) => b.work === 0 || b.next).reduce((n, b) => n + upkeepOf(w, c, b), 0);
    expect(Math.abs(sum + line) / sum).toBeLessThan(0.05);
  });
  it('por rondas son ocho metas distintas, se para en cada descanso y gana quien sume más', () => {
    const w = play(3, 'normal', 0.9, undefined, undefined, 'rondas'), r = w.round!;
    expect(w.over!.how).toBe('rondas'); expect(monthOf(w)).toBe(ROUNDS * ROUND_MONTHS); expect(w.recess ?? null).toBeNull();
    expect(new Set(r.log.map((q) => q.goal)).size).toBe(ROUNDS);
    for (const q of r.log) { const low = goalOf(q.goal).low, v = q.rows.map((x) => x.value); expect(v).toEqual([...v].sort((x, y) => (low ? x - y : y - x))); }
    expect(r.points[w.over!.winner]).toBe(Math.max(...r.points));
    expect(r.log[7]!.rows[0]!.points).toBe(2 * r.log[0]!.rows[0]!.points);
  });
  it('en el descanso el tiempo no corre hasta escoger una de las tres ayudas', () => {
    const w = makeWorld({ seed: 6, mode: 'rondas' }); you(w).needsDoctrine = null;
    months(w, ROUND_MONTHS + 3); expect(w.recess).toBeTruthy(); expect(new Set(w.recess!.perks).size).toBe(3); const t = w.tick; months(w, 2); expect(w.tick).toBe(t);
    const q = w.recess!, no = PERKS.find((p) => !q.perks.includes(p.id))!; expect(takePerk(w, no.id)).toBeNull(); expect(w.recess).toBeTruthy();
    expect(q.perks.some((id) => PERKS.find((p) => p.id === id)!.fit.includes(q.next))).toBe(true); for (const g of GOALS) expect(PERKS.some((p) => p.fit.includes(g.id))).toBe(true);
    expect(takePerk(w, q.perks[0]!)).toBeTruthy(); expect(w.round!.n).toBe(2); expect(w.round!.goal).toBe(q.next); months(w, 1); expect(w.tick).toBe(t + TICKS);
    expect(JSON.parse(JSON.stringify(w))).toEqual(w);
  });
  it('en infinito no hay ganador, pero la ciudad sí se puede perder', () => {
    const w = makeWorld({ seed: 2, mode: 'infinito' });
    you(w).presidencies = 9; months(w, 2);
    expect(w.over).toBeNull();
    you(w).fear = 6; for (const b of BLOCS) you(w).blocs[b] = 0; months(w, 1);
    expect(w.over?.how).toBe('caida');
  });
  it('dice qué tan cerca está cada ciudad de ganar, y avisa antes de que gane', () => {
    const w = fresh(), o = w.cities[1]!; months(w, 2); expect(waysOf(w, o)).toHaveLength(4); for (const c of w.cities) for (const q of waysOf(w, c)) { expect(q.v).toBeGreaterThanOrEqual(0); expect(q.v).toBeLessThanOrEqual(1); }
    o.presidencies = 3; expect(waysOf(w, o)[0]).toMatchObject({ id: 'liga', v: 0.75 }); o.presidencies = 0;
    o.reign = REIGN; for (const c of w.cities) c.rep.gdp = c === o ? 1000 : 100; expect(waysOf(w, o)[0]).toMatchObject({ id: 'hegemonia', v: 1 });
    o.reign = 0; for (const c of w.cities) if (c !== o) { c.debts = [{ owner: o.id, left: 5000 }]; } expect(waysOf(w, o)[0]!.id).toBe('acreedor');
    const r = rankOf(w); expect(new Set(r).size).toBe(4); expect(indexOf(w, r[0]!)).toBeGreaterThanOrEqual(indexOf(w, r[3]!));
  });
  it('cada año sale en el diario cómo quedaron las cuatro', () => { const w = fresh(); months(w, 13); const n = w.news.find((x) => x.title.startsWith('El año en la región')); expect(n).toBeDefined(); for (const c of w.cities) expect(n!.body).toContain(c.name); });
  it('el consejero siempre tiene algo que decir', () => { const w = fresh(); months(w, 3); const x = wants(w, you(w)); expect(x.length).toBeGreaterThan(0); expect(x[0]!.why.length).toBeGreaterThan(8); expect(kind('vela').unique).toBe(true); });
});

describe('APAGÓN: el gabinete', { timeout: 40000 }, () => {
  const at = (seed: number, month: number, skill = 0.4): World => { const w = play(seed, 'normal', skill, (x) => { if (monthOf(x) >= month) x.over = { winner: 0, how: 'indice', month }; }, undefined, 'infinito'); w.over = null; w.pending = null; return w; };
  const twin = (w: World): World => JSON.parse(JSON.stringify(w)) as World;
  it('nunca propone algo que no se pueda hacer, y siempre da una cifra', () => {
    let seen = 0;
    for (const [seed, m] of [[3, 6], [3, 30], [5, 60], [8, 85]] as const) {
      const w = at(seed, m);
      for (const a of adviceOf(w, you(w))) {
        expect(CABINET.some((q) => q.id === a.by)).toBe(true); expect(a.title.length).toBeLessThan(48);
        if (a.cmd) { seen++; const r = act(twin(w), 0, a.cmd); expect(r.ok, `${a.title}: ${r.ok ? '' : r.why}`).toBe(true); }
      }
    }
    expect(seen).toBeGreaterThan(8);
  });
  it('la distancia con la primera es la suma de sus partes, y el índice también', () => {
    const w = at(5, 60), c = you(w), g = gapOf(w, c);
    expect(g.parts.reduce((n, q) => n + q.gap, 0)).toBeCloseTo(g.total, 6);
    expect(Math.abs(g.total - (indexOf(w, g.rival) - indexOf(w, c)))).toBeLessThanOrEqual(1);
  });
  it('calcular "¿Y si…?" no toca la ciudad de verdad, y lo imposible no se calcula', () => {
    const w = at(5, 40), c = you(w), before = JSON.stringify(w);
    const q = whatIf(w, c, { t: 'tax', v: 30 })!;
    expect(q.with.net).toBeGreaterThan(q.without.net);
    shortcut(w, c); adviceOf(w, c); gapOf(w, c);
    expect(JSON.stringify(w)).toBe(before);
    expect(whatIf(w, c, { t: 'demolish', lot: LOTS + 5 })).toBeNull();
  });
  it('la Gran Vela dice paso a paso qué falta, y el consejo la construye cuando alcanza', () => {
    const w = at(5, 30), c = you(w), ok = (): string => candleSteps(w, c).filter((s) => s.ok).map((s) => s.id).join();
    expect(candleSteps(w, c).map((s) => s.id)).toEqual(['era', 'money', 'material', 'energy', 'work', 'lit']);
    c.era = 1; expect(ok()).not.toContain('era'); expect(adviceOf(w, c).some((a) => a.key === 'vela')).toBe(false);
    w.mode = 'partida'; c.era = 4; c.money = 300; expect(adviceOf(w, c).find((a) => a.key === 'vela')).toMatchObject({ title: 'Ahorra para la Gran Vela' });
    c.money = 99999; c.stock.material = 10; expect(candleSteps(w, c)[2]).toMatchObject({ ok: true, says: '10 de 520. Lo demás se compra' }); c.stock.material = 9999; c.rep.flow.energy.made = c.rep.flow.energy.need + 200; expect(ok()).toBe('era,money,material,energy');
    const a = adviceOf(w, c).find((x) => x.key === 'vela')!; expect(a.cmd).toMatchObject({ t: 'build', id: 'vela' }); expect(act(w, 0, a.cmd!).ok).toBe(true);
    c.money = 0; c.stock.material = 0; expect(ok()).toContain('era,money,material'); expect(candleSteps(w, c)[4]!.have).toBeLessThan(8);
    const v = c.buildings.find((b) => b.kind === 'vela')!; v.work = 0; v.lit = true; c.candle = 5; expect(ok()).toBe('era,money,material,energy,work'); expect(candleSteps(w, c)[5]!.says).toBe('5 de 12 meses');
    w.mode = 'rondas'; expect(adviceOf(w, c).some((x) => x.key === 'vela')).toBe(false);
  });
  it('en Sin final, la Gran Vela no acaba la partida: cada doce meses prendida da su premio y vuelve a contar', () => {
    const w = at(5, 30), c = you(w); w.mode = 'infinito'; w.over = null; c.era = 4; c.money = 300; expect(adviceOf(w, c).find((a) => a.key === 'vela')!.why).toContain('Cada doce meses prendida');
    c.money = 99999; c.stock.material = 9999; c.rep.flow.energy.made = c.rep.flow.energy.need + 200; expect(act(w, 0, adviceOf(w, c).find((x) => x.key === 'vela')!.cmd!).ok).toBe(true);
    for (const n of [1, 2]) { c.candle = 12; c.influence = 20; for (const b of BLOCS) c.blocs[b] = 50; c.buildings.find((b) => b.kind === 'vela')!.work = 99999; months(w, 1); expect([w.over, c.candle, c.told.velas]).toEqual([null, 0, n]); expect(c.influence).toBeGreaterThanOrEqual(50); }
    expect(w.news.some((q) => q.title.includes('cumple 2 años'))).toBe(true);
  });
  it('un consejo rechazado no se repite enseguida', () => {
    const w = at(5, 40), c = you(w), a = pickAdvice(w, c)!;
    markAdvice(w, c, a, REST.refused);
    expect(pickAdvice(w, c)?.key).not.toBe(a.key);
  });
  it('hacer caso ayuda a una ciudad mediana', () => {
    const cap = (x: World): void => { if (monthOf(x) >= 70) x.over = { winner: 0, how: 'indice', month: 70 }; };
    const obey = (x: World): void => { const c = you(x), a = pickAdvice(x, c); if (a) { act(x, 0, a.cmd!); markAdvice(x, c, a, REST.said); } };
    let alone = 0, heard = 0;
    for (const s of [2, 3, 4]) { const a = play(s, 'normal', 0.3, cap, undefined, 'infinito'), b = play(s, 'normal', 0.3, cap, obey, 'infinito'); alone += indexOf(a, you(a)); heard += indexOf(b, you(b)); }
    expect(heard).toBeGreaterThan(alone);
  });
});

describe('APAGÓN: las ciudades del tutorial', () => {
  const ready = (n: number): World => { const g = growLesson(n, step); for (;;) { const r = g.next(); if (r.done) return r.value; } };
  it('cada capítulo arranca en la etapa que enseña, siempre igual y sin nada pendiente', () => {
    const all = Array.from({ length: LESSONS }, (_, i) => ready(i + 1));
    expect(all.map((w) => you(w).era)).toEqual([1, 1, 2, 2, 3]);
    for (const w of all) { expect(w.over).toBeNull(); expect(w.pending).toBeNull(); expect(w.clashes ?? []).toHaveLength(0); expect(you(w).needsDoctrine).toBeNull(); expect(you(w).eraWork).toBe(0); expect(you(w).confidence).toBeGreaterThan(40); }
    expect(monthOf(all[1]!)).toBeLessThan(30); expect(all[3]!.cities.every((c) => c.era >= 2)).toBe(true);
    expect(eraNeeds(you(all[1]!)).filter((n) => n.label === 'Tipos de edificio' || n.label === 'Habitantes').every((n) => n.ok)).toBe(true);
    expect(JSON.stringify(ready(4))).toBe(JSON.stringify(all[3]));
  }, 60_000);
  it('siempre deja con qué hacer la obra del paso', () => { const w = ready(4), c = you(w); c.money = 0; c.stock.material = 0; fundLesson(c, 300, 60); expect(busy(c)).toBeLessThan(crews(c)); expect(c.money).toBeGreaterThan(300); expect(c.stock.material).toBeGreaterThan(60); }, 30_000);
});
