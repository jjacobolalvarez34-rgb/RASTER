import { describe, expect, it } from 'vitest';
import { estelaSounds, orugaSounds, riscoSounds, trazoSounds } from './sfx.ts';

describe('sonidos de la pantalla', () => {
  it('RISCO: cada evento con su sonido, los desconocidos callan y no se apilan', () => {
    expect(riscoSounds(['jump', 'respawn', 'fragment', 'land', 'land'])).toEqual(['riscoJump', 'riscoFragment', 'riscoLand']);
    // Subida con marea: la marea suena al empezar a subir; 'lifeLost' no suma otro sonido al de morir.
    expect(riscoSounds(['tide', 'lifeLost'])).toEqual(['waterRise']);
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

  it('TRAZO: cada obstáculo avisa con su sonido al empezar, y el choque suena', () => {
    expect(
      trazoSounds([
        { type: 'obstacle', kind: 'escombro', plane: 0, x: 0, y: 0 },
        { type: 'obstacle', kind: 'tronco', plane: 0, x: 0, y: 0 },
        { type: 'obstacle', kind: 'llama', plane: 0, x: 0, y: 0 },
        { type: 'crash', kind: 'escombro', plane: 0, x: 0, y: 0 },
      ]),
    ).toEqual(['debrisFall', 'logRoll', 'fireJet', 'crash']);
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

  it('ORUGA: el cañón suena grave, el rayo distinto, y el agua avisa al subir', () => {
    expect(
      orugaSounds([
        { type: 'fire', id: 'a', x: 0, y: 0, power: 0.5, weapon: 'canon' },
        { type: 'fire', id: 'b', x: 0, y: 0, power: 0.5, weapon: 'rayo' },
        { type: 'crater', x: 0, y: 0, r: 40 },
        { type: 'destroyed', id: 'b', by: 'a', x: 0, y: 0 },
        { type: 'sudden' },
      ]),
    ).toEqual(['cannonShot', 'beamZap', 'blast', 'tankDown', 'waterRise']);
  });
});
