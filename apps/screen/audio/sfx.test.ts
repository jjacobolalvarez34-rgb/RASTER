import { describe, expect, it } from 'vitest';
import { estelaSounds, riscoSounds, trazoSounds } from './sfx.ts';

describe('sonidos de la pantalla', () => {
  it('RISCO: cada evento con su sonido, los desconocidos callan y no se apilan', () => {
    expect(riscoSounds(['jump', 'respawn', 'fragment', 'land', 'land'])).toEqual(['riscoJump', 'riscoFragment', 'riscoLand']);
  });

  it('TRAZO: cada arma suena distinto y un bruto que cae suena más grande', () => {
    expect(
      trazoSounds([
        { type: 'swing', id: 'a', weapon: 'espada' },
        { type: 'swing', id: 'b', weapon: 'arco' },
        { type: 'kill', id: 'f1', kind: 'bruto', plane: 0, x: 0, y: 0, vx: 0, face: 1, by: 'a' },
        { type: 'wave', n: 2 },
      ]),
    ).toEqual(['swordSwing', 'bowShot', 'bruteKill', 'wave']);
  });

  it('TRAZO: muchas sombras que caen juntas no suenan todas encima', () => {
    const kills = Array.from({ length: 6 }, (_, i) => ({ type: 'kill' as const, id: `f${i}`, kind: 'sombra' as const, plane: 0, x: 0, y: 0, vx: 0, face: 1 as const, by: 'a' }));
    expect(trazoSounds([...kills, { type: 'won' }])).toEqual(['kill', 'kill', 'won']);
  });

  it('Estela: cuenta, partida, choques y ganador', () => {
    expect(
      estelaSounds([
        { type: 'roundStart', round: 1 },
        { type: 'go' },
        { type: 'crash', id: 'a', x: 0, y: 0 },
        { type: 'roundWin', id: 'b' },
        { type: 'matchWin', id: 'b' },
      ]),
    ).toEqual(['count', 'go', 'crash', 'roundWin', 'matchWin']);
  });
});
