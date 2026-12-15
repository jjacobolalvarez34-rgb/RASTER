import { describe, expect, it } from 'vitest';
import { dpadDirections } from './touch-pad.ts';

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
