import { describe, expect, it } from 'vitest';
import { hop } from './pulso-anim.ts';

describe('salto de la bolita', () => {
  it('sale de una barra, llega a la otra y pasa por encima de las dos', () => {
    const p = hop(0, 40, 80, 10, 20);
    expect(p[0]).toEqual({ x: 0, y: 40 });
    expect(p.at(-1)).toEqual({ x: 80, y: 10 });
    expect(Math.min(...p.map((q) => q.y))).toBe(-10);
  });
  it('avanza siempre hacia adelante', () => {
    const xs = hop(10, 5, 90, 30, 20).map((q) => q.x);
    expect(xs.every((x, i) => i === 0 || x > xs[i - 1]!)).toBe(true);
  });
});
