// Puente entre una sala y una partida de TRAZO. Puro: sin red (index.ts manda lo que esto arma).
// Las superficies salen de la calibración del lugar al empezar (D-021).

import {
  aimOf,
  buildPlanes,
  TRAZO_MAPS,
  CONFIG,
  createState,
  FOE_SPEC,
  meta,
  OBSTACLE,
  stageBiome,
  VS,
  PROJ_H,
  PROJ_W,
  onInput as trazoInput,
  standings,
  tick as trazoTick,
  WEAPON_SPEC,
  type Input,
  type Mode,
  type TrazoState,
} from '@raster/games/trazo';
import type { Action, CalibrationState, PlayerStatus, TrazoEventView, TrazoFrame } from '@raster/shared';
import type { Room } from './room.ts';

export interface TrazoSession {
  state: TrazoState;
  /** Jugadores (héroes), en orden. */
  ids: string[];
  pending: TrazoEventView[];
}

// 2026-12-14: saltar va en su propio botón (B); arriba y abajo apuntan (pedido del dueño).
export const TRAZO_BUTTONS: Action[] = ['up', 'down', 'left', 'right', 'a', 'b'];
export const TRAZO_LABELS: Partial<Record<Action, string>> = { a: 'Atacar', b: 'Saltar' };

/** Empieza TRAZO con los conectados (1 a 4) sobre las superficies calibradas. null si no hay nadie. */
let mapTurn = 0;

export function startTrazo(
  room: Room,
  seed: number,
  calibration: Pick<CalibrationState, 'corners' | 'faces'> & { objects?: CalibrationState['objects'] },
  mode: Mode = 'coop',
): TrazoSession | null {
  const players = [...room.players.values()]
    .filter((p) => p.connected)
    .sort((a, b) => a.lookIndex - b.lookIndex)
    .slice(0, meta.maxPlayers);
  if (players.length < meta.minPlayers) return null;
  // Los mapas se turnan entre partidas; el primero es "Torres".
  const map = TRAZO_MAPS[mapTurn++ % TRAZO_MAPS.length]!;
  const planes = buildPlanes(calibration.corners, calibration.faces ?? [], map, calibration.objects ?? []);
  for (const p of room.players.values()) {
    p.held.clear();
    p.vx = 0;
    p.vy = 0;
  }
  const state = createState(
    planes,
    players.map((p) => ({ id: p.id, name: p.name })),
    seed,
    mode,
  );
  const session: TrazoSession = { state, ids: players.map((p) => p.id), pending: [] };
  room.mode = 'trazo';
  room.trazo = session;
  room.paused = false;
  room.dirty = true;
  return session;
}

export function endTrazo(room: Room): void {
  room.mode = 'lobby';
  room.trazo = null;
  room.paused = false;
  room.dirty = true;
}

export function trazoGameInput(session: TrazoSession, playerId: string, action: Action, pressed: boolean): void {
  trazoInput(session.state, playerId, action as Input, pressed);
  // Lo que pasa al apretar (el corte del arma) se guarda ya: el próximo paso de la lógica vacía la lista.
  if (session.state.events.length) {
    session.pending.push(...session.state.events);
    session.state.events = [];
  }
}

export function stepTrazo(session: TrazoSession, dt: number): void {
  trazoTick(session.state, dt);
  session.pending.push(...session.state.events);
}

export function trazoOver(session: TrazoSession): boolean {
  return session.state.phase === 'won' || session.state.phase === 'lost';
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const r4 = (v: number) => Math.round(v * 1e4) / 1e4;

/** Foto para la pantalla. */
export function buildTrazoFrame(session: TrazoSession, room: Room): TrazoFrame {
  const s = session.state;
  const frame: TrazoFrame = {
    phase: s.phase,
    phaseTime: s.time - s.phaseAt,
    time: s.time,
    paused: room.paused,
    wave: s.wave,
    waves: CONFIG.waves,
    mode: s.mode,
    ...(s.mode === 'vs' ? { vs: { target: VS.target, roundWinner: s.roundWinner, winner: s.winner, rest: VS.rest } } : {}),
    // En el respiro ya se ve el lugar de la oleada (o ronda) que viene.
    biome: stageBiome(s),
    proj: { w: PROJ_W, h: PROJ_H },
    planes: s.planes.map((p) => ({
      name: p.name,
      quad: p.quad.flatMap((q) => [r4(q.x / PROJ_W), r4(q.y / PROJ_H)]),
      w: r1(p.w),
      h: r1(p.h),
      ledges: p.ledges.flatMap((l) => [r1(l.x1), r1(l.y1), r1(l.x2), r1(l.y2)]),
      blocks: p.blocks.flatMap((k) => [r1(k.x1), r1(k.top), r1(k.x2), r1(k.bottom)]),
      hazards: p.hazards.flatMap((k) => [r1(k.x1), r1(k.top), r1(k.x2), r1(k.bottom)]),
      springs: p.ledges.filter((l) => l.bounce).flatMap((l) => [r1(l.x1), r1(l.y1), r1(l.x2), r1(l.y2)]),
      ...(p.shapes?.length ? { shapes: p.shapes.map((s) => ({ role: s.role, pts: s.pts.flatMap((q) => [q.x, q.y]) })) } : {}),
    })),
    heroes: session.ids.flatMap((id) => {
      const h = s.heroes.get(id);
      if (!h) return [];
      const player = room.players.get(id);
      const since = s.time - h.attackAt;
      return [
        {
          id,
          name: player?.name ?? h.name,
          look: player?.look ?? { color: 'white', shape: 'circle' },
          plane: h.plane,
          x: r1(h.x),
          y: r1(h.y),
          vx: r1(h.vx),
          vy: r1(h.vy),
          face: h.face,
          ground: h.ground,
          weapon: h.weapon,
          atk: since < WEAPON_SPEC[h.weapon].cooldown + 0.4 ? Math.round(since * 1000) / 1000 : -1,
          combo: h.combo,
          lives: Math.max(0, h.lives),
          score: h.score,
          kills: h.kills,
          alive: h.alive,
          inv: h.alive && s.time < h.invulnerableUntil,
          aim: Math.round(aimOf(s, h) * 1000) / 1000,
          ammo: h.ammo,
          ammoMax: WEAPON_SPEC[h.weapon].gun?.ammo ?? -1,
          ...(s.mode === 'vs' ? { wins: s.wins.get(id) ?? 0 } : {}),
        },
      ];
    }),
    foes: [...s.foes.values()].map((f) => ({
      id: f.id,
      kind: f.kind,
      plane: f.plane,
      x: r1(f.x),
      y: r1(f.y),
      vx: r1(f.vx),
      vy: r1(f.vy),
      face: f.face,
      ground: f.ground,
      hp: f.hp,
      maxHp: f.maxHp,
      windup: f.windupAt >= 0 ? Math.min(1, (s.time - f.windupAt) / FOE_SPEC[f.kind].windup) : -1,
      spawn: Math.max(0, Math.min(1, 1 - (f.readyAt - s.time) / 0.5)),
      scale: f.scale,
    })),
    arrows: s.arrows.map((a) => ({ id: a.id, plane: a.plane, x: r1(a.x), y: r1(a.y), vx: r1(a.vx), vy: r1(a.vy), foe: a.foe, kind: a.kind, by: a.owner })),
    drops: s.drops.map((d) => ({ id: d.id, plane: d.plane, x: r1(d.x), y: r1(d.y), weapon: d.weapon, left: r1(Math.max(0, CONFIG.dropLife - (s.time - d.born))) })),
    obstacles: s.obstacles.map((o) => ({
      id: o.id,
      kind: o.kind,
      plane: o.plane,
      x: r1(o.x),
      y: r1(o.y),
      vx: r1(o.vx),
      r: o.r,
      warn: s.time >= o.activeAt ? 1 : Math.round((1 - (o.activeAt - s.time) / OBSTACLE[o.kind].warn) * 100) / 100,
      age: Math.max(0, Math.round((s.time - o.activeAt) * 100) / 100),
      ...(o.kind === 'llama' ? { burn: OBSTACLE.llama.burn } : {}),
    })),
    events: session.pending,
  };
  session.pending = [];
  return frame;
}

/** Qué muestra el celular en TRAZO: las 5 teclas con sus nombres. */
export function trazoStatus(session: TrazoSession, room: Room, playerId: string): PlayerStatus {
  const h = session.state.heroes.get(playerId);
  const base = { mode: 'trazo' as const, paused: room.paused, buttons: TRAZO_BUTTONS, labels: TRAZO_LABELS };
  if (!h) return { ...base, state: 'waiting' };
  return { ...base, state: h.alive || h.lives > 0 ? 'alive' : 'out' };
}

/** Vibraciones: corta al golpear, larga al caer, doble al ganar o recuperar una vida. */
export function trazoBuzzes(events: TrazoEventView[], ids: string[]): { id: string; pattern: number[] }[] {
  const out: { id: string; pattern: number[] }[] = [];
  for (const e of events) {
    if (e.type === 'kill' && ids.includes(e.by)) out.push({ id: e.by, pattern: [30] });
    else if (e.type === 'heroDown') out.push({ id: e.id, pattern: [250] });
    else if (e.type === 'life') out.push({ id: e.id, pattern: [40, 60, 40] });
    else if (e.type === 'won') for (const id of e.winner ? [e.winner] : ids) out.push({ id, pattern: [60, 80, 60] });
    else if (e.type === 'round' && e.winner) out.push({ id: e.winner, pattern: [40, 60, 40] });
    else if (e.type === 'pickup') out.push({ id: e.id, pattern: [20, 30, 20] });
  }
  return out;
}

/** Resultado para la tabla de la noche. */
export function trazoResults(session: TrazoSession): { id: string; points: number; won: boolean }[] {
  const s = session.state;
  const won = s.phase === 'won';
  return standings(s).map((r) => ({ id: r.id, points: r.score, won: won && (s.mode === 'coop' || r.id === s.winner) }));
}
