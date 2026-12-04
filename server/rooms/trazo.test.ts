import { describe, expect, it } from 'vitest';
import type { NormQuad } from '@raster/shared';
import { statusFor } from './game.ts';
import { createRoom, joinPlayer } from './room.ts';
import { buildTrazoFrame, endTrazo, startTrazo, stepTrazo, trazoBuzzes, trazoGameInput } from './trazo.ts';

let n = 0;
function roomWith(count: number) {
  const room = createRoom('TRZO');
  const ids: string[] = [];
  for (let i = 0; i < count; i++) {
    const res = joinPlayer(room, { name: `Mesa ${i + 1}`, newId: () => `t${++n}`, now: 0 });
    if (res.ok) ids.push(res.playerId);
  }
  return { room, ids };
}

const front: NormQuad = [
  { x: 0.42, y: 0.6 },
  { x: 0.57, y: 0.6 },
  { x: 0.57, y: 1 },
  { x: 0.42, y: 1 },
];

describe('partida de TRAZO en una sala', () => {
  it('se juega desde 1 persona, con las caras de la calibración', () => {
    const { room, ids } = roomWith(1);
    const session = startTrazo(room, 1, { corners: null, faces: [{ name: 'Frente', corners: front }] })!;
    expect(room.mode).toBe('trazo');
    expect(session.state.planes.map((p) => p.name)).toEqual(['Pared', 'Frente']);
    expect(statusFor(room, ids[0]!)).toMatchObject({
      mode: 'trazo',
      state: 'alive',
      buttons: ['up', 'down', 'left', 'right', 'a'],
      labels: { up: 'Saltar', down: 'Bajar', a: 'Atacar' },
    });
    endTrazo(room);
    expect(room.mode).toBe('lobby');
    expect(room.trazo).toBeNull();
  });

  it('sin nadie conectado no empieza', () => {
    const { room } = roomWith(0);
    expect(startTrazo(room, 1, { corners: null, faces: [] })).toBeNull();
    expect(room.mode).toBe('lobby');
  });

  it('la foto lleva superficies normalizadas, héroes con su color y los eventos una sola vez', () => {
    const { room, ids } = roomWith(2);
    const session = startTrazo(room, 3, { corners: null, faces: [{ name: 'Frente', corners: front }] })!;
    trazoGameInput(session, ids[0]!, 'right', true);
    for (let i = 0; i < 60 * 4; i++) stepTrazo(session, 1 / 60);
    const frame = buildTrazoFrame(session, room);
    expect(frame.planes[1]!.quad).toEqual([0.42, 0.6, 0.57, 0.6, 0.57, 1, 0.42, 1]);
    expect(frame.heroes).toHaveLength(2);
    expect(frame.heroes[0]!.look).toEqual(room.players.get(ids[0]!)!.look);
    expect(frame.phase).toBe('wave');
    expect(frame.events.some((e) => e.type === 'wave')).toBe(true);
    expect(buildTrazoFrame(session, room).events).toEqual([]);
  });

  it('el corte del arma llega a la pantalla aunque la lógica dé un paso antes de mandar la foto', () => {
    const { room, ids } = roomWith(1);
    const session = startTrazo(room, 5, { corners: null, faces: [] })!;
    stepTrazo(session, 1 / 60);
    buildTrazoFrame(session, room);
    trazoGameInput(session, ids[0]!, 'a', true);
    stepTrazo(session, 1 / 60);
    const events = buildTrazoFrame(session, room).events;
    expect(events.filter((e) => e.type === 'swing')).toEqual([{ type: 'swing', id: ids[0], weapon: 'espada' }]);
  });

  it('vibra al tumbar una sombra y al caer', () => {
    const out = trazoBuzzes(
      [
        { type: 'kill', id: 'f1', kind: 'sombra', plane: 0, x: 0, y: 0, vx: 0, face: 1, by: 'a' },
        { type: 'heroDown', id: 'b', plane: 0, x: 0, y: 0, vx: 0, face: 1 },
      ],
      ['a', 'b'],
    );
    expect(out).toEqual([
      { id: 'a', pattern: [30] },
      { id: 'b', pattern: [250] },
    ]);
  });
});
