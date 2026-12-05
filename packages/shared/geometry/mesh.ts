// Malla curva (Etapa 3c): para pegar la imagen a superficies curvas (un globo, una carpa, una
// columna). La pared ya calza por sus 4 esquinas (homografía); la malla afina encima: 8×8 puntos
// que se mueven, y entre ellos la imagen se curva suave (interpolación de Catmull-Rom, que pasa
// exacto por cada punto y no deja quiebres). Puro: sin DOM.
//
// Todo va en coordenadas del escenario normalizadas (0–1), antes de la homografía de la pared:
// el punto (i, j) de la malla dice dónde se ve lo que en la imagen plana estaba en (i/7, j/7).

import type { Point } from './homography.ts';

/** Puntos por lado. */
export const MESH_N = 8;
/** Cuánto se puede mover cada punto desde su lugar (fracción del ancho y del alto). */
export const MESH_MAX = 0.15;

/** Lugar de cada punto en la malla plana. */
export function meshGrid(i: number, j: number): Point {
  return { x: i / (MESH_N - 1), y: j / (MESH_N - 1) };
}

/** La malla sin curvar (fila por fila, de arriba a la izquierda). */
export function flatMesh(): Point[] {
  const pts: Point[] = [];
  for (let j = 0; j < MESH_N; j++) for (let i = 0; i < MESH_N; i++) pts.push(meshGrid(i, j));
  return pts;
}

/** ¿Todos los puntos están en su lugar? (entonces no hace falta curvar nada). */
export function isFlatMesh(mesh: readonly Point[] | null | undefined): boolean {
  if (!mesh) return true;
  return mesh.every((p, k) => {
    const g = meshGrid(k % MESH_N, Math.floor(k / MESH_N));
    return Math.abs(p.x - g.x) < 1e-4 && Math.abs(p.y - g.y) < 1e-4;
  });
}

/** Deja un punto dentro de lo que se puede mover. */
export function clampMeshPoint(k: number, p: Point): Point {
  const g = meshGrid(k % MESH_N, Math.floor(k / MESH_N));
  const c = (v: number, at: number) => Math.min(at + MESH_MAX, Math.max(at - MESH_MAX, v));
  return { x: c(p.x, g.x), y: c(p.y, g.y) };
}

/** ¿Es una malla válida? 64 puntos con números, cada uno a no más de MESH_MAX de su lugar. */
export function isValidMesh(value: unknown): value is Point[] {
  if (!Array.isArray(value) || value.length !== MESH_N * MESH_N) return false;
  return value.every((p, k) => {
    const { x, y } = (p ?? {}) as { x: unknown; y: unknown };
    if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    const g = meshGrid(k % MESH_N, Math.floor(k / MESH_N));
    return Math.abs(x - g.x) <= MESH_MAX + 1e-6 && Math.abs(y - g.y) <= MESH_MAX + 1e-6;
  });
}

/** Peso de Catmull-Rom de los 4 vecinos para t en [0, 1]. */
function cr(t: number): [number, number, number, number] {
  const t2 = t * t;
  const t3 = t2 * t;
  return [(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2];
}

/**
 * Cuánto se corre el punto (u, v) de la imagen plana (0–1). Pasa exacto por cada punto de la
 * malla y es suave entre ellos. Fuera de la pared se usa el borde.
 */
export function meshOffset(mesh: readonly Point[], u: number, v: number): Point {
  const n = MESH_N - 1;
  const fx = Math.min(Math.max(u, 0), 1) * n;
  const fy = Math.min(Math.max(v, 0), 1) * n;
  const i = Math.min(Math.floor(fx), n - 1);
  const j = Math.min(Math.floor(fy), n - 1);
  const wx = cr(fx - i);
  const wy = cr(fy - j);
  let dx = 0;
  let dy = 0;
  for (let b = 0; b < 4; b++) {
    const jj = Math.min(Math.max(j - 1 + b, 0), n);
    for (let a = 0; a < 4; a++) {
      const ii = Math.min(Math.max(i - 1 + a, 0), n);
      const p = mesh[jj * MESH_N + ii]!;
      const w = wx[a]! * wy[b]!;
      dx += w * (p.x - ii / n);
      dy += w * (p.y - jj / n);
    }
  }
  return { x: dx, y: dy };
}

/** Dónde se ve el punto `p` de la imagen plana (0–1). */
export function meshForward(mesh: readonly Point[], p: Point): Point {
  const d = meshOffset(mesh, p.x, p.y);
  return { x: p.x + d.x, y: p.y + d.y };
}

/** Qué punto de la imagen plana se ve en `q` (el camino de vuelta, por aproximaciones sucesivas). */
export function meshInverse(mesh: readonly Point[], q: Point, steps = 6): Point {
  let g = { ...q };
  for (let s = 0; s < steps; s++) {
    const d = meshOffset(mesh, g.x, g.y);
    g = { x: q.x - d.x, y: q.y - d.y };
  }
  return g;
}
