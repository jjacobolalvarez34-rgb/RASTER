// Simulador de paredes (pnpm test:paredes): cada pared de prueba da una Subida que se puede hacer
// con la física de verdad, y varias torres enteras también.
import { describe, expect, it } from 'vitest';
import { NO_INPUT } from './physics.ts';
import { newRun, tickRun } from './game.ts';
import { PAREDES } from './paredes/index.ts';
import { BETA_ROOMS } from './levels.ts';
import { solveAny } from './solver.ts';
import { buildTower } from './tower.ts';
import { climb } from './tower-trip.ts';

describe('RISCO: simulador de paredes', () => {
  for (const [name, map] of Object.entries(PAREDES))
    it(`pared "${name}": la primera pantalla se puede subir`, () => {
      for (const seed of [1, 2, 3]) expect(climb(buildTower(map, seed), 12), `semilla ${seed}`).toBeNull();
    });
  for (const seed of [4, 5, 6, 7, 8, 9]) it(`torre entera, semilla ${seed}`, () => expect(climb(buildTower(null, seed))).toBeNull());
});

describe('RISCO: banco de pruebas de la física', () => {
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
