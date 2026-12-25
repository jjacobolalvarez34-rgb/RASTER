// RISCO, lo que hay en una sala y cómo se juega: fragmentos, cristales de dash y la cumbre. La
// física es la de physics.ts. La Subida (tower.ts) corre una sala muy alta con esto y le suma la
// marea; el comprobador (solver.ts) y sus salas de prueba (levels.ts) también lo usan. Puro, sin DOM.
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

export type RunEvent = RiscoEvent | 'fragment' | 'crystal' | 'room' | 'finish';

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
}

export function newRun(rooms: readonly RoomData[], index = 0): RunState {
  const r = rooms[index]!;
  return { index, body: createBody(r.room), got: new Set(), crystalT: r.crystals.map(() => 0), deaths: 0, time: 0, finished: false, events: [] };
}

export const fragmentKey = (index: number, c: Cell) => `${index}:${c.cx}:${c.cy}`;
export const totalFragments = (rooms: readonly RoomData[]) => rooms.reduce((n, r) => n + r.fragments.length, 0);

/** Un paso de 1/60 s de la partida. */
export function tickRun(rooms: readonly RoomData[], run: RunState, inp: Input): RunEvent[] {
  const ev: RunEvent[] = [];
  run.events = ev;
  if (run.finished) return ev;
  const data = rooms[run.index]!;
  const b = run.body;
  step(data.room, b, inp);
  ev.push(...b.events);
  run.time += DT;
  if (b.events.includes('die')) run.deaths++;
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
  }
  return ev;
}
