import { describe, expect, it } from 'vitest';
import { generate, objectCells, reachable, surfaces } from './generate.ts';
import { BETA_ROOMS, COLS, ROWS } from './levels.ts';
import { PAREDES } from './paredes/index.ts';

const grid = (rows: readonly string[]) => rows.map((r) => [...r]);

describe('RISCO: generador desde el mapa del espacio (D-034)', () => {
  it('pared vacía o sin mapa: salas de respaldo', () => {
    expect(generate(null, 1).source).toBe('respaldo');
    const r = generate(PAREDES.vacia!, 1);
    expect(r.source).toBe('respaldo');
    expect(r.rooms).toBe(BETA_ROOMS);
  });

  it('con objetos: sale de la pared, y es determinista (misma semilla, mismo nivel)', () => {
    const a = generate(PAREDES.bar!, 7);
    const b = generate(PAREDES.bar!, 7);
    const c = generate(PAREDES.bar!, 8);
    expect(a.source).toBe('mapa');
    expect(a.used).toBe(4);
    expect(a.rooms.map((r) => r.room.cells.join())).toEqual(b.rooms.map((r) => r.room.cells.join()));
    expect(a.rooms.map((r) => r.room.cells.join())).not.toEqual(c.rooms.map((r) => r.room.cells.join()));
  });

  it('lo trazado entra a todas las salas: repisa = plataforma, pantalla = peligro, cuadro = cristal', () => {
    const { rooms } = generate(PAREDES.bar!, 3);
    for (const r of rooms) {
      // repisa de 0.35 a 0.55 en y 0.6 → fila 13, columnas 14 a 21
      expect(r.room.cells[13]!.slice(15, 21)).toBe('######');
      // pantalla de 0.6 a 0.85 x 0.25 a 0.5 → pinchos en la fila 7, columna 30
      expect(r.room.cells[7]![30]).toBe('^');
      // cuadro de 0.15 a 0.3 x 0.2 a 0.4 → cristal cerca de la columna 9, fila 6
      expect(r.crystals.some((c) => Math.abs(c.cx - 9) <= 1 && Math.abs(c.cy - 6) <= 1)).toBe(true);
    }
  });

  it('cada sala de cada pared de prueba se puede subir según el grafo; la última tiene bandera', { timeout: 60_000 }, () => {
    for (const [name, map] of Object.entries(PAREDES)) {
      for (const seed of [1, 2, 3]) {
        if (name === 'vacia') continue; // respaldo: hechas a mano, con paredes para trepar (las prueba levels.test.ts)
        const { rooms, source } = generate(map, seed);
        expect(source, name).toBe('mapa');
        rooms.forEach((r, i) => {
          const g = grid(r.room.cells);
          const reach = reachable(surfaces(g), Math.floor(r.room.spawn.x / 16), Math.round(r.room.spawn.y / 16));
          expect(reach.length, `${name} sala ${i + 1}`).toBeGreaterThan(0);
          expect(Math.min(...reach.map((s) => s.y)), `${name} sala ${i + 1}`).toBeLessThanOrEqual(5);
          expect(r.room.w).toBe(COLS);
          expect(r.room.h).toBe(ROWS);
        });
        expect(rooms.at(-1)!.flag, name).not.toBeNull();
      }
    }
  });

  it('las celdas de un objeto: las que toca, las líneas por donde pasan, los chicos al menos una', () => {
    expect(objectCells([{ x: 0, y: 0 }, { x: 0.1, y: 0 }, { x: 0.1, y: 0.1 }, { x: 0, y: 0.1 }]).length).toBe(4 * 3);
    // repisa más delgada que una celda: igual la fila entera
    expect(objectCells([{ x: 0.35, y: 0.6 }, { x: 0.55, y: 0.6 }, { x: 0.55, y: 0.63 }, { x: 0.35, y: 0.63 }]).length).toBeGreaterThanOrEqual(8);
    expect(objectCells([{ x: 0.1, y: 0.5 }, { x: 0.3, y: 0.5 }]).every((c) => c.cy === 11)).toBe(true);
    expect(objectCells([{ x: 0.5, y: 0.5 }, { x: 0.501, y: 0.5 }, { x: 0.501, y: 0.501 }, { x: 0.5, y: 0.501 }])).toHaveLength(1);
  });
});
