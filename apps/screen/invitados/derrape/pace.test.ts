import { describe, expect, it } from 'vitest';
import { Ear, nextTry, Pace } from './pace.ts';

/** Pasa `seconds` de cuadros de `ms`; `waited` = la tarjeta va atrasada. Devuelve cuántas veces pidió menos calidad. */
const run = (p: Pace, seconds: number, ms: number, waited: boolean, base = 1): number => {
  let less = 0;
  for (let t = 0; t < seconds * 1000; t += ms) if (p.feed(ms, waited, base) === 'menos') less++;
  return less;
};

describe('DAKART: resolución automática', () => {
  it('un golpe con tirones sueltos no pixela la imagen', () => {
    const p = new Pace();
    for (let k = 0; k < 10; k++) { run(p, 1.2, 25, true); p.feed(300, true, 1); }
    expect(p.scale).toBe(1);
  });
  it('si lo lento es el procesador, achicar no sirve y no se hace', () => {
    const p = new Pace();
    expect(run(p, 40, 55, false)).toBe(0);
    expect(p.scale).toBe(1);
  });
  it('si no alcanza la tarjeta baja de a poco, con tope, y solo muy lento pide menos calidad', () => {
    const p = new Pace(), low = new Pace();
    expect(run(p, 40, 34, true)).toBe(0);
    expect(p.scale).toBeCloseTo(0.7);
    expect(run(low, 40, 50, true, 0.75)).toBeGreaterThan(0);
    expect(low.scale * 0.75).toBeGreaterThanOrEqual(0.549);
  });
  it('al aliviarse vuelve a su tamaño completo', () => {
    const p = new Pace();
    run(p, 20, 38, true);
    expect(p.scale).toBeLessThan(0.8);
    run(p, 40, 17, false);
    expect(p.scale).toBe(1);
  });
  it('en el límite no se queda subiendo y bajando', () => {
    const p = new Pace();
    let changes = 0, was = 1;
    // Con más de 0.85 de tamaño la tarjeta no alcanza; con menos, sobra.
    for (let t = 0; t < 180_000;) {
      const over = p.scale > 0.85, ms = over ? 36 : 18;
      p.feed(ms, over, 1);
      t += ms;
      if (p.scale !== was) { changes++; was = p.scale; }
    }
    expect(changes).toBeLessThan(14);
  });
});

describe('DAKART: calidad de una carrera a la otra', () => {
  const order = ['minima', 'baja', 'media', 'alta'];
  it('vuelve a probar la mejor hasta quedar corta dos veces', () => {
    expect(nextTry(order, 'alta', 'media', 1, false)).toBe('alta');
    expect(nextTry(order, 'alta', 'baja', 2, false)).toBe('baja');
  });
  it('cuando al equipo le sobra sube de a una, sin pasar de la mejor', () => {
    const p = new Pace();
    run(p, 20, 45, true);
    expect(p.easy).toBe(false);
    run(p, 40, 17, false);
    expect(p.easy).toBe(true);
    expect(nextTry(order, 'alta', 'baja', 2, p.easy)).toBe('media');
    expect(nextTry(order, 'media', 'media', 3, true)).toBe('media');
  });
});

describe('DAKART: el sonido que no alcanza', () => {
  /** Un cuadro cada 16 ms; por cada segundo, el reloj del sonido pierde `lost` milésimas. */
  const go = (e: Ear, seconds: number, lost: number, t = 5000): number => { let n = 0; for (let k = 0; k < seconds * 1000; k += 16) if (e.feed(t + k, t + k - (k / 1000) * lost)) n++; return n; };
  it('pide aligerar cuando se atrasa varios segundos seguidos', () => expect(go(new Ear(), 6, 60)).toBe(1));
  it('no se asusta con un reloj apenas distinto', () => expect(go(new Ear(), 60, 1)).toBe(0));
  it('ni con un tirón suelto, ni con la página dormida', () => {
    const e = new Ear();
    let n = 0;
    for (let k = 0, lag = 0; k < 40_000; k += 16) { if (k % 10_000 === 0) lag += 80; if (k === 20_000) { k += 9000; lag += 8000; } if (e.feed(5000 + k, 5000 + k - lag)) n++; }
    expect(n).toBe(0);
  });
});
