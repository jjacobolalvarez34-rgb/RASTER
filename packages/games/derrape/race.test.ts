import { describe, expect, it } from 'vitest';
import { CARS } from './cars.ts';
import { FACTORY, tuned } from './setup.ts';
import { hitCars, hitSolid, tickFallen } from './crash.ts';
import { MAPS } from './maps.ts';
import { axes, brakeOrDrift, DT, easeSteer, newCar, noInput, putCar, RED, rideHeight, stepCar, type Car } from './physics.ts';
import { autopilot, LEVELS, newRace, rank, tickRace, type Race } from './race.ts';
import { DAYS } from './career.ts';
import { carOpen, judge, newProgress, open, PASS, reach, readProgress, STORY } from './story.ts';
import { buildTrack, type Prop } from './track.ts';

const FLAT = { ...MAPS[3]!, plan: 's2400', parts: [], hills: 0, bumps: 0, props: [], half: 30, limit: 200, land: { amp: 0, size: 100, wall: 0, at: 30, rise: 60 } };
const roll = (c: Car, v: number): void => { c.vz = v; c.speed = v; for (const w of c.wheels) w.spin = v / c.spec.wheel; };

describe('DAKART: física del carro', () => {
  const road = buildTrack({ ...FLAT, road: 'asfalto' }), snow = buildTrack({ ...FLAT, road: 'nieve' });
  it.each(CARS.map((c) => [c.name, c] as const))('%s: quieto no se mueve, acelera, frena y gira como un carro', (_n, spec) => {
    const i = noInput(), c = newCar(spec, road, 20, 0);
    for (let k = 0; k < 240; k++) stepCar(c, i, road);
    expect(Math.hypot(c.vx, c.vy, c.vz)).toBeLessThan(0.05);
    expect(Math.abs(c.y - road.y[c.i]! - rideHeight(spec))).toBeLessThan(0.06);
    i.gas = 1;
    let t = 0;
    while (c.speed < 27.8 && t < 20) { stepCar(c, i, road); t += DT; }
    expect(t).toBeGreaterThan(2.5);
    expect(t).toBeLessThan(7);
    i.gas = 0; i.brake = 1;
    const from = c.s;
    while (c.speed > 0.5 && t < 40) { stepCar(c, i, road); t += DT; }
    expect(c.s - from).toBeGreaterThan(22);
    expect(c.s - from).toBeLessThan(75);
    // A fondo en curva: agarra cerca de su límite y no se voltea.
    const r = newCar(spec, road, 300, 0), j = { ...noInput(), steer: 1 };
    roll(r, 20);
    let yaw = 0;
    for (let k = 0; k < 240; k++) { j.gas = r.speed < 20 ? 0.8 : 0.1; stepCar(r, j, road); if (k >= 120) yaw += r.wy / 120; }
    expect(yaw * 20 / 9.81).toBeGreaterThan(0.6);
    expect(1 - 2 * (r.qx * r.qx + r.qz * r.qz)).toBeGreaterThan(0.9);
  });
  it.each(CARS.map((c) => [c.name, c] as const))('%s: gira al tocar, y el derrape se sostiene con curva y gas, no da la vuelta y se cierra al soltar', (_n, spec) => {
    const dirt = buildTrack({ ...FLAT, road: 'grava' }), i = { ...noInput(), gas: 0.6 };
    const way = (c: Car): number => { const m = new Float64Array(9); axes(c, m); return Math.atan2(m[6]!, m[8]!); };
    const a = newCar(spec, dirt, 300, 0);
    roll(a, 25);
    for (let k = 0; k < 120; k++) { i.steer = easeSteer(i.steer, 1, false, DT); stepCar(a, i, dirt); }
    expect(way(a)).toBeGreaterThan(0.58);
    const c = newCar(spec, dirt, 300, 0), j = { ...noInput(), steer: 1, gas: 1, hand: true };
    roll(c, 25);
    for (let k = 0; k < 240; k++) {
      j.hand = k < 40;
      stepCar(c, j, dirt);
      if (k > 80) { expect(-c.drift).toBeGreaterThan(0.45); expect(-c.drift).toBeLessThan(0.85); }
    }
    expect(Math.atan2(c.vx, c.vz)).toBeGreaterThan(1.4);
    expect(Math.hypot(c.vx, c.vz)).toBeGreaterThan(16);
    j.steer = 0;
    for (let k = 0; k < 120; k++) stepCar(c, j, dirt);
    expect(Math.abs(c.drift)).toBeLessThan(0.1);
  });
  it.each(CARS.map((c) => [c.name, c] as const))('%s: la suspensión cambia el alto, la inclinación y los topes, y ninguna combinación lo voltea', (_n, spec) => {
    const rough = buildTrack({ ...FLAT, road: 'grava', bumps: 0.12 });
    const go = (height: number, hard: number): { ride: number; lean: number; hits: number } => {
      const car = tuned(spec, { ...FACTORY, hF: height * 3, hR: height * 3, sF: hard * 3, sR: hard * 3 }), a = newCar(car, road, 300, 0), i = { ...noInput(), steer: 1 }, m = new Float64Array(9);
      for (let k = 0; k < 180; k++) stepCar(a, noInput(), road);
      const ride = a.y - road.y[a.i]!;
      expect(Math.abs(ride - rideHeight(car))).toBeLessThan(0.06);
      roll(a, 18);
      let lean = 0, hits = 0, up = 1;
      for (let k = 0; k < 180; k++) { i.gas = a.speed < 18 ? 0.8 : 0.1; stepCar(a, i, road); axes(a, m); if (k >= 90) lean += Math.abs(m[1]!) / 90; }
      const b = newCar(car, rough, 300, 0);
      roll(b, 25);
      for (let k = 0; k < 720; k++) { stepCar(b, { ...noInput(), gas: b.speed < 25 ? 1 : 0 }, rough); axes(b, m); up = Math.min(up, m[4]!); for (const w of b.wheels) if (w.comp > car.travel) hits++; }
      expect(up).toBeGreaterThan(0.8);
      return { ride, lean, hits };
    };
    const base = go(0, 0), low = go(-1, 0), high = go(1, 0), soft = go(0, -1), hard = go(0, 1);
    for (const h of [-1, 1] as const) for (const k of [-1, 1] as const) go(h, k);
    expect(high.ride - low.ride).toBeGreaterThan(0.1);
    expect(soft.lean).toBeGreaterThan(base.lean * 1.2);
    expect(hard.lean).toBeLessThan(base.lean * 0.8);
    expect(low.lean).toBeLessThan(high.lean);
    expect(low.hits).toBeGreaterThanOrEqual(high.hits);
    expect(soft.hits).toBeGreaterThanOrEqual(hard.hits);
  });
  it('la suspensión es de quien juega: de fábrica no cambia nada y los rivales no la llevan', () => {
    expect(tuned(CARS[0]!, FACTORY)).toBe(CARS[0]);
    const r = newRace({ map: MAPS[0]!.id, car: 'colibri', level: 'normal', seed: 1, tune: { ...FACTORY, hF: 3, hR: 3, sF: -2 } });
    expect(r.racers[0]!.car.spec.travel).toBeGreaterThan(CARS[0]!.travel);
    expect(r.racers.slice(1).every((a) => CARS.includes(a.car.spec))).toBe(true);
  });
  it.each(CARS.map((c) => [c.name, c] as const))('%s: un solo freno: derecho frena, y girando derrapa', (_n, spec) => {
    const dirt = buildTrack({ ...FLAT, road: 'grava' });
    const go = (steer: number, gas: number): Car => {
      const c = newCar(spec, dirt, 300, 0);
      roll(c, 25);
      for (let k = 0; k < 90; k++) { const i = { ...noInput(), steer, gas, brake: 1 }; brakeOrDrift(c, i); stepCar(c, i, dirt); }
      return c;
    };
    const straight = go(0, 0), soft = go(0.3, 0), left = go(1, 1), right = go(-1, 1);
    expect(straight.speed).toBeLessThan(20);
    expect(straight.slide).toBe(0);
    expect(soft.slide).toBe(0);
    expect(left.slide).toBeGreaterThan(0.9);
    expect(right.slide).toBeLessThan(-0.9);
    expect(Math.abs(left.drift)).toBeGreaterThan(0.35);
    expect(Math.hypot(left.vx, left.vz)).toBeGreaterThan(straight.speed + 3);
  });
  it.each(CARS.map((c) => [c.name, c] as const))('%s: el nitro sostiene el derrape, con o sin acelerador, y empuja', (_n, spec) => {
    const dirt = buildTrack({ ...FLAT, road: 'grava' });
    for (const gas of [0, 1]) {
      const c = newCar(spec, dirt, 300, 0), j = { ...noInput(), steer: 1, gas: 1, hand: true };
      roll(c, 25);
      let before = 0;
      for (let k = 0; k < 270; k++) {
        j.hand = k < 40;
        if (k === 60) { j.gas = gas; j.nitro = true; before = Math.hypot(c.vx, c.vz); }
        stepCar(c, j, dirt);
        if (k > 90) { expect(-c.drift).toBeGreaterThan(0.45); expect(-c.drift).toBeLessThan(0.85); }
      }
      expect(Math.hypot(c.vx, c.vz)).toBeGreaterThan(before);
    }
  });
  it('cambios a mano: no sube solo, topa en rojo, sube y baja al pedirlo y no baja si se pasaría de vueltas', () => {
    const c = newCar(CARS[0]!, road, 50, 0), i = { ...noInput(), gas: 1 };
    c.manual = true;
    for (let k = 0; k < 600; k++) stepCar(c, i, road);
    expect(c.gear).toBe(1);
    expect(c.rpm).toBeGreaterThan(RED);
    const stuck = c.speed;
    c.ask = 1;
    for (let k = 0; k < 240; k++) stepCar(c, i, road);
    expect(c.gear).toBe(2);
    expect(c.speed).toBeGreaterThan(stuck + 3);
    c.ask = -1;
    stepCar(c, i, road);
    expect(c.gear).toBe(2);
    i.gas = 0; i.brake = 1;
    while (c.speed > stuck * 0.6) stepCar(c, i, road);
    c.ask = -1;
    stepCar(c, i, road);
    expect(c.gear).toBe(1);
  });
  it('en nieve frena más largo que en asfalto', () => {
    const run = (t: typeof road): number => {
      const c = newCar(CARS[0]!, t, 200, 0), i = { ...noInput(), brake: 1 };
      roll(c, 25);
      const s = c.s;
      for (let k = 0; k < 1500 && c.speed > 0.5; k++) stepCar(c, i, t);
      return c.s - s;
    };
    expect(run(snow)).toBeGreaterThan(run(road) * 1.4);
  });
  it('el freno de mano saca la cola y soltando se recupera', () => {
    const c = newCar(CARS[0]!, road, 300, 0), i = { ...noInput(), steer: 1, hand: true, gas: 0.6 };
    roll(c, 22);
    let most = 0;
    for (let k = 0; k < 90; k++) { stepCar(c, i, road); most = Math.max(most, Math.abs(c.drift)); }
    expect(most).toBeGreaterThan(0.35);
    Object.assign(i, { steer: 0, hand: false, gas: 1 });
    for (let k = 0; k < 240; k++) stepCar(c, i, road);
    expect(Math.abs(c.drift)).toBeLessThan(0.12);
    expect(c.speed).toBeGreaterThan(12);
  });
});

function drive(map: string, seed: number, o: { rivals?: number; hazards?: boolean; car?: string; seconds?: number } = {}): { r: Race; backs: number; bad: boolean } {
  const r = newRace({ map, car: o.car ?? 'colibri', level: 'normal', seed, rivals: o.rivals });
  if (o.hazards === false) r.hazards.length = 0;
  let backs = 0, bad = false, inp = autopilot(r, 0.95);
  for (let k = 0; !r.over && r.time < (o.seconds ?? 220); k++) {
    if (k % 4 === 0) inp = autopilot(r, 0.95);
    tickRace(r, inp, 1 / 60);
    for (const e of r.events) if (e.type === 'vuelve' && e.who === 0) backs++;
    r.events.length = 0;
    if (!Number.isFinite(r.racers[0]!.car.x + r.racers[0]!.car.vy)) { bad = true; break; }
  }
  return { r, backs, bad };
}

describe('DAKART: carreras', () => {
  it.each(MAPS.map((m) => [m.name, m.id] as const))('%s se puede correr entera sin salirse', (_n, id) => {
    const { r, backs, bad } = drive(id, 5, { rivals: 0, hazards: false });
    expect(bad).toBe(false);
    expect(r.over).toBe(true);
    expect(r.time).toBeGreaterThan(70);
    expect(r.time).toBeLessThan(150);
    expect(backs).toBeLessThanOrEqual(1);
  }, 40_000);
  it('los rivales van más rápido en cada nivel, y desde Normal derrapan', () => {
    const lap = (level: 'facil' | 'normal' | 'dificil'): { time: number; slid: number } => {
      const r = newRace({ map: 'costa', car: 'colibri', level, seed: 5, rivals: 0 });
      r.hazards.length = 0;
      let slid = 0;
      while (!r.over && r.time < 200) { tickRace(r, autopilot(r, LEVELS[level].skill), 1 / 60); if (r.racers[0]!.car.slide) slid += 1 / 60; r.events.length = 0; }
      expect(r.over).toBe(true);
      expect(r.racers[0]!.health).toBeGreaterThan(50);
      return { time: r.time, slid };
    };
    const a = lap('facil'), b = lap('normal'), c = lap('dificil');
    expect(b.time).toBeLessThan(a.time - 5);
    expect(c.time).toBeLessThan(b.time - 5);
    expect(a.slid).toBe(0);
    expect(b.slid).toBeGreaterThan(3);
    expect(c.slid).toBeGreaterThan(8);
  }, 40_000);
  it('con rivales y peligros todos avanzan y la meta da un puesto', () => {
    const { r, bad } = drive('ciudad', 9);
    expect(bad).toBe(false);
    expect(r.over).toBe(true);
    expect(r.place).toBeGreaterThanOrEqual(1);
    expect(r.place).toBeLessThanOrEqual(8);
    // Quien queda inutilizable ya no avanza; los demás no se quedan atascados.
    expect(r.time).toBeGreaterThan(20);
    expect(Math.min(...r.racers.filter((a) => !a.out).map((a) => a.car.s))).toBeGreaterThan(Math.max(...r.racers.map((a) => a.car.s)) * 0.6);
  }, 40_000);
  it('un rival que forcejea sin avanzar vuelve a la vía a los diez segundos, y uno que avanza no', () => {
    const r = newRace({ map: 'costa', car: 'colibri', level: 'normal', seed: 5, rivals: 2 }), a = r.racers[1]!, back: number[] = [];
    r.time = 5;
    const { x, y, z, s } = a.car;
    // Se mueve un poco en cada paso, como contra una carpa: nunca está del todo quieto.
    for (let k = 0; k < 11 / DT && !back.includes(1); k++) { a.car.x = x; a.car.y = y; a.car.z = z; a.car.s = s; a.car.speed = 2; a.car.vx = 1.5; tickRace(r, noInput(), DT); for (const e of r.events) if (e.type === 'vuelve') back.push(e.who); r.events.length = 0; }
    expect(back).toContain(1);
    expect(back).not.toContain(2);
  });
  it('misma semilla, misma carrera; otra semilla, otros peligros', () => {
    const a = drive('canon', 3, { seconds: 25 }).r;
    drive('selva', 5, { seconds: 9 });
    const b = drive('canon', 3, { seconds: 25 }).r;
    expect(a.racers.map((v) => v.car.s)).toEqual(b.racers.map((v) => v.car.s));
    const c = newRace({ map: 'canon', car: 'colibri', level: 'normal', seed: 4 });
    expect(c.hazards.map((h) => Math.round(h.s))).not.toEqual(a.hazards.map((h) => Math.round(h.s)));
  }, 40_000);
  it('quedarse quieto donde algo persigue termina en que lo alcanza', () => {
    const r = newRace({ map: 'nieve', car: 'mula', level: 'normal', seed: 1 }), seen: string[] = [];
    for (let k = 0; k < 60 * 25; k++) { tickRace(r, noInput(), 1 / 60); for (const e of r.events) seen.push(e.type); r.events.length = 0; }
    expect(seen).toContain('alcanza');
  }, 40_000);
});

describe('DAKART: golpes y caja', () => {
  const flat = buildTrack({ ...FLAT, road: 'asfalto' });
  const pole = (kind: 'farol' | 'pilar'): Prop => ({ kind, x: 0, y: 0, z: 0, s: 0, d: 0, size: 1, rot: 0, r: 0.25, tint: 0 });
  it('un farol se parte y cae; un pilar de roca detiene el carro en seco', () => {
    for (const kind of ['farol', 'pilar'] as const) {
      const c = newCar(CARS[0]!, flat, 300, 0);
      roll(c, 25);
      const f = hitSolid(c, pole(kind), 0, 1, 0, -1, 0.8);
      if (kind === 'pilar') { expect(f).toBeNull(); expect(c.vz).toBeLessThan(1); expect(c.hit).toBeGreaterThan(20); continue; }
      expect(c.vz).toBeGreaterThan(20);
      for (let k = 0; k < 720; k++) tickFallen(f!, flat, DT);
      expect(Math.abs(f!.uy)).toBeLessThan(0.3);
    }
  });
  it('de frente la trompa se clava, y a quien embisten por detrás le levantan la cola', () => {
    const c = newCar(CARS[0]!, flat, 300, 0);
    roll(c, 20);
    hitSolid(c, pole('pilar'), 0, 1, 0, -1, 0.8);
    expect(c.wx).toBeGreaterThan(0.5);
    const a = newCar(CARS.find((v) => v.id === 'cometa')!, flat, 300, 0), b = newCar(CARS[1]!, flat, 304, 0);
    roll(a, 32); roll(b, 18);
    expect(hitCars(a, b, [0, 2], [0, -2.2], 0, 1, 1, -1)).toBeCloseTo(14, 5);
    expect(b.vz).toBeGreaterThan(20);
    expect(b.vy).toBeGreaterThan(0.5);
    expect(b.wx).toBeGreaterThan(0.5);
  });
  it('los golpes abollan, dañan y al final dejan el carro fuera para siempre', () => {
    const r = newRace({ map: 'sal', car: 'colibri', level: 'normal', seed: 2 }), a = r.racers[1]!, seen: string[] = [];
    r.hazards.length = 0; r.chaser = null; r.time = 1;
    for (let n = 0; n < 12 && !a.out; n++) {
      const c = a.car;
      a.sore = [-9, 0];
      r.racers[0]!.car.vx = 0;
      r.broken.clear();
      putCar(c, r.track, 400, r.track.map.half + 4, 0);
      const p = { ...pole('pilar'), s: c.s, d: c.d, x: c.x + 1.4, y: c.y - 0.5, z: c.z, r: 0.6 };
      r.track.solids[Math.floor(c.s / 16)]!.push(p);
      c.vx = 26;
      tickRace(r, noInput(), DT);
      r.track.solids[Math.floor(p.s / 16)]!.pop();
      for (const e of r.events) seen.push(e.type);
      r.events.length = 0;
    }
    expect(a.dents.some((v, k) => k % 4 === 3 && v > 0.1)).toBe(true);
    expect(a.out).toBeGreaterThan(0);
    expect(seen).toContain('fuera');
    for (let k = 0; k < 600; k++) tickRace(r, noInput(), 1 / 60);
    expect(a.health).toBe(0);
    expect(Math.hypot(a.car.vx, a.car.vz)).toBeLessThan(3);
    expect(rank(r, 1)).toBe(r.racers.length);
  }, 30_000);
  it.each(CARS.map((c) => [c.name, c] as const))('%s: la caja automática sube hasta sexta sin quedarse pegada al tope ni arrepentirse', (_n, spec) => {
    const c = newCar(spec, flat, 20, 0), i = { ...noInput(), gas: 1 };
    let stuck = 0, last = 1;
    for (let k = 0; k < 120 * 16; k++) { stepCar(c, i, flat); if (c.rpm > 7150 && c.gear < 6) stuck++; expect(c.gear).toBeGreaterThanOrEqual(last); last = c.gear; }
    expect(last).toBeGreaterThanOrEqual(5);
    expect(stuck / 120).toBeLessThan(1.2);
    i.gas = 0; i.brake = 1;
    while (c.speed > 6) stepCar(c, i, flat);
    expect(c.gear).toBeLessThanOrEqual(2);
  });
});

describe('DAKART: historia', () => {
  it('pasa por los nueve mapas y cada carro se gana en uno que existe', () => {
    expect(STORY.map((c) => c.map)).toEqual(MAPS.map((m) => m.id));
    for (const c of CARS) if (c.after) expect(MAPS.some((m) => m.id === c.after)).toBe(true);
  });
  it('todos empiezan con el Colibrí, y cada etapa del rally entrega un carro distinto', () => {
    const p = newProgress();
    expect(CARS.filter((c) => carOpen(p, c.id)).map((c) => c.id)).toEqual(['colibri']);
    const won = Array.from({ length: DAYS }, (_, i) => reach(p, i + 1));
    expect(new Set(won).size).toBe(DAYS);
    expect(won).not.toContain(null);
    expect(CARS.every((c) => carOpen(p, c.id))).toBe(true);
    expect(reach(p, 1)).toBeNull();
    expect(readProgress(JSON.stringify(p)).days).toBe(DAYS);
    expect(readProgress('{"days":-3}').days).toBe(0);
  });
  it('se avanza al llegar entre los primeros, y ganar un mapa entrega su carro', () => {
    const p = newProgress(), r = newRace({ map: 'canon', car: 'colibri', level: 'normal', seed: 1 });
    expect(open(p)).toBe(0);
    r.place = PASS.normal + 1;
    expect(judge(p, r).pass).toBe(false);
    expect(carOpen(p, 'avispa')).toBe(false);
    r.place = 1;
    expect(judge(p, r)).toMatchObject({ pass: true, won: true, car: 'Avispa' });
    expect(carOpen(p, 'avispa')).toBe(true);
    p.stars.bosque = 1;
    expect(open(p)).toBe(2);
  });
  it('lo guardado se revisa: basura fuera, lo bueno se queda', () => {
    expect(readProgress('no es json')).toEqual(newProgress());
    const p = readProgress(JSON.stringify({ stars: { bosque: 2, canon: 99, otro: 1 }, best: { bosque: 0 }, times: { bosque: 88.5 } }));
    expect(p.stars).toEqual({ bosque: 2 });
    expect(p.best).toEqual({});
    expect(p.times).toEqual({ bosque: 88.5 });
  });
});

describe('DAKART: la salida', () => {
  it.each([undefined, -3.4])('cuenta 3, 2, 1 y ya, una vez cada uno y a un segundo exacto', (from) => {
    const r = newRace({ map: 'costa', car: CARS[0]!.id, level: 'normal', seed: 7, paint: 0, rivals: 0 }), seen: [number, number][] = [];
    if (from) r.time = from;
    for (let k = 0; k < 60 / DT && r.time < 1; k++) {
      tickRace(r, noInput(), DT);
      for (const e of r.events.splice(0)) if (e.type === 'cuenta') seen.push([e.n, r.time]);
    }
    expect(seen.map((x) => x[0])).toEqual([3, 2, 1, 0]);
    for (const [n, t] of seen) expect(Math.abs(t + n)).toBeLessThan(0.03);
  });
});
