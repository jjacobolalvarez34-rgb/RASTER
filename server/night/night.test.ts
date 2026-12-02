import { mkdtempSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NightBoard, nightId } from './night.ts';

const red = { color: 'red', shape: 'circle' } as const;
const green = { color: 'green', shape: 'square' } as const;

describe('tabla de la noche', () => {
  it('la noche cambia a las 6 de la mañana', () => {
    expect(nightId(new Date(2026, 11, 5, 23, 0))).toBe('2026-12-05');
    expect(nightId(new Date(2026, 11, 6, 2, 30))).toBe('2026-12-05');
    expect(nightId(new Date(2026, 11, 6, 7, 0))).toBe('2026-12-06');
  });

  it('acumula por mesa y ordena por partidas, rondas y puntos', () => {
    const board = new NightBoard(null, () => new Date(2026, 11, 5, 22));
    board.record([
      { name: 'Mesa 1', look: red, roundWins: 3, points: 7, won: true },
      { name: 'Mesa 2', look: green, roundWins: 1, points: 3, won: false },
    ]);
    board.record([
      { name: 'mesa 2 ', look: green, roundWins: 3, points: 8, won: true }, // misma mesa aunque cambie la escritura
      { name: 'Mesa 1', look: red, roundWins: 2, points: 5, won: false },
    ]);
    expect(board.table()).toEqual([
      { name: 'mesa 2 ', look: green, matches: 2, matchWins: 1, roundWins: 4, points: 11 },
      { name: 'Mesa 1', look: red, matches: 2, matchWins: 1, roundWins: 5, points: 12 },
    ].sort((a, b) => b.roundWins - a.roundWins));
  });

  it('se guarda en un archivo y sobrevive a un reinicio del servidor', () => {
    const dir = mkdtempSync(join('.tmp', 'night-'));
    const when = () => new Date(2026, 11, 5, 23);
    new NightBoard(dir, when).record([{ name: 'Mesa 4', look: red, roundWins: 3, points: 9, won: true }]);
    expect(readdirSync(dir)).toEqual(['noche-2026-12-05.json']);
    const again = new NightBoard(dir, when);
    expect(again.table()[0]).toMatchObject({ name: 'Mesa 4', matchWins: 1 });
    again.reset();
    expect(new NightBoard(dir, when).table()).toEqual([]);
  });

  it('una noche nueva empieza con la tabla vacía', () => {
    let now = new Date(2026, 11, 5, 23);
    const board = new NightBoard(null, () => now);
    board.record([{ name: 'Mesa 1', look: red, roundWins: 3, points: 7, won: true }]);
    now = new Date(2026, 11, 6, 20);
    expect(board.table()).toEqual([]);
  });
});
