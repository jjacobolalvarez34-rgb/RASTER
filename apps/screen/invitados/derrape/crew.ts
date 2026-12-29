// DAKART: los aparatos de la transmisión (el helicóptero y la cabina) y la gente del público y de los equipos.
// Quienes narran y quienes cargan la cámara están en cast.ts.

import { write } from './camp.ts';
import type { MeshData, V3 } from './gl.ts';
import { hex, Shape, type Mat3 } from './mesh.ts';

const steel: Mat3 = { color: [0.4, 0.4, 0.42], rough: 0.35, metal: 1 }, dark: Mat3 = { color: [0.014, 0.014, 0.017], rough: 0.6 }, glass: Mat3 = { color: [0.012, 0.018, 0.026], rough: 0.06, metal: 0.3 };
const clay = hex('#e4572e'), sun = hex('#f5a623'), pale = hex('#f3ead9');
const lit = (color: V3, glow: number): Mat3 => ({ color, glow, layer: 'brillo' });
const cloth = (color: V3): Mat3 => ({ color, rough: 0.9 });

/** Helicóptero de televisión, con la trompa hacia +z. La hélice va aparte porque gira. */
export function heliModel(name = 'DAKART TV'): MeshData {
  const s = new Shape(), N = 14;
  const ring = (z: number, y: number, w: number, h: number): V3[] => Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2; return [Math.sin(a) * w, y + Math.cos(a) * h, z]; });
  const hull: [number, number, number, number][] = [[2.72, -0.32, 0.05, 0.05], [2.5, -0.26, 0.46, 0.36], [2.0, -0.12, 0.78, 0.66], [1.3, 0, 0.93, 0.88], [0.4, 0.04, 0.96, 0.95], [-0.7, 0.1, 0.9, 0.88], [-1.5, 0.28, 0.6, 0.58], [-2.1, 0.44, 0.3, 0.3], [-4.6, 0.68, 0.17, 0.17], [-5.9, 0.8, 0.12, 0.13]];
  const paint: Mat3 = { color: pale, rough: 0.3 }, red: Mat3 = { color: clay, rough: 0.3 }, gold: Mat3 = { color: sun, rough: 0.35 };
  s.loft(hull.map((q) => ring(...q)), true, (r, k) => {
    const up = k <= 3 || k >= N - 4;
    if (r <= 2 && up) return glass;
    if (r === 3 && (k === 2 || k === 3 || k === N - 4 || k === N - 3)) return glass;
    if (r >= 6) return r === 7 ? red : gold;
    return k >= 5 && k <= 8 ? red : paint;
  });
  // Cola: aletas y rotor chico.
  s.use(red).box(0.07, 1.25, 0.62, 0, 1.25, -5.85, [1, 0.6]).box(0.06, 0.6, 0.4, 0, 0.42, -5.75).box(1.7, 0.06, 0.42, 0, 0.72, -4.75);
  s.use(dark).tube([0.1, 0.95, -5.85], [0.26, 0.95, -5.85], 0.07, 0.07, 6);
  // Motor y mástil.
  s.use(paint).box(0.92, 0.44, 1.7, 0, 1.08, -0.35, [0.7, 0.72]);
  s.use(dark).tube([0.3, 1.14, -1.15], [0.34, 1.2, -1.5], 0.11, 0.13, 8).tube([-0.3, 1.14, -1.15], [-0.34, 1.2, -1.5], 0.11, 0.13, 8);
  s.use(steel).tube([0, 1.2, -0.2], [0, 1.78, -0.2], 0.07, 0.07, 8);
  // Patines.
  for (const k of [-1, 1]) {
    s.use(steel).tube([k * 0.98, -1.42, -1.5], [k * 0.98, -1.42, 1.7], 0.05, 0.05, 6).tube([k * 0.98, -1.42, 1.7], [k * 0.98, -1.22, 2.05], 0.05, 0.04, 6);
    for (const z of [-0.9, 1.0]) s.tube([k * 0.98, -1.42, z], [k * 0.5, -0.72, z], 0.045, 0.045, 5);
  }
  // La cámara, colgada de la trompa, y su antena.
  s.use(dark).with({ t: [0, -1.02, 1.95] }, () => s.blob(0.27, 6, 10));
  s.use(steel).tube([0, -0.85, 1.95], [0, -0.55, 1.95], 0.06, 0.06, 6);
  s.use(lit([1, 0.05, 0.03], 1)).with({ t: [0, -0.92, -0.6] }, () => s.blob(0.07, 4, 6));
  s.use(lit([0.05, 1, 0.2], 0.9)).with({ t: [0, 1.95, -5.95] }, () => s.blob(0.05, 4, 6));
  // El nombre, por los dos lados de la puerta.
  for (const k of [-1, 1]) s.with({ r: [0, (k * Math.PI) / 2, 0] }, () => write(s, name, -k * 0.1, -0.42, 0.955, 1.7, 0.2, lit([0.05, 0.03, 0.03], 0)));
  return s.done();
}
/** Hélice de arriba: cuatro palas largas. */
export function rotorModel(): MeshData {
  const s = new Shape();
  s.use(dark);
  for (let i = 0; i < 4; i++) s.with({ r: [0, (i * Math.PI) / 2, 0] }, () => { s.box(0.24, 0.035, 4.7, 0, 0, 2.6); s.use(cloth(sun)).box(0.245, 0.04, 0.35, 0, 0, 4.78); s.use(dark); });
  s.use(steel).lathe([[0, -0.1], [0.2, -0.08], [0.2, 0.08], [0, 0.14]], 10);
  return s.done();
}
/** Rotor de cola. */
export function tailModel(): MeshData {
  const s = new Shape();
  s.use(dark).box(0.03, 1.5, 0.12).box(0.03, 0.12, 1.5);
  return s.done();
}

interface Look { skin: V3; hair: V3; shirt: V3; pants: V3; long?: boolean; cap?: V3 }
/** Cabeza y tronco, con la cadera en el origen y mirando hacia +z. */
function torso(s: Shape, o: Look): void {
  const skin: Mat3 = { color: o.skin, rough: 0.7 };
  s.use(cloth(o.shirt)).box(0.4, 0.5, 0.23, 0, 0.27, 0, [1.12, 0.95]);
  s.use(skin).tube([0, 0.5, 0], [0, 0.62, 0.01], 0.055, 0.055, 7);
  s.with({ t: [0, 0.75, 0.02], s: [0.86, 1.08, 0.94] }, () => s.blob(0.13, 8, 12));
  s.box(0.03, 0.04, 0.03, 0, 0.74, 0.15);
  s.use(dark).box(0.024, 0.02, 0.012, 0.045, 0.775, 0.137).box(0.024, 0.02, 0.012, -0.045, 0.775, 0.137);
  s.use({ color: [0.35, 0.09, 0.08], rough: 0.6 }).box(0.055, 0.014, 0.012, 0, 0.69, 0.134);
  s.use(cloth(o.hair)).with({ t: [0, 0.79, -0.012], s: [0.95, 1.02, 1] }, () => s.blob(0.139, 8, 12, (_x, y, z) => (z > 0.35 && y < 0.55 ? 0.72 : y < -0.45 ? 0.7 : 1)));
  if (o.long) s.box(0.23, 0.3, 0.09, 0, 0.62, -0.1, [0.95, 1]);
  if (o.cap) { s.use(cloth(o.cap)).with({ t: [0, 0.84, 0], s: [1, 0.72, 1.05] }, () => s.blob(0.147, 6, 12, (_x, y) => (y < -0.1 ? 0.6 : 1))); s.box(0.19, 0.02, 0.14, 0, 0.83, 0.17); }
}
const arm = (s: Shape, o: Look, a: V3, b: V3, c: V3): void => { s.use(cloth(o.shirt)).tube(a, b, 0.056, 0.047, 7); s.tube(b, c, 0.045, 0.036, 7); s.use({ color: o.skin, rough: 0.7 }).with({ t: c }, () => s.blob(0.05, 5, 7)); };

/** Una persona de pie, con los pies en el origen. */
export function person(s: Shape, o: Look, does: 'arriba' | 'uno' | 'aplaude' | 'quieto' = 'quieto'): void {
  s.with({ t: [0, 0.92, 0] }, () => {
    torso(s, o);
    const hand = (k: 1 | -1, up: boolean): void => arm(s, o, [k * 0.24, 0.46, 0], up ? [k * 0.36, 0.72, 0.04] : does === 'aplaude' ? [k * 0.29, 0.24, 0.16] : [k * 0.29, 0.18, 0], up ? [k * 0.3, 1.02, 0.08] : does === 'aplaude' ? [k * 0.04, 0.42, 0.34] : [k * 0.29, -0.08, 0.06]);
    hand(1, does === 'arriba'); hand(-1, does === 'arriba' || does === 'uno');
    s.use(cloth(o.pants)).tube([0.1, 0.05, 0], [0.12, -0.45, 0.02], 0.09, 0.07, 7).tube([0.12, -0.45, 0.02], [0.13, -0.88, -0.02], 0.07, 0.055, 7).tube([-0.1, 0.05, 0], [-0.12, -0.45, 0.02], 0.09, 0.07, 7).tube([-0.12, -0.45, 0.02], [-0.13, -0.88, -0.02], 0.07, 0.055, 7);
    s.use(dark).box(0.11, 0.09, 0.27, 0.13, -0.88, 0.04).box(0.11, 0.09, 0.27, -0.13, -0.88, 0.04);
  });
}

/** Dónde queda la cadera de cada uno dentro de la cabina, y desde dónde se les filma. */
export const SEATS: V3[] = [[0.62, 1.12, -0.5], [-0.62, 1.12, -0.5]];
export const BOOTH = { eye: [0.55, 2.05, 3.5] as V3, look: [0, 1.66, -0.45] as V3 };
