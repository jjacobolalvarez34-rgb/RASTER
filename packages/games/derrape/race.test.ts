import { describe, expect, it } from 'vitest';
import { CARS } from './cars.ts';
import { MAPS } from './maps.ts';
import { axes, DT, easeSteer, newCar, noInput, rideHeight, stepCar, type Car } from './physics.ts';
import { autopilot, newRace, tickRace, type Race } from './race.ts';
import { carOpen, judge, newProgress, open, PASS, readProgress, STORY } from './story.ts';
import { buildTrack } from './track.ts';

const FLAT = { ...MAPS[3]!, plan: 's2400', parts: [], hills: 0, bumps: 0, props: [], half: 30, limit: 200, land: { amp: 0, size: 100, wall: 0, at: 30, rise: 60 } };
const roll = (c: Car, v: number): void => { c.vz = v; c.speed = v; for (const w of c.wheels) w.spin = v / c.spec.wheel; };

describe('DERRAPE: física del carro', () => {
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

describe('DERRAPE: carreras', () => {
  it.each(MAPS.map((m) => [m.name, m.id] as const))('%s se puede correr entera sin salirse', (_n, id) => {
    const { r, backs, bad } = drive(id, 5, { rivals: 0, hazards: false });
    expect(bad).toBe(false);
    expect(r.over).toBe(true);
    expect(r.time).toBeGreaterThan(70);
    expect(r.time).toBeLessThan(150);
    expect(backs).toBeLessThanOrEqual(1);
  }, 40_000);
  it('con rivales y peligros todos avanzan y la meta da un puesto', () => {
    const { r, bad } = drive('ciudad', 9);
    expect(bad).toBe(false);
    expect(r.over).toBe(true);
    expect(r.place).toBeGreaterThanOrEqual(1);
    expect(r.place).toBeLessThanOrEqual(8);
    expect(Math.min(...r.racers.map((a) => a.car.s))).toBeGreaterThan(r.finishS * 0.6);
  }, 40_000);
  it('misma semilla, misma carrera; otra semilla, otros peligros', () => {
    const a = drive('canon', 3, { seconds: 25 }).r, b = drive('canon', 3, { seconds: 25 }).r;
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

describe('DERRAPE: historia', () => {
  it('pasa por los nueve mapas y cada carro se gana en uno que existe', () => {
    expect(STORY.map((c) => c.map)).toEqual(MAPS.map((m) => m.id));
    for (const c of CARS) if (c.after) expect(MAPS.some((m) => m.id === c.after)).toBe(true);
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
