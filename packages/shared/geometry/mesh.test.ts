import { describe, expect, it } from 'vitest';
import { clampMeshPoint, flatMesh, isFlatMesh, isValidMesh, MESH_MAX, MESH_N, meshForward, meshInverse, meshOffset } from './mesh.ts';

/** Una malla curvada como un globo: el centro se infla hacia afuera. */
function bulge(amount = 0.06) {
  return flatMesh().map((p) => {
    const dx = p.x - 0.5;
    const dy = p.y - 0.5;
    const f = Math.max(0, 1 - (dx * dx + dy * dy) * 4);
    return { x: p.x + dx * amount * f * 2, y: p.y + dy * amount * f * 2 };
  });
}

describe('malla curva (Etapa 3c)', () => {
  it('la malla plana no corre nada', () => {
    const m = flatMesh();
    expect(m).toHaveLength(MESH_N * MESH_N);
    expect(isFlatMesh(m)).toBe(true);
    expect(isFlatMesh(null)).toBe(true);
    for (const [u, v] of [[0, 0], [0.33, 0.71], [1, 1], [0.5, 0.5]] as const) {
      const d = meshOffset(m, u, v);
      expect(Math.abs(d.x) + Math.abs(d.y)).toBeLessThan(1e-9);
    }
  });

  it('pasa exacto por cada punto de la malla', () => {
    const m = bulge();
    expect(isFlatMesh(m)).toBe(false);
    for (let k = 0; k < m.length; k++) {
      const i = k % MESH_N;
      const j = Math.floor(k / MESH_N);
      const p = meshForward(m, { x: i / (MESH_N - 1), y: j / (MESH_N - 1) });
      expect(p.x).toBeCloseTo(m[k]!.x, 9);
      expect(p.y).toBeCloseTo(m[k]!.y, 9);
    }
  });

  it('es suave: sin saltos entre puntos vecinos', () => {
    const m = bulge(0.1);
    let prev = meshForward(m, { x: 0, y: 0.4 });
    for (let s = 1; s <= 400; s++) {
      const p = meshForward(m, { x: s / 400, y: 0.4 });
      expect(Math.hypot(p.x - prev.x, p.y - prev.y)).toBeLessThan(0.006);
      prev = p;
    }
  });

  it('el camino de vuelta encuentra el punto original', () => {
    const m = bulge(0.1);
    for (const p of [{ x: 0.2, y: 0.3 }, { x: 0.5, y: 0.5 }, { x: 0.81, y: 0.66 }]) {
      const back = meshInverse(m, meshForward(m, p));
      expect(back.x).toBeCloseTo(p.x, 4);
      expect(back.y).toBeCloseTo(p.y, 4);
    }
  });

  it('valida: 64 puntos y ninguno más lejos de lo permitido', () => {
    expect(isValidMesh(flatMesh())).toBe(true);
    expect(isValidMesh(bulge())).toBe(true);
    expect(isValidMesh(flatMesh().slice(1))).toBe(false);
    const far = flatMesh();
    far[10] = { x: far[10]!.x + MESH_MAX + 0.01, y: far[10]!.y };
    expect(isValidMesh(far)).toBe(false);
    expect(isValidMesh([...flatMesh().slice(0, 63), { x: Number.NaN, y: 0 }])).toBe(false);
    expect(isValidMesh('malla')).toBe(false);
  });

  it('un punto arrastrado lejos queda dentro del límite', () => {
    const p = clampMeshPoint(0, { x: 0.9, y: -0.9 });
    expect(p).toEqual({ x: MESH_MAX, y: -MESH_MAX });
  });
});
