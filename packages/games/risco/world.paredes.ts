// pnpm test:paredes: el mundo abierto de RISCO (D-066) se puede recorrer con la física de verdad.
// Aparte de pnpm test porque es lento (unos 40 s).
import { describe, expect, it } from 'vitest';
import { trip, type From, type Goal } from './world-trip.ts';
import { buildWorld, openGate } from './world.ts';

describe('RISCO mundo abierto: todo se puede recorrer', () => {
  const cases: [string, From, Goal][] = [
    ['pared', { spawn: true }, { exit: 'left' }],
    ['pared', { spawn: true }, { exit: 'right' }],
    ['pared', { spawn: true }, { exit: 'up', x: 19 }],
    ['pared', { above: 19, climbing: true }, { exit: 'left' }],
    ['espesura', { side: 'right' }, { exit: 'up', x: 4 }],
    ['espesura', { above: 4, climbing: true }, { exit: 'right' }],
    ['copa', { below: 4, climbing: true }, { seal: true }],
    ['copa', { below: 4, climbing: true }, { exit: 'right' }],
    ['copa', { side: 'right' }, { exit: 'down', x: 4 }],
    ['pozo', { side: 'left' }, { exit: 'up', x: 9 }],
    ['pozo', { side: 'left' }, { exit: 'right' }],
    ['pozo', { below: 19, climbing: true }, { exit: 'up', x: 9 }],
    ['pozo', { above: 30 }, { exit: 'down', x: 19 }],
    ['pozo', { side: 'right' }, { exit: 'left' }],
    ['avenida', { below: 9 }, { exit: 'left' }],
    ['avenida', { below: 9 }, { exit: 'right' }],
    ['avenida', { side: 'right' }, { exit: 'down', x: 30 }],
    ['avenida', { side: 'left' }, { exit: 'right' }],
    ['azotea', { side: 'right' }, { seal: true }],
    ['fragua', { side: 'left' }, { exit: 'up', x: 34 }],
    ['horno', { below: 34 }, { seal: true }],
    ['horno', { below: 34 }, { exit: 'left' }],
    ['horno', { side: 'left' }, { seal: true }],
  ];
  for (const [id, from, goal] of cases)
    it(`${id}: ${JSON.stringify(from)} → ${JSON.stringify(goal)}`, () => {
      expect(trip(buildWorld(), id, from, goal)).toBe(true);
    });

  it('cumbre: la puerta cierra el paso hasta tener los tres sellos, y después se llega a la bandera', () => {
    const w = buildWorld();
    // Cerrada: la puerta va del techo al piso.
    const sc = w.scenes.find((s) => s.id === 'cumbre')!;
    for (let y = 1; y < 20; y++) expect(sc.data.room.cells[y]![8]).toBe('G');
    openGate(w);
    expect(trip(w, 'cumbre', { side: 'left' }, { flag: true })).toBe(true);
  });
});

