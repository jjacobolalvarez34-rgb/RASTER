import { describe, expect, it } from 'vitest';
import { applyHomography, homography, type Quad } from './geometry/homography.ts';
import { flatMesh, isFlatMesh, isValidMesh, MESH_MAX, meshForward } from './geometry/mesh.ts';
import {
  allMasks,
  clampCoarsePoint,
  coarseFromMesh,
  coarseGrid,
  COARSE_N,
  exportLayout,
  fineMove,
  flatCoarse,
  freeShape,
  importLayout,
  meshFromCoarse,
  shapeClipPath,
  shapeOutline,
  shapePolygon,
  snapPoint,
  snapTargets,
} from './layers.ts';
import type { CalibrationLayout, NormQuad } from './protocol.ts';

const Q: NormQuad = [
  { x: 0.2, y: 0.1 },
  { x: 0.6, y: 0.15 },
  { x: 0.55, y: 0.7 },
  { x: 0.25, y: 0.6 },
];

const empty = (): CalibrationLayout => ({ corners: null, faces: [], masks: [], objects: [], mesh: null, escala: null, solids: [], cuts: [] });

describe('Capas del mapping (D-053): formas', () => {
  it('cada forma tiene su contorno dentro del cuadrado 0–1', () => {
    for (const f of ['rect', 'circulo', 'triangulo', 'rombo'] as const) {
      const o = shapeOutline(f);
      expect(o.length).toBeGreaterThanOrEqual(3);
      for (const p of o) {
        expect(p.x).toBeGreaterThanOrEqual(-1e-9);
        expect(p.x).toBeLessThanOrEqual(1 + 1e-9);
        expect(p.y).toBeGreaterThanOrEqual(-1e-9);
        expect(p.y).toBeLessThanOrEqual(1 + 1e-9);
      }
    }
    expect(shapeOutline('circulo').length).toBe(32);
    // Libre sin contorno: un rectángulo (no se rompe).
    expect(shapeOutline('libre')).toEqual(shapeOutline('rect'));
  });

  it('la forma se deforma con las 4 esquinas, igual que la pared', () => {
    const H = homography(
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
        { x: 0, y: 1 },
      ],
      Q as Quad,
    )!;
    const tri = shapePolygon(Q, 'triangulo');
    expect(tri[0]).toEqual(applyHomography(H, { x: 0.5, y: 0 }));
    expect(tri[1]!.x).toBeCloseTo(Q[2].x, 9);
    expect(tri[2]!.y).toBeCloseTo(Q[3].y, 9);
    // El rectángulo son sus esquinas tal cual.
    expect(shapePolygon(Q, 'rect')).toEqual(Q);
  });

  it('el recorte de un lienzo es su forma en porcentajes (antes de deformarlo)', () => {
    expect(shapeClipPath('rect')).toBe('');
    expect(shapeClipPath('rombo')).toBe('polygon(50.00% 0.00%, 100.00% 50.00%, 50.00% 100.00%, 0.00% 50.00%)');
  });

  it('un polígono dibujado a toques pasa a ser forma libre: caja + contorno, y vuelve al mismo lugar', () => {
    const pts = [
      { x: 0.3, y: 0.2 },
      { x: 0.5, y: 0.25 },
      { x: 0.45, y: 0.5 },
      { x: 0.32, y: 0.4 },
    ];
    const f = freeShape(pts)!;
    expect(f.corners[0]).toEqual({ x: 0.3, y: 0.2 });
    expect(f.corners[2]).toEqual({ x: 0.5, y: 0.5 });
    const back = shapePolygon(f.corners, 'libre', f.contorno);
    back.forEach((p, i) => {
      expect(p.x).toBeCloseTo(pts[i]!.x, 3);
      expect(p.y).toBeCloseTo(pts[i]!.y, 3);
    });
    expect(freeShape(pts.slice(0, 2))).toBeNull();
  });

  it('lo tapado suma las máscaras de antes y los recortes con forma', () => {
    const l = empty();
    l.masks = [Q];
    l.cuts = [{ forma: 'circulo', corners: Q }];
    const m = allMasks(l);
    expect(m.length).toBe(2);
    expect(m[1]!.length).toBe(32);
  });
});

describe('Capas del mapping: precisión', () => {
  it('imán: se pega al punto de otra capa si está cerca, y no a lo lejos', () => {
    const targets = [
      { x: 0.5, y: 0.5 },
      { x: 0.9, y: 0.9 },
    ];
    expect(snapPoint({ x: 0.505, y: 0.51 }, targets)).toEqual({ x: 0.5, y: 0.5 });
    expect(snapPoint({ x: 0.6, y: 0.6 }, targets)).toBeNull();
  });

  it('los puntos del imán son los de lo demás, no los de lo que se mueve', () => {
    const l = empty();
    l.corners = Q;
    l.faces = [
      { name: 'A', corners: Q },
      { name: 'B', corners: Q.map((p) => ({ x: p.x + 0.1, y: p.y })) as NormQuad },
    ];
    expect(snapTargets(l, { kind: 'capa', index: 0 }).length).toBe(8);
    expect(snapTargets(l, { kind: 'pared', index: 0 }).length).toBe(8);
    expect(snapTargets(l, null).length).toBe(12);
  });

  it('modo fino: el punto se mueve un cuarto de lo que se mueve el dedo', () => {
    expect(fineMove({ x: 0.5, y: 0.5 }, { x: 0.1, y: 0.1 }, { x: 0.3, y: 0.5 })).toEqual({ x: 0.55, y: 0.6 });
  });
});

describe('Capas del mapping: Curvar (malla de 4×4 del celular)', () => {
  it('la malla gruesa plana da la malla plana', () => {
    expect(isFlatMesh(meshFromCoarse(flatCoarse()))).toBe(true);
    expect(coarseFromMesh(null)).toEqual(flatCoarse());
  });

  it('mover un punto grueso curva la malla de la pantalla, pasa por él y sigue siendo válida', () => {
    const c = flatCoarse();
    const k = 1 * COARSE_N + 1;
    const g = coarseGrid(1, 1);
    c[k] = clampCoarsePoint(k, { x: g.x + 0.08, y: g.y - 0.05 });
    const mesh = meshFromCoarse(c);
    expect(isValidMesh(mesh)).toBe(true);
    expect(isFlatMesh(mesh)).toBe(false);
    // En el lugar del punto grueso la imagen se ve donde se puso.
    const seen = meshForward(mesh, g);
    expect(seen.x).toBeCloseTo(g.x + 0.08, 2);
    expect(seen.y).toBeCloseTo(g.y - 0.05, 2);
    // Ida y vuelta: leer la malla en los puntos gruesos da (casi) lo que se puso.
    const back = coarseFromMesh(mesh)[k]!;
    expect(back.x).toBeCloseTo(g.x + 0.08, 1);
  });

  it('no deja pasarse de lo que se puede curvar', () => {
    const p = clampCoarsePoint(0, { x: 0.9, y: -0.9 });
    expect(p).toEqual({ x: MESH_MAX, y: -MESH_MAX });
    expect(isValidMesh(flatMesh())).toBe(true);
  });
});

describe('Capas del mapping: exportar e importar', () => {
  it('lo exportado se vuelve a importar igual', () => {
    const l = empty();
    l.corners = Q;
    l.faces = [{ name: 'Frente', corners: Q, forma: 'circulo', contenido: 'visuales' }];
    l.cuts = [{ forma: 'rombo', corners: Q }];
    const text = JSON.stringify(exportLayout('Bar X', 'pared barra', l));
    const r = importLayout(text);
    if (typeof r === 'string') throw new Error(r);
    expect(r.nombre).toBe('pared barra');
    expect(r.layout).toEqual(l);
  });

  it('un archivo que no es un montaje dice qué pasa', () => {
    expect(importLayout('hola')).toMatch(/no se pudo leer/);
    expect(importLayout('{"a":1}')).toMatch(/no es un montaje/);
  });
});
