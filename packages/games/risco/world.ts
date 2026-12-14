// RISCO, mundo abierto (D-066): nueve escenas en una cuadrícula de 3 × 3 que se conectan por los
// cuatro lados. En el medio de abajo está "Tu pared" (con lo que hay trazado en la pared real, y la
// caja del Objeto 3D como bloque); de ahí salen tres ramas, cada una con su bioma y su sello:
//
//        Azotea (neón)  ─  Avenida (neón)  ─  Cumbre (la puerta de los sellos y la bandera)
//                              ↑ corriente     ↓ alcantarilla
//        Copa (selva)   ─  El pozo (agua)  ─  El horno (brasa)
//            ↕ enredadera      ↕ enredadera      ↑ corriente de calor
//        Espesura (selva) ─ Tu pared (inicio) ─ La fragua (brasa)
//
// Se pasa de una escena a la vecina saliendo por su borde (por los lados, por un hueco del techo o
// del piso), con el mismo impulso. Al morir se reaparece en el último piso seguro que se pisó.
// Puro, sin DOM: lo usan el juego, las pruebas y el comprobador.

import { anchorsFrom, wallMapper } from './generate.ts';
import { buildRoom, CRYSTAL_BACK, touchesCell, type Cell, type RoomData, type RunEvent } from './game.ts';
import { COLS, ROWS } from './levels.ts';
import { BODY_H, BODY_W, cellAt, CONFIG, createBody, DT, isHazard, isSolid, step, TILE, type Body, type Input } from './physics.ts';
import { insidePolygon, type Point, type SpaceMap } from '@raster/shared';

export type Biome = 'noche' | 'selva' | 'brasa' | 'neon';
export const BIOME_NAME: Record<Biome, string> = { noche: 'Noche', selva: 'Selva', brasa: 'Brasa', neon: 'Neón' };

export interface Scene {
  id: string;
  name: string;
  biome: Biome;
  wx: number;
  wy: number;
  data: RoomData;
  seals: Cell[];
}

export interface World {
  scenes: Scene[];
  /** Escena donde se empieza. */
  start: number;
  /** Sellos que abren la puerta de la cumbre. */
  sealsNeeded: number;
  /** Cuántos objetos de la pared real entraron a "Tu pared". */
  used: number;
}

export const WORLD_W = 3;
export const WORLD_H = 3;
const VW = COLS * TILE;
const VH = ROWS * TILE;

/** Índice de la escena en (wx, wy), o -1 si no hay. */
export function sceneAt(w: World, wx: number, wy: number): number {
  return w.scenes.findIndex((s) => s.wx === wx && s.wy === wy);
}

// ---- Las escenas ----

type Put = (x: number, y: number, ch: string) => void;
type Fill = (x0: number, y0: number, x1: number, y1: number, ch: string) => void;
interface Exits {
  left?: boolean;
  right?: boolean;
  /** Huecos en el techo (columnas de x0 a x1) y lo que hay en ellos ('.', 'H' enredadera, '!' corriente). */
  up?: [number, number, string][];
  down?: [number, number, string][];
}

/** Las salidas de los lados van en las filas 17 a 19, sobre el piso. */
const SIDE: [number, number] = [17, 19];
const FLOOR = 20;

interface SceneDef {
  id: string;
  name: string;
  biome: Biome;
  wx: number;
  wy: number;
  exits: Exits;
  draw: (fill: Fill, put: Put) => void;
}

const DEFS: SceneDef[] = [
  {
    id: 'pared',
    name: 'Tu pared',
    biome: 'noche',
    wx: 1,
    wy: 2,
    exits: { left: true, right: true, up: [[19, 20, 'H']] },
    draw(fill, put) {
      fill(19, 0, 20, FLOOR - 1, 'H');
      fill(9, 11, 13, 11, '#');
      put(11, 10, 'o');
      fill(26, 7, 30, 7, '#');
      put(28, 6, 'o');
      put(6, FLOOR - 1, 'P');
    },
  },
  {
    id: 'espesura',
    name: 'La espesura',
    biome: 'selva',
    wx: 0,
    wy: 2,
    exits: { right: true, up: [[4, 5, 'H']] },
    draw(fill, put) {
      fill(4, 0, 5, FLOOR - 1, 'H');
      fill(14, FLOOR, 25, FLOOR, '^');
      fill(19, FLOOR - 1, 20, FLOOR - 1, 'b');
      fill(15, 13, 21, 13, '#');
      put(18, 12, 'o');
      put(17, 15, 'o');
      fill(28, 15, 32, 15, '#');
      fill(30, 8, 30, 14, 'H');
      put(30, 7, 'o');
      fill(8, 9, 11, 9, '#');
      put(34, FLOOR - 1, 'P');
    },
  },
  {
    id: 'copa',
    name: 'La copa',
    biome: 'selva',
    wx: 0,
    wy: 1,
    exits: { right: true, down: [[4, 5, 'H']] },
    draw(fill, put) {
      fill(4, 11, 5, ROWS - 1, 'H');
      fill(6, 11, 11, 11, '#');
      put(10, 10, 'b');
      put(8, 10, 'o');
      fill(14, 4, 20, 4, '#');
      put(17, 3, 'S');
      fill(22, 5, 22, 12, 'H');
      fill(28, 12, 33, 12, '#');
      put(30, 11, 'o');
      put(25, FLOOR - 1, 'b');
      put(34, FLOOR - 1, 'P');
    },
  },
  {
    id: 'pozo',
    name: 'El pozo',
    biome: 'noche',
    wx: 1,
    wy: 1,
    exits: { left: true, right: true, up: [[9, 10, '!'], [30, 31, '.']], down: [[19, 20, 'H']] },
    draw(fill, put) {
      fill(19, 12, 20, ROWS - 1, 'H');
      fill(9, 0, 10, 9, '!');
      fill(7, 10, 12, 10, '#');
      fill(13, 15, 16, 15, '#');
      fill(1, 15, 4, 15, '#');
      put(3, 14, 'o');
      put(10, 4, 'o');
      // La pileta: se cae en ella desde la alcantarilla de la avenida.
      fill(25, 15, 25, FLOOR - 1, '#');
      fill(36, 15, 36, FLOOR - 1, '#');
      fill(26, 16, 35, FLOOR - 1, '~');
      put(30, 18, 'o');
      put(23, FLOOR - 1, 'P');
    },
  },
  {
    id: 'avenida',
    name: 'La avenida',
    biome: 'neon',
    wx: 1,
    wy: 0,
    exits: { left: true, right: true, down: [[9, 10, '!'], [30, 31, '.']] },
    draw(fill, put) {
      fill(9, 14, 10, ROWS - 1, '!');
      fill(11, 14, 15, 14, '#');
      fill(20, 11, 25, 11, '#');
      fill(22, 2, 23, 10, '!');
      put(23, 2, 'o');
      fill(26, 4, 30, 4, '#');
      fill(33, FLOOR, 35, FLOOR, '^');
      put(34, 16, 'o');
      put(4, FLOOR - 1, 'P');
    },
  },
  {
    id: 'azotea',
    name: 'La azotea',
    biome: 'neon',
    wx: 0,
    wy: 0,
    exits: { right: true },
    draw(fill, put) {
      fill(8, FLOOR, 26, FLOOR, '^');
      put(30, FLOOR - 1, 'b');
      fill(14, 13, 28, 13, '#');
      fill(16, 2, 17, 12, '!');
      fill(9, 6, 12, 6, '#');
      put(10, 5, 'o');
      fill(2, 4, 7, 4, '#');
      put(4, 3, 'S');
      put(24, 12, 'o');
      put(35, FLOOR - 1, 'P');
    },
  },
  {
    id: 'cumbre',
    name: 'La cumbre',
    biome: 'noche',
    wx: 2,
    wy: 0,
    exits: { left: true },
    draw(fill, put) {
      fill(8, 1, 8, FLOOR - 1, 'G');
      fill(12, 16, 16, 16, '#');
      put(14, 15, 'o');
      fill(18, 13, 22, 13, '#');
      fill(25, 10, 29, 10, '#');
      put(23, 7, '*');
      fill(31, 7, 36, 7, '#');
      put(34, 6, 'F');
      put(3, FLOOR - 1, 'P');
    },
  },
  {
    id: 'fragua',
    name: 'La fragua',
    biome: 'brasa',
    wx: 2,
    wy: 2,
    exits: { left: true, up: [[34, 35, '!']] },
    draw(fill, put) {
      fill(10, FLOOR, 28, FLOOR, '=');
      fill(14, 17, 15, FLOOR, '#');
      fill(21, 16, 22, FLOOR, '#');
      fill(27, 17, 28, FLOOR, '#');
      fill(18, 12, 18, FLOOR - 1, 'f');
      fill(24, 11, 24, FLOOR - 1, 'f');
      put(18, 9, 'o');
      fill(32, 13, 37, 13, '#');
      fill(34, 0, 35, 12, '!');
      put(36, FLOOR - 1, 'o');
      put(4, FLOOR - 1, 'P');
    },
  },
  {
    id: 'horno',
    name: 'El horno',
    biome: 'brasa',
    wx: 2,
    wy: 1,
    exits: { left: true, down: [[34, 35, '!']] },
    draw(fill, put) {
      fill(34, 14, 35, ROWS - 1, '!');
      fill(28, 14, 33, 14, '#');
      fill(12, FLOOR, 27, FLOOR, '=');
      fill(26, 6, 26, FLOOR - 1, 'f');
      fill(20, 13, 23, 13, '#');
      put(22, 12, 'o');
      fill(14, 14, 17, 14, '#');
      fill(8, 16, 10, 16, '#');
      fill(3, 12, 6, 12, '#');
      put(2, 11, 'o');
      fill(8, 8, 10, 8, '#');
      fill(4, 5, 9, 5, '#');
      put(6, 4, 'S');
      put(5, FLOOR - 1, 'P');
    },
  },
];

function buildScene(def: SceneDef, hasNeighbor: (dx: number, dy: number) => boolean): { rows: string[]; items: string[] } {
  const g: string[][] = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => (x === 0 || x === COLS - 1 || y === 0 || y >= FLOOR ? '#' : '.')));
  const e = def.exits;
  if (e.left && hasNeighbor(-1, 0)) for (let y = SIDE[0]; y <= SIDE[1]; y++) g[y]![0] = '.';
  if (e.right && hasNeighbor(1, 0)) for (let y = SIDE[0]; y <= SIDE[1]; y++) g[y]![COLS - 1] = '.';
  if (hasNeighbor(0, -1)) for (const [x0, x1, ch] of e.up ?? []) for (let x = x0; x <= x1; x++) g[0]![x] = ch;
  if (hasNeighbor(0, 1)) for (const [x0, x1, ch] of e.down ?? []) for (let x = x0; x <= x1; x++) for (let y = FLOOR; y < ROWS; y++) g[y]![x] = ch;
  const items: string[][] = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => '.'));
  def.draw(
    (x0, y0, x1, y1, ch) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y]![x] = ch;
    },
    (x, y, ch) => {
      // Fragmento, cristal, bandera y sello van en la capa de objetos (encima de lo que haya); lo demás es celda.
      if ('o*FS'.includes(ch)) items[y]![x] = ch;
      else g[y]![x] = ch;
    },
  );
  return { rows: g.map((r) => r.join('')), items: items.map((r) => r.join('')) };
}

/** Celdas de "Tu pared" que la pared real no puede tapar: el pasillo del piso y la enredadera. */
const protectedCell = (cx: number, cy: number) => cy >= 15 || (cx >= 17 && cx <= 22) || cy < 1 || cx < 1 || cx > COLS - 2;

/** Celdas que cubre un polígono de la pared enderezada (0–1). */
function polyCells(poly: readonly Point[]): Cell[] {
  const out: Cell[] = [];
  for (let cy = 0; cy < ROWS; cy++)
    for (let cx = 0; cx < COLS; cx++) {
      let hit = false;
      for (let j = 0; j < 3 && !hit; j++) for (let i = 0; i < 3 && !hit; i++) hit = insidePolygon({ x: (cx + (i + 0.5) / 3) / COLS, y: (cy + (j + 0.5) / 3) / ROWS }, poly);
      if (hit) out.push({ cx, cy });
    }
  return out;
}

/** Envoltura convexa (las 8 esquinas de una caja vistas desde el proyector dan su silueta). */
function hull(ps: readonly Point[]): Point[] {
  const p = [...ps].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Point[] = [], upper: Point[] = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower.at(-2)!, lower.at(-1)!, q) <= 0) lower.pop();
    lower.push(q);
  }
  for (const q of [...p].reverse()) {
    while (upper.length >= 2 && cross(upper.at(-2)!, upper.at(-1)!, q) <= 0) upper.pop();
    upper.push(q);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/**
 * Lo de la pared real en "Tu pared": los objetos trazados (como en el generador) y cada caja del
 * Objeto 3D como un bloque con su silueta. Nunca tapa el pasillo del piso ni la enredadera, así la
 * escena siempre se puede cruzar. Sobre cada bloque nuevo, un fragmento.
 */
function addRealThings(rows: string[], items: string[], map: SpaceMap): number {
  const g = rows.map((r) => [...r]);
  const it = items.map((r) => [...r]);
  const free = (cx: number, cy: number) => !protectedCell(cx, cy) && g[cy]![cx] === '.' && it[cy]![cx] === '.';
  const a = anchorsFrom(map);
  let used = a.used;
  const placed: Cell[] = [];
  for (const [k, ch] of a.cells) {
    const [cx, cy] = k.split(',').map(Number) as [number, number];
    if (!free(cx, cy)) continue;
    g[cy]![cx] = ch;
    if (ch === '#') placed.push({ cx, cy });
  }
  for (const c of a.crystals) if (free(c.cx, c.cy)) it[c.cy]![c.cx] = '*';
  const groups: Cell[][] = [placed];
  const toWall = wallMapper(map);
  for (const s of map.solidos ?? []) {
    const cells = polyCells(hull(s.esquinas.map(toWall))).filter((c) => free(c.cx, c.cy));
    if (!cells.length) continue;
    used++;
    for (const c of cells) g[c.cy]![c.cx] = '#';
    groups.push(cells);
  }
  // Un fragmento sobre lo más alto de cada caja (y uno sobre lo trazado): premio por subirse.
  for (const cells of groups) {
    const top = cells.filter((c) => g[c.cy - 1]?.[c.cx] === '.').sort((p, q) => p.cy - q.cy || p.cx - q.cx);
    if (!top.length) continue;
    const row = top.filter((c) => c.cy === top[0]!.cy);
    const c = row[row.length >> 1]!;
    if (c.cy - 1 >= 1 && free(c.cx, c.cy - 1)) it[c.cy - 1]![c.cx] = 'o';
  }
  rows.splice(0, rows.length, ...g.map((r) => r.join('')));
  items.splice(0, items.length, ...it.map((r) => r.join('')));
  return used;
}

/** Arma el mundo. Con el mapa del espacio, "Tu pared" lleva lo que hay en la pared real. */
export function buildWorld(map: SpaceMap | null = null): World {
  const has = (wx: number, wy: number) => DEFS.some((d) => d.wx === wx && d.wy === wy);
  let used = 0;
  const scenes = DEFS.map((def): Scene => {
    // Solo se abre un borde si la escena vecina también tiene esa salida (así nunca se sale a la nada).
    const neighbor = (dx: number, dy: number) => {
      const n = DEFS.find((d) => d.wx === def.wx + dx && d.wy === def.wy + dy);
      if (!n || !has(def.wx + dx, def.wy + dy)) return false;
      if (dx === -1) return !!n.exits.right;
      if (dx === 1) return !!n.exits.left;
      if (dy === -1) return !!n.exits.down?.length;
      return !!n.exits.up?.length;
    };
    const { rows, items } = buildScene(def, neighbor);
    if (def.id === 'pared' && map) used = addRealThings(rows, items, map);
    // Los sellos van aparte: buildRoom no los conoce.
    const seals: Cell[] = [];
    const its = items.map((r, cy) => [...r].map((ch, cx) => (ch === 'S' ? (seals.push({ cx, cy }), '.') : ch)).join(''));
    const data = buildRoom(def.name, rows, its);
    data.room.open = { left: neighbor(-1, 0), right: neighbor(1, 0), up: neighbor(0, -1), down: neighbor(0, 1) };
    return { id: def.id, name: def.name, biome: def.biome, wx: def.wx, wy: def.wy, data, seals };
  });
  return { scenes, start: scenes.findIndex((s) => s.id === 'pared'), sealsNeeded: scenes.reduce((n, s) => n + s.seals.length, 0), used };
}

// ---- Hacia dónde va el fondo: la profundidad de la vista 2.5D ----

/**
 * Hacia dónde se ve el fondo de las cosas, en píxeles del juego (el largo es el de la vista 2.5D).
 * Si hay una caja del Objeto 3D, sale de ella: de su esquina de adelante arriba a la de atrás, ya
 * en la pared enderezada. Así los bloques dibujados tienen la misma perspectiva que la caja real.
 */
export function worldDepth(map: SpaceMap | null, length = 10): { x: number; y: number; fromBox: boolean } {
  const fallback = { x: length * 0.62, y: -length * 0.78, fromBox: false };
  const s = map?.solidos?.[0];
  if (!map || !s || s.esquinas.length < 8) return fallback;
  const toWall = wallMapper(map);
  // Promedio de las 4 aristas que van de adelante hacia atrás (esquina i → i + 4).
  let dx = 0, dy = 0;
  for (let i = 0; i < 4; i++) {
    const a = toWall(s.esquinas[i]!), b = toWall(s.esquinas[i + 4]!);
    dx += (b.x - a.x) * VW;
    dy += (b.y - a.y) * VH;
  }
  const len = Math.hypot(dx, dy);
  if (!(len > 0.5)) return fallback;
  return { x: (dx / len) * length, y: (dy / len) * length, fromBox: true };
}

// ---- La partida ----

export type WorldEvent = RunEvent | 'seal' | 'gate' | 'scene';

export interface WorldRun {
  scene: number;
  body: Body;
  /** Fragmentos tomados: "escena:x:y". */
  got: Set<string>;
  /** Sellos tomados: id de la escena. */
  seals: Set<string>;
  crystalT: number[];
  deaths: number;
  time: number;
  finished: boolean;
  gateOpen: boolean;
  /** Escenas por las que ya pasó (para el mapa). */
  visited: Set<number>;
  /** Último piso seguro, para reaparecer. */
  safe: { scene: number; x: number; y: number };
  /** Hacia dónde fue el último paso de escena (para la animación). */
  moved: { dx: number; dy: number } | null;
  events: WorldEvent[];
}

export const worldFragmentKey = (scene: Scene, c: Cell) => `${scene.id}:${c.cx}:${c.cy}`;
export const worldFragments = (w: World) => w.scenes.reduce((n, s) => n + s.data.fragments.length, 0);

export function newWorldRun(w: World): WorldRun {
  const sc = w.scenes[w.start]!;
  const body = createBody(sc.data.room);
  return {
    scene: w.start,
    body,
    got: new Set(),
    seals: new Set(),
    crystalT: sc.data.crystals.map(() => 0),
    deaths: 0,
    time: 0,
    finished: false,
    gateOpen: false,
    visited: new Set([w.start]),
    safe: { scene: w.start, x: body.x, y: body.y },
    moved: null,
    events: [],
  };
}

/** Chorros de fuego: cada columna se prende un rato y se apaga, con su propio tiempo. */
export const FIRE_PERIOD = 2.4;
export const FIRE_ON = 1.0;
export function fireOn(time: number, cx: number): boolean {
  const ph = (((time + (cx % 5) * 0.55) % FIRE_PERIOD) + FIRE_PERIOD) % FIRE_PERIOD;
  return ph < FIRE_ON;
}

function touchesFire(sc: Scene, b: Body, time: number): boolean {
  const room = sc.data.room;
  const x0 = Math.floor((b.x - BODY_W / 2 + 2) / TILE), x1 = Math.floor((b.x + BODY_W / 2 - 3) / TILE);
  const y0 = Math.floor((b.y - BODY_H + 2) / TILE), y1 = Math.floor((b.y - 3) / TILE);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) if (cellAt(room, cx, cy) === 'f' && fireOn(time, cx)) return true;
  return false;
}

/** ¿Se puede reaparecer aquí? Piso firme bajo los dos pies, sin hongos ni peligros cerca. */
function safeGround(sc: Scene, b: Body): boolean {
  const room = sc.data.room;
  const fy = Math.floor(b.y / TILE);
  const fx0 = Math.floor((b.x - BODY_W / 2) / TILE), fx1 = Math.floor((b.x + BODY_W / 2 - 1) / TILE);
  if (b.x < TILE || b.x > VW - TILE) return false;
  for (let cx = fx0; cx <= fx1; cx++) {
    const ch = cellAt(room, cx, fy);
    if (ch !== '#') return false;
  }
  for (let cy = fy - 2; cy <= fy; cy++)
    for (let cx = fx0 - 1; cx <= fx1 + 1; cx++) {
      const ch = cellAt(room, cx, cy);
      if (isHazard(ch) || ch === 'f' || ch === 'b' || ch === 'G' || ch === '!') return false;
    }
  return true;
}

/** Abre la puerta de la cumbre: las celdas 'G' pasan a ser aire. */
export function openGate(w: World): void {
  for (const s of w.scenes) s.data.room.cells = s.data.room.cells.map((r) => r.replaceAll('G', '.'));
}

/** Un paso de 1/60 s. */
export function tickWorld(w: World, run: WorldRun, inp: Input): WorldEvent[] {
  const ev: WorldEvent[] = [];
  run.events = ev;
  run.moved = null;
  if (run.finished) return ev;
  const b = run.body;
  // Por reaparecer: en el último piso seguro, aunque sea en otra escena.
  if (b.dead > 0 && b.dead <= DT + 1e-9) {
    if (run.safe.scene !== run.scene) {
      run.scene = run.safe.scene;
      run.crystalT = w.scenes[run.scene]!.data.crystals.map(() => 0);
      ev.push('scene');
    }
    w.scenes[run.scene]!.data.room.spawn = { x: run.safe.x, y: run.safe.y };
  }
  const sc = w.scenes[run.scene]!;
  const data = sc.data;
  step(data.room, b, inp);
  ev.push(...b.events);
  run.time += DT;
  if (b.events.includes('die')) run.deaths++;
  for (let i = 0; i < run.crystalT.length; i++) run.crystalT[i] = Math.max(0, run.crystalT[i]! - DT);
  if (b.dead > 0) return ev;
  if (touchesFire(sc, b, run.time)) {
    b.dead = CONFIG.respawn;
    b.events.push('die');
    ev.push('die');
    run.deaths++;
    return ev;
  }

  for (const c of data.fragments) {
    const key = worldFragmentKey(sc, c);
    if (!run.got.has(key) && touchesCell(b, c)) {
      run.got.add(key);
      ev.push('fragment');
    }
  }
  for (const c of sc.seals) {
    if (run.seals.has(sc.id) || !touchesCell(b, c)) continue;
    run.seals.add(sc.id);
    ev.push('seal');
    if (run.seals.size >= w.sealsNeeded && !run.gateOpen) {
      run.gateOpen = true;
      openGate(w);
      ev.push('gate');
    }
  }
  data.crystals.forEach((c, i) => {
    if (run.crystalT[i]! > 0 || !touchesCell(b, c, 1)) return;
    if (b.dashes >= 1 && b.stamina >= CONFIG.stamina) return;
    b.dashes = 1;
    b.stamina = CONFIG.stamina;
    run.crystalT[i] = CRYSTAL_BACK;
    ev.push('crystal');
  });
  if (data.flag && touchesCell(b, data.flag)) {
    run.finished = true;
    ev.push('finish');
    return ev;
  }
  if (b.onGround && safeGround(sc, b)) run.safe = { scene: run.scene, x: b.x, y: b.y };

  // Paso a la escena vecina: por los lados con el centro del cuerpo, arriba y abajo con todo el cuerpo.
  const dx = b.x < 0 ? -1 : b.x >= VW ? 1 : 0;
  const dy = dx ? 0 : b.y < 0 ? -1 : b.y - BODY_H >= VH ? 1 : 0;
  if (dx || dy) {
    const n = sceneAt(w, sc.wx + dx, sc.wy + dy);
    if (n >= 0) {
      run.scene = n;
      b.x -= dx * VW;
      b.y -= dy * VH;
      run.crystalT = w.scenes[n]!.data.crystals.map(() => 0);
      run.visited.add(n);
      run.moved = { dx, dy };
      ev.push('room');
    }
  }
  return ev;
}

/** ¿Hay piso seguro en la escena para el respaldo? (lo usan las pruebas) */
export const isSafeSpot = (w: World, scene: number, b: Body) => safeGround(w.scenes[scene]!, b);
export { isSolid };
