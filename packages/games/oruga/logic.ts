// ORUGA (docs/juegos/ORUGA.md, D-072): tanques 2D sobre el montaje, todos contra todos por rondas,
// con tierra que se rompe. Puro y determinista: sin DOM, sin red, sin reloj.
//
// Paso 2 del orden de trabajo: tanques que andan por las lomas de la pared, cañón con inercia y
// barra de fuerza, bala en arco, explosión que muerde la tierra y daña, y rondas. Las caras de la
// caja, las armas, las cajas, los poderes y los bots vienen en los pasos siguientes.

import type { OrugaEventView, OrugaPhase, OrugaPower, OrugaWeapon } from '@raster/shared';
import { ledgeY, type Plane } from '../volumen/geometry.ts';

export type Input = 'up' | 'down' | 'left' | 'right' | 'a' | 'b';
export type Phase = OrugaPhase;
export type Weapon = OrugaWeapon;
export type Power = OrugaPower;
/** Lo que vuela: las armas con bala, más las bolitas del racimo. */
export type ShellKind = Exclude<Weapon, 'rayo'> | 'bolita';

export const CONFIG = {
  gravity: 1400,
  /** Ancho de cada columna de tierra (unidades del juego). */
  col: 4,
  /** Lomas: alto mínimo y máximo de la tierra, como fracción del alto de la pared. */
  hillMin: 0.06,
  hillMax: 0.22,
  speed: 120,
  /** Pendiente que sube andando normal (alto por ancho). Hasta `crawlSlope` la sube despacio (`crawl`); más, no. */
  maxSlope: 1.2,
  crawlSlope: 3.2,
  crawl: 0.35,
  /** Al bajar una loma, hasta esta altura por cuadro sigue pegado a la tierra (no "vuela"). */
  maxStep: 7,
  hp: 100,
  /**
   * Cañón: de 0 (horizontal) a 85° hacia donde mira. Arriba y abajo lo mueven a `aimSpeed`; el stick
   * derecho o el mouse dan el ángulo directo. El cañón lo sigue suave y sin pasarse (`aimFollow`).
   */
  aimMax: (85 * Math.PI) / 180,
  aimSpeed: 1.4,
  aimFollow: 16,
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
  /**
   * Muerte súbita: si la ronda pasa de `sudden` segundos, el agua sube desde el piso (`waterSpeed`
   * por segundo) y cada `waterEvery` le quita `waterDamage` al tanque que toca. La ronda termina sí o sí.
   */
  sudden: 90,
  waterSpeed: 14,
  waterEvery: 0.5,
  waterDamage: 8,
};

/**
 * Bots (jugar solo contra la máquina): apuntan con la cuenta del tiro parabólico y le erran a
 * propósito un poco (`error`, fracción de la fuerza). Piensan un rato antes de cada tiro.
 */
export const BOT = { error: 0.09, think: [0.9, 1.8] as [number, number], moveChance: 0.35, move: 0.7 };

/**
 * Dificultad de los bots (pedido del dueño, 2026-12-21: "no aguanto nada, tienen rebuena puntería").
 * - error: cuánto le yerran a la fuerza (fracción); aimError: cuánto le yerran al ángulo (radianes).
 * - think: segundos que piensan entre tiro y tiro.
 * - spread: en todos contra todos, probabilidad de que un bot le apunte a otro bot en vez de a una
 *   persona (así no van los tres contra la misma).
 * "dificil" es como eran antes.
 */
export type BotLevel = 'facil' | 'normal' | 'dificil';
export const BOT_LEVELS: Record<BotLevel, { error: number; aimError: number; think: [number, number]; moveChance: number; spread: number }> = {
  facil: { error: 0.22, aimError: 0.12, think: [2.4, 3.8], moveChance: 0.5, spread: 0.6 },
  normal: { error: 0.14, aimError: 0.06, think: [1.5, 2.7], moveChance: 0.4, spread: 0.4 },
  dificil: { error: BOT.error, aimError: 0, think: BOT.think, moveChance: BOT.moveChance, spread: 0 },
};
export const BOT_LEVEL_LIST: BotLevel[] = ['facil', 'normal', 'dificil'];

/**
 * Armas (docs/juegos/ORUGA.md): explosión (radio del daño y del fogonazo), cráter (radio del hoyo en
 * la tierra), daño en el centro, recarga y disparos que trae la caja. El cañón no se acaba.
 * El cañón muerde poquito la tierra; las especiales, más (pedido del dueño, 2026-12-21: una bala
 * normal abría un hueco gigante y ya no se podía andar).
 */
export const WEAPON: Record<Weapon, { blast: number; crater: number; damage: number; reload: number; ammo: number }> = {
  canon: { blast: 48, crater: 16, damage: 45, reload: 1.2, ammo: Infinity },
  racimo: { blast: 26, crater: 13, damage: 22, reload: 1.4, ammo: 3 },
  rebote: { blast: 42, crater: 26, damage: 42, reload: 1.3, ammo: 3 },
  taladro: { blast: 44, crater: 32, damage: 50, reload: 1.5, ammo: 2 },
  mortero: { blast: 74, crater: 48, damage: 60, reload: 1.8, ammo: 2 },
  mina: { blast: 44, crater: 28, damage: 55, reload: 1.0, ammo: 3 },
  rayo: { blast: 0, crater: 0, damage: 50, reload: 2.0, ammo: 1 },
};
/** Las que traen las cajas. */
export const CRATE_WEAPONS: Weapon[] = ['racimo', 'rebote', 'taladro', 'mortero', 'mina', 'rayo'];

/** Detalles de cada arma. */
export const ARMS = {
  /** Racimo: se abre en lo alto del arco en estas bolitas (velocidad de lado de cada una). */
  cluster: [-165, -55, 55, 165],
  /** Rebote: rebota estas veces (perdiendo velocidad) antes de explotar. */
  bounces: 2,
  bounceKeep: 0.62,
  /** Taladro: atraviesa esta tierra (frenado) y explota adentro. */
  drillDepth: 95,
  drillSlow: 0.45,
  /** Mortero: sale como mínimo con este ángulo. */
  mortarAim: (62 * Math.PI) / 180,
  /** Mina: se arma a los 0,8 s; explota si un tanque pasa por encima (también su dueño). */
  mineArm: 0.8,
  mineReach: 10,
  /** Rayo: avisa con una línea fina y después pega en línea recta (atraviesa la tierra). */
  beamWarn: 0.5,
  beamWidth: 16,
};

/** Cajas: caen despacio (con paracaídas) cada tanto; dos de cada tres traen un arma y una un poder. */
export const CRATE = { first: 4, every: 5, jitter: 2, max: 3, fall: 150, half: 13, powerShare: 1 / 3 };

/** Poderes (B): se guarda uno a la vez; sin poder, B da un saltito. */
export const POWERS: Power[] = ['escudo', 'turbo', 'reparar', 'doble', 'ancla'];
export const POWER = {
  /** Escudo: aguanta un golpe, durante este tiempo. */
  shield: 8,
  /** Turbo: este tiempo más rápido y trepando más empinado. */
  turbo: 3,
  turboSpeed: 2.2,
  turboClimb: 2,
  /** Reparar: vida que suma (sin pasar del máximo). */
  repair: 35,
  /** Doble: el próximo disparo sale otra vez, este tiempo después. */
  echo: 0.22,
  /** Ancla: las explosiones no lo empujan, durante este tiempo. */
  anchor: 6,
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
  /** Elevación del cañón (0 = horizontal hacia donde mira) y hacia dónde va. */
  aim: number;
  aimGoal: number;
  /** Apunta con stick o mouse: andar ya no lo da vuelta (mira hacia donde apunta). */
  pointed: boolean;
  held: Set<Input>;
  /** Cargando desde este momento (-1 = no carga). */
  chargeAt: number;
  readyAt: number;
  safeUntil: number;
  kills: number;
  score: number;
  wins: number;
  weapon: Weapon;
  /** Disparos que le quedan del arma (el cañón no se acaba). */
  ammo: number;
  /** Poder guardado (B), o null. */
  power: Power | null;
  shieldUntil: number;
  anchorUntil: number;
  turboUntil: number;
  /** El arma de caja guardada al cambiar al cañón con B. */
  stash: { weapon: Weapon; ammo: number } | null;
  /** Doble: el próximo disparo se repite. */
  double: boolean;
  /** El disparo repetido que falta salir. */
  echo: { at: number; weapon: Weapon; power: number } | null;
  /** Si lo maneja la máquina: lo que está pensando. */
  bot: BotBrain | null;
}

export interface BotBrain {
  /** Cuándo vuelve a pensar un tiro, y la fuerza a la que suelta A (-1 = sin tiro en curso). */
  nextAt: number;
  release: number;
  /** Anda hacia `moveDir` hasta `moveUntil`. */
  moveDir: -1 | 0 | 1;
  moveUntil: number;
}

export interface Shell {
  id: number;
  owner: string;
  born: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: ShellKind;
  bounces: number;
  /** Taladro: cuánto lleva cavado (0 = todavía en el aire). */
  drilled: number;
}

export interface Crate {
  id: number;
  x: number;
  y: number;
  landed: boolean;
  /** Trae un arma o un poder. */
  weapon?: Weapon;
  power?: Power;
}

export interface Mine {
  id: number;
  owner: string;
  x: number;
  y: number;
  armAt: number;
}

export interface Beam {
  id: number;
  owner: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  /** Cuándo pega (antes, solo se ve la línea de aviso). */
  at: number;
}

export type OrugaEvent = OrugaEventView;

export interface OrugaState {
  plane: Plane;
  phase: Phase;
  phaseAt: number;
  time: number;
  round: number;
  /** Alto de arriba de la tierra en cada columna (y; el piso es plane.h). */
  ground: number[];
  /** Sube cada vez que la tierra cambia (para mandarla a la pantalla solo entonces). */
  groundVersion: number;
  tanks: Map<string, Tank>;
  shells: Shell[];
  crates: Crate[];
  mines: Mine[];
  beams: Beam[];
  nextCrateAt: number;
  seq: number;
  seed: number;
  rng: number;
  roundWinner: string | null;
  winner: string | null;
  events: OrugaEvent[];
  /** Muerte súbita: alto del agua (plane.h = sin agua) y el próximo golpe del agua. */
  water: number;
  waterHitAt: number;
  /** "Juntos contra la máquina": las personas son un equipo y los bots otro (no se dañan entre compañeros). */
  teams: boolean;
  /** Dificultad de los bots. */
  botLevel: BotLevel;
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

export function createState(plane: Plane, players: { id: string; name: string; bot?: boolean }[], seed = 1, teams = false, botLevel: BotLevel = 'normal'): OrugaState {
  const s: OrugaState = {
    plane,
    phase: 'intro',
    phaseAt: 0,
    time: 0,
    round: 0,
    ground: makeHills(plane.w, plane.h, seed),
    groundVersion: 1,
    tanks: new Map(),
    shells: [],
    crates: [],
    mines: [],
    beams: [],
    nextCrateAt: Infinity,
    seq: 0,
    seed,
    rng: seed | 0,
    roundWinner: null,
    winner: null,
    events: [],
    water: plane.h,
    waterHitAt: 0,
    teams,
    botLevel,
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
      pointed: false,
      held: new Set(),
      chargeAt: -1,
      readyAt: 0,
      safeUntil: 0,
      kills: 0,
      score: 0,
      wins: 0,
      weapon: 'canon',
      ammo: 0,
      power: null,
      shieldUntil: 0,
      anchorUntil: 0,
      turboUntil: 0,
      stash: null,
      double: false,
      echo: null,
      bot: p.bot ? { nextAt: 0, release: -1, moveDir: 0, moveUntil: 0 } : null,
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
  // B: el poder guardado; sin poder, cambia entre el cañón y el arma de caja (un tanque no salta).
  if (input === 'b' && pressed) {
    if (t.power) usePower(s, t);
    else swapWeapon(s, t);
  }
}

/** Cañón ↔ arma de caja: la que no se usa queda guardada con sus disparos. */
function swapWeapon(s: OrugaState, t: Tank): void {
  if (t.weapon !== 'canon') {
    t.stash = { weapon: t.weapon, ammo: t.ammo };
    t.weapon = 'canon';
    t.ammo = 0;
  } else if (t.stash) {
    t.weapon = t.stash.weapon;
    t.ammo = t.stash.ammo;
    t.stash = null;
  } else return;
  t.chargeAt = -1;
  s.events.push({ type: 'swap', id: t.id, weapon: t.weapon });
}

/**
 * Apuntar con el stick derecho o el mouse: el ángulo en la pared (0 a la derecha, π/2 arriba, π a la
 * izquierda). El tanque mira hacia ese lado y el cañón va a esa elevación; hacia abajo queda horizontal.
 */
export function aimAt(s: OrugaState, id: string, angle: number): void {
  const t = s.tanks.get(id);
  if (!t || !t.alive || !Number.isFinite(angle)) return;
  const a = Math.atan2(Math.sin(angle), Math.cos(angle));
  t.pointed = true;
  if (Math.abs(a - Math.PI / 2) > 0.01) t.face = Math.cos(a) >= 0 ? 1 : -1;
  const elevation = a < 0 ? 0 : t.face > 0 ? a : Math.PI - a;
  t.aimGoal = Math.max(0, Math.min(CONFIG.aimMax, elevation));
}

/** Boca del cañón (con otro ángulo si se pide: el mortero sale empinado). */
export function muzzle(t: Tank, aim = t.aim): { x: number; y: number; dx: number; dy: number } {
  const dx = Math.cos(aim) * t.face;
  const dy = -Math.sin(aim);
  return { x: t.x + dx * 26, y: t.y - CONFIG.height + dy * 26, dx, dy };
}

function fire(s: OrugaState, t: Tank): void {
  const power = powerAt(t.chargeAt, s.time);
  const w = t.weapon;
  t.chargeAt = -1;
  t.readyAt = s.time + WEAPON[w].reload;
  launch(s, t, w, power);
  // Doble: el mismo tiro sale otra vez enseguida (sin gastar otro disparo).
  if (t.double) {
    t.double = false;
    t.echo = { at: s.time + POWER.echo, weapon: w, power };
  }
  if (w !== 'canon' && --t.ammo <= 0) {
    t.weapon = 'canon';
    t.ammo = 0;
  }
}

function launch(s: OrugaState, t: Tank, w: Weapon, power: number): void {
  const m = muzzle(t, w === 'mortero' ? Math.max(t.aim, ARMS.mortarAim) : t.aim);
  if (w === 'rayo') {
    s.beams.push({ id: ++s.seq, owner: t.id, x: m.x, y: m.y, dx: m.dx, dy: m.dy, at: s.time + ARMS.beamWarn });
  } else {
    const speed = CONFIG.shotMin + (CONFIG.shotMax - CONFIG.shotMin) * power;
    s.shells.push({ id: ++s.seq, owner: t.id, born: s.time, x: m.x, y: m.y, vx: m.dx * speed, vy: m.dy * speed, kind: w, bounces: 0, drilled: 0 });
  }
  s.events.push({ type: 'fire', id: t.id, x: m.x, y: m.y, power, weapon: w });
}

/** B con un poder guardado: se usa y se pierde. */
function usePower(s: OrugaState, t: Tank): void {
  const p = t.power!;
  t.power = null;
  if (p === 'escudo') t.shieldUntil = s.time + POWER.shield;
  else if (p === 'turbo') t.turboUntil = s.time + POWER.turbo; else if (p === 'reparar') t.hp = Math.min(CONFIG.hp, t.hp + POWER.repair);
  else if (p === 'doble') t.double = true;
  else if (p === 'ancla') t.anchorUntil = s.time + POWER.anchor;
  s.events.push({ type: 'power', id: t.id, power: p });
}

// ─── Paso del juego ─────────────────────────────────────────────────────────

export function tick(s: OrugaState, dt: number): void {
  s.events = [];
  s.time += dt;
  if (s.phase === 'intro' && s.time - s.phaseAt >= CONFIG.intro) startRound(s, 1);
  if (s.phase === 'rest' && s.time - s.phaseAt >= CONFIG.rest) startRound(s, s.round + 1);
  if (s.phase === 'play') stepWater(s, dt);
  for (const t of s.tanks.values()) {
    if (t.bot && s.phase === 'play') thinkBot(s, t);
    stepTank(s, t, dt);
    if (t.echo && s.time >= t.echo.at) {
      if (t.alive && s.phase === 'play') launch(s, t, t.echo.weapon, t.echo.power);
      t.echo = null;
    }
  }
  stepShells(s, dt);
  stepMines(s);
  stepBeams(s);
  stepCrates(s, dt);
  if (s.phase === 'play') endRound(s);
}

function startRound(s: OrugaState, n: number): void {
  s.round = n;
  s.phase = 'play';
  s.phaseAt = s.time;
  s.roundWinner = null;
  s.shells = [];
  s.crates = [];
  s.mines = [];
  s.beams = [];
  s.nextCrateAt = s.time + CRATE.first;
  s.water = s.plane.h;
  // Lomas nuevas en cada ronda (con la semilla de la ronda).
  s.ground = makeHills(s.plane.w, s.plane.h, s.seed + n * 7919);
  s.groundVersion++;
  placeTanks(s);
  for (const t of s.tanks.values()) {
    if (t.bot) Object.assign(t.bot, { nextAt: s.time + CONFIG.safe + random(s), release: -1, moveDir: 0, moveUntil: 0 });
    t.held.clear();
    Object.assign(t, { vx: 0, vy: 0, hp: CONFIG.hp, alive: true, chargeAt: -1, readyAt: s.time + 0.3, safeUntil: s.time + CONFIG.safe, weapon: 'canon', ammo: 0 });
    Object.assign(t, { power: null, shieldUntil: 0, anchorUntil: 0, turboUntil: 0, double: false, echo: null, stash: null, aim: t.aimGoal });
  }
  s.events.push({ type: 'round', n });
}

function endRound(s: OrugaState): void {
  const standing = [...s.tanks.values()].filter((t) => t.alive);
  if (s.teams) {
    // Por equipos: termina cuando queda un solo equipo (o ninguno). Ganan todos los del equipo.
    const sides = new Set(standing.map((t) => !!t.bot));
    if (sides.size > 1) return;
    const side = standing[0] ? !!standing[0].bot : null;
    const mates = side === null ? [] : [...s.tanks.values()].filter((t) => !!t.bot === side);
    for (const t of mates) t.wins++;
    finishRound(s, standing[0] ?? null);
    return;
  }
  if (s.tanks.size < 2 ? standing.length > 0 : standing.length > 1) return;
  const winner = standing[0] ?? null;
  if (winner) winner.wins++;
  finishRound(s, winner);
}

function finishRound(s: OrugaState, winner: Tank | null): void {
  s.roundWinner = winner?.id ?? null;
  s.events.push({ type: 'roundOver', n: s.round, winner: s.roundWinner });
  s.phaseAt = s.time;
  if (winner && winner.wins >= CONFIG.target) {
    s.phase = 'over';
    s.winner = winner.id;
    s.events.push({ type: 'over', winner: winner.id });
  } else {
    s.phase = 'rest';
    s.shells = [];
    s.beams = [];
  }
}

const clampAbs = (v: number, m: number) => Math.max(-m, Math.min(m, v));

function stepTank(s: OrugaState, t: Tank, dt: number): void {
  if (!t.alive) return;
  const playing = s.phase === 'play';
  // Cañón: arriba y abajo mueven la meta; el cañón la sigue suave, sin pasarse.
  const turn = playing ? (t.held.has('up') ? 1 : 0) - (t.held.has('down') ? 1 : 0) : 0;
  t.aimGoal = Math.max(0, Math.min(CONFIG.aimMax, t.aimGoal + turn * CONFIG.aimSpeed * dt));
  t.aim += (t.aimGoal - t.aim) * Math.min(1, CONFIG.aimFollow * dt);
  // Andar: lento; sobre la tierra sube lomas suaves, las empinadas despacio, y un muro no.
  const turbo = s.time < t.turboUntil;
  const dir = playing ? (t.held.has('right') ? 1 : 0) - (t.held.has('left') ? 1 : 0) : 0;
  if (dir && !t.pointed) t.face = dir > 0 ? 1 : -1;
  t.vx += clampAbs(dir * CONFIG.speed * (turbo ? POWER.turboSpeed : 1) - t.vx, (t.ground ? 900 : 300) * dt);
  const w = s.plane.w;
  let x = Math.max(CONFIG.half, Math.min(w - CONFIG.half, t.x + t.vx * dt));
  if (t.ground && x !== t.x) {
    const rise = t.y - supportY(s, x, t.y - CONFIG.maxStep);
    const run = Math.abs(x - t.x);
    const climb = turbo ? POWER.turboClimb : 1;
    if (rise > CONFIG.crawlSlope * climb * run + 0.5) {
      x = t.x;
      t.vx = 0;
    } else if (rise > CONFIG.maxSlope * climb * run + 0.5) x = t.x + (x - t.x) * CONFIG.crawl;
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
  const h = s.plane.h;
  const born: Shell[] = [];
  s.shells = s.shells.filter((b) => {
    const prevY = b.y;
    const prevVy = b.vy;
    if (!b.drilled) b.vy += CONFIG.gravity * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < -20 || b.x > w + 20 || b.y > h + 40) return false;
    // Racimo: en lo alto del arco se abre en bolitas.
    if (b.kind === 'racimo' && prevVy < 0 && b.vy >= 0) {
      for (const vx of ARMS.cluster) born.push({ ...b, id: ++s.seq, kind: 'bolita', vx: b.vx * 0.6 + vx, vy: -40 });
      s.events.push({ type: 'split', x: b.x, y: b.y });
      return false;
    }
    // Toca un tanque (que no sea el que disparó recién salido del cañón).
    for (const t of s.tanks.values()) {
      if (!t.alive) continue;
      if (Math.abs(b.x - t.x) < CONFIG.half + 3 && b.y > t.y - CONFIG.height - 6 && b.y < t.y + 2) {
        if (t.id === b.owner && s.time - b.born < 0.25) continue;
        burst(s, b, b.x, b.y);
        return false;
      }
    }
    // Un muro: explota (el rebote vuelve).
    if (s.plane.blocks.some((k) => b.x > k.x1 && b.x < k.x2 && b.y > k.top && b.y < k.bottom)) {
      if (b.kind === 'rebote' && b.bounces < ARMS.bounces) {
        b.x -= b.vx * dt;
        b.vx = -b.vx * ARMS.bounceKeep;
        b.bounces++;
        s.events.push({ type: 'bounce', x: b.x, y: b.y });
        return true;
      }
      burst(s, b, b.x, b.y);
      return false;
    }
    // La tierra.
    const gy = groundY(s, b.x);
    if (b.kind === 'taladro' && (b.drilled || b.y >= gy)) {
      // Entra frenado y sigue derecho por adentro hasta cavar lo suyo (o tocar el fondo).
      if (!b.drilled) {
        b.vx *= ARMS.drillSlow;
        b.vy *= ARMS.drillSlow;
        s.events.push({ type: 'drill', x: b.x, y: gy });
      }
      b.drilled += Math.hypot(b.vx, b.vy) * dt;
      if (b.drilled >= ARMS.drillDepth || b.y >= h - 6) {
        burst(s, b, b.x, Math.min(b.y, h - 6));
        return false;
      }
      return true;
    }
    if (b.y >= gy) {
      if (b.kind === 'rebote' && b.bounces < ARMS.bounces) {
        // Rebota según la pendiente de la loma.
        const slope = (groundY(s, b.x + 4) - groundY(s, b.x - 4)) / 8;
        const n = Math.hypot(slope, 1);
        const nx = slope / n;
        const ny = -1 / n;
        const dot = b.vx * nx + b.vy * ny;
        if (dot < 0) {
          b.vx = (b.vx - 2 * dot * nx) * ARMS.bounceKeep;
          b.vy = (b.vy - 2 * dot * ny) * ARMS.bounceKeep;
        }
        b.y = gy - 1;
        b.bounces++;
        s.events.push({ type: 'bounce', x: b.x, y: gy });
        return true;
      }
      if (b.kind === 'mina') {
        layMine(s, b, gy);
        return false;
      }
      burst(s, b, b.x, gy);
      return false;
    }
    // Una plataforma (desde arriba).
    if (b.vy > 0) {
      for (const l of s.plane.ledges) {
        const ly = ledgeY(l, b.x);
        if (ly === null || prevY > ly || b.y < ly) continue;
        if (b.kind === 'rebote' && b.bounces < ARMS.bounces) {
          b.y = ly - 1;
          b.vy = -b.vy * ARMS.bounceKeep;
          b.vx *= ARMS.bounceKeep;
          b.bounces++;
          s.events.push({ type: 'bounce', x: b.x, y: ly });
          return true;
        }
        if (b.kind === 'mina') layMine(s, b, ly);
        else burst(s, b, b.x, ly);
        return false;
      }
    }
    return true;
  });
  s.shells.push(...born);
}

/** Lo que pasa cuando una bala explota: el cráter y el daño de su arma. */
function burst(s: OrugaState, b: Shell, x: number, y: number): void {
  const spec = b.kind === 'bolita' ? WEAPON.racimo : WEAPON[b.kind];
  explode(s, x, y, b.owner, spec.blast, spec.damage, spec.crater);
}

function layMine(s: OrugaState, b: Shell, y: number): void {
  s.mines.push({ id: b.id, owner: b.owner, x: b.x, y, armAt: s.time + ARMS.mineArm });
  s.events.push({ type: 'mine', x: b.x, y });
}

/** Minas: siguen el suelo (si se lo rompen, caen) y explotan cuando un tanque pasa por encima. */
function stepMines(s: OrugaState): void {
  s.mines = s.mines.filter((m) => {
    m.y = supportY(s, m.x, m.y - 2);
    if (s.time < m.armAt || s.phase !== 'play') return true;
    for (const t of s.tanks.values()) {
      if (!t.alive || Math.abs(t.x - m.x) > CONFIG.half + ARMS.mineReach || Math.abs(t.y - m.y) > 24) continue;
      explode(s, m.x, m.y, m.owner, WEAPON.mina.blast, WEAPON.mina.damage, WEAPON.mina.crater);
      return false;
    }
    return true;
  });
}

/** Rayo: al cumplirse el aviso, pega en línea recta a todos los que estén en la línea (menos al dueño). */
function stepBeams(s: OrugaState): void {
  s.beams = s.beams.filter((r) => {
    if (s.time < r.at) return true;
    const len = Math.hypot(s.plane.w, s.plane.h);
    s.events.push({ type: 'beam', x: r.x, y: r.y, x2: r.x + r.dx * len, y2: r.y + r.dy * len, by: r.owner });
    for (const t of s.tanks.values()) {
      if (!t.alive || t.id === r.owner) continue;
      const cx = t.x - r.x;
      const cy = t.y - CONFIG.height / 2 - r.y;
      const along = cx * r.dx + cy * r.dy;
      if (along < 0) continue;
      if (Math.abs(cx * r.dy - cy * r.dx) > ARMS.beamWidth + CONFIG.half / 2) continue;
      hurt(s, t, WEAPON.rayo.damage, r.owner);
    }
    return false;
  });
}

/** Cajas: caen con paracaídas, se apoyan en el suelo (y lo siguen si se rompe); pasar por encima la junta. */
function stepCrates(s: OrugaState, dt: number): void {
  if (s.phase !== 'play') return;
  if (s.time >= s.nextCrateAt) {
    s.nextCrateAt = s.time + CRATE.every + random(s) * CRATE.jitter;
    if (s.crates.length < CRATE.max) {
      const x = 60 + random(s) * (s.plane.w - 120);
      const crate: Crate = { id: ++s.seq, x, y: -30, landed: false };
      if (random(s) < CRATE.powerShare) crate.power = POWERS[Math.floor(random(s) * POWERS.length)]!;
      else crate.weapon = CRATE_WEAPONS[Math.floor(random(s) * CRATE_WEAPONS.length)]!;
      s.crates.push(crate);
      s.events.push({ type: 'crate', x });
    }
  }
  s.crates = s.crates.filter((c) => {
    if (!c.landed) {
      const floor = supportY(s, c.x, c.y);
      c.y += CRATE.fall * dt;
      if (c.y >= floor) {
        c.y = floor;
        c.landed = true;
      }
    } else c.y = supportY(s, c.x, c.y - 2);
    for (const t of s.tanks.values()) {
      if (!t.alive || Math.abs(t.x - c.x) > CONFIG.half + CRATE.half || Math.abs(t.y - CONFIG.height / 2 - (c.y - CRATE.half)) > 34) continue;
      if (c.weapon) {
        t.weapon = c.weapon;
        t.stash = null;
        t.ammo = WEAPON[c.weapon].ammo;
        s.events.push({ type: 'pickup', id: t.id, weapon: c.weapon });
      } else if (c.power) {
        t.power = c.power;
        s.events.push({ type: 'pickup', id: t.id, power: c.power });
      }
      return false;
    }
    return true;
  });
}

/**
 * Explosión: resta un círculo de tierra de radio `crater` (lo que queda colgando cae, así que en
 * cada columna la tierra baja lo que el círculo le quitó) y daña a los tanques a `r` de distancia,
 * más en el centro. Sin `crater`, el hoyo mide lo mismo que la explosión.
 */
export function explode(s: OrugaState, x: number, y: number, by: string | null, r = CONFIG.blast, damage = CONFIG.damage, crater = r): void {
  s.events.push({ type: 'crater', x, y, r });
  s.groundVersion++;
  const g = s.ground;
  const h = s.plane.h;
  const cr = crater;
  for (let i = Math.max(0, Math.floor((x - cr) / CONFIG.col)); i <= Math.min(g.length - 1, Math.ceil((x + cr) / CONFIG.col)); i++) {
    const dx = i * CONFIG.col - x;
    if (Math.abs(dx) >= cr) continue;
    const d = Math.sqrt(cr * cr - dx * dx);
    const cut = Math.min(h, y + d) - Math.max(g[i]!, y - d);
    if (cut > 0) g[i] = Math.min(h, g[i]! + cut);
  }
  const reach = r * CONFIG.damageReach;
  for (const t of s.tanks.values()) {
    if (!t.alive) continue;
    const d = Math.hypot(t.x - x, t.y - CONFIG.height / 2 - y);
    if (d > reach) continue;
    const away = Math.sign(t.x - x) || 1;
    if (s.time < t.anchorUntil) {
      hurt(s, t, Math.max(1, Math.round(damage * (1 - d / reach))), by);
      continue;
    }
    t.vx += away * CONFIG.push * (1 - d / reach);
    t.vy = Math.min(t.vy, -CONFIG.push * 0.6 * (1 - d / reach));
    t.ground = false;
    hurt(s, t, Math.max(1, Math.round(damage * (1 - d / reach))), by);
  }
}

/** Daño a un tanque (nada en el comienzo protegido); si cae, suma al que lo destruyó. */
function hurt(s: OrugaState, t: Tank, damage: number, by: string | null): void {
  if (s.time < t.safeUntil || !t.alive) return;
  // Por equipos, los compañeros no se dañan (el que se pega a sí mismo, sí).
  const from = by ? s.tanks.get(by) : undefined;
  if (s.teams && from && from !== t && !!from.bot === !!t.bot) return;
  if (s.time < t.shieldUntil) {
    // El escudo aguanta este golpe y se rompe.
    t.shieldUntil = 0;
    s.events.push({ type: 'shield', id: t.id });
    return;
  }
  t.hp -= damage;
  s.events.push({ type: 'hit', id: t.id, damage });
  if (t.hp > 0) return;
  t.alive = false;
  t.chargeAt = -1;
  const killer = by && by !== t.id ? s.tanks.get(by) : undefined;
  if (killer) {
    killer.kills++;
    killer.score += 100;
  }
  s.events.push({ type: 'destroyed', id: t.id, by: killer?.id ?? null, x: t.x, y: t.y });
}

// ─── Muerte súbita ──────────────────────────────────────────────────────────

/** Pasados `sudden` segundos, el agua sube y lastima al que toca (base de las orugas bajo el agua). */
function stepWater(s: OrugaState, dt: number): void {
  if (s.time - s.phaseAt < CONFIG.sudden) return;
  if (s.water >= s.plane.h) {
    s.waterHitAt = s.time + CONFIG.waterEvery;
    s.events.push({ type: 'sudden' });
  }
  s.water = Math.max(0, s.water - CONFIG.waterSpeed * dt);
  if (s.time < s.waterHitAt) return;
  s.waterHitAt = s.time + CONFIG.waterEvery;
  for (const t of s.tanks.values()) {
    if (t.alive && t.y > s.water) hurtByWater(s, t);
  }
}

/** El agua no respeta el comienzo protegido ni el escudo: la ronda tiene que terminar. */
function hurtByWater(s: OrugaState, t: Tank): void {
  t.safeUntil = 0;
  t.shieldUntil = 0;
  hurt(s, t, CONFIG.waterDamage, null);
}

// ─── Bots ───────────────────────────────────────────────────────────────────

/**
 * Fuerza (0 a 1) para pegarle a (tx, ty) saliendo de (x, y) con elevación `aim` hacia ese lado, o
 * null si con ese ángulo no llega. Tiro parabólico sin rozamiento, como las balas del juego.
 */
export function powerFor(x: number, y: number, tx: number, ty: number, aim: number): number | null {
  const d = Math.abs(tx - x);
  const rise = y - ty; // cuánto más arriba está el blanco
  const c = Math.cos(aim);
  const den = 2 * c * c * (d * Math.tan(aim) - rise);
  if (den <= 0 || d < 1) return null;
  const v = Math.sqrt((CONFIG.gravity * d * d) / den);
  const p = (v - CONFIG.shotMin) / (CONFIG.shotMax - CONFIG.shotMin);
  return p >= 0 && p <= 1 ? p : null;
}

/** Lo que hace un bot en este paso: elegir blanco, apuntar, cargar y soltar A, a veces moverse. */
function thinkBot(s: OrugaState, t: Tank): void {
  const b = t.bot!;
  if (!t.alive) return;
  // Andar: un ratito después de tirar (o para salir del agua, hacia el lado más alto).
  const wet = s.water < s.plane.h && t.y > s.water - 30;
  if (wet && b.moveUntil <= s.time) {
    const left = groundY(s, Math.max(0, t.x - 120));
    const right = groundY(s, Math.min(s.plane.w - 1, t.x + 120));
    b.moveDir = left < right ? -1 : 1;
    b.moveUntil = s.time + 1;
  }
  const moving = s.time < b.moveUntil && b.moveDir !== 0;
  setHeld(t, 'left', moving && b.moveDir < 0);
  setHeld(t, 'right', moving && b.moveDir > 0);
  // Cargando: suelta A cuando la barra llega a la fuerza elegida (sube durante medio ciclo).
  if (t.chargeAt >= 0) {
    if (s.time - t.chargeAt >= b.release * (CONFIG.powerCycle / 2)) {
      onInput(s, t.id, 'a', false);
      b.release = -1;
      const lv = BOT_LEVELS[s.botLevel];
      b.nextAt = s.time + WEAPON[t.weapon].reload + lv.think[0] + random(s) * (lv.think[1] - lv.think[0]);
      if (random(s) < lv.moveChance) {
        b.moveDir = random(s) < 0.5 ? -1 : 1;
        b.moveUntil = s.time + BOT.move;
      }
      if (t.power) {
        onInput(s, t.id, 'b', true);
        onInput(s, t.id, 'b', false);
      }
    }
    return;
  }
  if (s.time < b.nextAt || s.time < t.readyAt || moving) return;
  // Blanco: el enemigo vivo más cercano. En todos contra todos, según la dificultad, a veces el bot
  // más cercano en vez de una persona (así no van todos contra la misma).
  const lv = BOT_LEVELS[s.botLevel];
  const nearest = (ok: (o: Tank) => boolean): Tank | null => {
    let best: Tank | null = null;
    for (const o of s.tanks.values()) {
      if (o === t || !o.alive || (s.teams && !!o.bot === !!t.bot) || !ok(o)) continue;
      if (!best || Math.abs(o.x - t.x) < Math.abs(best.x - t.x)) best = o;
    }
    return best;
  };
  let target = nearest(() => true);
  if (!target) return;
  if (b.release < 0 && !s.teams && !target.bot && random(s) < lv.spread) target = nearest((o) => !!o.bot) ?? target;
  const face: 1 | -1 = target.x >= t.x ? 1 : -1;
  // Primero mirar y subir el cañón a un ángulo que llegue; cuando está, cargar.
  if (b.release < 0) {
    t.face = face;
    t.pointed = true;
    const tries = [0.75, 0.6, 0.9, 1.05, 0.45, 1.2];
    for (const aim of tries.map((a) => Math.min(CONFIG.aimMax, a + (random(s) - 0.5) * 0.1))) {
      const m = muzzle(t, aim);
      const p = powerFor(m.x, m.y, target.x, target.y - CONFIG.height / 2, aim);
      if (p === null) continue;
      t.aimGoal = Math.max(0, Math.min(CONFIG.aimMax, aim + (random(s) * 2 - 1) * lv.aimError));
      b.release = Math.max(0, Math.min(1, p * (1 + (random(s) * 2 - 1) * lv.error)));
      break;
    }
    if (b.release < 0) {
      b.nextAt = s.time + 0.5; // no llega con ningún ángulo: se acerca
      b.moveDir = face;
      b.moveUntil = s.time + 0.8;
    }
    return;
  }
  if (Math.abs(t.aim - t.aimGoal) < 0.02) onInput(s, t.id, 'a', true);
}

function setHeld(t: Tank, input: Input, on: boolean): void {
  if (on) t.held.add(input);
  else t.held.delete(input);
}
