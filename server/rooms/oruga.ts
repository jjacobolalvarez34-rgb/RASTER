// Puente entre una sala y una partida de ORUGA (docs/juegos/ORUGA.md, D-072). Puro: sin red
// (index.ts manda lo que esto arma). Por ahora se juega en la pared calibrada (las caras de la caja
// vienen en un paso siguiente).

import { aimAt, ARMS, type BotLevel, CONFIG, createState, meta, onInput as orugaInput, powerAt, tick as orugaTick, type Input, type OrugaState } from '@raster/games/oruga';
import { buildPlanes, PROJ_H, PROJ_W } from '@raster/games/volumen';
import { lookAt, TEAM_COLOR_NAME, type Action, type CalibrationState, type Look, type OrugaEventView, type OrugaFrame, type PlayerStatus } from '@raster/shared';
import type { Room } from './room.ts';

export interface OrugaSession {
  state: OrugaState;
  /** Jugadores (tanques), en orden. */
  ids: string[];
  pending: OrugaEventView[];
  /** Última versión de la tierra que se mandó a la pantalla, y cuándo. */
  sentGround: number;
  sentGroundAt: number;
  /** Bots (jugar solo): nombre y color de cada uno. */
  bots: Map<string, { name: string; look: Look }>;
}

/** Con una sola persona, ORUGA trae estos bots (docs/juegos/ORUGA.md: "1 contra 1 o 2 bots"). */
export const SOLO_BOTS = 2;

export const ORUGA_BUTTONS: Action[] = ['up', 'down', 'left', 'right', 'a', 'b'];
// B: el poder guardado o, sin poder, cambiar entre el cañón y el arma de caja (un tanque no salta).
export const ORUGA_LABELS: Partial<Record<Action, string>> = { a: 'Disparar', b: 'Cambiar' };

/** Cada cuánto viaja la tierra aunque no cambie (por si una pantalla se conectó a mitad). */
const GROUND_EVERY = 1;

/** Empieza ORUGA con los conectados (1 a 4) en la pared calibrada. null si no hay nadie. */
export type OrugaMode = 'vs' | 'equipos';

/**
 * Empieza ORUGA. `vs`: todos contra todos (solo, contra 2 bots). `equipos`: las personas juntas contra
 * bots que completan los 4 tanques (al menos uno).
 */
export function startOruga(
  room: Room,
  seed: number,
  calibration: Pick<CalibrationState, 'corners'> & { objects?: CalibrationState['objects'] },
  mode: OrugaMode = 'vs',
  level: BotLevel = 'normal',
): OrugaSession | null {
  const players = [...room.players.values()]
    .filter((p) => p.connected)
    .sort((a, b) => a.lookIndex - b.lookIndex)
    .slice(0, mode === 'equipos' ? meta.maxPlayers - 1 : meta.maxPlayers);
  if (players.length < meta.minPlayers) return null;
  const wall = buildPlanes(calibration.corners, [], 'repisas', calibration.objects ?? [])[0];
  if (!wall) return null;
  // Las repisas bajas del mapa quedan metidas en las lomas y tapan a los tanques: fuera.
  const clear = wall.h * (1 - CONFIG.hillMax) - 60;
  wall.ledges = wall.ledges.filter((l) => Math.max(l.y1, l.y2) < clear);
  for (const p of room.players.values()) {
    p.held.clear();
    p.vx = 0;
    p.vy = 0;
  }
  // Solo: bots con los colores que no usa nadie.
  const bots: OrugaSession['bots'] = new Map();
  // Juntos contra la máquina: en fácil, tantos bots como personas; en normal, uno más; en difícil, los que completan 4.
  const fill = meta.maxPlayers - players.length;
  const teamBots = level === 'facil' ? players.length : level === 'normal' ? players.length + 1 : fill;
  const wanted = mode === 'equipos' ? Math.max(1, Math.min(fill, teamBots)) : players.length === 1 ? SOLO_BOTS : 0;
  if (wanted > 0) {
    const used = new Set(players.map((p) => p.look.color));
    for (let i = 0; bots.size < wanted && i < 12; i++) {
      const look = lookAt(i);
      if (used.has(look.color)) continue;
      used.add(look.color);
      bots.set(`bot-${bots.size + 1}`, { name: `Bot ${TEAM_COLOR_NAME[look.color]}`, look });
    }
  }
  const state = createState(
    wall,
    [...players.map((p) => ({ id: p.id, name: p.name })), ...[...bots].map(([id, b]) => ({ id, name: b.name, bot: true }))],
    seed,
    mode === 'equipos',
    level,
  );
  const session: OrugaSession = { state, ids: [...players.map((p) => p.id), ...bots.keys()], pending: [], sentGround: 0, sentGroundAt: -Infinity, bots };
  room.mode = 'oruga';
  room.oruga = session;
  room.paused = false;
  room.dirty = true;
  return session;
}

export function endOruga(room: Room): void {
  room.mode = 'lobby';
  room.oruga = null;
  room.paused = false;
  room.dirty = true;
}

export function orugaGameInput(session: OrugaSession, playerId: string, action: Action, pressed: boolean): void {
  orugaInput(session.state, playerId, action as Input, pressed);
  // El disparo pasa al soltar A: se guarda ya, porque el próximo paso de la lógica vacía la lista.
  if (session.state.events.length) {
    session.pending.push(...session.state.events);
    session.state.events = [];
  }
}

/** Apuntar con el stick derecho o el mouse (ángulo en la pared). */
export function orugaAim(session: OrugaSession, playerId: string, angle: number): void {
  aimAt(session.state, playerId, angle);
}

export function stepOruga(session: OrugaSession, dt: number): void {
  orugaTick(session.state, dt);
  session.pending.push(...session.state.events);
}

export function orugaOver(session: OrugaSession): boolean {
  return session.state.phase === 'over';
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const r4 = (v: number) => Math.round(v * 1e4) / 1e4;

/** Foto para la pantalla. La tierra viaja solo si cambió (o cada tanto). */
export function buildOrugaFrame(session: OrugaSession, room: Room): OrugaFrame {
  const s = session.state;
  const p = s.plane;
  const sendGround = session.sentGround !== s.groundVersion || s.time - session.sentGroundAt >= GROUND_EVERY;
  if (sendGround) {
    session.sentGround = s.groundVersion;
    session.sentGroundAt = s.time;
  }
  const frame: OrugaFrame = {
    phase: s.phase,
    phaseTime: r3(s.time - s.phaseAt),
    paused: room.paused,
    round: s.round,
    target: CONFIG.target,
    roundWinner: s.roundWinner,
    winner: s.winner,
    plane: {
      name: p.name,
      quad: p.quad.flatMap((q) => [r4(q.x / PROJ_W), r4(q.y / PROJ_H)]),
      w: r1(p.w),
      h: r1(p.h),
      ledges: p.ledges.flatMap((l) => [r1(l.x1), r1(l.y1), r1(l.x2), r1(l.y2)]),
      blocks: p.blocks.flatMap((k) => [r1(k.x1), r1(k.top), r1(k.x2), r1(k.bottom)]),
      ...(p.shapes?.length ? { shapes: p.shapes.map((sh) => ({ role: sh.role, pts: sh.pts.flatMap((q) => [q.x, q.y]) })) } : {}),
    },
    hp: CONFIG.hp,
    ...(s.teams ? { teams: true } : {}),
    ...(s.water < p.h ? { water: r1(s.water) } : {}),
    groundVersion: s.groundVersion,
    ...(sendGround ? { ground: s.ground.map(r1) } : {}),
    col: CONFIG.col,
    tanks: session.ids.flatMap((id) => {
      const t = s.tanks.get(id);
      if (!t) return [];
      const person = room.players.get(id);
      const player = person ?? session.bots.get(id);
      return [
        {
          id,
          name: player?.name ?? t.name,
          look: player?.look ?? { color: 'white', shape: 'circle' },
          ...(person?.tank ? { style: person.tank } : {}),
          ...(t.bot ? { bot: true } : {}),
          x: r1(t.x),
          y: r1(t.y),
          vx: r1(t.vx),
          face: t.face,
          ground: t.ground,
          hp: Math.max(0, t.hp),
          alive: t.alive,
          aim: r3(t.aim),
          power: t.chargeAt >= 0 ? r3(powerAt(t.chargeAt, s.time)) : -1,
          weapon: t.weapon,
          ammo: t.weapon === 'canon' ? 0 : t.ammo,
          perk: t.power,
          shield: s.time < t.shieldUntil,
          anchor: s.time < t.anchorUntil,
          turbo: s.time < t.turboUntil,
          stash: t.stash,
          double: t.double,
          wins: t.wins,
          kills: t.kills,
          score: t.score,
        },
      ];
    }),
    shells: s.shells.map((b) => ({ id: b.id, x: r1(b.x), y: r1(b.y), vx: r1(b.vx), vy: r1(b.vy), by: b.owner, kind: b.kind, ...(b.drilled ? { drill: true } : {}) })),
    crates: s.crates.map((c) => ({ id: c.id, x: r1(c.x), y: r1(c.y), landed: c.landed, ...(c.weapon ? { weapon: c.weapon } : {}), ...(c.power ? { power: c.power } : {}) })),
    mines: s.mines.map((m) => ({ id: m.id, x: r1(m.x), y: r1(m.y), armed: s.time >= m.armAt, by: m.owner })),
    beams: s.beams.map((r) => ({ id: r.id, x: r1(r.x), y: r1(r.y), dx: r3(r.dx), dy: r3(r.dy), warn: r3(Math.min(1, 1 - (r.at - s.time) / ARMS.beamWarn)), by: r.owner })),
    events: session.pending,
  };
  session.pending = [];
  return frame;
}

/** Qué muestra el celular en ORUGA: las 6 teclas con sus nombres. */
export function orugaStatus(session: OrugaSession, room: Room, playerId: string): PlayerStatus {
  const t = session.state.tanks.get(playerId);
  // B dice "Poder" si tiene uno guardado (si no, salta).
  const labels = t?.power ? { ...ORUGA_LABELS, b: 'Poder' } : ORUGA_LABELS;
  const base = { mode: 'oruga' as const, paused: room.paused, buttons: ORUGA_BUTTONS, labels };
  if (!t) return { ...base, state: 'waiting' };
  return { ...base, state: t.alive ? 'alive' : 'out' };
}

/** Vibraciones: corta al recibir un golpe, larga al ser destruido, doble al ganar. */
export function orugaBuzzes(events: OrugaEventView[], ids: string[]): { id: string; pattern: number[] }[] {
  const out: { id: string; pattern: number[] }[] = [];
  for (const e of events) {
    if (e.type === 'hit' && ids.includes(e.id)) out.push({ id: e.id, pattern: [40] });
    else if (e.type === 'destroyed') {
      out.push({ id: e.id, pattern: [250] });
      if (e.by) out.push({ id: e.by, pattern: [30, 40, 30] });
    } else if (e.type === 'roundOver' && e.winner) out.push({ id: e.winner, pattern: [40, 60, 40] });
    else if (e.type === 'over') out.push({ id: e.winner, pattern: [60, 80, 60, 80, 60] });
    else if (e.type === 'pickup') out.push({ id: e.id, pattern: [20, 30, 20] });
  }
  return out;
}

/** Resultado para la tabla de la noche: rondas ganadas y tanques destruidos. */
export function orugaResults(session: OrugaSession): { id: string; points: number; roundWins: number; won: boolean }[] {
  const s = session.state;
  return session.ids.flatMap((id) => {
    const t = s.tanks.get(id);
    // Los bots no van a la tabla de la noche.
    return t && !session.bots.has(id) ? [{ id, points: t.score, roundWins: t.wins, won: s.winner === id }] : [];
  });
}
