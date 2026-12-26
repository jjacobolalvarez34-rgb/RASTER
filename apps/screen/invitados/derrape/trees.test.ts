import { describe, expect, it } from 'vitest';
import { MAPS } from '../../../../packages/games/derrape/maps.ts';
import { MOODS } from './moods.ts';
import { formOf, propModel } from './prop-models.ts';
import { boothModel, SPOTS } from './set.ts';

describe('árboles', () => {
  const trees = ['pino', 'pinonevado', 'roble', 'palma', 'frailejon'] as const;
  it('la versión lejana pesa mucho menos y tiene casi la misma altura', () => {
    for (const kind of trees) for (const map of MAPS.filter((m) => m.props.some((s) => s.kind === kind)).map((m) => m.id).concat(kind === 'frailejon' ? ['nevado'] : [])) for (const form of kind === 'roble' ? [0, 1, 2] : [0]) {
      const near = propModel(kind, false, MOODS[map]!, false, form), far = propModel(kind, true, MOODS[map]!, false, form), what = `${kind} ${map} ${form}`;
      expect(far.count, what).toBeLessThan(near.count / 5);
      expect(far.count / 3, what).toBeLessThan(400);
      expect(near.count / 3, what).toBeLessThan(2700);
      expect(Math.abs(far.radius / near.radius - 1), what).toBeLessThan(0.25);
    }
  });
  it('cada árbol escoge siempre la misma especie, y la ceiba es la que más sale', () => {
    const of = (tint: number): number => formOf({ kind: 'roble', tint });
    expect([0, 0.59, 0.6, 0.86, 0.87, 0.999].map(of)).toEqual([0, 0, 1, 1, 2, 2]);
    expect([0, 0.4, 0.99].map((tint) => formOf({ kind: 'edificio', tint }))).toEqual([0, 1, 2]);
    expect(formOf({ kind: 'palma', tint: 0.9 })).toBe(0);
  });
});
it('el set de la transmisión no pesa demasiado y tiene sus luces', () => {
  expect(boothModel().count / 3).toBeLessThan(14_000);
  expect(SPOTS).toHaveLength(3);
});
