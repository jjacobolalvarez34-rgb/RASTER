import { describe, expect, it } from 'vitest';
import { COLS, ROWS } from './levels.ts';
import { createBody, isSolid, TILE, type Body } from './physics.ts';
import { buildWorld, newWorldRun, sceneAt, tickWorld, worldDepth } from './world.ts';
import type { SpaceMap } from '@raster/shared';
import { trip } from './world-trip.ts';

const VW = COLS * TILE;

/** Clase de una celda para comparar bordes: sólido, o lo que haya (aire, enredadera, corriente). */
const kind = (ch: string) => (isSolid(ch) ? '#' : ch === '.' || ch === 'P' ? '.' : ch);

describe('RISCO mundo abierto: el mapa', () => {
  const w = buildWorld();

  it('nueve escenas en 3 × 3, con tres sellos y una bandera', () => {
    expect(w.scenes).toHaveLength(9);
    expect(w.sealsNeeded).toBe(3);
    expect(w.scenes.filter((s) => s.data.flag)).toHaveLength(1);
    expect(new Set(w.scenes.map((s) => s.biome))).toEqual(new Set(['noche', 'selva', 'brasa', 'neon']));
  });

  it('los bordes de las escenas vecinas calzan, y donde no hay vecina no se sale', () => {
    for (const s of w.scenes) {
      const rows = s.data.room.cells;
      const right = sceneAt(w, s.wx + 1, s.wy), down = sceneAt(w, s.wx, s.wy + 1);
      for (let y = 0; y < ROWS; y++) {
        const a = kind(rows[y]![COLS - 1]!);
        if (right >= 0) expect(`${s.id}→${w.scenes[right]!.id} fila ${y}: ${a}`).toBe(`${s.id}→${w.scenes[right]!.id} fila ${y}: ${kind(w.scenes[right]!.data.room.cells[y]![0]!)}`);
        else expect(`${s.id} borde derecho fila ${y}: ${a}`).toBe(`${s.id} borde derecho fila ${y}: #`);
        if (sceneAt(w, s.wx - 1, s.wy) < 0) expect(`${s.id} borde izquierdo fila ${y}: ${kind(rows[y]![0]!)}`).toBe(`${s.id} borde izquierdo fila ${y}: #`);
      }
      for (let x = 0; x < COLS; x++) {
        const a = kind(rows[ROWS - 1]![x]!);
        if (down >= 0) expect(`${s.id}↓${w.scenes[down]!.id} col ${x}: ${a}`).toBe(`${s.id}↓${w.scenes[down]!.id} col ${x}: ${kind(w.scenes[down]!.data.room.cells[0]![x]!)}`);
        else expect(`${s.id} piso col ${x}: ${a}`).toBe(`${s.id} piso col ${x}: #`);
        if (sceneAt(w, s.wx, s.wy - 1) < 0) expect(`${s.id} techo col ${x}: ${kind(rows[0]![x]!)}`).toBe(`${s.id} techo col ${x}: #`);
      }
    }
  });

  it('cada escena tiene su aparición sobre piso firme', () => {
    for (const s of w.scenes) {
      const b = createBody(s.data.room);
      const cx = Math.floor(b.x / TILE), cy = Math.floor(b.y / TILE);
      expect(`${s.id}: ${s.data.room.cells[cy]![cx]}`).toBe(`${s.id}: #`);
    }
  });
});

describe('RISCO mundo abierto: la partida', () => {
  it('se pasa a la escena vecina con el mismo impulso', () => {
    const w = buildWorld();
    const run = newWorldRun(w);
    run.body.x = 1;
    run.body.vx = -180;
    const ev = tickWorld(w, run, { left: true, right: false, up: false, down: false, jump: false, dash: false, grab: false });
    expect(ev).toContain('room');
    expect(w.scenes[run.scene]!.id).toBe('espesura');
    expect(run.body.x).toBeGreaterThan(VW - TILE);
    expect(run.moved).toEqual({ dx: -1, dy: 0 });
  });

  it('al morir reaparece en el último piso seguro, aunque sea en otra escena', () => {
    const w = buildWorld();
    const run = newWorldRun(w);
    const home = { ...run.safe };
    // Se pasa a la espesura y cae en los pinchos.
    run.scene = w.scenes.findIndex((s) => s.id === 'espesura');
    run.body.x = 18 * TILE;
    run.body.y = 20 * TILE - 2;
    run.body.vy = 100;
    let died = false;
    for (let i = 0; i < 80; i++) {
      const ev = tickWorld(w, run, { left: false, right: false, up: false, down: false, jump: false, dash: false, grab: false });
      if (ev.includes('die')) died = true;
    }
    expect(died).toBe(true);
    expect(run.scene).toBe(home.scene);
    expect(Math.abs(run.body.x - home.x)).toBeLessThan(1);
  });

  it('los tres sellos abren la puerta', () => {
    const w = buildWorld();
    const run = newWorldRun(w);
    const idle = { left: false, right: false, up: false, down: false, jump: false, dash: false, grab: false };
    const events: string[] = [];
    for (const id of ['copa', 'azotea', 'horno']) {
      const i = w.scenes.findIndex((s) => s.id === id);
      const seal = w.scenes[i]!.seals[0]!;
      run.scene = i;
      run.body = { ...createBody(w.scenes[i]!.data.room), x: (seal.cx + 0.5) * TILE, y: (seal.cy + 1) * TILE } as Body;
      events.push(...tickWorld(w, run, idle));
    }
    expect(events.filter((e) => e === 'seal')).toHaveLength(3);
    expect(events).toContain('gate');
    expect(w.scenes.find((s) => s.id === 'cumbre')!.data.room.cells.join('')).not.toContain('G');
  });
});

describe('RISCO mundo abierto: la pared real y la caja 3D', () => {
  // Una caja vista desde abajo a la izquierda: su fondo va hacia arriba y a la derecha.
  const box = (x: number, y: number) => [
    { x, y },
    { x: x + 0.1, y },
    { x: x + 0.1, y: y + 0.12 },
    { x, y: y + 0.12 },
    { x: x + 0.03, y: y - 0.04 },
    { x: x + 0.13, y: y - 0.04 },
    { x: x + 0.13, y: y + 0.08 },
    { x: x + 0.03, y: y + 0.08 },
  ];
  const map = (pts: { x: number; y: number }[]): SpaceMap => ({
    version: 1,
    escala: null,
    superficies: [{ id: 'pared', nombre: 'Pared', orientacion: 'vertical', esquinas: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }], forma: 'rect', borde: [], contenido: 'auto' }],
    bordes: [],
    objetos: [],
    recortes: [],
    solidos: [{ nombre: 'Caja', ancho: 40, alto: 30, fondo: 30, esquinas: pts }],
    origen: { metodo: 'trazado', corregidoPorHumano: true },
  });

  it('la caja entra a "Tu pared" como bloque, con un fragmento encima, sin tapar el paso', () => {
    const w = buildWorld(map(box(0.6, 0.2)));
    const sc = w.scenes[w.start]!;
    expect(w.used).toBe(1);
    const blocks = sc.data.room.cells.slice(1, 15).join('').split('').filter((c) => c === '#').length;
    const plain = buildWorld().scenes[w.start]!.data.room.cells.slice(1, 15).join('').split('').filter((c) => c === '#').length;
    expect(blocks).toBeGreaterThan(plain);
    expect(sc.data.fragments.length).toBeGreaterThan(buildWorld().scenes[w.start]!.data.fragments.length);
    // Una caja abajo, sobre el pasillo, no lo tapa.
    const low = buildWorld(map(box(0.3, 0.75)));
    expect(low.scenes[low.start]!.data.room.cells.slice(15, 20)).toEqual(buildWorld().scenes[w.start]!.data.room.cells.slice(15, 20));
    expect(trip(w, 'pared', { spawn: true }, { exit: 'right' })).toBe(true);
  });

  it('la profundidad 2.5D sale de la caja: hacia donde va su fondo', () => {
    const d = worldDepth(map(box(0.4, 0.4)));
    expect(d.fromBox).toBe(true);
    expect(d.x).toBeGreaterThan(0);
    expect(d.y).toBeLessThan(0);
    expect(Math.hypot(d.x, d.y)).toBeCloseTo(10, 5);
    expect(worldDepth(null).fromBox).toBe(false);
  });
});
