import { describe, expect, it } from 'vitest';
import { SIGNS, type Mate } from '../../../../packages/games/derrape/wire.ts';
import { carOf, choices, chosen, postName, SAY, SIGN_KEYS } from './posts.ts';

const mate = (id: number, name: string, more: Partial<Mate> = {}): Mate => ({ id, name, car: 'toro', paint: 0, land: 'co', on: true, racing: false, ready: false, finish: 0, out: false, ...more });

describe('DAKART: los puestos', () => {
  it('se puede ser copiloto de quien va solo, y la transmisión es de una persona', () => {
    const crew = [mate(1, 'Ana'), mate(2, 'Beto'), mate(3, 'Caro', { post: 'copi', with: 1 }), mate(4, 'Dani', { post: 'tele' }), mate(100, 'Máquina', { bot: true })];
    expect(choices(crew, 2, false).map((c) => c.label)).toEqual(['piloto']);
    expect(choices(crew, 3, false).map((c) => c.label)).toEqual(['piloto', 'copiloto de Ana', 'copiloto de Beto']);
    expect(choices(crew, 4, false).map((c) => c.label)).toEqual(['piloto', 'copiloto de Beto', 'transmisión']);
  });
  it('con la carrera andando solo se va con quien la corre', () => {
    const crew = [mate(1, 'Ana', { racing: true }), mate(2, 'Beto'), mate(3, 'Caro')];
    expect(choices(crew, 3, true).map((c) => c.label)).toEqual(['piloto en la próxima', 'copiloto de Ana', 'transmisión']);
  });
  it('sabe cuál tiene puesto, cómo se lee y en qué carro va', () => {
    const crew = [mate(1, 'Ana'), mate(2, 'Beto'), mate(3, 'Caro', { post: 'copi', with: 2 })], list = choices(crew, 3, false);
    expect(list[chosen(list, crew[2])]!.label).toBe('copiloto de Beto');
    expect(chosen(list, crew[0])).toBe(0);
    expect([postName(crew[2]!, crew), postName(crew[0]!, crew)]).toEqual(['copiloto de Beto', '']);
    expect(crew.map(carOf)).toEqual([1, 2, 2]);
  });
  it('cada seña tiene su letrero y su tecla', () => {
    for (const s of SIGNS) { expect(SAY[s].name).toBeTruthy(); expect(Object.values(SIGN_KEYS)).toContain(s); }
  });
});
