import { describe, expect, it } from 'vitest';
import { DT } from './physics.ts';
import { arrive, autopilot, drop, hear, newRace, rank, reach, tickRace, type Race } from './race.ts';
import { KEEP, Room, SLOW, type Peer } from './room.ts';
import { buildTrack } from './track.ts';
import { mapById, MAPS } from './maps.ts';
import { BYTES, cleanCode, cleanName, CODE_SIZE, LETTERS, MAX_CREW, N, newCode, pack, RATE, unpack, VERSION, type FromRoom } from './wire.ts';

class Fake implements Peer {
  log: FromRoom[] = [];
  raw: Uint8Array[] = [];
  closed = false;
  send(d: string | Uint8Array): void { if (typeof d === 'string') this.log.push(JSON.parse(d) as FromRoom); else this.raw.push(d); }
  close(): void { this.closed = true; }
  last<T extends FromRoom['t']>(t: T): Extract<FromRoom, { t: T }> | undefined { return this.log.filter((m) => m.t === t).at(-1) as Extract<FromRoom, { t: T }> | undefined; }
}
const hello = (key: string, name = 'Ana', v = VERSION): string => JSON.stringify({ t: 'hola', v, key: key.padEnd(10, '-'), name, car: 'toro', paint: 2 });
function open(n: number) {
  const clock = { t: 1000 }, room = new Room('ABCDE', () => clock.t, () => 0.4), peers = Array.from({ length: n }, () => new Fake());
  const ids = peers.map((p, i) => room.enter(p, hello(`k${i}`, `P${i}`), i === 0)!);
  const say = (i: number, m: object): void => room.message(ids[i]!, JSON.stringify(m));
  const run = (): void => { say(0, { t: 'arranca' }); ids.forEach((_, i) => say(i, { t: 'listo' })); clock.t += 4200; };
  return { clock, room, peers, ids, say, run };
}

describe('DERRAPE con amigos: la sala', () => {
  it('se entra con el código, manda quien la creó y no caben más de ocho', () => {
    const { peers, room } = open(MAX_CREW);
    expect(peers[3]!.last('sala')!).toMatchObject({ host: 1, phase: 'espera' });
    expect(peers[0]!.last('sala')!.crew.map((c) => c.name)).toEqual(['P0', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7']);
    const extra = new Fake();
    expect(room.enter(extra, hello('otro'), false)).toBeNull();
    expect(extra.last('error')!.why).toBe('llena');
    expect(extra.closed).toBe(true);
  });
  it('una sala que nadie creó no existe, y un juego de otra versión no entra', () => {
    const a = new Fake(), b = new Fake(), c = new Fake();
    expect(new Room('X').enter(a, hello('a'), false)).toBeNull();
    expect(a.last('error')!.why).toBe('no-existe');
    expect(new Room('X').enter(b, hello('b', 'B', 99), true)).toBeNull();
    expect(b.last('error')!.why).toBe('version');
    expect(new Room('X').enter(c, '{"t":"hola"', true)).toBeNull();
    expect(c.closed).toBe(true);
  });
  it('solo quien manda escoge el mapa y arranca; lo que no existe se ignora', () => {
    const { say, peers, room } = open(2);
    say(1, { t: 'plan', map: MAPS[1]!.id, level: 'dificil' });
    expect(room.map).toBe('travesia');
    say(0, { t: 'plan', map: '../../x', level: 'imposible' });
    expect([room.map, room.level]).toEqual(['travesia', 'normal']);
    say(0, { t: 'plan', map: MAPS[1]!.id, level: 'dificil' });
    expect(peers[1]!.last('sala')).toMatchObject({ map: MAPS[1]!.id, level: 'dificil' });
    say(1, { t: 'arranca' });
    expect(room.phase).toBe('espera');
  });
  it('la salida espera a que todos carguen, y es a la misma hora para todos', () => {
    const { say, peers, room, clock } = open(3);
    say(0, { t: 'arranca' });
    expect(peers[2]!.last('arranca')!.grid).toHaveLength(3);
    expect(peers[0]!.last('arranca')).toEqual(peers[2]!.last('arranca'));
    say(0, { t: 'listo' }); say(1, { t: 'listo' });
    expect(room.phase).toBe('carga');
    say(2, { t: 'listo' });
    expect(room.phase).toBe('carrera');
    expect(peers.map((p) => p.last('ya')!.at)).toEqual([clock.t + 4200, clock.t + 4200, clock.t + 4200]);
  });
  it('si alguien se queda cargando, no deja a los demás esperando para siempre', () => {
    const { say, room, clock } = open(2);
    say(0, { t: 'arranca' }); say(0, { t: 'listo' });
    clock.t += SLOW + 1; room.tick();
    expect(room.phase).toBe('carrera');
  });
  it('la hora de llegada la pone la sala: una inventada no pasa', () => {
    const { say, run, clock, peers, room } = open(2);
    run(); clock.t += 90_000;
    say(0, { t: 'llego', time: 12 });
    expect(peers[1]!.last('sala')!.crew[0]!.finish).toBeCloseTo(90);
    clock.t += 1000;
    say(1, { t: 'llego', time: 90.6 });
    expect(peers[0]!.last('sala')!.crew[1]!.finish).toBeCloseTo(90.6);
    expect(room.phase).toBe('espera');
  });
  it('las posiciones llegan a los demás con el número de quien las mandó, y las dañadas no pasan', () => {
    const { room, ids, peers, run } = open(3), good = new Float32Array(BYTES / 4);
    good[N.qw] = 1; good[N.x] = 5; good[N.id] = 3;
    room.message(ids[0]!, new Uint8Array(good.buffer));
    expect(peers[1]!.raw).toHaveLength(0);
    run();
    room.message(ids[0]!, new Uint8Array(good.buffer));
    expect(peers[0]!.raw).toHaveLength(0);
    expect(peers.slice(1).map((p) => unpack(p.raw[0]!)![N.id])).toEqual([ids[0], ids[0]]);
    const bad = good.slice(); bad[N.x] = NaN;
    room.message(ids[0]!, new Uint8Array(bad.buffer));
    room.message(ids[0]!, new Uint8Array(12));
    expect(peers[1]!.raw).toHaveLength(1);
  });
  it('quien manda mensajes sin parar deja de ser escuchado', () => {
    const { room, ids, peers, run } = open(2), v = new Float32Array(BYTES / 4);
    run(); v[N.qw] = 1;
    for (let i = 0; i < 1000; i++) room.message(ids[0]!, new Uint8Array(v.buffer));
    expect(peers[1]!.raw.length).toBeLessThan(130);
  });
  it('si se cae la conexión, el puesto se guarda un rato y se vuelve a la misma carrera', () => {
    const { room, ids, peers, run, clock } = open(2);
    run(); clock.t += 5000;
    room.leave(ids[1]!, peers[1]);
    expect(peers[0]!.last('sala')!.crew[1]).toMatchObject({ on: false, racing: true });
    const back = new Fake();
    expect(room.enter(back, hello('k1', 'P1'), false)).toBe(ids[1]);
    expect(back.last('ya')!.at).toBe(clock.t - 5000);
    room.leave(ids[1]!, back); clock.t += KEEP + 1; room.tick();
    expect(peers[0]!.last('sala')!.crew).toHaveLength(1);
  });
  it('si se va quien manda, manda otro; vacía, la sala se borra', () => {
    const { room, ids, peers, clock } = open(2);
    room.leave(ids[0]!, peers[0], true);
    expect(peers[1]!.last('sala')).toMatchObject({ host: ids[1] });
    room.leave(ids[1]!, peers[1]);
    expect(room.dead).toBe(false);
    clock.t += KEEP + 1;
    expect(room.dead).toBe(true);
  });
  it('códigos y nombres salen limpios', () => {
    for (let i = 0; i < 50; i++) expect(cleanCode(newCode())).toHaveLength(CODE_SIZE);
    expect(cleanCode(' a-c.d e0f9h')).toBe('ACDEF');
    expect(LETTERS).not.toMatch(/[BGIOQSZ0-9]/);
    expect(cleanName('  <b>Ju\u0000an\u202e  Pérez de la Torre')).toBe('bJuan Pérez de');
    expect(cleanName('')).toBe('Piloto');
  });
});

/** Dos computadores en la misma carrera, con la red en medio. */
function duel(map: string, lag: number, seconds: number, each?: (a: Race, b: Race) => void): [Race, Race] {
  const track = buildTrack(mapById(map)), crew = [{ id: 1, name: 'Ana', car: 'colibri', paint: 0 }, { id: 2, name: 'Beto', car: 'toro', paint: 3 }];
  const make = (me: number): Race => newRace({ map, car: crew[me - 1]!.car, level: 'normal', seed: 9, track, crew, me });
  const pair: [Race, Race] = [make(1), make(2)], wire: { at: number; to: Race; v: Float32Array }[] = [], every = Math.round(1 / RATE / DT);
  for (let i = 0; i < (seconds + 3.4) / DT; i++) {
    pair.forEach((r, me) => {
      tickRace(r, autopilot(r, me ? 0.9 : 1), DT);
      if (i % every === me * 3) { const v = pack(r.racers[0]!, r.time, reach(r, r.racers[0]!.car)); v[N.id] = me + 1; wire.push({ at: i * DT + lag * (0.7 + ((i * 7) % 10) / 16), to: pair[1 - me]!, v }); }
    });
    for (let k = wire.length; k--;) if (wire[k]!.at <= i * DT) { hear(wire[k]!.to, wire[k]!.v); wire.splice(k, 1); }
    each?.(...pair);
  }
  return pair;
}

describe('DERRAPE con amigos: los carros', () => {
  it('cada quien ve al otro donde de verdad va, aunque los mensajes tarden', () => {
    const map = MAPS[0]!.id, off: number[] = [];
    const [a, b] = duel(map, 0.12, 40, (p, q) => { if (p.time > 3 && !p.over && !q.over) { const u = p.racers[1]!.car, v = q.racers[0]!.car; off.push(Math.hypot(u.x - v.x, u.y - v.y, u.z - v.z)); } });
    off.sort((x, y) => x - y);
    const mid = off[off.length >> 1]!, most = off[Math.floor(off.length * 0.95)]!;
    expect(mid).toBeLessThan(0.6);
    expect(most).toBeLessThan(2.5);
    // Los dos computadores ven el mismo orden.
    expect([rank(a), rank(b)].sort()).toEqual([1, 2]);
  }, 60_000);
  it('un amigo sin señal frena, no estorba y vuelve a aparecer cuando regresa', () => {
    const [a] = duel(MAPS[0]!.id, 0.05, 6), far = a.racers[1]!;
    for (let i = 0; i < 8 / DT; i++) tickRace(a, autopilot(a, 1), DT);
    expect(Math.abs(far.car.speed)).toBeLessThan(2);
    expect(far.ghost).toBeGreaterThan(0);
    const v = far.net!.slice(); v[N.time] = a.time; v[N.x] = a.racers[0]!.car.x; v[N.z] = a.racers[0]!.car.z; v[N.y] = a.racers[0]!.car.y + 1;
    hear(a, v); tickRace(a, autopilot(a, 1), DT);
    expect(Math.hypot(far.car.x - v[N.x]!, far.car.z - v[N.z]!)).toBeLessThan(2);
  }, 60_000);
  it('llegar y quedar fuera se cuentan a los demás; un mensaje viejo no devuelve el carro', () => {
    const [a] = duel(MAPS[0]!.id, 0.05, 6), n = a.racers[1]!, last = n.net!, old = last.slice();
    old[N.time] = last[N.time]! - 1; old[N.x] = 0;
    hear(a, old);
    expect(n.net).toBe(last);
    arrive(a, 2, 61.5);
    expect(rank(a)).toBe(2);
    const [b] = duel(MAPS[0]!.id, 0.05, 4);
    b.events.length = 0;
    drop(b, 2, true);
    expect(b.events.map((e) => e.type)).toEqual(['explota', 'fuera']);
    expect(rank(b)).toBe(1);
  }, 60_000);
  it('la carrera de siempre no cambia: sin amigos hay rivales', () => {
    const r = newRace({ map: MAPS[0]!.id, car: 'colibri', level: 'normal', seed: 1 });
    expect([r.net, r.racers.length, r.racers.some((a) => a.net)]).toEqual([false, 8, false]);
  });
});
