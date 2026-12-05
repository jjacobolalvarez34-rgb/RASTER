// Estela con objetos reales (D-023, "la pared es el nivel"): las repisas, cuadros y muros que se
// trazan al calibrar son obstáculos donde la línea choca, y los objetos de rebote la hacen rebotar.
// Los manda la pantalla ya convertidos a unidades del campo (la pantalla sabe dónde quedó el campo
// en la pared); el servidor decide los choques. Puro: sin DOM ni red.

export type ObstacleRole = 'solido' | 'rebote';

export interface Obstacle {
  role: ObstacleRole;
  /** Polígono en unidades del campo (0..width, 0..height). */
  points: { x: number; y: number }[];
}

export const MAX_OBSTACLES = 24;
export const MAX_OBSTACLE_POINTS = 32;

/** Limpia lo que llega de la pantalla: lo inválido se descarta (no rompe la partida). */
export function parseObstacles(raw: unknown, width: number, height: number): Obstacle[] {
  if (!Array.isArray(raw)) return [];
  const out: Obstacle[] = [];
  for (const o of raw.slice(0, MAX_OBSTACLES)) {
    const { role, points } = (o ?? {}) as { role: unknown; points: unknown };
    if (role !== 'solido' && role !== 'rebote') continue;
    if (!Array.isArray(points) || points.length < 3 || points.length > MAX_OBSTACLE_POINTS) continue;
    const pts: { x: number; y: number }[] = [];
    for (const p of points) {
      const { x, y } = (p ?? {}) as { x: unknown; y: unknown };
      if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) break;
      pts.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
    }
    if (pts.length !== points.length) continue;
    // Fuera del campo del todo: no cuenta.
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    if (Math.max(...xs) < 0 || Math.min(...xs) > width || Math.max(...ys) < 0 || Math.min(...ys) > height) continue;
    out.push({ role, points: pts });
  }
  return out;
}

/** ¿El punto está dentro del polígono? */
export function insidePolygon(pts: { x: number; y: number }[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i]!;
    const b = pts[j]!;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/**
 * Toque entre un círculo (la cabeza) y un obstáculo. null si no se tocan. Si se tocan: el punto más
 * cercano del borde y la normal hacia afuera (para rebotar y sacar la cabeza).
 */
export function touch(o: Obstacle, x: number, y: number, r: number): { x: number; y: number; nx: number; ny: number } | null {
  const pts = o.points;
  let best = { x: 0, y: 0, d: Infinity };
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[j]!;
    const b = pts[i]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len2));
    const px = a.x + dx * t;
    const py = a.y + dy * t;
    const d = Math.hypot(x - px, y - py);
    if (d < best.d) best = { x: px, y: py, d };
  }
  const inside = insidePolygon(pts, x, y);
  if (!inside && best.d >= r) return null;
  let nx = x - best.x;
  let ny = y - best.y;
  const len = Math.hypot(nx, ny) || 1;
  nx /= len;
  ny /= len;
  if (inside) {
    nx = -nx;
    ny = -ny;
  }
  return { x: best.x, y: best.y, nx, ny };
}

/** ¿Hay algún obstáculo a menos de `margin` del punto? */
export function blocked(obstacles: Obstacle[], x: number, y: number, margin: number): boolean {
  return obstacles.some((o) => touch(o, x, y, margin) !== null);
}
