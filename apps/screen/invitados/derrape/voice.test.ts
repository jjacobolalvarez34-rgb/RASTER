import { describe, expect, it } from 'vitest';
import type { Mate } from '../../../../packages/games/derrape/wire.ts';
import { FAR, loudness, NEAR, partners, side } from './voice.ts';

const mate = (id: number, more: Partial<Mate> = {}): Mate => ({ id, name: `P${id}`, car: 'toro', paint: 0, land: 'co', on: true, racing: false, ready: false, finish: 0, out: false, ...more });

describe('DAKART: el micrófono de cercanía', () => {
  it('al lado se oye de lleno, se va apagando y de lejos no se oye', () => {
    expect(loudness(0)).toBe(1);
    expect(loudness(NEAR)).toBe(1);
    expect(loudness(60)).toBeGreaterThan(loudness(100));
    expect(loudness(100)).toBeGreaterThan(0);
    expect(loudness(FAR)).toBe(0);
    expect(loudness(Infinity)).toBe(0);
    expect(loudness(NaN)).toBe(0);
  });
  it('la voz sale del lado donde va el otro carro', () => {
    // Mirando hacia +z, la derecha es -x (así están los ejes del juego).
    expect(side(-50, 0, 0, 1)).toBeGreaterThan(0.5);
    expect(side(50, 0, 0, 1)).toBeLessThan(-0.5);
    expect(side(0, 50, 0, 1)).toBeCloseTo(0);
    expect(Math.abs(side(3, 0, 0, 1))).toBeLessThan(0.15);
    expect(side(0, 0, 0, 1)).toBe(0);
  });
  it('se conecta solo con la gente que prendió la voz, y de cada pareja llama uno', () => {
    const crew = [mate(1, { voice: true }), mate(2, { voice: true }), mate(3), mate(100, { bot: true, voice: true }), mate(4, { voice: true })];
    expect(partners(crew, 2)).toEqual([{ id: 1, call: false }, { id: 4, call: true }]);
    expect(partners(crew, 1).every((p) => p.call)).toBe(true);
    // Quien la tiene apagada no se conecta con nadie.
    expect(partners(crew, 3)).toEqual([]);
  });
});
