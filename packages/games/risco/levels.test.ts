import { describe, expect, it } from 'vitest';
import { NO_INPUT } from './physics.ts';
import { newRun, tickRun, totalFragments } from './game.ts';
import { BETA_ROOMS, COLS, ROWS } from './levels.ts';
import { solveRoom } from './solver.ts';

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

  // La prueba fuerte: con la física de verdad, cada sala tiene una salida alcanzable.
  BETA_ROOMS.forEach((r, i) => {
    it(`se puede pasar la sala ${i + 1} (${r.name})`, { timeout: 60_000 }, () => {
      const { inputs } = solveRoom(BETA_ROOMS, i);
      expect(inputs).not.toBeNull();
      // Y repetir esas teclas en una partida normal llega a la sala siguiente (o a la cumbre).
      const run = newRun(BETA_ROOMS, i);
      for (const inp of inputs!) tickRun(BETA_ROOMS, run, inp);
      for (let k = 0; k < 3 && run.index === i && !run.finished; k++) tickRun(BETA_ROOMS, run, NO_INPUT);
      expect(run.deaths).toBe(0);
      expect(run.index > i || run.finished).toBe(true);
    });
  });
});

describe('RISCO beta: objetos', () => {
  it('un fragmento dentro del agua no le quita el agua a su celda', () => {
    const cisterna = BETA_ROOMS[3]!;
    const f = cisterna.fragments.find((c) => c.cy === 17)!;
    expect(cisterna.room.cells[f.cy]![f.cx]).toBe('~');
  });
});
