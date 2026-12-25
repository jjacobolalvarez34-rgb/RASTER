// DERRAPE: lo que pasa en la pista. Rocas que cruzan, bolas de demolición, prensas, trenes, géiseres,
// meteoros, un gigante que pisa... Qué sale y dónde cambia con la semilla de cada carrera; cómo se
// mueve cada cosa es fijo y siempre se alcanza a ver antes de llegar.

import type { Car } from './physics.ts';
import { axes, bounce } from './physics.ts';
import { heightAt, place, type Track } from './track.ts';
import type { HazardKind } from './maps.ts';
import { clamp, lerp, rng, smooth, type Rng } from './util.ts';

export interface Ball { x: number; y: number; z: number; r: number; vx: number; vy: number; vz: number; spin: number; heavy: boolean; gone: boolean }
/** Caja: `h` es el rumbo de su largo (hl). */
export interface Block { x: number; y: number; z: number; h: number; hw: number; hh: number; hl: number; vx: number; vz: number; on: boolean }
export interface Hazard {
  kind: HazardKind;
  s: number;
  d: number;
  side: 1 | -1;
  phase: number;
  /** Segundos desde que se disparó (los que esperan al carro), o reloj propio. */
  t: number;
  live: boolean;
  balls: Ball[];
  blocks: Block[];
  /** Centro, en el mundo. */
  x: number;
  y: number;
  z: number;
  h: number;
  /** De 0 a 1: aviso antes del golpe, y el golpe. */
  warn: number;
  power: number;
  /** El golpe de este ciclo ya se contó. */
  done: boolean;
  /** Carros que ya lo pasaron de cerca. */
  near: Set<number>;
}
export type HazardNoise = { kind: HazardKind; what: 'cae' | 'sale' | 'pisa' | 'pasa' | 'rompe'; x: number; y: number; z: number };

const ball = (r: number, heavy = true): Ball => ({ x: 0, y: -999, z: 0, r, vx: 0, vy: 0, vz: 0, spin: 0, heavy, gone: false });
const block = (hw: number, hh: number, hl: number): Block => ({ x: 0, y: -999, z: 0, h: 0, hw, hh, hl, vx: 0, vz: 0, on: false });

const PERIOD: Partial<Record<HazardKind, number>> = { bola: 3.4, prensa: 3, cruce: 5.4, geiser: 3.4, pisada: 3, ola: 5.2 };
/** Los que empiezan cuando un carro se acerca. */
const TRIGGER: Partial<Record<HazardKind, number>> = { roca: 88, meteoro: 80, torre: 96, barriles: 120 };

export function newHazard(t: Track, kind: HazardKind, s: number, r: Rng): Hazard {
  const half = t.map.half, side = r() < 0.5 ? 1 : -1;
  const d = kind === 'geiser' ? (r() - 0.5) * half * 1.1 : 0;
  const p = place(t, s, d);
  const h: Hazard = { kind, s, d, side, phase: r(), t: 0, live: PERIOD[kind] !== undefined, balls: [], blocks: [], x: p.x, y: p.y, z: p.z, h: p.h, warn: 0, power: 0, done: false, near: new Set() };
  if (kind === 'roca') for (let i = 0, n = 2 + Math.floor(r() * 2); i < n; i++) h.balls.push(ball(1.1 + r() * 0.8));
  if (kind === 'bola') h.balls.push(ball(1.5));
  if (kind === 'meteoro') h.balls.push(ball(1.3));
  if (kind === 'pisada') h.balls.push(ball(2.7), ball(2.7));
  if (kind === 'barriles') for (let i = 0; i < 7; i++) h.balls.push(ball(0.55, false));
  if (kind === 'prensa') for (let i = 0; i < 3; i++) h.blocks.push(block(half / 3.3, 1.25, 1.3));
  if (kind === 'cruce') h.blocks.push(block(1.5, 1.7, 6));
  if (kind === 'torre') h.blocks.push(block(0.75, 0.75, half * 0.62));
  h.t = (PERIOD[kind] ?? 0) * h.phase;
  return h;
}

/** Reparte los peligros de una carrera. `heat` acorta la distancia entre uno y otro (dificultad). */
export function sow(t: Track, seed: number, heat: number): Hazard[] {
  const r = rng(seed ^ 0x51f3a7);
  const table = t.map.hazards, total = table.reduce((a, [, w]) => a + w, 0);
  const out: Hazard[] = [];
  let last: HazardKind | '' = '';
  for (let s = 230; s < t.length - 190; s += (t.map.gap / heat) * (0.65 + r() * 0.7)) {
    let kind = table[0]![0];
    for (let tries = 0; tries < 4; tries++) {
      let pick = r() * total;
      for (const [k, w] of table) { kind = k; pick -= w; if (pick <= 0) break; }
      if (kind !== last) break;
    }
    last = kind;
    // Nada en el despegue ni en la caída de un salto, ni en un vado.
    const jump = t.jumps.find((j) => s > j.at - 45 && s < j.at + j.gap + 58);
    if (jump) { s = jump.at + jump.gap + 60; continue; }
    if (t.fords.some(([a, b]) => s > a - 12 && s < b + 12)) continue;
    out.push(newHazard(t, kind, s, r));
  }
  return out;
}

const tmp = { x: 0, y: 0, z: 0 };
function at(t: Track, h: Hazard, ds: number, d: number): typeof tmp {
  const p = place(t, clamp(h.s + ds, 0, t.length), d);
  tmp.x = p.x; tmp.y = p.y; tmp.z = p.z;
  return tmp;
}
function move(b: Ball | Block, x: number, y: number, z: number, dt: number, jump = false): void {
  if (!jump && b.y > -900 && dt > 0) {
    b.vx = (x - b.x) / dt; b.vz = (z - b.z) / dt;
    if ('vy' in b) b.vy = (y - b.y) / dt;
  } else b.vx = b.vz = 0;
  b.x = x; b.y = y; b.z = z;
}

/** Avanza un peligro. `ahead` es a cuántos metros viene el carro más cercano (y su lado). */
export function tickHazard(h: Hazard, t: Track, dt: number, ahead: number, aheadD: number, noise: (n: HazardNoise) => void): void {
  const half = t.map.half, limit = t.map.limit;
  const wait = TRIGGER[h.kind];
  if (wait !== undefined && !h.live) {
    if (ahead < 4 || ahead > wait) return;
    h.live = true;
    h.t = 0;
    if (h.kind === 'meteoro') h.d = clamp(aheadD + (h.phase - 0.5) * 3, -half * 0.7, half * 0.7);
    noise({ kind: h.kind, what: 'sale', x: h.x, y: h.y, z: h.z });
  }
  h.t += dt;
  const T = PERIOD[h.kind] ?? 1, cos = Math.cos(h.h), sin = Math.sin(h.h);
  switch (h.kind) {
    case 'roca':
      h.balls.forEach((b, i) => {
        if (b.gone) return;
        const time = h.t - i * 0.55, v = 9.5 + i * 1.4;
        const d = h.side * (limit + 7 - Math.max(0, time) * v), ds = (i - 0.8) * 5.5;
        if (Math.abs(d) > limit + 8 && time > 1) { b.gone = true; b.y = -999; return; }
        const p = at(t, h, ds, d);
        const hop = Math.abs(Math.sin(time * 3.6)) * 1.5 * smooth(limit + 8, 0, Math.abs(d)) + smooth(half, limit + 7, Math.abs(d)) * 5;
        move(b, p.x, p.y + b.r * 0.92 + Math.max(0, hop * (time > 0 ? 1 : 0.9)), p.z, dt, time < dt * 2);
        b.spin += (v / b.r) * dt;
      });
      break;
    case 'bola': {
      const a = Math.sin(((h.t / T) * 2 + 0) * Math.PI) * 1.02, L = 11.2, b = h.balls[0]!;
      const d = Math.sin(a) * L;
      move(b, h.x + cos * d, h.y + 13.4 - Math.cos(a) * L, h.z - sin * d, dt);
      b.spin = a;
      break;
    }
    case 'prensa':
      h.blocks.forEach((b, i) => {
        const c = (h.t / T + i / 3) % 1;
        const up = smooth(0.02, 0.12, c) * (1 - smooth(0.5, 0.62, c));
        const d = (i - 1) * half * 0.66;
        b.h = h.h;
        move(b, h.x + cos * d, h.y - b.hh - 0.1 + up * 2.3, h.z - sin * d, 0);
        b.on = up > 0.25;
        if (i === 0) h.warn = 1;
      });
      break;
    case 'cruce': {
      const b = h.blocks[0]!, c = (h.t % T) / T;
      const d = h.side * lerp(limit + 26, -limit - 26, clamp(c / 0.62, 0, 1));
      const fresh = c * T < dt * 2;
      h.warn = c < 0.42 || c > 0.86 ? 1 : 0.3;
      b.on = c < 0.62;
      b.h = h.h + (h.side > 0 ? -Math.PI / 2 : Math.PI / 2);
      move(b, h.x + cos * d, h.y + b.hh + 0.25, h.z - sin * d, dt, fresh);
      if (fresh) noise({ kind: h.kind, what: 'pasa', x: h.x, y: h.y, z: h.z });
      break;
    }
    case 'geiser': {
      const c = (h.t % T) / T;
      h.warn = smooth(0.42, 0.68, c) * (c < 0.9 ? 1 : 0);
      const before = h.power;
      h.power = c > 0.7 && c < 0.94 ? 1 : 0;
      if (h.power && !before) { h.done = false; h.near.clear(); noise({ kind: h.kind, what: 'sale', x: h.x, y: h.y, z: h.z }); }
      break;
    }
    case 'meteoro': {
      const b = h.balls[0]!, fall = 1.75, p = at(t, h, 0, h.d);
      h.warn = h.t < fall ? h.t / fall : 0;
      h.power = h.t >= fall && h.t < fall + 0.12 ? 1 : 0;
      const k = clamp(1 - h.t / fall, 0, 1);
      h.x = p.x; h.y = p.y; h.z = p.z;
      move(b, p.x + k * 34 * cos, p.y + b.r * 0.6 + k * 70, p.z - k * 34 * sin, dt, h.t < dt * 2);
      if (h.t >= fall) { b.vx = b.vy = b.vz = 0; if (!h.done) { h.done = true; noise({ kind: h.kind, what: 'cae', x: p.x, y: p.y, z: p.z }); } }
      b.spin += k * 9 * dt;
      break;
    }
    case 'pisada':
      h.power = 0;
      h.balls.forEach((b, i) => {
        const c = (h.t / T + i * 0.5) % 1;
        const up = c < 0.12 ? 0 : c < 0.72 ? smooth(0.12, 0.6, c) : 1 - ((c - 0.72) / 0.28) ** 3;
        const d = (i ? 1 : -1) * half * 0.52, p = at(t, h, i ? 4 : -4, d);
        const was = b.spin;
        move(b, p.x, p.y + b.r * 0.7 + up * 17, p.z, dt);
        b.spin = up;
        if (up < 0.03 && was >= 0.03) { h.power = 1; h.d = d; h.x = p.x; h.z = p.z; h.y = p.y; noise({ kind: h.kind, what: 'pisa', x: p.x, y: p.y, z: p.z }); }
      });
      break;
    case 'torre': {
      const b = h.blocks[0]!, a = clamp((h.t - 0.35) / 1.25, 0, 1) ** 2.2 * (Math.PI / 2);
      const root = h.side * (half + 1.6), d = root - h.side * Math.sin(a) * b.hl;
      h.power = a;
      const p = at(t, h, 0, d);
      b.h = h.h + Math.PI / 2;
      move(b, p.x, lerp(h.y + Math.cos(a) * b.hl, p.y + b.hh * 0.9, smooth(1.2, 1.57, a)), p.z, 0);
      b.on = a > 1.15;
      if (a >= Math.PI / 2 && !h.done) { h.done = true; noise({ kind: h.kind, what: 'cae', x: p.x, y: p.y, z: p.z }); }
      break;
    }
    case 'barriles':
      h.balls.forEach((b, i) => {
        if (b.gone) return;
        const ds = 34 - h.t * (7 + (i % 3)) + i * 5, d = Math.sin(h.phase * 20 + i * 2.4 + h.t * 0.9) * half * 0.8;
        if (ds < -90) { b.gone = true; b.y = -999; return; }
        const p = at(t, h, ds, d);
        move(b, p.x, p.y + b.r + Math.abs(Math.sin(h.t * 4 + i)) * 0.35, p.z, dt, h.t < dt * 2);
        b.spin += 13 * dt;
      });
      break;
    case 'ola': {
      const sea = t.map.sea ?? 1, c = (h.t % T) / T;
      h.warn = smooth(0.1, 0.35, c) * (1 - smooth(0.4, 0.5, c));
      // `d` es el frente de la ola; sube, cruza la vía y se devuelve.
      h.d = sea * lerp(limit + 14, -half * 0.75, Math.sin(clamp((c - 0.3) / 0.62, 0, 1) * Math.PI));
      const was = h.power;
      h.power = c > 0.3 && c < 0.92 ? 1 : 0;
      if (h.power && !was) noise({ kind: h.kind, what: 'sale', x: h.x, y: h.y, z: h.z });
      break;
    }
  }
}

/** Largo de la ola, a cada lado de su centro. */
export const WAVE = 13;

const M = new Float64Array(9);
export interface Touch { hard: number; x: number; y: number; z: number; what: 'golpe' | 'lanza' | 'moja' | 'rompe' }

/** Golpea un carro con un peligro. Devuelve qué pasó, o nada. */
export function strike(h: Hazard, c: Car, t: Track, noise: (n: HazardNoise) => void): Touch | null {
  if (!h.live || Math.abs(c.s - h.s) > 130) return null;
  axes(c, M);
  const ax = M[6]!, ay = M[7]!, az = M[8]!, len = c.spec.size[2] / 2, rad = c.spec.size[0] / 2;
  const away = Math.hypot(c.x - h.x, c.z - h.z);
  if (h.kind === 'geiser') {
    if (h.power && away < 2.9 && c.air < 0.1 && Math.abs(c.y - h.y) < 2.5) {
      c.vy = Math.max(c.vy, 8.6); c.wx += ax * 0.7; c.wz += az * 0.7;
      return { hard: 0, x: h.x, y: h.y, z: h.z, what: 'lanza' };
    }
    return null;
  }
  if (h.kind === 'ola') {
    if (!h.power || Math.abs(c.s - h.s) > WAVE) return null;
    const sea = t.map.sea ?? 1, inside = (c.d - h.d) * sea;
    if (inside < 0 || c.air > 0.25) return null;
    const wet = c.slick <= 0;
    c.slick = Math.max(c.slick, 0.7);
    const push = -sea * 0.055 * clamp(1.6 - inside / 8, 0.2, 1);
    c.vx += Math.cos(h.h) * push; c.vz -= Math.sin(h.h) * push;
    c.vx *= 0.9994; c.vz *= 0.9994;
    return wet ? { hard: 0, x: c.x, y: c.y, z: c.z, what: 'moja' } : null;
  }
  if ((h.kind === 'meteoro' || h.kind === 'pisada') && h.power && away < 9 && Math.abs(c.y - h.y) < 4) {
    const f = 1 - away / 9, dx = (c.x - h.x) / (away || 1), dz = (c.z - h.z) / (away || 1);
    c.vy += 4.6 * f; c.vx += dx * 6.5 * f; c.vz += dz * 6.5 * f; c.wy += (dx * az - dz * ax) * 2 * f;
    if (f > 0.55) return { hard: 15 * f, x: h.x, y: h.y, z: h.z, what: 'golpe' };
  }
  for (const b of h.balls) {
    if (b.gone || Math.abs(b.x - c.x) > 8 || Math.abs(b.z - c.z) > 8) continue;
    // En alto todavía no golpea.
    for (const o of [0.52, -0.52]) {
      const px = c.x + ax * len * o, py = c.y + ay * len * o + 0.15, pz = c.z + az * len * o;
      const dx = px - b.x, dy = py - b.y, dz = pz - b.z, q = Math.hypot(dx, dy, dz), R = b.r + rad * 0.92;
      if (q >= R || q === 0) continue;
      const flat = Math.hypot(dx, dz) || 1, nx = dx / flat, nz = dz / flat;
      if (!b.heavy) {
        const v = Math.hypot(c.vx - b.vx, c.vz - b.vz);
        b.gone = true;
        c.vx *= 0.975; c.vz *= 0.975;
        noise({ kind: h.kind, what: 'rompe', x: b.x, y: b.y, z: b.z });
        b.y = -999;
        return { hard: v * 0.22, x: px, y: py, z: pz, what: 'rompe' };
      }
      const deep = R - q;
      c.x += nx * deep; c.z += nz * deep;
      // Choque contra algo que pesa mucho más: el carro se lleva la velocidad del otro.
      c.vx -= b.vx; c.vz -= b.vz;
      const hard = bounce(c, nx, nz, 0.35);
      c.vx += b.vx; c.vz += b.vz;
      if (hard > 1) { c.vy += Math.min(3.4, hard * 0.2); c.wy += (nx * az - nz * ax) * o * Math.min(4, hard * 0.28); }
      return { hard, x: px, y: py, z: pz, what: 'golpe' };
    }
  }
  for (const b of h.blocks) {
    if (!b.on || Math.abs(b.x - c.x) > b.hl + 8 || Math.abs(b.z - c.z) > b.hl + 8) continue;
    const hit = strikeBlock(b, c, ax, ay, az, len, rad);
    if (hit) return hit;
  }
  return null;
}

function strikeBlock(b: Block, c: Car, ax: number, ay: number, az: number, len: number, rad: number): Touch | null {
  const sin = Math.sin(b.h), cos = Math.cos(b.h);
  for (const o of [0.56, 0, -0.56]) {
    const px = c.x + ax * len * o, py = c.y + ay * len * o, pz = c.z + az * len * o;
    const dx = px - b.x, dz = pz - b.z, along = dx * sin + dz * cos, side = dx * cos - dz * sin;
    if (py - c.spec.cg > b.y + b.hh) continue;
    if (py + 0.8 < b.y - b.hh) continue;
    const ca = clamp(along, -b.hl, b.hl), cs = clamp(side, -b.hw, b.hw);
    let ea = along - ca, es = side - cs, q = Math.hypot(ea, es), deep = rad - q;
    if (deep <= 0) continue;
    if (q < 1e-4) {
      // El centro quedó adentro: sale por la cara más cercana.
      const oa = b.hl - Math.abs(along), os = b.hw - Math.abs(side);
      if (oa < os) { ea = Math.sign(along) || 1; es = 0; deep = oa + rad; } else { ea = 0; es = Math.sign(side) || 1; deep = os + rad; }
      q = 1;
    }
    ea /= q; es /= q;
    const nx = sin * ea + cos * es, nz = cos * ea - sin * es;
    c.x += nx * deep; c.z += nz * deep;
    c.vx -= b.vx; c.vz -= b.vz;
    const hard = bounce(c, nx, nz, 0.25);
    c.vx += b.vx; c.vz += b.vz;
    if (hard > 1) c.wy += (nx * az - nz * ax) * o * Math.min(4, hard * 0.22);
    return { hard, x: px - nx * rad, y: py, z: pz - nz * rad, what: 'golpe' };
  }
  return null;
}

/** Qué tan peligroso es pasar por ese lado, visto desde lejos (lo usan los rivales). */
export function danger(h: Hazard, t: Track, s: number, d: number, eta: number): number {
  if (h.kind === 'geiser') return Math.abs(d - h.d) < 3 ? 1.2 : 0;
  if (h.kind === 'torre') return h.live && h.side * d > t.map.half + 1.6 - h.blocks[0]!.hl * 2 - 1.8 ? 6 : 0;
  if (h.kind === 'meteoro') return h.live && Math.abs(d - h.d) < 3 ? 5 : 0;
  if (h.kind === 'prensa') {
    const i = clamp(Math.round(d / (t.map.half * 0.66)) + 1, 0, 2), c = ((h.t + eta) / PERIOD.prensa! + i / 3) % 1;
    return c > 0 && c < 0.62 ? 5 : 0;
  }
  if (h.kind === 'bola') {
    const a = Math.sin(((h.t + eta) / PERIOD.bola!) * 2 * Math.PI) * 1.02;
    return Math.abs(Math.sin(a) * 11.2 - d) < 3 ? 4 : 0;
  }
  let sum = 0;
  for (const b of h.balls) {
    if (b.gone || b.y < -900) continue;
    if (h.kind === 'pisada') { sum += Math.abs((h.balls.indexOf(b) ? 1 : -1) * t.map.half * 0.52 - d) < 3 && b.spin < 0.5 ? 3 : 0; continue; }
    const p = place(t, s, d), x = b.x + b.vx * eta, z = b.z + b.vz * eta;
    if (Math.hypot(p.x - x, p.z - z) < b.r + 2) sum += 3;
  }
  return sum;
}
export const groundAt = heightAt;
