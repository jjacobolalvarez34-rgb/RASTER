// RISCO, Subida (D-124): una sola torre continua que se sube con la cámara detrás, en vez de salas
// sueltas. Cuatro zonas, cada una con su bioma y lo suyo: Noche (bloques que se caen, muros para
// trepar), Selva (hongos y enredaderas), Brasa (fuego y corrientes de calor) y Neón (cristales).
// Desde abajo sube la marea y nunca se queda muy atrás.
//
// La torre se arma paso a paso: del escalón donde se está al siguiente hay una "jugada" (saltar,
// rebotar, trepar...). Cada jugada es un dibujo fijo que se prueba con la física de verdad
// (tower.test.ts), y su espacio queda reservado: nada de lo que se agrega después lo tapa. Por eso
// cualquier semilla se puede subir.

import type { SpaceMap } from '@raster/shared';
import { newRun, tickRun, touchesCell, type Cell, type RoomData, type RunEvent, type RunState } from './game.ts';
import { anchorsFrom, canReach, REACH, surfaces, type Surface } from './generate.ts';
import { COLS, ROWS } from './levels.ts';
import { BODY_H, BODY_W, CONFIG, DT, TILE, type Body, type Input, type Room } from './physics.ts';
import { safeGround, touchesFire, type Biome } from './world.ts';

export const ZONES: readonly { biome: Biome; name: string }[] = [
  { biome: 'noche', name: 'Los cimientos' },
  { biome: 'selva', name: 'La enredadera' },
  { biome: 'brasa', name: 'La chimenea' },
  { biome: 'neon', name: 'La antena' },
];
/** Tramos de una pantalla de alto; los dos primeros son la zona 1, y así. El último es la cumbre. */
export const CHUNKS = 9;
export const TOWER_ROWS = CHUNKS * ROWS;
/** Zona de una fila (0 abajo). */
export const zoneAt = (row: number): number => Math.min(ZONES.length - 1, Math.floor((TOWER_ROWS - 1 - row) / (ROWS * 2)));

export type StepKind = 'salto' | 'quebradizo' | 'muro' | 'pinchos' | 'resorte' | 'enredadera' | 'fuego' | 'corriente' | 'cristal';

/** Una jugada: qué celdas pone (desde la punta del escalón actual, hacia afuera y hacia arriba) y dónde queda el siguiente. */
export interface Template {
  kind: StepKind;
  /** [hacia afuera, hacia arriba, letra]. Hacia afuera 1 es la primera celda de aire junto al escalón. */
  cells: [number, number, string][];
  rise: number;
  /** Primera celda del escalón siguiente y su largo. */
  at: number;
  len: number;
  /** De qué está hecho. */
  floor: '#' | 'c';
}

const range = (a: number, b: number) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
const col = (at: number, y0: number, y1: number, ch: string): [number, number, string][] => range(y0, y1).map((y) => [at, y, ch]);

/** Todas las jugadas que puede usar la torre. La prueba las recorre una por una. */
export const TEMPLATES: readonly Template[] = [
  ...[1, 2, 3, 4].flatMap((rise) => range(rise >= 3 ? 1 : 0, Math.min(4, REACH.sideAtRise(rise))).flatMap((gap) => [3, 5].map((len): Template => ({ kind: 'salto', cells: [], rise, at: gap + 1, len, floor: '#' })))),
  ...[2, 3].flatMap((rise) => [2, 3].map((gap): Template => ({ kind: 'quebradizo', cells: [], rise, at: gap + 1, len: 3, floor: 'c' }))),
  ...[5, 6, 7].map((rise): Template => ({ kind: 'muro', cells: [...col(3, -1, rise - 1, '#'), ...col(4, -1, rise - 1, '#')], rise, at: 3, len: 2, floor: '#' })),
  ...[2, 3].flatMap((rise) => [2, 3].map((gap): Template => ({ kind: 'pinchos', cells: [[gap + 5, rise + 1, '^'], [gap + 6, rise + 1, '^']], rise, at: gap + 1, len: 6, floor: '#' }))),
  ...[5, 6].flatMap((rise) => [1, 2].map((gap): Template => ({ kind: 'resorte', cells: [[0, 1, 'b']], rise, at: gap + 1, len: 4, floor: '#' }))),
  ...[6, 7, 8, 9].map((rise): Template => ({ kind: 'enredadera', cells: col(2, 1, rise + 2, 'H'), rise, at: 4, len: 4, floor: '#' })),
  ...[2, 3].map((rise): Template => ({ kind: 'fuego', cells: col(2, 0, rise + 2, 'f'), rise, at: 4, len: 4, floor: '#' })),
  ...[7, 9, 11].map((rise): Template => ({ kind: 'corriente', cells: [...col(2, 0, rise + 1, '!'), ...col(3, 0, rise + 1, '!')], rise, at: 5, len: 4, floor: '#' })),
  ...[3, 4].flatMap((rise) => [6, 7].map((gap): Template => ({ kind: 'cristal', cells: [[Math.ceil(gap / 2), rise, '*']], rise, at: gap + 1, len: 4, floor: '#' }))),
];

/** Cuánto sale cada jugada en cada zona. */
const MIX: readonly Partial<Record<StepKind, number>>[] = [
  { salto: 5, quebradizo: 2, muro: 2, pinchos: 1 },
  { salto: 3, enredadera: 5, resorte: 3, quebradizo: 1, pinchos: 1 },
  { salto: 2, fuego: 4, corriente: 3, pinchos: 2, muro: 1 },
  { salto: 2, cristal: 4, resorte: 2, corriente: 1, fuego: 2, quebradizo: 2 },
];

export interface Tower {
  data: RoomData;
  seed: number;
  /** Los escalones del camino, de abajo hacia arriba, y con qué jugada se llega a cada uno. */
  path: { s: Surface; kind: StepKind | 'pared' | 'inicio'; refuge: boolean }[];
  /** Cuántos objetos de la pared real entraron. */
  used: number;
}

function rng(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

export function buildTower(map: SpaceMap | null, seed: number): Tower {
  const r = rng(seed);
  const H = TOWER_ROWS, floor = H - 3;
  const g: string[][] = Array.from({ length: H }, (_, y) => Array.from({ length: COLS }, (_, x) => (x === 0 || x === COLS - 1 || y >= floor ? '#' : '.')));
  const kept = g.map((row) => row.map(() => false));
  const anchors = map ? anchorsFrom(map) : null;
  const top0 = H - ROWS;
  const spawnX = r() < 0.5 ? 4 : COLS - 5;
  if (anchors)
    for (const [k, ch] of anchors.cells) {
      const [x, y] = k.split(',').map(Number) as [number, number];
      if (Math.abs(x - spawnX) > 2 || y < ROWS - 7) g[top0 + y]![x] = ch;
    }
  const items = new Map<string, string>();
  if (anchors) for (const c of anchors.crystals) if (g[top0 + c.cy]![c.cx] === '.') items.set(`${c.cx},${top0 + c.cy}`, '*');

  const clear = (x0: number, x1: number, y0: number, y1: number) => {
    if (x0 < 1 || x1 > COLS - 2 || y0 < 1) return false;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (g[y]![x] !== '.' || kept[y]![x]) return false;
    return true;
  };
  const keep = (x0: number, x1: number, y0: number, y1: number) => {
    for (let y = Math.max(0, y0); y <= y1; y++) for (let x = Math.max(0, x0); x <= Math.min(COLS - 1, x1); x++) kept[y]![x] = true;
  };
  /** Las orillas de cada tramo dibujado quedan sin escalones: ahí se juntan dos dibujos. */
  const seam = (y: number) => y % ROWS === 0 || y % ROWS === ROWS - 1;

  const start: Surface = { y: floor, x0: spawnX - 2, x1: spawnX + 2 };
  keep(spawnX - 2, spawnX + 2, floor - 4, floor - 1);
  const path: Tower['path'] = [{ s: start, kind: 'inicio', refuge: false }];
  let cur = start, last: StepKind | '' = '', zone = 0;

  /** Se pasa por ahí: aire, enredadera, corriente o fuego (que va y viene). */
  const open = (ch: string) => ch === '.' || ch === 'H' || ch === '!' || ch === 'f';

  /** Pone una jugada desde `cur` hacia `dir`. Con `force`, saca lo de la pared que estorbe. */
  const place = (t: Template, dir: 1 | -1, refuge: boolean, force = false): boolean => {
    const edge = dir > 0 ? cur.x1 : cur.x0;
    const X = (d: number) => edge + dir * d;
    const y = cur.y - t.rise;
    if (y < 5 || seam(y)) return false;
    let len = t.len;
    if (refuge) while (X(t.at + len) >= 1 && X(t.at + len) <= COLS - 2 && !kept[y]![X(t.at + len)]) len++;
    const xs = [X(0), X(t.at + len - 1 + (refuge ? 0 : 1))];
    const a = Math.min(...xs), b = Math.max(...xs);
    const inner = dir > 0 ? [Math.max(a, cur.x1 + 1), b] : [a, Math.min(b, cur.x0 - 1)];
    // Lo que se necesita libre: del escalón de ahora hasta dos filas arriba del siguiente.
    const y0 = Math.min(y - 3, ...t.cells.map((c) => cur.y - c[1]));
    if (t.cells.some(([, up, ch]) => ch === 'f' && Math.floor((cur.y - up) / ROWS) !== Math.floor(cur.y / ROWS))) return false;
    if (force) {
      if (inner[0]! < 1 || inner[1]! > COLS - 2 || y0 < 1) return false;
      for (let yy = y0; yy < cur.y; yy++) for (let x = a; x <= b; x++) if (!kept[yy]![x] && g[yy]![x] !== '.') g[yy]![x] = '.';
    }
    // El aire se puede compartir con la jugada anterior; lo que se pone, no puede quedar en su camino.
    if (inner[0]! < 1 || inner[1]! > COLS - 2 || y0 < 1) return false;
    for (let yy = y0; yy < cur.y; yy++) for (let x = inner[0]!; x <= inner[1]!; x++) if (!open(g[yy]![x]!)) return false;
    const busy = (x: number, yy: number) => kept[yy]![x] || g[yy]![x] !== '.';
    if (t.cells.some(([d, up, ch]) => ch !== '*' && ch !== 'b' && busy(X(d), cur.y - up))) return false;
    for (let i = 0; i < len; i++) if (busy(X(t.at + i), y)) return false;
    // Encima de la punta de ahora también hace falta aire (saltar, rebotar).
    for (let yy = y0; yy < cur.y; yy++) for (let x = Math.min(edge, edge - dir * 2); x <= Math.max(edge, edge - dir * 2); x++) if (!open(g[yy]![x]!)) return false;
    for (const [d, up, ch] of t.cells) {
      if (ch === '*') items.set(`${X(d)},${cur.y - up}`, '*');
      else g[cur.y - up]![X(d)] = ch;
    }
    for (let i = 0; i < len; i++) g[y]![X(t.at + i)] = t.floor;
    keep(a, b, Math.min(y - 2, y0 + 1), cur.y + 1);
    const ends = [X(t.at), X(t.at + len - 1 - (t.kind === 'pinchos' ? 2 : 0))];
    const from = cur;
    cur = { y, x0: Math.min(...ends), x1: Math.max(...ends) };
    path.push({ s: cur, kind: t.kind, refuge });
    // Un fragmento en el aire, a medio salto: premia ir por el camino difícil.
    if (!refuge && r() < 0.3 && t.at >= 3 && t.kind !== 'cristal') {
      const fx = X(Math.floor(t.at / 2)), fy = Math.min(from.y - 3, y);
      if (g[fy]![fx] === '.' || g[fy]![fx] === '!' || g[fy]![fx] === 'H') items.set(`${fx},${fy}`, 'o');
    }
    return true;
  };

  /** En el primer tramo manda la pared: si hay una repisa trazada a mano a la que se llega, va por ahí. */
  const useWall = (): boolean => {
    if (!anchors?.used || cur.y <= top0 + 4) return false;
    const opts = surfaces(g, floor).filter((s) => s.y > top0 && s.y < cur.y && s.x1 - s.x0 >= 1 && canReach(cur, s) && !path.some((p) => p.s.y === s.y && p.s.x0 <= s.x1 && p.s.x1 >= s.x0) && !seam(s.y));
    if (!opts.length) return false;
    const next = opts[Math.floor(r() * opts.length)]!;
    const a = Math.min(cur.x0, next.x0), b = Math.max(cur.x1, next.x1);
    for (let y = next.y - 3; y < next.y; y++) for (let x = next.x0; x <= next.x1; x++) if (g[y]![x] !== '.') return false;
    keep(a, b, next.y - 3, cur.y);
    cur = next;
    path.push({ s: cur, kind: 'pared', refuge: false });
    return true;
  };

  while (cur.y > 9 && path.length < 200) {
    if (useWall()) continue;
    const z = zoneAt(cur.y - 3), refuge = z > zone;
    const room = { 1: COLS - 2 - cur.x1, [-1]: cur.x0 - 1 } as Record<1 | -1, number>;
    let ok = false;
    for (let t = 0; t < 160 && !ok; t++) {
      const mixZ = MIX[z]!;
      const kinds = Object.entries(mixZ) as [StepKind, number][];
      let w = r() * kinds.reduce((n, k) => n + k[1], 0);
      let kind = kinds.find((k) => (w -= k[1]) <= 0)?.[0] ?? 'salto';
      if (refuge || t > 110 || (kind === last && kind !== 'salto')) kind = 'salto';
      // Sobre un bloque que se cae no se pone nada que pida quedarse quieto.
      if (path.at(-1)!.kind === 'quebradizo' && kind !== 'salto' && kind !== 'pinchos') kind = 'salto';
      if (kind === 'resorte' && cur.x1 - cur.x0 < 2) kind = 'salto';
      const list = TEMPLATES.filter((q) => q.kind === kind && (kind !== 'salto' || refuge ? true : q.rise + q.at >= 3 + Math.min(3, z)));
      const pick = list[Math.floor(r() * list.length)]!;
      const dir: 1 | -1 = r() < room[1] / (room[1] + room[-1]) ? 1 : -1;
      ok = place(pick, dir, refuge);
      if (ok) last = kind;
    }
    if (!ok) {
      const simple = TEMPLATES.filter((q) => q.kind === 'salto' && q.len === 3);
      for (let k = 0; k < simple.length * 2 && !ok; k++) ok = place(simple[Math.floor(k / 2)]!, (k % 2 ? 1 : -1) * (room[1] > room[-1] ? -1 : 1) as 1 | -1, refuge, true);
      if (!ok) break;
    }
    if (refuge) zone = z;
  }
  if (cur.y > 9) return buildTower(map, seed + 7919); // se encerró (3 de cada 60): con otra semilla, siempre la misma
  // La cumbre: el último escalón se ensancha y lleva la bandera.
  for (const x of [cur.x0 - 1, cur.x1 + 1]) if (g[cur.y]![x] === '.' && x > 0 && x < COLS - 1) g[cur.y]![x] = '#';
  items.set(`${Math.floor((cur.x0 + cur.x1) / 2)},${cur.y - 1}`, 'F');

  // Desvíos: islas chicas a los lados del camino, con un fragmento encima.
  for (const p of [...path]) {
    if (r() > 0.5 || p.s.y < 12) continue;
    for (let t = 0; t < 12; t++) {
      const dir = r() < 0.5 ? 1 : -1, gap = 2 + Math.floor(r() * 3), rise = 1 + Math.floor(r() * 2), y = p.s.y - rise;
      const x0 = dir > 0 ? p.s.x1 + 1 + gap : p.s.x0 - 2 - gap;
      if (seam(y) || y > floor - 2 || !clear(x0 - 1, x0 + 2, y - 3, y + 2)) continue;
      g[y]![x0] = g[y]![x0 + 1] = '#';
      items.set(`${x0 + (r() < 0.5 ? 0 : 1)},${y - 1}`, 'o');
      keep(x0 - 1, x0 + 2, y - 3, y + 2);
      break;
    }
  }
  // Las paredes engordan donde no estorban: rincones, salientes y repisas de roca.
  for (const side of [0, 1])
    for (let y = floor - 1; y > 2; ) {
      const h = 3 + Math.floor(r() * 6), t = Math.floor(r() * r() * 9);
      for (let yy = y; yy > y - h && yy > 2; yy--)
        for (let d = 1; d <= t; d++) {
          const x = side ? COLS - 1 - d : d;
          if (g[yy]![x] !== '.' || kept[yy]![x] || kept[yy]![side ? x - 1 : x + 1] || items.has(`${x},${yy}`)) break;
          g[yy]![x] = '#';
        }
      y -= h;
    }

  const fragments: Cell[] = [], crystals: Cell[] = [];
  let flag: Cell | null = null;
  for (const [k, ch] of items) {
    const [cx, cy] = k.split(',').map(Number) as [number, number];
    if (ch === 'o') fragments.push({ cx, cy });
    else if (ch === '*') crystals.push({ cx, cy });
    else flag = { cx, cy };
  }
  const room: Room = { w: COLS, h: H, cells: g.map((row) => row.join('')), spawn: { x: spawnX * TILE + TILE / 2, y: floor * TILE } };
  return { data: { name: 'La torre', room, fragments, crystals, flag }, seed, path, used: anchors?.used ?? 0 };
}

// ---- La partida ----

export type TowerEvent = RunEvent | 'tide' | 'lifeLost' | 'gameOver' | 'zone' | 'crumble' | 'broken';

/**
 * La marea: arranca bajo el piso, espera y sube cada vez más rápido (filas por segundo en cada zona).
 * Si el jugador se le escapa, acelera hasta quedar a `far` filas: siempre se la siente.
 */
export const TIDE = { lives: 3, maxLives: 5, delay: 4, speed: [0.75, 0.95, 1.1, 1.25], far: 17, catchUp: 3.2, behind: 9, rest: 3 } as const;
/** Bloques que se caen: cuánto aguantan pisados y cuánto tardan en volver. */
export const CRUMBLE = { hold: 0.55, back: 3 } as const;

export interface TowerRun extends RunState {
  /** La torre de esta partida: copia propia, porque los bloques se caen. */
  data: RoomData;
  lives: number;
  /** Alto de la superficie de la marea, en px desde arriba. */
  tide: number;
  tideWait: number;
  zone: number;
  /** Lo más alto que se llegó, en bloques desde el piso. */
  best: number;
  safe: { x: number; y: number };
  /** Bloques pisados: segundos que les quedan (positivo) o que faltan para que vuelvan (negativo). */
  crumble: Map<string, number>;
  out: boolean;
  /** Qué tan rápida es la marea: sube con cada cumbre. */
  pace: number;
}

const FLOOR_Y = (TOWER_ROWS - 3) * TILE;
/** Altura del cuerpo sobre el piso, en bloques. */
export const heightOf = (b: Body): number => Math.max(0, Math.round((FLOOR_Y - b.y) / TILE));

export function newTowerRun(tower: Tower, pace = 1): TowerRun {
  const room = tower.data.room;
  const data: RoomData = { ...tower.data, room: { ...room, cells: [...room.cells], spawn: { ...room.spawn } } };
  return {
    ...newRun([data]),
    data,
    lives: TIDE.lives,
    tide: (room.h + 1) * TILE,
    tideWait: TIDE.delay,
    zone: 0,
    best: 0,
    safe: { ...room.spawn },
    crumble: new Map(),
    out: false,
    pace,
  };
}

function setCell(room: Room, x: number, y: number, ch: string): void {
  const row = room.cells[y]!;
  room.cells[y] = row.slice(0, x) + ch + row.slice(x + 1);
}

/** Un paso de 1/60 s. */
export function tickTower(run: TowerRun, inp: Input): TowerEvent[] {
  if (run.finished || run.out) return [];
  const b = run.body, room = run.data.room;
  if (b.dead > 0 && b.dead <= DT + 1e-9) room.spawn = { ...run.safe };
  const ev = tickRun([run.data], run, inp) as TowerEvent[];
  const died = () => {
    if (b.dead > 0) return;
    b.dead = CONFIG.respawn;
    b.events.push('die');
    ev.push('die');
    run.deaths++;
  };
  stepCrumble(run, room, b, ev);
  if (ev.includes('respawn')) {
    run.tide = Math.max(run.tide, run.safe.y + TIDE.behind * TILE);
    run.tideWait = TIDE.rest;
  }
  if (b.dead <= 0 && !run.finished) {
    if (run.tideWait > 0) {
      run.tideWait -= DT;
      if (run.tideWait <= 0 && run.best < 12) ev.push('tide');
    } else {
      const far = run.tide - b.y > TIDE.far * TILE;
      run.tide = Math.max(4 * TILE, run.tide - (far ? TIDE.catchUp : TIDE.speed[run.zone]!) * run.pace * TILE * DT);
    }
    if (touchesFire(room, b, run.time)) died();
    // Media figura bajo la marea: se ahoga.
    else if (b.y - BODY_H / 2 > run.tide) died();
    run.best = Math.max(run.best, heightOf(b));
    if (b.onGround && b.y < run.tide - 2 * TILE && b.y <= run.safe.y && safeGround(room, b)) run.safe = { x: b.x, y: b.y };
    const zone = zoneAt(Math.floor((b.y - 1) / TILE));
    if (zone > run.zone && b.onGround) {
      // Refugio: se descansa un momento y se gana una vida.
      run.zone = zone;
      run.tideWait = TIDE.rest;
      run.lives = Math.min(TIDE.maxLives, run.lives + 1);
      ev.push('zone');
    }
  }
  if (ev.includes('die')) {
    run.lives = Math.max(0, run.lives - 1);
    ev.push('lifeLost');
    if (run.lives === 0) {
      run.out = true;
      ev.push('gameOver');
    }
  }
  return ev;
}

function stepCrumble(run: TowerRun, room: Room, b: Body, ev: TowerEvent[]): void {
  if (b.dead <= 0 && b.onGround) {
    const y = Math.floor(b.y / TILE);
    for (const x of new Set([Math.floor((b.x - BODY_W / 2) / TILE), Math.floor((b.x + BODY_W / 2 - 1) / TILE)])) {
      const k = `${x},${y}`;
      if (room.cells[y]?.[x] !== 'c' || run.crumble.has(k)) continue;
      run.crumble.set(k, CRUMBLE.hold);
      ev.push('crumble');
    }
  }
  for (const [k, t] of run.crumble) {
    const [x, y] = k.split(',').map(Number) as [number, number];
    const n = t - DT;
    if (t > 0 && n <= 0) {
      setCell(room, x, y, '.');
      ev.push('broken');
      run.crumble.set(k, -DT);
    } else if (n <= -CRUMBLE.back && !touchesCell(b, { cx: x, cy: y }, 2)) {
      setCell(room, x, y, 'c');
      run.crumble.delete(k);
    } else run.crumble.set(k, n);
  }
}
