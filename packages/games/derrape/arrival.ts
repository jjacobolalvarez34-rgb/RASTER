// DAKART: la meta. El arco, el tramo para ir frenando, el control donde se para y el campamento: una calle con la carpa de cada equipo a lado y lado, los camiones de asistencia
// detrás, y al fondo el podio y el comedor. Aquí solo se dice qué va dónde; el dibujo está en village.ts.

import { gridHeight, type Prop, type Track } from './track.ts';
import { RUNOFF } from './world.ts';

export type What = 'carpa' | 'camion' | 'podio' | 'comedor' | 'torre' | 'porra' | 'gasolina' | 'bandera' | 'letrero';
/** Un lugar del campamento. `n` distingue uno de otro del mismo tipo. */
export interface Spot { what: What; n: number; x: number; y: number; z: number; rot: number }
export interface Arrival {
  /** El arco de la meta y hacia dónde se cruza. */
  arch: Spot;
  /** La carpa de cada carro, en el mismo orden de la carrera, y dónde queda parqueado. */
  tents: Spot[];
  parking: Spot[];
  all: Spot[];
  solids: Prop[];
}
/** Qué tan ancho choca cada cosa: círculos a lo largo, para que un camión no sea una bola. */
const GIRTH: Partial<Record<What, [r: number, at: number[]]>> = { carpa: [2.4, [0]], camion: [1.5, [-2.4, 0, 2.4]], podio: [2, [-2.6, 0, 2.6]], comedor: [3, [-3.4, 0, 3.4]], gasolina: [1.6, [0]] };
/** A cuánto del centro de la calle van las carpas, y cada cuánto. */
const SIDE = 15.5, EACH = 11.5, FIRST = RUNOFF + 17;
/** Del noveno en adelante van detrás, frente al espacio que queda entre dos carpas. Ahí no caben los camiones. */
const STREET = 8, OUTER = 27;

/** Arma el campamento donde termina la ruta. `slot[n]` = qué puesto le toca al carro `n`. */
export function arrive(t: Track, slot: number[]): Arrival | null {
  if (!t.world) return null;
  const c = t.world.goal, h = c.h, sin = Math.sin(h), cos = Math.cos(h);
  // `d` a la izquierda y `f` hacia adelante de la meta. `turn`: hacia dónde mira, desde el rumbo de llegada.
  const at = (what: What, n: number, d: number, f: number, turn: number): Spot => { const x = c.x + sin * f + cos * d, z = c.z + cos * f - sin * d; return { what, n, x, y: gridHeight(t, x, z), z, rot: h + turn }; };
  // Cada carpa mira a la calle. Van de a dos, una frente a otra, empezando por el control.
  const put = (what: What, n: number, k: number, d: number, more = 0): Spot => {
    const side = k % 2 ? -1 : 1;
    if (k >= STREET) return at(what, n, side * (d + OUTER - SIDE), FIRST + (Math.floor((k - STREET) / 2) - 0.5) * EACH, -side * (Math.PI / 2 + more));
    return at(what, n, side * d, FIRST + Math.floor(k / 2) * EACH, -side * (Math.PI / 2 + more));
  };
  const tents = slot.map((k, n) => put('carpa', n, k, SIDE)), parking = slot.map((k, n) => put('carpa', n, k, SIDE - 6.4, 0.35)), most = Math.max(...slot), rows = most < STREET ? Math.max(2, Math.ceil((most + 1) / 2)) : 0;
  const all: Spot[] = [...tents];
  for (let k = 0; k < rows; k++) for (const side of [-1, 1]) all.push(at('camion', k * 2 + (side + 1) / 2, side * (SIDE + 7.6), FIRST + 3 + k * EACH, side > 0 ? 0 : Math.PI));
  all.push(at('podio', 0, 2, RUNOFF + 73, Math.PI), at('comedor', 0, rows ? 17 : 13, RUNOFF + (rows ? 68 : 77), -Math.PI * 0.7), at('gasolina', 0, -23, RUNOFF + 60, 0));
  for (const [n, [d, f]] of ([[-12.5, 9], [12.5, 26], [-12.5, 49], [12.5, 58]] as const).entries()) all.push(at('torre', n, d, RUNOFF + f, d > 0 ? -Math.PI / 2 : Math.PI / 2));
  // La gente se para junto al arco, en el control y alrededor del podio.
  for (const [n, [d, f, turn]] of ([[-12, -4, Math.PI / 2], [12, -7, -Math.PI / 2], [-10.5, RUNOFF + 62, 0.5], [7, RUNOFF + 61, -0.2], [11.5, 12, -Math.PI / 2], [-11.5, RUNOFF - 5, Math.PI / 2], [11.5, RUNOFF - 11, -Math.PI / 2]] as const).entries()) all.push(at('porra', n % 5, d, f, turn));
  for (const [k, f] of [-38, -30, -22, -14, -6, 14, 42, 62, 92, 112].entries()) for (const side of [-1, 1]) all.push(at('bandera', (k * 2 + (side + 1) / 2) % 6, side * (f < 0 ? 8.6 : 9.6), f, 0));
  // Cuánto falta para el control, a cada lado: 100, 50 y PARE. Y la raya en el piso.
  for (const [n, left] of [100, 50, 0].entries()) for (const side of [-1, 1]) all.push(at('letrero', n, side * 8.4, RUNOFF - left, Math.PI));
  all.push(at('letrero', 3, 0, RUNOFF, 0));
  const solids: Prop[] = [];
  for (const s of all) {
    const g = GIRTH[s.what];
    if (g) for (const q of g[1]) { const long = s.what === 'camion' ? 0 : Math.PI / 2, x = s.x + Math.sin(s.rot + long) * q, z = s.z + Math.cos(s.rot + long) * q; solids.push({ kind: 'carpa', x, y: s.y, z, s: 0, d: 0, size: 1, rot: s.rot, r: g[0], tint: 0 }); }
  }
  return { arch: at('carpa', -1, 0, 0, 0), tents, parking, all, solids };
}
