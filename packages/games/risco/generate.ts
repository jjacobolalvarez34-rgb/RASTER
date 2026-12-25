// De la pared real a las celdas de RISCO (D-034, D-033): lo que hay trazado en el mapa del espacio
// se vuelve bloques, peligros y cristales, según el papel que le dio el operador (D-023):
// plataforma → repisa donde se para (su borde de arriba), muro → bloque, peligro → pinchos,
// rebote → cristal. Si es decorativo, cuenta la clase: un cuadro o un globo guardan un cristal;
// una pantalla es peligro; puertas, ventanas y plantas quedan libres.
// También mide a qué tramos se llega de un salto. Lo usan la Subida (tower.ts) y el Mundo (world.ts).

import { applyHomography, homography, insidePolygon, rectQuad, type Point, type Quad, type SpaceMap, type SpaceObject } from '@raster/shared';
import { COLS, ROWS } from './levels.ts';

/** Medidas del salto en bloques (con margen: si el grafo dice que se llega, se llega). */
export const REACH = {
  /** Subida máxima con doble salto, y cuánto se puede avanzar de lado mientras. */
  rise: 4,
  sideAtRise: (rise: number) => (rise <= 1 ? 5 : rise <= 2 ? 4 : 2),
  /** Bajando o al mismo nivel. */
  sideFlat: 5,
} as const;

type Grid = string[][];
const FLOOR = 20;

// ---- Del mapa a las celdas ----

/** Pasa puntos de la ventana (0–1) a la pared enderezada (0–1), donde se dibuja el juego. */
export function wallMapper(map: SpaceMap): (p: Point) => Point {
  const wall = map.superficies.find((s) => s.id === 'pared');
  const m = wall ? homography(wall.esquinas as Quad, rectQuad(1, 1)) : null;
  return m ? (p) => applyHomography(m, p) : (p) => p;
}

/** Celdas que cubre un objeto (las líneas, las que cruza). */
export function objectCells(poly: readonly Point[]): { cx: number; cy: number }[] {
  const out: { cx: number; cy: number }[] = [];
  if (poly.length === 2) {
    const [a, b] = poly as [Point, Point];
    const n = Math.ceil(Math.max(Math.abs(b.x - a.x) * COLS, Math.abs(b.y - a.y) * ROWS) * 2) + 1;
    const seen = new Set<string>();
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const cx = Math.floor((a.x + (b.x - a.x) * u) * COLS), cy = Math.floor((a.y + (b.y - a.y) * u) * ROWS);
      if (!seen.has(`${cx},${cy}`)) {
        seen.add(`${cx},${cy}`);
        out.push({ cx, cy });
      }
    }
    return out;
  }
  // Una celda entra si el objeto la cubre en algún punto de una cuadrícula de 3 × 3 (así una repisa
  // finita, más delgada que una celda, igual queda entera).
  for (let cy = 0; cy < ROWS; cy++)
    for (let cx = 0; cx < COLS; cx++) {
      let hit = false;
      for (let j = 0; j < 3 && !hit; j++) for (let i = 0; i < 3 && !hit; i++) hit = insidePolygon({ x: (cx + (i + 0.5) / 3) / COLS, y: (cy + (j + 0.5) / 3) / ROWS }, poly);
      if (hit) out.push({ cx, cy });
    }
  // Objetos chicos (menos de una celda): al menos la del centro.
  if (!out.length && poly.length) {
    const c = poly.reduce((s, p) => ({ x: s.x + p.x / poly.length, y: s.y + p.y / poly.length }), { x: 0, y: 0 });
    out.push({ cx: Math.floor(c.x * COLS), cy: Math.floor(c.y * ROWS) });
  }
  return out;
}

type Kind = 'plataforma' | 'muro' | 'peligro' | 'cristal' | null;
function kindOf(o: SpaceObject): Kind {
  if (o.rol === 'plataforma' || o.rol === 'muro' || o.rol === 'peligro') return o.rol;
  if (o.rol === 'rebote') return 'cristal';
  if (o.clase === 'cuadro' || o.clase === 'globo') return 'cristal';
  if (o.clase === 'pantalla') return 'peligro';
  if (o.clase === 'repisa') return 'plataforma';
  if (o.clase === 'mueble' || o.clase === 'mesa') return 'muro';
  return null;
}

export interface Anchors {
  /** Celdas fijas por la pared: '#' bloque, '^' peligro. */
  cells: Map<string, string>;
  crystals: { cx: number; cy: number }[];
  used: number;
}

const inside = (cx: number, cy: number) => cx >= 1 && cx <= COLS - 2 && cy >= 1 && cy < FLOOR;

export function anchorsFrom(map: SpaceMap): Anchors {
  const toWall = wallMapper(map);
  const cells = new Map<string, string>();
  const crystals: Anchors['crystals'] = [];
  let used = 0;
  for (const o of map.objetos) {
    if (o.superficie !== 'pared' && o.superficie !== null) continue; // las caras y la mesa: con el mundo plegado (R6)
    const kind = kindOf(o);
    if (!kind) continue;
    const cs = objectCells(o.poligono.map(toWall)).filter((c) => inside(c.cx, c.cy));
    if (!cs.length) continue;
    used++;
    if (kind === 'plataforma') {
      // Se para sobre el borde de arriba: una fila por cada columna.
      const top = new Map<number, number>();
      for (const c of cs) top.set(c.cx, Math.min(top.get(c.cx) ?? 99, c.cy));
      for (const [cx, cy] of top) cells.set(`${cx},${cy}`, '#');
    } else if (kind === 'muro') {
      for (const c of cs) cells.set(`${c.cx},${c.cy}`, '#');
    } else if (kind === 'peligro') {
      for (const c of cs) if (!cells.has(`${c.cx},${c.cy}`)) cells.set(`${c.cx},${c.cy}`, '^');
    } else {
      const cx = Math.round(cs.reduce((s, c) => s + c.cx, 0) / cs.length), cy = Math.round(cs.reduce((s, c) => s + c.cy, 0) / cs.length);
      crystals.push({ cx, cy });
    }
  }
  return { cells, crystals, used };
}

// ---- Alcanzabilidad ----

export interface Surface {
  y: number;
  x0: number;
  x1: number;
}

const solid = (g: Grid, x: number, y: number) => (g[y]?.[x] ?? '#') === '#';
const free = (g: Grid, x: number, y: number) => {
  const c = g[y]?.[x];
  return c !== undefined && c !== '#' && c !== '^';
};

/** Tramos donde se puede estar parado: bloque con aire encima. */
export function surfaces(g: Grid, floor = FLOOR): Surface[] {
  const out: Surface[] = [];
  for (let y = 1; y <= floor; y++) {
    let x0 = -1;
    for (let x = 0; x <= COLS; x++) {
      const ok = x < COLS && solid(g, x, y) && free(g, x, y - 1) && x > 0 && x < COLS - 1;
      if (ok && x0 < 0) x0 = x;
      if (!ok && x0 >= 0) {
        out.push({ y, x0, x1: x - 1 });
        x0 = -1;
      }
    }
  }
  return out;
}

const gapBetween = (a: Surface, b: Surface) => Math.max(0, b.x0 - a.x1 - 1, a.x0 - b.x1 - 1);

/** ¿Se pasa de a a b? Subiendo, con el doble salto; bajando o al mismo nivel, corriendo y saltando. */
export function canReach(a: Surface, b: Surface): boolean {
  const rise = a.y - b.y;
  const gap = gapBetween(a, b);
  // Subidas altas: hace falta una columna libre al lado para pasar (si se tocan en la esquina,
  // la cabeza choca con el escalón de arriba).
  if (rise >= 3) return rise <= REACH.rise && gap >= 1 && gap <= REACH.sideAtRise(rise);
  if (rise > 0) return gap <= REACH.sideAtRise(rise);
  return gap <= REACH.sideFlat + Math.min(4, Math.floor(-rise / 2));
}
