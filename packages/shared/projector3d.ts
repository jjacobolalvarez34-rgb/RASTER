// Etapa 7 (mapping 3D): el proyector como una cámara virtual. Con al menos 6 puntos del objeto
// real cuya posición 3D se conoce (en cm, del modelo) y dónde caen en la imagen del proyector
// (lo que marca el operador), se calcula la matriz de proyección P (3×4) con DLT normalizado
// (Hartley). Con P, cualquier punto del modelo se sabe dónde dibujarlo: cada cara plana del
// objeto queda como 4 esquinas en la imagen y la deforma el mismo sistema de caras de la Etapa 3.
//
// Puro: sin DOM ni dependencias, para probarlo solo.

import { isValidQuad } from './geometry/homography.ts';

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

/**
 * Un proyector de mentira parado en `eye` mirando a `target` (y de la imagen hacia abajo,
 * coordenadas 0–1 de una ventana con proporción `aspect`). Sirve para dejar las marcas del
 * asistente en un lugar razonable antes de que el operador las mueva, y para las pruebas.
 */
export function cameraAt(eye: Vec3, target: Vec3, f = 1.4, aspect = 16 / 9): Projection {
  const sub = (a: Vec3, b: Vec3) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
  const cross = (a: Vec3, b: Vec3) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
  const unit = (a: Vec3) => {
    const l = Math.hypot(a.x, a.y, a.z) || 1;
    return { x: a.x / l, y: a.y / l, z: a.z / l };
  };
  const fw = unit(sub(target, eye));
  const r = unit(cross(fw, { x: 0, y: 1, z: 0 }));
  const d = cross(fw, r);
  const R = [r, d, fw];
  const t = R.map((row) => -(row.x * eye.x + row.y * eye.y + row.z * eye.z));
  const K = [
    [f, 0, 0.5],
    [0, f * aspect, 0.5],
    [0, 0, 1],
  ];
  const Rt = R.map((row, i) => [row.x, row.y, row.z, t[i]!]);
  return K.map((k) => [0, 1, 2, 3].map((j) => k[0]! * Rt[0]![j]! + k[1]! * Rt[1]![j]! + k[2]! * Rt[2]![j]!)).flat();
}

/** Nombres de las 8 esquinas de la caja, en el orden de `boxModel().vertices`. */
export const BOX_CORNERS = [
  'Frente arriba izq.',
  'Frente arriba der.',
  'Frente abajo der.',
  'Frente abajo izq.',
  'Atrás arriba izq.',
  'Atrás arriba der.',
  'Atrás abajo der.',
  'Atrás abajo izq.',
] as const;

/** Aristas de la caja (índices de `boxModel().vertices`), para dibujar el alambre. */
export const BOX_EDGES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

/** Dónde poner las 8 marcas al abrir el asistente: la caja vista de frente, un poco desde arriba y la derecha. */
export function defaultBoxMarks(w: number, h: number, d: number, aspect = 16 / 9): Vec2[] {
  const P = defaultView(w, h, d, aspect);
  return boxModel(w, h, d).vertices.map((v) => project(P, v)!);
}

/** El proyector de partida del asistente: mira la caja de frente, un poco desde arriba y la derecha. */
export function defaultView(w: number, h: number, d: number, aspect = 16 / 9): Projection {
  const size = Math.max(w, h, d, 1);
  const target = { x: w / 2, y: h / 2, z: -d / 2 };
  const eye = { x: target.x + size * 1.6, y: target.y + size * 1.7, z: target.z + size * 4.6 };
  return cameraAt(eye, target, 1.4, aspect);
}

export interface BoxFace {
  name: string;
  corners: [Vec2, Vec2, Vec2, Vec2];
  orientacion: 'vertical' | 'horizontal';
}

export type BoxSolve =
  | { ok: true; name: string; P: Projection; error: number; faces: BoxFace[]; edges: [Vec2, Vec2][] }
  | { ok: false; reason: string };

/** Largo máximo del nombre del objeto: "Nombre 2 · Izquierda" tiene que caber en los 24 de una cara. */
export const BOX_NAME_MAX = 10;

/**
 * Del objeto medido (caja de w × h × d cm) y las esquinas marcadas en la imagen (null = esa
 * esquina no se ve o no se marcó) saca el proyector y las caras que se ven, listas para ser
 * caras de calibración: cada una con sus 4 esquinas en la imagen (0–1). Arriba es horizontal (mesa).
 */
export function solveBox(name: string, w: number, h: number, d: number, marks: readonly (Vec2 | null)[]): BoxSolve {
  name = name.trim().slice(0, BOX_NAME_MAX).trim() || 'Caja';
  if (!(w > 0 && h > 0 && d > 0)) return { ok: false, reason: 'Pon las medidas del objeto (ancho, alto y fondo en cm)' };
  const model = boxModel(w, h, d);
  const pairs: PointPair[] = [];
  model.vertices.forEach((world, i) => {
    const m = marks[i];
    if (m) pairs.push({ world, screen: m });
  });
  if (pairs.length < MIN_POINTS) return { ok: false, reason: `Marca al menos ${MIN_POINTS} esquinas (van ${pairs.length})` };
  if (coplanar(pairs.map((p) => p.world))) return { ok: false, reason: 'Las esquinas marcadas están en una sola cara: marca esquinas de al menos dos caras' };
  const sol = solveProjection(pairs);
  if (!sol) return { ok: false, reason: 'No se pudo calcular: revisa las marcas' };
  // Si alguna esquina queda detrás del proyector (o justo en él), la cuenta no sirve.
  const P = sol.P;
  if (model.vertices.some((v) => P[8]! * v.x + P[9]! * v.y + P[10]! * v.z + P[11]! <= 1e-9)) return { ok: false, reason: 'No se pudo calcular: revisa las marcas' };
  const r = (n: number) => Math.round(n * 1e5) / 1e5;
  const pt = (v: Vec3) => {
    const p = project(sol.P, v)!;
    return { x: r(p.x), y: r(p.y) };
  };
  // Solo las caras que se ven, y que sirven como cara de calibración: dentro del margen que
  // acepta el servidor (−0,5 a 1,5) y sin quedar de canto (casi una línea).
  const inRange = (p: Vec2) => p.x >= -0.5 && p.x <= 1.5 && p.y >= -0.5 && p.y <= 1.5;
  const faces: BoxFace[] = model.faces
    .filter((f) => faceVisible(sol.P, f))
    .map((f) => ({
      name: `${name} · ${f.name}`,
      corners: f.corners.map(pt) as [Vec2, Vec2, Vec2, Vec2],
      orientacion: f.name === 'Arriba' ? ('horizontal' as const) : ('vertical' as const),
    }))
    .filter((f) => f.corners.every(inRange) && isValidQuad(f.corners) && Math.abs(quadArea(f.corners)) > 1e-4);
  const edges = BOX_EDGES.map(([a, b]) => [pt(model.vertices[a]!), pt(model.vertices[b]!)] as [Vec2, Vec2]);
  return { ok: true, name, P: sol.P, error: sol.error, faces, edges };
}

/** Área (con signo) de un polígono en la imagen. */
function quadArea(q: readonly Vec2[]): number {
  let a = 0;
  for (let i = 0; i < q.length; i++) {
    const p = q[i]!, n = q[(i + 1) % q.length]!;
    a += p.x * n.y - n.x * p.y;
  }
  return a / 2;
}

// ─── Sombras en la pared (Etapa 7, D-048) ───────────────────────────────────

/** Hasta cuántos objetos 3D guarda un montaje. */
export const MAX_SOLIDS = 3;

/** ¿El objeto todavía tiene alguna cara en la calibración? (si se borraron todas, ya no se usa). */
export function solidInUse(solid: { name: string }, faces: readonly { name: string }[]): boolean {
  return faces.some((f) => f.name.startsWith(`${solid.name} · `));
}

/** Envolvente convexa (cadena monótona). */
function hull(pts: Vec2[]): Vec2[] {
  const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 3) return p;
  const cross = (o: Vec2, a: Vec2, b: Vec2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo: Vec2[] = [];
  for (const q of p) {
    while (lo.length >= 2 && cross(lo.at(-2)!, lo.at(-1)!, q) <= 0) lo.pop();
    lo.push(q);
  }
  const up: Vec2[] = [];
  for (const q of [...p].reverse()) {
    while (up.length >= 2 && cross(up.at(-2)!, up.at(-1)!, q) <= 0) up.pop();
    up.push(q);
  }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}

/** Recorta un polígono (en el plano de la pared, x/y en cm) a lo que queda en y ≥ 0. */
function clipAboveFloor(poly: Vec2[]): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!, b = poly[(i + 1) % poly.length]!;
    const ina = a.y >= 0, inb = b.y >= 0;
    if (ina) out.push(a);
    if (ina !== inb) {
      const t = a.y / (a.y - b.y);
      out.push({ x: a.x + (b.x - a.x) * t, y: 0 });
    }
  }
  return out;
}

/**
 * La sombra que la caja (apoyada contra la pared, su fondo en z = −d) echa sobre la pared con una
 * luz lejana que viene de la dirección `l` (x derecha, y arriba, z hacia el público). Devuelve el
 * polígono en la imagen (0–1) o null si la luz viene de atrás o de canto (no hay sombra en la pared).
 * No baja del apoyo de la caja (y = 0): debajo suele estar la mesa o la repisa.
 */
export function boxShadow(solid: { w: number; h: number; d: number; P: Projection; hull?: readonly number[] }, l: Vec3, minZ = 0.12): Vec2[] | null {
  if (!(l.z > minZ)) return null;
  const { w, h, d, P } = solid;
  // Con forma propia (D-087), la sombra es la de su envolvente; si no, la de la caja.
  const verts: Vec3[] = [];
  if (solid.hull) for (let i = 0; i + 2 < solid.hull.length; i += 3) verts.push({ x: solid.hull[i]!, y: solid.hull[i + 1]!, z: solid.hull[i + 2]! });
  const onWall = (verts.length >= 3 ? verts : boxModel(w, h, d).vertices).map((v) => {
    const t = (v.z + d) / l.z;
    return { x: v.x - l.x * t, y: v.y - l.y * t };
  });
  const poly = clipAboveFloor(hull(onWall));
  if (poly.length < 3) return null;
  const out: Vec2[] = [];
  for (const p of poly) {
    const q = project(P, { x: p.x, y: p.y, z: -d });
    if (!q || P[8]! * p.x + P[9]! * p.y + P[10]! * -d + P[11]! <= 0) return null;
    out.push(q);
  }
  return out;
}

// ─── Relieve: un hueco que se hunde en el frente (Etapa 7, D-048) ───────────

export interface BoxTunnel {
  /** El frente de la caja en la imagen (para recortar lo que se dibuja). */
  front: Vec2[];
  /** Los marcos del túnel, del más cercano al más hondo, con su hondura (0 = en el frente, 1 = el fondo). */
  rings: { pts: Vec2[]; depth: number }[];
  /** Las 4 aristas que van de las esquinas del hueco al fondo. */
  rays: [Vec2, Vec2][];
}

/**
 * Ilusión de relieve: el frente de la caja se abre en un túnel que se hunde (más hondo que la caja
 * real, `deep` veces el fondo). Los marcos avanzan hacia adentro con el tiempo. Se dibuja con la
 * matriz del proyector, así se ve bien desde cerca de él. null si el frente no se ve.
 */
export function boxTunnel(solid: { w: number; h: number; d: number; P: Projection }, t: number, opts: { rings?: number; speed?: number; deep?: number; margin?: number } = {}): BoxTunnel | null {
  const { w, h, d, P } = solid;
  const { rings = 7, speed = 0.35, deep = 3, margin = 0.08 } = opts;
  const model = boxModel(w, h, d);
  const frontFace = model.faces[0]!;
  if (!faceVisible(P, frontFace)) return null;
  const front = frontFace.corners.map((c) => project(P, c)!);
  const m = Math.min(w, h) * margin;
  const D = d * deep;
  const rect = (z: number): Vec2[] | null => {
    const out: Vec2[] = [];
    for (const [x, y] of [[m, h - m], [w - m, h - m], [w - m, m], [m, m]] as const) {
      if (P[8]! * x + P[9]! * y + P[10]! * z + P[11]! <= 1e-9) return null;
      out.push(project(P, { x, y, z })!);
    }
    return out;
  };
  const phase = (((t * speed) % 1) + 1) % 1;
  const out: BoxTunnel['rings'] = [];
  for (let i = 0; i < rings; i++) {
    const depth = (i + phase) / rings;
    const pts = rect(-D * depth);
    if (pts) out.push({ pts, depth });
  }
  const mouth = rect(0), back = rect(-D);
  if (!mouth || !back) return null;
  return { front, rings: out, rays: mouth.map((p, i) => [p, back[i]!] as [Vec2, Vec2]) };
}
