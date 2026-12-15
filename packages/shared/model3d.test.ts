import { describe, expect, it } from 'vitest';
import { boxShadow, cameraAt, project, type Vec3 } from './projector3d.ts';
import { facetToFace, hullPoints, isBoxLike, modelLandmarks, newellNormal, planarFacets, projectorCenter, simplifyLoop, solveModel } from './model3d.ts';

/**
 * Una casita (en cm, sistema de la caja: frente en z = 0, fondo hacia z negativo): paredes de
 * 100 × 60, fondo 40 y techo a dos aguas con la cumbrera a 100 de alto. Caras hacia afuera.
 */
function house(): { vertices: Vec3[]; indices: number[] } {
  const vertices: Vec3[] = [];
  const indices: number[] = [];
  const poly = (pts: [number, number, number][]) => {
    const base = vertices.length;
    for (const [x, y, z] of pts) vertices.push({ x, y, z });
    for (let i = 1; i + 1 < pts.length; i++) indices.push(base, base + i, base + i + 1);
  };
  const D = -40;
  poly([[0, 0, 0], [100, 0, 0], [100, 60, 0], [50, 100, 0], [0, 60, 0]]); // frente (mira a +z)
  poly([[0, 0, D], [0, 60, D], [50, 100, D], [100, 60, D], [100, 0, D]]); // atrás
  poly([[100, 0, 0], [100, 0, D], [100, 60, D], [100, 60, 0]]); // derecha
  poly([[0, 0, D], [0, 0, 0], [0, 60, 0], [0, 60, D]]); // izquierda
  poly([[100, 60, 0], [100, 60, D], [50, 100, D], [50, 100, 0]]); // techo derecho
  poly([[0, 60, D], [0, 60, 0], [50, 100, 0], [50, 100, D]]); // techo izquierdo
  poly([[0, 0, D], [100, 0, D], [100, 0, 0], [0, 0, 0]]); // piso
  return { vertices, indices };
}

const camera = () => cameraAt({ x: 170, y: 190, z: 320 }, { x: 50, y: 50, z: -20 }, 1.4, 16 / 9);

describe('Objeto 3D con forma propia (D-087)', () => {
  it('encuentra las 7 caras planas de la casita, con su contorno', () => {
    const { vertices, indices } = house();
    const facets = planarFacets(vertices, indices);
    expect(facets).toHaveLength(7);
    const sizes = facets.map((f) => f.loop.length).sort();
    expect(sizes).toEqual([4, 4, 4, 4, 4, 5, 5]);
    // El contorno gira como los triángulos: su normal mira hacia afuera.
    const front = facets.find((f) => f.loop.every((p) => p.z === 0))!;
    expect(newellNormal(front.loop).z).toBeGreaterThan(0);
  });

  it('las puntas son las del modelo, no las de su caja (y no es una caja)', () => {
    const { vertices } = house();
    const lm = modelLandmarks(vertices, 100, 100, 40);
    expect(lm.filter(Boolean)).toHaveLength(8);
    expect(lm[0]).toEqual({ x: 0, y: 60, z: 0 }); // frente arriba izq.: el alero, no el aire
    expect(isBoxLike(lm, 100, 100, 40)).toBe(false);
    // Un cubo sí es una caja.
    const cube: Vec3[] = [];
    for (const x of [0, 50]) for (const y of [0, 50]) for (const z of [0, -50]) cube.push({ x, y, z });
    expect(isBoxLike(modelLandmarks(cube, 50, 50, 50), 50, 50, 50)).toBe(true);
  });

  it('con las puntas marcadas calcula el proyector y crea las caras que se ven', () => {
    const { vertices, indices } = house();
    const lm = modelLandmarks(vertices, 100, 100, 40);
    const P = camera();
    const marks = lm.map((l) => l && project(P, l));
    const facets = planarFacets(vertices, indices).map((f) => f.loop);
    const r = solveModel('Casita', lm, facets, marks);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.error).toBeLessThan(1e-6);
    const C = projectorCenter(r.P)!;
    expect(Math.hypot(C.x - 170, C.y - 190, C.z - 320)).toBeLessThan(0.5);
    // Desde arriba a la derecha se ven el frente, la pared derecha y el lado derecho del techo; el
    // izquierdo queda de espaldas.
    expect(r.faces.map((f) => f.name)).toEqual(['Casita · Cara 1', 'Casita · Cara 2', 'Casita · Cara 3']);
    expect(r.faces.some((f) => f.normal.x < -0.5)).toBe(false);
    const front = r.faces.find((f) => f.normal.z > 0.99)!;
    expect(front.contorno).toHaveLength(5); // la casita de frente es un pentágono
    expect(front.orientacion).toBe('vertical');
    expect(r.faces.find((f) => f.normal.x > 0.99)!.contorno).toBeUndefined(); // la pared llena su rectángulo
    expect(r.faces.some((f) => f.orientacion === 'horizontal')).toBe(true); // el techo
    for (const f of r.faces) for (const p of [...f.corners, ...(f.contorno ?? [])]) expect(p.x).toBeGreaterThanOrEqual(-0.5);
    // El contorno dibujado coincide con las puntas proyectadas del frente.
    const ridge = project(P, { x: 50, y: 100, z: 0 })!;
    expect(front.outline.some((p) => Math.hypot(p.x - ridge.x, p.y - ridge.y) < 1e-4)).toBe(true);
  });

  it('pide 6 puntas y que no estén en un plano', () => {
    const { vertices, indices } = house();
    const lm = modelLandmarks(vertices, 100, 100, 40);
    const P = camera();
    const facets = planarFacets(vertices, indices).map((f) => f.loop);
    const few = lm.map((l, i) => (l && i < 5 ? project(P, l) : null));
    const r = solveModel('Casita', lm, facets, few);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('al menos 6');
  });

  it('la cara de la casita como cara de calibración: rectángulo que la envuelve y contorno dentro', () => {
    const P = camera();
    const f = facetToFace(P, [{ x: 0, y: 0, z: 0 }, { x: 100, y: 0, z: 0 }, { x: 100, y: 60, z: 0 }, { x: 50, y: 100, z: 0 }, { x: 0, y: 60, z: 0 }], 'x')!;
    expect(f.contorno!.map((p) => [Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100])).toEqual([
      [0, 1],
      [1, 1],
      [1, 0.4],
      [0.5, 0],
      [0, 0.4],
    ]);
    // Las esquinas del rectángulo: arriba a la izquierda es (0, 100) del frente.
    const tl = project(P, { x: 0, y: 100, z: 0 })!;
    expect(f.corners[0].x).toBeCloseTo(tl.x, 4);
  });

  it('la envolvente trae la cumbrera y la sombra sale con la forma de la casita', () => {
    const { vertices } = house();
    const hull = hullPoints(vertices);
    expect(hull.length).toBeLessThanOrEqual(64);
    expect(hull.some((p) => p.y === 100)).toBe(true);
    const P = camera();
    const flat = hull.flatMap((p) => [p.x, p.y, p.z]);
    const l = { x: 0.3, y: 0.4, z: 0.87 };
    const withHull = boxShadow({ w: 100, h: 100, d: 40, P, hull: flat }, l)!;
    const asBox = boxShadow({ w: 100, h: 100, d: 40, P }, l)!;
    expect(withHull.length).toBeGreaterThanOrEqual(3);
    // La casita tapa menos luz que su caja: le falta las esquinas de arriba.
    const area = (q: { x: number; y: number }[]) => Math.abs(q.reduce((s, p, i) => s + p.x * q[(i + 1) % q.length]!.y - q[(i + 1) % q.length]!.x * p.y, 0)) / 2;
    expect(area(withHull)).toBeLessThan(area(asBox));
  });

  it('simplifica contornos: quita puntos en línea y deja como mucho 32', () => {
    expect(simplifyLoop([{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }])).toHaveLength(4);
    const circle = Array.from({ length: 100 }, (_, i) => ({ x: Math.cos((i / 100) * Math.PI * 2) * 50, y: Math.sin((i / 100) * Math.PI * 2) * 50 }));
    expect(simplifyLoop(circle).length).toBeLessThanOrEqual(32);
  });
});
