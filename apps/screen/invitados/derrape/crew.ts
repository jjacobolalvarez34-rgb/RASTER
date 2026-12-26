// DAKART: la gente y los aparatos de la transmisión. El helicóptero, la cabina con quienes narran y los
// camarógrafos que esperan en cada hito.

import { write } from './camp.ts';
import type { MeshData, V3 } from './gl.ts';
import { hex, Shape, type Mat3 } from './mesh.ts';

const steel: Mat3 = { color: [0.4, 0.4, 0.42], rough: 0.35, metal: 1 }, dark: Mat3 = { color: [0.014, 0.014, 0.017], rough: 0.6 }, glass: Mat3 = { color: [0.012, 0.018, 0.026], rough: 0.06, metal: 0.3 };
const clay = hex('#e4572e'), sun = hex('#f5a623'), pale = hex('#f3ead9');
const lit = (color: V3, glow: number): Mat3 => ({ color, glow, layer: 'brillo' });
const cloth = (color: V3): Mat3 => ({ color, rough: 0.9 });

/** Helicóptero de televisión, con la trompa hacia +z. La hélice va aparte porque gira. */
export function heliModel(): MeshData {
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
  for (const k of [-1, 1]) s.with({ r: [0, (k * Math.PI) / 2, 0] }, () => write(s, 'DAKART TV', -k * 0.1, -0.42, 0.955, 1.7, 0.2, lit([0.05, 0.03, 0.03], 0)));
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

interface Look { skin: V3; hair: V3; shirt: V3; pants: V3; long?: boolean; cap?: V3; phones?: boolean }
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
  if (o.phones) {
    s.use(dark);
    for (let i = 0; i < 8; i++) { const a = (i / 8 - 0.5) * Math.PI, b = ((i + 1) / 8 - 0.5) * Math.PI; s.tube([Math.sin(a) * 0.15, 0.78 + Math.cos(a) * 0.17, 0], [Math.sin(b) * 0.15, 0.78 + Math.cos(b) * 0.17, 0], 0.013, 0.013, 5); }
    for (const k of [-1, 1]) s.use(dark).box(0.045, 0.1, 0.085, k * 0.142, 0.755, 0.01).use(lit(clay, 0.4)).box(0.01, 0.05, 0.045, k * 0.167, 0.755, 0.01);
    s.use(dark).tube([0.145, 0.73, 0.03], [0.05, 0.67, 0.17], 0.008, 0.008, 4).box(0.03, 0.022, 0.022, 0.045, 0.668, 0.175);
  }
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

/** Quienes narran, sentados y con los brazos en la mesa. */
const HOSTS: Look[] = [
  { skin: [0.42, 0.22, 0.13], hair: [0.02, 0.012, 0.01], shirt: clay, pants: [0.03, 0.03, 0.05], long: true, phones: true },
  { skin: [0.55, 0.33, 0.22], hair: [0.3, 0.28, 0.27], shirt: [0.03, 0.05, 0.09], pants: [0.03, 0.03, 0.05], phones: true },
];
export function hostModel(n: number): MeshData {
  const s = new Shape(), o = HOSTS[n]!, k = n ? 1 : -1;
  torso(s, o);
  arm(s, o, [0.24, 0.46, 0], [0.3, 0.17, 0.12], [0.13, 0.14, 0.42]);
  // El otro brazo se abre hacia afuera, como quien explica.
  arm(s, o, [-0.24, 0.46, 0], [-0.31, 0.18, 0.13], [-0.14, k > 0 ? 0.3 : 0.14, 0.44]);
  s.use(cloth(o.pants)).tube([0.1, 0, 0], [0.11, 0, 0.42], 0.085, 0.07, 7).tube([-0.1, 0, 0], [-0.11, 0, 0.42], 0.085, 0.07, 7);
  return s.done();
}
/** Dónde queda la cadera de cada uno dentro de la cabina, y desde dónde se les filma. */
export const SEATS: V3[] = [[0.62, 1.12, -0.5], [-0.62, 1.12, -0.5]];
export const BOOTH = { eye: [0.55, 2.05, 3.5] as V3, look: [0, 1.66, -0.45] as V3 };

/** La cabina de transmisión: abierta por delante, con mesa, micrófonos, pantallas y letrero. */
export function boothModel(): MeshData {
  const s = new Shape(), w = 2.3, d = 1.5, floor = 0.5, roof = 3.05, board: Mat3 = { color: [0.05, 0.032, 0.03], rough: 0.8 };
  s.use(cloth([0.1, 0.09, 0.085])).box(w * 2, floor + 0.6, d * 2, 0, (floor - 0.6) / 2, 0);
  s.use(cloth(clay)).box(w * 2 + 0.02, 0.1, d * 2 + 0.02, 0, floor - 0.06, 0);
  // Pared del fondo con las tres dunas del logo.
  s.use(board).box(w * 2, roof - floor, 0.08, 0, (roof + floor) / 2, -d);
  const back = -d + 0.05, dune = (c: V3, x: number, y: number, a: number, h: number): void => { s.use(lit(c, 0.1)); const P = (u: number): V3 => [x - a + u * a * 2, y + h * Math.sin(u * Math.PI) ** 1.6 * (0.7 + 0.3 * u), back]; for (let i = 0; i < 14; i++) { const u = i / 14, v = (i + 1) / 14; s.face([x - a + u * a * 2, y, back], [x - a + v * a * 2, y, back], P(v), P(u)); } };
  s.with({ t: [0, 0, 0] }, () => { dune([0.36, 0.2, 0.03], 1.1, floor + 0.05, 1.2, 1.15); dune([0.3, 0.07, 0.03], -0.9, floor + 0.05, 1.4, 0.85); });
  write(s, 'DA', -0.62, 2.6, back + 0.02, 1.0, 0.36, lit(pale, 0.55));
  write(s, 'KART', 0.3, 2.6, back + 0.02, 1.5, 0.36, lit(clay, 0.75));
  // Lados a media altura, techo y luces.
  s.use(board).box(0.08, 1.15, d * 2, -w, floor + 0.57, 0).box(0.08, 1.15, d * 2, w, floor + 0.57, 0);
  s.use(steel);
  for (const x of [-w, w]) s.tube([x, floor, d], [x, roof, d], 0.05, 0.05, 6);
  s.use(cloth(sun)).box(w * 2 + 0.5, 0.14, d * 2 + 0.6, 0, roof + 0.05, 0.1);
  s.use(lit([1, 0.88, 0.66], 1)).box(1.6, 0.05, 0.12, 0, roof - 0.05, 0.6);
  // La mesa, con su frente luminoso.
  s.use({ color: [0.025, 0.02, 0.02], rough: 0.25 }).box(3.1, 0.07, 0.72, 0, floor + 0.74, 0.1);
  s.use(board).box(2.96, 0.7, 0.08, 0, floor + 0.36, 0.32);
  s.use(lit(clay, 0.8)).box(2.98, 0.045, 0.1, 0, floor + 0.66, 0.32);
  write(s, 'EN VIVO', 0, floor + 0.36, 0.37, 1.5, 0.24, lit([1, 0.9, 0.8], 0.6));
  for (const x of [0.32, -0.92]) { s.use(steel).tube([x, floor + 0.77, 0.2], [x, floor + 1.02, 0.08], 0.01, 0.01, 5); s.use(dark).with({ t: [x, floor + 1.05, 0.06] }, () => s.blob(0.04, 5, 8)); s.use(lit(clay, 0.8)).box(0.05, 0.02, 0.05, x, floor + 0.98, 0.1); }
  // Pantallas de lado y sillas.
  s.use(dark).with({ t: [0, floor + 0.96, 0.18], r: [-0.15, Math.PI, 0] }, () => { s.box(0.56, 0.34, 0.03); s.use(lit([0.35, 0.6, 0.9], 0.6)).box(0.5, 0.28, 0.01, 0, 0, 0.02); });
  s.use(dark);
  for (const [x, , z] of SEATS) s.box(0.42, 0.07, 0.42, x, floor + 0.5, z).box(0.4, 0.55, 0.06, x, floor + 0.82, z - 0.24).tube([x, floor, z], [x, floor + 0.48, z], 0.04, 0.04, 6);
  // Letrero de afuera y antena.
  s.use(board).box(w * 2, 0.8, 0.1, 0, roof + 0.56, d - 0.1);
  s.use(lit([1, 0.03, 0.02], 1)).with({ t: [-1.85, roof + 0.56, d - 0.03] }, () => s.blob(0.15, 5, 10));
  write(s, 'EN VIVO', 0.22, roof + 0.55, d - 0.04, 3.2, 0.44, lit([1, 0.95, 0.9], 0.6));
  s.use(steel).tube([1.8, roof, -1], [1.8, roof + 3.4, -1], 0.04, 0.02, 6);
  s.with({ t: [-1.3, roof + 0.62, -0.7], r: [-0.8, 0.5, 0] }, () => { s.lathe([[0.02, -0.05], [0.3, 0.02], [0.55, 0.16], [0.7, 0.34], [0.68, 0.36], [0.5, 0.18], [0.02, 0]], 16); s.tube([0, 0, 0], [0, 0.5, 0], 0.02, 0.02, 5); });
  return s.done();
}

/** Camarógrafo de pie con su trípode, mirando hacia +z. */
export function crewModel(n: number): MeshData {
  const s = new Shape(), o: Look = [{ skin: [0.3, 0.16, 0.1], hair: [0.02, 0.015, 0.01], shirt: clay, pants: [0.12, 0.1, 0.07], cap: [0.02, 0.02, 0.025] }, { skin: [0.5, 0.29, 0.19], hair: [0.12, 0.06, 0.03], shirt: [0.75, 0.5, 0.06], pants: [0.04, 0.05, 0.08], cap: clay }][n % 2]! as Look;
  s.with({ t: [0, 0.92, -0.42] }, () => {
    torso(s, o);
    s.use({ color: sun, rough: 0.8 }).box(0.42, 0.34, 0.25, 0, 0.28, 0, [1.1, 0.95]);
    arm(s, o, [0.24, 0.46, 0], [0.3, 0.3, 0.2], [0.13, 0.5, 0.4]);
    arm(s, o, [-0.24, 0.46, 0], [-0.3, 0.28, 0.18], [-0.1, 0.42, 0.38]);
    s.use(cloth(o.pants)).tube([0.1, 0.05, 0], [0.13, -0.45, 0.03], 0.09, 0.07, 7).tube([0.13, -0.45, 0.03], [0.14, -0.88, -0.02], 0.07, 0.055, 7).tube([-0.1, 0.05, 0], [-0.14, -0.45, -0.04], 0.09, 0.07, 7).tube([-0.14, -0.45, -0.04], [-0.16, -0.88, -0.1], 0.07, 0.055, 7);
    s.use(dark).box(0.11, 0.09, 0.27, 0.14, -0.88, 0.04).box(0.11, 0.09, 0.27, -0.16, -0.88, -0.05);
  });
  s.use(steel);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; s.tube([0, 1.32, 0.1], [Math.sin(a) * 0.5, -0.1, 0.1 + Math.cos(a) * 0.5], 0.022, 0.018, 5); }
  s.use(dark).box(0.2, 0.24, 0.5, 0, 1.5, 0.06).tube([0, 1.51, 0.3], [0, 1.51, 0.56], 0.075, 0.09, 10).box(0.06, 0.09, 0.14, 0.12, 1.6, -0.14);
  s.use(lit([1, 0.04, 0.03], 1)).box(0.04, 0.03, 0.02, 0.05, 1.64, 0.3);
  return s.done();
}
