// DAKART con amigos: lo que viaja entre los computadores. Cada quien calcula su propio carro y cuenta
// dónde va; los demás lo dibujan con ese dato y con la misma física entre un mensaje y otro.

import type { DakartEvent } from './event.ts';
import type { Cause } from './fault.ts';
import type { Year } from './maps.ts';
import type { Racer } from './race.ts';

export const VERSION = 1;
/** Cuánta gente corre en una misma sala (D-146). */
export const MAX_CREW = 20;
/** Los juegos de antes de la 1.0.4 no saben correr con más de ocho: si hay uno en la sala, ese es el cupo. También es cuántos carros viajan en un mensaje, para que ellos los lean. */
export const FEW = 8;
/** Cuánta gente puede ver la carrera de una sala sin correr. */
export const MAX_EYES = 30;
/** Veces por segundo que cada quien cuenta dónde va, y cuántas si son más de ocho: así una carrera llena no gasta el doble. */
export const RATE = 15, RATE_MANY = 10;
/** Lugar de cada número en el mensaje. El primero lo escribe la sala: así nadie habla por otro. */
export const N = { id: 0, time: 1, x: 2, y: 3, z: 4, qx: 5, qy: 6, qz: 7, qw: 8, vx: 9, vy: 10, vz: 11, wx: 12, wy: 13, wz: 14, steer: 15, gas: 16, brake: 17, flags: 18, health: 19, far: 20, rpm: 21, slide: 22 } as const;
export const SIZE = 23;
export const BYTES = SIZE * 4;
export const HAND = 1, NITRO = 2, GHOST = 4, FIX = 8, /** Varado, y parado ayudando a un varado. */ SOS = 16, HELPING = 32;

/** Lo que cuenta un carro. `far` = qué tan adelante va en el recorrido. */
export function pack(a: Racer, time: number, far: number, out: Float32Array = new Float32Array(SIZE)): Float32Array {
  const c = a.car, i = a.input;
  out.set([0, time, c.x, c.y, c.z, c.qx, c.qy, c.qz, c.qw, c.vx, c.vy, c.vz, c.wx, c.wy, c.wz, i.steer, i.gas, i.brake, (i.hand ? HAND : 0) | (i.nitro ? NITRO : 0) | (a.ghost > 0 || a.down > 0 ? GHOST : 0) | (a.fix > 0.05 ? FIX : 0) | (a.sos ? SOS : 0) | (a.giving ? HELPING : 0), a.health, far, c.rpm, c.slide]);
  return out;
}
/** Revisa un mensaje de posición que llegó de afuera: el largo justo, solo números y dentro del mundo. */
export function unpack(raw: ArrayBuffer | ArrayBufferView): Float32Array | null {
  const from = ArrayBuffer.isView(raw) ? new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength) : new Uint8Array(raw);
  if (from.byteLength !== BYTES) return null;
  const v = new Float32Array(from.slice().buffer);
  for (const n of v) if (!Number.isFinite(n) || Math.abs(n) > 1e6) return null;
  return Math.hypot(v[N.qx]!, v[N.qy]!, v[N.qz]!, v[N.qw]!) < 0.5 || Math.hypot(v[N.vx]!, v[N.vy]!, v[N.vz]!) > 250 ? null : v;
}

/** Varios carros en un mismo mensaje: así viaja la carrera de uno solo con sus rivales. */
export function unpackAll(raw: ArrayBuffer | ArrayBufferView): Float32Array[] {
  const from = ArrayBuffer.isView(raw) ? new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength) : new Uint8Array(raw), n = from.byteLength / BYTES;
  if (!Number.isInteger(n) || n < 1 || n > FEW) return [];
  return Array.from({ length: n }, (_, i) => unpack(from.subarray(i * BYTES, (i + 1) * BYTES))).filter((v) => v !== null);
}
/** Número de sala del primer rival de una carrera contra la máquina; los demás van en orden. */
export const BOT = 100;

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
  /** Segundos de la llegada, sin penalizaciones; 0 = no ha llegado. */
  finish: number;
  /** Segundos de penalización; por debajo de cero, los que le devolvieron por ayudar. */
  fine?: number;
  out: boolean;
  /** Lo maneja el computador de quien manda. */
  bot?: boolean;
  /** Prendió la voz: oye y, si tiene micrófono, habla. */
  voice?: boolean;
  /** Segundos acumulados en el rally de la sala. Sin él, todavía no ha corrido ninguna etapa. */
  total?: number;
  /** No maneja: guía a un piloto o lleva las cámaras. Sin él, es piloto. */
  post?: Post;
  /** El piloto con el que va el copiloto. */
  with?: number;
}
/** El tiempo que vale: la llegada con sus penalizaciones. 0 = no ha llegado. */
export const official = (m: { finish: number; fine?: number }): number => (m.finish ? Math.max(0.1, m.finish + (m.fine ?? 0)) : 0);
/** Lo que sabe hacer una sala. Las que se publicaron antes no lo dicen: el juego no ofrece lo que ahí no existe. */
export type Can = 'saca' | 'bots' | 'rally' | 'rally27' | 'reglas' | 'voz' | 'puestos';
/** Los puestos de quien no maneja (D-193). */
export type Post = 'copi' | 'tele';
/** Lo que el copiloto le canta al piloto. */
export const SIGNS = ['izq', 'der', 'dale', 'frena', 'ojo'] as const;
export type Sign = (typeof SIGNS)[number];
/** Las cámaras que puede escoger quien lleva la transmisión. */
export const SHOTS = ['helicoptero', 'poste', 'bajo', 'grua', 'dron', 'lado', 'abordo', 'estudio'] as const;
/** Milisegundos entre dos señas del mismo copiloto. */
export const CALM = 250;
/** Cuántos pueden tener la voz prendida: cada uno le habla directo a los demás, y con más se ahoga una conexión de casa. */
export const MAX_VOICE = 8;
/** Letras que caben en el mensaje con el que dos juegos se encuentran para hablarse directo. */
export const CABLE = 8000;
/** El rally de la sala: la etapa que sigue (desde 0), cuántas se han corrido y cuál rally es (sin decirlo, el de 2026). */
export interface Tour { stage: number; ran: number; year?: Year }
export const yearOf = (t: { year?: Year } | undefined): Year => t?.year ?? 2026;
/** Segundos que se le suman, sobre el último en llegar, a quien no termina una etapa del rally con amigos. */
export const LAG = 5 * 60;
export type Phase = 'espera' | 'carga' | 'carrera';
export type Why = 'no-existe' | 'ocupada' | 'llena' | 'version' | 'llenas' | 'publico' | 'vacia' | 'sola' | 'temprano' | 'expulsado';
export type FromRoom =
  | { t: 'hola'; id: number; code: string; now: number }
  | { t: 'sala'; can?: Can[]; rally?: Tour; host: number; phase: Phase; map: string; level: string; crew: Mate[]; /** Es un evento que todavía no sale: nadie lo manda y tiene hora. */ event?: DakartEvent; /** Cuántos la están viendo. */ eyes?: number; /** Cuántos caben. */ max?: number; /** Es la carrera de uno solo: se puede ver, no entrar a correr. */ solo?: boolean; /** Sale en la lista de carreras abiertas de internet. */ open?: boolean }
  /** `luck` solo viene en la carrera de uno solo: de qué número salieron los hitos, o null si son los de la campaña. */
  | { t: 'arranca'; /** Quién lleva los carros de la máquina. */ drive?: number; /** Es esta etapa del rally. */ stage?: number; year?: Year; /** Con ayuda y penalizaciones: todos los juegos de la sala las conocen. */ rules?: boolean; map: string; level: string; seed: number; luck?: number | null; grid: { id: number; name: string; car: string; paint: number; land: string }[] }
  | { t: 'ya'; at: number }
  | { t: 'eco'; c: number; s: number }
  /** `old`: ya estaba golpeado cuando llegó quien mira. */
  | { t: 'golpe'; id: number; d: number[]; p: number[]; old?: boolean }
  | { t: 'fuera'; id: number; boom: boolean }
  /** Penalización ya decidida, y a quién le pegó. */
  | { t: 'multa'; id: number; con: number; s: number; why: Cause }
  /** Levantaron a `id`. `by` 0 = el camión. `s`: los segundos que se le devuelven a quien ayudó. */
  | { t: 'rescate'; id: number; by: number; s: number }
  /** Tu copiloto te canta algo, o te marca un punto en la carta (sin punto, lo borra). */
  | { t: 'sena'; s: Sign }
  | { t: 'marca'; at: [number, number] | null }
  /** Quien lleva la transmisión puso esta cámara sobre este carro. Sin cámara: vuelve a escoger el director de cada quien. */
  | { t: 'toma'; cam: string | null; who: number }
  /** Lo que mandó `id` para conectarse directo con uno. La sala no lo lee. */
  | { t: 'cable'; id: number; d: string }
  | { t: 'error'; why: Why };
export type ToRoom =
  /** `ver`: viene a mirar la carrera, no a correr. `cap`: con cuántos sabe correr este juego. */
  | { t: 'hola'; v: number; key: string; name: string; car: string; paint: number; land?: string; ver?: boolean; cap?: number; /** Sabe correr el rally con amigos. */ rally?: boolean; /** Cuáles trae. Sin esto, solo el de 2026. */ years?: number[]; /** Conoce la ayuda y las penalizaciones. */ rules?: boolean; /** Este equipo, para que un expulsado no vuelva a entrar. Solo lo ve la sala. */ gear?: string }
  | { t: 'yo'; name: string; car: string; paint: number; land?: string }
  /** `rally`: desde qué etapa se corre (vuelve a cero la tabla), o null para carreras sueltas. */
  | { t: 'plan'; map: string; level: string; open?: boolean; rally?: number | null; /** De cuál rally es esa etapa. */ year?: Year }
  /** Prende o apaga su voz. */
  | { t: 'voz'; on: boolean }
  /** Escoge su puesto. `con`: de qué piloto es copiloto; sin él, del primero que esté solo. */
  | { t: 'puesto'; as: Post | null; con?: number }
  | { t: 'sena'; s: Sign }
  | { t: 'marca'; at: [number, number] | null }
  | { t: 'toma'; cam: string | null; who: number }
  /** Para `id`, y para nadie más. */
  | { t: 'cable'; id: number; d: string }
  /** Quien manda saca a alguien de la sala. */
  | { t: 'saca'; id: number }
  /** Los rivales de la máquina que corren con todos. */
  | { t: 'bots'; list: { name: string; car: string; paint: number; land: string }[] }
  /** Uno solo corre contra la máquina y deja ver su carrera. `me`: su lugar en la fila. */
  | { t: 'emite'; map: string; level: string; seed: number; luck: number | null; me: number; grid: { name: string; car: string; paint: number; land: string }[] }
  | { t: 'arranca' } | { t: 'listo' } | { t: 'cierra' }
  /** `id`: habla por uno de sus rivales. */
  | { t: 'llego'; time: number; id?: number }
  | { t: 'fuera'; boom: boolean; id?: number }
  | { t: 'golpe'; d: number[]; p: number[]; id?: number; old?: boolean }
  /** De quién fue la culpa de un choque, visto desde aquí. La sala solo cobra si el otro computador vio lo mismo. */
  | { t: 'culpa'; id: number; con: number; s: number; why: Cause }
  /** Me levantaron: `by` me ayudó (0 = el camión). */
  | { t: 'rescate'; by: number }
  | { t: 'eco'; c: number };

/** Una carrera o sala que se puede ver ahora mismo. */
export interface Listed { code: string; host: string; players: number; busy: boolean; map: string; solo: boolean; max?: number }

/** Letras de los códigos: sin las que se confunden al leerlas en voz alta o en pantalla. */
export const LETTERS = 'ACDEFHJKLMNPRTUVWXY';
export const CODE_SIZE = 5;
export const cleanCode = (v: string): string => [...v.toUpperCase()].filter((c) => LETTERS.includes(c)).slice(0, CODE_SIZE).join('');
export const newCode = (r: () => number = Math.random): string => Array.from({ length: CODE_SIZE }, () => LETTERS[Math.floor(r() * LETTERS.length)]).join('');
// eslint-disable-next-line no-control-regex -- quitar caracteres de control es justo lo que se busca
export const cleanName = (v: unknown): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>\u200b-\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14) : '') || 'Piloto';
