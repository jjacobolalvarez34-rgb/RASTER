import { beforeAll, describe, expect, it } from 'vitest';
import { DT, noInput, setCar } from './physics.ts';
import { autopilot, newRace, tickRace } from './race.ts';
import { gridHeight, place, STEP, type Track } from './track.ts';
import { buildTrek, TREKS } from './trek.ts';
import { RUNOFF, worldY } from './world.ts';

describe.each(TREKS.map((m) => m.id))('DAKART: campamento de la meta en %s', (id) => {
  let track: Track;
  beforeAll(() => { track = buildTrek(id); }, 120_000);
  const race = (rivals: number): ReturnType<typeof newRace> => newRace({ map: id, car: 'colibri', level: 'normal', seed: 5, rivals, track });
  it('hay carpa y puesto para cada equipo, en seco y sobre piso parejo, después del arco', () => {
    const r = race(7), g = r.arrival!, w = track.world!, sin = Math.sin(g.arch.rot), cos = Math.cos(g.arch.rot);
    expect(g.tents).toHaveLength(8);
    for (const s of g.all) expect(s.y).toBeGreaterThan(w.waterY + 0.8);
    for (const s of [...g.tents, ...g.parking]) {
      expect((s.x - g.arch.x) * sin + (s.z - g.arch.z) * cos).toBeGreaterThan(RUNOFF + 8);
      for (const [dx, dz] of [[2.3, 0], [-2.3, 0], [0, 2.3], [0, -2.3]] as const) expect(Math.abs(worldY(w, s.x + dx, s.z + dz) - s.y)).toBeLessThan(0.6);
    }
    // Ningún puesto queda dentro de una carpa ni de un camión, y la calle queda libre.
    for (const p of g.parking) for (const s of g.solids) expect(Math.hypot(p.x - s.x, p.z - s.z)).toBeGreaterThan(s.r + 1.5);
    for (const s of g.solids) { const side = (s.x - g.arch.x) * cos - (s.z - g.arch.z) * sin, far = (s.x - g.arch.x) * sin + (s.z - g.arch.z) * cos; if (far < RUNOFF + 60) expect(Math.abs(side) - s.r).toBeGreaterThan(7); }
  });
  it('con veinte amigos cada quien tiene su puesto en la salida y en la meta, sin montarse en otro', () => {
    const crew = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, name: `P${i}`, car: 'colibri', paint: i })), r = newRace({ map: id, car: 'colibri', level: 'normal', seed: 5, track, crew, me: 7 }), g = r.arrival!, w = track.world!;
    const apart = (list: { x: number; z: number }[]): number => Math.min(...list.flatMap((a, i) => list.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.z - b.z))));
    expect(r.racers).toHaveLength(20);
    // El carro más ancho mide unos 2,2 metros, y el más largo menos de 5,5.
    const h = r.camp[0]!.rot, ahead = r.racers.map(({ car: c }) => c.x * Math.sin(h) + c.z * Math.cos(h)), mid = (Math.min(...ahead) + Math.max(...ahead)) / 2, rows = [true, false].map((front) => r.racers.map((a) => a.car).filter((_, n) => ahead[n]! > mid === front));
    expect(rows.map((q) => q.length)).toEqual([10, 10]);
    for (const q of rows) expect(apart(q)).toBeGreaterThan(5);
    expect(apart(r.racers.map((a) => a.car))).toBeGreaterThan(7 * Math.SQRT1_2);
    expect(apart(r.camp)).toBeGreaterThan(5);
    // Ninguna carpa de la salida queda encima de un carro.
    for (const a of r.racers) for (const c of r.camp) expect(Math.hypot(a.car.x - c.x, a.car.z - c.z)).toBeGreaterThan(5);
    expect(apart(g.tents)).toBeGreaterThan(6);
    expect(apart(g.parking)).toBeGreaterThan(6);
    for (const p of g.parking) for (const s of g.solids) expect(Math.hypot(p.x - s.x, p.z - s.z)).toBeGreaterThan(s.r + 1.5);
    for (const s of [...g.tents, ...g.parking]) for (const [dx, dz] of [[2.3, 0], [-2.3, 0], [0, 2.3], [0, -2.3]] as const) expect(Math.abs(worldY(w, s.x + dx, s.z + dz) - s.y)).toBeLessThan(0.6);
  });
  it('un rival que pasa la meta por un lado del arco también llega; uno que aún no la pasa, no', () => {
    const run = (ahead: number): number => {
      const r = race(3), a = r.racers[1]!, g = track.world!.goal, sin = Math.sin(g.h), cos = Math.cos(g.h), x = g.x + sin * ahead + cos * 30, z = g.z + cos * ahead - sin * 30;
      r.time = 200; a.way = undefined;
      setCar(a.car, x, gridHeight(track, x, z), z, g.h, 0, 1); a.car.s = r.finishS - 60; a.car.i = Math.round(a.car.s / STEP);
      tickRace(r, noInput(), DT);
      return a.finish;
    };
    expect(run(12)).toBeGreaterThan(0);
    expect(run(-40)).toBe(0);
  });
  /** Maneja un carro por la ruta conocida desde unos metros antes de la meta, y devuelve cómo le fue metro a metro. */
  const dash = (n: number, seconds: number): { r: ReturnType<typeof newRace>; trace: [f: number, d: number, v: number][] } => {
    const r = race(3), a = r.racers[n]!, g = r.arrival!.arch, sin = Math.sin(g.rot), cos = Math.cos(g.rot), at = place(track, r.finishS - 420, 0), trace: [number, number, number][] = [];
    let still = 0;
    r.time = 200; a.way = undefined;
    if (!n) r.trek!.next = track.world!.hitos.length - 1;
    setCar(a.car, at.x, gridHeight(track, at.x, at.z), at.z, at.h, 0, Math.min(30, track.pace[Math.round((r.finishS - 420) / STEP)]!)); a.car.s = r.finishS - 420; a.car.i = Math.round(a.car.s / STEP);
    for (let k = 0; k < seconds / DT; k++) { tickRace(r, n || a.finish ? noInput() : autopilot(r, 1), DT); r.events.length = 0; trace.push([(a.car.x - g.x) * sin + (a.car.z - g.z) * cos, (a.car.x - g.x) * cos - (a.car.z - g.z) * sin, a.car.speed]); if (a.home && (n ? Math.hypot(a.car.x - r.arrival!.parking[n]!.x, a.car.z - r.arrival!.parking[n]!.z) < 0.5 : true) && ++still > 2 / DT) break; }
    return { r, trace };
  };
  it('la meta se cruza a fondo y quien juega va frenando hasta el control, sin pasarse ni salirse', () => {
    const { r, trace } = dash(0, 32), me = r.racers[0]!, end = trace.at(-1)!, speed = (f: number): number => trace.find((q) => q[0] >= f)![2];
    expect(me.finish).toBeGreaterThan(200);
    expect(speed(0)).toBeGreaterThan(18);
    expect(speed(60)).toBeLessThan(speed(0) + 3);
    expect(speed(100)).toBeLessThan(speed(60));
    expect(end[0]).toBeGreaterThan(RUNOFF - 16); expect(end[0]).toBeLessThan(RUNOFF + 3);
    expect(Math.abs(end[1])).toBeLessThan(9); expect(Math.abs(end[2])).toBeLessThan(0.3);
    expect(me.home).toBeGreaterThan(0);
  }, 30_000);
  it('un rival para en el control, sigue a su carpa y ahí se está quieto', () => {
    const { r, trace } = dash(2, 46), a = r.racers[2]!, p = r.arrival!.parking[2]!;
    expect(trace.some((q) => q[0] > RUNOFF - 16 && q[0] < RUNOFF + 3 && Math.abs(q[2]) < 1)).toBe(true);
    // Llega andando: no aparece de golpe en su puesto.
    let leap = 0;
    for (let k = 1; k < trace.length; k++) leap = Math.max(leap, Math.hypot(trace[k]![0] - trace[k - 1]![0], trace[k]![1] - trace[k - 1]![1]));
    expect(leap).toBeLessThan(4);
    expect(Math.hypot(a.car.x - p.x, a.car.z - p.z)).toBeLessThan(1.5);
    expect(Math.hypot(a.car.vx, a.car.vz)).toBeLessThan(0.3);
  }, 30_000);
});
it('los amigos ven a cada quien en la misma carpa, desde cualquier computador', () => {
  const track = buildTrek(TREKS[0]!.id), crew = [4, 7, 9].map((n) => ({ id: n, name: `J${n}`, car: 'colibri', paint: 0 })), see = (me: number): Map<number, string> => { const r = newRace({ map: TREKS[0]!.id, car: 'colibri', level: 'normal', seed: 1, track, crew, me }); return new Map(r.racers.map((a, n) => [a.id ?? me, `${r.arrival!.tents[n]!.x.toFixed(1)}`])); };
  for (const q of crew) expect(see(4).get(q.id)).toBe(see(9).get(q.id));
}, 60_000);
