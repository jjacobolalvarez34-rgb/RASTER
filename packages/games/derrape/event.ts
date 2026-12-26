// DAKART: los eventos (D-151). Una carrera con nombre y hora, que crea un moderador. Nadie la manda: la sala abre media
// hora antes, sale sola a la hora anotada y mientras tanto todos ven la previa. Aquí está lo que comparten el juego,
// el servidor de salas y la página donde se crean.

import { TREK_IDS } from './maps.ts';
import { cleanCode, CODE_SIZE } from './wire.ts';

export interface DakartEvent {
  /** El código de su sala. */
  code: string;
  name: string;
  /** Solo tierras abiertas: las pistas cerradas no tienen campamento ni cabina. */
  map: string;
  level: string;
  /** Hora de la salida, en milisegundos. */
  at: number;
  /** Lo que cuentan los presentadores del evento, en letras. */
  note: string;
  /** Quienes lo apoyan. */
  sponsors: string[];
}
/** La sala abre media hora antes. Si a los diez minutos de la hora no llegó nadie, no se corre. */
export const DOORS = 30 * 60_000, LATE = 10 * 60_000;
/** Cuánto antes de la hora se cargan los carros. */
export const WARM = 25_000;
/** Con un carro abandonado en la ruta la carrera no se acabaría nunca. */
export const LONGEST = 45 * 60_000;
export const NAME_MAX = 40, NOTE_MAX = 200, SPONSOR_MAX = 30, SPONSORS = 4;

const line = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/[\p{Cc}\p{Cf}<>]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
/** Limpia lo que llega de la base o de la red; lo raro se salta. */
export function parseEvents(raw: unknown): DakartEvent[] {
  if (!Array.isArray(raw)) return [];
  return (raw as Record<string, unknown>[]).flatMap((r) => {
    const at = typeof r?.at === 'number' ? r.at : Date.parse(String(r?.starts_at)), code = typeof r?.code === 'string' ? r.code : '', name = line(r?.name, NAME_MAX);
    if (cleanCode(code) !== code || code.length !== CODE_SIZE || !name || !Number.isFinite(at) || !TREK_IDS.includes(String(r.map)) || !['facil', 'normal', 'dificil'].includes(String(r.level))) return [];
    return [{ code, name, map: String(r.map), level: String(r.level), at, note: line(r.note, NOTE_MAX), sponsors: (Array.isArray(r.sponsors) ? r.sponsors : []).map((s) => line(s, SPONSOR_MAX)).filter(Boolean).slice(0, SPONSORS) }];
  }).sort((a, b) => a.at - b.at);
}
/** Los hitos salen del código: así la previa muestra la misma ruta que se va a correr. */
export const seedOf = (code: string): number => [...code].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1_000_000, 7);
