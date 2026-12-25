import { describe, expect, it } from 'vitest';
import { back, newRace, tickRace, autopilot, type Race } from './race.ts';
import { Player, Reel } from './replay.ts';

/** Una carrera con de todo: cuadros disparejos, cambios a mano, nitro y vueltas a la vía. */
function film(map: string, seconds: number): { r: Race; reel: Reel; events: string[] } {
  const r = newRace({ map, car: 'colibri', level: 'dificil', seed: 12, rivals: 5 }), reel = new Reel(r), events: string[] = [];
  for (let i = 0, t = 0; t < seconds; i++) {
    const dt = [0.0167, 0.031, 0.004, 0.0333, 0.002][i % 5]!, inp = { ...autopilot(r, 1) };
    t += dt;
    r.racers[0]!.car.manual = i % 900 > 600;
    if (i % 700 === 650) r.racers[0]!.car.ask = 1;
    if (i % 1100 === 1050) { back(r, 0); reel.rescued(); }
    if (i % 400 < 30) inp.steer = 0.9;
    reel.before(inp); tickRace(r, inp, dt); reel.after();
    for (const e of r.events.splice(0)) events.push(JSON.stringify(e));
  }
  return { r, reel, events };
}
const state = (r: Race): unknown => [r.time, r.place, r.tally, r.broken.size, r.racers.map((a) => [a.car.x, a.car.y, a.car.z, a.car.qw, a.car.rpm, a.health, a.nitro, a.dents.join()])];

describe('La repetición', () => {
  it('sale idéntica a la carrera, con los mismos eventos en el mismo orden', () => {
    const { r, reel, events } = film('bosque', 50), p = new Player(reel), seen: string[] = [];
    while (!p.end) for (const e of p.run(1 / 30)) seen.push(JSON.stringify(e));
    expect(state(p.race)).toEqual(state(r));
    expect(seen).toEqual(events);
    expect(p.seconds).toBeCloseTo(reel.seconds, 6);
  }, 60_000);
  it('se puede saltar a cualquier momento, adelante o atrás, y da lo mismo que verla de corrido', () => {
    const { reel } = film('volcan', 45), a = new Player(reel), b = new Player(reel);
    a.run(33);
    b.jump(41); b.jump(12); b.jump(33);
    expect(state(b.race)).toEqual(state(a.race));
    a.run(5); b.run(5);
    expect(state(b.race)).toEqual(state(a.race));
  }, 60_000);
  it('verla no toca la carrera original, y pedir más allá del final no la daña', () => {
    const { r, reel } = film('sal', 14), was = JSON.stringify(state(r)), p = new Player(reel);
    p.jump(999); p.run(30);
    expect(p.end).toBe(true);
    expect(JSON.stringify(state(r))).toBe(was);
    expect(reel.spots[0]!.length / 3).toBeGreaterThan(14 * 4 - 2);
  }, 30_000);
});
