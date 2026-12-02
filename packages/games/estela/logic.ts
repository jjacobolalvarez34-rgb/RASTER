// Estela — lógica pura (docs/juegos/ESTELA.md). Sin DOM ni red: corre en el servidor y se prueba sola.
// Determinista: misma semilla + mismas intenciones = mismo resultado.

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
};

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
}

export type EstelaEvent =
  | { type: 'roundStart'; round: number }
  | { type: 'go' }
  | { type: 'crash'; id: string; x: number; y: number }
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
  scores: Map<string, number>;
  /** Rondas ganadas por cada mesa. */
  roundWins: Map<string, number>;
  roundWinner: string | null;
  matchWinner: string | null;
  /** Eventos de este tick (los consume el servidor para la pantalla y los celulares). */
  events: EstelaEvent[];
}

// ─── Azar determinista (mulberry32) ─────────────────────────────────────────
function random(state: EstelaState): number {
  let t = (state.rng = (state.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (s: EstelaState, a: number, b: number) => a + random(s) * (b - a);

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
  const reach = headRadius + trailWidth / 2;
  const list = state.grid.get(cellKey(Math.floor(line.x / CELL), Math.floor(line.y / CELL)));
  if (!list) return false;
  for (const i of list) {
    const s = state.segments[i]!;
    if (s.owner === line.id && s.t > state.time - selfIgnoreSeconds) continue;
    if (distToSegment(line.x, line.y, s) < reach) return true;
  }
  return false;
}

// ─── Partida ────────────────────────────────────────────────────────────────
export function createState(playerIds: string[], seed = 1, config: EstelaConfig = DEFAULT_CONFIG): EstelaState {
  const state: EstelaState = {
    config,
    phase: 'countdown',
    time: 0,
    round: 0,
    rng: seed | 0,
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
  const n = state.order.length;
  const offset = random(state) * Math.PI * 2;
  state.order.forEach((id, i) => {
    const a = offset + (i / n) * Math.PI * 2;
    const x = width / 2 + Math.cos(a) * (width / 2 - 120);
    const y = height / 2 + Math.sin(a) * (height / 2 - 90);
    const angle = Math.atan2(height / 2 - y, width / 2 - x) + between(state, -0.3, 0.3);
    state.lines.set(id, {
      id, alive: true, x, y, angle, left: false, right: false,
      inGap: false, gapUntil: 0, nextGapAt: between(state, gapMin, gapMax),
    });
  });
  state.events.push({ type: 'roundStart', round: state.round });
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

  // 1. Mover a todas las vivas y dibujar su estela (salvo en los huecos).
  const speed = speedAt(state);
  const alive = [...state.lines.values()].filter((l) => l.alive);
  for (const line of alive) {
    const turn = (line.right ? 1 : 0) - (line.left ? 1 : 0);
    line.angle += turn * c.turnRate * dt;
    const nx = line.x + Math.cos(line.angle) * speed * dt;
    const ny = line.y + Math.sin(line.angle) * speed * dt;
    if (state.time >= line.nextGapAt) {
      line.gapUntil = state.time + c.gapDuration;
      line.nextGapAt = line.gapUntil + between(state, c.gapMin, c.gapMax);
    }
    line.inGap = state.time < line.gapUntil;
    if (!line.inGap) addSegment(state, { x1: line.x, y1: line.y, x2: nx, y2: ny, owner: line.id, t: state.time });
    line.x = nx;
    line.y = ny;
  }

  // 2. Choques: borde, estelas (propia y ajena) y cabeza contra cabeza.
  const crashed = new Set<string>();
  for (const line of alive) {
    const r = c.headRadius;
    const out = line.x < r || line.y < r || line.x > c.width - r || line.y > c.height - r;
    if (out || hitsTrail(state, line)) crashed.add(line.id);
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

  // 3. Puntos: por cada mesa que choca, las que siguen vivas suman 1.
  //    Las que chocan en el mismo instante no suman por las otras.
  for (const id of crashed) {
    const line = state.lines.get(id)!;
    line.alive = false;
    state.events.push({ type: 'crash', id, x: line.x, y: line.y });
  }
  const survivors = alive.filter((l) => !crashed.has(l.id));
  for (const s of survivors) state.scores.set(s.id, state.scores.get(s.id)! + crashed.size);

  // 4. ¿Terminó la ronda? La última viva suma 1 extra.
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
