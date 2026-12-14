// Multijugador en línea (D-068): las piezas de la partida entre lugares, APAGADAS.
//
// Diseño en docs/ONLINE.md. Resumen:
//   - Un servidor de RASTER es el ANFITRIÓN y manda (D-002): corre la partida y manda las fotos.
//   - El otro lugar (o los celulares con datos) se conecta por un RELÉ: el mismo servidor de RASTER
//     publicado en la nube. El relé solo pasa mensajes; no juega.
//   - Por el enlace viajan solo intenciones (hacia el anfitrión) y fotos (de vuelta), nunca posiciones
//     elegidas por el invitado.
//   - Supabase solo guarda la sala publicada y quién la abrió (D-018); la partida no pasa por ahí.
//
// Aquí está lo que no depende de la red: el sobre de cada mensaje y su revisión, el código del
// enlace, la sincronía de relojes y el búfer que ordena lo que llega. Nada de esto está conectado
// todavía: `netplayEnabled` es falso hasta que existan el relé publicado y la cuenta Pro.

import type { Action } from './protocol.ts';
import { ACTIONS } from './protocol.ts';

/** Versión del protocolo del enlace; si no coincide, se rechaza el enlace con un aviso claro. */
export const NETPLAY_VERSION = 1;

/** Quién manda la partida. */
export type NetRole = 'host' | 'guest';

/** Jugador de un lugar remoto, como lo anuncia su servidor. */
export interface NetPlayer {
  id: string;
  name: string;
}

/** Lo que va dentro de cada sobre. */
export type NetBody =
  | { kind: 'hello'; version: number; role: NetRole; venue: string; players: NetPlayer[] }
  | { kind: 'intent'; player: string; action: Action; pressed: boolean }
  | { kind: 'snapshot'; tick: number; state: unknown }
  | { kind: 'ping'; t0: number }
  | { kind: 'pong'; t0: number; t1: number }
  | { kind: 'bye'; reason: string };

/** Sobre: número de mensaje, el último recibido del otro lado y la hora local al mandarlo. */
export interface NetEnvelope {
  v: number;
  seq: number;
  ack: number;
  sentAt: number;
  body: NetBody;
}

/** Interruptor general. Apagado hasta tener relé publicado y cuenta Pro (D-018, D-068). */
export function netplayEnabled(env: Record<string, string | undefined>, plan: 'gratis' | 'pro'): boolean {
  return env.RASTER_NETPLAY === '1' && Boolean(env.RASTER_RELAY_URL) && plan === 'pro';
}

const MAX_NAME = 24;
const MAX_PLAYERS = 8;
const MAX_STATE_BYTES = 64 * 1024;

const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;
const isText = (s: unknown, max: number): s is string => typeof s === 'string' && s.length > 0 && s.length <= max;

/**
 * Revisa un mensaje que llegó por el enlace. Lo que viene de otro lugar nunca se cree:
 * si algo no cuadra, se descarta (null) y la partida sigue.
 */
export function readEnvelope(raw: unknown): NetEnvelope | null {
  if (!raw || typeof raw !== 'object') return null;
  const e = raw as Record<string, unknown>;
  if (e.v !== NETPLAY_VERSION || !isInt(e.seq) || !isInt(e.ack) || typeof e.sentAt !== 'number' || !Number.isFinite(e.sentAt)) return null;
  const body = readBody(e.body);
  if (!body) return null;
  return { v: NETPLAY_VERSION, seq: e.seq, ack: e.ack, sentAt: e.sentAt, body };
}

function readBody(raw: unknown): NetBody | null {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Record<string, unknown>;
  switch (b.kind) {
    case 'hello': {
      if (!isInt(b.version) || (b.role !== 'host' && b.role !== 'guest') || !isText(b.venue, 48)) return null;
      if (!Array.isArray(b.players) || b.players.length > MAX_PLAYERS) return null;
      const players: NetPlayer[] = [];
      for (const p of b.players as unknown[]) {
        const q = p as Record<string, unknown> | null;
        if (!q || !isText(q.id, 64) || !isText(q.name, MAX_NAME)) return null;
        players.push({ id: q.id, name: q.name });
      }
      return { kind: 'hello', version: b.version, role: b.role, venue: b.venue, players };
    }
    case 'intent':
      if (!isText(b.player, 64) || !ACTIONS.includes(b.action as Action) || typeof b.pressed !== 'boolean') return null;
      return { kind: 'intent', player: b.player, action: b.action as Action, pressed: b.pressed };
    case 'snapshot': {
      if (!isInt(b.tick)) return null;
      let size: number;
      try {
        size = JSON.stringify(b.state ?? null).length;
      } catch {
        return null;
      }
      if (size > MAX_STATE_BYTES) return null;
      return { kind: 'snapshot', tick: b.tick, state: b.state ?? null };
    }
    case 'ping':
      return typeof b.t0 === 'number' && Number.isFinite(b.t0) ? { kind: 'ping', t0: b.t0 } : null;
    case 'pong':
      return typeof b.t0 === 'number' && typeof b.t1 === 'number' && Number.isFinite(b.t0) && Number.isFinite(b.t1)
        ? { kind: 'pong', t0: b.t0, t1: b.t1 }
        : null;
    case 'bye':
      return { kind: 'bye', reason: typeof b.reason === 'string' ? b.reason.slice(0, 80) : '' };
    default:
      return null;
  }
}

/** Arma los sobres de un lado del enlace, con su numeración. */
export class NetSender {
  private seq = 0;
  /** Último número recibido del otro lado (se devuelve en cada sobre). */
  ack = 0;

  wrap(body: NetBody, now: number): NetEnvelope {
    this.seq += 1;
    return { v: NETPLAY_VERSION, seq: this.seq, ack: this.ack, sentAt: now, body };
  }
}

// ─── Código del enlace ──────────────────────────────────────────────────────

/** Sin letras que se confunden de lejos (0/O, 1/I/L) ni la Ñ. */
export const LINK_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const LINK_CODE_LENGTH = 6;

/** Código que el anfitrión muestra en su pared y el otro lugar escribe. `rand` devuelve [0, 1). */
export function makeLinkCode(rand: () => number): string {
  let out = '';
  for (let i = 0; i < LINK_CODE_LENGTH; i++) out += LINK_ALPHABET[Math.floor(rand() * LINK_ALPHABET.length) % LINK_ALPHABET.length];
  return out;
}

/** Normaliza lo que escribió la persona (minúsculas, espacios, guiones); null si no es un código. */
export function readLinkCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, '');
  if (code.length !== LINK_CODE_LENGTH) return null;
  for (const ch of code) if (!LINK_ALPHABET.includes(ch)) return null;
  return code;
}

/** Id de un jugador remoto en el anfitrión: con el enlace delante, así no choca con los locales. */
export function remotePlayerId(link: string, id: string): string {
  return `r:${link}:${id}`;
}

// ─── Relojes ────────────────────────────────────────────────────────────────

export interface ClockSample {
  /** Hora local al mandar el ping. */
  t0: number;
  /** Hora del otro lado al contestar. */
  t1: number;
  /** Hora local al recibir el pong. */
  t2: number;
}

/**
 * Diferencia de relojes con el otro lado, como NTP: de las muestras se usa la de menor ida y
 * vuelta, que es la menos afectada por colas. `offset` se suma a la hora local para tener la del
 * otro lado. null si no hay muestras válidas.
 */
export function estimateClock(samples: readonly ClockSample[]): { offset: number; rtt: number } | null {
  let best: { offset: number; rtt: number } | null = null;
  for (const s of samples) {
    const rtt = s.t2 - s.t0;
    if (!(rtt >= 0) || !Number.isFinite(rtt)) continue;
    const offset = s.t1 - (s.t0 + rtt / 2);
    if (!best || rtt < best.rtt) best = { offset, rtt };
  }
  return best;
}

// ─── Búfer de llegada ───────────────────────────────────────────────────────

/**
 * Ordena lo que llega por el enlace. Entrega en orden de `seq`; descarta repetidos y viejos.
 * Si falta uno y pasan más de `maxWaitMs`, lo da por perdido y sigue (una intención perdida es
 * mejor que una partida trabada).
 */
export class JitterBuffer<T> {
  private next = 1;
  private readonly held = new Map<number, { item: T; at: number }>();

  constructor(private readonly maxWaitMs = 120, private readonly maxHeld = 256) {}

  push(seq: number, item: T, now: number): void {
    if (seq < this.next || this.held.has(seq)) return;
    if (this.held.size >= this.maxHeld) return;
    this.held.set(seq, { item, at: now });
  }

  /** Lo que ya se puede entregar, en orden. */
  pop(now: number): T[] {
    const out: T[] = [];
    for (;;) {
      const hit = this.held.get(this.next);
      if (hit) {
        out.push(hit.item);
        this.held.delete(this.next);
        this.next += 1;
        continue;
      }
      if (this.held.size === 0) break;
      const oldest = Math.min(...[...this.held.values()].map(h => h.at));
      if (now - oldest < this.maxWaitMs) break;
      this.next = Math.min(...this.held.keys());
    }
    return out;
  }

  /** Mensajes esperando un hueco. */
  get waiting(): number {
    return this.held.size;
  }
}
