// Comprobador de la Subida: busca, con la física de verdad, cómo se pasa de un escalón al siguiente.
// Solo para las pruebas (tower.test.ts y generate.paredes.ts).

import { createBody, TILE, type Input } from './physics.ts';
import { searchPath } from './solver.ts';
import { newTowerRun, tickTower, type Tower, type TowerRun } from './tower.ts';

const clone = (s: TowerRun): TowerRun => ({ ...s, body: { ...s.body, dashDir: { ...s.body.dashDir }, prev: { ...s.body.prev }, events: [] }, crystalT: [...s.crystalT], got: s.got, crumble: new Map(s.crumble), data: { ...s.data, room: { ...s.data.room, cells: [...s.data.room.cells] } }, events: [] });
/** Teclas para quedar parado en el escalón que va de x0 a x1 (px) a la altura goalY, o null. */
export const trip = (start: TowerRun, goalY: number, x0: number, x1: number, maxNodes = 60_000): Input[] | null =>
  searchPath<TowerRun>({
    start,
    clone,
    tick: (s, inp) => void tickTower(s, inp),
    body: (s) => s.body,
    extra: (s) => `${Math.floor((s.time % 2.4) * 5)}`,
    done: (s) => s.body.dead <= 0 && s.body.onGround && s.body.y === goalY && s.body.x > x0 - 6 && s.body.x < x1 + 6,
    prune: (s) => s.body.y > goalY + 16 * TILE,
    h: (s) => Math.hypot(s.body.x - Math.max(x0 + 6, Math.min(x1 - 6, s.body.x)), (s.body.y - goalY) * 1.3) / 180,
    maxNodes,
  }).inputs;


/** Sube los primeros `steps` escalones uno por uno, sin marea. Devuelve el primero que no se puede (o null). */
export function climb(tower: Tower, steps = tower.path.length): string | null {
  for (let i = 1; i < Math.min(steps, tower.path.length); i++) {
    const a = tower.path[i - 1]!.s, b = tower.path[i]!.s;
    const run = newTowerRun(tower);
    run.tide = 1e6;
    run.tideWait = 1e6;
    run.zone = 3;
    Object.assign(run.body, createBody(run.data.room), { x: ((a.x0 + a.x1 + 1) / 2) * TILE, y: a.y * TILE });
    if (!trip(run, b.y * TILE, b.x0 * TILE, (b.x1 + 1) * TILE)) return `escalón ${i} (${tower.path[i]!.kind})`;
  }
  return null;
}
