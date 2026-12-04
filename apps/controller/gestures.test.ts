import { describe, expect, it } from 'vitest';
import { moveTrack, startTrack, swipeMin, swipeOf } from './gestures.ts';

const MIN = 40;

/** Mueve el dedo en pasos iguales de (x0, y0) a (x1, y1) entre t0 y t1; devuelve la primera dirección. */
function drag(tr: ReturnType<typeof startTrack>, x0: number, y0: number, x1: number, y1: number, t0: number, t1: number, steps: number) {
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    const d = moveTrack(tr, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, t0 + (t1 - t0) * k, MIN);
    if (d) return d;
  }
  return null;
}

describe('gestos del control', () => {
  it('reconoce un deslizamiento rápido a cada lado', () => {
    expect(drag(startTrack(100, 100, 0), 100, 100, 180, 104, 0, 80, 5)).toBe('right');
    expect(drag(startTrack(100, 100, 0), 100, 100, 20, 96, 0, 80, 5)).toBe('left');
    expect(drag(startTrack(100, 100, 0), 100, 100, 104, 180, 0, 80, 5)).toBe('down');
  });

  it('un deslizamiento lento también cuenta (antes se perdía pasados 350 ms)', () => {
    expect(drag(startTrack(100, 100, 0), 100, 100, 170, 100, 0, 900, 40)).toBe('right');
  });

  it('mantener y después deslizar funciona', () => {
    const tr = startTrack(100, 100, 0);
    // Quieto medio segundo, con el temblor normal del dedo.
    for (let t = 16; t < 500; t += 16) expect(moveTrack(tr, 100 + (t % 3), 100 - (t % 2), t, MIN)).toBeNull();
    expect(drag(tr, 102, 100, 160, 100, 500, 580, 6)).toBe('right');
  });

  it('lo que el dedo se corre despacio mientras mantiene no se suma al deslizamiento', () => {
    const tr = startTrack(100, 100, 0);
    // Se corre 30 px a la izquierda en 2 s, de a poco y con pausas.
    for (let i = 1; i <= 3; i++) expect(moveTrack(tr, 100 - i * 11, 100, i * 600, MIN)).toBeNull();
    // Después un deslizamiento corto a la izquierda que no llega al mínimo: no cuenta.
    expect(drag(tr, 67, 100, 40, 100, 1900, 1950, 4)).toBeNull();
  });

  it('un golpe rápido que llega en un solo evento se reconoce (también al soltar)', () => {
    const tr = startTrack(100, 100, 0);
    expect(moveTrack(tr, 190, 102, 300, MIN)).toBe('right');
  });

  it('diagonales y toques no tienen dirección; solo se avisa una vez', () => {
    expect(swipeOf(50, 48, MIN)).toBeNull();
    expect(swipeOf(5, 3, MIN)).toBeNull();
    const tr = startTrack(0, 0, 0);
    expect(moveTrack(tr, 80, 0, 50, MIN)).toBe('right');
    expect(moveTrack(tr, 160, 0, 100, MIN)).toBeNull();
  });

  it('la distancia mínima se ajusta al celular, entre 32 y 56 px', () => {
    expect(swipeMin(390, 844)).toBeCloseTo(46.8);
    expect(swipeMin(200, 300)).toBe(32);
    expect(swipeMin(1000, 1400)).toBe(56);
  });
});
