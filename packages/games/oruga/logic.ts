// ORUGA (docs/juegos/ORUGA.md, D-072): tanques 2D sobre el montaje, todos contra todos por rondas,
// con tierra que se rompe. Puro y determinista: sin DOM, sin red, sin reloj.
//
// Paso 2 del orden de trabajo: tanques que andan por las lomas de la pared, cañón con inercia y
// barra de fuerza, bala en arco, explosión que muerde la tierra y daña, y rondas. Las caras de la
// caja, las armas, las cajas, los poderes y los bots vienen en los pasos siguientes.

import { ledgeY, type Plane } from '../volumen/geometry.ts';

export type Input = 'up' | 'down' | 'left' | 'right' | 'a' | 'b';
export type Phase = 'intro' | 'play' | 'rest' | 'over';

export const CONFIG = {
  gravity: 1400,
  /** Ancho de cada columna de tierra (unidades del juego). */
  col: 4,
  /** Lomas: alto mínimo y máximo de la tierra, como fracción del alto de la pared. */
  hillMin: 0.06,
  hillMax: 0.22,
  speed: 120,
  /** Pendiente más empinada que sube andando (alto por ancho; más empinado, se queda: un cráter atrapa). */
  maxSlope: 1.2,
  /** Al bajar una loma, hasta esta altura por cuadro sigue pegado a la tierra (no "vuela"). */
  maxStep: 7,
  hop: 380,
  hp: 100,
  /** Cañón: de 0 (horizontal) a 85° hacia donde mira; con un resorte que llega, se pasa y vuelve. */
  aimMax: (85 * Math.PI) / 180,
  aimSpeed: 1.4,
  aimStiffness: 60,
  aimDamping: 9,
  /** Barra de fuerza: sube y baja sola mientras se mantiene A (un ciclo completo cada `powerCycle`). */
  powerCycle: 1.6,
  shotMin: 320,
  // Alcance máximo a 45°: v²/g ≈ 1400, casi todo el ancho de la pared (los tanques arrancan a ~1130).
  shotMax: 1400,
  reload: 1.2,
  /** Explosión del cañón: radio del cráter, daño en el centro y alcance del daño (veces el radio). */
  blast: 48,
  damage: 45,
  damageReach: 1.4,
  push: 260,
  /** Medidas del tanque. */
  half: 22,
  height: 18,
  /** Rondas. */
  target: 3,
  intro: 2.5,
  rest: 3,
  safe: 1.5,
};

export interface Tank {
  id: string;
  name: string;
  x: number;
  /** Base de las orugas (en la superficie de la pared, el piso en y = h). */
  y: number;
  vx: number;
  vy: number;
  ground: boolean;
  face: 1 | -1;
  hp: number;
  alive: boolean;
  /** Elevación del cañón (0 = horizontal hacia donde mira) y su resorte. */
  aim: number;
  aimGoal: number;
  aimVel: number;
  held: Set<Input>;
  /** Cargando desde este momento (-1 = no carga). */
  chargeAt: number;
  readyAt: number;
  safeUntil: number;
  kills: number;
  score: number;
  wins: number;
}

export interface Shell {
  id: number;
  owner: string;
  born: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export type OrugaEvent =
  | { type: 'round'; n: number }
  | { type: 'fire'; id: string; x: number; y: number; power: number }
  | { type: 'crater'; x: number; y: number; r: number }
  | { type: 'hit'; id: string; damage: number }
  | { type: 'destroyed'; id: string; by: string | null; x: number; y: number }
  | { type: 'roundOver'; n: number; winner: string | null }
  | { type: 'over'; winner: string };

export interface OrugaState {
  plane: Plane;
  phase: Phase;
  phaseAt: number;
  time: number;
  round: number;
  /** Alto de arriba de la tierra en cada columna (y; el piso es plane.h). */
  ground: number[];
  tanks: Map<string, Tank>;
  shells: Shell[];
  seq: number;
  seed: number;
  rng: number;
  roundWinner: string | null;
  winner: string | null;
  events: OrugaEvent[];
}

// ─── Azar determinista (mulberry32) ─────────────────────────────────────────
function random(s: { rng: number }): number {
  let t = (s.rng = (s.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Lomas suaves de borde a borde: tres ondas de largo distinto con fase al azar. */
export function makeHills(w: number, h: number, seed: number): number[] {
  const r = { rng: seed | 0 };
  const waves = [0, 1, 2].map((i) => ({ len: w / (1.2 + i * 1.7 + random(r)), ph: random(r) * Math.PI * 2, amp: 1 / (i + 1) }));
  const total = waves.reduce((a, v) => a + v.amp, 0);
  const out: number[] = [];
  for (let i = 0; i * CONFIG.col <= w + CONFIG.col; i++) {
    const x = i * CONFIG.col;
    const k = waves.reduce((a, v) => a + v.amp * Math.sin((x / v.len) * Math.PI * 2 + v.ph), 0) / total; // -1..1
    const height = h * (CONFIG.hillMin + (CONFIG.hillMax - CONFIG.hillMin) * (0.5 + 0.5 * k));
    out.push(h - height);
  }
  return out;
}

/** Arriba de la tierra en x (interpolando entre columnas). */
export function groundY(s: OrugaState, x: number): number {
  const g = s.ground;
  const f = Math.max(0, Math.min(g.length - 1.001, x / CONFIG.col));
  const i = Math.floor(f);
  return g[i]! + (g[i + 1]! - g[i]!) * (f - i);
}

/** Dónde se apoya algo en x viniendo desde `fromY`: la tierra o una plataforma que tenga debajo. */
function supportY(s: OrugaState, x: number, fromY: number): number {
  let y = groundY(s, x);
  for (const l of s.plane.ledges) {
    const ly = ledgeY(l, x);
    if (ly !== null && ly >= fromY - 2 && ly < y) y = ly;
  }
  return y;
}

export function createState(plane: Plane, players: { id: string; name: string }[], seed = 1): OrugaState {
  const s: OrugaState = {
    plane,
    phase: 'intro',
    phaseAt: 0,
    time: 0,
    round: 0,
    ground: makeHills(plane.w, plane.h, seed),
    tanks: new Map(),
    shells: [],
    seq: 0,
    seed,
    rng: seed | 0,
    roundWinner: null,
    winner: null,
    events: [],
  };
  for (const p of players) {
    s.tanks.set(p.id, {
      id: p.id,
      name: p.name,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      ground: false,
      face: 1,
      hp: CONFIG.hp,
      alive: true,
      aim: 0.5,
      aimGoal: 0.5,
      aimVel: 0,
      held: new Set(),
      chargeAt: -1,
      readyAt: 0,
      safeUntil: 0,
      kills: 0,
      score: 0,
      wins: 0,
    });
  }
  placeTanks(s);
  return s;
}

/** Repartidos y lejos unos de otros, apoyados en la tierra, mirando al centro. */
function placeTanks(s: OrugaState): void {
  const spots = [0.12, 0.88, 0.36, 0.64];
  [...s.tanks.values()].forEach((t, i) => {
    t.x = s.plane.w * spots[i % 4]!;
    t.y = groundY(s, t.x);
    t.face = t.x < s.plane.w / 2 ? 1 : -1;
  });
}

/** Fuerza de la barra (0 a 1) si empezó a cargar en `chargeAt`: sube y baja sola. */
export function powerAt(chargeAt: number, now: number): number {
  const k = ((now - chargeAt) / (CONFIG.powerCycle / 2)) % 2;
  return 1 - Math.abs(k - 1);
}

export function onInput(s: OrugaState, id: string, input: Input, pressed: boolean): void {
  const t = s.tanks.get(id);
  if (!t) return;
  if (pressed) t.held.add(input);
  else t.held.delete(input);
  if (!t.alive || s.phase !== 'play') return;
  if (input === 'a' && pressed && s.time >= t.readyAt) t.chargeAt = s.time;
  if (input === 'a' && !pressed && t.chargeAt >= 0) fire(s, t);
  if (input === 'b' && pressed && t.ground) {
    t.vy = -CONFIG.hop;
    t.ground = false;
  }
}

/** Boca del cañón. */
export function muzzle(t: Tank): { x: number; y: number; dx: number; dy: number } {
  const dx = Math.cos(t.aim) * t.face;
  const dy = -Math.sin(t.aim);
  return { x: t.x + dx * 26, y: t.y - CONFIG.height + dy * 26, dx, dy };
}

function fire(s: OrugaState, t: Tank): void {
  const power = powerAt(t.chargeAt, s.time);
  t.chargeAt = -1;
  t.readyAt = s.time + CONFIG.reload;
  const m = muzzle(t);
  const speed = CONFIG.shotMin + (CONFIG.shotMax - CONFIG.shotMin) * power;
  s.shells.push({ id: ++s.seq, owner: t.id, born: s.time, x: m.x, y: m.y, vx: m.dx * speed, vy: m.dy * speed });
  s.events.push({ type: 'fire', id: t.id, x: m.x, y: m.y, power });
}

// ─── Paso del juego ─────────────────────────────────────────────────────────

export function tick(s: OrugaState, dt: number): void {
  s.events = [];
  s.time += dt;
  if (s.phase === 'intro' && s.time - s.phaseAt >= CONFIG.intro) startRound(s, 1);
  if (s.phase === 'rest' && s.time - s.phaseAt >= CONFIG.rest) startRound(s, s.round + 1);
  for (const t of s.tanks.values()) stepTank(s, t, dt);
  stepShells(s, dt);
  if (s.phase === 'play') endRound(s);
}

function startRound(s: OrugaState, n: number): void {
  s.round = n;
  s.phase = 'play';
  s.phaseAt = s.time;
  s.roundWinner = null;
  s.shells = [];
  // Lomas nuevas en cada ronda (con la semilla de la ronda).
  s.ground = makeHills(s.plane.w, s.plane.h, s.seed + n * 7919);
  placeTanks(s);
  for (const t of s.tanks.values()) {
    Object.assign(t, { vx: 0, vy: 0, hp: CONFIG.hp, alive: true, chargeAt: -1, readyAt: s.time + 0.3, safeUntil: s.time + CONFIG.safe, aimVel: 0 });
  }
  s.events.push({ type: 'round', n });
}

function endRound(s: OrugaState): void {
  const standing = [...s.tanks.values()].filter((t) => t.alive);
  if (s.tanks.size < 2 ? standing.length > 0 : standing.length > 1) return;
  const winner = standing[0] ?? null;
  s.roundWinner = winner?.id ?? null;
  if (winner) winner.wins++;
  s.events.push({ type: 'roundOver', n: s.round, winner: s.roundWinner });
  s.phaseAt = s.time;
  if (winner && winner.wins >= CONFIG.target) {
    s.phase = 'over';
    s.winner = winner.id;
    s.events.push({ type: 'over', winner: winner.id });
  } else {
    s.phase = 'rest';
    s.shells = [];
  }
}

const clampAbs = (v: number, m: number) => Math.max(-m, Math.min(m, v));

function stepTank(s: OrugaState, t: Tank, dt: number): void {
  if (!t.alive) return;
  const playing = s.phase === 'play';
  // Cañón: arriba y abajo mueven la meta; el cañón la sigue con un resorte flojo.
  const turn = playing ? (t.held.has('up') ? 1 : 0) - (t.held.has('down') ? 1 : 0) : 0;
  t.aimGoal = Math.max(0, Math.min(CONFIG.aimMax, t.aimGoal + turn * CONFIG.aimSpeed * dt));
  t.aimVel += ((t.aimGoal - t.aim) * CONFIG.aimStiffness - t.aimVel * CONFIG.aimDamping) * dt;
  t.aim = Math.max(-0.1, Math.min(CONFIG.aimMax + 0.1, t.aim + t.aimVel * dt));
  // Andar: lento; sobre la tierra sube lomas suaves y se frena ante un escalón alto.
  const dir = playing ? (t.held.has('right') ? 1 : 0) - (t.held.has('left') ? 1 : 0) : 0;
  if (dir) t.face = dir > 0 ? 1 : -1;
  t.vx += clampAbs(dir * CONFIG.speed - t.vx, (t.ground ? 900 : 300) * dt);
  const w = s.plane.w;
  let x = Math.max(CONFIG.half, Math.min(w - CONFIG.half, t.x + t.vx * dt));
  if (t.ground && x !== t.x) {
    const rise = t.y - supportY(s, x, t.y - CONFIG.maxStep);
    if (rise > CONFIG.maxSlope * Math.abs(x - t.x) + 0.5) {
      x = t.x;
      t.vx = 0;
    }
  }
  t.x = x;
  // Apoyado: sigue la tierra (subiendo o bajando poco). Si no, cae hasta apoyarse.
  const prevY = t.y;
  const floor = supportY(s, x, prevY - CONFIG.maxStep);
  if (t.ground && t.vy >= 0 && floor - prevY <= CONFIG.maxStep) {
    t.y = floor;
    t.vy = 0;
    return;
  }
  t.vy = Math.min(t.vy + CONFIG.gravity * dt, 1600);
  let y = t.y + t.vy * dt;
  const land = supportY(s, x, prevY);
  t.ground = false;
  if (y >= land && t.vy >= 0) {
    y = land;
    t.vy = 0;
    t.ground = true;
  }
  t.y = Math.min(y, s.plane.h);
  if (!t.ground) t.vx *= Math.exp(-0.6 * dt);
}

function stepShells(s: OrugaState, dt: number): void {
  const w = s.plane.w;
  s.shells = s.shells.filter((b) => {
    const prevY = b.y;
    b.vy += CONFIG.gravity * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < -20 || b.x > w + 20) return false;
    // Toca un tanque (que no sea el que disparó recién salido del cañón).
    for (const t of s.tanks.values()) {
      if (!t.alive) continue;
      if (Math.abs(b.x - t.x) < CONFIG.half + 3 && b.y > t.y - CONFIG.height - 6 && b.y < t.y + 2) {
        // Recién salida del cañón no choca con su propio tanque.
        if (t.id === b.owner && s.time - b.born < 0.25) continue;
        explode(s, b.x, b.y, b.owner);
        return false;
      }
    }
    // La tierra, una plataforma o un muro.
    if (b.y >= groundY(s, b.x)) {
      explode(s, b.x, groundY(s, b.x), b.owner);
      return false;
    }
    if (b.vy > 0) {
      for (const l of s.plane.ledges) {
        const ly = ledgeY(l, b.x);
        if (ly !== null && prevY <= ly && b.y >= ly) {
          explode(s, b.x, ly, b.owner);
          return false;
        }
      }
    }
    if (s.plane.blocks.some((k) => b.x > k.x1 && b.x < k.x2 && b.y > k.top && b.y < k.bottom)) {
      explode(s, b.x, b.y, b.owner);
      return false;
    }
    return true;
  });
}

/**
 * Explosión: resta un círculo de tierra (lo que queda colgando cae, así que en cada columna la
 * tierra baja lo que el círculo le quitó) y daña a los tanques cerca, más en el centro.
 */
export function explode(s: OrugaState, x: number, y: number, by: string | null, r = CONFIG.blast): void {
  s.events.push({ type: 'crater', x, y, r });
  const g = s.ground;
  const h = s.plane.h;
  for (let i = Math.max(0, Math.floor((x - r) / CONFIG.col)); i <= Math.min(g.length - 1, Math.ceil((x + r) / CONFIG.col)); i++) {
    const dx = i * CONFIG.col - x;
    if (Math.abs(dx) >= r) continue;
    const d = Math.sqrt(r * r - dx * dx);
    const cut = Math.min(h, y + d) - Math.max(g[i]!, y - d);
    if (cut > 0) g[i] = Math.min(h, g[i]! + cut);
  }
  const reach = r * CONFIG.damageReach;
  for (const t of s.tanks.values()) {
    if (!t.alive) continue;
    const d = Math.hypot(t.x - x, t.y - CONFIG.height / 2 - y);
    if (d > reach) continue;
    const away = Math.sign(t.x - x) || 1;
    t.vx += away * CONFIG.push * (1 - d / reach);
    t.vy = Math.min(t.vy, -CONFIG.push * 0.6 * (1 - d / reach));
    t.ground = false;
    if (s.time < t.safeUntil) continue;
    const damage = Math.max(1, Math.round(CONFIG.damage * (1 - d / reach)));
    t.hp -= damage;
    s.events.push({ type: 'hit', id: t.id, damage });
    if (t.hp > 0) continue;
    t.alive = false;
    t.chargeAt = -1;
    const killer = by && by !== t.id ? s.tanks.get(by) : undefined;
    if (killer) {
      killer.kills++;
      killer.score += 100;
    }
    s.events.push({ type: 'destroyed', id: t.id, by: killer?.id ?? null, x: t.x, y: t.y });
  }
}
