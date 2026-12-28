import { describe, expect, it } from 'vitest';
import { dpadDirections, roomFor } from './touch-pad.ts';

const dirs = (dx: number, dy: number) => [...dpadDirections(dx, dy, 100)].sort();

describe('cruz táctil', () => {
  it('el centro no aprieta nada', () => {
    expect(dirs(0, 0)).toEqual([]);
    expect(dirs(10, -10)).toEqual([]);
  });

  it('las cuatro direcciones (y hacia abajo en pantalla es "down")', () => {
    expect(dirs(80, 0)).toEqual(['right']);
    expect(dirs(-80, 0)).toEqual(['left']);
    expect(dirs(0, -80)).toEqual(['up']);
    expect(dirs(0, 80)).toEqual(['down']);
  });

  it('en diagonal aprieta dos', () => {
    expect(dirs(60, -60)).toEqual(['right', 'up']);
    expect(dirs(-60, 60)).toEqual(['down', 'left']);
  });

  it('casi derecho sigue siendo una sola dirección', () => {
    expect(dirs(80, -20)).toEqual(['right']);
    expect(dirs(-15, 80)).toEqual(['down']);
  });
});

it('el juego queda entre los pulgares, con su forma, y de pie se ve entero', () => {
  const b = roomFor(800, 360, 16 / 9, 128, 678);
  expect(b.x).toBeGreaterThanOrEqual(128);
  expect(b.x + b.w).toBeLessThanOrEqual(678);
  expect(b.w / b.h).toBeCloseTo(16 / 9, 5);
  expect(b.y + b.h).toBeLessThanOrEqual(360);
  expect(roomFor(360, 800, 16 / 9, 126, 230)).toEqual({ x: 0, y: 0, w: 360, h: 800 });
});
