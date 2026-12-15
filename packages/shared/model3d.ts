// Etapa 7 (D-087): el Objeto 3D con la forma real del modelo, no solo su caja.
//
// Un modelo glTF (de Blender u otro programa) tiene caras planas que no son las de su caja: una
// casita con techo, una escalera, un mueble en L. Aquí, sin dependencias:
// - las "puntas" que el operador marca en la pared: el vértice del modelo más cercano a cada esquina
//   de su caja (en una caja son las esquinas; en una casita, la cumbrera y las esquinas de la base);
// - las caras planas del modelo, cada una con su contorno;
// - el proyector, con las puntas marcadas, y las caras que se ven como caras de calibración
//   (4 esquinas del rectángulo que envuelve la cara en su plano, y su contorno por dentro);
// - la envolvente del objeto, para que su sombra en la pared tenga su forma.
// Todo en el sistema de la caja del Objeto 3D: cm, x a la derecha, y arriba, frente en z = 0.

import { isValidQuad } from './geometry/homography.ts';
import { MAX_OUTLINE_POINTS } from './layers.ts';
import { BOX_NAME_MAX, boxModel, coplanar, MIN_POINTS, project, solveProjection, type PointPair, type Projection, type Vec2, type Vec3 } from './projector3d.ts';

/** Una cara plana del modelo: su contorno (en orden) y su área. */
export interface Facet {
  loop: Vec3[];
  area: number;
}

/** Una cara del modelo lista para la calibración. */
export interface ShapeFace {
  name: string;
  corners: [Vec2, Vec2, Vec2, Vec2];
  orientacion: 'vertical' | 'horizontal';
  /** Contorno dentro de sus esquinas (0–1), si no es un rectángulo. */
  contorno?: Vec2[];
  /** El contorno en la imagen (0–1), para dibujarlo en el asistente. */
  outline: Vec2[];
  /** Hacia dónde mira (para la luz que gira). */
  normal: Vec3;
}

export type ModelSolve =
  | { ok: true; name: string; P: Projection; error: number; faces: ShapeFace[] }
  | { ok: false; reason: string };

/** Caras de calibración que caben en un montaje. */
const MAX_MODEL_FACES = 6;
/** Puntos de la envolvente que se guardan (sombra). */
export const MAX_HULL_POINTS = 64;

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const len = (a: Vec3) => Math.hypot(a.x, a.y, a.z);
const unit = (a: Vec3): Vec3 => {
  const l = len(a) || 1;
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};

/** Normal de un polígono plano (método de Newell), sin normalizar: su largo es el doble del área. */
export function newellNormal(loop: readonly Vec3[]): Vec3 {
  const n = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i]!, b = loop[(i + 1) % loop.length]!;
    n.x += (a.y - b.y) * (a.z + b.z);
    n.y += (a.z - b.z) * (a.x + b.x);
    n.z += (a.x - b.x) * (a.y + b.y);
  }
  return n;
}

/**
 * Las puntas del modelo para marcar: por cada esquina de su caja (en el orden de `boxModel`), el
 * vértice más cercano. Si dos esquinas dan el mismo vértice, la segunda queda en null (no se marca).
 */
export function modelLandmarks(vertices: readonly Vec3[], w: number, h: number, d: number): (Vec3 | null)[] {
  const taken = new Set<string>();
  const key = (v: Vec3) => `${Math.round(v.x * 10)},${Math.round(v.y * 10)},${Math.round(v.z * 10)}`;
  return boxModel(w, h, d).vertices.map((c) => {
    let best: Vec3 | null = null, dist = Infinity;
    for (const v of vertices) {
      const dd = (v.x - c.x) ** 2 + (v.y - c.y) ** 2 + (v.z - c.z) ** 2;
      if (dd < dist) {
        dist = dd;
        best = v;
      }
    }
    if (!best || taken.has(key(best))) return null;
    taken.add(key(best));
    return { ...best };
  });
}

/** ¿Las puntas son justo las esquinas de la caja? Entonces el modelo es una caja y sirve lo de siempre. */
export function isBoxLike(landmarks: readonly (Vec3 | null)[], w: number, h: number, d: number): boolean {
  const tol = Math.max(w, h, d) * 0.01;
  const corners = boxModel(w, h, d).vertices;
  return landmarks.every((l, i) => !!l && len(sub(l, corners[i]!)) <= tol);
}

/**
 * La envolvente del objeto, aproximada: el vértice que más sale hacia cada una de muchas
 * direcciones (sin repetir). Alcanza para la sombra: la sombra de un objeto es la de su envolvente.
 */
export function hullPoints(vertices: readonly Vec3[], max = MAX_HULL_POINTS): Vec3[] {
  const out: Vec3[] = [];
  const seen = new Set<number>();
  // Direcciones repartidas en la esfera (espiral de Fibonacci).
  const n = max * 2;
  for (let k = 0; k < n && out.length < max; k++) {
    const y = 1 - (2 * (k + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    const a = k * Math.PI * (3 - Math.sqrt(5));
    const dir = { x: Math.cos(a) * r, y, z: Math.sin(a) * r };
    let best = -1, top = -Infinity;
    vertices.forEach((v, i) => {
      const s = dot(v, dir);
      if (s > top) {
        top = s;
        best = i;
      }
    });
    if (best >= 0 && !seen.has(best)) {
      seen.add(best);
      out.push({ ...vertices[best]! });
    }
  }
  return out;
}

/**
 * Las caras planas del modelo: triángulos vecinos que miran hacia el mismo lado (menos de `angle`
 * grados) y están en el mismo plano se juntan en una cara, y se saca su contorno. Devuelve las
 * `max` más grandes, de mayor a menor; las muy chicas (menos de `minShare` del total) no.
 */
export function planarFacets(vertices: readonly Vec3[], indices: ArrayLike<number>, opts: { angle?: number; max?: number; minShare?: number } = {}): Facet[] {
  const { angle = 10, max = 24, minShare = 0.004 } = opts;
  // Unir los vértices repetidos (las mallas los duplican en cada costura).
  const canon = new Map<string, number>();
  const id = vertices.map((v, i) => {
    const k = `${Math.round(v.x * 100)},${Math.round(v.y * 100)},${Math.round(v.z * 100)}`;
    const c = canon.get(k);
    if (c !== undefined) return c;
    canon.set(k, i);
    return i;
  });
  const tris: { v: [number, number, number]; n: Vec3; area: number }[] = [];
  for (let t = 0; t + 2 < indices.length; t += 3) {
    const v: [number, number, number] = [id[indices[t]!]!, id[indices[t + 1]!]!, id[indices[t + 2]!]!];
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue;
    const c = cross(sub(vertices[v[1]]!, vertices[v[0]]!), sub(vertices[v[2]]!, vertices[v[0]]!));
    const area = len(c) / 2;
    if (area <= 1e-9) continue;
    tris.push({ v, n: unit(c), area });
  }
  if (!tris.length) return [];
  const N = vertices.length + 1;
  const ekey = (a: number, b: number) => Math.min(a, b) * N + Math.max(a, b);
  const byEdge = new Map<number, number[]>();
  tris.forEach((t, i) => {
    for (let e = 0; e < 3; e++) {
      const k = ekey(t.v[e]!, t.v[(e + 1) % 3]!);
      const list = byEdge.get(k);
      if (list) list.push(i);
      else byEdge.set(k, [i]);
    }
  });
  let span = 0;
  for (const v of vertices) span = Math.max(span, Math.abs(v.x), Math.abs(v.y), Math.abs(v.z));
  const tol = Math.max(1e-6, span * 0.01);
  const cos = Math.cos((angle * Math.PI) / 180);
  const group = new Int32Array(tris.length).fill(-1);
  const order = tris.map((_, i) => i).sort((a, b) => tris[b]!.area - tris[a]!.area);
  const groups: { tris: number[]; area: number }[] = [];
  for (const seed of order) {
    if (group[seed] !== -1) continue;
    const g = groups.length;
    const n0 = tris[seed]!.n;
    const p0 = vertices[tris[seed]!.v[0]]!;
    const list: number[] = [];
    let area = 0;
    const stack = [seed];
    group[seed] = g;
    while (stack.length) {
      const i = stack.pop()!;
      list.push(i);
      area += tris[i]!.area;
      const t = tris[i]!;
      for (let e = 0; e < 3; e++) {
        for (const j of byEdge.get(ekey(t.v[e]!, t.v[(e + 1) % 3]!)) ?? []) {
          if (group[j] !== -1) continue;
          const u = tris[j]!;
          if (dot(u.n, n0) < cos) continue;
          if (u.v.some((k) => Math.abs(dot(sub(vertices[k]!, p0), n0)) > tol)) continue;
          group[j] = g;
          stack.push(j);
        }
      }
    }
    groups.push({ tris: list, area });
  }
  const total = groups.reduce((s, g) => s + g.area, 0);
  const out: Facet[] = [];
  for (const g of groups.sort((a, b) => b.area - a.area)) {
    if (out.length >= max || g.area < total * minShare) break;
    const loop = facetLoop(vertices, g.tris.map((i) => tris[i]!.v));
    if (loop.length >= 3) out.push({ loop, area: g.area });
  }
  return out;
}

/** El contorno de un grupo de triángulos: las aristas que no comparten, encadenadas. El más largo. */
function facetLoop(vertices: readonly Vec3[], tris: readonly [number, number, number][]): Vec3[] {
  const count = new Map<string, number>();
  for (const t of tris)
    for (let e = 0; e < 3; e++) {
      const a = t[e]!, b = t[(e + 1) % 3]!;
      const k = a < b ? `${a}-${b}` : `${b}-${a}`;
      count.set(k, (count.get(k) ?? 0) + 1);
    }
  const next = new Map<number, number>();
  for (const t of tris)
    for (let e = 0; e < 3; e++) {
      const a = t[e]!, b = t[(e + 1) % 3]!;
      if (count.get(a < b ? `${a}-${b}` : `${b}-${a}`) === 1) next.set(a, b);
    }
  let best: number[] = [], bestLen = 0;
  const used = new Set<number>();
  for (const start of next.keys()) {
    if (used.has(start)) continue;
    const loop: number[] = [];
    let cur = start, perim = 0;
    while (!used.has(cur) && next.has(cur)) {
      used.add(cur);
      loop.push(cur);
      const nx = next.get(cur)!;
      perim += len(sub(vertices[nx]!, vertices[cur]!));
      cur = nx;
    }
    if (cur === start && perim > bestLen) {
      bestLen = perim;
      best = loop;
    }
  }
  return best.map((i) => ({ ...vertices[i]! }));
}

/** Quita puntos sobrantes de un contorno 2D: los que están en línea, y si son muchos, los que menos aportan. */
export function simplifyLoop(pts: readonly Vec2[], max = MAX_OUTLINE_POINTS): Vec2[] {
  const out = [...pts];
  const tri = (a: Vec2, b: Vec2, c: Vec2) => Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;
  let span = 0;
  for (const p of pts) span = Math.max(span, Math.abs(p.x), Math.abs(p.y));
  const flat = (span * span) * 1e-6;
  for (;;) {
    if (out.length <= 3) return out;
    let idx = -1, least = Infinity;
    for (let i = 0; i < out.length; i++) {
      const a = tri(out[(i + out.length - 1) % out.length]!, out[i]!, out[(i + 1) % out.length]!);
      if (a < least) {
        least = a;
        idx = i;
      }
    }
    if (least > flat && out.length <= max) return out;
    out.splice(idx, 1);
  }
}

/** Centro del proyector (el punto que P manda al infinito): C = −M⁻¹·p₄. */
export function projectorCenter(P: Projection): Vec3 | null {
  const m = [P[0]!, P[1]!, P[2]!, P[4]!, P[5]!, P[6]!, P[8]!, P[9]!, P[10]!];
  const det = m[0]! * (m[4]! * m[8]! - m[5]! * m[7]!) - m[1]! * (m[3]! * m[8]! - m[5]! * m[6]!) + m[2]! * (m[3]! * m[7]! - m[4]! * m[6]!);
  if (Math.abs(det) < 1e-15) return null;
  const inv = [
    m[4]! * m[8]! - m[5]! * m[7]!, m[2]! * m[7]! - m[1]! * m[8]!, m[1]! * m[5]! - m[2]! * m[4]!,
    m[5]! * m[6]! - m[3]! * m[8]!, m[0]! * m[8]! - m[2]! * m[6]!, m[2]! * m[3]! - m[0]! * m[5]!,
    m[3]! * m[7]! - m[4]! * m[6]!, m[1]! * m[6]! - m[0]! * m[7]!, m[0]! * m[4]! - m[1]! * m[3]!,
  ].map((k) => k / det);
  const p4 = [P[3]!, P[7]!, P[11]!];
  return {
    x: -(inv[0]! * p4[0]! + inv[1]! * p4[1]! + inv[2]! * p4[2]!),
    y: -(inv[3]! * p4[0]! + inv[4]! * p4[1]! + inv[5]! * p4[2]!),
    z: -(inv[6]! * p4[0]! + inv[7]! * p4[1]! + inv[8]! * p4[2]!),
  };
}

/** Área con signo de un polígono 2D. */
function area2(q: readonly Vec2[]): number {
  let a = 0;
  for (let i = 0; i < q.length; i++) {
    const p = q[i]!, n = q[(i + 1) % q.length]!;
    a += p.x * n.y - n.x * p.y;
  }
  return a / 2;
}

/**
 * Una cara del modelo como cara de calibración: el rectángulo que la envuelve en su plano (con
 * "arriba" hacia arriba del mundo; en las caras acostadas, hacia el fondo) proyectado con P, y su
 * contorno dentro. null si queda detrás del proyector, fuera del margen o de canto.
 */
export function facetToFace(P: Projection, loop: readonly Vec3[], name: string): Omit<ShapeFace, 'name'> & { name: string; screenArea: number } | null {
  const n = unit(newellNormal(loop));
  const o = loop[0]!;
  let up = sub({ x: 0, y: 1, z: 0 }, { x: n.x * n.y, y: n.y * n.y, z: n.z * n.y });
  if (len(up) < 0.3) up = sub({ x: 0, y: 0, z: -1 }, { x: n.x * -n.z, y: n.y * -n.z, z: n.z * -n.z });
  const U = unit(up);
  const R = unit(cross(U, n));
  const flat = loop.map((p) => ({ x: dot(sub(p, o), R), y: dot(sub(p, o), U) }));
  const pts = simplifyLoop(flat);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const p of pts) {
    u0 = Math.min(u0, p.x);
    u1 = Math.max(u1, p.x);
    v0 = Math.min(v0, p.y);
    v1 = Math.max(v1, p.y);
  }
  if (!(u1 - u0 > 1e-6 && v1 - v0 > 1e-6)) return null;
  const world = (u: number, v: number): Vec3 => ({ x: o.x + R.x * u + U.x * v, y: o.y + R.y * u + U.y * v, z: o.z + R.z * u + U.z * v });
  const front = (X: Vec3) => P[8]! * X.x + P[9]! * X.y + P[10]! * X.z + P[11]! > 1e-9;
  const rect = [world(u0, v1), world(u1, v1), world(u1, v0), world(u0, v0)];
  if (!rect.every(front) || !loop.every(front)) return null;
  const r5 = (k: number) => Math.round(k * 1e5) / 1e5;
  const pr = (X: Vec3) => {
    const p = project(P, X)!;
    return { x: r5(p.x), y: r5(p.y) };
  };
  const corners = rect.map(pr) as [Vec2, Vec2, Vec2, Vec2];
  const inRange = (p: Vec2) => p.x >= -0.5 && p.x <= 1.5 && p.y >= -0.5 && p.y <= 1.5;
  if (!corners.every(inRange) || !isValidQuad(corners)) return null;
  const outline = pts.map((p) => pr(world(p.x, p.y)));
  const screenArea = Math.abs(area2(outline));
  if (screenArea < 1e-4) return null;
  // Si la cara llena su rectángulo, no hace falta contorno.
  const full = Math.abs(area2(pts)) >= (u1 - u0) * (v1 - v0) * 0.98;
  const contorno = full ? undefined : pts.map((p) => ({ x: r5((p.x - u0) / (u1 - u0)), y: r5((v1 - p.y) / (v1 - v0)) }));
  return { name, corners, orientacion: n.y > 0.7 ? 'horizontal' : 'vertical', ...(contorno ? { contorno } : {}), outline, normal: n, screenArea };
}

/**
 * Del modelo (sus puntas y sus caras, en cm) y las puntas marcadas en la imagen (null = no se
 * marcó) saca el proyector y las caras que se ven, hasta 6, de la que más se ve a la que menos.
 */
export function solveModel(name: string, landmarks: readonly (Vec3 | null)[], facets: readonly (readonly Vec3[])[], marks: readonly (Vec2 | null)[]): ModelSolve {
  name = name.trim().slice(0, BOX_NAME_MAX).trim() || 'Objeto';
  const pairs: PointPair[] = [];
  landmarks.forEach((world, i) => {
    const m = marks[i];
    if (world && m) pairs.push({ world, screen: m });
  });
  if (pairs.length < MIN_POINTS) return { ok: false, reason: `Marca al menos ${MIN_POINTS} puntas (van ${pairs.length})` };
  if (coplanar(pairs.map((p) => p.world))) return { ok: false, reason: 'Las puntas marcadas están en un solo plano: marca puntas de al menos dos caras' };
  const sol = solveProjection(pairs);
  if (!sol) return { ok: false, reason: 'No se pudo calcular: revisa las marcas' };
  const P = sol.P;
  if (landmarks.some((v) => v && P[8]! * v.x + P[9]! * v.y + P[10]! * v.z + P[11]! <= 1e-9)) return { ok: false, reason: 'No se pudo calcular: revisa las marcas' };
  const C = projectorCenter(P);
  if (!C) return { ok: false, reason: 'No se pudo calcular: revisa las marcas' };
  const seen = [];
  for (const loop of facets) {
    if (loop.length < 3) continue;
    const n = unit(newellNormal(loop));
    const mid = loop.reduce((s, p) => ({ x: s.x + p.x / loop.length, y: s.y + p.y / loop.length, z: s.z + p.z / loop.length }), { x: 0, y: 0, z: 0 });
    // Que mire al proyector, y no de canto.
    if (dot(n, unit(sub(C, mid))) < 0.08) continue;
    const f = facetToFace(P, loop, '');
    if (f) seen.push(f);
  }
  seen.sort((a, b) => b.screenArea - a.screenArea);
  const faces: ShapeFace[] = seen.slice(0, MAX_MODEL_FACES).map(({ screenArea: _, ...f }, k) => ({ ...f, name: `${name} · Cara ${k + 1}` }));
  return { ok: true, name, P, error: sol.error, faces };
}

/** Lleva puntos de 0–1 de la caja a cm con las medidas que se escribieron. */
export function scaleUnit(p: Vec3, w: number, h: number, d: number): Vec3 {
  return { x: p.x * w, y: p.y * h, z: p.z * d };
}
