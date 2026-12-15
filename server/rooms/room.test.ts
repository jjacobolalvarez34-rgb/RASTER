import { describe, expect, it } from 'vitest';
import { DEFAULT_CARD, DOT_RADIUS, DOT_SPEED, MAX_PLAYERS, PLAYER_GRACE_MS, SAMPLE_AVATARS, WORLD } from '@raster/shared';
import { applyInput, CARD_MIN_MS, connectedCount, createRoom, disconnectPlayer, joinPlayer, roomCards, setPlayerCard, snapshot, step } from './room.ts';

let n = 0;
const newId = () => `p${++n}`;
const NOW = 1_000_000;

function join(room: ReturnType<typeof createRoom>, extra: Partial<Parameters<typeof joinPlayer>[1]> = {}) {
  const res = joinPlayer(room, { name: 'Ana', newId, now: NOW, ...extra });
  if (!res.ok) throw new Error(res.error);
  return res;
}

describe('entrar a la sala', () => {
  it('cada jugador recibe un look (color + forma) distinto', () => {
    const room = createRoom('ABCD');
    const looks = Array.from({ length: MAX_PLAYERS }, () => join(room).look);
    const keys = new Set(looks.map((l) => `${l.color}-${l.shape}`));
    expect(keys.size).toBe(MAX_PLAYERS);
  });

  it('los 4 primeros tienen los 4 colores', () => {
    const room = createRoom('ABCD');
    const colors = Array.from({ length: 4 }, () => join(room).look.color);
    expect(new Set(colors)).toEqual(new Set(['red', 'green', 'blue', 'white']));
  });

  it('rechaza al jugador que no cabe', () => {
    const room = createRoom('ABCD');
    for (let i = 0; i < MAX_PLAYERS; i++) join(room);
    expect(joinPlayer(room, { name: 'X', newId, now: NOW })).toEqual({ ok: false, error: 'room-full' });
  });

  it('limpia el nombre y pone uno por defecto si viene vacío', () => {
    const room = createRoom('ABCD');
    expect(join(room, { name: '  Mesa\n  cuatro  ' }).name).toBe('Mesa cuatro');
    expect(join(room, { name: '' }).name).toMatch(/^Jugador \d$/);
    expect(join(room, { name: 42 }).name).toMatch(/^Jugador \d$/);
    expect([...join(room, { name: 'x'.repeat(40) }).name]).toHaveLength(14);
  });
});

describe('reconexión', () => {
  it('desde la misma pestaña recupera el mismo jugador, color y posición', () => {
    const room = createRoom('ABCD');
    const first = join(room);
    applyInput(room, first.playerId, 'right', true);
    step(room, 0.5, NOW);
    const x = room.players.get(first.playerId)!.x;
    disconnectPlayer(room, first.playerId, NOW);

    const again = join(room, { playerId: first.playerId, sameTab: true });
    expect(again).toMatchObject({ playerId: first.playerId, look: first.look, rejoined: true });
    expect(room.players.get(first.playerId)!.x).toBe(x);
    expect(room.players.size).toBe(1);
  });

  it('la misma pestaña puede reemplazar una conexión que sigue viva (recarga)', () => {
    const room = createRoom('ABCD');
    const first = join(room);
    const again = join(room, { playerId: first.playerId, sameTab: true });
    expect(again.rejoined).toBe(true);
    expect(room.players.size).toBe(1);
  });

  it('otra pestaña con el mismo id entra como jugador nuevo si el original sigue conectado', () => {
    const room = createRoom('ABCD');
    const first = join(room);
    const other = join(room, { playerId: first.playerId, sameTab: false });
    expect(other.rejoined).toBe(false);
    expect(other.playerId).not.toBe(first.playerId);
    expect(room.players.size).toBe(2);
  });

  it('otra pestaña recupera al jugador si estaba desconectado (celular que volvió a escanear)', () => {
    const room = createRoom('ABCD');
    const first = join(room);
    disconnectPlayer(room, first.playerId, NOW);
    expect(join(room, { playerId: first.playerId, sameTab: false }).playerId).toBe(first.playerId);
  });

  it('al desconectarse deja de moverse', () => {
    const room = createRoom('ABCD');
    const p = join(room);
    applyInput(room, p.playerId, 'right', true);
    disconnectPlayer(room, p.playerId, NOW);
    const x = room.players.get(p.playerId)!.x;
    step(room, 1, NOW);
    expect(room.players.get(p.playerId)!.x).toBe(x);
    expect(connectedCount(room)).toBe(0);
  });

  it('borra al desconectado después del tiempo de gracia', () => {
    const room = createRoom('ABCD');
    const p = join(room);
    disconnectPlayer(room, p.playerId, NOW);
    step(room, 0.016, NOW + PLAYER_GRACE_MS - 1);
    expect(room.players.size).toBe(1);
    step(room, 0.016, NOW + PLAYER_GRACE_MS + 1);
    expect(room.players.size).toBe(0);
  });

  it('un desconectado no puede mandar intenciones', () => {
    const room = createRoom('ABCD');
    const p = join(room);
    disconnectPlayer(room, p.playerId, NOW);
    expect(applyInput(room, p.playerId, 'up', true)).toBe(false);
  });
});

describe('movimiento', () => {
  it('se mueve a la velocidad fija mientras el botón está apretado', () => {
    const room = createRoom('ABCD');
    const p = join(room);
    const start = room.players.get(p.playerId)!.x;
    applyInput(room, p.playerId, 'right', true);
    step(room, 0.1, NOW);
    expect(room.players.get(p.playerId)!.x).toBeCloseTo(start + DOT_SPEED * 0.1);
    applyInput(room, p.playerId, 'right', false);
    step(room, 0.1, NOW);
    expect(room.players.get(p.playerId)!.x).toBeCloseTo(start + DOT_SPEED * 0.1);
  });

  it('en diagonal no va más rápido', () => {
    const room = createRoom('ABCD');
    const p = join(room);
    applyInput(room, p.playerId, 'right', true);
    applyInput(room, p.playerId, 'down', true);
    const pl = room.players.get(p.playerId)!;
    expect(Math.hypot(pl.vx, pl.vy)).toBeCloseTo(DOT_SPEED);
  });

  it('izquierda + derecha a la vez se anulan', () => {
    const room = createRoom('ABCD');
    const p = join(room);
    applyInput(room, p.playerId, 'left', true);
    applyInput(room, p.playerId, 'right', true);
    expect(room.players.get(p.playerId)!.vx).toBe(0);
  });

  it('no se sale del mundo', () => {
    const room = createRoom('ABCD');
    const p = join(room);
    applyInput(room, p.playerId, 'left', true);
    applyInput(room, p.playerId, 'up', true);
    for (let i = 0; i < 100; i++) step(room, 0.1, NOW);
    const pl = room.players.get(p.playerId)!;
    expect(pl.x).toBe(DOT_RADIUS);
    expect(pl.y).toBe(DOT_RADIUS);
    applyInput(room, p.playerId, 'left', false);
    applyInput(room, p.playerId, 'up', false);
    applyInput(room, p.playerId, 'right', true);
    applyInput(room, p.playerId, 'down', true);
    for (let i = 0; i < 100; i++) step(room, 0.1, NOW);
    expect(pl.x).toBe(WORLD.width - DOT_RADIUS);
    expect(pl.y).toBe(WORLD.height - DOT_RADIUS);
  });

  it('es determinista: mismas intenciones, mismo resultado', () => {
    const run = () => {
      const room = createRoom('ABCD');
      const p = join(room);
      applyInput(room, p.playerId, 'down', true);
      for (let i = 0; i < 30; i++) step(room, 1 / 60, NOW);
      applyInput(room, p.playerId, 'right', true);
      for (let i = 0; i < 30; i++) step(room, 1 / 60, NOW);
      const s = snapshot(room, NOW).players[0]!;
      return [s.x, s.y];
    };
    expect(run()).toEqual(run());
  });
});

describe('foto para la pantalla', () => {
  it('trae a todos ordenados por look, con velocidad y estado de conexión', () => {
    const room = createRoom('ABCD');
    const a = join(room, { name: 'A' });
    join(room, { name: 'B' });
    applyInput(room, a.playerId, 'up', true);
    const s = snapshot(room, NOW);
    expect(s.code).toBe('ABCD');
    expect(s.time).toBe(NOW);
    expect(s.players.map((p) => p.name)).toEqual(['A', 'B']);
    expect(s.players[0]).toMatchObject({ vx: 0, vy: -DOT_SPEED, connected: true });
  });
});

describe('tarjeta del jugador (D-067)', () => {
  it('se valida, se guarda y solo avisa si cambió', () => {
    const room = createRoom('ABCD');
    const { playerId } = join(room);
    expect(roomCards(room)).toEqual({});
    expect(setPlayerCard(room, playerId, { avatar: SAMPLE_AVATARS[1]!.avatar, frame: 'doble', badges: ['cumbre'] }, NOW)).toBe(true);
    // Las insignias que no tiene no pasan; lo raro vuelve al valor de base.
    expect(roomCards(room)[playerId]).toEqual({ ...DEFAULT_CARD, avatar: SAMPLE_AVATARS[1]!.avatar, frame: 'doble', badges: [] });
    // Lo mismo otra vez: no avisa.
    expect(setPlayerCard(room, playerId, { avatar: SAMPLE_AVATARS[1]!.avatar, frame: 'doble' }, NOW + CARD_MIN_MS)).toBe(false);
    // Muy seguido: se ignora.
    expect(setPlayerCard(room, playerId, { frame: 'escalera' }, NOW + CARD_MIN_MS + 10)).toBe(false);
    expect(roomCards(room)[playerId]!.frame).toBe('doble');
    expect(setPlayerCard(room, playerId, { frame: 'escalera' }, NOW + 3 * CARD_MIN_MS)).toBe(true);
    expect(setPlayerCard(room, 'nadie', {}, NOW)).toBe(false);
  });
});
