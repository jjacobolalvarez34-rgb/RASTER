// TRAZO: las superficies del juego a partir de la calibración (D-021). Puro: sin DOM ni red.
//
// Cada superficie (la pared y cada cara) es un escenario de perfil con su propio sistema de
// coordenadas: x de 0 a w (izquierda a derecha), y de 0 a h (arriba a abajo), el piso en y = h.
// "Proyector" es la imagen entera (lo que se ve en la pared real): ahí se decide qué toca a qué.
// Se mide en unidades del juego: la imagen mide PROJ_W × PROJ_H (1920×1080 dividido por UNIT,
// así el stickman ocupa un poco más de un décimo del alto y se ve bien de lejos).

import { applyHomography, homography, type Mat3, type NormQuad, type Point, type Quad } from '@raster/shared';

/** Píxeles (de una imagen de 1920×1080) por unidad del juego. */
export const UNIT = 1.3;
export const PROJ_W = 1920 / UNIT;
export const PROJ_H = 1080 / UNIT;

/** Plataforma de un solo sentido (se atraviesa desde abajo, se para encima), en coordenadas de su superficie. */
export interface Ledge {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Cara a la que pertenece este borde de arriba (para "abajo = entrar"); -1 si es una repisa suelta. */
  face: number;
}

export interface Plane {
  id: number;
  name: string;
  /** Esquinas en píxeles del proyector (arriba-izq, arriba-der, abajo-der, abajo-izq). */
  quad: Quad;
  w: number;
  h: number;
  toProj: Mat3;
  fromProj: Mat3;
  ledges: Ledge[];
}

export interface PlaneInput {
  name: string;
  /** Esquinas normalizadas (0–1) como las guarda la calibración. */
  corners: NormQuad;
}

const FULL: NormQuad = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

/** Superficies del juego: la pared (`wall`, null = sin calibrar: toda la imagen) y las caras. */
export function buildPlanes(wall: NormQuad | null, faces: PlaneInput[]): Plane[] {
  const inputs: PlaneInput[] = [{ name: 'Pared', corners: wall ?? FULL }, ...faces];
  const planes: Plane[] = [];
  for (const input of inputs) {
    const quad = input.corners.map((p) => ({ x: p.x * PROJ_W, y: p.y * PROJ_H })) as Quad;
    // Tamaño: lo que mide en la imagen (así el stickman mide lo mismo en todas las superficies).
    const w = Math.max(40, (dist(quad[0], quad[1]) + dist(quad[3], quad[2])) / 2);
    const h = Math.max(40, (dist(quad[0], quad[3]) + dist(quad[1], quad[2])) / 2);
    const rect: Quad = [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: h },
      { x: 0, y: h },
    ];
    const toProj = homography(rect, quad);
    const fromProj = homography(quad, rect);
    if (!toProj || !fromProj) continue; // cara degenerada: se ignora
    planes.push({ id: planes.length, name: input.name, quad, w, h, toProj, fromProj, ledges: [] });
  }
  addLedges(planes);
  return planes;
}

/** Punto de una superficie → píxeles del proyector. */
export function toProj(plane: Plane, x: number, y: number): Point {
  return applyHomography(plane.toProj, { x, y });
}

/** Píxeles del proyector → punto de una superficie. */
export function fromProj(plane: Plane, p: Point): Point {
  return applyHomography(plane.fromProj, p);
}

/** ¿El punto (proyector) cae dentro del cuadrilátero? `margin` en px agranda (>0) o achica (<0). */
export function insideQuad(q: Quad, p: Point, margin = 0): boolean {
  for (let i = 0; i < 4; i++) {
    const a = q[i]!;
    const b = q[(i + 1) % 4]!;
    const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    // Esquinas en sentido horario (y hacia abajo): adentro, el producto cruz es positivo.
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    if (cross / len < -margin) return false;
  }
  return true;
}

/** Altura de una plataforma en x (interpolada), o null si x queda fuera de ella. */
export function ledgeY(l: Ledge, x: number): number | null {
  if (x < l.x1 || x > l.x2) return null;
  const t = l.x2 === l.x1 ? 0 : (x - l.x1) / (l.x2 - l.x1);
  return l.y1 + (l.y2 - l.y1) * t;
}

/**
 * Plataformas:
 * - En la pared, el borde de arriba de cada cara (pararse encima de la caja).
 * - Repisas sueltas en lugares fijos, para que haya a dónde saltar aunque no haya caras.
 *   Se omiten las que caerían encima de una cara.
 * - En las caras altas, una repisa a media altura.
 */
function addLedges(planes: Plane[]): void {
  const wall = planes[0];
  if (!wall) return;
  for (const face of planes.slice(1)) {
    const a = fromProj(wall, face.quad[0]);
    const b = fromProj(wall, face.quad[1]);
    const [l, r] = a.x <= b.x ? [a, b] : [b, a];
    if (r.x - l.x < 30 || l.y < 0 || l.y > wall.h) continue;
    wall.ledges.push({ x1: l.x, y1: l.y, x2: r.x, y2: r.y, face: face.id });
  }
  const free: [number, number, number][] = [
    [0.1, 0.3, 0.64],
    [0.7, 0.9, 0.64],
    [0.4, 0.6, 0.4],
  ];
  for (const [x1, x2, y] of free) {
    const ledge = { x1: wall.w * x1, y1: wall.h * y, x2: wall.w * x2, y2: wall.h * y, face: -1 };
    const covered = planes.slice(1).some((f) =>
      [0, 0.5, 1].some((t) => insideQuad(f.quad, toProj(wall, ledge.x1 + (ledge.x2 - ledge.x1) * t, ledge.y1), 40)),
    );
    if (!covered) wall.ledges.push(ledge);
  }
  for (const face of planes.slice(1)) {
    if (face.h < 330 || face.w < 220) continue;
    face.ledges.push({ x1: face.w * 0.25, y1: face.h * 0.5, x2: face.w * 0.75, y2: face.h * 0.5, face: -1 });
  }
}

/**
 * Superficie de más arriba (las caras tapan a la pared) que contiene el punto del proyector,
 * sin contar `except`. -1 si ninguna.
 */
export function planeAt(planes: Plane[], p: Point, except = -1, margin = 0): number {
  for (let i = planes.length - 1; i >= 0; i--) {
    if (i === except) continue;
    if (insideQuad(planes[i]!.quad, p, margin)) return i;
  }
  return -1;
}
