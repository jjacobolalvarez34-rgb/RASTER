import { describe, expect, it } from 'vitest';
import { CONFIG } from '@raster/games/oruga';
import { statusFor } from './game.ts';
import { createRoom, joinPlayer } from './room.ts';
import { buildOrugaFrame, endOruga, orugaBuzzes, orugaGameInput, orugaOver, orugaResults, startOruga, stepOruga } from './oruga.ts';

let n = 0;
function roomWith(count: number) {
  const room = createRoom('ORUG');
  const ids: string[] = [];
  for (let i = 0; i < count; i++) {
    const res = joinPlayer(room, { name: `Mesa ${i + 1}`, newId: () => `o${++n}`, now: 0 });
    if (res.ok) ids.push(res.playerId);
  }
  return { room, ids };
}

const DT = 1 / 60;
function run(session: Parameters<typeof stepOruga>[0], seconds: number) {
  for (let i = 0; i < Math.round(seconds / DT); i++) stepOruga(session, DT);
}

describe('partida de ORUGA en una sala', () => {
  it('empieza en la pared con los conectados y el celular muestra Disparar y Cambiar (un tanque no salta)', () => {
    const { room, ids } = roomWith(2);
    const session = startOruga(room, 1, { corners: null })!;
    expect(room.mode).toBe('oruga');
    expect(session.ids).toEqual(ids);
    expect(session.state.plane.name).toBe('Pared');
    // Sin repisas metidas en la franja de las lomas.
    const p = session.state.plane;
    expect(p.ledges.every((l) => Math.max(l.y1, l.y2) < p.h * (1 - CONFIG.hillMax) - 60)).toBe(true);
    expect(statusFor(room, ids[0]!)).toMatchObject({
      mode: 'oruga',
      state: 'alive',
      buttons: ['up', 'down', 'left', 'right', 'a', 'b'],
      labels: { a: 'Disparar', b: 'Cambiar' },
    });
    endOruga(room);
    expect(room.mode).toBe('lobby');
    expect(room.oruga).toBeNull();
  });

  it('sin nadie conectado no empieza', () => {
    const { room } = roomWith(0);
    expect(startOruga(room, 1, { corners: null })).toBeNull();
    expect(room.mode).toBe('lobby');
  });

  it('la tierra viaja la primera vez, cuando cambia y cada tanto; no en cada cuadro', () => {
    const { room } = roomWith(2);
    const session = startOruga(room, 1, { corners: null })!;
    const first = buildOrugaFrame(session, room);
    expect(first.ground?.length).toBe(session.state.ground.length);
    expect(first.col).toBe(CONFIG.col);
    stepOruga(session, DT);
    expect(buildOrugaFrame(session, room).ground).toBeUndefined();
    // Empieza la ronda: lomas nuevas → viajan.
    run(session, CONFIG.intro);
    const sent = buildOrugaFrame(session, room);
    expect(sent.phase).toBe('play');
    expect(sent.ground).toBeDefined();
    stepOruga(session, DT);
    expect(buildOrugaFrame(session, room).ground).toBeUndefined();
    // Pasado un segundo vuelve a viajar aunque no cambie (pantalla que llegó tarde).
    run(session, 1.05);
    expect(buildOrugaFrame(session, room).ground).toBeDefined();
  });

  it('el disparo (al soltar A) llega en el cuadro y la bala vuela', () => {
    const { room, ids } = roomWith(2);
    const session = startOruga(room, 1, { corners: null })!;
    run(session, CONFIG.intro + 0.5);
    buildOrugaFrame(session, room);
    orugaGameInput(session, ids[0]!, 'a', true);
    run(session, 0.4);
    const charging = buildOrugaFrame(session, room).tanks.find((t) => t.id === ids[0]);
    expect(charging!.power).toBeGreaterThan(0);
    orugaGameInput(session, ids[0]!, 'a', false);
    const frame = buildOrugaFrame(session, room);
    expect(frame.events.some((e) => e.type === 'fire' && e.id === ids[0])).toBe(true);
    expect(frame.shells).toHaveLength(1);
    expect(frame.shells[0]!.by).toBe(ids[0]);
  });

  it('vibra al recibir un golpe, al caer y al ganar', () => {
    const out = orugaBuzzes(
      [
        { type: 'hit', id: 'a', damage: 20 },
        { type: 'destroyed', id: 'a', by: 'b', x: 0, y: 0 },
        { type: 'roundOver', n: 1, winner: 'b' },
        { type: 'over', winner: 'b' },
      ],
      ['a', 'b'],
    );
    expect(out.map((o) => o.id)).toEqual(['a', 'a', 'b', 'b', 'b']);
    expect(out[1]!.pattern).toEqual([250]);
  });

  it('al terminar, la tabla anota las rondas ganadas y quién ganó', () => {
    const { room, ids } = roomWith(2);
    const session = startOruga(room, 1, { corners: null })!;
    const s = session.state;
    s.tanks.get(ids[1]!)!.wins = CONFIG.target;
    s.tanks.get(ids[1]!)!.score = 300;
    s.phase = 'over';
    s.winner = ids[1]!;
    expect(orugaOver(session)).toBe(true);
    expect(orugaResults(session)).toEqual([
      { id: ids[0], points: 0, roundWins: 0, won: false },
      { id: ids[1], points: 300, roundWins: CONFIG.target, won: true },
    ]);
  });

  it('solo: entran 2 bots con colores libres, se ven en la foto y no van a la tabla de la noche', () => {
    const { room, ids } = roomWith(1);
    const session = startOruga(room, 4, { corners: null })!;
    expect(session.ids).toHaveLength(3);
    const frame = buildOrugaFrame(session, room);
    const bots = frame.tanks.filter((t) => t.id.startsWith('bot-'));
    expect(bots).toHaveLength(2);
    expect(bots.every((b) => b.name.startsWith('Bot '))).toBe(true);
    const me = frame.tanks.find((t) => t.id === ids[0])!;
    expect(bots.map((b) => b.look.color)).not.toContain(me.look.color);
    run(session, 30);
    expect(orugaResults(session).map((r) => r.id)).toEqual(ids);
  });

  it('con dos personas no hay bots', () => {
    const { room } = roomWith(2);
    const session = startOruga(room, 4, { corners: null })!;
    expect(session.bots.size).toBe(0);
  });

  it('juntos contra la máquina: los bots completan los 4 tanques (al menos uno) y la foto lo dice', () => {
    const { room } = roomWith(2);
    const session = startOruga(room, 4, { corners: null }, 'equipos')!;
    expect(session.bots.size).toBe(2);
    const frame = buildOrugaFrame(session, room);
    expect(frame.teams).toBe(true);
    expect(frame.tanks.filter((t) => t.bot)).toHaveLength(2);
    const four = roomWith(4);
    const s4 = startOruga(four.room, 4, { corners: null }, 'equipos')!;
    expect(s4.ids).toHaveLength(4);
    expect(s4.bots.size).toBe(1);
  });

  it('juntos contra la máquina con una persona: en fácil un bot, en normal dos, en difícil tres', () => {
    const count = (level: 'facil' | 'normal' | 'dificil') => startOruga(roomWith(1).room, 4, { corners: null }, 'equipos', level)!.bots.size;
    expect(count('facil')).toBe(1);
    expect(count('normal')).toBe(2);
    expect(count('dificil')).toBe(3);
  });
});

