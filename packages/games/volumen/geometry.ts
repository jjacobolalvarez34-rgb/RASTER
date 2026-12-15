// Juegos de volumen (TRAZO, y ORUGA más adelante, D-072): las superficies del juego a partir de la
// calibración (D-021). Puro: sin DOM ni red. Antes vivía en packages/games/trazo/geometry.ts.
//
// Cada superficie (la pared y cada cara) es un escenario de perfil con su propio sistema de
// coordenadas: x de 0 a w (izquierda a derecha), y de 0 a h (arriba a abajo), el piso en y = h.
// "Proyector" es la imagen entera (lo que se ve en la pared real): ahí se decide qué toca a qué.
// Se mide en unidades del juego: la imagen mide PROJ_W × PROJ_H (1920×1080 dividido por UNIT,
// así el stickman ocupa un poco más de un décimo del alto y se ve bien de lejos).

import { applyHomography, homography, type Mat3, type NormPoint, type NormQuad, type ObjectRole, type Point, type Quad } from '@raster/shared';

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
  /** Techo de un muro: no se atraviesa hacia abajo. */
  solid?: boolean;
  /** Resorte (objeto "rebote"): al caer encima lanza hacia arriba. */
  bounce?: boolean;
  /** Repisa pintada por el juego (no un objeto real): las explosiones de TRAZO la pueden romper. */
  painted?: boolean;
}

/**
 * Muro sólido (una torre): no se atraviesa de lado. Pegado a él se resbala y se trepa saltando
 * hacia afuera; arriba se pisa (su techo es una plataforma sólida).
 */
export interface Block {
  x1: number;
  x2: number;
  top: number;
  bottom: number;
}

/** Mapas de la pared. Se turnan entre partidas. */
export type TrazoMap = 'torres' | 'repisas';
export const TRAZO_MAPS: readonly TrazoMap[] = ['torres', 'repisas'];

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
  blocks: Block[];
  /** Peligros (objetos "peligro"): tocarlos quita una vida. Cajas x1, x2, arriba, abajo. */
  hazards: Block[];
  /** Contorno de los objetos reales que se usan (solo para dibujarlos: la física va en lo de arriba). */
  shapes?: { role: ObjectRole; pts: Point[] }[];
}

/** Puntos de contorno que viajan por objeto (las fotos de TRAZO van en cada cuadro). */
const SHAPE_MAX_POINTS = 16;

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

/** Medio ancho del cuerpo contra los muros, y cuánto sobresale el techo de un muro para pisarlo. */
export const BODY_HALF = 12;
export const BLOCK_EDGE = 10;

/** Un objeto real trazado en la pared (D-023, D-029), en coordenadas de la ventana (0–1). */
export interface RealObject {
  role: ObjectRole;
  points: NormPoint[];
}

/**
 * Superficies del juego: la pared (`wall`, null = sin calibrar: toda la imagen) y las caras.
 * `objects`: lo real es el nivel (D-023). Las plataformas se pisan y los muros se trepan; si hay
 * alguno, la pared no lleva las repisas y torres inventadas (quedan para paredes vacías).
 */
export function buildPlanes(wall: NormQuad | null, faces: PlaneInput[], map: TrazoMap = 'repisas', objects: RealObject[] = []): Plane[] {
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
    planes.push({ id: planes.length, name: input.name, quad, w, h, toProj, fromProj, ledges: [], blocks: [], hazards: [] });
  }
  const real = addRealObjects(planes, objects);
  addLedges(planes, map, real);
  return planes;
}

/** Plataformas, muros, peligros y resortes de los objetos reales, en la pared. Devuelve cuántos se usaron. */
function addRealObjects(planes: Plane[], objects: RealObject[]): number {
  const wall = planes[0];
  if (!wall) return 0;
  let used = 0;
  for (const o of objects) {
    if (o.role === 'decorativo') continue;
    const pts = o.points.map((p) => fromProj(wall, { x: p.x * PROJ_W, y: p.y * PROJ_H }));
    if (pts.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) continue;
    const x1 = Math.max(0, Math.min(...pts.map((p) => p.x)));
    const x2 = Math.min(wall.w, Math.max(...pts.map((p) => p.x)));
    const top = Math.max(0, Math.min(...pts.map((p) => p.y)));
    const bottom = Math.min(wall.h, Math.max(...pts.map((p) => p.y)));
    if (x2 - x1 < 20 || top >= wall.h - 4) continue; // muy chico o fuera de la pared
    // El contorno, para que se vea (un globo o un cuadro se dibuja con su forma; antes solo se
    // veía la repisa de arriba y parecía que el objeto no estaba).
    const step = Math.max(1, Math.ceil(pts.length / SHAPE_MAX_POINTS));
    (wall.shapes ??= []).push({ role: o.role, pts: pts.filter((_, k) => k % step === 0).map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })) });
    if (o.role === 'plataforma') {
      wall.ledges.push({ x1, y1: top, x2, y2: top, face: -1 });
    } else if (o.role === 'rebote') {
      wall.ledges.push({ x1, y1: top, x2, y2: top, face: -1, bounce: true });
    } else if (o.role === 'peligro') {
      wall.hazards.push({ x1, x2, top, bottom: Math.max(bottom, top + 12) });
    } else {
      wall.blocks.push({ x1, x2, top, bottom: Math.max(bottom, top + 20) });
      wall.ledges.push({ x1: x1 - BLOCK_EDGE, y1: top, x2: x2 + BLOCK_EDGE, y2: top, face: -1, solid: true });
    }
    used++;
  }
  return used;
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
function addLedges(planes: Plane[], map: TrazoMap, real = 0): void {
  const wall = planes[0];
  if (!wall) return;
  for (const face of planes.slice(1)) {
    const a = fromProj(wall, face.quad[0]);
    const b = fromProj(wall, face.quad[1]);
    const [l, r] = a.x <= b.x ? [a, b] : [b, a];
    if (r.x - l.x < 30 || l.y < 0 || l.y > wall.h) continue;
    wall.ledges.push({ x1: l.x, y1: l.y, x2: r.x, y2: r.y, face: face.id });
  }
  // Alturas en unidades sobre el piso, a la medida del salto (unos 205 mantenido; ver CONFIG):
  // antes las repisas estaban a 0,64 y 0,4 del alto (300 y 500 sobre el piso) y no se alcanzaban.
  const up = (u: number) => wall.h - Math.min(u, wall.h * 0.82);
  const covered = (x1: number, x2: number, y: number) =>
    planes.slice(1).some((f) => [0, 0.5, 1].some((t) => insideQuad(f.quad, toProj(wall, x1 + (x2 - x1) * t, y), 40)));
  const free: [number, number, number][] =
    map === 'torres'
      ? [
          [0.03, 0.17, 165],
          [0.83, 0.97, 165],
          [0.05, 0.19, 345],
          [0.81, 0.95, 345],
          [0.41, 0.59, 560],
        ]
      : [
          [0.1, 0.3, 170],
          [0.7, 0.9, 170],
          [0.4, 0.6, 350],
        ];
  // Con objetos reales trazados, el nivel es lo real: no se inventan repisas ni torres.
  if (real > 0) free.length = 0;
  for (const [x1, x2, u] of free) {
    const ledge = { x1: wall.w * x1, y1: up(u), x2: wall.w * x2, y2: up(u), face: -1, painted: true };
    if (!covered(ledge.x1, ledge.x2, ledge.y1)) wall.ledges.push(ledge);
  }
  // Torres para trepar (mapa "Torres"): del piso hasta 400 sobre él; el techo se pisa.
  if (map === 'torres' && real === 0) {
    for (const [x1, x2] of [
      [0.28, 0.36],
      [0.64, 0.72],
    ] as const) {
      const block = { x1: wall.w * x1, x2: wall.w * x2, top: up(400), bottom: wall.h };
      const hidden = [block.top, (block.top + block.bottom) / 2].some((y) => covered(block.x1, block.x2, y));
      if (hidden) continue;
      wall.blocks.push(block);
      wall.ledges.push({ x1: block.x1 - BLOCK_EDGE, y1: block.top, x2: block.x2 + BLOCK_EDGE, y2: block.top, face: -1, solid: true });
    }
  }
  for (const face of planes.slice(1)) {
    if (face.h < 330 || face.w < 220) continue;
    face.ledges.push({ x1: face.w * 0.25, y1: face.h * 0.5, x2: face.w * 0.75, y2: face.h * 0.5, face: -1, painted: true });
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
