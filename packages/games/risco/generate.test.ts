import { describe, expect, it } from 'vitest';
import { objectCells } from './generate.ts';
import { ROWS } from './levels.ts';
import { PAREDES } from './paredes/index.ts';
import { buildTower, TOWER_ROWS } from './tower.ts';

describe('RISCO: generador desde el mapa del espacio (D-034)', () => {
  it('la Subida: sin nada trazado sale igual; con objetos, entran en la primera pantalla', () => {
    expect(buildTower(PAREDES.vacia!, 1).used).toBe(0);
    const { data, used } = buildTower(PAREDES.bar!, 3);
    const top = TOWER_ROWS - ROWS;
    expect(used).toBe(4);
    // repisa de 0.35 a 0.55 en y 0.6 → fila 13, columnas 14 a 21
    expect(data.room.cells[top + 13]!.slice(15, 21)).toBe('######');
    // pantalla de 0.6 a 0.85 x 0.25 a 0.5 → pinchos en la fila 7, columna 30
    expect(data.room.cells[top + 7]![30]).toBe('^');
    // cuadro de 0.15 a 0.3 x 0.2 a 0.4 → cristal cerca de la columna 9, fila 6
    expect(data.crystals.some((c) => Math.abs(c.cx - 9) <= 1 && Math.abs(c.cy - top - 6) <= 1)).toBe(true);
  });

  it('cada pared de prueba da una torre completa', () => {
    for (const [name, map] of Object.entries(PAREDES))
      for (const seed of [1, 2, 3, 4, 5]) {
        const { data, path } = buildTower(map, seed);
        expect(data.flag, name).not.toBeNull();
        expect(path.at(-1)!.s.y, name).toBeLessThanOrEqual(9);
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
