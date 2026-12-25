import { describe, expect, it } from 'vitest';
import { buildRoom } from './game.ts';
import { COLS, ROWS } from './levels.ts';
import { cellAt, DT, NO_INPUT, TILE } from './physics.ts';
import { climb, trip } from './tower-trip.ts';
import { buildTower, CRUMBLE, heightOf, newTowerRun, TEMPLATES, tickTower, TIDE, TOWER_ROWS, ZONES, zoneAt, type Template, type Tower } from './tower.ts';

const ticks = (s: number) => Math.ceil(s / DT);

/** Una torre de mentira con una sola jugada: del escalón de abajo al de arriba. */
function lone(t: Template): { tower: Tower; goalY: number; from: { x: number; y: number }; x0: number; x1: number } {
  const g: string[][] = Array.from({ length: TOWER_ROWS }, () => Array.from({ length: COLS }, (_, x) => (x === 0 || x === COLS - 1 ? '#' : '.')));
  const items = g.map((r) => r.map(() => '.'));
  const y = TOWER_ROWS - 20, edge = 12;
  for (let x = edge - 3; x <= edge; x++) g[y]![x] = '#';
  for (const [d, up, ch] of t.cells) (ch === '*' ? items : g)[y - up]![edge + d] = ch;
  for (let i = 0; i < t.len; i++) g[y - t.rise]![edge + t.at + i] = t.floor;
  g[y - 1]![edge - 2] = 'P';
  const data = buildRoom('prueba', g.map((r) => r.join('')), items.map((r) => r.join('')));
  return { tower: { data, seed: 0, path: [], used: 0 }, goalY: (y - t.rise) * TILE, from: data.room.spawn, x0: (edge + t.at) * TILE, x1: (edge + t.at + t.len) * TILE };
}
describe('RISCO Subida: las jugadas se pueden hacer con la física de verdad', () => {
  for (const t of TEMPLATES)
    it(`${t.kind} (sube ${t.rise}, a ${t.at - 1}, largo ${t.len})`, () => {
      const { tower, goalY, x0, x1 } = lone(t);
      expect(trip(newTowerRun(tower), goalY, x0, x1)).not.toBeNull();
    });
});

describe('RISCO Subida: la torre', () => {
  it('la misma semilla da la misma torre', () => {
    expect(buildTower(null, 5).data).toEqual(buildTower(null, 5).data);
    expect(buildTower(null, 5).data.room.cells).not.toEqual(buildTower(null, 6).data.room.cells);
  });

  it('sesenta semillas: llega a la cumbre, usa lo de cada zona y nada tapa el camino', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { data, path } = buildTower(null, seed);
      expect(data.room.h).toBe(TOWER_ROWS);
      expect(data.flag, `semilla ${seed}`).not.toBeNull();
      expect(path.filter((p) => p.refuge)).toHaveLength(ZONES.length - 1);
      expect(new Set(path.map((p) => p.kind)).size, `semilla ${seed}`).toBeGreaterThanOrEqual(6);
      expect(data.fragments.length).toBeGreaterThan(5);
      for (const { s } of path)
        for (let x = s.x0; x <= s.x1; x++) {
          expect(['#', 'c'], `semilla ${seed} fila ${s.y}`).toContain(cellAt(data.room, x, s.y));
          expect(['.', 'b'], `semilla ${seed} encima de ${s.y}`).toContain(cellAt(data.room, x, s.y - 1));
        }
    }
  }, 60_000);

  it('una torre entera, escalón por escalón, con la física de verdad', () => {
    const tower = buildTower(null, 3);
    expect(climb(tower)).toBeNull();
  }, 120_000);
});

describe('RISCO Subida: marea, vidas y bloques que se caen', () => {
  const tower = buildTower(null, 1);

  it('la marea espera bajo el piso y después sube', () => {
    const run = newTowerRun(tower);
    const start = run.tide;
    expect(start).toBe((TOWER_ROWS + 1) * TILE);
    for (let i = 0; i < ticks(TIDE.delay * 0.5); i++) tickTower(run, NO_INPUT);
    expect(run.tide).toBe(start);
    const ev: string[] = [];
    for (let i = 0; i < ticks(TIDE.delay * 0.5 + 1); i++) ev.push(...tickTower(run, NO_INPUT));
    expect(ev).toContain('tide');
    expect(run.tide).toBeLessThan(start);
  });

  it('quedarse quieto cuesta una vida, y al volver la marea da un respiro', () => {
    const run = newTowerRun(tower);
    const ev: string[] = [];
    for (let i = 0; i < ticks(30) && !ev.includes('lifeLost'); i++) ev.push(...tickTower(run, NO_INPUT));
    expect(ev).toContain('die');
    expect(run.lives).toBe(TIDE.lives - 1);
    expect(run.deaths).toBe(1);
    for (let i = 0; i < ticks(1); i++) tickTower(run, NO_INPUT);
    expect(run.tide).toBeGreaterThanOrEqual(run.safe.y + TIDE.behind * TILE);
  });

  it('sin vidas se acaba, y el tiempo ya no corre', () => {
    const run = newTowerRun(tower);
    const ev: string[] = [];
    for (let i = 0; i < ticks(90) && !run.out; i++) ev.push(...tickTower(run, NO_INPUT));
    expect(run.out).toBe(true);
    expect(run.lives).toBe(0);
    expect(ev.filter((e) => e === 'gameOver')).toHaveLength(1);
    const t = run.time;
    tickTower(run, NO_INPUT);
    expect(run.time).toBe(t);
  });

  it('si el jugador se escapa, la marea lo alcanza hasta quedar cerca', () => {
    const run = newTowerRun(tower);
    const p = tower.path[12]!.s;
    Object.assign(run.body, { x: ((p.x0 + p.x1 + 1) / 2) * TILE, y: p.y * TILE });
    run.tideWait = 0;
    run.crumble.clear();
    const d0 = run.tide - run.body.y;
    for (let i = 0; i < ticks(4); i++) {
      run.body.y = p.y * TILE;
      run.body.vy = 0;
      tickTower(run, NO_INPUT);
    }
    expect(d0 - (run.tide - p.y * TILE)).toBeGreaterThan(TIDE.speed[0] * TILE * 6);
    expect(heightOf(run.body)).toBeGreaterThan(10);
  });

  it('el bloque quebradizo aguanta un momento, se cae y vuelve', () => {
    const { tower: t2 } = lone(TEMPLATES.find((t) => t.kind === 'quebradizo')!);
    const run = newTowerRun(t2);
    run.tideWait = 1e6;
    const y = t2.data.room.cells.findIndex((r) => r.includes('c')), x = t2.data.room.cells[y]!.indexOf('c');
    Object.assign(run.body, { x: (x + 0.5) * TILE, y: y * TILE });
    for (let i = 0; i < 3; i++) tickTower(run, NO_INPUT);
    expect(cellAt(run.data.room, x, y)).toBe('c');
    for (let i = 0; i < ticks(CRUMBLE.hold); i++) tickTower(run, NO_INPUT);
    expect(cellAt(run.data.room, x, y)).toBe('.');
    expect(cellAt(t2.data.room, x, y)).toBe('c'); // la torre original no se toca
    run.body.x = 3 * TILE;
    run.body.dead = 0;
    for (let i = 0; i < ticks(CRUMBLE.back + 0.1); i++) tickTower(run, NO_INPUT);
    expect(cellAt(run.data.room, x, y)).toBe('c');
  });

  it('cada zona tiene dos pantallas de alto', () => {
    expect(zoneAt(TOWER_ROWS - 1)).toBe(0);
    expect(zoneAt(TOWER_ROWS - 1 - ROWS * 2)).toBe(1);
    expect(zoneAt(0)).toBe(ZONES.length - 1);
  });
});
