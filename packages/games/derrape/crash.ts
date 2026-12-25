// DERRAPE: los golpes. Cada uno es una fuerza en un punto del carro: según dónde pega respecto al centro
// de masa, lo frena, lo trompea, lo clava de trompa o le levanta la cola. Los postes y los árboles se parten.

import type { PropKind } from './maps.ts';
import { axes, type Car } from './physics.ts';
import { gridHeight, type Prop, type Track } from './track.ts';
import { clamp } from './util.ts';

const M = new Float64Array(9);

/** Cuánto cede el carro al empujarlo en `r` hacia `n` (inverso de su masa vista desde ahí). Deja sus ejes en M. */
function yields(c: Car, rx: number, ry: number, rz: number, nx: number, ny: number, nz: number): number {
  axes(c, M);
  const [w, h, l] = c.spec.size, m = c.spec.mass;
  const tx = ry * nz - rz * ny, ty = rz * nx - rx * nz, tz = rx * ny - ry * nx;
  const a = tx * M[0]! + ty * M[1]! + tz * M[2]!, b = tx * M[3]! + ty * M[4]! + tz * M[5]!, d = tx * M[6]! + ty * M[7]! + tz * M[8]!;
  return 1 / m + ((a * a) / (h * h + l * l) + (b * b) / (w * w + l * l) + (d * d) / (w * w + h * h)) * (12 / m);
}
/** Empuja el carro con un golpe `j` (N·s) en el punto `r` (desde su centro de masa). */
export function shove(c: Car, rx: number, ry: number, rz: number, jx: number, jy: number, jz: number): void {
  axes(c, M);
  const [w, h, l] = c.spec.size, m = c.spec.mass, k = 12 / m;
  c.vx += jx / m; c.vy += jy / m; c.vz += jz / m;
  const tx = ry * jz - rz * jy, ty = rz * jx - rx * jz, tz = rx * jy - ry * jx;
  const a = clamp(((tx * M[0]! + ty * M[1]! + tz * M[2]!) * k) / (h * h + l * l), -3.2, 3.2), b = clamp(((tx * M[3]! + ty * M[4]! + tz * M[5]!) * k) / (w * w + l * l), -4, 4), d = clamp(((tx * M[6]! + ty * M[7]! + tz * M[8]!) * k) / (w * w + h * h), -3.6, 3.6);
  c.wx += M[0]! * a + M[3]! * b + M[6]! * d; c.wy += M[1]! * a + M[4]! * b + M[7]! * d; c.wz += M[2]! * a + M[5]! * b + M[8]! * d;
}
const speedAt = (c: Car, rx: number, ry: number, rz: number, nx: number, ny: number, nz: number): number =>
  (c.vx + c.wy * rz - c.wz * ry) * nx + (c.vy + c.wz * rx - c.wx * rz) * ny + (c.vz + c.wx * ry - c.wy * rx) * nz;

/** Lo que se parte: golpe que aguanta (N·s, a tamaño 1), largo, y de qué es. */
export const BREAKS: Partial<Record<PropKind, { hold: number; tall: number; stuff: Stuff; top: number }>> = {
  poste: { hold: 4600, tall: 8, stuff: 'madera', top: 1 },
  farol: { hold: 2600, tall: 7.4, stuff: 'metal', top: 1 },
  aviso: { hold: 3800, tall: 5.2, stuff: 'metal', top: 0.7 },
  cactus: { hold: 3000, tall: 3.2, stuff: 'planta', top: 0.6 },
  palma: { hold: 8000, tall: 7.4, stuff: 'madera', top: 0.5 },
  pino: { hold: 11000, tall: 8.4, stuff: 'madera', top: 0.35 },
  pinonevado: { hold: 11000, tall: 8.4, stuff: 'madera', top: 0.35 },
};
export type Stuff = 'madera' | 'metal' | 'planta';
/** Un poste o un árbol partido: su centro, hacia dónde apunta y cómo se mueve. */
export interface Fallen {
  prop: Prop;
  tall: number;
  x: number; y: number; z: number;
  ux: number; uy: number; uz: number;
  vx: number; vy: number; vz: number;
  wx: number; wy: number; wz: number;
  t: number;
}

/** Choque contra algo clavado en el piso, en la punta `o` (-1 a 1) del carro. Devuelve lo partido, si se partió. */
export function hitSolid(c: Car, p: Prop, ox: number, oz: number, nx: number, nz: number, rad: number): Fallen | null {
  // Las defensas quedan por debajo del centro de masa: de frente, la trompa se clava y la cola se levanta.
  const rx = ox - nx * rad, ry = -c.spec.cg * 0.42, rz = oz - nz * rad;
  const vn = speedAt(c, rx, ry, rz, nx, 0, nz);
  if (vn >= 0) return null;
  const give = yields(c, rx, ry, rz, nx, 0, nz), need = -vn / give, b = BREAKS[p.kind], hold = b ? b.hold * p.size * p.size : Infinity;
  const snap = need > hold, j = snap ? hold : need * 1.2, lost = snap ? hold * give : -vn;
  shove(c, rx, ry, rz, nx * j, 0, nz * j);
  if (!snap) { const side = c.vx * -nz + c.vz * nx, rub = Math.min(Math.abs(side), -vn * 0.1) * Math.sign(side); c.vx += nz * rub; c.vz -= nx * rub; }
  if (lost > c.hit) { c.hit = lost; c.hx = c.x + rx; c.hy = c.y + ry; c.hz = c.z + rz; }
  if (lost > 5) c.slide = 0;
  if (!snap || !b) return null;
  // Arranca desde abajo: la base sale con el carro y la punta se queda atrás, así que cae hacia quien le pegó.
  const v = Math.min(13, -vn * 0.6), tall = b.tall * p.size, w = (v * 0.6 * b.top) / (tall / 2);
  return { prop: p, tall, x: p.x, y: p.y + tall / 2, z: p.z, ux: 0, uy: 1, uz: 0, vx: -nx * v * 0.45, vy: 0.8, vz: -nz * v * 0.45, wx: nz * w, wy: 0, wz: -nx * w, t: 0 };
}

/** Un poste partido cae, rueda y se queda quieto. */
export function tickFallen(f: Fallen, t: Track, dt: number): void {
  if (f.t > 7) return;
  f.t += dt;
  f.vy -= 9.81 * dt;
  f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
  const ux = f.ux + (f.wy * f.uz - f.wz * f.uy) * dt, uy = f.uy + (f.wz * f.ux - f.wx * f.uz) * dt, uz = f.uz + (f.wx * f.uy - f.wy * f.ux) * dt, q = 1 / Math.hypot(ux, uy, uz);
  f.ux = ux * q; f.uy = uy * q; f.uz = uz * q;
  const half = f.tall / 2, turn = 12 / (f.tall * f.tall);
  for (const e of [half, -half]) {
    const rx = f.ux * e, ry = f.uy * e, rz = f.uz * e, deep = gridHeight(t, f.x + rx, f.z + rz) + 0.12 - (f.y + ry);
    if (deep <= 0) continue;
    f.y += deep * 0.4;
    const vx = f.vx + f.wy * rz - f.wz * ry, vy = f.vy + f.wz * rx - f.wx * rz, vz = f.vz + f.wx * ry - f.wy * rx;
    if (vy >= 0) continue;
    const j = (-1.2 * vy) / (1 + (rx * rx + rz * rz) * turn), flat = Math.hypot(vx, vz) || 1, s = Math.min(0.5 * j, flat * 0.25) / flat, jx = -vx * s, jz = -vz * s;
    f.vx += jx; f.vy += j; f.vz += jz;
    f.wx += (ry * jz - rz * j) * turn; f.wy += (rz * jx - rx * jz) * turn; f.wz += (rx * j - ry * jx) * turn;
  }
  const calm = 1 - 0.5 * dt;
  f.wx *= calm; f.wy *= calm; f.wz *= calm;
}

/** Choque entre dos carros en un punto: `n` va de A hacia B. Devuelve la rapidez del golpe, o cero si ya se separan. */
export function hitCars(a: Car, b: Car, ra: [number, number], rb: [number, number], nx: number, nz: number, fromA: number, fromB: number): number {
  const flat = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
  if (flat >= 0) return 0;
  // Quien embiste de punta se mete debajo del otro y lo levanta; mientras más baja su trompa, más lo levanta.
  const aHits = a.vx * nx + a.vz * nz > -(b.vx * nx + b.vz * nz), nose = aHits ? fromA : fromB, low = aHits ? b.spec.size[1] - a.spec.size[1] : a.spec.size[1] - b.spec.size[1];
  const lift = nose > 0.6 ? clamp(0.16 + low * 0.3, 0.06, 0.42) * (aHits ? 1 : -1) : 0, k = 1 / Math.hypot(1, lift);
  const x = nx * k, y = lift * k, z = nz * k;
  const at = (a.y - a.spec.cg * 0.3 + b.y - b.spec.cg * 0.3) / 2, ya = clamp(at - a.y, -0.5, 0.5), yb = clamp(at - b.y, -0.5, 0.5);
  const vn = speedAt(b, rb[0], yb, rb[1], x, y, z) - speedAt(a, ra[0], ya, ra[1], x, y, z);
  if (vn >= 0) return -flat;
  const j = (-1.22 * vn) / (yields(a, ra[0], ya, ra[1], x, y, z) + yields(b, rb[0], yb, rb[1], x, y, z));
  shove(a, ra[0], ya, ra[1], -x * j, -y * j, -z * j);
  shove(b, rb[0], yb, rb[1], x * j, y * j, z * j);
  return -flat;
}
