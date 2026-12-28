// DAKART: la Travesía. Una etapa de rally de verdad: no hay vía, hay cinco hitos y una carta con las
// montañas pero sin camino. Aquí cada ruta posible se vuelve una "pista" para que los rivales y el tiempo funcionen
// igual que en las carreras.

import { LANDS, type Land } from './lands.ts';
import { landById, RALLY_LANDS } from './rally-lands.ts';
import type { MapDef } from './maps.ts';
import { GRIP, STEP, type Track } from './track.ts';
import { clamp } from './util.ts';
import { buildWorld, worldSurface, type Way, type World } from './world.ts';

/** Una tierra de la Travesía, con lo que el resto del juego espera de un mapa. */
const mapOf = (l: Land): MapDef => ({
  id: l.id, name: l.name, place: l.place, seed: l.seed, look: l.look, plan: '', half: 6, limit: 1e9, road: 'grava', off: 'grava',
  hills: 0, wave: 1, bumps: 0, land: { amp: 0, size: 1, wall: 0, at: 0, rise: 1 }, water: l.sea, props: [], hazards: [], gap: 1e9, junk: 0,
});
export const TREKS: readonly MapDef[] = LANDS.map(mapOf);
export const TREK: MapDef = TREKS[0]!;
/** Las etapas del rally, que se corren igual que la Travesía. */
export const RALLY_MAPS: readonly MapDef[] = RALLY_LANDS.map(mapOf);
export const trekById = (id: string): MapDef | undefined => TREKS.find((m) => m.id === id) ?? RALLY_MAPS.find((m) => m.id === id);

/** Arma una tierra. Con `luck`, los hitos salen al azar: el mismo número da siempre los mismos. */
export function buildTrek(id: string = TREK.id, luck?: number): Track {
  const map = trekById(id) ?? TREK, { world, ways } = buildWorld(landById(map.id), STEP, luck), [main, ...rest] = ways.map((w) => asTrack(map, world, w));
  return { ...main!, ways: rest };
}
/** Una ruta del mundo, como si fuera la pista de una carrera. */
function asTrack(map: MapDef, world: World, { n, x, z, y, marks }: Way): Track {
  const h = new Float32Array(n), k = new Float32Array(n), pace = new Float32Array(n), lift = new Float32Array(n), brake = new Float32Array(n);
  let last = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2);
    let q = Math.atan2(x[b]! - x[a]!, z[b]! - z[a]!);
    while (q - last > Math.PI) q -= Math.PI * 2;
    while (q - last < -Math.PI) q += Math.PI * 2;
    h[i] = last = q;
  }
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 5), b = Math.min(n - 1, i + 5);
    k[i] = (h[b]! - h[a]!) / ((b - a) * STEP);
    // Se frena por la curva y también por el lomo: a fondo en un filo, el carro sale volando.
    const p = Math.max(0, i - 8), q = Math.min(n - 1, i + 8), crest = Math.max(1e-5, (2 * y[i]! - y[p]! - y[q]!) / (8 * STEP) ** 2);
    // En nieve, en hielo y cuesta abajo se llega más despacio: las llantas no alcanzan a frenar.
    let hold = 1;
    for (const j of [Math.max(0, i - 3), i, Math.min(n - 1, i + 3)]) hold = Math.min(hold, GRIP[worldSurface(world, x[j]!, z[j]!, y[j]!, 1)] / GRIP.arena);
    const fall = Math.max(0, (y[Math.max(0, i - 6)]! - y[Math.min(n - 1, i + 6)]!) / (12 * STEP) - 0.08);
    brake[i] = Math.max(0.7, 3.6 * hold - 7 * fall);
    pace[i] = Math.min(70 / (1 + 9 * fall), Math.sqrt((8.2 * hold) / Math.max(1e-4, Math.abs(k[i]!))));
    lift[i] = Math.sqrt(LIFT / crest);
  }
  for (let i = n - 2; i >= 0; i--) {
    pace[i] = Math.min(pace[i]!, Math.sqrt(pace[i + 1]! ** 2 + 2 * brake[i]! * STEP));
    lift[i] = Math.min(lift[i]!, Math.sqrt(lift[i + 1]! ** 2 + 2 * (brake[i]! + 0.9) * STEP));
  }
  return {
    map, world, marks, n, length: (n - 1) * STEP, x, y, z, h, k, bank: new Float32Array(n), base: y, hole: new Uint8Array(n), ford: new Uint8Array(n),
    surface: Array.from({ length: n }, () => 'grava' as const), jumps: [], fords: [], waterY: world.waterY, line: new Float32Array(n), pace, lift,
    grid: { x0: 0, z0: 0, w: 2, d: 2, height: new Float32Array(4), dist: new Float32Array(4), near: new Int32Array(4).fill(-1) }, props: world.plots.flat(), solids: [],
  };
}

/** Lo que lleva el jugador de la travesía. */
export interface Trek {
  /** Cuál hito sigue. */
  next: number;
  /** Último lugar firme donde estuvo: ahí vuelve si se queda atascado o se moja. */
  safe: [x: number, z: number, heading: number];
  /** Segundos que lleva detenido en un hito mientras le reparan el carro. */
  stop: number;
  /** Se puede reparar aquí: junto a un hito marcado o, en el rally, en plena ruta. */
  near: boolean;
  /** Está lejos de los hitos: arreglarlo aquí gasta más repuestos y no hay gasolina. */
  field: boolean;
  /** El carro tiene algo que arreglar o poca gasolina. */
  needs: boolean;
}
/** Rumbo (grados, 0 = norte, 90 = este) y distancia de un punto a otro. */
export function bearing(ax: number, az: number, bx: number, bz: number): { cap: number; far: number } {
  const deg = (Math.atan2(-(bx - ax), bz - az) * 180) / Math.PI;
  return { cap: (deg + 360) % 360, far: Math.hypot(bx - ax, bz - az) };
}
/** Cuánto pesa menos el carro en un lomo antes de que se despegue (m/s²). */
const LIFT = 11;
export const REACHED = 45;
/** Taller de los hitos: radio del círculo y cuántos segundos toma. */
export const SERVICE = 75, REPAIR = 10;
/** Repuestos que gasta un arreglo en plena ruta. En un hito gasta uno. */
export const FIELD = 2;
export const inside = (v: number): number => clamp(v, -4020, 4020);
