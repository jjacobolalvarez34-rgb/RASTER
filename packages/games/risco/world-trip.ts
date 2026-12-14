// Recorridos del mundo abierto con la física de verdad (para las pruebas): ¿se puede ir desde una
// entrada de una escena hasta una salida, un sello o la bandera? Usa el comprobador (solver.ts).

import { COLS, ROWS } from './levels.ts';
import { createBody, TILE } from './physics.ts';
import { searchPath } from './solver.ts';
import { FIRE_PERIOD, newWorldRun, sceneAt, tickWorld, type World, type WorldRun } from './world.ts';

const VW = COLS * TILE;
const VH = ROWS * TILE;

export type From = { side: 'left' | 'right' } | { below: number; climbing?: boolean } | { above: number; climbing?: boolean } | { spawn: true };
export type Goal = { exit: 'left' | 'right' | 'up' | 'down'; x?: number } | { seal: true } | { flag: true };

function startRun(w: World, id: string, from: From): WorldRun {
  const run = newWorldRun(w);
  const i = w.scenes.findIndex((s) => s.id === id);
  const sc = w.scenes[i]!;
  run.scene = i;
  run.crystalT = sc.data.crystals.map(() => 0);
  const b = createBody(sc.data.room);
  if ('side' in from) {
    b.x = from.side === 'left' ? 10 : VW - 10;
    b.y = 20 * TILE;
  } else if ('below' in from) {
    b.x = (from.below + 1) * TILE;
    b.y = VH - 2;
    b.vy = -200;
    b.climbing = !!from.climbing;
  } else if ('above' in from) {
    b.x = (from.above + 1) * TILE;
    b.y = TILE;
    b.vy = from.climbing ? 0 : 150;
    b.climbing = !!from.climbing;
  }
  run.body = b;
  run.safe = { scene: i, x: b.x, y: b.y };
  return run;
}

export function trip(w: World, id: string, from: From, goal: Goal, maxNodes = 150_000): boolean {
  const start = startRun(w, id, from);
  const i = start.scene;
  const sc = w.scenes[i]!;
  const fire = sc.data.room.cells.some((r) => r.includes('f'));
  const target =
    'exit' in goal
      ? goal.exit === 'left'
        ? { x: -20, y: 19 * TILE }
        : goal.exit === 'right'
          ? { x: VW + 20, y: 19 * TILE }
          : goal.exit === 'up'
            ? { x: ((goal.x ?? 0) + 1) * TILE, y: -20 }
            : { x: ((goal.x ?? 0) + 1) * TILE, y: VH + 20 }
      : 'seal' in goal
        ? { x: (sc.seals[0]!.cx + 0.5) * TILE, y: (sc.seals[0]!.cy + 1) * TILE }
        : { x: (sc.data.flag!.cx + 0.5) * TILE, y: (sc.data.flag!.cy + 1) * TILE };
  const neighbor =
    'exit' in goal ? sceneAt(w, sc.wx + (goal.exit === 'left' ? -1 : goal.exit === 'right' ? 1 : 0), sc.wy + (goal.exit === 'up' ? -1 : goal.exit === 'down' ? 1 : 0)) : -1;
  const res = searchPath<WorldRun>({
    start,
    clone: (r) => ({ ...r, body: { ...r.body, dashDir: { ...r.body.dashDir }, prev: { ...r.body.prev }, events: [] }, crystalT: [...r.crystalT], events: [] }),
    tick: (r, inp) => void tickWorld(w, r, inp),
    body: (r) => r.body,
    extra: (r) => `${r.scene}${fire ? `|${Math.floor((r.time % FIRE_PERIOD) / 0.2)}` : ''}`,
    done: (r) => ('exit' in goal ? r.scene === neighbor : 'seal' in goal ? r.seals.has(sc.id) : r.finished),
    prune: (r) => r.scene !== i,
    h: (r) => Math.hypot(r.body.x - target.x, (r.body.y - target.y) * 1.3) / 180,
    maxNodes,
  });
  return !!res.inputs;
}

