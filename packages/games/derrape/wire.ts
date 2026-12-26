// DAKART con amigos: lo que viaja entre los computadores. Cada quien calcula su propio carro y cuenta
// dónde va; los demás lo dibujan con ese dato y con la misma física entre un mensaje y otro.

import type { Racer } from './race.ts';

export const VERSION = 1;
export const MAX_CREW = 8;
/** Veces por segundo que cada quien cuenta dónde va. */
export const RATE = 15;
/** Lugar de cada número en el mensaje. El primero lo escribe la sala: así nadie habla por otro. */
export const N = { id: 0, time: 1, x: 2, y: 3, z: 4, qx: 5, qy: 6, qz: 7, qw: 8, vx: 9, vy: 10, vz: 11, wx: 12, wy: 13, wz: 14, steer: 15, gas: 16, brake: 17, flags: 18, health: 19, far: 20, rpm: 21, slide: 22 } as const;
export const SIZE = 23;
export const BYTES = SIZE * 4;
export const HAND = 1, NITRO = 2, GHOST = 4, FIX = 8;

/** Lo que cuenta un carro. `far` = qué tan adelante va en el recorrido. */
export function pack(a: Racer, time: number, far: number, out: Float32Array = new Float32Array(SIZE)): Float32Array {
  const c = a.car, i = a.input;
  out.set([0, time, c.x, c.y, c.z, c.qx, c.qy, c.qz, c.qw, c.vx, c.vy, c.vz, c.wx, c.wy, c.wz, i.steer, i.gas, i.brake, (i.hand ? HAND : 0) | (i.nitro ? NITRO : 0) | (a.ghost > 0 || a.down > 0 ? GHOST : 0) | (a.fix > 0.05 ? FIX : 0), a.health, far, c.rpm, c.slide]);
  return out;
}
/** Revisa un mensaje de posición que llegó de afuera: el largo justo, solo números y dentro del mundo. */
export function unpack(raw: ArrayBuffer | ArrayBufferView): Float32Array | null {
  const from = raw instanceof ArrayBuffer ? new Uint8Array(raw) : new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  if (from.byteLength !== BYTES) return null;
  const v = new Float32Array(from.slice().buffer);
  for (const n of v) if (!Number.isFinite(n) || Math.abs(n) > 1e6) return null;
  return Math.hypot(v[N.qx]!, v[N.qy]!, v[N.qz]!, v[N.qw]!) < 0.5 || Math.hypot(v[N.vx]!, v[N.vy]!, v[N.vz]!) > 250 ? null : v;
}

/** Alguien de la sala, como lo ven todos. */
export interface Mate {
  id: number;
  name: string;
  car: string;
  paint: number;
  /** País que representa. */
  land: string;
  /** Conectado ahora mismo. */
  on: boolean;
  /** Está en la carrera que corre (o en la última). */
  racing: boolean;
  ready: boolean;
  /** Segundos de la llegada; 0 = no ha llegado. */
  finish: number;
  out: boolean;
}
export type Phase = 'espera' | 'carga' | 'carrera';
export type Why = 'no-existe' | 'ocupada' | 'llena' | 'version' | 'llenas';
export type FromRoom =
  | { t: 'hola'; id: number; code: string; now: number }
  | { t: 'sala'; host: number; phase: Phase; map: string; level: string; crew: Mate[] }
  | { t: 'arranca'; map: string; level: string; seed: number; grid: { id: number; name: string; car: string; paint: number; land: string }[] }
  | { t: 'ya'; at: number }
  | { t: 'eco'; c: number; s: number }
  | { t: 'golpe'; id: number; d: number[]; p: number[] }
  | { t: 'fuera'; id: number; boom: boolean }
  | { t: 'error'; why: Why };
export type ToRoom =
  | { t: 'hola'; v: number; key: string; name: string; car: string; paint: number; land?: string }
  | { t: 'yo'; name: string; car: string; paint: number; land?: string }
  | { t: 'plan'; map: string; level: string }
  | { t: 'arranca' } | { t: 'listo' } | { t: 'cierra' }
  | { t: 'llego'; time: number }
  | { t: 'fuera'; boom: boolean }
  | { t: 'golpe'; d: number[]; p: number[] }
  | { t: 'eco'; c: number };

/** Letras de los códigos: sin las que se confunden al leerlas en voz alta o en pantalla. */
export const LETTERS = 'ACDEFHJKLMNPRTUVWXY';
export const CODE_SIZE = 5;
export const cleanCode = (v: string): string => [...v.toUpperCase()].filter((c) => LETTERS.includes(c)).slice(0, CODE_SIZE).join('');
export const newCode = (r: () => number = Math.random): string => Array.from({ length: CODE_SIZE }, () => LETTERS[Math.floor(r() * LETTERS.length)]).join('');
// eslint-disable-next-line no-control-regex -- quitar caracteres de control es justo lo que se busca
export const cleanName = (v: unknown): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>\u200b-\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14) : '') || 'Piloto';
