// Muñeco de trapo activo para los stickmen de TRAZO (solo dibujo; el servidor manda).
//
// La animación por código da la postura "que quiere" el cuerpo (caminar, saltar, golpear). Este
// esqueleto de puntos la persigue con músculos: cada articulación tiene inercia, gravedad y un
// resorte hacia su postura, y los huesos mantienen su largo. Así el cuerpo se tambalea al frenar,
// la cabeza rebota al caer, los brazos quedan colgando un instante al girar y un golpe lo sacude.
// Al morir se le apagan los músculos y cae como un muñeco de trapo.
//
// Todo pasa en la pantalla: no cambia dónde está nadie ni qué golpe acierta.

export interface Pt {
  x: number;
  y: number;
}

// Articulaciones (índices fijos).
export const HIP = 0;
export const NECK = 1;
export const HEAD = 2;
export const KNEE_B = 3;
export const FOOT_B = 4;
export const ELBOW_B = 5;
export const HAND_B = 6;
export const KNEE_F = 7;
export const FOOT_F = 8;
export const ELBOW_F = 9;
export const HAND_F = 10;
export const JOINTS = 11;

/** Huesos: pares de articulaciones que guardan su largo. */
export const BONES: readonly [number, number][] = [
  [HIP, NECK],
  [NECK, HEAD],
  [HIP, KNEE_B],
  [KNEE_B, FOOT_B],
  [HIP, KNEE_F],
  [KNEE_F, FOOT_F],
  [NECK, ELBOW_B],
  [ELBOW_B, HAND_B],
  [NECK, ELBOW_F],
  [ELBOW_F, HAND_F],
];

/**
 * Fuerza de cada músculo (por segundo): cuánto corre la articulación hacia su postura.
 * Torso y pies firmes (se lee bien de lejos y los pies pisan), brazos sueltos (ahí está la gracia).
 */
const MUSCLE: readonly number[] = [0, 26, 17, 17, 32, 5.5, 4.5, 17, 32, 9, 10];
/** Brazo del arma mientras golpea: firme, para que el golpe se lea. */
const MUSCLE_STRIKE = 60;
const GRAVITY = 1500;
/** Cuánta velocidad queda tras 1/60 s. */
const DAMP = 0.955;
const CORPSE_DAMP = 0.985;

export interface Rig {
  pts: Pt[];
  vel: Pt[];
  /** Última postura pedida (para medir cuánto se aparta el muñeco). */
  target: Pt[];
  plane: number;
  ready: boolean;
}

export function createRig(): Rig {
  const mk = () => Array.from({ length: JOINTS }, () => ({ x: 0, y: 0 }));
  return { pts: mk(), vel: mk(), target: mk(), plane: -1, ready: false };
}

function copyPose(dst: Pt[], src: readonly Pt[]): void {
  for (let i = 0; i < JOINTS; i++) {
    dst[i]!.x = src[i]!.x;
    dst[i]!.y = src[i]!.y;
  }
}

/** Pone el muñeco justo en la postura, quieto (al aparecer o al saltar de superficie). */
export function snapRig(rig: Rig, pose: readonly Pt[], plane: number): void {
  copyPose(rig.pts, pose);
  copyPose(rig.target, pose);
  for (const v of rig.vel) v.x = v.y = 0;
  rig.plane = plane;
  rig.ready = true;
}

export interface StepOpts {
  /** El brazo del arma está golpeando (músculo firme). */
  striking: boolean;
  /** Suelo bajo los pies (los pies no lo atraviesan). */
  floor: number | null;
}

/**
 * Avanza el muñeco `dt` segundos persiguiendo `pose`. La cadera va clavada a la postura (es la
 * posición real del cuerpo); lo demás la sigue con inercia, gravedad y músculos.
 */
export function stepRig(rig: Rig, pose: readonly Pt[], plane: number, dt: number, o: StepOpts): void {
  if (!rig.ready || rig.plane !== plane || Math.hypot(pose[HIP]!.x - rig.pts[HIP]!.x, pose[HIP]!.y - rig.pts[HIP]!.y) > 160) {
    snapRig(rig, pose, plane);
    return;
  }
  copyPose(rig.target, pose);
  if (dt <= 0) return;
  const damp = DAMP ** (dt * 60);
  const prev = rig.pts.map((p) => ({ x: p.x, y: p.y }));
  for (let i = 1; i < JOINTS; i++) {
    const p = rig.pts[i]!;
    const v = rig.vel[i]!;
    v.y += GRAVITY * dt;
    v.x *= damp;
    v.y *= damp;
    p.x += v.x * dt;
    p.y += v.y * dt;
    const m = (i === ELBOW_F || i === HAND_F) && o.striking ? MUSCLE_STRIKE : MUSCLE[i]!;
    const k = 1 - Math.exp(-m * dt);
    p.x += (pose[i]!.x - p.x) * k;
    p.y += (pose[i]!.y - p.y) * k;
  }
  rig.pts[HIP]!.x = pose[HIP]!.x;
  rig.pts[HIP]!.y = pose[HIP]!.y;
  solveBones(rig.pts, pose, true);
  if (o.floor !== null) {
    for (const i of [FOOT_B, FOOT_F, KNEE_B, KNEE_F]) {
      const p = rig.pts[i]!;
      if (p.y > o.floor) p.y = o.floor;
    }
  }
  for (let i = 1; i < JOINTS; i++) {
    rig.vel[i]!.x = (rig.pts[i]!.x - prev[i]!.x) / dt;
    rig.vel[i]!.y = (rig.pts[i]!.y - prev[i]!.y) / dt;
  }
}

/** Largo de los huesos: el de la postura (la lanza estira el antebrazo al picar). */
function solveBones(pts: Pt[], pose: readonly Pt[], pinHip: boolean, iterations = 3, lengths?: readonly number[]): void {
  for (let it = 0; it < iterations; it++) {
    BONES.forEach(([a, b], bi) => {
      const pa = pts[a]!;
      const pb = pts[b]!;
      const want = lengths ? lengths[bi]! : Math.hypot(pose[b]!.x - pose[a]!.x, pose[b]!.y - pose[a]!.y);
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const d = Math.hypot(dx, dy) || 0.0001;
      const diff = (d - want) / d;
      const fixedA = pinHip && a === HIP;
      const wa = fixedA ? 0 : 0.5;
      const wb = fixedA ? 1 : 0.5;
      pa.x += dx * diff * wa;
      pa.y += dy * diff * wa;
      pb.x -= dx * diff * wb;
      pb.y -= dy * diff * wb;
    });
  }
}

/** Empujón (unidades/s) a unas articulaciones: un golpe, un aterrizaje. */
export function kickRig(rig: Rig, joints: readonly number[], vx: number, vy: number): void {
  if (!rig.ready) return;
  for (const i of joints) {
    if (i === HIP) continue;
    rig.vel[i]!.x += vx;
    rig.vel[i]!.y += vy;
  }
}

/** Cuánto se aparta el muñeco de su postura (para pruebas y para medir el tambaleo). */
export function rigOffset(rig: Rig, joint: number): number {
  const p = rig.pts[joint]!;
  const t = rig.target[joint]!;
  return Math.hypot(p.x - t.x, p.y - t.y);
}

// ─── Cuerpo sin músculos (al morir) ─────────────────────────────────────────

export interface Corpse {
  pts: Pt[];
  vel: Pt[];
  lengths: number[];
  plane: number;
  age: number;
}

/**
 * El muñeco al morir: conserva la postura y la velocidad que traía, recibe el empujón del golpe
 * (más fuerte arriba, así gira) y desde ahí solo cae.
 */
export function makeCorpse(rig: Rig, vx: number, vy: number, spin: number): Corpse {
  const pts = rig.pts.map((p) => ({ x: p.x, y: p.y }));
  const vel = rig.vel.map((v, i) => {
    const up = (rig.pts[HIP]!.y - rig.pts[i]!.y) / 60; // 0 en la cadera, ~1 en la cabeza
    return { x: v.x * 0.5 + vx * (1 + spin * up), y: v.y * 0.5 + vy * (1 + 0.3 * up) };
  });
  const lengths = BONES.map(([a, b]) => Math.hypot(pts[b]!.x - pts[a]!.x, pts[b]!.y - pts[a]!.y));
  return { pts, vel, lengths, plane: rig.plane, age: 0 };
}

/** Cae con gravedad sobre el suelo que diga `floorAt` (piso o plataformas), con roce. */
export function stepCorpse(c: Corpse, dt: number, floorAt: (x: number, y: number) => number): void {
  if (dt <= 0) return;
  c.age += dt;
  const damp = CORPSE_DAMP ** (dt * 60);
  const prev = c.pts.map((p) => ({ x: p.x, y: p.y }));
  for (let i = 0; i < JOINTS; i++) {
    const p = c.pts[i]!;
    const v = c.vel[i]!;
    v.y += GRAVITY * 1.2 * dt;
    v.x *= damp;
    v.y *= damp;
    p.x += v.x * dt;
    p.y += v.y * dt;
  }
  solveBones(c.pts, c.pts, false, 4, c.lengths);
  for (let i = 0; i < JOINTS; i++) {
    const p = c.pts[i]!;
    const floor = floorAt(prev[i]!.x, prev[i]!.y);
    if (p.y > floor) {
      p.y = floor;
      p.x = prev[i]!.x + (p.x - prev[i]!.x) * 0.55; // roce contra el suelo
    }
  }
  for (let i = 0; i < JOINTS; i++) {
    c.vel[i]!.x = (c.pts[i]!.x - prev[i]!.x) / dt;
    c.vel[i]!.y = (c.pts[i]!.y - prev[i]!.y) / dt;
  }
}
