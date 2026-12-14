// Capas del mapping (D-053): como en las apps de mapping de celular (Lazy Lighting, Visomapper,
// HappyMapper). Cada capa es una forma de la biblioteca (rectángulo, círculo, triángulo, rombo o
// libre) metida en 4 esquinas: al mover las esquinas, la forma se deforma en perspectiva con la
// misma homografía de la pared. Los recortes son las mismas formas en modo "tapar luz".
//
// Aquí van solo las cuentas (puras, sin DOM): el contorno de cada forma, cómo queda en la pared,
// el imán entre puntos, el modo fino y la malla de 4×4 del celular.

import { applyHomography, homography, type Point, type Quad } from './geometry/homography.ts';
import { clampMeshPoint, MESH_MAX, MESH_N, meshGrid } from './geometry/mesh.ts';
import type { CalibrationCut, CalibrationFace, CalibrationLayout, LayerContent, LayerSel, LayerShape, NormPoint, NormQuad } from './protocol.ts';

export const LAYER_SHAPES: readonly LayerShape[] = ['rect', 'circulo', 'triangulo', 'rombo', 'libre'];
export const LAYER_SHAPE_NAME: Record<LayerShape, string> = {
  rect: 'Rectángulo',
  circulo: 'Círculo',
  triangulo: 'Triángulo',
  rombo: 'Rombo',
  libre: 'Libre',
};
export const LAYER_CONTENTS: readonly LayerContent[] = ['auto', 'negro', 'visuales', 'arte'];
export const LAYER_CONTENT_NAME: Record<LayerContent, string> = {
  auto: 'Como siempre',
  negro: 'Negro',
  visuales: 'Visuales',
  arte: 'Un arte del Estudio',
};
/** Recortes que se pueden tener (además de las máscaras viejas). */
export const MAX_CUTS = 16;
/** Puntos de un contorno libre. */
export const MAX_OUTLINE_POINTS = 32;
/** Lados del círculo. */
const CIRCLE_SIDES = 32;

const UNIT: Quad = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

/** El contorno de la forma dentro del cuadrado 0–1, antes de deformarla. */
export function shapeOutline(forma: LayerShape = 'rect', contorno?: readonly NormPoint[]): NormPoint[] {
  switch (forma) {
    case 'circulo':
      return Array.from({ length: CIRCLE_SIDES }, (_, i) => {
        const a = -Math.PI / 2 + (i / CIRCLE_SIDES) * Math.PI * 2;
        return { x: 0.5 + 0.5 * Math.cos(a), y: 0.5 + 0.5 * Math.sin(a) };
      });
    case 'triangulo':
      return [
        { x: 0.5, y: 0 },
        { x: 1, y: 1 },
        { x: 0, y: 1 },
      ];
    case 'rombo':
      return [
        { x: 0.5, y: 0 },
        { x: 1, y: 0.5 },
        { x: 0.5, y: 1 },
        { x: 0, y: 0.5 },
      ];
    case 'libre':
      if (contorno && contorno.length >= 3) return contorno.map((p) => ({ x: p.x, y: p.y }));
      return UNIT.map((p) => ({ ...p }));
    default:
      return UNIT.map((p) => ({ ...p }));
  }
}

/** La forma ya deformada por sus 4 esquinas, en coordenadas de la ventana (0–1). */
export function shapePolygon(corners: NormQuad, forma: LayerShape = 'rect', contorno?: readonly NormPoint[]): NormPoint[] {
  if (forma === 'rect') return corners.map((p) => ({ x: p.x, y: p.y }));
  const H = homography(UNIT, corners as Quad);
  if (!H) return corners.map((p) => ({ x: p.x, y: p.y }));
  return shapeOutline(forma, contorno).map((p) => applyHomography(H, p));
}

/** El contorno de una capa en la ventana. */
export function faceOutline(f: Pick<CalibrationFace, 'corners' | 'forma' | 'contorno'>): NormPoint[] {
  return shapePolygon(f.corners, f.forma, f.contorno);
}

/** El contorno de un recorte en la ventana. */
export function cutPolygon(c: CalibrationCut): NormPoint[] {
  return shapePolygon(c.corners, c.forma, c.contorno);
}

/** Todo lo que se tapa: las máscaras de antes y los recortes con forma. */
export function allMasks(layout: Pick<CalibrationLayout, 'masks' | 'cuts'>): NormPoint[][] {
  return [...layout.masks, ...(layout.cuts ?? []).map(cutPolygon)];
}

/**
 * Polígono CSS (`clip-path`) de la forma, en % del elemento antes de deformarlo. Con esto el lienzo
 * de una capa se recorta a su forma y después la homografía lo deforma entero.
 */
export function shapeClipPath(forma: LayerShape = 'rect', contorno?: readonly NormPoint[]): string {
  if (forma === 'rect') return '';
  const pts = shapeOutline(forma, contorno).map((p) => `${(p.x * 100).toFixed(2)}% ${(p.y * 100).toFixed(2)}%`);
  return `polygon(${pts.join(', ')})`;
}

/**
 * Un polígono dibujado a toques en la ventana pasa a ser una forma libre: sus 4 esquinas son la caja
 * que lo encierra y el contorno queda en coordenadas de esa caja (0–1).
 */
export function freeShape(points: readonly NormPoint[]): { corners: NormQuad; contorno: NormPoint[] } | null {
  if (points.length < 3) return null;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x1 = Math.min(...xs), x2 = Math.max(...xs), y1 = Math.min(...ys), y2 = Math.max(...ys);
  const w = x2 - x1, h = y2 - y1;
  if (w < 0.005 || h < 0.005) return null;
  const r = (n: number) => Math.round(n * 1e4) / 1e4;
  return {
    corners: [
      { x: x1, y: y1 },
      { x: x2, y: y1 },
      { x: x2, y: y2 },
      { x: x1, y: y2 },
    ],
    contorno: points.slice(0, MAX_OUTLINE_POINTS).map((p) => ({ x: r((p.x - x1) / w), y: r((p.y - y1) / h) })),
  };
}

/** Una capa nueva en el centro (corrida un poco por cada capa que ya haya). */
export function defaultLayerCorners(n: number, aspect = 16 / 9): NormQuad {
  // Que se vea cuadrada en la pared: el alto en coordenadas de la ventana se corrige por la forma de la ventana.
  const w = 0.24;
  const h = Math.min(0.6, w * aspect);
  const x0 = 0.5 - w / 2 + 0.04 * (n % 5);
  const y0 = 0.5 - h / 2 + 0.04 * (n % 5);
  return [
    { x: x0, y: y0 },
    { x: x0 + w, y: y0 },
    { x: x0 + w, y: y0 + h },
    { x: x0, y: y0 + h },
  ];
}

// ─── Precisión ──────────────────────────────────────────────────────────────

/** Distancia vista en la pared (corrige que la ventana no es cuadrada). */
function seen(a: Point, b: Point, aspect: number): number {
  return Math.hypot((a.x - b.x) * aspect, a.y - b.y);
}

/**
 * Imán: si hay un punto de otra capa a menos de `radius` (en alto de la ventana), devuelve ese
 * punto; si no, null. Así las caras de una caja calzan sin huecos.
 */
export function snapPoint(p: Point, targets: readonly Point[], radius = 0.025, aspect = 16 / 9): Point | null {
  let best: Point | null = null;
  let bestD = radius;
  for (const t of targets) {
    const d = seen(p, t, aspect);
    if (d <= bestD) {
      best = t;
      bestD = d;
    }
  }
  return best ? { x: best.x, y: best.y } : null;
}

/** Puntos a los que se puede imantar: las esquinas de todo lo demás (no las de lo que se mueve). */
export function snapTargets(layout: Pick<CalibrationLayout, 'corners' | 'faces' | 'cuts'>, moving: LayerSel | null): Point[] {
  const out: Point[] = [];
  if (layout.corners && moving?.kind !== 'pared') out.push(...layout.corners);
  layout.faces.forEach((f, i) => {
    if (moving?.kind === 'capa' && moving.index === i) return;
    out.push(...f.corners);
  });
  (layout.cuts ?? []).forEach((c, i) => {
    if (moving?.kind === 'recorte' && moving.index === i) return;
    out.push(...c.corners);
  });
  return out;
}

/** Modo fino: el punto se mueve solo una parte (`factor`) de lo que se movió el dedo. */
export function fineMove(start: Point, fingerStart: Point, finger: Point, factor = 0.25): Point {
  return { x: start.x + (finger.x - fingerStart.x) * factor, y: start.y + (finger.y - fingerStart.y) * factor };
}

// ─── Curvar: la malla de 4×4 del celular ────────────────────────────────────

/** Puntos por lado de la malla que se mueve en el celular. */
export const COARSE_N = 4;

/** Lugar de cada punto de la malla gruesa en la imagen plana (0–1). */
export function coarseGrid(i: number, j: number): Point {
  return { x: i / (COARSE_N - 1), y: j / (COARSE_N - 1) };
}

/** Catmull-Rom de 4 pesos para t en [0, 1]. */
function cr(t: number): [number, number, number, number] {
  const t2 = t * t;
  const t3 = t2 * t;
  return [(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2];
}

/** Corrimiento de la malla gruesa en (u, v), suave y pasando exacto por cada punto. */
function coarseOffset(coarse: readonly Point[], u: number, v: number): Point {
  const n = COARSE_N - 1;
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
      const p = coarse[jj * COARSE_N + ii]!;
      const g = coarseGrid(ii, jj);
      const w = wx[a]! * wy[b]!;
      dx += w * (p.x - g.x);
      dy += w * (p.y - g.y);
    }
  }
  return { x: dx, y: dy };
}

/** La malla gruesa sin curvar. */
export function flatCoarse(): Point[] {
  const pts: Point[] = [];
  for (let j = 0; j < COARSE_N; j++) for (let i = 0; i < COARSE_N; i++) pts.push(coarseGrid(i, j));
  return pts;
}

/** De la malla gruesa (4×4, la del celular) a la de la pantalla (8×8), sin pasarse de lo permitido. */
export function meshFromCoarse(coarse: readonly Point[]): Point[] {
  const out: Point[] = [];
  for (let j = 0; j < MESH_N; j++)
    for (let i = 0; i < MESH_N; i++) {
      const g = meshGrid(i, j);
      const d = coarseOffset(coarse, g.x, g.y);
      const k = j * MESH_N + i;
      const p = clampMeshPoint(k, { x: g.x + d.x, y: g.y + d.y });
      out.push({ x: Math.round(p.x * 1e5) / 1e5, y: Math.round(p.y * 1e5) / 1e5 });
    }
  return out;
}

/** De la malla de la pantalla a la gruesa (para mostrarla en el celular): se lee en cada punto grueso. */
export function coarseFromMesh(mesh: readonly Point[] | null | undefined): Point[] {
  if (!mesh || mesh.length !== MESH_N * MESH_N) return flatCoarse();
  const out: Point[] = [];
  const n = MESH_N - 1;
  for (let j = 0; j < COARSE_N; j++)
    for (let i = 0; i < COARSE_N; i++) {
      const g = coarseGrid(i, j);
      // Lectura bilineal de la malla fina en (g.x, g.y).
      const fx = g.x * n, fy = g.y * n;
      const i0 = Math.min(Math.floor(fx), n - 1), j0 = Math.min(Math.floor(fy), n - 1);
      const ax = fx - i0, ay = fy - j0;
      const at = (ii: number, jj: number) => mesh[jj * MESH_N + ii]!;
      const lerp = (p: Point, q: Point, t: number) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
      out.push(lerp(lerp(at(i0, j0), at(i0 + 1, j0), ax), lerp(at(i0, j0 + 1), at(i0 + 1, j0 + 1), ax), ay));
    }
  return out;
}

/** Deja un punto grueso dentro de lo que se puede mover. */
export function clampCoarsePoint(k: number, p: Point): Point {
  const g = coarseGrid(k % COARSE_N, Math.floor(k / COARSE_N));
  const c = (v: number, at: number) => Math.min(at + MESH_MAX, Math.max(at - MESH_MAX, v));
  return { x: c(p.x, g.x), y: c(p.y, g.y) };
}

// ─── Exportar e importar ────────────────────────────────────────────────────

/** Lo que se descarga con "Exportar": el montaje y de dónde sale. */
export interface LayoutExport {
  raster: 'montaje';
  version: 1;
  lugar: string;
  nombre: string;
  layout: CalibrationLayout;
}

export function exportLayout(lugar: string, nombre: string, layout: CalibrationLayout): LayoutExport {
  return { raster: 'montaje', version: 1, lugar, nombre, layout: JSON.parse(JSON.stringify(layout)) as CalibrationLayout };
}

/** Lee un JSON exportado. Devuelve el montaje (el servidor lo valida al guardarlo) o un mensaje. */
export function importLayout(text: string): { nombre: string; layout: CalibrationLayout } | string {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return 'El archivo no es un montaje de RASTER (no se pudo leer).';
  }
  const r = (raw ?? {}) as Partial<LayoutExport>;
  if (r.raster !== 'montaje' || !r.layout || typeof r.layout !== 'object') return 'El archivo no es un montaje de RASTER.';
  const l = r.layout as Partial<CalibrationLayout>;
  const layout: CalibrationLayout = {
    corners: l.corners ?? null,
    faces: Array.isArray(l.faces) ? l.faces : [],
    masks: Array.isArray(l.masks) ? l.masks : [],
    objects: Array.isArray(l.objects) ? l.objects : [],
    mesh: l.mesh ?? null,
    escala: l.escala ?? null,
    solids: Array.isArray(l.solids) ? l.solids : [],
    cuts: Array.isArray(l.cuts) ? l.cuts : [],
  };
  return { nombre: typeof r.nombre === 'string' && r.nombre.trim() ? r.nombre.trim().slice(0, 32) : 'Importado', layout };
}
