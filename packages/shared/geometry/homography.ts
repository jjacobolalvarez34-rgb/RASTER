// Homografía: la deformación que lleva un rectángulo a cualquier cuadrilátero
// (Etapa 3a, D-004). Con ella la imagen calza en una pared aunque el proyector
// esté torcido. Puro: sin DOM.

export interface Point {
  x: number;
  y: number;
}

/** Las 4 esquinas en orden: arriba-izquierda, arriba-derecha, abajo-derecha, abajo-izquierda. */
export type Quad = [Point, Point, Point, Point];

/** Matriz 3×3 por filas: [a, b, c, d, e, f, g, h, i]. */
export type Mat3 = [number, number, number, number, number, number, number, number, number];

/** Resuelve A·x = b (n×n) por eliminación de Gauss con pivoteo parcial. null si es singular. */
function solve(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]!]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r]![col]!) > Math.abs(M[pivot]![col]!)) pivot = r;
    if (Math.abs(M[pivot]![col]!) < 1e-12) return null;
    [M[col], M[pivot]] = [M[pivot]!, M[col]!];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r]![col]! / M[col]![col]!;
      for (let c = col; c <= n; c++) M[r]![c]! -= f * M[col]![c]!;
    }
  }
  return M.map((row, i) => row[n]! / row[i]!);
}

/**
 * Homografía que lleva cada punto de `from` a su par en `to` (4 pares, DLT con h33 = 1).
 * null si los puntos están alineados (tres en una recta) y no hay solución.
 */
export function homography(from: Quad, to: Quad): Mat3 | null {
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = from[i]!;
    const { x: u, y: v } = to[i]!;
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  const h = solve(A, b);
  if (!h || h.some((n) => !Number.isFinite(n))) return null;
  const m: Mat3 = [h[0]!, h[1]!, h[2]!, h[3]!, h[4]!, h[5]!, h[6]!, h[7]!, 1];
  // Determinante ~0: la deformación aplasta todo en una línea (tres puntos alineados).
  const det = m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
  return Math.abs(det) < 1e-9 ? null : m;
}

export function applyHomography(m: Mat3, p: Point): Point {
  const w = m[6] * p.x + m[7] * p.y + m[8];
  return { x: (m[0] * p.x + m[1] * p.y + m[2]) / w, y: (m[3] * p.x + m[4] * p.y + m[5]) / w };
}

/** Rectángulo (0,0)-(w,h) como cuadrilátero. */
export function rectQuad(w: number, h: number): Quad {
  return [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];
}

/**
 * CSS `matrix3d(...)` para deformar un elemento de w×h (con transform-origin 0 0)
 * de modo que sus esquinas caigan en `to` (en píxeles de la ventana).
 */
export function cssMatrix3d(w: number, h: number, to: Quad): string | null {
  const m = homography(rectQuad(w, h), to);
  if (!m) return null;
  // La 3×3 (x, y, w) se lleva a 4×4 (x, y, z, w) dejando z intacta; CSS va por columnas.
  const [a, b, c, d, e, f, g, hh, i] = m;
  const cols = [a, d, 0, g, b, e, 0, hh, 0, 0, 1, 0, c, f, 0, i];
  // Cifras significativas (no decimales fijos): los términos de perspectiva son diminutos.
  return `matrix3d(${cols.map((n) => +n.toPrecision(15)).join(',')})`;
}

/**
 * ¿Es un cuadrilátero que se puede usar? Convexo y con las esquinas en el orden de
 * las agujas del reloj (en pantalla). Si el operador cruza dos esquinas, no se aplica.
 */
export function isValidQuad(q: Quad): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i]!;
    const b = q[(i + 1) % 4]!;
    const c = q[(i + 2) % 4]!;
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1e-9) return false;
    const s = Math.sign(cross);
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return sign > 0;
}
