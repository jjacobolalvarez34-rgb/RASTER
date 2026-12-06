import { describe, expect, it } from 'vitest';
import { findWallObjects } from './wall-vision.ts';

const W = 320, H = 180;

/** Foto enderezada sintética: pared con luz despareja y ruido, y lo que se le dibuje encima. */
function wall(draw: (set: (x: number, y: number, rgb: [number, number, number]) => void) => void, opts: { gradient?: number } = {}) {
  const px = new Uint8ClampedArray(W * H * 4);
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const g = opts.gradient ?? 0.25;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const light = 1 - g * (x / W) - 0.1 * (y / H); // más oscuro a la derecha y abajo
      px[i] = 178 * light + rnd() * 6;
      px[i + 1] = 168 * light + rnd() * 6;
      px[i + 2] = 150 * light + rnd() * 6;
      px[i + 3] = 255;
    }
  draw((x, y, rgb) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (Math.round(y) * W + Math.round(x)) * 4;
    px[i] = rgb[0];
    px[i + 1] = rgb[1];
    px[i + 2] = rgb[2];
  });
  return px;
}

const rect = (set: (x: number, y: number, c: [number, number, number]) => void, x0: number, y0: number, x1: number, y1: number, c: [number, number, number]) => {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) set(x, y, c);
};

describe('Escaneo, paso 2: encontrar cosas en la pared', () => {
  it('una pared vacía (con luz despareja) no tiene nada', () => {
    expect(findWallObjects(wall(() => {}), W, H)).toEqual([]);
  });

  it('encuentra una repisa, un cuadro y un globo, y sabe qué es cada uno', () => {
    const px = wall((set) => {
      rect(set, 40, 120, 200, 128, [110, 70, 40]); // repisa de madera
      rect(set, 220, 30, 280, 90, [40, 50, 70]); // cuadro oscuro
      for (let y = 20; y < 60; y++) for (let x = 60; x < 100; x++) if (Math.hypot(x - 80, y - 40) < 20) set(x, y, [220, 40, 70]); // globo rojo
    });
    const found = findWallObjects(px, W, H);
    const by = (c: string) => found.find((f) => f.clase === c);
    expect(found.map((f) => f.clase).sort()).toEqual(['cuadro', 'globo', 'repisa']);
    const shelf = by('repisa')!;
    expect(shelf.shape).toBe('rect');
    expect(shelf.points[0]!.x).toBeCloseTo(40 / W, 1);
    expect(shelf.points[0]!.y).toBeCloseTo(120 / H, 1);
    expect(shelf.points[2]!.x).toBeCloseTo(200 / W, 1);
    expect(by('cuadro')!.points[0]!.x).toBeCloseTo(220 / W, 1);
    expect(by('globo')!.shape).toBe('libre');
    expect(by('globo')!.points.length).toBe(16);
    for (const f of found) expect(f.role).toBe('plataforma');
  });

  it('aunque la foto salga girada, una repisa sigue siendo repisa y un cuadro, cuadro', () => {
    const a = (8 * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    const rot = (set: (x: number, y: number, c: [number, number, number]) => void, cx: number, cy: number, hw: number, hh: number, col: [number, number, number]) => {
      for (let y = -60; y <= 60; y += 0.5) for (let x = -120; x <= 120; x += 0.5) if (Math.abs(x) <= hw && Math.abs(y) <= hh) set(cx + x * c - y * s, cy + x * s + y * c, col);
    };
    const px = wall((set) => {
      rot(set, 110, 130, 80, 4, [110, 70, 40]);
      rot(set, 250, 60, 30, 25, [40, 50, 70]);
    });
    const found = findWallObjects(px, W, H);
    expect(found.map((f) => f.clase).sort()).toEqual(['cuadro', 'repisa']);
    expect(found.every((f) => f.shape === 'libre' && f.points.length === 4)).toBe(true);
  });

  it('las marcas verdes y lo de fuera de la foto (negro) no cuentan', () => {
    const px = wall((set) => {
      rect(set, 0, 0, 30, 180, [0, 0, 0]); // fuera de la foto
      rect(set, 18, 10, 32, 26, [40, 255, 140]); // marca de arriba a la izquierda (0,08 · 0,1)
    });
    expect(findWallObjects(px, W, H)).toEqual([]);
  });

  it('una sombra suave no es un objeto', () => {
    const px = wall((set) => {
      for (let y = 40; y < 140; y++) for (let x = 100; x < 220; x++) set(x, y, [150, 142, 127]); // la misma pared, un poco más oscura
    });
    expect(findWallObjects(px, W, H)).toEqual([]);
  });
});
