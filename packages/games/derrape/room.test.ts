import { describe, expect, it } from 'vitest';
import { DOORS, LATE, LONGEST, parseEvents, seedOf, WARM, type DakartEvent } from './event.ts';
import { DT } from './physics.ts';
import { arrive, autopilot, dress, drop, hear, lineUp, newRace, onlooker, rank, reach, running, tickRace, type Race } from './race.ts';
import { KEEP, Room, SLOW, type Peer } from './room.ts';
import { buildTrack } from './track.ts';
import { mapById, MAPS } from './maps.ts';
import { buildTrek } from './trek.ts';
import { BOT, BYTES, cleanCode, cleanName, CODE_SIZE, FEW, CABLE, LETTERS, MAX_CREW, MAX_EYES, MAX_VOICE, N, newCode, pack, RATE, unpack, unpackAll, VERSION, type FromRoom } from './wire.ts';

class Fake implements Peer {
  log: FromRoom[] = [];
  raw: Uint8Array[] = [];
  closed = false;
  send(d: string | Uint8Array): void { if (typeof d === 'string') this.log.push(JSON.parse(d) as FromRoom); else this.raw.push(d); }
  close(): void { this.closed = true; }
  last<T extends FromRoom['t']>(t: T): Extract<FromRoom, { t: T }> | undefined { return this.log.filter((m) => m.t === t).at(-1) as Extract<FromRoom, { t: T }> | undefined; }
}
const hello = (key: string, name = 'Ana', v = VERSION, cap: number | undefined = MAX_CREW): string => JSON.stringify({ t: 'hola', v, key: key.padEnd(10, '-'), name, car: 'toro', paint: 2, cap });
/** Los juegos de antes no dicen con cuántos saben correr. */
const old = (key: string): string => JSON.stringify({ t: 'hola', v: VERSION, key: key.padEnd(10, '-'), name: 'Viejo', car: 'toro', paint: 2 });
function open(n: number) {
  const clock = { t: 1000 }, room = new Room('ABCDE', () => clock.t, () => 0.4), peers = Array.from({ length: n }, () => new Fake());
  const ids = peers.map((p, i) => room.enter(p, hello(`k${i}`, `P${i}`), i === 0)!);
  const say = (i: number, m: object): void => room.message(ids[i]!, JSON.stringify(m));
  const run = (): void => { say(0, { t: 'arranca' }); ids.forEach((_, i) => say(i, { t: 'listo' })); clock.t += 4200; };
  return { clock, room, peers, ids, say, run };
}

describe('DAKART con amigos: la sala', () => {
  it('se entra con el código, manda quien la creó y no caben más de veinte', () => {
    const { peers, room } = open(MAX_CREW);
    expect(peers[3]!.last('sala')!).toMatchObject({ host: 1, phase: 'espera' });
    expect(peers[0]!.last('sala')!.crew.map((c) => c.name)).toEqual(Array.from({ length: 20 }, (_, i) => `P${i}`));
    expect(room.max).toBe(MAX_CREW);
    const extra = new Fake();
    expect(room.enter(extra, hello('otro'), false)).toBeNull();
    expect(extra.last('error')!.why).toBe('llena');
    expect(extra.closed).toBe(true);
  });
  it('la voz: apagada de entrada, y el mensaje para conectarse le llega solo a quien va dirigido', () => {
    const { peers, say, room } = open(3), eye = new Fake(), crew = () => peers[0]!.last('sala')!.crew;
    room.enter(eye, JSON.stringify({ t: 'hola', v: VERSION, key: 'mira------', ver: true }), false);
    expect(peers[0]!.last('sala')!.can).toContain('voz');
    expect(crew().some((m) => m.voice)).toBe(false);
    say(0, { t: 'voz', on: true });
    say(0, { t: 'cable', id: 2, d: 'antes' });
    expect(peers[1]!.last('cable')).toBeUndefined(); // el otro no la ha prendido
    say(1, { t: 'voz', on: true });
    expect(crew().map((m) => !!m.voice)).toEqual([true, true, false]);
    say(0, { t: 'cable', id: 2, d: 'x'.repeat(CABLE) });
    expect(peers[1]!.last('cable')).toMatchObject({ id: 1 });
    expect(peers[2]!.last('cable')).toBeUndefined();
    expect(eye.last('cable')).toBeUndefined();
    // Ni a uno mismo, ni más largo de la cuenta, ni desde quien la tiene apagada.
    say(0, { t: 'cable', id: 1, d: 'eco' });
    say(1, { t: 'cable', id: 1, d: 'y'.repeat(CABLE + 1) });
    say(2, { t: 'cable', id: 1, d: 'cola' });
    expect(peers[0]!.last('cable')).toBeUndefined();
    say(1, { t: 'voz', on: false });
    expect(crew().map((m) => !!m.voice)).toEqual([true, false, false]);
  });
  it('la voz tiene cupo, y en la carrera de uno solo no hay', () => {
    const { peers, say } = open(MAX_VOICE + 2);
    for (let i = 0; i < MAX_VOICE + 2; i++) say(i, { t: 'voz', on: true });
    expect(peers[0]!.last('sala')!.crew.filter((m) => m.voice)).toHaveLength(MAX_VOICE);
  });
  it('con un juego viejo en la sala el cupo vuelve a ser de ocho, y a uno viejo no lo deja entrar a una de más', () => {
    const mixed = open(FEW - 1), was = new Fake(), ninth = new Fake();
    expect(mixed.room.enter(was, old('viejo'), false)).not.toBeNull();
    expect(mixed.room.max).toBe(FEW);
    expect(mixed.room.enter(ninth, hello('nuevo'), false)).toBeNull();
    expect(ninth.last('error')!.why).toBe('llena');
    const full = open(FEW + 1), late = new Fake();
    expect(full.room.enter(late, old('tarde'), false)).toBeNull();
    expect(full.room.max).toBe(MAX_CREW);
  });
  it('con más de ocho corriendo las posiciones viajan juntas: a todos les llegan todas, con muchos menos envíos', () => {
    const { room, peers, ids, run, clock } = open(MAX_CREW), eye = new Fake(), race = newRace({ map: 'travesia', car: 'toro', level: 'normal', seed: 1, rivals: 0, track: buildTrack(mapById(MAPS[0]!.id)) });
    room.enter(eye, JSON.stringify({ t: 'hola', v: VERSION, key: 'mira------', ver: true }), false);
    run();
    for (const p of [...peers, eye]) p.raw.length = 0;
    // Un segundo: cada quien cuenta diez veces dónde va, repartidos en el tiempo.
    for (let k = 0; k < 200; k++) { clock.t += 5; room.message(ids[k % MAX_CREW]!, pack(race.racers[0]!, k, 1).buffer as ArrayBuffer); }
    for (const p of [peers[0]!, peers[19]!, eye]) {
      expect(p.raw.length).toBeLessThan(60);
      expect(p.raw.every((m) => m.byteLength <= FEW * BYTES)).toBe(true);
      const seen = p.raw.flatMap((m) => unpackAll(m).map((v) => v[N.id]!));
      expect(new Set(seen)).toEqual(new Set(ids));
      expect(seen.length).toBeGreaterThan(MAX_CREW * 9);
    }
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
  const eye = (room: Room, key = 'ojo'): [Fake, number | null] => { const p = new Fake(); return [p, room.enter(p, JSON.stringify({ ...(JSON.parse(hello(key)) as object), ver: true }), false)]; };
  it('quien viene a mirar no ocupa puesto, y nadie lo espera para dar la salida', () => {
    const { room, peers, run } = open(MAX_CREW), [p, id] = eye(room);
    expect(id).toBeLessThan(0);
    expect(peers[0]!.last('sala')).toMatchObject({ eyes: 1 });
    expect(p.last('sala')!.crew).toHaveLength(MAX_CREW);
    run();
    expect(room.phase).toBe('carrera');
    expect(p.last('arranca')).toEqual(peers[0]!.last('arranca'));
    expect(p.last('ya')).toEqual(peers[0]!.last('ya'));
    room.leave(id!, p);
    expect(peers[0]!.last('sala')).toMatchObject({ eyes: 0 });
  });
  it('quien llega a mirar a mitad de carrera recibe la salida, la hora y dónde va cada uno', () => {
    const { room, ids, peers, run, clock, say } = open(2), v = new Float32Array(BYTES / 4);
    run(); clock.t += 9000; v[N.qw] = 1; v[N.x] = 77;
    room.message(ids[1]!, new Uint8Array(v.buffer));
    say(1, { t: 'golpe', d: [0.1], p: [0.5] });
    const [p, id] = eye(room);
    expect(p.last('arranca')).toEqual(peers[0]!.last('arranca'));
    expect(p.last('ya')!.at).toBe(clock.t - 9000);
    expect(p.raw).toHaveLength(0);
    room.message(id!, '{"t":"listo"}');
    expect(unpack(p.raw[0]!)).toMatchObject({ [N.id]: ids[1], [N.x]: 77 });
    expect(p.last('golpe')).toMatchObject({ id: ids[1], old: true });
    room.message(ids[0]!, new Uint8Array(v.buffer));
    expect(p.raw).toHaveLength(2);
  });
  it('el público no puede cambiar nada: ni posiciones, ni salida, ni llegadas', () => {
    const { room, peers, run } = open(2), [, id] = eye(room), v = new Float32Array(BYTES / 4);
    for (const m of [{ t: 'arranca' }, { t: 'plan', map: MAPS[1]!.id, level: 'facil' }, { t: 'yo', name: 'X', car: 'toro', paint: 1 }]) room.message(id!, JSON.stringify(m));
    expect([room.phase, room.map]).toEqual(['espera', 'travesia']);
    run(); v[N.qw] = 1;
    room.message(id!, new Uint8Array(v.buffer));
    for (const m of [{ t: 'llego', time: 5 }, { t: 'fuera', boom: true }, { t: 'cierra' }, { t: 'golpe', d: [1], p: [1] }]) room.message(id!, JSON.stringify(m));
    expect(peers[0]!.raw).toHaveLength(0);
    expect(room.phase).toBe('carrera');
    expect(peers[0]!.last('sala')!.crew.some((m) => m.finish || m.out)).toBe(false);
    expect(peers[0]!.last('golpe')).toBeUndefined();
  });
  it('hay tope de público, no se mira una sala que no existe, y al quedar vacía se les avisa', () => {
    const { room, ids, peers, clock } = open(1), all = Array.from({ length: MAX_EYES }, (_, i) => eye(room, `ojo${i}`));
    expect(all.every(([, id]) => id !== null)).toBe(true);
    expect(eye(room, 'otro')[0].last('error')!.why).toBe('publico');
    // El mismo que se reconecta no cuenta dos veces.
    expect(eye(room, 'ojo0')[1]).toBe(all[0]![1]);
    expect(all[0]![0].closed).toBe(true);
    expect(eye(new Room('X'))[0].last('error')!.why).toBe('no-existe');
    room.leave(ids[0]!, peers[0]); clock.t += KEEP + 1; room.tick();
    expect(all[1]![0].last('error')!.why).toBe('vacia');
    expect(all[1]![0].closed).toBe(true);
  });
  const solo = (o: object = {}): object => ({ t: 'emite', map: 'travesia', level: 'normal', seed: 7, luck: null, me: 1, grid: [{ name: 'Nadia Vela', car: 'colibri', paint: 1, land: 'chile' }, { name: 'Ana', car: 'toro', paint: 2, land: 'peru' }, { name: 'Kilo', car: 'mula', paint: 3, land: 'peru' }], ...o });
  it('uno solo deja ver su carrera: se entra a mirar, no a correr, y habla por sus rivales', () => {
    const { room, ids, peers, say } = open(1), [p, id] = eye(room);
    expect(room.brief).toMatchObject({ solo: false, busy: false });
    say(0, solo());
    expect(room.brief).toEqual({ code: 'ABCDE', host: 'Ana', players: 1, busy: true, map: 'travesia', solo: true, max: MAX_CREW });
    expect(p.last('arranca')).toMatchObject({ seed: 7, luck: null, grid: [{ id: BOT, name: 'Nadia Vela' }, { id: ids[0], name: 'Ana' }, { id: BOT + 1, name: 'Kilo' }] });
    expect(p.last('ya')).toBeUndefined();
    const no = new Fake();
    expect(room.enter(no, hello('otro'), false)).toBeNull();
    expect(no.last('error')!.why).toBe('sola');
    // Tres carros en un mensaje; el que no existe se queda afuera.
    const v = new Float32Array((BYTES / 4) * 3);
    [0, BOT + 1, BOT + 5].forEach((who, i) => { v[i * (BYTES / 4) + N.id] = who; v[i * (BYTES / 4) + N.qw] = 1; v[i * (BYTES / 4) + N.x] = i; });
    room.message(ids[0]!, new Uint8Array(v.buffer));
    expect(unpackAll(p.raw[0]!).map((q) => [q[N.id], q[N.x]])).toEqual([[ids[0], 0], [BOT + 1, 1]]);
    const late = eye(room, 'tarde');
    room.message(late[1]!, '{"t":"listo"}');
    expect(late[0].raw).toHaveLength(2);
    say(0, { t: 'llego', time: 340.5, id: BOT });
    say(0, { t: 'fuera', boom: true, id: BOT + 1 });
    expect(p.last('fuera')).toMatchObject({ id: BOT + 1, boom: true });
    expect(p.last('sala')!.crew.map((m) => [m.finish, m.out])).toEqual([[340.5, false], [0, false], [0, true]]);
    say(0, { t: 'llego', time: 400 });
    expect([room.phase, room.brief]).toEqual(['espera', null]);
    // La siguiente la ven los mismos, y al irse quien corría se acaba para todos.
    say(0, solo({ seed: 8 }));
    expect(p.last('arranca')!.seed).toBe(8);
    room.leave(ids[0]!, peers[0], true); room.tick();
    expect([p.last('error')!.why, p.closed]).toEqual(['vacia', true]);
    room.leave(id!, p);
  });
  it('una carrera inventada no sale al aire, y con más gente en la sala tampoco', () => {
    for (const bad of [{ map: '../x' }, { level: 'x' }, { seed: 1.5 }, { luck: 'x' }, { me: 9 }, { grid: [] }, { grid: Array.from({ length: 9 }, () => ({ name: 'x' })) }]) { const { room, say } = open(1); say(0, solo(bad)); expect(room.phase).toBe('espera'); }
    const { room, say } = open(2);
    say(0, solo());
    expect([room.phase, room.solo]).toEqual(['espera', false]);
    // Con amigos nadie habla por otro.
    say(0, { t: 'arranca' }); say(0, { t: 'listo' }); say(1, { t: 'listo' });
    say(0, { t: 'fuera', boom: false, id: BOT }); say(1, { t: 'fuera', boom: false, id: 1 });
    expect((room as unknown as { seats: { out: boolean }[] }).seats.map((s) => s.out)).toEqual([false, true]);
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

describe('DAKART con amigos: los carros', () => {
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
  it('quien solo mira ve los dos carros donde van, aunque llegue tarde, y cuenta golpes, hitos y llegadas', () => {
    const map = MAPS[0]!.id, track = buildTrack(mapById(map)), crew = [{ id: 1, name: 'Ana', car: 'colibri', paint: 0 }, { id: 2, name: 'Beto', car: 'toro', paint: 3 }];
    const eye = newRace({ map, car: 'colibri', level: 'normal', seed: 9, track, crew }), off: number[] = [];
    expect([onlooker(eye), eye.racers.map((a) => a.name)]).toEqual([true, ['Ana', 'Beto']]);
    let i = 0;
    const [a] = duel(map, 0.05, 24, (p, q) => {
      if (p.time < 12) return;
      if (!i) eye.time = p.time;
      if (i++ % 8 === 0) [p, q].forEach((r, k) => { const v = pack(r.racers[0]!, r.time, reach(r, r.racers[0]!.car)); v[N.id] = k + 1; hear(eye, v); });
      tickRace(eye, autopilot(p, 1), DT);
      [p, q].forEach((r, k) => { const u = eye.racers[k]!.car, v = r.racers[0]!.car; off.push(Math.hypot(u.x - v.x, u.y - v.y, u.z - v.z)); });
    });
    off.sort((x, y) => x - y);
    expect(off[Math.floor(off.length * 0.95)]!).toBeLessThan(2.5);
    expect([rank(eye, 0), rank(eye, 1)]).toEqual([rank(a), 3 - rank(a)]);
    eye.events.length = 0;
    const parts = [0.4, 0, 0, 0, 0, 0, 0];
    dress(eye, 1, [], parts, true);
    expect(eye.events).toEqual([]);
    dress(eye, 1, [], [0.4, 0, 0, 0.5, 0, 0, 0]);
    expect(eye.events[0]).toMatchObject({ type: 'choque', who: 0, part: 3 });
    arrive(eye, 2, 30);
    expect(eye.events.at(-1)).toMatchObject({ type: 'meta', who: 1, place: 1 });
    expect(running(eye)).toBe(true);
    drop(eye, 1, false);
    expect(eye.events.at(-1)).toMatchObject({ type: 'fuera', who: 0 });
    expect(running(eye)).toBe(false);
  }, 60_000);
  it('quien mira la carrera de uno solo arma la misma: puestos, carpas, y lo que hay en la vía', () => {
    for (const map of [MAPS[0]!.id, MAPS.find((m) => m.junk)!.id, 'travesia']) {
      const track = map === 'travesia' ? buildTrek(map) : buildTrack(mapById(map)), own = newRace({ map, car: 'toro', level: 'normal', seed: 12, track, rivals: 5 }), { me, order } = lineUp(own);
      const crew = order.map((n, i) => ({ id: i === me ? 1 : BOT + n - 1, name: own.racers[n]!.name, car: own.racers[n]!.car.spec.id, paint: 0 }));
      const eye = newRace({ map, car: 'toro', level: 'normal', seed: 12, track, crew, cast: true }), at = (r: Race, n: number): number[] => { const c = r.racers[n]!.car; return [c.x, c.z]; };
      order.forEach((n, i) => { at(eye, i).forEach((v, k) => expect(v).toBeCloseTo(at(own, n)[k]!, 3)); });
      expect(eye.pickups).toEqual(own.pickups);
      expect(eye.junk).toEqual(own.junk);
      if (own.arrival) order.forEach((n, i) => expect(eye.arrival!.parking[i]).toMatchObject({ x: own.arrival!.parking[n]!.x, z: own.arrival!.parking[n]!.z }));
    }
  }, 60_000);
  it('la carrera de siempre no cambia: sin amigos hay rivales', () => {
    const r = newRace({ map: MAPS[0]!.id, car: 'colibri', level: 'normal', seed: 1 });
    expect([r.net, r.racers.length, r.racers.some((a) => a.net)]).toEqual([false, 8, false]);
  });
});

describe('DAKART: los eventos', () => {
  const AT = 10_000_000, ev: DakartEvent = { code: 'ACDEF', name: 'Copa del Polvo', map: 'duna', level: 'dificil', at: AT, note: '', sponsors: ['Mamut Herd'] };
  const at = (t: number) => { const clock = { t }, room = new Room('ACDEF', () => clock.t, () => 0.4, ev), come = (k: string, extra = {}): [Fake, number | null] => { const p = new Fake(); return [p, room.enter(p, JSON.stringify({ ...JSON.parse(hello(k, k)), ...extra }), false)]; }; return { clock, room, come }; };
  it('antes de abrir no entra nadie, y nadie puede crear una sala con su código', () => {
    const { clock, room, come } = at(AT - DOORS - 1);
    expect(come('Ana')[0].last('error')?.why).toBe('temprano');
    clock.t += 2;
    const thief = new Fake();
    expect([room.enter(thief, hello('otro'), true), thief.last('error')?.why]).toEqual([null, 'ocupada']);
    expect(come('Ana')[1]).not.toBeNull();
  });
  it('nadie la manda, y sale sola a la hora exacta con la ruta que mostró la previa', () => {
    const { clock, room, come } = at(AT - 60_000), [a, ia] = come('Ana'), [b, ib] = come('Beto'), [eye] = come('Ojo', { ver: true });
    expect(a.last('sala')).toMatchObject({ host: 0, map: 'duna', level: 'dificil', event: { name: 'Copa del Polvo' } });
    for (const m of [{ t: 'arranca' }, { t: 'plan', map: 'nevado', level: 'facil' }, { t: 'cierra' }]) room.message(ia!, JSON.stringify(m));
    expect([room.phase, room.map]).toEqual(['espera', 'duna']);
    clock.t = AT - WARM - 1; room.tick();
    expect(room.phase).toBe('espera');
    clock.t += 1; room.tick();
    expect([room.phase, b.last('arranca')?.seed, eye.last('arranca')?.grid.length]).toEqual(['carga', seedOf('ACDEF'), 2]);
    clock.t += 3000;
    for (const i of [ia, ib]) room.message(i!, JSON.stringify({ t: 'listo' }));
    expect([room.phase, a.last('ya')?.at, eye.last('ya')?.at]).toEqual(['carrera', AT, AT]);
    clock.t = AT + 90_000;
    for (const i of [ia, ib]) room.message(i!, JSON.stringify({ t: 'llego', time: 90 }));
    // Ya corrido, queda como una sala cualquiera: manda alguien y pueden repetir.
    expect([room.phase, room.event, a.last('sala')?.host, a.last('sala')?.event]).toEqual(['espera', null, ia, undefined]);
  });
  it('el público puede llegar primero, y si a los diez minutos no corrió nadie se cierra', () => {
    const { clock, room, come } = at(AT - 60_000), [eye, id] = come('Ojo', { ver: true });
    expect(id).toBeLessThan(0);
    clock.t = AT - 1000; room.tick();
    expect([room.dead, room.phase]).toEqual([false, 'espera']);
    clock.t = AT + LATE + 1; room.tick();
    expect(eye.last('error')?.why).toBe('vacia');
  });
  it('un carro abandonado no deja la carrera abierta para siempre', () => {
    const { clock, room, come } = at(AT - 5000), [, ia] = come('Ana');
    room.tick(); room.message(ia!, JSON.stringify({ t: 'listo' }));
    clock.t = AT + LONGEST; room.tick();
    expect(room.phase).toBe('carrera');
    clock.t += 1; room.tick();
    expect(room.phase).toBe('espera');
  });
  it('de la base solo pasa lo que está bien, en orden y sin código escondido', () => {
    const row = { code: 'ACDEF', name: ' Copa <b>\u200b ', map: 'duna', level: 'normal', starts_at: '2026-12-30T01:00:00Z', note: 7, sponsors: ['Uno', '', 3, 'Dos'] };
    const list = parseEvents([{ ...row, code: 'HJKLM', starts_at: '2026-12-31T01:00:00Z' }, row, { ...row, code: 'abcde' }, { ...row, map: 'bosque' }, { ...row, starts_at: 'luego' }, null]);
    expect(list.map((e) => e.code)).toEqual(['ACDEF', 'HJKLM']);
    expect(list[0]).toMatchObject({ name: 'Copa b', note: '', sponsors: ['Uno', 'Dos'], at: Date.parse(row.starts_at) });
    expect(parseEvents({})).toEqual([]);
  });
});

describe('DAKART con amigos: los puestos de quien no maneja', () => {
  const at = (race: Race): Uint8Array<ArrayBuffer> => new Uint8Array(pack(race.racers[0]!, race.time, 5).slice().buffer as ArrayBuffer);
  const solo = (): Race => newRace({ map: 'travesia', car: 'toro', level: 'normal', seed: 1, rivals: 0, track: buildTrack(mapById(MAPS[0]!.id)) });
  it('el copiloto y la transmisión no corren, pero reciben la carrera; nadie los espera para la salida', () => {
    const { room, peers, ids, say, clock } = open(4), crew = () => peers[0]!.last('sala')!.crew;
    expect(peers[0]!.last('sala')!.can).toContain('puestos');
    say(1, { t: 'puesto', as: 'copi', con: ids[0] });
    say(2, { t: 'puesto', as: 'tele' });
    say(3, { t: 'puesto', as: 'tele' }); // ya hay quien la lleve
    expect(crew().map((m) => m.post)).toEqual([undefined, 'copi', 'tele', undefined]);
    expect(crew()[1]!.with).toBe(ids[0]);
    say(0, { t: 'arranca' });
    expect(peers[1]!.last('arranca')!.grid.map((g) => g.id).sort()).toEqual([ids[0], ids[3]]);
    say(0, { t: 'listo' }); say(3, { t: 'listo' });
    expect(room.phase).toBe('carrera');
    clock.t += 5000;
    const race = solo(); race.time = 1;
    room.message(ids[0]!, at(race));
    expect([1, 2, 3].map((i) => peers[i]!.raw.length)).toEqual([1, 1, 1]);
    // Ellos no pueden contar posiciones ni llegadas.
    room.message(ids[1]!, at(race));
    say(1, { t: 'llego', time: 1 }); say(2, { t: 'fuera', boom: false });
    expect(peers[0]!.raw).toHaveLength(0);
    expect(crew().slice(1, 3).some((m) => m.finish || m.out)).toBe(false);
    say(0, { t: 'llego', time: 1 }); say(3, { t: 'llego', time: 1 });
    expect(room.phase).toBe('espera');
  });
  it('las señas y la marca le llegan solo a su piloto, y no a cualquier ritmo', () => {
    const { peers, ids, say, clock } = open(3);
    say(1, { t: 'puesto', as: 'copi', con: ids[0] });
    say(1, { t: 'sena', s: 'izq' });
    expect(peers[0]!.last('sena')).toBeUndefined(); // todavía no corren
    say(0, { t: 'arranca' }); say(0, { t: 'listo' }); say(2, { t: 'listo' });
    clock.t += 5000;
    say(1, { t: 'sena', s: 'izq' });
    say(1, { t: 'sena', s: 'der' }); // muy seguida
    expect(peers[0]!.last('sena')).toEqual({ t: 'sena', s: 'izq' });
    clock.t += 300;
    say(1, { t: 'sena', s: 'inventada' });
    say(1, { t: 'marca', at: [12.4, 'x'] });
    expect(peers[0]!.log.filter((m) => m.t === 'sena' || m.t === 'marca')).toHaveLength(1);
    say(1, { t: 'marca', at: [120.4, -88.6] });
    expect(peers[0]!.last('marca')!.at).toEqual([120, -89]);
    clock.t += 300;
    say(2, { t: 'sena', s: 'ojo' }); // un piloto no canta
    expect(peers[2]!.log.some((m) => m.t === 'sena' || m.t === 'marca')).toBe(false);
    expect(peers[0]!.log.filter((m) => m.t === 'sena')).toHaveLength(1);
  });
  it('la toma la ven todos, también quien llega después, y se suelta si quien la lleva se va', () => {
    const { room, peers, ids, say, clock } = open(2), eye = new Fake();
    say(1, { t: 'puesto', as: 'tele' });
    say(0, { t: 'arranca' }); say(0, { t: 'listo' });
    clock.t += 5000;
    say(1, { t: 'toma', cam: 'nave', who: ids[0] });
    say(1, { t: 'toma', cam: 'dron', who: 77 });
    say(0, { t: 'toma', cam: 'dron', who: ids[0] });
    expect(peers[0]!.last('toma')).toBeUndefined();
    say(1, { t: 'toma', cam: 'dron', who: ids[0] });
    expect(peers[0]!.last('toma')).toEqual({ t: 'toma', cam: 'dron', who: ids[0] });
    const id = room.enter(eye, JSON.stringify({ t: 'hola', v: VERSION, key: 'mira------', ver: true }), false)!;
    room.message(id, JSON.stringify({ t: 'listo' }));
    expect(eye.last('toma')!.cam).toBe('dron');
    room.leave(ids[1]!, undefined, true);
    expect(eye.last('toma')!.cam).toBeNull();
  });
  it('si se va el piloto, su copiloto pasa a otro que vaya solo o vuelve a manejar; sin nadie que maneje no se sale', () => {
    const { room, peers, ids, say } = open(3), crew = () => peers[2]!.last('sala')!.crew;
    say(2, { t: 'puesto', as: 'copi', con: ids[1] });
    room.leave(ids[1]!, undefined, true);
    expect(crew().find((m) => m.id === ids[2])!.with).toBe(ids[0]);
    say(0, { t: 'puesto', as: 'tele' });
    expect(crew().find((m) => m.id === ids[2])!.post).toBeUndefined();
    say(2, { t: 'puesto', as: 'copi', con: ids[0] });
    expect(crew().find((m) => m.id === ids[2])!.post).toBeUndefined(); // la transmisión no lleva copiloto
    room.leave(ids[2]!, undefined, true);
    say(0, { t: 'arranca' });
    expect(room.phase).toBe('espera');
  });
  it('quien llega con la carrera andando puede subirse con alguien, y ve cómo va', () => {
    const { room, peers, ids, say, run } = open(2), late = new Fake();
    run();
    const race = solo(); race.time = 1;
    room.message(ids[0]!, at(race));
    const id = room.enter(late, hello('tarde', 'Tarde'), false)!;
    expect(late.last('arranca')).toBeUndefined();
    room.message(id, JSON.stringify({ t: 'puesto', as: 'copi' }));
    expect(late.last('arranca')!.grid).toHaveLength(2);
    room.message(id, JSON.stringify({ t: 'listo' }));
    expect(late.last('ya')).toBeDefined();
    expect(late.raw).toHaveLength(1);
    // Quien está corriendo no puede soltar el volante a mitad de camino.
    say(0, { t: 'puesto', as: 'tele' });
    expect(peers[0]!.last('sala')!.crew[0]!.post).toBeUndefined();
  });
  it('el carro del piloto queda de primero para su copiloto, y el campamento es el mismo para todos', () => {
    const crew = [1, 2, 3].map((id) => ({ id, name: `P${id}`, car: 'toro', paint: 0 })), track = buildTrek('travesia'), make = (o: { me: number; ride?: number }): Race => newRace({ map: 'travesia', car: 'toro', level: 'normal', seed: 1, crew, track, ...o });
    const copi = make({ me: 9, ride: 3 }), pilot = make({ me: 3 });
    expect(copi.racers.map((a) => a.id)).toEqual([3, 1, 2]);
    expect(onlooker(copi)).toBe(true);
    expect([copi.racers[0]!.car.x, copi.racers[0]!.car.z]).toEqual([pilot.racers[0]!.car.x, pilot.racers[0]!.car.z]);
    expect(copi.arrival).toEqual(pilot.arrival);
  }, 30_000);
});
