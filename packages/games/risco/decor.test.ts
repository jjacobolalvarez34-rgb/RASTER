import { describe, expect, it } from 'vitest';
import { cellAt } from './physics.ts';
import { BETA_ROOMS } from './levels.ts';
import { buildWorld } from './world.ts';
import { DECOR_MAX, DECOR_THEMES, LIGHT_GAP, placeDecor, type Piece } from './decor.ts';
import type { RoomData } from './game.ts';

const world = buildWorld();
const BIOMES = ['noche', 'selva', 'brasa', 'neon'] as const;
const rooms: RoomData[] = [...BETA_ROOMS, ...world.scenes.map((s) => s.data)];
const ON_TOP = new Set(['cristal', 'hongoLuz', 'farol', 'fogata']);
const items = (d: RoomData) => new Set([...d.fragments, ...d.crystals, ...(d.flag ? [d.flag] : [])].map((c) => `${c.cx},${c.cy}`));

/** Todas las fichas de todas las salas con los cuatro biomas y varias semillas. */
function every(fn: (p: Piece, d: RoomData, biome: (typeof BIOMES)[number], all: Piece[]) => void): number {
  let n = 0;
  for (const d of rooms)
    for (const biome of BIOMES)
      for (const seed of [1, 7, 101, 555]) {
        const all = placeDecor(d, biome, seed);
        for (const p of all) {
          fn(p, d, biome, all);
          n++;
        }
      }
  return n;
}

describe('RISCO: fichas de decoración (D-041)', () => {
  it('misma sala, bioma y semilla dan las mismas fichas; otra semilla, otras', () => {
    const d = world.scenes[0]!.data;
    expect(placeDecor(d, 'brasa', 9)).toEqual(placeDecor(d, 'brasa', 9));
    expect(placeDecor(d, 'brasa', 9)).not.toEqual(placeDecor(d, 'brasa', 10));
  });

  it('cada bioma pone solo las fichas de su tema', () => {
    expect(
      every((p, _d, biome) => {
        const t = DECOR_THEMES[biome];
        expect([t.top, t.hang, t.light]).toContain(p.kind);
      }),
    ).toBeGreaterThan(100);
  });

  it('lo que va encima tiene aire arriba; lo que cuelga, aire debajo (nada bajo el agua ni dentro de un bloque)', () => {
    every((p, d) => {
      for (let i = 0; i < p.span; i++) {
        expect(cellAt(d.room, p.cx + i, p.cy)).toBe('#');
        if (ON_TOP.has(p.kind)) expect(cellAt(d.room, p.cx + i, p.cy - 1)).toBe('.');
        else {
          expect(cellAt(d.room, p.cx + i, p.cy + 1)).toBe('.');
          expect(cellAt(d.room, p.cx + i, p.cy + 2)).toBe('.');
        }
      }
    });
  });

  it('no tapan fragmentos, cristales, la bandera ni los sellos', () => {
    every((p, d) => {
      const busy = items(d);
      const y = ON_TOP.has(p.kind) ? p.cy - 1 : p.cy + 1;
      for (let i = 0; i < p.span; i++) expect(busy.has(`${p.cx + i},${y}`)).toBe(false);
    });
    for (const s of world.scenes)
      for (const p of placeDecor(s.data, s.biome, 3, s.seals)) {
        const y = ON_TOP.has(p.kind) ? p.cy - 1 : p.cy + 1;
        expect(s.seals.some((c) => c.cx >= p.cx && c.cx < p.cx + p.span && c.cy === y)).toBe(false);
      }
  });

  it('las luces van separadas, lejos de los peligros, y no pasan del tope del tema', () => {
    every((p, d, biome, all) => {
      if (p.kind !== DECOR_THEMES[biome].light) return;
      const lights = all.filter((q) => q.kind === p.kind);
      expect(lights.length).toBeLessThanOrEqual(DECOR_THEMES[biome].lights);
      for (const q of lights) if (q !== p) expect(Math.abs(q.cx - p.cx) >= LIGHT_GAP || Math.abs(q.cy - p.cy) >= LIGHT_GAP).toBe(true);
      const y = p.kind === 'letrero' ? p.cy + 1 : p.cy - 1;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) expect(['^', '=', 'f']).not.toContain(cellAt(d.room, p.cx + i, y + j));
    });
  });

  it('la sala no se llena: topes por tipo, y los cables miden de 4 a 8 celdas', () => {
    for (const d of rooms)
      for (const biome of BIOMES) {
        const all = placeDecor(d, biome, 42);
        const t = DECOR_THEMES[biome];
        expect(all.filter((p) => p.kind === t.top).length).toBeLessThanOrEqual(DECOR_MAX.top);
        expect(all.filter((p) => p.kind === t.hang).length).toBeLessThanOrEqual(DECOR_MAX.hang);
        const cables = all.filter((p) => p.kind === 'cable');
        expect(cables.length).toBeLessThanOrEqual(DECOR_MAX.cables);
        for (const c of cables) {
          expect(c.span).toBeGreaterThanOrEqual(4);
          expect(c.span).toBeLessThanOrEqual(8);
        }
      }
  });

  it('el mundo abierto tiene de todo: cada bioma muestra al menos una ficha propia', () => {
    for (const biome of BIOMES) {
      const kinds = new Set(world.scenes.filter((s) => s.biome === biome).flatMap((s, i) => placeDecor(s.data, biome, 101 + i * 7, s.seals).map((p) => p.kind)));
      expect(`${biome}: ${kinds.size > 0}`).toBe(`${biome}: true`);
    }
  });
});
