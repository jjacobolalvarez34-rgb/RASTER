import { describe, expect, it } from 'vitest';
import { settle, newCareer } from './career.ts';
import { TRAIL } from './fault.ts';
import { noInput, setCar } from './physics.ts';
import { hear, newRace, rank, stepRace, type Race, type RaceEvent } from './race.ts';
import { Room, type Peer } from './room.ts';
import { gridHeight } from './track.ts';
import { buildTrek } from './trek.ts';
import { BOT, HELPING, N, official, pack, SOS, VERSION, type FromRoom } from './wire.ts';

const wild = buildTrek('travesia');
/** Dos carros en un tramo plano, ya en plena carrera. Rumbo en radianes, rapidez en m/s. `x` a la izquierda, `z` adelante. */
function two(a: [x: number, z: number, h: number, v: number], b: [x: number, z: number, h: number, v: number], before?: (r: Race) => void): RaceEvent[] {
  const r = newRace({ map: 'travesia', car: 'toro', level: 'normal', seed: 3, rivals: 1, track: wild, rules: true });
  r.time = 20; r.steps = 2400;
  for (const c of r.racers) c.ghost = 0;
  const o = r.racers[0]!.car, at = [o.x, 0, o.z] as const;
  [a, b].forEach(([x, z, h, v], n) => {
    const q = r.racers[n]!;
    setCar(q.car, at[0] + x, gridHeight(wild, at[0] + x, at[2] + z), at[2] + z, h, 0, v);
    q.car.air = 0;
    for (let i = 0; i < TRAIL; i += 2) { q.trail[i] = q.car.vx; q.trail[i + 1] = q.car.vz; }
  });
  before?.(r);
  const seen: RaceEvent[] = [];
  for (let i = 0; i < 90; i++) { r.racers[1]!.brain = undefined; stepRace(r, noInput()); seen.push(...r.events.splice(0).filter((e) => e.type === 'multa')); }
  return seen;
}

describe('DAKART: penalizaciones por chocar', () => {
  it('darle por detrás a quien va más despacio cuesta, y más mientras más duro', () => {
    expect(two([0, 0, 0, 24], [0, 8, 0, 15])).toMatchObject([{ who: 0, con: 1, s: 5, why: 'atras' }]);
    expect(two([0, 0, 0, 30], [0, 8, 0, 15])).toMatchObject([{ who: 0, s: 10 }]);
    expect(two([0, 0, 0, 40], [0, 8, 0, 12])).toMatchObject([{ who: 0, s: 20 }]);
  });
  it('si a quien le dan es a uno, paga el otro', () => {
    expect(two([0, 8, 0, 15], [0, 0, 0, 30])).toMatchObject([{ who: 1, con: 0, s: 10, why: 'atras' }]);
  });
  it('un roce de carrera no cuesta nada', () => {
    expect(two([0, 0, 0, 20], [0, 6, 0, 16])).toEqual([]);
    expect(two([0, 0, 0.05, 25], [2.2, 0, 0, 25])).toEqual([]);
  });
  it('si venían los dos al encuentro, no paga nadie; si uno estaba quieto, paga el que venía', () => {
    expect(two([0, 0, 0, 18], [0, 14, Math.PI, 18])).toEqual([]);
    expect(two([0, 0, 0, 18], [0, 9, Math.PI, 0])).toMatchObject([{ who: 0, why: 'frente' }]);
  });
  it('cruzarse por delante o frenar de golpe no hace culpable al de atrás', () => {
    expect(two([0, 0, 0, 25], [-3, 9, Math.PI / 2, 9])).toEqual([]);
    const braked = two([0, 0, 0, 26], [0, 8, 0, 14], (r) => { for (let i = 1; i < TRAIL; i += 2) r.racers[1]!.trail[i] = 26; });
    expect(braked).toEqual([]);
  });
  it('tirársele encima a quien va derecho es culpa del que se tiró', () => {
    const slam = two([0, 0, 0.32, 25], [3.2, 0, 0, 25], (r) => { const a = r.racers[0]!; for (let i = 0; i < TRAIL; i += 2) { a.trail[i] = 0; a.trail[i + 1] = 25; } });
    expect(slam).toMatchObject([{ who: 0, why: 'lado' }]);
    // En una curva los dos doblan para el mismo lado: si se tocan, no se sabe.
    const bend = two([0, 0, 0.5, 25], [3.2, 0, 0.18, 25], (r) => { for (const a of r.racers) for (let i = 0; i < TRAIL; i += 2) { a.trail[i] = -6; a.trail[i + 1] = 24; } });
    expect(bend).toEqual([]);
  });
  it('en la salida, o si lo empujó otro, no paga', () => {
    expect(two([0, 0, 0, 30], [0, 8, 0, 15], (r) => { r.time = 2; })).toEqual([]);
    expect(two([0, 0, 0, 30], [0, 8, 0, 15], (r) => { r.racers[0]!.blame = 5; r.racers[0]!.blameT = r.time; })).toEqual([]);
  });
  it('la penalización cuenta en el puesto y en la tabla del rally', () => {
    const r = newRace({ map: 'travesia', car: 'toro', level: 'normal', seed: 3, rivals: 1, track: wild, rules: true }), [a, b] = r.racers as [Race['racers'][0], Race['racers'][0]];
    r.time = 210; a.finish = 200; b.finish = 206;
    expect(rank(r)).toBe(1);
    a.fine = 10;
    expect(rank(r)).toBe(2);
    expect(official(a)).toBe(210);
    const c = newCareer('toro');
    expect(settle(c, r)!.time).toBe(210);
    expect(c.clock.yo).toBe(210);
  });
});

class Fake implements Peer {
  log: FromRoom[] = [];
  send(d: string | Uint8Array): void { if (typeof d === 'string') this.log.push(JSON.parse(d) as FromRoom); }
  close(): void { /* nada */ }
  last<T extends FromRoom['t']>(t: T): Extract<FromRoom, { t: T }> | undefined { return this.log.filter((m) => m.t === t).at(-1) as Extract<FromRoom, { t: T }> | undefined; }
}
function open(n: number, rules: (i: number) => boolean = () => true) {
  const clock = { t: 1000 }, room = new Room('ABCDE', () => clock.t, () => 0), peers = Array.from({ length: n }, () => new Fake());
  const ids = peers.map((p, i) => room.enter(p, JSON.stringify({ t: 'hola', v: VERSION, key: `clave-${i}-----`, name: `P${i}`, car: 'toro', paint: 0, cap: 20, rally: true, rules: rules(i) }), i === 0)!);
  const say = (i: number, m: object): void => room.message(ids[i]!, JSON.stringify(m)), sala = () => peers[0]!.last('sala')!;
  const run = (): void => { say(0, { t: 'arranca' }); ids.forEach((_, i) => say(i, { t: 'listo' })); clock.t += 30_000; };
  const at = (i: number, flags: number): void => { const v = new Float32Array(23); v[N.qw] = 1; v[N.time] = clock.t / 1000; v[N.flags] = flags; room.message(ids[i]!, v.buffer); };
  return { clock, room, peers, ids, say, sala, run, at, fine: (i: number) => sala().crew.find((m) => m.id === ids[i])!.fine ?? 0 };
}

/** Dos computadores con demora: Ana embiste a Beto por detrás. */
function duel(lag: number, dv: number, side: number): string[] {
  const crew = [{ id: 1, name: 'Ana', car: 'toro', paint: 0 }, { id: 2, name: 'Beto', car: 'toro', paint: 1 }];
  const g = [1, 2].map((me) => newRace({ map: 'travesia', car: 'toro', level: 'normal', seed: 3, track: wild, rules: true, crew, me })) as [Race, Race];
  const o = { x: g[0].racers[0]!.car.x, z: g[0].racers[0]!.car.z }, box: { at: number; to: number; v: Float32Array }[] = [], said: string[] = [];
  g.forEach((r, n) => { r.time = 20; r.steps = 2400; r.racers.forEach((q) => { const ana = (q.id ?? n + 1) === 1, x = o.x + (ana ? 0 : side), z = o.z + (ana ? 0 : 16); setCar(q.car, x, gridHeight(wild, x, z), z, 0, 0, ana ? 15 + dv : 15); q.trail.forEach((_, i) => { q.trail[i] = i % 2 ? q.car.vz : q.car.vx; }); }); });
  const go = { ...noInput(), gas: 0.5 };
  for (let i = 0; i < 120 * 3; i++) {
    g.forEach((r, n) => {
      if (i % 8 === n * 3) { const v = pack(r.racers[0]!, r.time, 1); v[N.id] = n + 1; box.push({ at: r.time + lag, to: 1 - n, v }); }
    });
    for (const m of box.filter((q) => q.at <= g[0].time)) { box.splice(box.indexOf(m), 1); hear(g[m.to]!, m.v); }
    g.forEach((r, n) => { stepRace(r, go); for (const e of r.events.splice(0)) if (e.type === 'culpa') said.push(`${n ? 'Beto' : 'Ana'}: fue ${(r.racers[e.who]!.id ?? n + 1) === 1 ? 'Ana' : 'Beto'}`); });
  }
  return said.sort();
}
describe('DAKART con amigos: la sala decide', () => {
  it('con la demora de internet, los dos computadores culpan al mismo y nunca al inocente', () => {
    for (const lag of [0.02, 0.08, 0.15]) for (const [dv, side] of [[9, 0], [14, 0.4], [22, 0]] as const) expect(duel(lag, dv, side), `demora ${lag}, ${dv} m/s`).toEqual(['Ana: fue Ana', 'Beto: fue Ana']);
    expect(duel(0.3, 14, 0)).not.toContain('Ana: fue Beto');
  }, 60_000);
  it('cobra solo si los dos computadores vieron lo mismo, y la menor de las dos', () => {
    const { say, run, ids, fine, clock, peers } = open(3), hit = (who: number, con: number, s = 10) => ({ t: 'culpa', id: ids[who], con: ids[con], s, why: 'atras' });
    run();
    expect(peers[0]!.last('arranca')!.rules).toBe(true);
    say(0, hit(1, 0));
    expect(fine(1)).toBe(0);
    // Uno que no estaba en el choque no opina, y repetirlo no lo confirma.
    say(2, hit(1, 0)); say(0, hit(1, 0));
    expect(fine(1)).toBe(0);
    clock.t += 300;
    say(1, hit(1, 0, 5));
    expect(fine(1)).toBe(5);
    expect(peers[2]!.last('multa')).toMatchObject({ id: ids[1], con: ids[0], s: 5, why: 'atras' });
    // Cada uno culpa al otro: nadie paga.
    clock.t += 9000;
    say(0, hit(1, 0)); say(1, hit(0, 1));
    expect([fine(0), fine(1)]).toEqual([0, 5]);
    // La confirmación que llega tarde no vale.
    clock.t += 9000;
    say(0, hit(1, 0)); clock.t += 3000; say(1, hit(1, 0));
    expect(fine(1)).toBe(5);
    say(0, { ...hit(1, 0), s: 900 }); say(1, { ...hit(1, 0), s: 900 });
    expect(fine(1)).toBe(5);
  });
  it('a quien ayuda se le devuelve lo que estuvo parado, una vez por varado; inventarla no sirve', () => {
    const { say, run, ids, fine, clock, at, peers } = open(3);
    run();
    say(0, { t: 'rescate', by: ids[1] });
    expect(fine(1)).toBe(0);
    at(0, SOS); clock.t += 10_000; at(1, HELPING); at(0, SOS); clock.t += 8000; at(1, HELPING);
    say(0, { t: 'rescate', by: ids[1] });
    expect(fine(1)).toBe(-14);
    expect(peers[2]!.last('rescate')).toMatchObject({ id: ids[0], by: ids[1], s: 14 });
    at(0, SOS); clock.t += 9000; at(1, HELPING);
    say(0, { t: 'rescate', by: ids[1] });
    expect(fine(1)).toBe(-14);
  });
  it('la penalización entra en la tabla del rally', () => {
    const { say, run, ids, sala, clock } = open(2);
    say(0, { t: 'plan', map: 'costa', level: 'normal', rally: 0 });
    run();
    for (const i of [0, 1]) say(i, { t: 'culpa', id: ids[1], con: ids[0], s: 20, why: 'atras' });
    clock.t += 100_000;
    const real = (clock.t - 1000 - 4200) / 1000;
    for (const i of [0, 1]) say(i, { t: 'llego', time: real });
    expect(sala().crew.map((m) => Math.round(m.total! - real))).toEqual([0, 20]);
  });
  it('con un juego de antes en la sala, se corre sin estas reglas', () => {
    const { say, run, ids, fine, peers, sala } = open(2, (i) => i === 0);
    expect(sala().can).toEqual(['saca', 'bots', 'voz', 'puestos', 'rally']);
    run();
    expect(peers[0]!.last('arranca')!.rules).toBeUndefined();
    for (const i of [0, 1]) say(i, { t: 'culpa', id: ids[1], con: ids[0], s: 20, why: 'atras' });
    expect(fine(1)).toBe(0);
  });
  it('quien lleva los carros de la máquina responde por ellos', () => {
    const { say, run, ids, sala } = open(2);
    say(0, { t: 'bots', list: [{ name: 'Kilo', car: 'grillo', paint: 7, land: 'peru' }] });
    run();
    say(0, { t: 'culpa', id: BOT, con: ids[0], s: 10, why: 'lado' });
    expect(sala().crew.find((m) => m.bot)!.fine).toBe(10);
    say(0, { t: 'culpa', id: ids[1], con: BOT, s: 10, why: 'lado' });
    expect(sala().crew.find((m) => m.id === ids[1])!.fine).toBeUndefined();
  });
});
