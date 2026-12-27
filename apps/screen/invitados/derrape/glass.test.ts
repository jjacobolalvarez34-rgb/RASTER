import { describe, expect, it } from 'vitest';
import { DENTS } from '../../../../packages/games/derrape/race.ts';
import { DESIGNS } from './car-designs.ts';
import { cracks, CRACKS } from './glass.ts';

const cab = DESIGNS['colibri']!.cabin!, drop = -0.5;
const hit = (...d: number[]): Float32Array => { const l = new Float32Array(DENTS * 4); l.set(d); return l; };
const of = (l: Float32Array): { sum: number; out: Float32Array } => { const out = new Float32Array(CRACKS * 4); return { sum: cracks(cab, drop, l, out), out }; };

describe('vidrios de DAKART', () => {
  it('un rayón no los rompe y un golpe de frente sí', () => {
    expect(of(hit(0.2, 0, 1.95, 0.06)).sum).toBe(0);
    const { sum, out } = of(hit(0.2, 0, 1.95, 0.32));
    expect(sum).toBeGreaterThan(0.3);
    expect(out[2]).toBeGreaterThan(cab.frontTop);
    expect(out[0]).toBeCloseTo(0.2);
  });
  it('más duro rompe más, y al reparar queda nuevo', () => {
    expect(of(hit(0, 0, 1.95, 0.4)).sum).toBeGreaterThan(of(hit(0, 0, 1.95, 0.25)).sum);
    expect(of(new Float32Array(DENTS * 4)).out.every((v) => v === 0)).toBe(true);
  });
  it('cada golpe rompe el vidrio que tiene al lado', () => {
    expect(of(hit(0, 0, -1.95, 0.4)).out[2]).toBeLessThan(cab.rearTop);
    const side = of(hit(-0.9, 0.2, -0.3, 0.3)).out;
    expect(side[0]).toBeLessThan(-cab.top * 0.9);
  });
  it('caben cuatro, las peores primero, y un carro sin cabina no tiene', () => {
    const many = hit(0.7, 0.3, 1.9, 0.3, -0.7, 0.3, 1.9, 0.4, 0, 0.8, 0, 0.35, 0.8, 0.2, 0, 0.3, -0.8, 0.2, 0, 0.45, 0, 0, -1.9, 0.4);
    const { out } = of(many), s = [3, 7, 11, 15].map((k) => out[k]!);
    expect(s.every((v, i) => v > 0 && (!i || v <= s[i - 1]!))).toBe(true);
    expect(cracks(undefined, drop, many, out)).toBe(0);
  });
});
