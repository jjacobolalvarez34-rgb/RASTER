// RISCO, partida de un jugador (beta): una subida por salas apiladas, con fragmentos, cristales
// de dash y la cumbre. La física es la de physics.ts; esto suma lo que hay en cada sala y el
// paso de una sala a la otra. Puro, sin DOM: lo usan el juego, las pruebas y el comprobador.
//
// Letras de una sala (además de las de physics.ts: # bloque, ^ pinchos, ~ agua, P inicio):
//   o fragmento (ámbar)   * cristal (magenta: devuelve el dash y la fuerza)   F cumbre (fin)
// Se sale de una sala por arriba (el techo tiene un hueco) y se entra a la siguiente por su P.

import { BODY_H, BODY_W, CONFIG, createBody, DT, parseRoom, step, TILE, type Body, type Input, type RiscoEvent, type Room } from './physics.ts';

export interface Cell {
  cx: number;
  cy: number;
}

export interface RoomData {
  name: string;
  room: Room;
  fragments: Cell[];
  crystals: Cell[];
  flag: Cell | null;
}

/** Cuánto tarda un cristal usado en volver. */
export const CRYSTAL_BACK = 2.5;

/**
 * Arma una sala. Los objetos pueden venir en las mismas filas (y debajo queda aire) o en `items`,
 * filas aparte del mismo tamaño: así un fragmento puede estar dentro del agua.
 */
export function buildRoom(name: string, rows: readonly string[], items?: readonly string[]): RoomData {
  const fragments: Cell[] = [];
  const crystals: Cell[] = [];
  let flag: Cell | null = null;
  const take = (ch: string | undefined, cx: number, cy: number) => {
    if (ch === 'o') fragments.push({ cx, cy });
    else if (ch === '*') crystals.push({ cx, cy });
    else if (ch === 'F') flag = { cx, cy };
    else return false;
    return true;
  };
  const clean = rows.map((r, cy) =>
    [...r]
      .map((ch, cx) => {
        if (items) take(items[cy]?.[cx], cx, cy);
        return take(ch, cx, cy) ? '.' : ch;
      })
      .join(''),
  );
  return { name, room: parseRoom(clean), fragments, crystals, flag };
}

/** ¿La caja del cuerpo toca la celda? (con un margen para que tomar algo no sea tan exigente) */
export function touchesCell(b: Body, c: Cell, margin = 3): boolean {
  const x0 = c.cx * TILE - margin, x1 = (c.cx + 1) * TILE + margin;
  const y0 = c.cy * TILE - margin, y1 = (c.cy + 1) * TILE + margin;
  return b.x + BODY_W / 2 > x0 && b.x - BODY_W / 2 < x1 && b.y > y0 && b.y - BODY_H < y1;
}

/** El cuerpo salió por el techo de la sala. */
export const leftByTop = (b: Body) => b.dead <= 0 && b.y - BODY_H < 0;

export type RunEvent = RiscoEvent | 'fragment' | 'crystal' | 'room' | 'finish' | 'tide' | 'lifeLost' | 'gameOver';

/**
 * Subida con marea (pedido del dueño: "la cámara sube sola y hay que ir subiendo sin caerse, con
 * vidas"). RISCO va por salas de una pantalla, así que lo que sube es la marea: arranca bajo el piso,
 * espera `delay` y sube hasta el techo en `climb` segundos. Tocarla, o morir de otra forma, cuesta
 * una vida; sin vidas se acaba la subida.
 */
export const TIDE = { lives: 3, delay: 3, climb: 26, maxLives: 5, bonusEvery: 3 };

export interface RunState {
  index: number;
  body: Body;
  /** Fragmentos tomados: "sala:x:y". */
  got: Set<string>;
  /** Tiempo que le falta a cada cristal de la sala actual para volver (0 = está). */
  crystalT: number[];
  deaths: number;
  time: number;
  finished: boolean;
  events: RunEvent[];
  /** Con marea: vidas que quedan, alto de la marea (px desde arriba de la sala) y cuánto falta para que suba. */
  lives?: number;
  tide?: number;
  tideWait?: number;
  /** Se quedó sin vidas. */
  out?: boolean;
}

export function newRun(rooms: readonly RoomData[], index = 0, opts: { tide?: boolean } = {}): RunState {
  const r = rooms[index]!;
  const run: RunState = { index, body: createBody(r.room), got: new Set(), crystalT: r.crystals.map(() => 0), deaths: 0, time: 0, finished: false, events: [] };
  if (opts.tide) {
    run.lives = TIDE.lives;
    resetTide(run, r);
  }
  return run;
}

/** La marea vuelve bajo el piso de la sala (al entrar o al volver a aparecer). */
function resetTide(run: RunState, data: RoomData): void {
  run.tide = (data.room.h + 1) * TILE;
  run.tideWait = TIDE.delay;
}

export const fragmentKey = (index: number, c: Cell) => `${index}:${c.cx}:${c.cy}`;
export const totalFragments = (rooms: readonly RoomData[]) => rooms.reduce((n, r) => n + r.fragments.length, 0);

/** Un paso de 1/60 s de la partida. */
export function tickRun(rooms: readonly RoomData[], run: RunState, inp: Input): RunEvent[] {
  const ev: RunEvent[] = [];
  run.events = ev;
  if (run.finished || run.out) return ev;
  const data = rooms[run.index]!;
  const b = run.body;
  step(data.room, b, inp);
  ev.push(...b.events);
  run.time += DT;
  if (run.tide !== undefined) stepTide(run, data, b, ev);
  if (b.events.includes('die')) run.deaths++;
  if (run.out) return ev;
  for (let i = 0; i < run.crystalT.length; i++) run.crystalT[i] = Math.max(0, run.crystalT[i]! - DT);
  if (b.dead > 0) return ev;

  for (const c of data.fragments) {
    const key = fragmentKey(run.index, c);
    if (!run.got.has(key) && touchesCell(b, c)) {
      run.got.add(key);
      ev.push('fragment');
    }
  }
  data.crystals.forEach((c, i) => {
    if (run.crystalT[i]! > 0 || !touchesCell(b, c, 1)) return;
    if (b.dashes >= 1 && b.stamina >= CONFIG.stamina) return; // no le hace falta: no lo gasta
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
  if (leftByTop(b) && run.index < rooms.length - 1) {
    run.index++;
    const next = rooms[run.index]!;
    run.body = Object.assign(createBody(next.room), { facing: b.facing });
    run.crystalT = next.crystals.map(() => 0);
    ev.push('room');
    if (run.tide !== undefined) {
      resetTide(run, next);
      // Cada tantas salas, una vida más (hasta el máximo).
      if (run.index % TIDE.bonusEvery === 0 && run.lives! < TIDE.maxLives) run.lives!++;
    }
  }
  return ev;
}

/** La marea sube; si alcanza los pies, es una muerte. Cada muerte cuesta una vida. */
function stepTide(run: RunState, data: RoomData, b: Body, ev: RunEvent[]): void {
  if (b.events.includes('respawn')) resetTide(run, data);
  if (b.dead <= 0) {
    if (run.tideWait! > 0) {
      run.tideWait! -= DT;
      if (run.tideWait! <= 0) ev.push('tide');
    } else {
      run.tide = Math.max(0, run.tide! - ((data.room.h * TILE) / TIDE.climb) * DT);
    }
    // Media figura bajo la marea: se ahoga.
    if (b.y - BODY_H / 2 > run.tide!) {
      b.dead = CONFIG.respawn;
      b.events.push('die');
      ev.push('die');
    }
  }
  if (b.events.includes('die')) {
    run.lives = Math.max(0, run.lives! - 1);
    ev.push('lifeLost');
    if (run.lives === 0) {
      run.out = true;
      ev.push('gameOver');
    }
  }
}
