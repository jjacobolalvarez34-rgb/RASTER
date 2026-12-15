// Fichas de decoración de RISCO (D-041): cada bioma viste sus salas con su juego de fichas.
// Aquí solo se decide DÓNDE va cada ficha (con sus reglas de dónde sí y dónde no) y su forma sale
// de la semilla; el dibujo está en la pantalla. Ninguna ficha cambia el juego: no chocan ni matan.

import { cellAt } from './physics.ts';
import type { Cell, RoomData } from './game.ts';
import type { Biome } from './world.ts';
import { COLS, ROWS } from './levels.ts';

/** Cómo se ve el borde de los bloques. */
export type EdgeStyle = 'liso' | 'musgo' | 'brasas' | 'luz' | 'hielo' | 'metal';
/** Fichas que van encima de un bloque (con aire arriba). */
export type TopPiece = 'cristal' | 'hongoLuz';
/** Fichas que cuelgan del techo (con aire debajo). */
export type HangPiece = 'estalactita' | 'cable';
/** Luces: sobre el piso (farol, fogata) o colgando del techo (letrero). */
export type LightPiece = 'farol' | 'fogata' | 'letrero';
export type PieceKind = TopPiece | HangPiece | LightPiece;

export interface DecorTheme {
  edge: EdgeStyle;
  /** Cuánto pasto y cuántas raíces (1 = lo de siempre, 0 = nada). */
  grass: number;
  roots: number;
  top: TopPiece | null;
  topRate: number;
  hang: HangPiece | null;
  hangRate: number;
  light: LightPiece | null;
  lights: number;
}

/** Un tema = paleta + juego de fichas (D-035). Los biomas son los primeros temas. */
export const DECOR_THEMES: Record<Biome, DecorTheme> = {
  noche: { edge: 'liso', grass: 1, roots: 1, top: 'cristal', topRate: 0.04, hang: 'estalactita', hangRate: 0.05, light: 'farol', lights: 2 },
  selva: { edge: 'musgo', grass: 1.25, roots: 1.3, top: 'hongoLuz', topRate: 0.07, hang: null, hangRate: 0, light: null, lights: 0 },
  brasa: { edge: 'brasas', grass: 0.25, roots: 0, top: 'cristal', topRate: 0.09, hang: 'estalactita', hangRate: 0.16, light: 'fogata', lights: 2 },
  neon: { edge: 'luz', grass: 0, roots: 0, top: null, topRate: 0, hang: 'cable', hangRate: 0.1, light: 'letrero', lights: 2 },
};

export interface Piece {
  kind: PieceKind;
  /** Celda del bloque donde se apoya o de donde cuelga. */
  cx: number;
  cy: number;
  /** Ancho en celdas (el cable va de una celda a otra; el letrero ocupa 2). */
  span: number;
  /** De 0 a 1: decide la forma exacta (alto, inclinación, fase de la animación). */
  shape: number;
}

/** Topes para que la sala no se llene: lo que se pisa tiene que leerse primero. */
export const DECOR_MAX = { top: 10, hang: 10, cables: 2 };
/** Las luces se separan entre sí y no van junto a un peligro (no se confunden con él). */
export const LIGHT_GAP = 8;

const HAZARD = new Set(['^', '=', 'f']);

function rng(seed: number): () => number {
  let r = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  return () => (r = (r * 16807) % 2147483647) / 2147483647;
}

/**
 * Dónde va cada ficha del bioma en esta sala. Misma sala, bioma y semilla = mismas fichas.
 * `avoid`: otras cosas que no se tapan (los sellos del mundo abierto).
 */
export function placeDecor(data: RoomData, biome: Biome, seed: number, avoid: readonly Cell[] = []): Piece[] {
  const theme = DECOR_THEMES[biome];
  const room = data.room;
  const rnd = rng(seed * 31 + 17);
  const taken = new Set<string>();
  for (const c of [...data.fragments, ...data.crystals, ...(data.flag ? [data.flag] : []), ...avoid]) taken.add(`${c.cx},${c.cy}`);
  const air = (x: number, y: number) => x >= 0 && x < COLS && y >= 0 && y < ROWS && cellAt(room, x, y) === '.' && !taken.has(`${x},${y}`);
  const block = (x: number, y: number) => cellAt(room, x, y) === '#' && y >= 0 && y < ROWS;
  const nearHazard = (x: number, y: number, r: number) => {
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (HAZARD.has(cellAt(room, x + i, y + j))) return true;
    return false;
  };
  const topSlot = (x: number, y: number) => block(x, y) && air(x, y - 1);
  const hangSlot = (x: number, y: number) => block(x, y) && air(x, y + 1) && air(x, y + 2);

  const pieces: Piece[] = [];
  const used = new Set<string>();
  const put = (p: Piece) => {
    pieces.push(p);
    for (let i = 0; i < p.span; i++) used.add(`${p.cx + i},${p.cy}`);
  };
  const free = (x: number, y: number, span = 1) => {
    for (let i = 0; i < span; i++) if (used.has(`${x + i},${y}`)) return false;
    return true;
  };

  // Luces primero (son pocas y necesitan más lugar).
  if (theme.light && theme.lights > 0) {
    const spots: { x: number; y: number }[] = [];
    for (let y = 1; y < ROWS - 1; y++)
      for (let x = 1; x < COLS - 1; x++) {
        if (theme.light === 'letrero') {
          if (hangSlot(x, y) && hangSlot(x + 1, y) && air(x, y + 3) && air(x + 1, y + 3) && !nearHazard(x, y + 1, 2)) spots.push({ x, y });
        } else if (topSlot(x, y) && air(x, y - 2) && !nearHazard(x, y - 1, 2)) spots.push({ x, y });
      }
    const lights: { x: number; y: number }[] = [];
    while (lights.length < theme.lights && spots.length) {
      const s = spots.splice(Math.floor(rnd() * spots.length), 1)[0]!;
      if (lights.some((l) => Math.abs(l.x - s.x) < LIGHT_GAP && Math.abs(l.y - s.y) < LIGHT_GAP)) continue;
      lights.push(s);
      put({ kind: theme.light, cx: s.x, cy: s.y, span: theme.light === 'letrero' ? 2 : 1, shape: rnd() });
    }
  }

  // Encima de los bloques.
  if (theme.top) {
    let n = 0;
    for (let y = 1; y < ROWS && n < DECOR_MAX.top; y++)
      for (let x = 0; x < COLS && n < DECOR_MAX.top; x++) {
        if (!topSlot(x, y) || !free(x, y) || rnd() >= theme.topRate) continue;
        put({ kind: theme.top, cx: x, cy: y, span: 1, shape: rnd() });
        n++;
      }
  }

  // Colgando del techo. El cable va de un punto del techo a otro del mismo techo.
  if (theme.hang) {
    let n = 0, cables = 0;
    for (let y = 0; y < ROWS - 2 && n < DECOR_MAX.hang; y++)
      for (let x = 0; x < COLS && n < DECOR_MAX.hang; x++) {
        if (!hangSlot(x, y) || !free(x, y) || rnd() >= theme.hangRate) continue;
        if (theme.hang === 'cable') {
          if (cables >= DECOR_MAX.cables) continue;
          let span = 0;
          while (x + span + 1 < COLS && hangSlot(x + span + 1, y) && free(x + span + 1, y) && span < 7) span++;
          if (span < 3) continue;
          put({ kind: 'cable', cx: x, cy: y, span: span + 1, shape: rnd() });
          cables++;
        } else put({ kind: theme.hang, cx: x, cy: y, span: 1, shape: rnd() });
        n++;
      }
  }
  return pieces;
}
