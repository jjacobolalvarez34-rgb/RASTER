import { describe, expect, it } from 'vitest';
import { DT, noInput, setCar } from './physics.ts';
import { autopilot, hear, newRace, stepRace, type Race, type RaceEvent } from './race.ts';
import { AID, assist, towAt } from './rescue.ts';
import { buildTrek } from './trek.ts';
import { N, pack } from './wire.ts';

const wild = buildTrek('travesia');
/** Deja el carro del jugador sin salud de un golpe. */
function ruin(r: Race): void { const a = r.racers[0]!; a.health = 0.01; a.sore = [-9, 0]; r.events.length = 0; }
/** Corre hasta quedar varado contra algo: se fuerza con un choque de verdad contra el otro carro. */
function strandNow(r: Race): void {
  const a = r.racers[0]!, b = r.racers[1]!;
  ruin(r);
  a.ghost = b.ghost = 0;
  setCar(b.car, a.car.x, a.car.y, a.car.z + 4, 0, 0, 0);
  a.car.vx = 0; a.car.vz = 16;
  for (let i = 0; i < 60 && !a.sos && !a.out; i++) stepRace(r, noInput());
}

describe('DAKART: ayuda para quien queda varado', () => {
  it('solo en la Travesía: queda varado, llega el camión y sigue corriendo; la segunda vez queda fuera', () => {
    const r = newRace({ map: 'travesia', car: 'toro', level: 'normal', seed: 3, rivals: 1, track: wild, rules: true });
    r.time = 20;
    strandNow(r);
    const me = r.racers[0]!, from = r.time;
    expect(me.sos).toBeGreaterThan(0);
    expect([me.out, r.over]).toEqual([0, false]);
    r.help.who = -2;
    let trucks = 0;
    while (me.sos && !me.out && r.time - from < 90) { stepRace(r, noInput()); if (towAt(r)) trucks++; }
    expect(r.events.some((e) => e.type === 'rescate' && e.by === -1)).toBe(true);
    expect(r.time - from).toBeGreaterThan(AID.come);
    expect(r.time - from).toBeLessThan(AID.come + AID.secs + 5);
    expect(trucks).toBeGreaterThan(600);
    expect(me.health).toBe(55);
    for (let i = 0; i < 3 / DT; i++) stepRace(r, noInput());
    strandNow(r);
    expect(me.out).toBeGreaterThan(0);
    expect(r.over).toBe(true);
  }, 60_000);
  it('sin las reglas prendidas, como antes: fuera de una vez', () => {
    const r = newRace({ map: 'travesia', car: 'toro', level: 'normal', seed: 3, rivals: 1, track: wild });
    r.time = 20;
    strandNow(r);
    expect([r.racers[0]!.sos, r.over]).toEqual([0, true]);
  });
  it('un rival noble que viene detrás para, ayuda, sigue corriendo y le devuelven el tiempo', () => {
    let helped = 0, ran = 0;
    for (const seed of [2, 5, 9]) {
      const r = newRace({ map: 'travesia', car: 'halcon', level: 'normal', seed, rivals: 7, track: wild, rules: true });
      while (r.time < 45) { stepRace(r, autopilot(r, 1.02)); r.events.length = 0; }
      const me = r.racers[0]!;
      if (me.out || me.sos) continue;
      ran++;
      // Se vara sin que nadie lo toque: la lava o un porrazo, da igual.
      me.health = 0; me.sos = r.time; r.help.used = true; r.help.tow = { x: 0, z: 0, h: 0, at: r.time + 200, gone: 0 };
      const from = r.time;
      let by = -1;
      while (me.sos && r.time - from < 120) { stepRace(r, noInput()); for (const e of r.events.splice(0)) if (e.type === 'rescate') by = e.by; }
      if (by < 1) continue;
      helped++;
      const b = r.racers[by]!, was = b.car.s;
      expect(b.brain!.rage).toBeLessThanOrEqual(0.5);
      expect(b.fine).toBeLessThan(-10);
      for (let i = 0; i < 15 / DT; i++) stepRace(r, noInput());
      expect(b.car.s).toBeGreaterThan(was + 60);
      expect(assist(r, b)).toBe(false);
    }
    expect(ran).toBeGreaterThan(1);
    expect(helped).toBeGreaterThan(0);
  }, 120_000);
  it('con amigos, parar al lado del varado lo levanta', () => {
    const crew = [{ id: 1, name: 'Ana', car: 'toro', paint: 0 }, { id: 2, name: 'Beto', car: 'toro', paint: 1 }];
    const ana = newRace({ map: 'travesia', car: 'toro', level: 'normal', seed: 3, track: wild, rules: true, crew, me: 1 }), beto = newRace({ map: 'travesia', car: 'toro', level: 'normal', seed: 3, track: wild, rules: true, crew, me: 2 });
    ana.time = beto.time = 20;
    const me = ana.racers[0]!;
    me.health = 0; me.sos = 20; ana.help.used = true; ana.help.until = 110;
    const seen: RaceEvent[] = [];
    for (let i = 0; i < 14 / DT && me.sos; i++) {
      if (i % 8 === 0) for (const [from, to, id] of [[ana, beto, 1], [beto, ana, 2]] as const) { const v = pack(from.racers[0]!, from.time, 1); v[N.id] = id; hear(to, v); }
      stepRace(ana, noInput()); stepRace(beto, noInput());
      seen.push(...ana.events.splice(0), ...beto.events.splice(0));
    }
    expect(seen.some((e) => e.type === 'varado' && e.who === 1)).toBe(true);
    expect(seen.find((e) => e.type === 'rescate')).toMatchObject({ who: 0, by: 1 });
    expect(me.health).toBe(55);
  }, 60_000);
});
