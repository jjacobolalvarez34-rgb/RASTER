// TRAZO (docs/juegos/TRAZO.md): stickman con armas contra oleadas de sombras, caminando por
// la pared y por las caras de una caja. Puro y determinista: sin DOM, sin red, sin reloj.
//
// Cada cuerpo vive en una superficie (coordenadas propias, piso en y = h). Al salir de ella, o al
// pisar una cara desde la pared, pasa a la superficie que hay en ese mismo punto de la imagen del
// proyector: el punto no salta, solo cambia la perspectiva y hacia dónde cae.

import type { Point, TrazoBiome, TrazoEventView, TrazoFoeKind, TrazoMode, TrazoObstacleKind, TrazoPhase, TrazoShotKind, TrazoWeapon } from '@raster/shared';
import { fromProj, insideQuad, ledgeY, planeAt, toProj, type Ledge, type Plane, BODY_HALF } from './geometry.ts';

export type Weapon = TrazoWeapon;
export const WEAPONS: readonly Weapon[] = ['espada', 'arco', 'pistola', 'escopeta', 'subfusil', 'bazuca', 'granada'];
export type ShotKind = TrazoShotKind;
/** Lo que puede soltar una sombra al caer, con su peso (más pistolas que bazucas). */
export const DROP_POOL: readonly [Weapon, number][] = [
  ['pistola', 5],
  ['arco', 3],
  ['escopeta', 3],
  ['subfusil', 3],
  ['granada', 2],
  ['bazuca', 1],
];
export type FoeKind = TrazoFoeKind;
export type Phase = TrazoPhase;
export type Biome = TrazoBiome;
export type Mode = TrazoMode;
export type ObstacleKind = TrazoObstacleKind;
/** b salta; arriba y abajo apuntan (abajo también baja de la plataforma); a ataca o dispara. */
export type Input = 'up' | 'down' | 'left' | 'right' | 'a' | 'b';

export const CONFIG = {
  // Salto algo largo y flotante, como en Stick Fight: The Game (la referencia del dueño): unos 205 px de
  // alto y 0,86 s en el aire (antes 2400/900: 169 px y 0,75 s).
  gravity: 2200,
  // 2026-12-14 (pedido del dueño: "que salten un poquito más"): 1020, unos 236 px de alto (antes 950, 205).
  jump: 1020,
  /** Resorte (objeto "rebote"): lanza a esta velocidad hacia arriba (unos 410 de alto, el doble del salto). */
  bounce: 1350,
  /** Al soltar el salto antes de tiempo, la subida se corta a esta velocidad. */
  jumpCut: 320,
  // Movilidad como en Stick Fight (pedido del dueño, 2026-12-04): sale casi a toda velocidad de
  // una vez (antes caminaba a 300 y corría recién a los 0,5 s), conserva el impulso al soltar
  // (resbala un poco en el piso y en el aire sigue volando) y controla bien en el aire.
  walk: 400,
  run: 460,
  /** Segundos moviéndose para llegar a la velocidad máxima. */
  runAfter: 0.3,
  accel: 3200,
  airAccel: 2200,
  /** Frenado al soltar: en el piso resbala un poco; en el aire casi no frena. */
  friction: 2000,
  airDrag: 260,
  /** Pegado a un borde en el aire: cae despacio y puede saltar de la pared (trepar saltando). */
  wallSlide: 260,
  wallJump: 880,
  wallPush: 420,
  /** Cada golpe lanza un poco hacia adelante; en el aire sostiene (dos golpes por salto). */
  lunge: 230,
  airHop: 260,
  airHits: 2,
  bodyHeight: 96,
  lives: 3,
  maxLives: 5,
  /** Golpes que aguanta un stickman antes de caer (pedido del dueño, 2026-12-15: "que mueran de 2 golpes"). */
  heroHits: 2,
  /** Tras un golpe que no lo tumba: no le pegan por este rato (parpadea) y sale empujado. */
  hurtGrace: 0.8,
  hurtKnock: 420,
  respawn: 3,
  invulnerable: 1.5,
  waves: 10,
  /**
   * Desde esta oleada (la fundición) los enemigos comunes aguantan `toughHits` golpes (pedido del
   * dueño, 2026-12-19: "pueden aguantar dos golpes, pero ya en niveles superiores", D-098). El bruto no cambia.
   */
  toughFrom: 7,
  toughHits: 2,
  introSeconds: 3,
  restSeconds: 4,
  maxFoes: 10,
  spawnEvery: 0.8,
  /** Tras pasar de superficie, no se puede volver a la de antes durante este tiempo (evita rebotes). */
  transferCooldown: 0.15,
  dropChance: 0.2,
  /** Un arma tirada dura esto y se va (parpadea los últimos `dropBlink` segundos en la pantalla). */
  dropLife: 10,
  dropBlink: 3,
};

/**
 * Modo VS (pedido del dueño: "jugadores contra jugadores"), como en Stick Fight: por rondas, una
 * vida por ronda, gana la ronda el último en pie y la partida el primero en ganar `target` rondas.
 * No hay sombras; las armas caen del cielo. Cada ronda pasa a otro lugar (ciudad, bosque, fundición)
 * con lo suyo que estorba.
 */
export const VS = {
  target: 3,
  /** Respiro entre rondas (se ve quién ganó). */
  rest: 3.5,
  /** Un arma cae del cielo cada `dropEvery` más un azar de `dropJitter`; como mucho `maxDrops` tiradas. */
  firstDrop: 1.5,
  dropEvery: 4.5,
  dropJitter: 2.5,
  maxDrops: 3,
  /** Puntos por tumbar a otro jugador (para la tabla de la noche). */
  killPoints: 100,
  /** Al empezar cada ronda, nadie pega ni recibe durante este tiempo. */
  safe: 1,
};
const BIOMES: readonly Biome[] = ['ciudad', 'bosque', 'fundicion'];

/** Armas que disparan: qué sale, a qué velocidad, cuántos, cuánto se abre y cuánto patea. */
export interface GunSpec {
  shot: ShotKind;
  speed: number;
  /** Proyectiles por disparo (la escopeta suelta un abanico). */
  pellets: number;
  /** Apertura al azar de cada proyectil (radianes, a cada lado). */
  spread: number;
  /** Cuánto se balancea el brazo al apuntar (radianes). */
  sway: number;
  /** Cuánto sube el brazo con cada disparo (radianes); baja solo. */
  kick: number;
  /** Retroceso: empuja al tirador hacia atrás. */
  recoil: number;
  /** Ángulo de salida respecto de la horizontal (negativo = hacia arriba; la granada se lanza en arco). */
  lift: number;
  /** Cuánta gravedad sienten (1 = la de los cuerpos). */
  gravity: number;
  /** Segundos de vida (la granada explota al cumplirlos). */
  life: number;
  /** Se dispara manteniendo A. */
  auto: boolean;
  /** Balas al recogerla (-1 = sin límite). */
  ammo: number;
  /** Radio de la explosión (0 = no explota). */
  blast: number;
  /** El cohete acelera hasta esta velocidad. */
  maxSpeed?: number;
}

interface WeaponSpec {
  cooldown: number;
  /** Ventana del golpe (desde que se aprieta A). */
  hitFrom: number;
  hitTo: number;
  reach: number;
  damage: number;
  knockback: number;
  pierce: number;
  stun: number;
  gun?: GunSpec;
}

export const WEAPON_SPEC: Record<Weapon, WeaponSpec> = {
  espada: { cooldown: 0.3, hitFrom: 0.06, hitTo: 0.16, reach: 80, damage: 1, knockback: 420, pierce: 3, stun: 0.3 },
  arco: {
    cooldown: 0.65, hitFrom: 0.12, hitTo: 0.12, reach: 0, damage: 1, knockback: 260, pierce: 1, stun: 0.15,
    gun: { shot: 'flecha', speed: 950, pellets: 1, spread: 0.02, sway: 0.05, kick: 0.04, recoil: 0, lift: -0.063, gravity: 0.25, life: 3, auto: false, ammo: -1, blast: 0 },
  },
  pistola: {
    cooldown: 0.26, hitFrom: 0, hitTo: 0, reach: 0, damage: 1, knockback: 300, pierce: 1, stun: 0.2,
    gun: { shot: 'bala', speed: 1500, pellets: 1, spread: 0.035, sway: 0.06, kick: 0.12, recoil: 60, lift: 0, gravity: 0, life: 0.9, auto: false, ammo: 14, blast: 0 },
  },
  escopeta: {
    cooldown: 0.85, hitFrom: 0, hitTo: 0, reach: 0, damage: 1, knockback: 460, pierce: 1, stun: 0.35,
    gun: { shot: 'perdigon', speed: 1300, pellets: 5, spread: 0.2, sway: 0.05, kick: 0.22, recoil: 380, lift: 0, gravity: 0.1, life: 0.3, auto: false, ammo: 7, blast: 0 },
  },
  subfusil: {
    cooldown: 0.09, hitFrom: 0, hitTo: 0, reach: 0, damage: 1, knockback: 180, pierce: 1, stun: 0.1,
    gun: { shot: 'bala', speed: 1450, pellets: 1, spread: 0.08, sway: 0.1, kick: 0.05, recoil: 22, lift: 0, gravity: 0, life: 0.7, auto: true, ammo: 36, blast: 0 },
  },
  bazuca: {
    cooldown: 1.2, hitFrom: 0, hitTo: 0, reach: 0, damage: 3, knockback: 820, pierce: 1, stun: 0.7,
    gun: { shot: 'cohete', speed: 520, pellets: 1, spread: 0.025, sway: 0.04, kick: 0.3, recoil: 320, lift: 0, gravity: 0, life: 2.5, auto: false, ammo: 3, blast: 140, maxSpeed: 1150 },
  },
  granada: {
    cooldown: 0.7, hitFrom: 0, hitTo: 0, reach: 0, damage: 3, knockback: 700, pierce: 1, stun: 0.6,
    gun: { shot: 'granada', speed: 760, pellets: 1, spread: 0.06, sway: 0.05, kick: 0.1, recoil: 0, lift: -0.55, gravity: 1, life: 1.15, auto: false, ammo: 4, blast: 120 },
  },
};

/** Puntería con arriba y abajo: hasta dónde llega y el resorte (flojo a propósito: "raro de manejar"). */
export const AIM = { up: -0.7, down: 0.5, stiffness: 38, damping: 4.2 };

/** Balas que trae un arma al recogerla (-1 = sin límite). */
export function ammoOf(w: Weapon): number {
  return WEAPON_SPEC[w].gun?.ammo ?? -1;
}

export const FOE_SPEC: Record<FoeKind, { hp: number; speed: number; reach: number; windup: number; rest: number; scale: number; points: number }> = {
  sombra: { hp: 1, speed: 170, reach: 62, windup: 0.4, rest: 0.9, scale: 1, points: 100 },
  arquera: { hp: 1, speed: 150, reach: 0, windup: 0.6, rest: 2.2, scale: 0.95, points: 150 },
  bruto: { hp: 4, speed: 115, reach: 92, windup: 0.6, rest: 1.3, scale: 1.6, points: 500 },
  // 2026-12-14 (pedido del dueño: "NPC diferentes"): la saltarina se agacha y salta encima del héroe
  // (pega al tocarlo en el aire); la voladora flota arriba y a un costado y se lanza en picada.
  saltarina: { hp: 1, speed: 230, reach: 0, windup: 0.32, rest: 1.0, scale: 0.8, points: 150 },
  voladora: { hp: 1, speed: 260, reach: 0, windup: 0.5, rest: 1.8, scale: 0.85, points: 200 },
};

/** Vida de un enemigo en la oleada n: los comunes aguantan más desde `CONFIG.toughFrom` (D-098). */
export function foeHp(kind: FoeKind, wave: number): number {
  const base = FOE_SPEC[kind].hp;
  return kind !== 'bruto' && wave >= CONFIG.toughFrom ? Math.max(base, CONFIG.toughHits) : base;
}

/** Bioma de cada oleada: 1–3 ciudad, 4–6 bosque, 7–10 fundición (pedido del dueño: "cosas de biomas"). */
export function biomeOf(wave: number): Biome {
  return wave <= 3 ? 'ciudad' : wave <= 6 ? 'bosque' : 'fundicion';
}

/** Bioma de la oleada (o ronda) n según el modo: en VS cambia en cada ronda. */
export function biomeFor(mode: Mode, n: number): Biome {
  return mode === 'vs' ? BIOMES[(Math.max(1, n) - 1) % BIOMES.length]! : biomeOf(n);
}

/** El lugar que se ve ahora: en el respiro, ya el de la oleada o ronda que viene. */
export function stageBiome(s: TrazoState): Biome {
  return biomeFor(s.mode, s.phase === 'rest' ? s.wave + 1 : Math.max(1, s.wave));
}

/** Lo que estorba en cada bioma (pedido del dueño: "cosas en el mundo que estorben y haya que esquivar"). */
export const OBSTACLE_OF: Record<Biome, ObstacleKind> = { ciudad: 'escombro', bosque: 'tronco', fundicion: 'llama' };

/**
 * Obstáculos: salen en la pared durante las oleadas, cerca de algún héroe, y siempre avisan antes
 * (sombra en el piso, flecha en el borde, rejilla que se calienta). Quitan una vida a los héroes; a
 * las sombras no les hacen nada, como los peligros del montaje.
 */
export const OBSTACLE = {
  /** El primero sale a estos segundos de empezar la oleada; después, cada `every` más un azar de `jitter`. */
  first: 4,
  every: 5.5,
  jitter: 3,
  max: 2,
  escombro: { warn: 2.0, r: 30 },
  tronco: { warn: 2.0, r: 28, speed: 340 },
  llama: { warn: 2.0, r: 26, burn: 0.9, height: 230 },
};

export interface Obstacle {
  id: number;
  kind: ObstacleKind;
  plane: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  born: number;
  /** Desde cuándo cae, rueda o quema (antes solo avisa). */
  activeAt: number;
  /** Cuándo se apaga el fuego (los demás terminan al chocar o salir). */
  endAt: number;
}

export interface Body {
  id: string;
  plane: number;
  /** Pies, en coordenadas de su superficie. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: 1 | -1;
  ground: boolean;
  /** Sobre qué plataforma está parado (-1 = piso o en el aire). */
  ledge: number;
  /** Atravesar plataformas hasta este momento (abajo). */
  dropUntil: number;
  /** De qué superficie vino y hasta cuándo no puede volver a ella. */
  lastPlane: number;
  lastPlaneUntil: number;
  scale: number;
  /** Pegado a un borde de su superficie: -1 izquierda, 1 derecha, 0 ninguno. */
  wall: -1 | 0 | 1;
  /** Lo lanzó un resorte: hasta este momento soltar el salto no corta la subida. */
  bounceUntil?: number;
}

export interface Hero extends Body {
  name: string;
  weapon: Weapon;
  held: Set<Input>;
  /** Momento del último ataque (-Infinity = nunca). */
  attackAt: number;
  combo: number;
  /** Ya golpeó en este ataque (no pega dos veces el mismo golpe). */
  hitIds: Set<string>;
  walkFor: number;
  lives: number;
  /** Golpes que le quedan en esta vida (empieza en `CONFIG.heroHits`). */
  hp: number;
  score: number;
  kills: number;
  alive: boolean;
  /** Cuándo vuelve (si cayó y le quedan vidas). */
  respawnAt: number;
  invulnerableUntil: number;
  /** No recoge armas hasta este momento (acaba de soltar una). */
  pickupLockUntil: number;
  jumpHeld: boolean;
  /** Golpes dados en el aire desde el último salto (los primeros sostienen). */
  airHits: number;
  /** Balas que le quedan (-1 = sin límite). */
  ammo: number;
  /** Vaivén propio del brazo al apuntar (cada héroe distinto). */
  aimPhase: number;
  /** Cuánto subió el brazo por el retroceso (baja solo). */
  kick: number;
  /**
   * Puntería que eligió con arriba y abajo (radianes, negativo = arriba). Va con un resorte flojo:
   * llega tarde, se pasa y tiembla, así se puede apuntar pero no con precisión (pedido del dueño).
   */
  aimBase: number;
  aimVel: number;
}

export interface Foe extends Body {
  kind: FoeKind;
  hp: number;
  /** Vida con la que llegó (para las rayitas de vida en la pantalla). */
  maxHp: number;
  /** Aparece "trazándose": hasta este momento no se mueve ni pega. */
  readyAt: number;
  /** Preparando el golpe desde este momento (-1 = no). */
  windupAt: number;
  restUntil: number;
  stunUntil: number;
  /** Para detectar que está atascado (y saltar). */
  stuckFor: number;
  lastX: number;
  nextJumpAt: number;
  /** No vuelve a saltar de una pared hasta este momento. */
  wallJumpAt: number;
  /** Saltarina en pleno salto de ataque: pega si toca a un héroe. */
  leaping: boolean;
  /** Voladora en picada hasta este momento. */
  diveUntil: number;
}

export interface Arrow {
  id: number;
  kind: ShotKind;
  /** Arma que lo disparó (daño, empuje y explosión salen de ahí). */
  weapon: Weapon;
  plane: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** true = de una arquera (pega a héroes); false = de un héroe. */
  foe: boolean;
  owner: string;
  born: number;
  lastPlane: number;
  lastPlaneUntil: number;
}

export interface Drop {
  id: number;
  plane: number;
  x: number;
  y: number;
  vy: number;
  weapon: Weapon;
  born: number;
}

export type TrazoEvent = TrazoEventView;

export interface TrazoState {
  /** coop: todos contra las sombras; vs: todos contra todos, por rondas. */
  mode: Mode;
  planes: Plane[];
  /** Las repisas como empezaron (las pintadas rotas vuelven a armarse en el respiro). */
  ledgesBase: Ledge[][];
  phase: Phase;
  /** Momento en que empezó la fase. */
  phaseAt: number;
  time: number;
  wave: number;
  heroes: Map<string, Hero>;
  foes: Map<string, Foe>;
  arrows: Arrow[];
  drops: Drop[];
  /** Enemigos de la oleada que aún no salen. */
  queue: FoeKind[];
  nextSpawnAt: number;
  obstacles: Obstacle[];
  nextObstacleAt: number;
  /** VS: rondas ganadas por cada héroe, quién ganó la última ('' = empate) y quién la partida. */
  wins: Map<string, number>;
  roundWinner: string | null;
  winner: string | null;
  nextDropAt: number;
  seq: number;
  rng: number;
  events: TrazoEvent[];
}

// ─── Azar determinista (mulberry32) ─────────────────────────────────────────
function random(s: TrazoState): number {
  let t = (s.rng = (s.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function newBody(id: string, plane: number, x: number, y: number, scale = 1): Body {
  return { id, plane, x, y, vx: 0, vy: 0, face: 1, ground: false, ledge: -1, dropUntil: 0, lastPlane: -1, lastPlaneUntil: 0, scale, wall: 0 };
}

/** Dónde aparece (o reaparece) el héroe número i: en la pared, repartidos (en VS, lejos unos de otros). */
function heroSpot(s: TrazoState, i: number): { x: number; y: number } {
  const wall = s.planes[0]!;
  const x = wall.w * (s.mode === 'vs' ? [0.12, 0.88, 0.36, 0.64][i % 4]! : 0.18 + 0.16 * (i % 4));
  // Si cae en una torre, aparece parado encima.
  const tower = wall.blocks.find((k) => x >= k.x1 - BODY_HALF && x <= k.x2 + BODY_HALF);
  return { x, y: tower ? tower.top : wall.h };
}

export function createState(planes: Plane[], heroes: { id: string; name: string }[], seed = 1, mode: Mode = 'coop'): TrazoState {
  if (!planes.length) throw new Error('TRAZO necesita al menos una superficie');
  const s: TrazoState = {
    // Todos contra todos necesita al menos dos.
    mode: mode === 'vs' && heroes.length >= 2 ? 'vs' : 'coop',
    planes,
    ledgesBase: planes.map((p) => p.ledges.map((l) => ({ ...l }))),
    phase: 'intro',
    phaseAt: 0,
    time: 0,
    wave: 0,
    heroes: new Map(),
    foes: new Map(),
    arrows: [],
    drops: [],
    queue: [],
    nextSpawnAt: 0,
    obstacles: [],
    nextObstacleAt: Infinity,
    wins: new Map(heroes.map((h) => [h.id, 0])),
    roundWinner: null,
    winner: null,
    nextDropAt: Infinity,
    seq: 0,
    rng: seed | 0,
    events: [],
  };
  heroes.forEach((h, i) => {
    const spot = heroSpot(s, i);
    s.heroes.set(h.id, {
      ...newBody(h.id, 0, spot.x, spot.y),
      name: h.name,
      weapon: 'espada',
      held: new Set(),
      attackAt: -Infinity,
      combo: 0,
      hitIds: new Set(),
      walkFor: 0,
      lives: CONFIG.lives,
      hp: CONFIG.heroHits,
      score: 0,
      kills: 0,
      alive: true,
      respawnAt: 0,
      invulnerableUntil: 0,
      pickupLockUntil: 0,
      jumpHeld: false,
      airHits: 0,
      ammo: -1,
      aimPhase: i * 2.17 + 0.6,
      kick: 0,
      aimBase: 0,
      aimVel: 0,
    });
  });
  return s;
}

export function onInput(s: TrazoState, id: string, input: Input, pressed: boolean): void {
  const h = s.heroes.get(id);
  if (!h) return;
  if (pressed) h.held.add(input);
  else h.held.delete(input);
  if (!pressed || !h.alive || s.phase === 'won' || s.phase === 'lost') return;
  if (input === 'a') attack(s, h);
  const onThinLedge = h.ground && h.ledge >= 0 && !s.planes[h.plane]!.ledges[h.ledge]!.solid;
  // Abajo + saltar baja de la plataforma (con arma de fuego, abajo solo no: está apuntando).
  if (input === 'b' && h.held.has('down') && onThinLedge) {
    h.dropUntil = s.time + 0.25;
    return;
  }
  if (input === 'b' && h.ground) {
    h.vy = -CONFIG.jump;
    h.ground = false;
    h.ledge = -1;
    h.jumpHeld = true;
  } else if (input === 'b' && h.wall) {
    // Salto de pared: sale despedido hacia el otro lado; saltando de nuevo se trepa.
    h.vy = -CONFIG.wallJump;
    h.vx = -h.wall * CONFIG.wallPush;
    h.face = h.wall > 0 ? -1 : 1;
    h.jumpHeld = true;
    h.airHits = 0;
    h.wall = 0;
  }
  if (input === 'down' && onThinLedge && !WEAPON_SPEC[h.weapon].gun) h.dropUntil = s.time + 0.25;
}

function attack(s: TrazoState, h: Hero): void {
  const spec = WEAPON_SPEC[h.weapon];
  if (s.time - h.attackAt < spec.cooldown) return;
  h.combo = h.weapon === 'espada' && s.time - h.attackAt < spec.cooldown + 0.3 ? (h.combo + 1) % 3 : 0;
  h.attackAt = s.time;
  h.hitIds.clear();
  const gun = spec.gun;
  if (!gun) {
    h.vx = clampAbs(h.vx + h.face * CONFIG.lunge, CONFIG.run * 1.35);
    if (!h.ground && h.airHits < CONFIG.airHits) {
      h.airHits++;
      h.vy = Math.min(h.vy, -CONFIG.airHop);
    }
    s.events.push({ type: 'swing', id: h.id, weapon: h.weapon });
    return;
  }
  s.events.push({ type: 'swing', id: h.id, weapon: h.weapon });
  // El disparo sale hacia donde apunta el brazo en ese momento (vaivén + retroceso), más un poco de azar.
  const aim = aimOf(s, h);
  for (let i = 0; i < gun.pellets; i++) {
    const fan = gun.pellets > 1 ? (i / (gun.pellets - 1) - 0.5) * 2 * gun.spread : 0;
    const angle = gun.lift + aim + fan + (random(s) - 0.5) * 2 * gun.spread * (gun.pellets > 1 ? 0.35 : 1);
    const speed = gun.speed * (gun.pellets > 1 ? 0.9 + random(s) * 0.2 : 1);
    s.arrows.push(makeShot(s, gun.shot, h.weapon, h.plane, h.x + h.face * 26, h.y - CONFIG.bodyHeight * 0.62, h.face * speed * Math.cos(angle), speed * Math.sin(angle), false, h.id));
  }
  h.kick = Math.min(0.5, h.kick + gun.kick);
  if (gun.recoil) h.vx = clampAbs(h.vx - h.face * gun.recoil, CONFIG.run * 1.6);
  if (h.ammo > 0) {
    h.ammo--;
    if (h.ammo === 0) {
      s.events.push({ type: 'empty', id: h.id, weapon: h.weapon });
      h.weapon = 'espada';
      h.ammo = -1;
    }
  }
}

/**
 * Hacia dónde apunta el brazo del arma (radianes, negativo = arriba): un vaivén propio de cada
 * héroe (más al correr y en el aire) y el retroceso de los últimos disparos. Así las balas no
 * salen todas iguales. Determinista: depende solo del tiempo de la partida.
 */
export function aimOf(s: TrazoState, h: Hero): number {
  const gun = WEAPON_SPEC[h.weapon].gun;
  if (!gun) return 0;
  const moving = Math.min(1, Math.abs(h.vx) / CONFIG.run) * 0.6 + (h.ground ? 0 : 0.5);
  const t = s.time;
  const p = h.aimPhase;
  const wave = Math.sin(t * 2.3 + p) * 0.6 + Math.sin(t * 3.9 + p * 1.7) * 0.4;
  // Cuanto más lejos del frente apunta, más le tiembla el brazo.
  return h.aimBase + gun.sway * wave * (1 + moving + Math.abs(h.aimBase) * 1.5) - h.kick;
}

function makeShot(s: TrazoState, kind: ShotKind, weapon: Weapon, plane: number, x: number, y: number, vx: number, vy: number, foe: boolean, owner: string): Arrow {
  return { id: ++s.seq, kind, weapon, plane, x, y, vx, vy, foe, owner, born: s.time, lastPlane: -1, lastPlaneUntil: 0 };
}

// ─── Física y paso entre superficies ────────────────────────────────────────

/** Mueve un cuerpo un paso: gravedad, piso, plataformas y, si sale de su superficie, la cambia. */
function moveBody(s: TrazoState, b: Body, dt: number): void {
  const plane = s.planes[b.plane]!;
  const prevY = b.y;
  b.vy = Math.min(b.vy + CONFIG.gravity * dt, 1800);
  let x = b.x + b.vx * dt;
  let y = b.y + b.vy * dt;
  b.ground = false;
  // Plataformas de un solo sentido: se aterriza si se venía de arriba.
  let landed = -1;
  if (b.vy >= 0) {
    plane.ledges.forEach((l, i) => {
      if (s.time < b.dropUntil && !l.solid) return;
      const ly = ledgeY(l, x);
      const lyPrev = ledgeY(l, b.x);
      if (ly === null || lyPrev === null) return;
      if (prevY <= lyPrev + 2 && y >= ly && (landed < 0 || ly < y)) {
        y = ly;
        landed = i;
      }
    });
  }
  if (landed >= 0 && plane.ledges[landed]!.bounce) {
    // Resorte: no se queda parado, sale disparado hacia arriba.
    b.vy = -CONFIG.bounce;
    b.bounceUntil = s.time + 0.8;
    landed = -1;
  } else if (landed >= 0) {
    b.vy = 0;
    b.ground = true;
  }
  b.ledge = landed;
  if (y >= plane.h) {
    y = plane.h;
    b.vy = 0;
    b.ground = true;
    b.ledge = -1;
  }
  // Muros: no se atraviesan de lado (por encima del techo se pisa, eso lo hace la plataforma).
  const r = BODY_HALF * b.scale;
  let hit: -1 | 0 | 1 = 0;
  for (const k of plane.blocks) {
    if (y <= k.top + 1) continue;
    const left = k.x1 - r;
    const right = k.x2 + r;
    if (x <= left || x >= right) continue;
    const fromLeft = b.x <= left + 0.5 || (b.x < right - 0.5 && x - left < right - x);
    if (fromLeft) {
      x = left;
      b.vx = Math.min(0, b.vx);
      hit = 1;
    } else {
      x = right;
      b.vx = Math.max(0, b.vx);
      hit = -1;
    }
  }
  b.x = x;
  b.y = y;
  const home = b.plane;
  settlePlane(s, b, dt);
  if (hit && !b.ground && b.plane === home) b.wall = hit;
}

/** Si el cuerpo pisó otra superficie (o salió de la suya), pasa a ella en el mismo punto de la imagen. */
function settlePlane(s: TrazoState, b: Body, dt: number): void {
  const plane = s.planes[b.plane]!;
  const feet = toProj(plane, b.x, b.y);
  let target = -1;
  if (b.plane === 0) {
    // En la pared: si los pies caen dentro de una cara (y no está parado encima de ella), entra.
    if (!b.ground || b.ledge < 0 || plane.ledges[b.ledge]!.face < 0) {
      for (let i = s.planes.length - 1; i >= 1; i--) {
        if (i === b.lastPlane && s.time < b.lastPlaneUntil) continue;
        if (insideQuad(s.planes[i]!.quad, feet, -1)) {
          target = i;
          break;
        }
      }
    }
  } else if (b.x < 0 || b.x > plane.w || b.y < 0) {
    // Salió de una cara: a la superficie que haya en ese punto (otra cara o la pared).
    target = planeAt(s.planes, feet, b.plane, 1);
    // La caja suele llegar más abajo que la pared (está delante, en el piso): si los pies no caen
    // en ninguna superficie, se mira la cintura y se baja al piso de la que la tenga.
    if (target < 0) target = planeAt(s.planes, toProj(plane, b.x, b.y - CONFIG.bodyHeight * b.scale * 0.5), b.plane, 1);
    if (target === b.lastPlane && s.time < b.lastPlaneUntil && target !== 0) target = -1;
  }
  if (target >= 0 && target !== b.plane) {
    transfer(s, b, target, feet, dt);
    return;
  }
  // Sin a dónde ir: se queda en su superficie.
  const p = s.planes[b.plane]!;
  b.wall = 0;
  if (b.x <= 0) {
    b.x = 0;
    b.vx = Math.max(0, b.vx);
    if (!b.ground) b.wall = -1;
  } else if (b.x >= p.w) {
    b.x = p.w;
    b.vx = Math.min(0, b.vx);
    if (!b.ground) b.wall = 1;
  }
  if (b.plane === 0 && b.y < -p.h * 0.5) b.y = -p.h * 0.5;
}

function transfer(s: TrazoState, b: Body, target: number, feet: Point, dt: number): void {
  const from = s.planes[b.plane]!;
  const to = s.planes[target]!;
  // Velocidad: se lleva por la imagen del proyector (diferencia finita).
  const step = Math.max(dt, 1 / 120);
  const ahead = toProj(from, b.x + b.vx * step, b.y + b.vy * step);
  const p = fromProj(to, feet);
  const q = fromProj(to, ahead);
  b.lastPlane = b.plane;
  b.lastPlaneUntil = s.time + CONFIG.transferCooldown;
  b.plane = target;
  b.x = Math.min(Math.max(p.x, 0), to.w);
  b.y = Math.min(p.y, to.h);
  b.vx = clampAbs((q.x - p.x) / step, 1400);
  b.vy = clampAbs((q.y - p.y) / step, 1800);
  b.ground = b.y >= to.h;
  b.ledge = -1;
  b.wall = 0;
  if (b.ground) b.vy = 0;
  s.events.push({ type: 'transfer', id: b.id, at: { x: feet.x, y: feet.y } });
}

const clampAbs = (v: number, m: number) => Math.max(-m, Math.min(m, v));

/** Punto del cuerpo a cierta altura (0 = pies, 1 = cabeza), en el proyector. */
function projAt(s: TrazoState, b: Body, height: number): Point {
  return toProj(s.planes[b.plane]!, b.x, b.y - CONFIG.bodyHeight * b.scale * height);
}

// ─── Paso del juego ─────────────────────────────────────────────────────────

export function tick(s: TrazoState, dt: number): void {
  s.events = [];
  s.time += dt;
  if (s.phase === 'won' || s.phase === 'lost') {
    s.obstacles = [];
    for (const h of s.heroes.values()) if (h.alive) moveBody(s, h, dt);
    return;
  }
  const vs = s.mode === 'vs';
  const begin = vs ? startRound : startWave;
  if (s.phase === 'intro' && s.time - s.phaseAt >= CONFIG.introSeconds) begin(s, 1);
  if (s.phase === 'rest' && s.time - s.phaseAt >= (vs ? VS.rest : CONFIG.restSeconds)) begin(s, s.wave + 1);
  if (s.phase === 'wave') {
    if (vs) skyDrop(s);
    else spawnFoes(s);
    spawnObstacle(s);
  }

  for (const h of s.heroes.values()) stepHero(s, h, dt);
  for (const f of s.foes.values()) stepFoe(s, f, dt);
  stepArrows(s, dt);
  stepDrops(s, dt);
  stepObstacles(s, dt);

  if (vs) {
    endRound(s);
    return;
  }
  if (s.phase === 'wave' && s.queue.length === 0 && s.foes.size === 0) {
    if (s.wave >= CONFIG.waves) {
      s.phase = 'won';
      s.phaseAt = s.time;
      s.events.push({ type: 'won' });
    } else {
      s.phase = 'rest';
      s.phaseAt = s.time;
      // Cambia el bioma: lo que estorbaba en el anterior no pasa al siguiente.
      if (biomeOf(s.wave + 1) !== biomeOf(s.wave)) s.obstacles = [];
      // Vida extra cada 3 oleadas superadas.
      if (s.wave % 3 === 0) {
        for (const h of s.heroes.values()) {
          if (h.lives > 0 && h.lives < CONFIG.maxLives) {
            h.lives++;
            s.events.push({ type: 'life', id: h.id });
          }
        }
      }
    }
  }
  if ([...s.heroes.values()].every((h) => !h.alive && h.lives <= 0)) {
    s.phase = 'lost';
    s.phaseAt = s.time;
    s.events.push({ type: 'lost' });
  }
}

/**
 * Qué trae la oleada n: sombras, arqueras desde la 3, saltarinas desde la 4 (el bosque), voladoras
 * desde la 7 (la fundición) y un bruto cada 3 oleadas, al final.
 */
export function waveFoes(n: number): FoeKind[] {
  const total = 3 + 2 * (n - 1);
  const brutes = n % 3 === 0 ? (n >= 9 ? 2 : 1) : 0;
  const archers = n >= 3 ? Math.floor(total / 4) : 0;
  const jumpers = n >= 4 ? Math.floor(total / 5) : 0;
  const flyers = n >= 7 ? Math.floor(total / 6) : 0;
  const out: FoeKind[] = [];
  for (let i = 0; i < total - brutes - archers - jumpers - flyers; i++) out.push('sombra');
  const spread = (kind: FoeKind, count: number, from: number) => {
    for (let i = 0; i < count; i++) out.splice(Math.min(out.length, from + i * 3), 0, kind);
  };
  spread('arquera', archers, 1);
  spread('saltarina', jumpers, 2);
  spread('voladora', flyers, 3);
  for (let i = 0; i < brutes; i++) out.push('bruto');
  return out;
}

/** VS: empieza la ronda n. Todos vuelven a su lugar con una vida y la espada; el lugar cambia. */
function startRound(s: TrazoState, n: number): void {
  rebuildLedges(s);
  s.wave = n;
  s.phase = 'wave';
  s.phaseAt = s.time;
  s.roundWinner = null;
  s.arrows = [];
  s.drops = [];
  s.obstacles = [];
  s.nextObstacleAt = s.time + OBSTACLE.first;
  s.nextDropAt = s.time + VS.firstDrop;
  [...s.heroes.values()].forEach((h, i) => {
    const spot = heroSpot(s, i);
    Object.assign(h, newBody(h.id, 0, spot.x, spot.y));
    h.face = spot.x < s.planes[0]!.w / 2 ? 1 : -1;
    h.alive = true;
    h.lives = 1;
    h.hp = CONFIG.heroHits;
    h.weapon = 'espada';
    h.ammo = -1;
    h.attackAt = -Infinity;
    h.airHits = 0;
    h.kick = 0;
    h.invulnerableUntil = s.time + VS.safe;
  });
  s.events.push({ type: 'wave', n });
}

/** VS: si queda uno (o ninguno) en pie, termina la ronda; con `target` rondas, la partida. */
function endRound(s: TrazoState): void {
  if (s.phase !== 'wave') return;
  const standing = [...s.heroes.values()].filter((h) => h.alive);
  if (standing.length > 1) return;
  const winner = standing[0]?.id ?? '';
  s.roundWinner = winner;
  if (winner) s.wins.set(winner, (s.wins.get(winner) ?? 0) + 1);
  s.events.push({ type: 'round', n: s.wave, winner: winner || null });
  s.phaseAt = s.time;
  if (winner && (s.wins.get(winner) ?? 0) >= VS.target) {
    s.phase = 'won';
    s.winner = winner;
    s.events.push({ type: 'won', winner });
  } else {
    s.phase = 'rest';
    s.obstacles = [];
  }
}

/** VS: las armas caen del cielo en un punto al azar de la pared. */
function skyDrop(s: TrazoState): void {
  if (s.time < s.nextDropAt) return;
  s.nextDropAt = s.time + VS.dropEvery + random(s) * VS.dropJitter;
  if (s.drops.length >= VS.maxDrops) return;
  const wall = s.planes[0]!;
  s.drops.push({ id: ++s.seq, plane: 0, x: wall.w * (0.08 + random(s) * 0.84), y: 0, vy: 0, weapon: pickDrop(random(s)), born: s.time });
}

function startWave(s: TrazoState, n: number): void {
  rebuildLedges(s);
  s.wave = n;
  s.phase = 'wave';
  s.phaseAt = s.time;
  s.queue = waveFoes(n);
  s.nextSpawnAt = s.time + 0.5;
  s.nextObstacleAt = s.time + OBSTACLE.first;
  s.events.push({ type: 'wave', n });
}

function spawnFoes(s: TrazoState): void {
  if (!s.queue.length || s.time < s.nextSpawnAt || s.foes.size >= CONFIG.maxFoes) return;
  const kind = s.queue.shift()!;
  s.nextSpawnAt = s.time + CONFIG.spawnEvery;
  // Superficie al azar (más probable la más ancha), por uno de sus costados, lejos de los héroes.
  const weights = s.planes.map((p) => p.w);
  let r = random(s) * weights.reduce((a, b) => a + b, 0);
  let plane = 0;
  for (; plane < s.planes.length - 1; plane++) {
    r -= weights[plane]!;
    if (r <= 0) break;
  }
  // La voladora no pasa de superficie: siempre en la pared, entrando alto por un costado.
  if (kind === 'voladora') plane = 0;
  const p = s.planes[plane]!;
  const heroesHere = [...s.heroes.values()].filter((h) => h.alive && h.plane === plane);
  const leftFar = heroesHere.every((h) => h.x > p.w * 0.35);
  const rightFar = heroesHere.every((h) => h.x < p.w * 0.65);
  let side = random(s) < 0.5 ? 0 : 1;
  if (side === 0 && !leftFar && rightFar) side = 1;
  if (side === 1 && !rightFar && leftFar) side = 0;
  const spec = FOE_SPEC[kind];
  const hp = foeHp(kind, s.wave);
  const id = `foe-${++s.seq}`;
  const foe: Foe = {
    ...newBody(id, plane, side === 0 ? 20 : p.w - 20, kind === 'voladora' ? p.h * 0.4 : p.h, spec.scale),
    kind,
    hp,
    maxHp: hp,
    readyAt: s.time + 0.5,
    windupAt: -1,
    restUntil: 0,
    stunUntil: 0,
    stuckFor: 0,
    lastX: 0,
    nextJumpAt: s.time + 1 + random(s),
    wallJumpAt: 0,
    leaping: false,
    diveUntil: 0,
  };
  foe.face = side === 0 ? 1 : -1;
  s.foes.set(id, foe);
}

function stepHero(s: TrazoState, h: Hero, dt: number): void {
  if (!h.alive) {
    if (h.lives > 0 && s.time >= h.respawnAt) {
      const i = [...s.heroes.keys()].indexOf(h.id);
      const spot = heroSpot(s, i);
      Object.assign(h, newBody(h.id, 0, spot.x, spot.y));
      h.airHits = 0;
      h.hp = CONFIG.heroHits;
      h.alive = true;
      h.invulnerableUntil = s.time + CONFIG.invulnerable;
      s.events.push({ type: 'heroBack', id: h.id });
    }
    return;
  }
  const dir = (h.held.has('right') ? 1 : 0) - (h.held.has('left') ? 1 : 0);
  h.walkFor = dir ? h.walkFor + dt : 0;
  const top = h.walkFor > CONFIG.runAfter ? CONFIG.run : CONFIG.walk;
  if (dir) {
    const accel = h.ground ? CONFIG.accel : CONFIG.airAccel;
    // Si ya va más rápido en esa dirección (lo lanzó un golpe o una pared), no lo frena de golpe.
    const want = dir * top;
    if (Math.sign(h.vx) !== dir || Math.abs(h.vx) < top) h.vx += clampAbs(want - h.vx, accel * dt);
    else h.vx += clampAbs(want - h.vx, CONFIG.airDrag * dt);
  } else {
    h.vx += clampAbs(-h.vx, (h.ground ? CONFIG.friction : CONFIG.airDrag) * dt);
  }
  if (h.ground) h.airHits = 0;
  // Pegado a la pared, empujando hacia ella: resbala despacio.
  const hugging = h.wall !== 0 && !h.ground && dir === h.wall;
  if (hugging && h.vy > CONFIG.wallSlide) h.vy = CONFIG.wallSlide;
  if (!hugging && dir !== h.wall) h.wall = 0;
  if (dir) h.face = dir > 0 ? 1 : -1;
  // El brazo vuelve solo después del retroceso; las armas automáticas disparan mientras se mantiene A.
  h.kick *= Math.exp(-7 * dt);
  // Apuntar: arriba sube el brazo y abajo lo baja, con un resorte flojo que llega tarde y se pasa.
  const aimWant = (h.held.has('up') ? AIM.up : 0) + (h.held.has('down') ? AIM.down : 0);
  h.aimVel += ((aimWant - h.aimBase) * AIM.stiffness - h.aimVel * AIM.damping) * dt;
  h.aimBase += h.aimVel * dt;
  if (h.held.has('a') && WEAPON_SPEC[h.weapon].gun?.auto) attack(s, h);
  // Salto variable: soltar antes corta la subida.
  if (!h.held.has('b') && h.vy < -CONFIG.jumpCut && !(h.bounceUntil && s.time < h.bounceUntil)) h.vy = -CONFIG.jumpCut;
  moveBody(s, h, dt);
  if (touchesHazard(s, h)) {
    hurtHero(s, h, h.x - h.face * 10);
    return;
  }
  heroStrikes(s, h);
  // Recoger armas del piso (se cambia sola; la vieja queda tirada).
  if (s.time >= h.pickupLockUntil) {
    const feet = toProj(s.planes[h.plane]!, h.x, h.y);
    const drop = s.drops.find((d) => s.time - d.born > 0.4 && dist(toProj(s.planes[d.plane]!, d.x, d.y), feet) < 46);
    if (drop) {
      const old = h.weapon;
      h.weapon = drop.weapon;
      h.ammo = ammoOf(h.weapon);
      // La espada de base no queda tirada (si no, el piso se llena de espadas): desaparece.
      if (old === 'espada') s.drops = s.drops.filter((d) => d !== drop);
      else {
        drop.weapon = old;
        drop.born = s.time;
      }
      h.pickupLockUntil = s.time + 0.8;
      s.events.push({ type: 'pickup', id: h.id, weapon: h.weapon });
    }
  }
}

const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

/** El golpe del héroe (espada, lanza, maza): pega a las sombras frente a él, medido en la imagen. */
function heroStrikes(s: TrazoState, h: Hero): void {
  const spec = WEAPON_SPEC[h.weapon];
  const t = s.time - h.attackAt;
  if (spec.gun || t < spec.hitFrom || t > spec.hitTo) return;
  const plane = s.planes[h.plane]!;
  const hip = toProj(plane, h.x, h.y - CONFIG.bodyHeight * 0.55);
  // Hacia dónde es "adelante" en la imagen (la cara puede estar girada).
  const ahead = toProj(plane, h.x + h.face * 10, h.y - CONFIG.bodyHeight * 0.55);
  const fx = (ahead.x - hip.x) / 10;
  const fy = (ahead.y - hip.y) / 10;
  const fl = Math.hypot(fx, fy) || 1;
  let hits = 0;
  const foes = [...s.foes.values()].filter((f) => s.time >= f.readyAt && !h.hitIds.has(f.id));
  foes.sort((a, b) => dist(projAt(s, a, 0.5), hip) - dist(projAt(s, b, 0.5), hip));
  for (const f of foes) {
    if (hits >= spec.pierce) break;
    const c = projAt(s, f, 0.5);
    const dx = c.x - hip.x;
    const dy = c.y - hip.y;
    const along = (dx * fx + dy * fy) / fl;
    const across = Math.abs(dx * fy - dy * fx) / fl;
    if (along < -18 || along > spec.reach + 20 * f.scale || across > 60 * f.scale) continue;
    h.hitIds.add(f.id);
    hits++;
    damageFoe(s, f, spec.damage + (h.weapon === 'espada' && h.combo === 2 ? 1 : 0), h, spec.knockback, spec.stun);
  }
  if (s.mode !== 'vs') return;
  // VS: el golpe también tumba a los otros jugadores que estén delante.
  for (const o of s.heroes.values()) {
    if (o === h || !o.alive || h.hitIds.has(o.id)) continue;
    const c = projAt(s, o, 0.5);
    const dx = c.x - hip.x;
    const dy = c.y - hip.y;
    const along = (dx * fx + dy * fy) / fl;
    const across = Math.abs(dx * fy - dy * fx) / fl;
    if (along < -18 || along > spec.reach + 20 || across > 60) continue;
    h.hitIds.add(o.id);
    hurtHero(s, o, h.x, h);
  }
}

/** `away`: hacia dónde sale despedido en la superficie del enemigo (si no, hacia donde mira el héroe). */
function damageFoe(s: TrazoState, f: Foe, damage: number, by: Hero, knockback: number, stun: number, away?: number): void {
  f.hp -= damage;
  s.events.push({ type: 'hit', plane: f.plane, x: f.x, y: f.y - CONFIG.bodyHeight * f.scale * 0.55, foe: true });
  // Empuje en la dirección en que mira el héroe, llevado a la superficie del enemigo.
  const fp = s.planes[f.plane]!;
  const hp = s.planes[by.plane]!;
  const a = toProj(hp, by.x, by.y);
  const b = toProj(hp, by.x + by.face * 10, by.y);
  const pa = fromProj(fp, a);
  const pb = fromProj(fp, b);
  const kx = away ?? (Math.sign(pb.x - pa.x) || by.face);
  f.vx = (kx * knockback) / f.scale;
  f.vy = -knockback * 0.5;
  f.ground = false;
  f.windupAt = -1;
  f.leaping = false;
  f.diveUntil = 0;
  f.stunUntil = s.time + stun;
  if (f.hp > 0) return;
  s.foes.delete(f.id);
  by.kills++;
  by.score += FOE_SPEC[f.kind].points;
  s.events.push({ type: 'kill', id: f.id, kind: f.kind, plane: f.plane, x: f.x, y: f.y, vx: f.vx, face: f.face, by: by.id });
  if (random(s) < CONFIG.dropChance) {
    const weapon = pickDrop(random(s));
    s.drops.push({ id: ++s.seq, plane: f.plane, x: f.x, y: f.y - 20, vy: -200, weapon, born: s.time });
  }
}

/** Arma que suelta una sombra, según los pesos de DROP_POOL (r en [0, 1)). */
export function pickDrop(r: number): Weapon {
  const total = DROP_POOL.reduce((n, [, w]) => n + w, 0);
  let x = r * total;
  for (const [weapon, w] of DROP_POOL) {
    if (x < w) return weapon;
    x -= w;
  }
  return DROP_POOL[0]![0];
}

/** ¿El cuerpo toca un peligro de su superficie? */
function touchesHazard(s: TrazoState, b: Body): boolean {
  const r = BODY_HALF * b.scale;
  const top = b.y - CONFIG.bodyHeight * b.scale;
  return s.planes[b.plane]!.hazards.some((k) => b.x + r > k.x1 && b.x - r < k.x2 && b.y > k.top && top < k.bottom);
}

/**
 * Un golpe al héroe. Los primeros lo dejan herido (sale empujado y parpadea un rato); el último
 * (`CONFIG.heroHits`) le quita una vida. `by`: otro jugador que le pegó (en VS suma si lo tumba).
 */
function hurtHero(s: TrazoState, h: Hero, fromX: number, by?: Hero): void {
  if (!h.alive || s.time < h.invulnerableUntil) return;
  if (h.hp > 1) {
    h.hp--;
    h.invulnerableUntil = s.time + CONFIG.hurtGrace;
    h.vx = (h.x >= fromX ? 1 : -1) * CONFIG.hurtKnock;
    h.vy = Math.min(h.vy, -CONFIG.hurtKnock * 0.5);
    h.ground = false;
    s.events.push({ type: 'hit', plane: h.plane, x: h.x, y: h.y - CONFIG.bodyHeight * 0.55, foe: false });
    return;
  }
  h.hp = 0;
  if (by && by !== h) {
    by.kills++;
    by.score += VS.killPoints;
  }
  h.alive = false;
  h.lives--;
  h.respawnAt = s.time + CONFIG.respawn;
  h.held.clear();
  s.events.push({ type: 'hit', plane: h.plane, x: h.x, y: h.y - CONFIG.bodyHeight * 0.55, foe: false });
  s.events.push({ type: 'heroDown', id: h.id, plane: h.plane, x: h.x, y: h.y, vx: h.x >= fromX ? 300 : -300, face: h.face });
}

/** Héroe vivo más cercano en la imagen del proyector. */
function nearestHero(s: TrazoState, from: Point): Hero | null {
  let best: Hero | null = null;
  let bestD = Infinity;
  for (const h of s.heroes.values()) {
    if (!h.alive) continue;
    const d = dist(projAt(s, h, 0.5), from);
    if (d < bestD) {
      bestD = d;
      best = h;
    }
  }
  return best;
}

function stepFoe(s: TrazoState, f: Foe, dt: number): void {
  const spec = FOE_SPEC[f.kind];
  const plane = s.planes[f.plane]!;
  if (s.time < f.readyAt) return;
  if (f.kind === 'voladora') return stepFlyer(s, f, dt);
  const me = projAt(s, f, 0.5);
  const target = nearestHero(s, me);
  let dir = 0;
  if (target && s.time >= f.stunUntil) {
    const them = projAt(s, target, 0.5);
    // "Adelante" de esta superficie en la imagen: hacia dónde avanza x.
    const right = toProj(plane, f.x + 10, f.y);
    const here = toProj(plane, f.x, f.y);
    const xSign = Math.sign(right.x - here.x) || 1;
    const dxImg = them.x - me.x;
    const sameish = target.plane === f.plane;
    const gap = sameish ? Math.abs(target.x - f.x) : Math.abs(dxImg);
    const towards = (sameish ? Math.sign(target.x - f.x) : Math.sign(dxImg) * xSign) || 1;
    if (f.kind === 'arquera') {
      // Se queda a distancia y dispara.
      if (gap < 260) dir = -towards;
      else if (gap > 560) dir = towards;
      f.face = towards > 0 ? 1 : -1;
      if (f.windupAt < 0 && s.time >= f.restUntil && gap < 900) f.windupAt = s.time;
      if (f.windupAt >= 0 && s.time - f.windupAt >= spec.windup) {
        f.windupAt = -1;
        f.restUntil = s.time + spec.rest;
        const speed = 620;
        s.arrows.push(makeShot(s, 'flecha', 'arco', f.plane, f.x + f.face * 20, f.y - CONFIG.bodyHeight * 0.62 * f.scale, f.face * speed, -Math.min(420, gap * 0.35), true, f.id));
      }
    } else if (f.kind === 'saltarina') {
      // Se acerca caminando; cerca, se agacha un instante (se ve venir) y salta encima del héroe.
      if (f.windupAt >= 0) {
        if (s.time - f.windupAt >= spec.windup) {
          f.windupAt = -1;
          f.restUntil = s.time + spec.rest;
          // Tiro parabólico que cae justo donde está el héroe (en su superficie, si es la misma).
          const T = Math.max(0.35, Math.min(0.6, gap / 560));
          const rise = sameish ? f.y - target.y : me.y - them.y;
          f.vx = towards * Math.min(700, gap / T);
          f.vy = Math.max(-1150, (-rise - (CONFIG.gravity * T * T) / 2) / T);
          f.ground = false;
          f.leaping = true;
        }
      } else if (!f.leaping) {
        f.face = towards > 0 ? 1 : -1;
        if (f.ground && s.time >= f.restUntil && (gap < 430 || f.stuckFor > 0.5)) {
          f.windupAt = s.time;
          f.stuckFor = 0;
        } else {
          dir = towards;
        }
      }
    } else if (f.windupAt >= 0) {
      // Golpe preparado: se suelta pase lo que pase (se ve venir).
      if (s.time - f.windupAt >= spec.windup) {
        f.windupAt = -1;
        f.restUntil = s.time + spec.rest;
        for (const h of s.heroes.values()) {
          if (!h.alive) continue;
          const c = projAt(s, h, 0.5);
          const ahead = c.x - me.x;
          if (Math.abs(c.y - me.y) < 70 * f.scale && ahead * f.face * xSign > -20 && Math.abs(ahead) < spec.reach + 30) hurtHero(s, h, f.x);
        }
      }
    } else {
      const close = gap < spec.reach && Math.abs(them.y - me.y) < 70 * f.scale;
      if (close && s.time >= f.restUntil) {
        f.windupAt = s.time;
        f.face = towards > 0 ? 1 : -1;
      } else if (!close || gap > spec.reach * 0.6) {
        dir = towards;
      }
      // Saltar si el héroe está más arriba o si está atascado; bajar de la plataforma si está abajo.
      if (f.ground && s.time >= f.nextJumpAt && (them.y < me.y - 120 || f.stuckFor > 0.6)) {
        f.vy = -CONFIG.jump * 0.95;
        f.ground = false;
        f.nextJumpAt = s.time + 1.2 + random(s) * 0.8;
        f.stuckFor = 0;
      }
      if (f.ground && f.ledge >= 0 && them.y > me.y + 120 && !plane.ledges[f.ledge]!.solid) f.dropUntil = s.time + 0.25;
      // Contra un muro en el aire: resbala y trepa saltando de la pared, como los héroes.
      if (!f.ground && f.wall !== 0 && dir === f.wall) {
        if (f.vy > CONFIG.wallSlide) f.vy = CONFIG.wallSlide;
        if (f.vy > -60 && s.time >= f.wallJumpAt && them.y < me.y + 40) {
          f.vy = -CONFIG.wallJump * 0.92;
          f.vx = -f.wall * CONFIG.wallPush * 0.5;
          f.wallJumpAt = s.time + 0.35;
        }
      }
    }
  }
  const accel = f.ground ? CONFIG.accel * 0.7 : CONFIG.airAccel * 0.6;
  // En pleno salto la saltarina no frena: el salto es el golpe.
  if (s.time >= f.stunUntil && !f.leaping) f.vx += clampAbs(dir * spec.speed - f.vx, accel * dt);
  if (dir) f.face = dir > 0 ? 1 : -1;
  f.stuckFor = dir && Math.abs(f.x - f.lastX) < spec.speed * dt * 0.2 ? f.stuckFor + dt : 0;
  f.lastX = f.x;
  moveBody(s, f, dt);
  if (f.leaping) {
    if (touchHero(s, f, 46)) f.leaping = false;
    else if (f.ground) f.leaping = false;
  }
}

/** Le pega al primer héroe vivo que toca (centro contra centro, en la imagen). */
function touchHero(s: TrazoState, f: Foe, reach: number): boolean {
  const c = projAt(s, f, 0.5);
  for (const h of s.heroes.values()) {
    if (!h.alive || s.time < h.invulnerableUntil) continue;
    if (dist(projAt(s, h, 0.5), c) < reach * f.scale + 14) {
      hurtHero(s, h, f.x);
      return true;
    }
  }
  return false;
}

/**
 * La voladora: no tiene gravedad ni pasa de superficie. Flota arriba y a un costado del héroe con
 * un vaivén, se queda quieta temblando un instante (se ve venir) y se lanza en picada recta hacia él.
 * Al tocar el piso o a alguien, la picada termina y vuelve a subir.
 */
function stepFlyer(s: TrazoState, f: Foe, dt: number): void {
  const spec = FOE_SPEC.voladora;
  const plane = s.planes[f.plane]!;
  const half = CONFIG.bodyHeight * f.scale * 0.5;
  const target = nearestHero(s, projAt(s, f, 0.5));
  const diving = s.time < f.diveUntil;
  if (diving) {
    // Sigue recta.
  } else if (s.time < f.stunUntil || !target || target.plane !== f.plane) {
    // Golpeada (o sin nadie a quien ir): planea frenando.
    const k = Math.exp(-2.5 * dt);
    f.vx *= k;
    f.vy *= k;
    f.windupAt = -1;
  } else {
    const towards = Math.sign(target.x - f.x) || 1;
    f.face = towards > 0 ? 1 : -1;
    const hx = target.x;
    const hy = target.y - CONFIG.bodyHeight * 0.5;
    if (f.windupAt >= 0) {
      const k = Math.exp(-8 * dt);
      f.vx *= k;
      f.vy *= k;
      if (s.time - f.windupAt >= spec.windup) {
        f.windupAt = -1;
        f.restUntil = s.time + spec.rest;
        const dx = hx - f.x;
        const dy = hy - (f.y - half);
        const d = Math.hypot(dx, dy) || 1;
        f.vx = (dx / d) * 760;
        f.vy = (dy / d) * 760;
        f.diveUntil = s.time + 0.8;
      }
    } else {
      // Arriba y a un costado del héroe, con un vaivén lento.
      const gx = hx - towards * 170;
      const gy = target.y - 230 + Math.sin(s.time * 2.6 + f.nextJumpAt * 3) * 14;
      const want = (v: number, m: number) => Math.max(-m, Math.min(m, v));
      f.vx += clampAbs(want((gx - f.x) * 2.4, spec.speed) - f.vx, 1100 * dt);
      f.vy += clampAbs(want((gy - f.y) * 2.4, spec.speed * 0.8) - f.vy, 1100 * dt);
      if (s.time >= f.restUntil && Math.abs(hx - f.x) < 420 && Math.abs(f.y - gy) < 90) f.windupAt = s.time;
    }
  }
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  const top = CONFIG.bodyHeight * f.scale + 10;
  if (f.x < 20 || f.x > plane.w - 20) {
    f.x = Math.max(20, Math.min(plane.w - 20, f.x));
    f.vx = 0;
  }
  if (f.y < top) {
    f.y = top;
    f.vy = Math.max(0, f.vy);
  }
  if (f.y > plane.h - 4) {
    f.y = plane.h - 4;
    f.vy = -200;
    f.diveUntil = 0;
  }
  f.ground = false;
  f.lastX = f.x;
  if (s.time < f.diveUntil && touchHero(s, f, 44)) {
    f.diveUntil = 0;
    f.vy = -300;
    f.vx *= -0.3;
  }
}

// ─── Obstáculos ─────────────────────────────────────────────────────────────

/** Saca un obstáculo del bioma cuando toca, cerca de un héroe de la pared (para que importe). */
function spawnObstacle(s: TrazoState): void {
  if (s.time < s.nextObstacleAt) return;
  s.nextObstacleAt = s.time + OBSTACLE.every + random(s) * OBSTACLE.jitter;
  if (s.obstacles.length >= OBSTACLE.max) return;
  const plane = s.planes[0]!;
  const kind = OBSTACLE_OF[biomeFor(s.mode, s.wave)];
  const onWall = [...s.heroes.values()].filter((h) => h.alive && h.plane === 0);
  const near = onWall.length ? onWall[Math.floor(random(s) * onWall.length)]!.x : plane.w * random(s);
  const x = Math.max(40, Math.min(plane.w - 40, near + (random(s) - 0.5) * 160));
  const spec = OBSTACLE[kind];
  const o: Obstacle = { id: ++s.seq, kind, plane: 0, x, y: 0, vx: 0, vy: 0, r: spec.r, born: s.time, activeAt: s.time + spec.warn, endAt: Infinity };
  if (kind === 'escombro') {
    o.y = -spec.r;
  } else if (kind === 'tronco') {
    // Rueda por el piso hacia el héroe elegido. Sale del borde de la pared o, si hay un muro en
    // medio (las torres), pegado al muro del lado del héroe; del lado que le deje más camino.
    const standing = plane.blocks.filter((k) => k.bottom > plane.h - spec.r * 2);
    const left = Math.max(spec.r, ...standing.filter((k) => k.x2 <= near).map((k) => k.x2 + spec.r));
    const right = Math.min(plane.w - spec.r, ...standing.filter((k) => k.x1 >= near).map((k) => k.x1 - spec.r));
    const fromLeft = near - left >= right - near;
    o.x = fromLeft ? left : right;
    o.vx = fromLeft ? OBSTACLE.tronco.speed : -OBSTACLE.tronco.speed;
    o.y = plane.h - spec.r;
  } else {
    // El fuego sale del piso, o del techo de la torre si cae encima de una.
    const tower = plane.blocks.find((k) => x > k.x1 && x < k.x2);
    o.y = tower ? tower.top : plane.h;
    o.endAt = o.activeAt + OBSTACLE.llama.burn;
  }
  s.obstacles.push(o);
}

function stepObstacles(s: TrazoState, dt: number): void {
  s.obstacles = s.obstacles.filter((o) => {
    const plane = s.planes[o.plane]!;
    if (s.time < o.activeAt) return true;
    if (s.time - dt < o.activeAt) s.events.push({ type: 'obstacle', kind: o.kind, plane: o.plane, x: o.x, y: o.kind === 'escombro' ? 0 : o.y });
    const heroes = [...s.heroes.values()].filter((h) => h.alive && h.plane === o.plane);
    if (o.kind === 'escombro') {
      const prev = o.y;
      o.vy = Math.min(o.vy + CONFIG.gravity * 0.8 * dt, 1600);
      o.y += o.vy * dt;
      for (const h of heroes) {
        if (Math.abs(h.x - o.x) < o.r + BODY_HALF && o.y + o.r > h.y - CONFIG.bodyHeight && o.y - o.r < h.y) hurtHero(s, h, o.x);
      }
      // Choca con el piso, una plataforma o el techo de una torre.
      let land = plane.h;
      for (const l of plane.ledges) {
        const ly = ledgeY(l, o.x);
        if (ly !== null && prev + o.r <= ly + 2 && ly < land) land = ly;
      }
      if (o.y + o.r >= land) {
        s.events.push({ type: 'crash', kind: o.kind, plane: o.plane, x: o.x, y: land });
        return false;
      }
      return true;
    }
    if (o.kind === 'tronco') {
      o.x += o.vx * dt;
      for (const h of heroes) {
        if (Math.abs(h.x - o.x) < o.r + BODY_HALF * 0.7 && h.y > plane.h - o.r * 2 + 4) hurtHero(s, h, o.x - o.vx);
      }
      const wall = plane.blocks.find((k) => o.x + o.r > k.x1 && o.x - o.r < k.x2 && k.bottom > plane.h - o.r * 2);
      if (wall) {
        s.events.push({ type: 'crash', kind: o.kind, plane: o.plane, x: o.vx > 0 ? wall.x1 : wall.x2, y: o.y });
        return false;
      }
      return o.x > -o.r && o.x < plane.w + o.r;
    }
    // Fuego: quema mientras dura; después queda un instante apagándose.
    if (s.time < o.endAt) {
      for (const h of heroes) {
        if (Math.abs(h.x - o.x) < o.r + BODY_HALF * 0.6 && h.y > o.y - OBSTACLE.llama.height && h.y - CONFIG.bodyHeight < o.y) hurtHero(s, h, o.x);
      }
    }
    return s.time < o.endAt + 0.4;
  });
}

function stepArrows(s: TrazoState, dt: number): void {
  s.arrows = s.arrows.filter((a) => {
    const gun = WEAPON_SPEC[a.weapon].gun!;
    a.vy += CONFIG.gravity * gun.gravity * dt;
    if (a.kind === 'cohete' && gun.maxSpeed) {
      // El cohete sale lento y acelera en línea recta.
      const v = Math.hypot(a.vx, a.vy) || 1;
      const nv = Math.min(gun.maxSpeed, v + 1500 * dt);
      a.vx *= nv / v;
      a.vy *= nv / v;
    }
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    const plane = s.planes[a.plane]!;
    const tip = toProj(plane, a.x, a.y);
    // Lo que vuela pasa de superficie igual que los cuerpos.
    if (a.x < 0 || a.x > plane.w || a.y < 0 || (a.plane === 0 && planeAt(s.planes, tip, 0) > 0)) {
      const target = a.plane === 0 ? planeAt(s.planes, tip, 0) : planeAt(s.planes, tip, a.plane, 1);
      if (target < 0 || (target === a.lastPlane && s.time < a.lastPlaneUntil)) {
        if (a.plane !== 0 || a.x < 0 || a.x > plane.w || a.y < -plane.h) return explodeOrVanish(s, a);
      } else {
        const ahead = toProj(plane, a.x + a.vx / 120, a.y + a.vy / 120);
        const to = s.planes[target]!;
        const p = fromProj(to, tip);
        const q = fromProj(to, ahead);
        a.lastPlane = a.plane;
        a.lastPlaneUntil = s.time + CONFIG.transferCooldown;
        a.plane = target;
        a.x = p.x;
        a.y = p.y;
        a.vx = (q.x - p.x) * 120;
        a.vy = (q.y - p.y) * 120;
      }
    }
    const here = s.planes[a.plane]!;
    if (a.kind === 'granada') {
      // La granada rebota en el piso y en las plataformas, y explota al cumplir su tiempo.
      if (a.y >= here.h) {
        a.y = here.h;
        a.vy = -Math.abs(a.vy) * 0.42;
        a.vx *= 0.7;
      } else if (a.vy > 0) {
        for (const l of here.ledges) {
          const ly = ledgeY(l, a.x);
          if (ly !== null && a.y >= ly && a.y - a.vy * dt <= ly + 2) {
            a.y = ly;
            a.vy = -Math.abs(a.vy) * 0.42;
            a.vx *= 0.7;
          }
        }
      }
    } else if (a.y >= here.h) {
      return explodeOrVanish(s, a);
    }
    // Las torres y los muros paran lo que vuela (el cohete explota contra ellos; la granada rebota).
    const block = here.blocks.find((k) => a.x > k.x1 && a.x < k.x2 && a.y > k.top && a.y < k.bottom);
    if (block) {
      if (a.kind !== 'granada') return explodeOrVanish(s, a);
      const prevX = a.x - a.vx * dt;
      if (prevX <= block.x1 || prevX >= block.x2) {
        a.x = prevX;
        a.vx = -a.vx * 0.5;
      } else {
        a.y = block.top;
        a.vy = -Math.abs(a.vy) * 0.42;
        a.vx *= 0.7;
      }
    }
    if (s.time - a.born > gun.life) return explodeOrVanish(s, a);
    const at = toProj(here, a.x, a.y);
    if (a.foe) {
      for (const h of s.heroes.values()) {
        if (!h.alive) continue;
        const c = projAt(s, h, 0.5);
        if (Math.abs(c.x - at.x) < 22 && Math.abs(c.y - at.y) < CONFIG.bodyHeight * 0.55) {
          hurtHero(s, h, a.x - a.vx);
          return false;
        }
      }
    } else {
      const owner = s.heroes.get(a.owner);
      if (s.mode === 'vs') {
        // VS: lo que dispara un jugador le pega a los demás (nunca al que disparó).
        for (const h of s.heroes.values()) {
          if (!h.alive || h.id === a.owner) continue;
          const c = projAt(s, h, 0.5);
          if (Math.abs(c.x - at.x) < 22 && Math.abs(c.y - at.y) < CONFIG.bodyHeight * 0.55) {
            if (WEAPON_SPEC[a.weapon].gun!.blast > 0) return explodeOrVanish(s, a);
            hurtHero(s, h, a.x - a.vx, owner);
            return false;
          }
        }
      }
      for (const f of s.foes.values()) {
        if (s.time < f.readyAt) continue;
        const c = projAt(s, f, 0.5);
        if (Math.abs(c.x - at.x) < 24 * f.scale && Math.abs(c.y - at.y) < CONFIG.bodyHeight * 0.55 * f.scale) {
          if (gun.blast > 0) return explodeOrVanish(s, a);
          const spec = WEAPON_SPEC[a.weapon];
          if (owner) damageFoe(s, f, spec.damage, owner, spec.knockback, spec.stun, Math.sign(a.vx) || 1);
          return false;
        }
      }
    }
    return true;
  });
}

/** Al terminar su vuelo: el cohete y la granada explotan; lo demás desaparece. Siempre devuelve false. */
function explodeOrVanish(s: TrazoState, a: Arrow): false {
  const gun = WEAPON_SPEC[a.weapon].gun!;
  if (gun.blast <= 0) return false;
  const plane = s.planes[a.plane]!;
  const x = Math.max(0, Math.min(plane.w, a.x));
  const y = Math.max(0, Math.min(plane.h, a.y));
  s.events.push({ type: 'blast', plane: a.plane, x, y, r: gun.blast });
  breakLedges(s, a.plane, x, y, gun.blast);
  const center = toProj(plane, x, y);
  // Fuego amigo (pedido del dueño): la explosión no distingue. Un héroe dentro del radio cae, aunque
  // el cohete o la granada sean suyos.
  for (const h of s.heroes.values()) {
    if (!h.alive) continue;
    if (dist(projAt(s, h, 0.5), center) <= gun.blast * 0.85 + 18) hurtHero(s, h, x, s.heroes.get(a.owner));
  }
  const owner = s.heroes.get(a.owner);
  if (a.foe || !owner) return false;
  const spec = WEAPON_SPEC[a.weapon];
  for (const f of [...s.foes.values()]) {
    if (s.time < f.readyAt) continue;
    const c = projAt(s, f, 0.5);
    const d = dist(c, center);
    if (d > gun.blast + 20 * f.scale) continue;
    // Cerca del centro pega todo; en el borde, un poco menos (nunca menos de 1).
    const damage = Math.max(1, Math.round(spec.damage * (1 - (d / gun.blast) * 0.5)));
    const away = fromProj(s.planes[f.plane]!, center);
    damageFoe(s, f, damage, owner, spec.knockback * (1 - Math.min(1, d / gun.blast) * 0.5), spec.stun, Math.sign(f.x - away.x) || 1);
  }
  return false;
}

function stepDrops(s: TrazoState, dt: number): void {
  s.drops = s.drops.filter((d) => {
    const plane = s.planes[d.plane]!;
    d.vy = Math.min(d.vy + CONFIG.gravity * dt, 1500);
    let y = d.y + d.vy * dt;
    for (const l of plane.ledges) {
      const ly = ledgeY(l, d.x);
      if (ly !== null && d.y <= ly + 2 && y >= ly) {
        y = ly;
        d.vy = 0;
      }
    }
    if (y >= plane.h) {
      y = plane.h;
      d.vy = 0;
    }
    d.y = y;
    return s.time - d.born < CONFIG.dropLife;
  });
}

/** Tabla final: héroes por puntos (en VS, primero por rondas ganadas). */
export function standings(s: TrazoState): { id: string; name: string; score: number; kills: number; lives: number; wins: number }[] {
  return [...s.heroes.values()]
    .map((h) => ({ id: h.id, name: h.name, score: h.score, kills: h.kills, lives: Math.max(0, h.lives), wins: s.wins.get(h.id) ?? 0 }))
    .sort((a, b) => b.wins - a.wins || b.score - a.score);
}

// ─── Entorno que se rompe (pedido del dueño, D-076) ─────────────────────────

/** Una repisa pintada más corta que esto, después de una explosión, se cae entera. */
export const BREAK = { minPiece: 40 };

/**
 * Una explosión arranca un pedazo de las repisas pintadas que alcanza: deja un hueco del ancho de
 * la explosión, y el pedazo que queda muy corto se cae. Lo real del montaje nunca se rompe (son
 * cosas de verdad). Todo vuelve a armarse al empezar la oleada o ronda siguiente.
 */
export function breakLedges(s: TrazoState, planeIndex: number, x: number, y: number, r: number): void {
  const plane = s.planes[planeIndex];
  if (!plane || r <= 0) return;
  let changed = false;
  const out: Ledge[] = [];
  for (const l of plane.ledges) {
    const ly = (l.y1 + l.y2) / 2;
    const a = Math.min(l.x1, l.x2);
    const b = Math.max(l.x1, l.x2);
    if (!l.painted || Math.abs(ly - y) > r || x + r < a || x - r > b) {
      out.push(l);
      continue;
    }
    changed = true;
    const pieces: [number, number][] = [
      [a, Math.min(b, x - r)],
      [Math.max(a, x + r), b],
    ];
    for (const [p1, p2] of pieces) {
      if (p2 - p1 >= BREAK.minPiece) out.push({ ...l, x1: p1, x2: p2, y1: ly, y2: ly });
      else if (p2 > p1) s.events.push({ type: 'break', plane: planeIndex, x1: p1, x2: p2, y: ly });
    }
    s.events.push({ type: 'break', plane: planeIndex, x1: Math.max(a, x - r), x2: Math.min(b, x + r), y: ly });
  }
  if (!changed) return;
  plane.ledges = out;
  // Los índices de repisa cambiaron: cada cuerpo de esta superficie la vuelve a buscar al moverse.
  for (const body of [...s.heroes.values(), ...s.foes.values()]) if (body.plane === planeIndex) body.ledge = -1;
}

/** Las repisas vuelven a como empezaron (al empezar cada oleada o ronda). */
export function rebuildLedges(s: TrazoState): void {
  s.planes.forEach((p, i) => {
    const base = s.ledgesBase[i];
    if (base && p.ledges.length !== base.length) p.ledges = base.map((l) => ({ ...l }));
    else if (base && p.ledges.some((l, k) => l.x1 !== base[k]!.x1 || l.x2 !== base[k]!.x2)) p.ledges = base.map((l) => ({ ...l }));
  });
  for (const body of [...s.heroes.values(), ...s.foes.values()]) body.ledge = -1;
}
