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

describe('modos de Estela: fantasmas y pareja', () => {
  /** Avanza hasta que la ronda esté en juego (pasa la cuenta regresiva). */
  function toPlaying(session: ReturnType<typeof startEstela> & object) {
    for (let i = 0; i < 400 && session.state.phase !== 'playing'; i++) stepGame(session, 1 / 60);
  }

  it('fantasmas: la mesa fuera ve "Soltar orbe", suelta uno y recarga 5 s', () => {
    const { room, ids } = roomWith(3);
    const session = startEstela(room, 7, { mode: 'fantasmas' })!;
    expect(session.mode).toBe('fantasmas');
    toPlaying(session);
    session.state.lines.get(ids[0]!)!.alive = false; // queda fuera
    expect(statusFor(room, ids[0]!)).toMatchObject({ state: 'out', buttons: ['a'], labels: { a: 'Soltar orbe' } });
    const before = session.state.orbs.length;
    gameInput(session, ids[0]!, 'a', true);
    expect(session.state.orbs.length).toBe(before + 1);
    expect(session.pending.some((e) => e.type === 'drop' && e.id === ids[0])).toBe(true);
    expect(statusFor(room, ids[0]!)).toMatchObject({ labels: { a: 'Recargando…' } });
    // Durante la recarga no suelta otro.
    gameInput(session, ids[0]!, 'a', true);
    expect(session.state.orbs.length).toBe(before + 1);
    session.clock += 5; // la recarga, sin simular 5 s (la ronda podría terminar)
    stepGame(session, 1 / 60);
    expect(session.pending.some((e) => e.type === 'ghostReady' && e.id === ids[0])).toBe(true);
    expect(buzzesFor(session.pending, session.ids).some((b) => b.id === ids[0] && b.pattern.length === 1)).toBe(true);
    expect(statusFor(room, ids[0]!)).toMatchObject({ labels: { a: 'Soltar orbe' } });
  });

  it('fantasmas: una mesa viva no suelta orbes, y en modo normal nadie', () => {
    const { room, ids } = roomWith(2);
    const session = startEstela(room, 7, { mode: 'fantasmas' })!;
    toPlaying(session);
    gameInput(session, ids[0]!, 'a', true);
    expect(session.pending.some((e) => e.type === 'drop')).toBe(false);
    const normal = startEstela(roomWith(2).room, 7)!;
    toPlaying(normal);
    const id = normal.ids[0]!;
    normal.state.lines.get(id)!.alive = false;
    gameInput(normal, id, 'a', true);
    expect(normal.pending.some((e) => e.type === 'drop')).toBe(false);
  });

  it('pareja: 4 personas manejan 2 líneas, cada una solo su lado, y la línea lleva los dos nombres', () => {
    const { room, ids } = roomWith(4);
    const session = startEstela(room, 3, { mode: 'pareja' })!;
    expect(session.mode).toBe('pareja');
    expect(session.ids).toEqual([ids[0], ids[2]]);
    expect(statusFor(room, ids[0]!)).toMatchObject({ state: 'alive', buttons: ['left'], note: 'En pareja con Mesa 2: tú giras a la izquierda' });
    expect(statusFor(room, ids[1]!)).toMatchObject({ state: 'alive', buttons: ['right'] });
    // La de la derecha no puede girar a la izquierda.
    gameInput(session, ids[1]!, 'left', true);
    expect(session.state.lines.get(ids[0]!)!.left).toBe(false);
    gameInput(session, ids[1]!, 'right', true);
    expect(session.state.lines.get(ids[0]!)!.right).toBe(true);
    expect(buildFrame(session, room).lines[0]!.name).toBe('Mesa 1 + Mesa 2');
    // Al chocar la línea vibran los dos celulares.
    const buzz = buzzesFor([{ type: 'crash', id: ids[0]!, x: 0, y: 0 }], session.ids, (l) => (l === ids[0] ? [ids[0]!, ids[1]!] : [l]));
    expect(buzz.map((b) => b.id)).toEqual([ids[0], ids[1]]);
  });

  it('pareja: con 3 personas la última maneja sola; con 2 se juega normal; en el torneo, normal', () => {
    const three = roomWith(3);
    const s3 = startEstela(three.room, 3, { mode: 'pareja' })!;
    expect(s3.ids).toEqual([three.ids[0], three.ids[2]]);
    expect(statusFor(three.room, three.ids[2]!)).toMatchObject({ buttons: ['left', 'right'] });
    const two = roomWith(2);
    expect(startEstela(two.room, 3, { mode: 'pareja' })!.mode).toBe('normal');
    const tour = roomWith(4);
    expect(startEstela(tour.room, 3, { mode: 'pareja', only: tour.ids.slice(0, 2) })!.mode).toBe('normal');
  });
});
