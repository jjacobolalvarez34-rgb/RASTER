import { describe, expect, it } from 'vitest';
import { Shake, SHAKE, shakeTransform } from './shake.ts';

describe('Shake (sacudida de cámara, D-095)', () => {
  it('quieta sin golpes', () => {
    const s = new Shake({ amount: 1 });
    expect(s.offset(1.23)).toEqual({ x: 0, y: 0, rot: 0, zoom: 1 });
  });

  it('un golpe grande mueve más que uno chico', () => {
    const peak = (trauma: number) => {
      const s = new Shake({ amount: 1 });
      s.add(trauma);
      let m = 0;
      for (let t = 0; t < 1; t += 0.005) m = Math.max(m, Math.abs(s.offset(t).x));
      return m;
    };
    expect(peak(SHAKE.huge)).toBeGreaterThan(peak(SHAKE.tap) * 4);
  });

  it('se calma sola en menos de un segundo', () => {
    const s = new Shake({ amount: 1 });
    s.add(SHAKE.huge, 1, 0);
    for (let i = 0; i < 60; i++) s.step(1 / 60);
    expect(s.level).toBe(0);
    expect(s.offset(0.5)).toEqual({ x: 0, y: 0, rot: 0, zoom: 1 });
  });

  it('el trauma no pasa de 1 y el corrimiento tiene tope', () => {
    const s = new Shake({ amount: 1, maxPx: 20 });
    for (let i = 0; i < 20; i++) s.add(SHAKE.huge, 1, 1);
    expect(s.level).toBe(1);
    for (let t = 0; t < 1; t += 0.01) expect(Math.abs(s.offset(t).x)).toBeLessThanOrEqual(40);
  });

  it('se mueve suave: de un cuadro al siguiente no salta', () => {
    const s = new Shake({ amount: 1, maxPx: 20 });
    s.add(1);
    let prev = s.offset(0).x;
    for (let t = 1 / 60; t < 0.5; t += 1 / 60) {
      const x = s.offset(t).x;
      expect(Math.abs(x - prev)).toBeLessThan(20);
      prev = x;
    }
  });

  it('con "reducir movimiento" se mueve mucho menos', () => {
    const full = new Shake({ amount: 1 });
    const calm = new Shake({ amount: 0.35 });
    full.add(1);
    calm.add(1);
    expect(Math.abs(calm.offset(0.37).x)).toBeLessThan(Math.abs(full.offset(0.37).x));
  });

  it('la transformación quieta es la escala sola', () => {
    expect(shakeTransform({ x: 0, y: 0, rot: 0, zoom: 1 }, 800, 600, 2, 2)).toEqual([2, 0, -0, 2, 0, 0]);
  });

  it('el centro del canvas queda en su lugar al girar y acercar', () => {
    const [a, b, c, d, e, f] = shakeTransform({ x: 0, y: 0, rot: 0.02, zoom: 1.03 }, 800, 600, 1, 1);
    expect(a * 400 + c * 300 + e).toBeCloseTo(400);
    expect(b * 400 + d * 300 + f).toBeCloseTo(300);
  });
});
