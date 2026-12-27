import { describe, expect, it } from 'vitest';
import { CARS } from '../../../../packages/games/derrape/cars.ts';
import { carModel } from './car-models.ts';
import { burnt, haze } from './lamps.ts';
import { KIND, type Grain } from './particles.ts';

describe('luces de DAKART', () => {
  it('todos los carros tienen faros a los dos lados y luces rojas atrás', () => {
    for (const c of CARS) {
      const l = carModel(c.id).lamps, front = l.filter((q) => !q.rear), rear = l.filter((q) => q.rear);
      expect(front.some((q) => q.p[0] > 0.2) && front.some((q) => q.p[0] < -0.2), c.id).toBe(true);
      expect(rear.some((q) => q.p[0] > 0.2) && rear.some((q) => q.p[0] < -0.2), c.id).toBe(true);
      expect(front.length, c.id).toBeLessThan(14);
      for (const q of l) expect(Math.abs(q.p[2]), c.id).toBeLessThan(c.size[2] / 2 + 0.3);
    }
  });
  it('un golpe hondo apaga el faro de ese lado y no el otro', () => {
    const f = carModel('colibri').lamps.filter((q) => !q.rear), a = f.reduce((m, q) => (q.p[0] > m.p[0] ? q : m)), b = f.reduce((m, q) => (q.p[0] < m.p[0] ? q : m)), dents = new Float32Array(32);
    dents.set([...a.p, 0.35]);
    expect(burnt(a, dents)).toBe(true);
    expect(burnt(b, dents)).toBe(false);
    dents[3] = 0.1;
    expect(burnt(a, dents)).toBe(false);
  });
  it('el humo del medio tapa y el de al lado no', () => {
    const g = (x: number, z: number): Grain => ({ x, y: 0, z, vx: 0, vy: 0, vz: 0, size: 1.5, grow: 0, life: 1, age: 0.1, r: 1, g: 1, b: 1, a: 0.6, kind: KIND.humo, fall: 0, drag: 0, seed: 0 });
    expect(haze([g(0, 10), g(0.3, 14)], [0, 0, 0], [0, 0, 30])).toBeGreaterThan(0.4);
    expect(haze([g(6, 10)], [0, 0, 0], [0, 0, 30])).toBe(0);
  });
});
