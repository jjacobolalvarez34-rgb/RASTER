// Generador de RISCO (R3, D-034): arma la subida desde el mapa del espacio (D-033).
//
//   generar(mapa, semilla) → salas
//
// Lo que hay en la pared manda: cada objeto trazado entra a todas las salas según el papel que le
// dio el operador (D-023): plataforma → repisa donde se para (su borde de arriba), muro → bloque,
// peligro → pinchos, rebote → cristal. Si es decorativo, cuenta la clase: un cuadro o un globo
// guardan un cristal; una pantalla es peligro; puertas, ventanas y plantas quedan libres.
// Después el generador pone el inicio, la salida y los escalones que falten para que la subida se
// pueda hacer, comprobándolo con un grafo de alcanzabilidad hecho con las medidas del salto.
// Determinista: el mismo mapa y la misma semilla dan las mismas salas.
// Si la pared no tiene objetos que jueguen, se usan las salas de respaldo (levels.ts).

import { applyHomography, homography, insidePolygon, rectQuad, type Point, type Quad, type SpaceMap, type SpaceObject } from '@raster/shared';
import { buildRoom, type RoomData } from './game.ts';
import { BETA_ROOMS, COLS, ROWS } from './levels.ts';

export interface GenResult {
  rooms: readonly RoomData[];
  seed: number;
  /** 'mapa': hecho con la pared; 'respaldo': la pared no tiene objetos que jueguen. */
  source: 'mapa' | 'respaldo';
  /** Cuántos objetos de la pared entraron al nivel. */
  used: number;
}

/** Medidas del salto en bloques (con margen: si el grafo dice que se llega, se llega). */
export const REACH = {
  /** Subida máxima con doble salto, y cuánto se puede avanzar de lado mientras. */
  rise: 4,
  sideAtRise: (rise: number) => (rise <= 1 ? 5 : rise <= 2 ? 4 : 2),
  /** Bajando o al mismo nivel. */
  sideFlat: 5,
  /** Desde qué fila se alcanza a salir por el techo. */
  exitRow: 4,
} as const;

type Grid = string[][];
const FLOOR = 20;

function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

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
export function surfaces(g: Grid): Surface[] {
  const out: Surface[] = [];
  for (let y = 1; y <= FLOOR; y++) {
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

/** Tramos alcanzables desde el que tiene la celda (x, y) de inicio. */
export function reachable(all: Surface[], startX: number, startY: number): Surface[] {
  const start = all.find((s) => s.y === startY && s.x0 <= startX && startX <= s.x1);
  if (!start) return [];
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length) {
    const a = queue.shift()!;
    for (const b of all) if (!seen.has(b) && canReach(a, b)) {
      seen.add(b);
      queue.push(b);
    }
  }
  return [...seen];
}

// ---- Armar una sala ----

function baseGrid(exit: [number, number] | null): Grid {
  const g: Grid = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => (x === 0 || x === COLS - 1 || y === 0 || y >= FLOOR ? '#' : '.')));
  if (exit) for (let x = exit[0]; x <= exit[1]; x++) g[0]![x] = '.';
  return g;
}

/** ¿Cabe un escalón aquí sin tocar nada? Con aire alrededor para saltar y tres filas libres debajo:
 *  si quedara justo encima de otro, la cabeza chocaría al subir. */
function fits(g: Grid, x0: number, x1: number, y: number): boolean {
  if (x0 < 1 || x1 > COLS - 2 || y < 3 || y > FLOOR - 3) return false;
  for (let yy = Math.max(1, y - 3); yy <= y + 3; yy++) for (let xx = x0 - 1; xx <= x1 + 1; xx++) if (!free(g, xx, yy)) return false;
  return true;
}

function makeRoom(name: string, anchors: Anchors, seed: number, last: boolean): RoomData | null {
  const r = rng(seed);
  const pick = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)]!;
  // El inicio, abajo a un lado; si ese lado está ocupado por algo de la pared, al otro.
  const clearAt = (x: number) => {
    for (let xx = x - 2; xx <= x + 2; xx++) for (let y = FLOOR - 3; y < FLOOR; y++) if (anchors.cells.has(`${xx},${y}`)) return false;
    return true;
  };
  let left = r() < 0.5;
  if (!clearAt(left ? 3 : COLS - 4)) left = !left;
  const spawnX = left ? 3 : COLS - 4;
  const exitC = left ? 22 + Math.floor(r() * 12) : 6 + Math.floor(r() * 12);
  const exit: [number, number] | null = last ? null : [exitC - 2, exitC + 1];
  const g = baseGrid(exit);
  for (const [k, ch] of anchors.cells) {
    const [x, y] = k.split(',').map(Number) as [number, number];
    g[y]![x] = ch;
  }
  // Que la salida no quede tapada: el hueco del techo y la fila de abajo, libres.
  if (exit) for (let x = exit[0]; x <= exit[1]; x++) if (g[1]![x] !== '.') return null;
  // Inicio: el piso a su alrededor, limpio.
  for (let x = spawnX - 2; x <= spawnX + 2; x++) {
    g[FLOOR]![x] = '#';
    for (let y = FLOOR - 3; y < FLOOR; y++) if (g[y]![x] !== '.') return null;
  }
  // Pinchos en el piso, lejos del inicio.
  const patches = Math.floor(r() * 3);
  for (let i = 0; i < patches; i++) {
    const w = 2 + Math.floor(r() * 3), x0 = 2 + Math.floor(r() * (COLS - 6 - w));
    if (Math.abs(x0 + w / 2 - spawnX) < 7) continue;
    for (let x = x0; x < x0 + w; x++) if (free(g, x, FLOOR - 1)) g[FLOOR]![x] = '^';
  }

  // Escalones hasta que se pueda salir (o llegar arriba, en la última sala).
  const goalOk = (reach: Surface[]) =>
    exit ? reach.some((s) => s.y <= REACH.exitRow && gapBetween(s, { y: 0, x0: exit[0], x1: exit[1] }) <= 2) : reach.some((s) => s.y <= REACH.exitRow + 1);
  const target = exit ? { x: exitC, y: 0 } : { x: left ? COLS - 8 : 8, y: 2 };
  let reach = reachable(surfaces(g), spawnX, FLOOR);
  for (let step = 0; step < 160 && !goalOk(reach); step++) {
    // Desde el tramo alcanzado más cerca de la meta, un escalón hacia ella.
    const sorted = [...reach].sort((a, b) => dist(a, target) - dist(b, target));
    const from = r() < 0.75 ? sorted[0]! : pick(sorted);
    let placed = false;
    for (let t = 0; t < 40 && !placed; t++) {
      const len = 3 + Math.floor(r() * 3);
      const rise = 2 + Math.floor(r() * 3);
      const y = from.y - rise;
      const toward = Math.sign(target.x - (from.x0 + from.x1) / 2) || (r() < 0.5 ? -1 : 1);
      // Casi siempre hacia la meta; a veces al revés (en un pasillo angosto hay que zigzaguear).
      const dir = r() < 0.7 ? toward : -toward;
      const gap = rise >= 3 ? 1 + Math.floor(r() * REACH.sideAtRise(rise)) : Math.floor(r() * (REACH.sideAtRise(rise) + 1));
      const x0 = dir > 0 ? from.x1 + 1 + gap : from.x0 - 1 - gap - len + 1;
      const over = rise <= 2 && r() < 0.25 ? Math.max(1, Math.min(COLS - 1 - len, from.x0 + Math.floor(r() * (from.x1 - from.x0 + 1)) - 1)) : x0;
      if (fits(g, over, over + len - 1, y) && canReach(from, { y, x0: over, x1: over + len - 1 })) {
        for (let x = over; x < over + len; x++) g[y]![x] = '#';
        placed = true;
      }
    }
    reach = reachable(surfaces(g), spawnX, FLOOR);
  }
  if (!goalOk(reach)) return null;

  // Objetos: fragmentos sobre tramos alcanzados, cristales de la pared, bandera en la última.
  const items: Grid = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => '.'));
  for (const c of anchors.crystals) if (free(g, c.cx, c.cy)) items[c.cy]![c.cx] = '*';
  const spots = reach.filter((s) => !(s.y === FLOOR && s.x0 <= spawnX && spawnX <= s.x1));
  for (let i = 0; i < 3 && spots.length; i++) {
    const s = pick(spots);
    const x = s.x0 + Math.floor(r() * (s.x1 - s.x0 + 1)), y = s.y - 1 - Math.floor(r() * 2);
    if (free(g, x, y) && items[y]![x] === '.') items[y]![x] = 'o';
  }
  if (last) {
    const top = reach.reduce((a, b) => (b.y < a.y ? b : a));
    const fx = Math.floor((top.x0 + top.x1) / 2);
    items[top.y - 1]![fx] = 'F';
  }
  g[FLOOR - 1]![spawnX] = 'P';
  return buildRoom(name, g.map((row) => row.join('')), items.map((row) => row.join('')));
}

const dist = (s: Surface, t: { x: number; y: number }) => {
  const cx = Math.max(s.x0, Math.min(s.x1, t.x));
  return Math.abs(cx - t.x) * 0.6 + Math.abs(s.y - t.y);
};

const NAMES = ['La pared', 'Más arriba', 'Casi', 'El borde', 'La cumbre'];

/** Arma la subida desde el mapa del espacio. Sin objetos que jueguen, las salas de respaldo. */
export function generate(map: SpaceMap | null, seed: number, count = 3): GenResult {
  const anchors = map ? anchorsFrom(map) : null;
  if (!anchors || anchors.used === 0) return { rooms: BETA_ROOMS, seed, source: 'respaldo', used: 0 };
  const rooms: RoomData[] = [];
  for (let i = 0; i < count; i++) {
    const last = i === count - 1;
    let room: RoomData | null = null;
    // Si con esta semilla no sale, se prueban otras (siempre las mismas: determinista).
    for (let k = 0; k < 80 && !room; k++) room = makeRoom(last ? 'La cumbre' : NAMES[i]!, anchors, seed * 7919 + i * 104729 + k * 31337, last);
    if (!room) return { rooms: BETA_ROOMS, seed, source: 'respaldo', used: anchors.used };
    rooms.push(room);
  }
  return { rooms, seed, source: 'mapa', used: anchors.used };
}
