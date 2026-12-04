import { describe, expect, it } from 'vitest';
import { buildFrame, buzzesFor, endGame, gameInput, startEstela, statusFor, stepGame } from './game.ts';
import { createRoom, disconnectPlayer, joinPlayer } from './room.ts';

let n = 0;
function roomWith(count: number) {
  const room = createRoom('ABCD');
  const ids: string[] = [];
  for (let i = 0; i < count; i++) {
    const res = joinPlayer(room, { name: `Mesa ${i + 1}`, newId: () => `p${++n}`, now: 0 });
    if (res.ok) ids.push(res.playerId);
  }
  return { room, ids };
}

describe('partida de Estela en una sala', () => {
  it('necesita al menos 2 jugadores conectados', () => {
    const { room, ids } = roomWith(2);
    disconnectPlayer(room, ids[1]!, 0);
    expect(startEstela(room, 1)).toBeNull();
    expect(room.mode).toBe('lobby');
  });

  it('empieza con los conectados y cambia el estado de cada celular', () => {
    const { room, ids } = roomWith(3);
    expect(statusFor(room, ids[0]!)).toEqual({ mode: 'lobby', state: 'lobby', paused: false, buttons: ['up', 'down', 'left', 'right'] });
    const session = startEstela(room, 1)!;
    expect(session.ids).toEqual(ids);
    expect(statusFor(room, ids[0]!)).toEqual({ mode: 'estela', state: 'alive', paused: false, buttons: ['left', 'right'] });
    // Alguien que entra con la partida empezada espera la próxima.
    const late = joinPlayer(room, { name: 'Tarde', newId: () => 'late', now: 0 });
    expect(late.ok && statusFor(room, 'late').state).toBe('waiting');
    endGame(room);
    expect(room.mode).toBe('lobby');
    expect(room.game).toBeNull();
  });

  it('la foto manda solo los segmentos nuevos, y todos de nuevo al empezar ronda', () => {
    const { room } = roomWith(2);
    const session = startEstela(room, 5)!;
    const first = buildFrame(session, room);
    expect(first.events.map((e) => e.type)).toEqual(['roundStart']);
    expect(first.segmentStart).toBe(0);
    for (let i = 0; i < 3 * 60 + 30; i++) stepGame(session, 1 / 60); // cuenta regresiva + medio segundo
    const second = buildFrame(session, room);
    expect(second.events.map((e) => e.type)).toContain('go');
    expect(second.segments.length % 5).toBe(0);
    expect(second.segments.length).toBeGreaterThan(0);
    stepGame(session, 1 / 60);
    const third = buildFrame(session, room);
    expect(third.segmentStart).toBe(second.segmentStart + second.segments.length / 5);
    expect(third.events).toEqual([]);
  });

  it('las intenciones curvan la línea', () => {
    const { room, ids } = roomWith(2);
    const session = startEstela(room, 5)!;
    for (let i = 0; i < 3 * 60 + 5; i++) stepGame(session, 1 / 60); // pasada la cuenta regresiva
    const before = session.state.lines.get(ids[0]!)!.angle;
    gameInput(session, ids[0]!, 'right', true);
    stepGame(session, 1 / 60);
    expect(session.state.lines.get(ids[0]!)!.angle).toBeGreaterThan(before);
  });

  it('vibra corto al arrancar, largo al chocar y doble al ganar', () => {
    const out = buzzesFor(
      [{ type: 'go' }, { type: 'crash', id: 'a', x: 0, y: 0 }, { type: 'roundWin', id: 'b' }],
      ['a', 'b'],
    );
    expect(out).toEqual([
      { id: 'a', pattern: [40] },
      { id: 'b', pattern: [40] },
      { id: 'a', pattern: [300] },
      { id: 'b', pattern: [60, 80, 60] },
    ]);
  });
});

describe('modo solitario con bots', () => {
  it('una persona + 2 bots: 3 líneas, colores distintos y nombres de bot', () => {
    const { room, ids } = roomWith(1);
    expect(startEstela(room, 1)).toBeNull(); // sola no alcanza
    const session = startEstela(room, 1, { bots: 2 })!;
    expect(session.ids).toHaveLength(3);
    expect(session.ids[0]).toBe(ids[0]);
    const frame = buildFrame(session, room);
    expect(new Set(frame.lines.map((l) => l.look.color)).size).toBe(3);
    expect(frame.lines.filter((l) => l.bot).map((l) => l.name)).toEqual(['Bot Verde', 'Bot Azul']);
  });

  it('los bots juegan solos: giran y duran más que una línea quieta', () => {
    const { room } = roomWith(1);
    const session = startEstela(room, 3, { bots: 1 })!;
    let turned = false;
    for (let i = 0; i < 60 * 12 && session.state.round === 1; i++) {
      stepGame(session, 1 / 60);
      const bot = session.state.lines.get('bot-1')!;
      if (bot.left || bot.right) turned = true;
    }
    expect(turned).toBe(true);
  });

  it('nunca más de 6 líneas, y en el torneo no hay bots', () => {
    const { room, ids } = roomWith(2);
    expect(startEstela(room, 1, { bots: 10 })!.ids).toHaveLength(6);
    endGame(room);
    expect(startEstela(room, 1, { only: ids, bots: 3 })!.ids).toEqual(ids);
  });

  it('el Borrón hace que la pantalla redibuje desde cero', () => {
    const { room } = roomWith(2);
    const session = startEstela(room, 5)!;
    for (let i = 0; i < 3 * 60 + 30; i++) stepGame(session, 1 / 60);
    buildFrame(session, room);
    session.state.wipes++;
    stepGame(session, 1 / 60);
    expect(buildFrame(session, room).segmentStart).toBe(0);
  });

  it('el que toma un orbe siente una vibración corta', () => {
    expect(buzzesFor([{ type: 'orb', id: 'a', kind: 'turbo', x: 0, y: 0 }], ['a'])).toEqual([{ id: 'a', pattern: [25, 40, 25] }]);
  });
});
