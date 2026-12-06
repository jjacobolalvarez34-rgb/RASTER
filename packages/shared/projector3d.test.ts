import { describe, expect, it } from 'vitest';
import { boxModel, coplanar, faceVisible, project, solveProjection, type PointPair, type Projection, type Vec3 } from './projector3d.ts';

/** Un proyector de verdad (para las pruebas): parado en `eye`, mirando a `target`. */
function camera(eye: Vec3, target: Vec3, f = 1.4): Projection {
  const sub = (a: Vec3, b: Vec3) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
  const cross = (a: Vec3, b: Vec3) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
  const norm = (a: Vec3) => {
    const l = Math.hypot(a.x, a.y, a.z);
    return { x: a.x / l, y: a.y / l, z: a.z / l };
  };
  const fw = norm(sub(target, eye));
  const r = norm(cross(fw, { x: 0, y: 1, z: 0 }));
  const d = cross(fw, r); // y de la imagen hacia abajo
  const R = [r, d, fw];
  const t = R.map((row) => -(row.x * eye.x + row.y * eye.y + row.z * eye.z));
  const K = [
    [f, 0, 0.5],
    [0, f * (16 / 9), 0.5],
    [0, 0, 1],
  ];
  const Rt = R.map((row, i) => [row.x, row.y, row.z, t[i]!]);
  return K.map((k) => [0, 1, 2, 3].map((j) => k[0]! * Rt[0]![j]! + k[1]! * Rt[1]![j]! + k[2]! * Rt[2]![j]!)).flat();
}

const box = boxModel(60, 40, 30);
const truth = camera({ x: 140, y: 110, z: 220 }, { x: 30, y: 20, z: -15 });
const pairsOf = (P: Projection, pts: Vec3[], noise = 0): PointPair[] => {
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 2 * noise;
  return pts.map((world) => {
    const p = project(P, world)!;
    return { world, screen: { x: p.x + rnd(), y: p.y + rnd() } };
  });
};

describe('mapping 3D: el proyector como cámara (DLT)', () => {
  it('con 6 o más esquinas de una caja recupera el proyector y acierta puntos nuevos', () => {
    const sol = solveProjection(pairsOf(truth, box.vertices.slice(0, 7)))!;
    expect(sol).not.toBeNull();
    expect(sol.error).toBeLessThan(1e-9);
    const extra = box.vertices[7]!; // la esquina que no se usó
    const a = project(sol.P, extra)!, b = project(truth, extra)!;
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(1e-9);
    const mid = { x: 30, y: 40, z: -15 }; // centro de la tapa
    const c = project(sol.P, mid)!, e = project(truth, mid)!;
    expect(Math.hypot(c.x - e.x, c.y - e.y)).toBeLessThan(1e-9);
  });

  it('con marcas imprecisas (±1 px en 1920) el error queda chico', () => {
    const sol = solveProjection(pairsOf(truth, box.vertices, 1 / 1920))!;
    expect(sol.error).toBeLessThan(2 / 1920);
  });

  it('pide al menos 6 puntos y que no estén todos en un mismo plano', () => {
    expect(solveProjection(pairsOf(truth, box.vertices.slice(0, 5)))).toBeNull();
    const front = box.faces[0]!.corners;
    const flat = [...front, { x: 30, y: 20, z: 0 }, { x: 10, y: 30, z: 0 }];
    expect(coplanar(flat)).toBe(true);
    expect(solveProjection(pairsOf(truth, flat))).toBeNull();
  });

  it('caras que se ven: desde adelante, a la derecha y arriba se ven frente, derecha y tapa', () => {
    const seen = box.faces.filter((f) => faceVisible(truth, f)).map((f) => f.name);
    expect(seen.sort()).toEqual(['Arriba', 'Derecha', 'Frente']);
  });
});
