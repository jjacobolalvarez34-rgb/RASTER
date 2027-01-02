// APAGÓN en línea: lo que viaja entre cada persona y la sala. Hacia allá solo van intenciones; de allá llega lo que su ciudad puede ver.
import { GRIDS, KINDS, RES, STOCKS, DOCTRINES } from './catalog.ts';
import type { Cmd, Result } from './actions.ts';
import { OPS } from './actions.ts';
import type { Patch } from './view.ts';
import { BLOCS, LOTS, type Difficulty, type World } from './world.ts';

/** Sube cada vez que las reglas o los mensajes cambian: con versiones distintas cada quien vería otra partida. */
export const VERSION = 2;
export const MOST = 4, NAME_SIZE = 14, CITY_SIZE = 16;
/** Segundos para contestar un suceso, para escoger la ayuda entre rondas y los de una pausa; y cuántas pausas hay por persona. */
export const ANSWER = 75, PICK = 45, REST = 90, PAUSES = 3;
/** Las mismas letras de los códigos de DAKART: se dictan sin confundirse. */
const LETTERS = 'ACDEFHJKLMNPRTUVWXY';
export const CODE_SIZE = 5;
export const cleanCode = (v: string): string => [...v.toUpperCase()].filter((c) => LETTERS.includes(c)).slice(0, CODE_SIZE).join('');
export const newCode = (r: () => number = Math.random): string => Array.from({ length: CODE_SIZE }, () => LETTERS[Math.floor(r() * LETTERS.length)]).join('');
// eslint-disable-next-line no-control-regex
export const clean = (v: unknown, size: number, or: string): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>\u200b-\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim().slice(0, size).trim() : '') || or;

export type NetMode = 'partida' | 'rondas';
export type Phase = 'espera' | 'partida' | 'final';
/** Una persona de la sala. `city` es el nombre de su ciudad. */
export interface Mate { id: number; name: string; city: string; on: boolean; /** Ya perdió la ciudad. */ out: boolean; /** La velocidad que pide y las pausas que le quedan. */ want: number; pauses: number; /** Falta que escoja su ayuda entre rondas. */ due: boolean }
export type Why = 'no-existe' | 'ocupada' | 'llena' | 'empezada' | 'version' | 'expulsado' | 'llenas';
export type ToRoom =
  | { t: 'hola'; v: number; key: string; name: string; city: string } | { t: 'yo'; name: string; city: string }
  | { t: 'reglas'; mode: NetMode; level: Difficulty } | { t: 'empieza' } | { t: 'otra' } | { t: 'saca'; id: number }
  | { t: 'orden'; n: number; c: Cmd } | { t: 'responde'; e: string; i: number } | { t: 'ayuda'; id: string }
  | { t: 'ritmo'; v: number } | { t: 'pausa'; on: boolean } | { t: 'eco' };
export interface Lobby { t: 'sala'; code: string; phase: Phase; host: number; mode: NetMode; level: Difficulty; crew: Mate[]; speed: number; /** Quién paró el reloj y cuántos segundos quedan. */ pause: { by: number; left: number } | null }
export type FromRoom =
  | { t: 'hola'; id: number } | Lobby
  /** El mundo entero, o solo lo que cambió. `k` es la última orden ya contada; `part`, cuánto va del paso. */
  | { t: 'mundo'; w: World; k: number; part: number } | { t: 'paso'; d: Patch | 0; k: number; part: number }
  | { t: 'hecho'; n: number; r: Result } | { t: 'dijo'; s: string }
  | { t: 'error'; why: Why } | { t: 'eco' };

const num = (v: unknown, a = -1e7, b = 1e7): v is number => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;
const lot = (v: unknown): v is number => num(v, 0, LOTS - 1) && Number.isInteger(v), one = (l: readonly string[], v: unknown): v is never => typeof v === 'string' && l.includes(v);
const city = (v: unknown): v is number => num(v, 0, 3) && Number.isInteger(v);
/** Lee una orden sin creerle nada. Nulo si no es una de las que existen, con todo en su lugar. */
export function readCmd(raw: unknown): Cmd | null {
  if (!raw || typeof raw !== 'object') return null; const c = raw as Record<string, unknown>;
  switch (c.t) {
    case 'build': return KINDS.some((k) => k.id === c.id) && lot(c.lot) ? { t: 'build', id: c.id as string, lot: c.lot } : null;
    case 'upgrade': case 'demolish': case 'idle': case 'repair': return lot(c.lot) ? { t: c.t, lot: c.lot } : null;
    case 'tax': case 'care': return num(c.v, 0, 100) ? { t: c.t, v: c.v } : null;
    case 'ration': return typeof c.v === 'boolean' ? { t: 'ration', v: c.v } : null;
    case 'order': return Array.isArray(c.v) && c.v.length === GRIDS.length && c.v.every((g) => one(GRIDS, g)) ? { t: 'order', v: [...c.v] as never } : null;
    case 'trade': return one(RES, c.res) && one(['auto', 'solo', 'vende', 'compra'], c.v) ? { t: 'trade', res: c.res, v: c.v } : null;
    case 'keep': return one(STOCKS, c.res) && num(c.v, 0, 100) ? { t: 'keep', res: c.res, v: c.v } : null;
    case 'loan': case 'repay': return num(c.n, 1) ? { t: c.t, n: c.n } : null;
    case 'bid': return num(c.n, 0) ? { t: 'bid', n: c.n } : null;
    case 'spot': return one(STOCKS, c.res) && num(c.n) ? { t: 'spot', res: c.res, n: c.n } : null;
    case 'crew': return c.n === 1 || c.n === -1 ? { t: 'crew', n: c.n } : null;
    case 'advance': return { t: 'advance' };
    case 'doctrine': return DOCTRINES.some((d) => d.id === c.id) ? { t: 'doctrine', id: c.id as string } : null;
    case 'op': return OPS.some((o) => o.op === c.op) && city(c.to) && (c.res === undefined || one(RES, c.res)) && (c.bloc === undefined || one(BLOCS, c.bloc)) ? { t: 'op', op: c.op as never, to: c.to, ...(c.res === undefined ? {} : { res: c.res as never }), ...(c.bloc === undefined ? {} : { bloc: c.bloc as never }) } : null;
    case 'pact': return one(['comercio', 'paz'], c.kind) && city(c.to) ? { t: 'pact', kind: c.kind, to: c.to } : null;
    case 'gift': return city(c.to) ? { t: 'gift', to: c.to } : null;
    default: return null;
  }
}
/** Órdenes que dependen del azar o de otra persona: no se adelantan en la pantalla, se espera lo que diga la sala. */
export const waits = (c: Cmd): boolean => c.t === 'op' || c.t === 'pact';
