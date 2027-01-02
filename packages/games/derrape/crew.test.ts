import { describe, expect, it } from 'vitest';
import { mapById, RALLY_IDS } from './maps.ts';
import { autopilot, due, hear, mine, newRace, RIVALS, stepRace, tickRace, type Race } from './race.ts';
import { rallies, STAGES, taleWith } from './rally.ts';
import { Room, type Peer } from './room.ts';
import { buildTrack } from './track.ts';
import { buildTrek } from './trek.ts';
import { BOT, FEW, LAG, MAX_CREW, N, pack, unpackAll, VERSION, type FromRoom } from './wire.ts';

class Fake implements Peer {
  log: FromRoom[] = [];
  raw: Uint8Array[] = [];
  closed = false;
  send(d: string | Uint8Array): void { if (typeof d === 'string') this.log.push(JSON.parse(d) as FromRoom); else this.raw.push(d); }
  close(): void { this.closed = true; }
  last<T extends FromRoom['t']>(t: T): Extract<FromRoom, { t: T }> { return this.log.filter((m) => m.t === t).at(-1) as Extract<FromRoom, { t: T }>; }
}
const hello = (key: string, more: object = {}): string => JSON.stringify({ t: 'hola', v: VERSION, key: key.padEnd(10, '-'), name: key, car: 'toro', paint: 2, cap: MAX_CREW, rally: true, gear: `equipo-${key}`, ...more });
const BOTS = RIVALS.map(({ name, car, paint, land }) => ({ name, car, paint, land }));
function open(n: number) {
  const clock = { t: 1000 }, room = new Room('ABCDE', () => clock.t, () => 0.4), peers = Array.from({ length: n }, () => new Fake());
  const ids = peers.map((p, i) => room.enter(p, hello(`k${i}`), i === 0)!);
  const say = (i: number, m: object): void => room.message(ids[i]!, JSON.stringify(m));
  const run = (): void => { say(0, { t: 'arranca' }); ids.forEach((_, i) => say(i, { t: 'listo' })); clock.t += 4200; };
  return { clock, room, peers, ids, say, run, sala: () => peers[0]!.last('sala') };
}

describe('DAKART con amigos: quien manda saca gente', () => {
  it('el expulsado sale, se entera, y no vuelve a entrar ni con otra conexión', () => {
    const { room, peers, ids, say, sala } = open(3), again = new Fake(), other = new Fake();
    say(0, { t: 'saca', id: ids[1] });
    expect(sala().crew.map((c) => c.name)).toEqual(['k0', 'k2']);
    expect(peers[1]!.last('error').why).toBe('expulsado');
    expect(peers[1]!.closed).toBe(true);
    expect(room.enter(again, hello('nueva', { gear: 'equipo-k1' }), false)).toBeNull();
    expect(again.last('error').why).toBe('expulsado');
    expect(room.enter(other, hello('k9'), false)).not.toBeNull();
  });
  it('solo saca quien manda, y no se puede sacar a sí mismo', () => {
    const { ids, say, sala } = open(3);
    say(1, { t: 'saca', id: ids[2] });
    say(0, { t: 'saca', id: ids[0] });
    expect(sala().crew).toHaveLength(3);
  });
  it('si el que falta por llegar es el expulsado, la carrera se cierra', () => {
    const { ids, say, run, clock, sala } = open(2);
    run();
    clock.t += 60_000;
    say(0, { t: 'llego', time: 60 });
    expect(sala().phase).toBe('carrera');
    say(0, { t: 'saca', id: ids[1] });
    expect(sala().phase).toBe('espera');
  });
});

describe('DAKART con amigos: rivales de la máquina', () => {
  it('los pone quien manda, corren con todos y habla por ellos solo quien los lleva', () => {
    const { ids, say, run, clock, room, peers, sala } = open(2);
    say(1, { t: 'bots', list: BOTS });
    expect(sala().crew).toHaveLength(2);
    say(0, { t: 'bots', list: BOTS.slice(0, 3) });
    expect(sala().crew.filter((c) => c.bot).map((c) => c.id)).toEqual([BOT, BOT + 1, BOT + 2]);
    run();
    const go = peers[1]!.last('arranca');
    expect(go.drive).toBe(ids[0]);
    expect(go.grid).toHaveLength(5);
    const r = newRace({ map: 'costa', car: 'toro', level: 'normal', seed: 1, rivals: 0, track: buildTrack(mapById('costa')) }), v = pack(r.racers[0]!, 1, 1);
    v[N.id] = BOT + 1;
    peers[0]!.raw.length = peers[1]!.raw.length = 0;
    room.message(ids[1]!, v.slice().buffer as ArrayBuffer);
    expect(peers[0]!.raw).toHaveLength(0);
    room.message(ids[0]!, v.slice().buffer as ArrayBuffer);
    expect(unpackAll(peers[1]!.raw[0]!)[0]![N.id]).toBe(BOT + 1);
    clock.t += 50_000;
    // La hora de uno de la máquina puede ser más tarde: se calcula. La de una persona no.
    say(0, { t: 'llego', time: 80, id: BOT });
    say(1, { t: 'llego', time: 80, id: BOT + 1 });
    expect(sala().crew.find((c) => c.id === BOT)!.finish).toBe(80);
    expect(sala().crew.find((c) => c.id === BOT + 1)!.finish).toBe(0);
  });
  it('la carrera no espera para siempre a los de la máquina', () => {
    const { say, run, clock, room, sala } = open(1);
    say(0, { t: 'bots', list: BOTS });
    run();
    clock.t += 50_000;
    say(0, { t: 'llego', time: 50 });
    room.tick();
    expect(sala().phase).toBe('carrera');
    clock.t += 9000;
    room.tick();
    expect(sala().phase).toBe('espera');
  });
  it('si se va quien los lleva, los que corrían quedan fuera y los demás siguen', () => {
    const { ids, say, run, room, peers } = open(2);
    say(0, { t: 'bots', list: BOTS.slice(0, 2) });
    run();
    room.leave(ids[0]!, undefined, true);
    const s = peers[1]!.last('sala');
    expect(s.phase).toBe('carrera');
    expect(s.host).toBe(ids[1]);
    expect(s.crew.filter((c) => c.bot).every((c) => c.out)).toBe(true);
  });
  it('una persona que llega a la sala llena toma el puesto de uno de la máquina', () => {
    const { room, say, sala } = open(1), old = Array.from({ length: 2 }, () => new Fake());
    say(0, { t: 'bots', list: BOTS });
    expect(sala().crew).toHaveLength(FEW);
    for (const [i, p] of old.entries()) expect(room.enter(p, hello(`viejo${i}`, { cap: undefined }), false)).not.toBeNull();
    expect(sala().crew).toHaveLength(FEW);
    expect(sala().crew.filter((c) => c.bot)).toHaveLength(5);
  });
  it('en el computador de quien los lleva corren de verdad, y el amigo los ve donde van', () => {
    const track = buildTrek('travesia'), crew = [{ id: 1, name: 'Ana', car: 'toro', paint: 0 }, { id: 2, name: 'Beto', car: 'toro', paint: 1 }, ...BOTS.slice(0, 2).map((b, i) => ({ ...b, id: BOT + i }))];
    const o = { map: 'travesia', car: 'toro', level: 'normal' as const, seed: 5, track, crew }, a = newRace({ ...o, name: 'Ana', me: 1, drive: true }), b = newRace({ ...o, name: 'Beto', me: 2 });
    expect(mine(a).map((q) => q.name)).toEqual(['Nadia Vela', 'El Tuerto']);
    expect(mine(b)).toEqual([]);
    // Lo que hay en la vía es lo mismo para los dos.
    expect(b.pickups.map((p) => p.s)).toEqual(a.pickups.map((p) => p.s));
    for (const q of a.racers) { const w = b.racers.find((z) => z.name === q.name)!; expect(Math.hypot(w.car.x - q.car.x, w.car.z - q.car.z), q.name).toBeLessThan(0.01); }
    const put = (r: Race, to: Race, who: number[], ids: number[]): void => who.forEach((n, k) => { const c = r.racers[n]!, v = pack(c, r.time, 1000 + c.car.s); v[N.id] = ids[k]!; hear(to, v); });
    for (let i = 0; i < 60 * 25; i++) {
      tickRace(a, autopilot(a, 0.9), 1 / 60); tickRace(b, autopilot(b, 0.9), 1 / 60);
      a.events.length = b.events.length = 0;
      if (i % 4 === 0) { put(a, b, [0, 1, 2], [1, BOT, BOT + 1]); put(b, a, [0], [2]); }
    }
    for (const n of [1, 2]) {
      const p = a.racers[n]!, q = b.racers.find((z) => z.id === p.id)!;
      expect(p.car.s, p.name).toBeGreaterThan(200);
      expect(Math.hypot(p.car.x - q.car.x, p.car.z - q.car.z), p.name).toBeLessThan(6);
      expect(due(a, p)).toBeGreaterThan(a.time);
    }
  }, 60_000);
});

describe('DAKART con amigos: el rally', () => {
  it('la sala y el rally tienen las mismas etapas', () => { expect(STAGES.map((s) => s.map)).toEqual([...RALLY_IDS[2026]]); });
  it('las etapas van en orden, los tiempos se suman y quien no llega queda atrás', () => {
    const { say, run, clock, sala, peers } = open(2), stage = (a: number, b: number | null): void => {
      run(); clock.t += a * 1000; say(0, { t: 'llego', time: a });
      if (b === null) say(1, { t: 'fuera', boom: false }); else { clock.t += (b - a) * 1000; say(1, { t: 'llego', time: b }); }
    };
    say(1, { t: 'plan', map: 'costa', level: 'normal', rally: 0 });
    expect(sala().rally).toBeUndefined();
    say(0, { t: 'plan', map: 'costa', level: 'normal', rally: 0 });
    expect(sala()).toMatchObject({ map: 'rally1', rally: { stage: 0, ran: 0 } });
    stage(200, 210);
    expect(peers[1]!.last('arranca')).toMatchObject({ map: 'rally1', stage: 0 });
    expect(sala()).toMatchObject({ phase: 'espera', map: 'rally2', rally: { stage: 1, ran: 1 } });
    stage(300, null);
    expect(sala().crew.map((c) => c.total)).toEqual([500, 210 + 300 + LAG]);
  });
  it('si nadie termina la etapa, se repite', () => {
    const { say, run, sala } = open(2);
    say(0, { t: 'plan', map: 'rally1', level: 'normal', rally: 4 });
    run();
    say(0, { t: 'cierra' });
    expect(sala()).toMatchObject({ phase: 'espera', rally: { stage: 4, ran: 0 } });
    expect(sala().crew[0]!.total).toBeUndefined();
  });
  it('quien entra a mitad arranca con el tiempo del último, y al acabar las catorce no hay más salidas', () => {
    const { say, run, clock, sala, room } = open(1), late = new Fake();
    say(0, { t: 'plan', map: 'rally1', level: 'normal', rally: 12 });
    run(); clock.t += 100_000; say(0, { t: 'llego', time: 100 });
    const id = room.enter(late, hello('tarde'), false)!;
    say(0, { t: 'arranca' }); say(0, { t: 'listo' }); room.message(id, JSON.stringify({ t: 'listo' })); clock.t += 4200;
    clock.t += 100_000; say(0, { t: 'llego', time: 100 }); room.message(id, JSON.stringify({ t: 'llego', time: 100 }));
    expect(sala().crew.map((c) => c.total)).toEqual([200, 200]);
    expect(sala().rally).toEqual({ stage: 14, ran: 2 });
    say(0, { t: 'arranca' });
    expect(sala().phase).toBe('espera');
    say(0, { t: 'plan', map: 'costa', level: 'normal', rally: null });
    expect(sala()).toMatchObject({ map: 'costa' });
    expect(sala().rally).toBeUndefined();
  });
  it('un juego que no sabe del rally no lo estropea: ni se ofrece con él, ni entra después', () => {
    const { room, say, sala } = open(1), old = new Fake(), later = new Fake(), id = room.enter(old, hello('viejo', { rally: undefined }), false)!;
    expect(sala().can).toEqual(['saca', 'bots', 'voz', 'puestos']);
    say(0, { t: 'plan', map: 'costa', level: 'normal', rally: 0 });
    expect(sala().rally).toBeUndefined();
    room.leave(id, undefined, true);
    say(0, { t: 'plan', map: 'costa', level: 'normal', rally: 0 });
    expect(room.enter(later, hello('viejo2', { rally: undefined }), false)).toBeNull();
    expect(later.last('error').why).toBe('version');
  });
  it('el rally de 2027 se corre si todos lo traen: con sus etapas, sus tiempos y su final', () => {
    const { room, clock } = open(0), both = { years: [2026, 2027] }, host = new Fake(), old = new Fake(), ana = new Fake();
    const one = room.enter(host, hello('dueno', both), true)!, id = room.enter(old, hello('viejo'), false)!;
    const send = (who: number, m: object): void => room.message(who, JSON.stringify(m)), now = (): Extract<FromRoom, { t: 'sala' }> => host.last('sala');
    const plan = (rally: number | null): void => send(one, { t: 'plan', map: 'costa', level: 'normal', rally, year: 2027 });
    plan(0);
    expect(now().can).not.toContain('rally27');
    expect(now().rally).toBeUndefined();
    room.leave(id, undefined, true);
    const two = room.enter(ana, hello('ana', both), false)!;
    plan(9);
    expect(now()).toMatchObject({ map: 'arabia10', rally: { stage: 9, ran: 0, year: 2027 } });
    expect(room.enter(new Fake(), hello('otro'), false)).toBeNull();
    send(one, { t: 'arranca' });
    expect(ana.last('arranca')).toMatchObject({ map: 'arabia10', stage: 9, year: 2027 });
    for (const q of [one, two]) send(q, { t: 'listo' });
    clock.t += 4200 + 100_000;
    for (const q of [one, two]) send(q, { t: 'llego', time: 100 });
    expect(now().rally).toEqual({ stage: 10, ran: 1, year: 2027 });
    send(one, { t: 'arranca' });
    expect(now().phase).toBe('espera');
    plan(null);
    expect(now().rally).toBeUndefined();
    expect(now().map).toBe('costa');
  });
  it('con amigos nadie nombra a un rival que no corre, y siempre queda qué decir', () => {
    for (const { year, stages } of rallies()) for (let n = 0; n < stages.length; n++) for (const names of [[], RIVALS.slice(0, 2).map((v) => v.name), RIVALS.map((v) => v.name)]) {
      const said = taleWith(n, names, year)!.cues.flatMap((c) => c.say ?? []), gone = RIVALS.map((v) => v.name).filter((q) => !names.includes(q));
      expect(said.length, `${year}, etapa ${n + 1}`).toBeGreaterThan(5);
      for (const [who, text] of said) for (const g of gone) expect(`${who}: ${text}`).not.toContain(g);
    }
    expect([taleWith(14, []), taleWith(10, [], 2027)]).toEqual([null, null]);
  });
  it('en la etapa hablan por la ruta y se puede reparar en plena vía', () => {
    const track = buildTrek('rally1'), r = newRace({ map: 'rally1', car: 'toro', level: 'normal', seed: 5, track, crew: [{ id: 1, name: 'Ana', car: 'toro', paint: 0 }, { id: 2, name: 'Beto', car: 'toro', paint: 1 }], me: 1, tale: taleWith(0, [])! });
    let said = 0;
    r.time = -0.1;
    for (let i = 0; i < 60 * 40; i++) { stepRace(r, autopilot(r, 0.9)); said += r.events.filter((e) => e.type === 'voz').length; r.events.length = 0; }
    expect(said).toBeGreaterThan(0);
    r.racers[0]!.health = 40;
    stepRace(r, autopilot(r, 0.9));
    expect(r.trek!.needs).toBe(true);
  }, 60_000);
});
