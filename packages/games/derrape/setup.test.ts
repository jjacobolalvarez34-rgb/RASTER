import { describe, expect, it } from 'vitest';
import { CARS, carById } from './cars.ts';
import { MAPS, type Surface } from './maps.ts';
import { DT, newCar, noInput, rideHeight, stepCar } from './physics.ts';
import { STAGES } from './rally.ts';
import { ADVICE, FACTORY, READY, readTune, readyOf, sameTune, TIRES, tuned, type Preset, type Tune } from './setup.ts';
import { buildTrack } from './track.ts';
import { TREKS } from './trek.ts';

const flat = (road: Surface) => buildTrack({ ...MAPS[3]!, road, plan: 's1200', parts: [], hills: 0, bumps: 0, props: [], half: 30, limit: 200, land: { amp: 0, size: 100, wall: 0, at: 30, rise: 60 } });
/** Banco: segundos de 0 a 80 km/h, metros para frenar y fuerza en curva a 65 km/h. */
function bench(id: string, tune: Tune, t: ReturnType<typeof flat>): { go: number; stop: number; turn: number } {
  const sp = tuned(carById(id), tune), a = newCar(sp, t, 20, 0), i = { ...noInput(), gas: 1 };
  let go = 0, turn = 0;
  while (a.speed < 22 && go < 30) { stepCar(a, i, t); go += DT; }
  const x = a.x, z = a.z; i.gas = 0; i.brake = 1;
  for (let k = 0; k < 1500 && a.speed > 0.8; k++) stepCar(a, i, t);
  const b = newCar(sp, t, 60, 0), h = Math.atan2(2 * (b.qx * b.qz + b.qw * b.qy), 1 - 2 * (b.qx ** 2 + b.qy ** 2)), j = { ...noInput(), steer: 1 };
  b.vx = Math.sin(h) * 18; b.vz = Math.cos(h) * 18;
  for (const w of b.wheels) w.spin = 18 / sp.wheel;
  for (let k = 0; k < 180; k++) { j.gas = b.speed < 18 ? 0.6 : 0; const vx = b.vx, vz = b.vz; stepCar(b, j, t); if (k >= 60) turn += Math.hypot(b.vx - vx, b.vz - vz) / DT / 9.81 / 120; }
  return { go, stop: Math.hypot(a.x - x, a.z - z), turn };
}

describe('DAKART: puesta a punto', () => {
  it.each([['desierto', 'arena'], ['desierto', 'grava'], ['barro', 'barro'], ['nieve', 'nieve'], ['asfalto', 'asfalto']] as [Preset, Surface][])('%s es mejor que de fábrica en %s: arranca, frena y dobla más', (k, road) => {
    const t = flat(road);
    for (const id of ['colibri', 'avispa', 'toro']) {
      const was = bench(id, FACTORY, t), now = bench(id, READY[k].tune, t);
      expect(now.go).toBeLessThan(was.go); expect(now.stop).toBeLessThan(was.stop); expect(now.turn).toBeGreaterThan(was.turn);
    }
  });
  it('lo que gana en un piso lo pierde en otro', () => {
    for (const [k, road] of [['asfalto', 'barro'], ['barro', 'asfalto'], ['nieve', 'asfalto'], ['desierto', 'asfalto']] as [Preset, Surface][]) {
      const t = flat(road);
      expect(bench('colibri', READY[k].tune, t).turn).toBeLessThan(bench('colibri', FACTORY, t).turn);
    }
    for (const t of Object.values(TIRES)) if (t !== TIRES.mixta) { const v = Object.values(t.grip); expect(Math.max(...v)).toBeGreaterThan(1); expect(Math.min(...v)).toBeLessThan(1); }
  });
  it('cada carro queda quieto a la altura que dice, con la trompa más alta si así se pide, y nada lo voltea', () => {
    const t = flat('grava');
    for (const spec of CARS) for (const extra of [{}, { hF: 3, hR: -3 }, { hF: -3, hR: 3 }, { sF: -3, sR: 3, dF: 3, dR: -3, bF: 3, bR: -3 }, { size: 1, press: -3, gear: 3, lock: 3, split: -3, bias: -3 }] as Partial<Tune>[]) {
      const sp = tuned(spec, { ...FACTORY, ...extra }), c = newCar(sp, t, 40, 0), i = noInput();
      for (let k = 0; k < 360; k++) stepCar(c, i, t);
      expect(Math.abs(c.y - t.y[c.i]! - rideHeight(sp))).toBeLessThan(0.05);
      expect(Math.hypot(c.vx, c.vy, c.vz)).toBeLessThan(0.05);
      const nose = 2 * (c.qw * c.qx - c.qy * c.qz) * -1;
      if (extra.hF && extra.hR) expect(Math.sign(nose)).toBe(Math.sign(extra.hF - extra.hR));
      let up = 1;
      for (let k = 0; k < 720; k++) { i.gas = 1; i.steer = Math.sin(k / 60); stepCar(c, i, t); up = Math.min(up, 1 - 2 * (c.qx ** 2 + c.qz ** 2)); }
      expect(up).toBeGreaterThan(0.8); expect(c.speed).toBeGreaterThan(5);
    }
    // Quince carros con seis ajustes: en un equipo lento toma más de los cinco segundos de costumbre.
  }, 30_000);
  it('hay un consejo para cada mapa y cada etapa', () => {
    for (const id of [...MAPS, ...TREKS].map((m) => m.id).concat(STAGES.map((s) => s.map))) expect(READY[ADVICE[id]!], id).toBeTruthy();
  });
  it('se guarda y se lee igual, entiende el ajuste de antes y bota lo que no vale', () => {
    for (const k of Object.keys(READY) as Preset[]) { expect(sameTune(readTune(JSON.parse(JSON.stringify(READY[k].tune))), READY[k].tune)).toBe(true); expect(readyOf(READY[k].tune)).toBe(k); expect(readyOf({ ...READY[k].tune, wing: 3 })).toBe(k); }
    expect(readTune({ height: 1, hard: -1 })).toMatchObject({ hF: 3, hR: 3, sF: -3, sR: -3 });
    expect(readTune({ tire: 'oro', hF: 99, press: 1.5, wing: 8, size: 'x' })).toEqual(FACTORY);
    expect(readTune(null)).toEqual(FACTORY);
    expect(readyOf({ ...FACTORY, bR: 2 })).toBeNull();
  });
});
