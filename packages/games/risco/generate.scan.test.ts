import { findWallObjects, spaceMapFromLayout, type CalibrationObject } from '@raster/shared';
import { describe, expect, it } from 'vitest';
import { generate, reachable, surfaces } from './generate.ts';
import { COLS, ROWS } from './levels.ts';

// Etapa 9 → RISCO: lo que encuentra el escaneo, agregado al montaje tal cual (como hace el panel),
// tiene que dar un nivel armado desde la pared y jugable.

const W = 320, H = 180;

/** Foto enderezada sintética, algo girada (6°): pared con ruido, tres repisas y un cuadro. */
function scannedWall(): Uint8ClampedArray {
  const px = new Uint8ClampedArray(W * H * 4);
  let seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < W * H; i++) {
    px[i * 4] = 176 + rnd() * 6;
    px[i * 4 + 1] = 166 + rnd() * 6;
    px[i * 4 + 2] = 150 + rnd() * 6;
    px[i * 4 + 3] = 255;
  }
  const a = (6 * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const box = (cx: number, cy: number, hw: number, hh: number, col: [number, number, number]) => {
    for (let y = -hh; y <= hh; y += 0.5)
      for (let x = -hw; x <= hw; x += 0.5) {
        const X = Math.round(cx + x * c - y * s), Y = Math.round(cy + x * s + y * c);
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const i = (Y * W + X) * 4;
        [px[i], px[i + 1], px[i + 2]] = col;
      }
  };
  box(90, 140, 60, 4, [110, 70, 40]); // repisa baja
  box(200, 100, 55, 4, [110, 70, 40]); // repisa del medio
  box(110, 62, 45, 4, [110, 70, 40]); // repisa alta
  box(255, 50, 22, 18, [40, 50, 70]); // cuadro
  return px;
}

describe('RISCO desde una pared escaneada (Etapa 9)', () => {
  it('lo que encuentra el escaneo arma la subida desde la pared, y se puede jugar', () => {
    const found = findWallObjects(scannedWall(), W, H);
    expect(found.filter((f) => f.clase === 'repisa').length).toBe(3);
    expect(found.some((f) => f.clase === 'cuadro')).toBe(true);
    // Igual que el botón "Agregar al montaje" del panel.
    const objects: CalibrationObject[] = found.map((f, k) => ({ id: `e${k + 1}`, name: `${f.clase} ${k + 1}`, role: f.role, shape: f.shape, points: f.points, clase: f.clase }));
    const map = spaceMapFromLayout({ corners: null, faces: [], masks: [], objects });
    const level = generate(map, 11);
    expect(level.source).toBe('mapa');
    expect(level.used).toBeGreaterThanOrEqual(3);
    for (const [i, { room }] of level.rooms.entries()) {
      expect(room.w).toBe(COLS);
      expect(room.h).toBe(ROWS);
      const reach = reachable(surfaces(room.cells.map((r) => [...r])), Math.floor(room.spawn.x / 16), Math.round(room.spawn.y / 16));
      expect(reach.length, `sala ${i + 1}`).toBeGreaterThan(0);
      expect(Math.min(...reach.map((s) => s.y)), `sala ${i + 1}: se llega arriba`).toBeLessThanOrEqual(5);
    }
    expect(level.rooms.at(-1)!.flag).not.toBeNull();
  });
});
