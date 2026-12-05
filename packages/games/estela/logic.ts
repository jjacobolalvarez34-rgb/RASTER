// Estela — lógica pura (docs/juegos/ESTELA.md). Sin DOM ni red: corre en el servidor y se prueba sola.
// Determinista: misma semilla + mismas intenciones = mismo resultado.

import { blocked, touch, type Obstacle } from './obstacles.ts';

export interface EstelaConfig {
  width: number;
  height: number;
  /** Velocidad base, unidades por segundo. */
  baseSpeed: number;
  /** Cada cuántos segundos sube la velocidad, y cuánto (multiplica). */
  speedUpEvery: number;
  speedUpFactor: number;
  /** Velocidad de giro, radianes por segundo (radio de giro = velocidad / giro). */
  turnRate: number;
  /** Radio de choque de la cabeza y grosor de la estela, en unidades. */
  headRadius: number;
  trailWidth: number;
  /** Hueco en la estela cada 2 a 4 s, de esta duración. */
  gapMin: number;
  gapMax: number;
  gapDuration: number;
  /** Para no chocar con la propia estela recién dibujada al girar. */
  selfIgnoreSeconds: number;
  countdown: number;
  roundEndPause: number;
  /**
   * Partida al mejor de N rondas: gana la primera mesa que gana más de la mitad
   * (con 5, la primera en ganar 3). Si nadie llega, gana quien tenga más puntos;
   * con empate arriba se juega una ronda más.
   */
  rounds: number;
  /** Poderes (orbes): aparecen cada orbEveryMin a orbEveryMax segundos, máximo orbMax a la vez. */
  orbs: boolean;
  orbEveryMin: number;
  orbEveryMax: number;
  orbMax: number;
  orbRadius: number;
  /** Turbo: multiplica la velocidad por turboFactor durante turboSeconds. */
  turboFactor: number;
  turboSeconds: number;
  /** Fantasma: atraviesa estelas (no el borde ni otras cabezas) durante ghostSeconds, sin dejar estela. */
  ghostSeconds: number;
}

export const DEFAULT_CONFIG: EstelaConfig = {
  width: 1600,
  height: 900,
  baseSpeed: 170,
  speedUpEvery: 10,
  speedUpFactor: 1.08,
  turnRate: 2.8,
  headRadius: 6,
  trailWidth: 8,
  gapMin: 2,
  gapMax: 4,
  gapDuration: 0.22,
  selfIgnoreSeconds: 0.25,
  countdown: 3,
  roundEndPause: 3,
  rounds: 5,
  orbs: true,
  orbEveryMin: 8,
  orbEveryMax: 12,
  orbMax: 2,
  orbRadius: 18,
  turboFactor: 1.6,
  turboSeconds: 3,
  ghostSeconds: 2,
};

export type OrbKind = 'turbo' | 'fantasma' | 'borron';
export const ORB_KINDS: readonly OrbKind[] = ['turbo', 'fantasma', 'borron'];

export interface Orb {
  id: number;
  kind: OrbKind;
  x: number;
  y: number;
}

export type Phase = 'countdown' | 'playing' | 'roundOver' | 'matchOver';

export interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  owner: string;
  /** Segundo de la ronda en que se dibujó. */
  t: number;
}

export interface Line {
  id: string;
  alive: boolean;
  x: number;
  y: number;
  angle: number;
  left: boolean;
  right: boolean;
  inGap: boolean;
  gapUntil: number;
  nextGapAt: number;
  /** Hasta qué segundo de la ronda dura el turbo y el fantasma. */
  turboUntil: number;
  ghostUntil: number;
  /** Acaba de rebotar en un objeto de rebote: no vuelve a rebotar hasta este segundo. */
  bounceUntil: number;
}

export type EstelaEvent =
  | { type: 'roundStart'; round: number }
  | { type: 'go' }
  | { type: 'crash'; id: string; x: number; y: number }
  | { type: 'bounce'; id: string; x: number; y: number }
  | { type: 'orb'; id: string; kind: OrbKind; x: number; y: number }
  | { type: 'roundWin'; id: string | null }
  | { type: 'matchWin'; id: string };

export interface EstelaState {
  config: EstelaConfig;
  phase: Phase;
  /** Segundos desde que empezó la fase actual. */
  time: number;
  round: number;
  rng: number;
  order: string[];
  lines: Map<string, Line>;
  segments: Segment[];
  grid: Map<number, number[]>;
  /** Orbes en la pared y cuándo sale el próximo. */
  orbs: Orb[];
  nextOrbAt: number;
  orbSeq: number;
  /** Azar aparte para los orbes: así no cambian los huecos de una semilla. */
  orbRng: number;
  /** Cuántas veces se borró la pared en la ronda (Borrón): la pantalla redibuja desde cero. */
  wipes: number;
  /** Objetos reales de la pared (D-023): chocan o rebotan. */
  obstacles: Obstacle[];
  scores: Map<string, number>;
  /** Rondas ganadas por cada mesa. */
  roundWins: Map<string, number>;
  roundWinner: string | null;
  matchWinner: string | null;
  /** Eventos de este tick (los consume el servidor para la pantalla y los celulares). */
  events: EstelaEvent[];
}

// ─── Azar determinista (mulberry32) ─────────────────────────────────────────
function random(state: EstelaState, stream: 'rng' | 'orbRng' = 'rng'): number {
  let t = (state[stream] = (state[stream] + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (s: EstelaState, a: number, b: number, stream: 'rng' | 'orbRng' = 'rng') =>
  a + random(s, stream) * (b - a);

// ─── Rejilla espacial para que los choques sean rápidos con 6 mesas ─────────
const CELL = 40;
const cellKey = (cx: number, cy: number) => cy * 10_000 + cx;

function addSegment(state: EstelaState, seg: Segment): void {
  const index = state.segments.push(seg) - 1;
  const pad = state.config.trailWidth;
  const x0 = Math.floor((Math.min(seg.x1, seg.x2) - pad) / CELL);
  const x1 = Math.floor((Math.max(seg.x1, seg.x2) + pad) / CELL);
  const y0 = Math.floor((Math.min(seg.y1, seg.y2) - pad) / CELL);
  const y1 = Math.floor((Math.max(seg.y1, seg.y2) + pad) / CELL);
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      const key = cellKey(cx, cy);
      const list = state.grid.get(key);
      if (list) list.push(index);
      else state.grid.set(key, [index]);
    }
  }
}

function distToSegment(px: number, py: number, s: Segment): number {
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((px - s.x1) * dx + (py - s.y1) * dy) / len2)) : 0;
  return Math.hypot(px - (s.x1 + t * dx), py - (s.y1 + t * dy));
}

function hitsTrail(state: EstelaState, line: Line): boolean {
  const { headRadius, trailWidth, selfIgnoreSeconds } = state.config;
  return trailNear(state, line.x, line.y, headRadius + trailWidth / 2, line.id, state.time - selfIgnoreSeconds);
}

/**
 * ¿Hay estela a menos de `reach` del punto? Ignora la estela de `owner` dibujada
 * después de `since` (la recién hecha). La usan los choques, los orbes y los bots.
 */
export function trailNear(
  state: EstelaState,
  x: number,
  y: number,
  reach: number,
  owner?: string,
  since = Infinity,
): boolean {
  // Las celdas que toca el círculo de alcance (los segmentos ya vienen con margen trailWidth).
  const pad = Math.max(0, reach - state.config.trailWidth);
  const cx0 = Math.floor((x - pad) / CELL);
  const cx1 = Math.floor((x + pad) / CELL);
  const cy0 = Math.floor((y - pad) / CELL);
  const cy1 = Math.floor((y + pad) / CELL);
  for (let cy = cy0; cy <= cy1; cy++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      const list = state.grid.get(cellKey(cx, cy));
      if (!list) continue;
      for (const i of list) {
        const s = state.segments[i]!;
        if (s.owner === owner && s.t > since) continue;
        if (distToSegment(x, y, s) < reach) return true;
      }
    }
  }
  return false;
}

// ─── Partida ────────────────────────────────────────────────────────────────
export function createState(playerIds: string[], seed = 1, config: EstelaConfig = DEFAULT_CONFIG, obstacles: Obstacle[] = []): EstelaState {
  const state: EstelaState = {
    config,
    phase: 'countdown',
    time: 0,
    round: 0,
    rng: seed | 0,
    orbs: [],
    nextOrbAt: 0,
    orbSeq: 0,
    orbRng: (seed ^ 0x5bd1e995) | 0,
    wipes: 0,
    obstacles,
    order: [...playerIds],
    lines: new Map(),
    segments: [],
    grid: new Map(),
    scores: new Map(playerIds.map((id) => [id, 0])),
    roundWins: new Map(playerIds.map((id) => [id, 0])),
    roundWinner: null,
    matchWinner: null,
    events: [],
  };
  startRound(state);
  return state;
}

/** Las líneas salen desde los bordes, repartidas, apuntando hacia el centro. */
function startRound(state: EstelaState): void {
  const { width, height, gapMin, gapMax } = state.config;
  state.round++;
  state.phase = 'countdown';
  state.time = 0;
  state.segments = [];
  state.grid = new Map();
  state.roundWinner = null;
  state.lines = new Map();
  state.orbs = [];
  state.wipes = 0;
  state.nextOrbAt = between(state, state.config.orbEveryMin, state.config.orbEveryMax, 'orbRng');
  const n = state.order.length;
  const offset = random(state) * Math.PI * 2;
  state.order.forEach((id, i) => {
    const a = offset + (i / n) * Math.PI * 2;
    const { x, y } = clearSpot(state, a);
    const angle = Math.atan2(height / 2 - y, width / 2 - x) + between(state, -0.3, 0.3);
    state.lines.set(id, {
      id, alive: true, x, y, angle, left: false, right: false,
      inGap: false, gapUntil: 0, nextGapAt: between(state, gapMin, gapMax), turboUntil: 0, ghostUntil: 0, bounceUntil: 0,
    });
  });
  state.events.push({ type: 'roundStart', round: state.round });
}

/**
 * Lugar de salida en el anillo cerca del borde, en el ángulo `a`. Si ahí hay un objeto real, se
 * busca al lado y más adentro (nunca se sale encima de una repisa).
 */
function clearSpot(state: EstelaState, a: number): { x: number; y: number } {
  const { width, height } = state.config;
  const at = (ang: number, k: number) => ({ x: width / 2 + Math.cos(ang) * (width / 2 - 120) * k, y: height / 2 + Math.sin(ang) * (height / 2 - 90) * k });
  if (!state.obstacles.length) return at(a, 1);
  for (const k of [1, 0.85, 0.7, 0.55, 0.4]) {
    for (let step = 0; step < 12; step++) {
      const ang = a + (step % 2 ? 1 : -1) * Math.ceil(step / 2) * 0.12;
      const p = at(ang, k);
      // Lugar libre alrededor y también hacia adelante (para no chocar al arrancar).
      const ahead = { x: p.x + (width / 2 - p.x) * 0.15, y: p.y + (height / 2 - p.y) * 0.15 };
      if (!blocked(state.obstacles, p.x, p.y, 50) && !blocked(state.obstacles, ahead.x, ahead.y, 30)) return p;
    }
  }
  return at(a, 1);
}

/** Cambia los objetos reales. En la cuenta regresiva, las líneas que quedaron encima se reubican. */
export function setObstacles(state: EstelaState, obstacles: Obstacle[]): void {
  state.obstacles = obstacles;
  if (state.phase !== 'countdown') return;
  const { width, height } = state.config;
  for (const line of state.lines.values()) {
    if (!blocked(obstacles, line.x, line.y, 50)) continue;
    const a = Math.atan2(line.y - height / 2, line.x - width / 2);
    const p = clearSpot(state, a);
    line.x = p.x;
    line.y = p.y;
    line.angle = Math.atan2(height / 2 - p.y, width / 2 - p.x);
  }
}

/** Intención del celular: mantener izquierda o derecha. Lo demás se ignora. */
export function onInput(state: EstelaState, playerId: string, action: string, pressed: boolean): void {
  const line = state.lines.get(playerId);
  if (!line) return;
  if (action === 'left') line.left = pressed;
  else if (action === 'right') line.right = pressed;
}

export function speedAt(state: EstelaState): number {
  const { baseSpeed, speedUpEvery, speedUpFactor } = state.config;
  return baseSpeed * speedUpFactor ** Math.floor(state.time / speedUpEvery);
}

export function tick(state: EstelaState, dt: number): void {
  state.events = [];
  state.time += dt;
  const c = state.config;

  if (state.phase === 'countdown') {
    if (state.time >= c.countdown) {
      state.phase = 'playing';
      state.time = 0;
      state.events.push({ type: 'go' });
    }
    return;
  }
  if (state.phase === 'roundOver') {
    if (state.time >= c.roundEndPause) nextRoundOrEnd(state);
    return;
  }
  if (state.phase === 'matchOver') return;

  // 1. Mover a todas las vivas y dibujar su estela (salvo en los huecos y en fantasma).
  const alive = [...state.lines.values()].filter((l) => l.alive);
  for (const line of alive) {
    const turn = (line.right ? 1 : 0) - (line.left ? 1 : 0);
    line.angle += turn * c.turnRate * dt;
    const speed = lineSpeed(state, line);
    const nx = line.x + Math.cos(line.angle) * speed * dt;
    const ny = line.y + Math.sin(line.angle) * speed * dt;
    if (state.time >= line.nextGapAt) {
      line.gapUntil = state.time + c.gapDuration;
      line.nextGapAt = line.gapUntil + between(state, c.gapMin, c.gapMax);
    }
    line.inGap = state.time < line.gapUntil;
    if (!line.inGap && !isGhost(state, line)) {
      addSegment(state, { x1: line.x, y1: line.y, x2: nx, y2: ny, owner: line.id, t: state.time });
    }
    line.x = nx;
    line.y = ny;
  }

  // 2. Orbes: tomar los que toca una cabeza, y sacar uno nuevo cuando toca.
  if (c.orbs) {
    for (const line of alive) pickOrbs(state, line);
    if (state.time >= state.nextOrbAt) {
      spawnOrb(state);
      state.nextOrbAt = state.time + between(state, c.orbEveryMin, c.orbEveryMax, 'orbRng');
    }
  }

  // 3. Choques: borde, estelas (propia y ajena; en fantasma no) y cabeza contra cabeza.
  const crashed = new Set<string>();
  for (const line of alive) {
    const r = c.headRadius;
    const out = line.x < r || line.y < r || line.x > c.width - r || line.y > c.height - r;
    if (out || (!isGhost(state, line) && hitsTrail(state, line))) crashed.add(line.id);
    // Objetos reales: los sólidos chocan (también en fantasma: son de verdad), los de rebote rebotan.
    for (const o of state.obstacles) {
      const t = touch(o, line.x, line.y, r);
      if (!t) continue;
      if (o.role === 'solido') {
        crashed.add(line.id);
        break;
      }
      if (state.time < line.bounceUntil) continue;
      const dx = Math.cos(line.angle);
      const dy = Math.sin(line.angle);
      const dot = dx * t.nx + dy * t.ny;
      if (dot < 0) line.angle = Math.atan2(dy - 2 * dot * t.ny, dx - 2 * dot * t.nx);
      // De frente volvería por su propia estela y chocaría: sale desviado hacia donde gira.
      if (dot < -0.85) line.angle += (line.right ? 1 : line.left ? -1 : random(state) < 0.5 ? -1 : 1) * 0.6;
      line.x = t.x + t.nx * (r + 1);
      line.y = t.y + t.ny * (r + 1);
      line.bounceUntil = state.time + 0.12;
      state.events.push({ type: 'bounce', id: line.id, x: line.x, y: line.y });
    }
  }
  for (let i = 0; i < alive.length; i++) {
    for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i]!;
      const b = alive[j]!;
      if (Math.hypot(a.x - b.x, a.y - b.y) < c.headRadius * 2) {
        crashed.add(a.id);
        crashed.add(b.id);
      }
    }
  }
  if (crashed.size === 0) return;

  // 4. Puntos: por cada mesa que choca, las que siguen vivas suman 1.
  //    Las que chocan en el mismo instante no suman por las otras.
  for (const id of crashed) {
    const line = state.lines.get(id)!;
    line.alive = false;
    state.events.push({ type: 'crash', id, x: line.x, y: line.y });
  }
  const survivors = alive.filter((l) => !crashed.has(l.id));
  for (const s of survivors) state.scores.set(s.id, state.scores.get(s.id)! + crashed.size);

  // 5. ¿Terminó la ronda? La última viva suma 1 extra.
  if (survivors.length <= 1) {
    const winner = survivors[0]?.id ?? null;
    if (winner) state.scores.set(winner, state.scores.get(winner)! + 1);
    if (winner) state.roundWins.set(winner, state.roundWins.get(winner)! + 1);
    state.roundWinner = winner;
    state.phase = 'roundOver';
    state.time = 0;
    state.events.push({ type: 'roundWin', id: winner });
  }
}

/** Velocidad de una línea: la de la ronda, por el turbo si lo tiene. */
export function lineSpeed(state: EstelaState, line: Line): number {
  return speedAt(state) * (isTurbo(state, line) ? state.config.turboFactor : 1);
}

export const isGhost = (state: EstelaState, line: Line): boolean => state.time < line.ghostUntil;
export const isTurbo = (state: EstelaState, line: Line): boolean => state.time < line.turboUntil;

function pickOrbs(state: EstelaState, line: Line): void {
  const c = state.config;
  const reach = c.headRadius + c.orbRadius;
  for (let i = state.orbs.length - 1; i >= 0; i--) {
    const orb = state.orbs[i]!;
    if (Math.hypot(orb.x - line.x, orb.y - line.y) >= reach) continue;
    state.orbs.splice(i, 1);
    state.events.push({ type: 'orb', id: line.id, kind: orb.kind, x: orb.x, y: orb.y });
    if (orb.kind === 'turbo') line.turboUntil = state.time + c.turboSeconds;
    else if (orb.kind === 'fantasma') line.ghostUntil = state.time + c.ghostSeconds;
    else wipeTrails(state);
  }
}

/** Borrón: la pared queda limpia (las líneas siguen donde están). */
export function wipeTrails(state: EstelaState): void {
  state.segments = [];
  state.grid = new Map();
  state.wipes++;
}

/** Un orbe nuevo en un sitio libre: lejos del borde, de las estelas, de las cabezas y de otros orbes. */
function spawnOrb(state: EstelaState): void {
  if (state.orbs.length >= state.config.orbMax) return;
  placeOrb(state);
}

/** Máximo de orbes en la pared contando los que sueltan los fantasmas. */
export const GHOST_ORB_MAX = 5;

/**
 * Modo fantasmas: una mesa eliminada suelta un orbe al azar en un sitio libre (ESTELA.md).
 * Solo con la ronda en juego y con lugar en la pared. Devuelve el orbe o null.
 */
export function ghostOrb(state: EstelaState): Orb | null {
  if (state.phase !== 'playing' || state.orbs.length >= GHOST_ORB_MAX) return null;
  return placeOrb(state);
}

function placeOrb(state: EstelaState): Orb | null {
  const c = state.config;
  const heads = [...state.lines.values()].filter((l) => l.alive);
  for (let attempt = 0; attempt < 16; attempt++) {
    const x = between(state, 100, c.width - 100, 'orbRng');
    const y = between(state, 100, c.height - 100, 'orbRng');
    const kind = ORB_KINDS[Math.floor(random(state, 'orbRng') * ORB_KINDS.length)]!;
    if (trailNear(state, x, y, c.orbRadius + 30)) continue;
    if (blocked(state.obstacles, x, y, c.orbRadius + 20)) continue;
    if (heads.some((h) => Math.hypot(h.x - x, h.y - y) < 160)) continue;
    if (state.orbs.some((o) => Math.hypot(o.x - x, o.y - y) < 200)) continue;
    const orb = { id: ++state.orbSeq, kind, x, y };
    state.orbs.push(orb);
    return orb;
  }
  return null;
}

/** Saca un orbe a mano (pruebas, y más adelante el modo fantasmas: los eliminados sueltan orbes). */
export function dropOrb(state: EstelaState, kind: OrbKind, x: number, y: number): Orb {
  const orb = { id: ++state.orbSeq, kind, x, y };
  state.orbs.push(orb);
  return orb;
}

function nextRoundOrEnd(state: EstelaState): void {
  const [first, second] = standings(state);
  const needed = Math.floor(state.config.rounds / 2) + 1; // con 5 rondas: 3
  const decidedByWins = !!first && first.wins >= needed;
  const decidedByPoints =
    state.round >= state.config.rounds && !!first && (!second || first.wins > second.wins || first.score > second.score);
  if (first && (decidedByWins || decidedByPoints)) {
    state.phase = 'matchOver';
    state.time = 0;
    state.matchWinner = first.id;
    state.events.push({ type: 'matchWin', id: first.id });
    return;
  }
  startRound(state); // sigue la partida (o ronda extra si hay empate arriba)
}

/** Tabla de posiciones: primero rondas ganadas, luego puntos (empates: orden de entrada). */
export function standings(state: EstelaState): { id: string; score: number; wins: number }[] {
  return state.order
    .map((id) => ({ id, score: state.scores.get(id) ?? 0, wins: state.roundWins.get(id) ?? 0 }))
    .sort((a, b) => b.wins - a.wins || b.score - a.score);
}
