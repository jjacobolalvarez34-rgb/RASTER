// Simulador de paredes (pnpm test:paredes): cada pared de prueba da una subida que se puede
// hacer con la física de verdad (no solo con el grafo del generador).
import { describe, expect, it } from 'vitest';
import { NO_INPUT } from './physics.ts';
import { newRun, tickRun } from './game.ts';
import { generate } from './generate.ts';
import { PAREDES } from './paredes/index.ts';
import { BETA_ROOMS } from './levels.ts';
import { solveAny } from './solver.ts';

describe('RISCO: simulador de paredes', () => {
  for (const [name, map] of Object.entries(PAREDES)) {
    it(`pared "${name}": cada sala generada se puede pasar`, () => {
      const res = generate(map, 1);
      res.rooms.forEach((_, i) => {
        const { inputs } = solveAny(res.rooms, i);
        expect(inputs, `sala ${i + 1}`).not.toBeNull();
        const run = newRun(res.rooms, i);
        for (const inp of inputs!) tickRun(res.rooms, run, inp);
        for (let k = 0; k < 3 && run.index === i && !run.finished; k++) tickRun(res.rooms, run, NO_INPUT);
        expect(run.index > i || run.finished, `sala ${i + 1}`).toBe(true);
      });
    });
  }
});

describe('RISCO: salas de respaldo', () => {
  // La prueba fuerte: con la física de verdad, cada sala tiene una salida alcanzable.
  BETA_ROOMS.forEach((r, i) => {
    it(`se puede pasar la sala ${i + 1} (${r.name})`, () => {
      const { inputs } = solveAny(BETA_ROOMS, i);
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
