// Puente entre una sala y la partida de Estela. Puro: sin red (index.ts manda lo que esto arma).

import {
  BOT_NORMAL,
  botSteer,
  createState,
  isGhost,
  isTurbo,
  newBotMemory,
  DEFAULT_CONFIG,
  ghostOrb,
  meta,
  onInput as estelaInput,
  speedAt,
  standings,
  tick as estelaTick,
  type BotMemory,
  type EstelaState,
} from '@raster/games/estela';
import {
  lookAt,
  TEAM_COLOR_NAME,
  type Action,
  type EstelaEventView,
  type EstelaFrame,
  type EstelaMode,
  type Look,
  type PlayerStatus,
} from '@raster/shared';
import type { Room } from './room.ts';
import { orugaStatus } from './oruga.ts';
import { trazoStatus } from './trazo.ts';

export interface GameSession {
  state: EstelaState;
  /** Jugadores de la partida, en orden (índice = línea). */
  ids: string[];
  /** Cuántos segmentos de la ronda ya recibió la pantalla. */
  sentSegments: number;
  /** Eventos acumulados desde la última foto (un despertar puede tener varios pasos). */
  pending: EstelaEventView[];
  /** Bots de la partida (modo solitario): nombre, look y memoria de cada uno. */
  bots: Map<string, { name: string; look: Look; memory: BotMemory }>;
  /** Cuántas veces se borró la pared la última vez que se mandó una foto. */
  sentWipes: number;
  /** Modo de la partida (ESTELA.md). */
  mode: EstelaMode;
  /**
   * Quién maneja qué línea. En pareja, dos personas por línea: la primera solo gira a la
   * izquierda y la segunda solo a la derecha (`only`). Sin entrada: la persona es su propia línea.
   */
  pilots: Map<string, { line: string; only: 'left' | 'right' | null }>;
  /** Personas de la partida (en pareja hay más personas que líneas). */
  people: string[];
  /** Reloj de la partida (segundos): para la recarga de los orbes de los fantasmas. */
  clock: number;
  /** Fantasmas: desde cuándo puede soltar otro orbe cada persona. */
  dropReadyAt: Map<string, number>;
}

/** Fantasmas: segundos entre un orbe y el siguiente de la misma mesa eliminada (ESTELA.md). */
export const GHOST_DROP_EVERY = 5;

/** Máximo de bots en una partida (la pantalla se llena con 6 líneas). */
export const MAX_BOTS = 5;

export const ESTELA_BUTTONS: Action[] = ['left', 'right'];
export const LOBBY_BUTTONS: Action[] = ['up', 'down', 'left', 'right'];

/** Empieza Estela con los jugadores conectados (2 a 6). Devuelve null si no alcanzan. */
/**
 * Empieza Estela. Por defecto con todos los conectados; en el torneo, solo con
 * `only` (los dos de la llave) y al mejor de `rounds`.
 */
export function startEstela(
  room: Room,
  seed: number,
  opts: { only?: string[]; rounds?: number; bots?: number; mode?: EstelaMode } = {},
): GameSession | null {
  const people = [...room.players.values()]
    .filter((p) => p.connected && (!opts.only || opts.only.includes(p.id)))
    .sort((a, b) => a.lookIndex - b.lookIndex)
    .map((p) => p.id);
  // Pareja: de a dos por línea, en orden de llegada (la última, si sobra, maneja sola). Con menos de
  // 2 líneas no hay partida: se juega normal. En el torneo, siempre normal.
  let mode: EstelaMode = opts.only ? 'normal' : (opts.mode ?? 'normal');
  const pilots: GameSession['pilots'] = new Map();
  if (mode === 'pareja' && Math.ceil(people.length / 2) + Math.max(0, opts.bots ?? 0) < meta.minPlayers) mode = 'normal';
  let ids: string[];
  if (mode === 'pareja') {
    ids = [];
    for (let i = 0; i < people.length && ids.length < meta.maxPlayers; i += 2) {
      const a = people[i]!;
      const b = people[i + 1];
      ids.push(a);
      pilots.set(a, { line: a, only: b ? 'left' : null });
      if (b) pilots.set(b, { line: a, only: 'right' });
    }
  } else {
    ids = people.slice(0, meta.maxPlayers);
  }
  const playing = people.filter((id) => ids.includes(id) || pilots.has(id));
  // Bots: rellenan con los colores que no usa nadie. Nunca en el torneo (only).
  const bots: GameSession['bots'] = new Map();
  const wanted = opts.only ? 0 : Math.max(0, Math.min(MAX_BOTS, Math.floor(opts.bots ?? 0), meta.maxPlayers - ids.length));
  if (wanted > 0) {
    const used = new Set([...room.players.values()].filter((p) => ids.includes(p.id)).map((p) => p.look.color));
    for (let i = 0; bots.size < wanted && i < 12; i++) {
      const look = lookAt(i);
      if (used.has(look.color)) continue;
      used.add(look.color);
      bots.set(`bot-${bots.size + 1}`, { name: `Bot ${TEAM_COLOR_NAME[look.color]}`, look, memory: newBotMemory() });
    }
    ids.push(...bots.keys());
  }
  if (ids.length < meta.minPlayers) return null;
  for (const p of room.players.values()) {
    p.held.clear();
    p.vx = 0;
    p.vy = 0;
  }
  const state = createState(ids, seed, { ...DEFAULT_CONFIG, rounds: opts.rounds ?? DEFAULT_CONFIG.rounds }, room.obstacles ?? []);
  const session: GameSession = {
    state,
    ids,
    sentSegments: 0,
    pending: [...state.events],
    bots,
    sentWipes: 0,
    mode,
    pilots,
    people: playing,
    clock: 0,
    dropReadyAt: new Map(),
  };
  room.mode = 'estela';
  room.game = session;
  room.paused = false;
  room.dirty = true;
  return session;
}

export function endGame(room: Room): void {
  room.mode = 'lobby';
  room.game = null;
  room.paused = false;
  room.dirty = true;
}

/** Línea que maneja esta persona (en pareja, la de su pareja). */
export function lineOf(session: GameSession, playerId: string): string {
  return session.pilots.get(playerId)?.line ?? playerId;
}

export function gameInput(session: GameSession, playerId: string, action: Action, pressed: boolean): void {
  const pilot = session.pilots.get(playerId);
  const line = session.state.lines.get(lineOf(session, playerId));
  if (!line) return;
  // Fantasmas: con la mesa fuera, A suelta un orbe (uno cada GHOST_DROP_EVERY segundos).
  if (action === 'a') {
    if (!pressed || session.mode !== 'fantasmas' || line.alive) return;
    if (session.clock < (session.dropReadyAt.get(playerId) ?? 0)) return;
    const orb = ghostOrb(session.state);
    if (!orb) return;
    session.dropReadyAt.set(playerId, session.clock + GHOST_DROP_EVERY);
    session.pending.push({ type: 'drop', id: playerId, kind: orb.kind, x: orb.x, y: orb.y });
    return;
  }
  // Pareja: cada uno solo su lado.
  if (pilot?.only && action !== pilot.only) return;
  estelaInput(session.state, line.id, action, pressed);
}

export function stepGame(session: GameSession, dt: number): void {
  const before = session.state.round;
  session.clock += dt;
  // Fantasmas: avisar al celular cuando ya puede soltar otro orbe.
  for (const [id, at] of session.dropReadyAt) {
    if (session.clock < at) continue;
    session.dropReadyAt.delete(id);
    session.pending.push({ type: 'ghostReady', id });
  }
  for (const [id, bot] of session.bots) {
    const { left, right } = botSteer(session.state, id, bot.memory, BOT_NORMAL);
    estelaInput(session.state, id, 'left', left);
    estelaInput(session.state, id, 'right', right);
  }
  estelaTick(session.state, dt);
  if (session.state.round !== before) session.sentSegments = 0; // ronda nueva: la pantalla borra
  if (session.state.wipes !== session.sentWipes) {
    session.sentWipes = session.state.wipes; // Borrón: la pantalla borra y redibuja lo que haya
    session.sentSegments = 0;
  }
  session.pending.push(...session.state.events);
}

/** Foto para la pantalla: estado actual + segmentos que todavía no tiene + eventos pendientes. */
export function buildFrame(session: GameSession, room: Room): EstelaFrame {
  const s = session.state;
  const index = new Map(session.ids.map((id, i) => [id, i]));
  const segments: number[] = [];
  for (let i = session.sentSegments; i < s.segments.length; i++) {
    const seg = s.segments[i]!;
    segments.push(r1(seg.x1), r1(seg.y1), r1(seg.x2), r1(seg.y2), index.get(seg.owner) ?? 0);
  }
  const frame: EstelaFrame = {
    phase: s.phase,
    paused: room.paused,
    time: s.time,
    round: s.round,
    rounds: s.config.rounds,
    countdown: s.config.countdown,
    speed: speedAt(s),
    width: s.config.width,
    height: s.config.height,
    trailWidth: s.config.trailWidth,
    lines: session.ids.map((id) => {
      const line = s.lines.get(id)!;
      const player = room.players.get(id) ?? session.bots.get(id);
      // Pareja: la línea lleva los dos nombres.
      const partner = [...session.pilots].find(([pid, p]) => p.line === id && pid !== id)?.[0];
      const partnerName = partner ? room.players.get(partner)?.name : undefined;
      return {
        id,
        name: partnerName ? `${player?.name ?? '—'} + ${partnerName}` : (player?.name ?? '—'),
        look: player?.look ?? { color: 'white', shape: 'circle' },
        bot: session.bots.has(id),
        turbo: isTurbo(s, line),
        ghost: isGhost(s, line),
        x: r1(line.x),
        y: r1(line.y),
        angle: line.angle,
        alive: line.alive,
        inGap: line.inGap,
      };
    }),
    orbs: s.orbs.map((o) => ({ id: o.id, kind: o.kind, x: r1(o.x), y: r1(o.y) })),
    segmentStart: session.sentSegments,
    segments,
    scores: standings(s),
    roundWinner: s.roundWinner,
    matchWinner: s.matchWinner,
    events: session.pending,
  };
  session.sentSegments = s.segments.length;
  session.pending = [];
  return frame;
}

/** Qué debe mostrar el celular de este jugador. */
export function statusFor(room: Room, playerId: string): PlayerStatus {
  if (room.mode === 'invitado' && room.guest) {
    const { game, players } = room.guest;
    return {
      mode: 'invitado',
      state: players.includes(playerId) ? 'alive' : 'waiting',
      paused: false,
      buttons: game.buttons.map((b) => b.action),
      labels: Object.fromEntries(game.buttons.map((b) => [b.action, b.label])),
      ...(game.gestures ? { gestures: true } : {}),
    };
  }
  if (room.mode === 'trazo' && room.trazo) return trazoStatus(room.trazo, room, playerId);
  if (room.mode === 'oruga' && room.oruga) return orugaStatus(room.oruga, room, playerId);
  const session = room.game;
  if (room.mode === 'lobby' || !session) return { mode: 'lobby', state: 'lobby', paused: false, buttons: LOBBY_BUTTONS };
  const line = session.state.lines.get(lineOf(session, playerId));
  const pilot = session.pilots.get(playerId);
  const base = { mode: room.mode, paused: room.paused, buttons: pilot?.only ? [pilot.only] : ESTELA_BUTTONS };
  if (!line) return { ...base, state: 'waiting' };
  if (!line.alive && session.mode === 'fantasmas' && session.state.phase === 'playing') {
    const ready = session.clock >= (session.dropReadyAt.get(playerId) ?? 0);
    return { ...base, state: 'out', buttons: ['a'], labels: { a: ready ? 'Soltar orbe' : 'Recargando…' }, note: 'Eres fantasma: suelta un orbe cada 5 s' };
  }
  if (pilot?.only && session.state.phase !== 'matchOver') {
    const partner = [...session.pilots].find(([pid, p]) => p.line === pilot.line && pid !== playerId)?.[0];
    const name = partner ? room.players.get(partner)?.name : undefined;
    const side = pilot.only === 'left' ? 'izquierda' : 'derecha';
    return { ...base, state: line.alive ? 'alive' : 'out', note: `En pareja${name ? ` con ${name}` : ''}: tú giras a la ${side}` };
  }
  return { ...base, state: line.alive ? 'alive' : 'out' };
}

/**
 * Vibraciones que tocan por cada evento (ESTELA.md: corta al empezar, larga al chocar, doble al ganar).
 * `crew` reparte lo de una línea entre quienes la manejan (pareja).
 */
export function buzzesFor(events: EstelaEventView[], ids: string[], crew: (line: string) => string[] = (l) => [l]): { id: string; pattern: number[] }[] {
  const raw = buzzesForLines(events, ids);
  return raw.flatMap((b) => crew(b.id).map((id) => ({ id, pattern: b.pattern })));
}

function buzzesForLines(events: EstelaEventView[], ids: string[]): { id: string; pattern: number[] }[] {
  const out: { id: string; pattern: number[] }[] = [];
  for (const e of events) {
    if (e.type === 'go') for (const id of ids) out.push({ id, pattern: [40] });
    else if (e.type === 'crash') out.push({ id: e.id, pattern: [300] });
    else if (e.type === 'bounce') out.push({ id: e.id, pattern: [40] });
    else if ((e.type === 'roundWin' || e.type === 'matchWin') && e.id) out.push({ id: e.id, pattern: [60, 80, 60] });
    else if (e.type === 'orb') out.push({ id: e.id, pattern: [25, 40, 25] });
    else if (e.type === 'ghostReady') out.push({ id: e.id, pattern: [20] });
  }
  return out;
}

/** Personas que manejan la línea `line` (en pareja, las dos). */
export function crewOf(session: GameSession, line: string): string[] {
  const crew = [...session.pilots].filter(([, p]) => p.line === line).map(([id]) => id);
  return crew.length ? crew : [line];
}

const r1 = (v: number) => Math.round(v * 10) / 10;
