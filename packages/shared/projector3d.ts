// Etapa 7 (mapping 3D): el proyector como una cámara virtual. Con al menos 6 puntos del objeto
// real cuya posición 3D se conoce (en cm, del modelo) y dónde caen en la imagen del proyector
// (lo que marca el operador), se calcula la matriz de proyección P (3×4) con DLT normalizado
// (Hartley). Con P, cualquier punto del modelo se sabe dónde dibujarlo: cada cara plana del
// objeto queda como 4 esquinas en la imagen y la deforma el mismo sistema de caras de la Etapa 3.
//
// Puro: sin DOM ni dependencias, para probarlo solo.

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}
export interface Vec2 {
  x: number;
  y: number;
}
export interface PointPair {
  /** Punto del modelo, en cm. */
  world: Vec3;
  /** Dónde cae en la imagen del proyector (coordenadas de la ventana, 0–1, como la calibración). */
  screen: Vec2;
}
/** Matriz de proyección 3×4, por filas. */
export type Projection = number[];

export const MIN_POINTS = 6;

/** Autovalores y autovectores de una matriz simétrica (método de Jacobi). Columnas de `vectors`. */
export function jacobiEigen(m: number[][], sweeps = 60): { values: number[]; vectors: number[][] } {
  const n = m.length;
  const a = m.map((r) => [...r]);
  const v: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (let s = 0; s < sweeps; s++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += a[p]![q]! ** 2;
    if (off < 1e-30) break;
    for (let p = 0; p < n; p++)
      for (let q = p + 1; q < n; q++) {
        const apq = a[p]![q]!;
        if (Math.abs(apq) < 1e-300) continue;
        const theta = (a[q]![q]! - a[p]![p]!) / (2 * apq);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1), sn = t * c;
        for (let k = 0; k < n; k++) {
          const akp = a[k]![p]!, akq = a[k]![q]!;
          a[k]![p] = c * akp - sn * akq;
          a[k]![q] = sn * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = a[p]![k]!, aqk = a[q]![k]!;
          a[p]![k] = c * apk - sn * aqk;
          a[q]![k] = sn * apk + c * aqk;
        }
        for (let k = 0; k < n; k++) {
          const vkp = v[k]![p]!, vkq = v[k]![q]!;
          v[k]![p] = c * vkp - sn * vkq;
          v[k]![q] = sn * vkp + c * vkq;
        }
      }
  }
  return { values: a.map((r, i) => r[i]!), vectors: v };
}

/** ¿Están todos (casi) en un mismo plano? Con eso DLT no tiene solución única. */
export function coplanar(points: Vec3[], tol = 1e-3): boolean {
  if (points.length < 4) return true;
  const c = centroid3(points);
  const cov = [0, 1, 2].map(() => [0, 0, 0]);
  for (const p of points) {
    const d = [p.x - c.x, p.y - c.y, p.z - c.z];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cov[i]![j]! += d[i]! * d[j]!;
  }
  const vals = jacobiEigen(cov).values.map(Math.abs).sort((a, b) => a - b);
  return vals[0]! <= tol * tol * vals[2]! || vals[2]! === 0;
}

const centroid3 = (ps: Vec3[]): Vec3 => ({
  x: ps.reduce((s, p) => s + p.x, 0) / ps.length,
  y: ps.reduce((s, p) => s + p.y, 0) / ps.length,
  z: ps.reduce((s, p) => s + p.z, 0) / ps.length,
});

/** Dónde cae un punto del modelo en la imagen. null si queda detrás del proyector. */
export function project(P: Projection, X: Vec3): Vec2 | null {
  const w = P[8]! * X.x + P[9]! * X.y + P[10]! * X.z + P[11]!;
  if (Math.abs(w) < 1e-12) return null;
  return { x: (P[0]! * X.x + P[1]! * X.y + P[2]! * X.z + P[3]!) / w, y: (P[4]! * X.x + P[5]! * X.y + P[6]! * X.z + P[7]!) / w };
}

/** Error medio de reproyección (en unidades de la imagen, 0–1). */
export function reprojectionError(P: Projection, pairs: PointPair[]): number {
  let sum = 0;
  for (const { world, screen } of pairs) {
    const p = project(P, world);
    if (!p) return Infinity;
    sum += Math.hypot(p.x - screen.x, p.y - screen.y) ** 2;
  }
  return Math.sqrt(sum / pairs.length);
}

/**
 * Calcula la matriz del proyector. null si hay menos de 6 puntos o están todos en un plano
 * (hacen falta puntos en al menos dos caras que no sean paralelas).
 */
export function solveProjection(pairs: PointPair[]): { P: Projection; error: number } | null {
  if (pairs.length < MIN_POINTS || coplanar(pairs.map((p) => p.world))) return null;
  // Normalización de Hartley: centrar y escalar para que la cuenta sea estable.
  const cw = centroid3(pairs.map((p) => p.world));
  const sw = Math.SQRT2 * Math.sqrt(3 / 2) / (pairs.reduce((s, p) => s + Math.hypot(p.world.x - cw.x, p.world.y - cw.y, p.world.z - cw.z), 0) / pairs.length || 1);
  const cs = { x: pairs.reduce((s, p) => s + p.screen.x, 0) / pairs.length, y: pairs.reduce((s, p) => s + p.screen.y, 0) / pairs.length };
  const ss = Math.SQRT2 / (pairs.reduce((s, p) => s + Math.hypot(p.screen.x - cs.x, p.screen.y - cs.y), 0) / pairs.length || 1);
  const ata = Array.from({ length: 12 }, () => new Array<number>(12).fill(0));
  const addRow = (r: number[]) => {
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) ata[i]![j]! += r[i]! * r[j]!;
  };
  for (const { world, screen } of pairs) {
    const X = [(world.x - cw.x) * sw, (world.y - cw.y) * sw, (world.z - cw.z) * sw, 1];
    const u = (screen.x - cs.x) * ss, v = (screen.y - cs.y) * ss;
    addRow([...X, 0, 0, 0, 0, ...X.map((k) => -u * k)]);
    addRow([0, 0, 0, 0, ...X, ...X.map((k) => -v * k)]);
  }
  const { values, vectors } = jacobiEigen(ata);
  let best = 0;
  for (let i = 1; i < 12; i++) if (values[i]! < values[best]!) best = i;
  const pn = vectors.map((row) => row[best]!);
  // Deshacer la normalización: P = Ts⁻¹ · Pn · Tw.
  const Tw = [
    [sw, 0, 0, -sw * cw.x],
    [0, sw, 0, -sw * cw.y],
    [0, 0, sw, -sw * cw.z],
    [0, 0, 0, 1],
  ];
  const TsInv = [
    [1 / ss, 0, cs.x],
    [0, 1 / ss, cs.y],
    [0, 0, 1],
  ];
  const Pn = [pn.slice(0, 4), pn.slice(4, 8), pn.slice(8, 12)];
  const mul = (A: number[][], B: number[][]) => A.map((r) => B[0]!.map((_, j) => r.reduce((s, a, k) => s + a * B[k]![j]!, 0)));
  const P = mul(mul(TsInv, Pn), Tw).flat();
  // Escala fija: que el punto central quede delante (w > 0) y la norma de la fila 3 sea 1.
  const n3 = Math.hypot(P[8]!, P[9]!, P[10]!) || 1;
  const sign = P[8]! * cw.x + P[9]! * cw.y + P[10]! * cw.z + P[11]! < 0 ? -1 : 1;
  const Pf = P.map((k) => (k * sign) / n3);
  return { P: Pf, error: reprojectionError(Pf, pairs) };
}

/** Una cara plana del modelo: 4 esquinas en orden (arriba-izq, arriba-der, abajo-der, abajo-izq). */
export interface ModelFace {
  name: string;
  corners: [Vec3, Vec3, Vec3, Vec3];
}

/**
 * Modelo medido más simple: una caja de ancho × alto × fondo (cm), apoyada en el piso (y = 0 abajo,
 * y hacia arriba), con el frente en z = 0 y el fondo hacia atrás (z negativo).
 */
export function boxModel(w: number, h: number, d: number): { vertices: Vec3[]; faces: ModelFace[] } {
  const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
  const f = { tl: v(0, h, 0), tr: v(w, h, 0), br: v(w, 0, 0), bl: v(0, 0, 0) };
  const b = { tl: v(0, h, -d), tr: v(w, h, -d), br: v(w, 0, -d), bl: v(0, 0, -d) };
  return {
    vertices: [f.tl, f.tr, f.br, f.bl, b.tl, b.tr, b.br, b.bl],
    faces: [
      { name: 'Frente', corners: [f.tl, f.tr, f.br, f.bl] },
      { name: 'Derecha', corners: [f.tr, b.tr, b.br, f.br] },
      { name: 'Izquierda', corners: [b.tl, f.tl, f.bl, b.bl] },
      { name: 'Arriba', corners: [b.tl, b.tr, f.tr, f.tl] },
      { name: 'Atrás', corners: [b.tr, b.tl, b.bl, b.br] },
    ],
  };
}

/**
 * ¿Se ve esta cara desde el proyector? (sus esquinas en la imagen giran en el sentido de las
 * agujas del reloj, como se definieron mirándola de frente). Las que dan la espalda no se dibujan.
 */
export function faceVisible(P: Projection, face: ModelFace): boolean {
  const pts = face.corners.map((c) => project(P, c));
  if (pts.some((p) => !p)) return false;
  let area = 0;
  for (let i = 0; i < 4; i++) {
    const a = pts[i]!, b = pts[(i + 1) % 4]!;
    area += a.x * b.y - b.x * a.y;
  }
  return area > 0; // pantalla con y hacia abajo: horario = área positiva
}
