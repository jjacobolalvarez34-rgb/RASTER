import { describe, expect, it } from 'vitest';
import { DT } from './physics.ts';
import { arrive, back, dress, drop, newRace, reach, tickRace, autopilot, type Race } from './race.ts';
import { newCareer } from './career.ts';
import { stageOf, taleOf } from './rally.ts';
import { Player, Reel } from './replay.ts';
import { BOT, N, pack, RATE } from './wire.ts';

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
  it('la cámara lenta pasa por los mismos estados, y se sabe por dónde iba cada carro', () => {
    const { reel } = film('sal', 14), a = new Player(reel), b = new Player(reel);
    a.jump(6); b.jump(6);
    a.run(3);
    for (let t = 6; t < 9 - 1e-9; t += 1 / 240) b.to(t);
    b.to(9);
    expect(state(b.race)).toEqual(state(a.race));
    const c = b.race.racers[1]!.car, p = reel.where(1, 9)!;
    expect(Math.hypot(c.x - p[0], c.y - p[1], c.z - p[2])).toBeLessThan(0.6);
    expect(reel.where(99, 3)).toBeNull();
  }, 30_000);
  it('una etapa del rally, con su guion, también se repite igual desde la mitad', () => {
    const c = newCareer('colibri'), s = stageOf(c)!, r = newRace({ map: s.map, car: 'colibri', level: 'normal', seed: 3, rivals: 5, tale: taleOf(c), rules: true }), reel = new Reel(r);
    // Alguien va a quedar varado: esa lista también hay que copiarla.
    r.tale!.stuck.set(r.racers[2]!.name, { until: 0, secs: 9, at: 0 });
    for (let t = 0; t < 34; t += 1 / 60) { const i = autopilot(r, 1); reel.before(i); tickRace(r, i, 1 / 60); reel.after(); r.events.length = 0; }
    const b = new Player(reel);
    b.jump(24); b.jump(3);
    b.jump(reel.seconds);
    while (!b.end) b.step();
    expect(b.race.tale!.stuck).not.toBe(r.tale!.stuck);
    expect(state(b.race)).toEqual(state(r));
    expect([...b.race.tale!.flags]).toEqual([...r.tale!.flags]);
  }, 60_000);

  it('con amigos sale igual: lo que llegó de la red vuelve a llegar en el mismo paso', () => {
    const crew = [1, 2, 3].map((id) => ({ id, name: `P${id}`, car: ['colibri', 'toro', 'lince'][id - 1]!, paint: id })), make = (me: number): Race => newRace({ map: 'bosque', car: crew[me - 1]!.car, level: 'normal', seed: 9, crew, me, rules: true });
    const all = [make(1), make(2), make(3)], [r, beto, caro] = all as [Race, Race, Race], reel = new Reel(r), mail: { at: number; v: Float32Array }[] = [], seen: string[] = [], events: string[] = [];
    const at = (n: number): number => Math.round(n * 60);
    for (let i = 0; i < at(40); i++) {
      // Los mensajes llegan tarde, disparejos y a veces en desorden.
      for (let k = 0; k < mail.length; k++) if (mail[k]!.at <= i) { reel.hear(mail[k]!.v); mail.splice(k--, 1); }
      if (i === at(12)) reel.tell((q) => dress(q, 2, Array.from(q.racers[1]!.dents, () => 0.2), Array.from(q.racers[1]!.parts, () => 0.3)));
      if (i === at(15)) { back(r, 0); reel.rescued(); }
      if (i === at(18)) reel.tell((q) => { q.time += 0.6; });
      if (i === at(20)) reel.tell((q) => { q.racers[2]!.fine = 10; });
      if (i === at(26)) reel.tell((q) => drop(q, 2, true));
      if (i === at(33)) reel.tell((q) => arrive(q, 3, 33));
      const dt = [1 / 60, 1 / 60 + DT / 3, 1 / 60 - DT / 3][i % 3]!, inp = { ...autopilot(r, 1) };
      reel.before(inp); tickRace(r, inp, dt); reel.after();
      for (const e of r.events.splice(0)) events.push(JSON.stringify(e));
      for (const [n, q] of [[2, beto], [3, caro]] as const) {
        tickRace(q, autopilot(q, 0.9), 1 / 60); q.events.length = 0;
        if (i % Math.round(60 / RATE) === n) { const v = pack(q.racers[0]!, q.time, reach(q, q.racers[0]!.car)); v[N.id] = n; mail.push({ at: i + 3 + ((i * 7) % 9), v }); }
      }
    }
    expect(reel.what.filter((w) => typeof w === 'number').length).toBeGreaterThan(900);
    const p = new Player(reel), b = new Player(reel);
    while (!p.end) for (const e of p.run(1 / 30)) seen.push(JSON.stringify(e));
    expect(state(p.race)).toEqual(state(r));
    expect(p.race.racers.map((a) => [a.fine, a.finish, a.out])).toEqual(r.racers.map((a) => [a.fine, a.finish, a.out]));
    expect(seen).toEqual(events);
    // Al que quedó fuera le mandan el equipo, a la misma hora en la carrera y en la repetición.
    expect(r.racers[1]!.haul).toBeGreaterThan(24.5);
    expect(p.race.racers[1]!.haul).toBe(r.racers[1]!.haul);
    // Y saltando, con las copias de la mitad: ni se pierde ni se repite nada de lo que llegó.
    b.jump(31); b.jump(9.99); b.jump(10.01); b.jump(25); b.run(99);
    expect(state(b.race)).toEqual(state(r));
  }, 90_000);

  it('en campo abierto, y llevando los carros de la máquina, también', () => {
    const crew = [{ id: 1, name: 'Ana', car: 'colibri', paint: 0 }, { id: 2, name: 'Beto', car: 'toro', paint: 3 }, { id: BOT, name: 'Zoe', car: 'lince', paint: 5 }];
    const make = (me: number): Race => newRace({ map: 'travesia', car: crew[me - 1]!.car, level: 'normal', seed: 5, crew, me, drive: me === 1, rules: true }), r = make(1), beto = make(2), reel = new Reel(r);
    for (let i = 0; i < 60 * 24; i++) {
      const inp = { ...autopilot(r, 1) };
      reel.before(inp); tickRace(r, inp, 1 / 60); reel.after(); r.events.length = 0;
      tickRace(beto, autopilot(beto, 0.9), 1 / 60); beto.events.length = 0;
      if (i % 4 === 0) { const v = pack(beto.racers[0]!, beto.time, reach(beto, beto.racers[0]!.car, beto.trek?.next)); v[N.id] = 2; reel.hear(v); }
    }
    expect(r.racers.find((a) => a.id === BOT)!.brain).toBeTruthy();
    const p = new Player(reel);
    p.jump(18); p.jump(6); p.run(99);
    expect(state(p.race)).toEqual(state(r));
    expect(p.race.trek).toEqual(r.trek);
  }, 90_000);
});
