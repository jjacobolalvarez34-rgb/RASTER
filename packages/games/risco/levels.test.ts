import { describe, expect, it } from 'vitest';
import { totalFragments } from './game.ts';
import { BETA_ROOMS, COLS, ROWS } from './levels.ts';

describe('RISCO beta: el mapa', () => {
  it('las salas tienen el tamaño de la pantalla, un inicio y fragmentos', () => {
    for (const r of BETA_ROOMS) {
      expect(r.room.w).toBe(COLS);
      expect(r.room.h).toBe(ROWS);
      expect(r.fragments.length).toBeGreaterThan(0);
    }
    expect(BETA_ROOMS.at(-1)!.flag).not.toBeNull();
    expect(totalFragments(BETA_ROOMS)).toBeGreaterThanOrEqual(10);
  });

  // Que cada sala se puede pasar con la física de verdad: pnpm test:paredes (es lento).
});

describe('RISCO beta: objetos', () => {
  it('un fragmento dentro del agua no le quita el agua a su celda', () => {
    const cisterna = BETA_ROOMS[3]!;
    const f = cisterna.fragments.find((c) => c.cy === 17)!;
    expect(cisterna.room.cells[f.cy]![f.cx]).toBe('~');
  });
});
