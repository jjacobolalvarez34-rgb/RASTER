// Lógica de una sala. Pura: no toca la red ni el reloj (se le pasa `now`),
// para poder probarla sola (ARQUITECTURA.md).

import type { Obstacle } from '@raster/games/estela';
import {
  DOT_RADIUS,
  DOT_SPEED,
  MAX_PLAYERS,
  PLAYER_GRACE_MS,
  WORLD,
  lookAt,
  sanitizeName,
  type Action,
  type EstelaMode,
  type TrazoMode,
  type TankStyle,
  type PlayerCard,
  sameCard,
  validateCard,
  type GuestGame,
  type JoinResponse,
  type Look,
  type RoomMode,
  type RoomSnapshot,
} from '@raster/shared';
import type { GameSession } from './game.ts';
import type { OrugaSession } from './oruga.ts';
import type { TrazoSession } from './trazo.ts';
import { tournamentView, type Tournament } from '../tournament/tournament.ts';

export interface Player {
  id: string;
  name: string;
  lookIndex: number;
  look: Look;
  x: number;
  y: number;
  vx: number;
  vy: number;
  held: Set<Action>;
  connected: boolean;
  /** Momento en que se desconectó (para borrarlo tras PLAYER_GRACE_MS). */
  disconnectedAt: number | null;
  /** ORUGA: cómo se ve su tanque (lo elige el jugador; solo se ve). */
  tank?: TankStyle;
  /** Su tarjeta (D-067), ya validada. */
  card?: PlayerCard;
  /** Cuándo mandó la última (para no dejar que un celular inunde la pantalla). */
  cardAt?: number;
  /** Huella de la llave de insignias de su celular (D-099); sin llave, no gana insignias. */
  badgeHash?: string;
}

export interface Room {
  code: string;
  tick: number;
  players: Map<string, Player>;
  mode: RoomMode;
  /** Partida en curso (null en la sala de espera). */
  game: GameSession | null;
  /** Partida de TRAZO en curso (null si no). */
  trazo: TrazoSession | null;
  oruga: OrugaSession | null;
  /** Modo de Estela para las próximas partidas (lo elige el operador). */
  estelaMode: EstelaMode;
  /** Modo de TRAZO que eligió el panel del operador. */
  trazoMode: TrazoMode;
  /** ORUGA desde el panel: todos contra todos o juntos contra la máquina. */
  orugaMode: 'vs' | 'equipos';
  /** El operador pausó la partida (el bucle no avanza el juego). */
  paused: boolean;
  /** Torneo por llaves en curso (null si no hay). */
  tournament: Tournament | null;
  /** Juego invitado en pantalla: el juego y los celulares que lo controlan (en orden). */
  guest: { game: GuestGame; players: string[] } | null;
  /** Hubo cambios que la pantalla aún no ha visto. */
  dirty: boolean;
  /** Objetos reales de la pared como obstáculos de Estela (los manda la pantalla, D-023). */
  obstacles: Obstacle[];
}

export function createRoom(code: string): Room {
  return { code, tick: 0, players: new Map(), dirty: true, mode: 'lobby', game: null, trazo: null, oruga: null, estelaMode: 'normal', trazoMode: 'coop', orugaMode: 'vs', paused: false, tournament: null, guest: null, obstacles: [] };
}

/** Puntos de salida repartidos por el mundo, uno por look. */
function spawnPoint(lookIndex: number): { x: number; y: number } {
  const cols = 4;
  const col = lookIndex % cols;
  const row = Math.floor(lookIndex / cols) % 2;
  return {
    x: (WORLD.width * (col + 1)) / (cols + 1),
    y: (WORLD.height * (row + 1)) / 3,
  };
}

function freeLookIndex(room: Room): number | null {
  const used = new Set([...room.players.values()].map((p) => p.lookIndex));
  for (let i = 0; i < MAX_PLAYERS; i++) if (!used.has(i)) return i;
  return null;
}

export interface JoinOptions {
  name: unknown;
  playerId?: unknown;
  sameTab?: unknown;
  newId: () => string;
  now: number;
}

/**
 * Entra un jugador, o recupera uno existente.
 * - Mismo id y misma pestaña: siempre lo recupera (recarga, reconexión).
 * - Mismo id desde otra pestaña: solo si ese jugador está desconectado;
 *   si sigue conectado, entra como jugador nuevo (4 pestañas en un navegador).
 */
export function joinPlayer(room: Room, opts: JoinOptions): JoinResponse {
  const name = sanitizeName(opts.name);
  const existing = typeof opts.playerId === 'string' ? room.players.get(opts.playerId) : undefined;

  if (existing && (opts.sameTab === true || !existing.connected)) {
    existing.connected = true;
    existing.disconnectedAt = null;
    if (name) existing.name = name;
    room.dirty = true;
    return { ok: true, playerId: existing.id, name: existing.name, look: existing.look, rejoined: true };
  }

  const lookIndex = freeLookIndex(room);
  if (lookIndex === null) return { ok: false, error: 'room-full' };

  const spawn = spawnPoint(lookIndex);
  const player: Player = {
    id: opts.newId(),
    name: name || `Jugador ${lookIndex + 1}`,
    lookIndex,
    look: lookAt(lookIndex),
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    held: new Set(),
    connected: true,
    disconnectedAt: null,
  };
  room.players.set(player.id, player);
  room.dirty = true;
  return { ok: true, playerId: player.id, name: player.name, look: player.look, rejoined: false };
}

/** Aplica una intención. Devuelve false si el jugador no existe. */
export function applyInput(room: Room, playerId: string, action: Action, pressed: boolean): boolean {
  const player = room.players.get(playerId);
  if (!player || !player.connected) return false;
  if (pressed) player.held.add(action);
  else player.held.delete(action);
  updateVelocity(player);
  room.dirty = true;
  return true;
}

function updateVelocity(player: Player): void {
  let dx = 0;
  let dy = 0;
  if (player.held.has('left')) dx -= 1;
  if (player.held.has('right')) dx += 1;
  if (player.held.has('up')) dy -= 1;
  if (player.held.has('down')) dy += 1;
  const len = Math.hypot(dx, dy);
  player.vx = len ? (dx / len) * DOT_SPEED : 0;
  player.vy = len ? (dy / len) * DOT_SPEED : 0;
}

/** El operador saca a un jugador: se borra de la sala (puede volver a entrar como nuevo). */
export function removePlayer(room: Room, playerId: string): boolean {
  const ok = room.players.delete(playerId);
  if (ok) room.dirty = true;
  return ok;
}

export function disconnectPlayer(room: Room, playerId: string, now: number): void {
  const player = room.players.get(playerId);
  if (!player) return;
  player.connected = false;
  player.disconnectedAt = now;
  player.held.clear(); // nadie queda moviéndose solo
  updateVelocity(player);
  room.dirty = true;
}

/** Avanza la simulación `dt` segundos. Determinista. */
export function step(room: Room, dt: number, now: number): void {
  room.tick++;
  for (const player of room.players.values()) {
    if (player.disconnectedAt !== null && now - player.disconnectedAt > PLAYER_GRACE_MS) {
      room.players.delete(player.id);
      room.dirty = true;
      continue;
    }
    if (player.vx === 0 && player.vy === 0) continue;
    player.x = clamp(player.x + player.vx * dt, DOT_RADIUS, WORLD.width - DOT_RADIUS);
    player.y = clamp(player.y + player.vy * dt, DOT_RADIUS, WORLD.height - DOT_RADIUS);
    room.dirty = true;
  }
}

/** ¿Hay alguien moviéndose? (si no, no hace falta mandar fotos a 60 por segundo). */
export function isMoving(room: Room): boolean {
  for (const p of room.players.values()) if (p.vx !== 0 || p.vy !== 0) return true;
  return false;
}

export function connectedCount(room: Room): number {
  let n = 0;
  for (const p of room.players.values()) if (p.connected) n++;
  return n;
}

export function snapshot(room: Room, now: number): RoomSnapshot {
  return {
    code: room.code,
    mode: room.mode,
    tournament: room.tournament ? tournamentView(room.tournament) : null,
    guest: room.guest
      ? {
          id: room.guest.game.id,
          entry: room.guest.game.entry,
          name: room.guest.game.name,
          ...(room.guest.game.source ? { source: room.guest.game.source } : {}),
          buttons: room.guest.game.buttons,
          ...(room.guest.game.pad ? { pad: room.guest.game.pad } : {}),
          ...(room.guest.game.padEvents ? { padEvents: true } : {}),
          ...(room.guest.game.touch ? { touch: true } : {}),
          ...(room.guest.game.controls ? { controls: room.guest.game.controls } : {}),
        }
      : null,
    tick: room.tick,
    time: now,
    players: [...room.players.values()]
      .sort((a, b) => a.lookIndex - b.lookIndex)
      .map((p) => ({
        id: p.id,
        name: p.name,
        look: p.look,
        x: round2(p.x),
        y: round2(p.y),
        vx: p.vx,
        vy: p.vy,
        connected: p.connected,
      })),
  };
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

/** Cada cuánto puede mandar su tarjeta un celular (más seguido se ignora). */
export const CARD_MIN_MS = 250;

/**
 * Guarda la tarjeta de un jugador, validada contra el catálogo (D-067). Devuelve true si cambió algo
 * (y entonces hay que avisar a la pantalla). Las insignias que el jugador tiene, por ahora ninguna:
 * las dará el servidor al terminar partidas (paso 4 de docs/PERFIL.md).
 */
export function setPlayerCard(room: Room, playerId: string, raw: unknown, now: number, owned: readonly string[] = []): boolean {
  const player = room.players.get(playerId);
  if (!player) return false;
  if (player.cardAt !== undefined && now - player.cardAt < CARD_MIN_MS) return false;
  player.cardAt = now;
  const card = validateCard(raw, owned);
  if (player.card && sameCard(player.card, card)) return false;
  player.card = card;
  return true;
}

/** Las tarjetas de la sala, para la pantalla. */
export function roomCards(room: Room): Record<string, PlayerCard> {
  const out: Record<string, PlayerCard> = {};
  for (const [id, p] of room.players) if (p.card) out[id] = p.card;
  return out;
}
