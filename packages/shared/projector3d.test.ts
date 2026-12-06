import { describe, expect, it } from 'vitest';
import { boxModel, boxShadow, boxTunnel, coplanar, defaultBoxMarks, faceVisible, cameraAt, project, solidInUse, solveBox, solveProjection, type PointPair, type Projection, type Vec3 } from './projector3d.ts';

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

describe('asistente Objeto 3D: de las marcas a las caras', () => {
  const marksOf = (P: Projection, w: number, h: number, d: number) => boxModel(w, h, d).vertices.map((v) => project(P, v)!);

  it('la cámara de mentira coincide con la de las pruebas', () => {
    const P = cameraAt({ x: 140, y: 110, z: 220 }, { x: 30, y: 20, z: -15 });
    expect(P.map((k) => Math.round(k * 1e9))).toEqual(truth.map((k) => Math.round(k * 1e9)));
  });

  it('con las 8 esquinas saca frente, derecha y arriba, en su lugar, y arriba es horizontal', () => {
    const marks = marksOf(truth, 60, 40, 30);
    const r = solveBox('Caja', 60, 40, 30, marks);
    if (!r.ok) throw new Error(r.reason);
    expect(r.error).toBeLessThan(1e-6);
    expect(r.faces.map((f) => f.name).sort()).toEqual(['Caja · Arriba', 'Caja · Derecha', 'Caja · Frente']);
    const front = r.faces.find((f) => f.name.endsWith('Frente'))!;
    expect(front.orientacion).toBe('vertical');
    expect(r.faces.find((f) => f.name.endsWith('Arriba'))!.orientacion).toBe('horizontal');
    // Las esquinas del frente son las marcas 0,1,2,3 (arriba-izq, arriba-der, abajo-der, abajo-izq).
    front.corners.forEach((c, i) => expect(Math.hypot(c.x - marks[i]!.x, c.y - marks[i]!.y)).toBeLessThan(1e-4));
    expect(r.edges).toHaveLength(12);
  });

  it('con una esquina tapada (la de atrás abajo) igual alcanza, y la adivina bien', () => {
    const marks: (ReturnType<typeof project>)[] = marksOf(truth, 60, 40, 30);
    const hidden = marks[7]!;
    marks[7] = null;
    const r = solveBox('Caja', 60, 40, 30, marks);
    if (!r.ok) throw new Error(r.reason);
    const back = boxModel(60, 40, 30).vertices[7]!;
    const p = project(r.P, back)!;
    expect(Math.hypot(p.x - hidden.x, p.y - hidden.y)).toBeLessThan(1e-6);
  });

  it('explica qué falta: medidas o esquinas (6 esquinas de una caja nunca están en un solo plano)', () => {
    const marks = marksOf(truth, 60, 40, 30);
    expect(solveBox('C', 0, 40, 30, marks)).toMatchObject({ ok: false, reason: expect.stringContaining('medidas') });
    expect(solveBox('C', 60, 40, 30, [...marks.slice(0, 5), null, null, null])).toMatchObject({ ok: false, reason: expect.stringContaining('al menos 6') });
  });

  it('las marcas de partida forman una caja que ya se resuelve, centrada y dentro de la pantalla', () => {
    for (const [w, h, d] of [[60, 40, 30], [120, 90, 60], [30, 180, 40]] as const) {
      const marks = defaultBoxMarks(w, h, d);
      for (const m of marks) {
        expect(m.x).toBeGreaterThan(0.1);
        expect(m.x).toBeLessThan(0.9);
        expect(m.y).toBeGreaterThan(0.1);
        expect(m.y).toBeLessThan(0.9);
      }
      const r = solveBox('C', w, h, d, marks);
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.faces.map((f) => f.name.split(' · ')[1]).sort()).toEqual(['Arriba', 'Derecha', 'Frente']);
    }
  });

  it('nombre largo: se acorta para que la cara quepa en los 24 caracteres del servidor', () => {
    const r = solveBox('Mueble de la barra grande', 60, 40, 30, marksOf(truth, 60, 40, 30));
    if (!r.ok) throw new Error(r.reason);
    for (const f of r.faces) expect(`${f.name.replace(' · ', ' 9 · ')}`.length).toBeLessThanOrEqual(24);
  });
});

describe('sombra de la caja en la pared (Etapa 7, D-048)', () => {
  const solid = { w: 60, h: 40, d: 30, P: truth };
  const near = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y) < 1e-6;

  it('con la luz de frente, la sombra es justo el fondo de la caja (queda tapada por la caja)', () => {
    const poly = boxShadow(solid, { x: 0, y: 0, z: 1 })!;
    expect(poly).toHaveLength(4);
    const back = [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 60, y: 40 }, { x: 0, y: 40 }].map((p) => project(truth, { ...p, z: -30 })!);
    for (const b of back) expect(poly.some((p) => near(p, b))).toBe(true);
  });

  it('con la luz arriba a la derecha, la sombra cae a la izquierda y no baja del apoyo', () => {
    const l = { x: 0.5, y: 0.5, z: 0.7 };
    const poly = boxShadow(solid, l)!;
    const k = 30 / 0.7;
    // La esquina de arriba a la izquierda del frente cae en la pared, corrida a la izquierda y abajo.
    expect(poly.some((p) => near(p, project(truth, { x: -0.5 * k, y: 40 - 0.5 * k, z: -30 })!))).toBe(true);
    // Lo que bajaría del apoyo (y < 0) se corta en y = 0.
    expect(poly.some((p) => near(p, project(truth, { x: -0.5 * k, y: 0, z: -30 })!))).toBe(true);
    const floorY = Math.max(project(truth, { x: 0, y: 0, z: -30 })!.y, project(truth, { x: 60, y: 0, z: -30 })!.y);
    for (const p of poly) expect(p.y).toBeLessThanOrEqual(floorY + 0.05);
  });

  it('con la luz detrás o de canto no hay sombra en la pared', () => {
    expect(boxShadow(solid, { x: 0, y: 0.5, z: -0.8 })).toBeNull();
    expect(boxShadow(solid, { x: 1, y: 0, z: 0.05 })).toBeNull();
  });

  it('un objeto sin caras ya no se usa', () => {
    expect(solidInUse({ name: 'Caja' }, [{ name: 'Caja · Frente' }])).toBe(true);
    expect(solidInUse({ name: 'Caja' }, [{ name: 'Caja 2 · Frente' }, { name: 'Cara 1' }])).toBe(false);
  });
});

describe('relieve: túnel en el frente de la caja (Etapa 7)', () => {
  const solid = { w: 60, h: 40, d: 30, P: truth };

  it('los marcos van del frente al fondo y avanzan hacia adentro con el tiempo', () => {
    const a = boxTunnel(solid, 0)!;
    expect(a.front).toHaveLength(4);
    expect(a.rings).toHaveLength(7);
    expect(a.rays).toHaveLength(4);
    expect(a.rings[0]!.depth).toBe(0);
    for (let i = 1; i < a.rings.length; i++) expect(a.rings[i]!.depth).toBeGreaterThan(a.rings[i - 1]!.depth);
    // El primer marco está en el frente (z = 0), un poco hacia adentro de las esquinas.
    const m = 40 * 0.08;
    const tl = project(truth, { x: m, y: 40 - m, z: 0 })!;
    expect(a.rings[0]!.pts[0]!.x).toBeCloseTo(tl.x, 9);
    expect(a.rings[0]!.pts[0]!.y).toBeCloseTo(tl.y, 9);
    // Un rato después, el mismo marco está más hondo.
    const b = boxTunnel(solid, 1)!;
    expect(b.rings[0]!.depth).toBeGreaterThan(0);
    expect(b.rings[0]!.depth).toBeLessThan(1 / 7);
  });

  it('sin frente a la vista no hay túnel', () => {
    // Proyector detrás de la caja: el frente le da la espalda.
    const P = cameraAt({ x: 30, y: 60, z: -260 }, { x: 30, y: 20, z: -15 });
    expect(boxTunnel({ ...solid, P }, 0)).toBeNull();
  });
});
