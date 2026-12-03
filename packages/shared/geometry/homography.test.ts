import { describe, expect, it } from 'vitest';
import { applyHomography, cssMatrix3d, homography, isValidQuad, rectQuad, type Quad } from './homography.ts';

const close = (a: { x: number; y: number }, b: { x: number; y: number }, eps = 1e-6) =>
  Math.hypot(a.x - b.x, a.y - b.y) < eps;

/** Aplica una matrix3d de CSS (por columnas) a un punto, como haría el navegador. */
function applyCss(css: string, x: number, y: number) {
  const m = css.slice('matrix3d('.length, -1).split(',').map(Number);
  const X = m[0]! * x + m[4]! * y + m[12]!;
  const Y = m[1]! * x + m[5]! * y + m[13]!;
  const W = m[3]! * x + m[7]! * y + m[15]!;
  return { x: X / W, y: Y / W };
}

// Una pared vista en ángulo: lo típico cuando el proyector no está de frente.
const wall: Quad = [
  { x: 180, y: 90 },
  { x: 1700, y: 160 },
  { x: 1620, y: 1010 },
  { x: 120, y: 930 },
];

describe('homografía', () => {
  it('lleva cada esquina a su lugar (error de reproyección ~0)', () => {
    const m = homography(rectQuad(1920, 1080), wall)!;
    rectQuad(1920, 1080).forEach((p, i) => expect(close(applyHomography(m, p), wall[i]!)).toBe(true));
  });

  it('identidad cuando las esquinas no se mueven', () => {
    const m = homography(rectQuad(1920, 1080), rectQuad(1920, 1080))!;
    expect(m.map((n) => +n.toFixed(9))).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  });

  it('una escala y un corrimiento simples dan una matriz afín', () => {
    const to: Quad = [
      { x: 100, y: 50 },
      { x: 1060, y: 50 },
      { x: 1060, y: 590 },
      { x: 100, y: 590 },
    ];
    const m = homography(rectQuad(1920, 1080), to)!;
    expect(m[0]).toBeCloseTo(0.5);
    expect(m[4]).toBeCloseTo(0.5);
    expect(m[2]).toBeCloseTo(100);
    expect(m[5]).toBeCloseTo(50);
    expect(m[6]).toBeCloseTo(0);
    expect(m[7]).toBeCloseTo(0);
  });

  it('las rectas siguen siendo rectas (el centro del cuadro cae en el cruce de las diagonales)', () => {
    const m = homography(rectQuad(1920, 1080), wall)!;
    const c = applyHomography(m, { x: 960, y: 540 });
    // Cruce de las diagonales del cuadrilátero de destino.
    const [p0, p1, p2, p3] = wall;
    const d = (p2.x - p0.x) * (p3.y - p1.y) - (p2.y - p0.y) * (p3.x - p1.x);
    const t = ((p1.x - p0.x) * (p3.y - p1.y) - (p1.y - p0.y) * (p3.x - p1.x)) / d;
    expect(close(c, { x: p0.x + t * (p2.x - p0.x), y: p0.y + t * (p2.y - p0.y) }, 1e-6)).toBe(true);
  });

  it('no hay solución con tres puntos en una recta', () => {
    const bad: Quad = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 200, y: 0 },
      { x: 0, y: 100 },
    ];
    expect(homography(rectQuad(1920, 1080), bad)).toBeNull();
  });

  it('la matrix3d de CSS lleva las esquinas del escenario a la pared', () => {
    const css = cssMatrix3d(1920, 1080, wall)!;
    expect(css.startsWith('matrix3d(')).toBe(true);
    rectQuad(1920, 1080).forEach((p, i) => expect(close(applyCss(css, p.x, p.y), wall[i]!, 1e-4)).toBe(true));
  });
});

describe('cuadrilátero válido', () => {
  it('acepta un rectángulo y una pared en ángulo', () => {
    expect(isValidQuad(rectQuad(1920, 1080))).toBe(true);
    expect(isValidQuad(wall)).toBe(true);
  });

  it('rechaza esquinas cruzadas (forma de moño) y el orden al revés', () => {
    const crossed: Quad = [wall[0], wall[2], wall[1], wall[3]];
    expect(isValidQuad(crossed)).toBe(false);
    const reversed: Quad = [wall[3], wall[2], wall[1], wall[0]];
    expect(isValidQuad(reversed)).toBe(false);
  });

  it('rechaza una forma no convexa (una esquina metida hacia adentro)', () => {
    const dent: Quad = [
      { x: 0, y: 0 },
      { x: 1000, y: 0 },
      { x: 300, y: 300 },
      { x: 0, y: 1000 },
    ];
    expect(isValidQuad(dent)).toBe(false);
  });
});
