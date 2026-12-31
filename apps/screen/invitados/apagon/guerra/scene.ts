// APAGÓN, guerra de prueba: el lugar. La ciudad a la izquierda, el río con el puente, y Ferralia del otro lado.
import { Kit, type Built } from '../kit.ts';
import { LOTS, SIDE, kind, makeWorld, step, think, xOf, yOf, type Building, type City, type World } from '../rules.ts';
import type { Place, Zone } from './war.ts';

export const P = 34, MID = (SIDE - 1) / 2;
/** Por dónde va la línea: x de la puerta de la ciudad (0) y de la orilla (100). */
export const X0 = 40, X1 = 246, RIVER = 272, BRIDGE_Z = 6;
export const ZONE_Z = [-124, 6, 138] as const, HALF = 62;
export const HILL = { x: 158, z: -124 }, MINE = { x: 158, z: 150 }, TOWERS = { x: 330, z: -62 };
export const xAt = (p: number): number => X0 + (p / 100) * (X1 - X0);
export const zoneAt = (z: number): Zone => (z < -58 ? 0 : z < 72 ? 1 : 2);
/** La loma son escalones: todo lo que se para encima sube con ellos. */
const RISE = [[46, 1.6], [36, 3.4], [26, 5.4], [15, 7.6]] as const;
export function rise(x: number, z: number): number { const a = Math.abs(x - HILL.x), b = Math.abs(z - HILL.z); let h = 0; for (const [r, y] of RISE) if (Math.max(a, b) < r && a + b < r * 1.5) h = y; return h; }

export interface Stage { world: World; city: City; plant: Building; barracks: Building; /** De dónde salen los camiones con lo que gasta la tropa. */ depot: Building; clinic: Building; factory: Building }
/** Una ciudad de Concreto de las que arma la máquina, puesta al revés para que el campo quede al oriente. */
export function makeStage(): Stage {
  const w = makeWorld({ seed: 8, difficulty: 'aprendiz' }); for (let i = 0; i < 240; i++) { think(w, w.cities[0]!, 0.9); step(w); w.pending = null; }
  // Es un escenario: la ciudad ya no avanza sola, solo la mueve la guerra.
  w.lesson = 1; w.tick = 28 * 4; w.clashes = []; w.pacts = []; w.sieges = []; w.news = [];
  const c = w.cities[0]!, flip = (l: number): number => yOf(l) * SIDE + (SIDE - 2 - xOf(l));
  c.buildings = c.buildings.filter((b) => b.kind !== 'puente' && b.kind !== 'barricada' && xOf(flip(b.lot)) >= 0 && xOf(flip(b.lot)) < 11); c.lots = Array.from({ length: LOTS }, () => 0); c.lost = undefined;
  for (const b of c.buildings) { b.lot = flip(b.lot); b.work = 0; b.next = null; b.hurt = 0; b.wear = Math.min(b.wear, 0.3); b.lit = true; b.idle = false; b.eff = 1; c.lots[b.lot] = b.id; }
  c.terrain = Array.from({ length: LOTS }, (_, l) => { const x = xOf(l), y = yOf(l), at = y === 0 || y === SIDE - 1 ? 17 : 18; return x === at ? 'river' : x === 14 && y === 14 ? 'ore' : x < 3 || (x < 11 && (y < 3 || y > 18)) ? 'wood' : 'plain'; });
  c.confidence = 62; c.rep.dark = 0; c.name = 'Tu ciudad';
  // El cuartel queda a la salida, con su patio para formar.
  const post = c.buildings.find((b) => b.kind === 'cuartel') ?? c.buildings[0]!; c.lots[post.lot] = 0; post.lot = 12 * SIDE + 8; c.lots[post.lot] = post.id;
  const pick = (ids: string[], fam: string): Building => c.buildings.find((b) => ids.includes(b.kind)) ?? c.buildings.find((b) => kind(b.kind).family === fam) ?? c.buildings[0]!;
  const near = [...c.buildings].filter((b) => (kind(b.kind).gives?.energy ?? 0) > 2).sort((a, b) => (kind(b.kind).gives?.energy ?? 0) - (kind(a.kind).gives?.energy ?? 0))[0];
  return { world: w, city: c, plant: near ?? pick(['carbonera', 'vapor'], 'energy'), barracks: post, depot: [...c.buildings].sort((a, b) => xOf(a.lot) + yOf(a.lot) - xOf(b.lot) - yOf(b.lot))[0]!, clinic: pick(['hospital'], 'services'), factory: pick(['racimo', 'fabrica', 'taller'], 'goods') };
}
export const lotAt = (l: number): [number, number] => [(xOf(l) - MID) * P, (yOf(l) - MID) * P];

// ---------- piezas quietas ----------
/** El patio del cuartel: dónde se para cada compañía. */
export const YARD = { x: -17, z: 85 }, yard = (i: number): [number, number] => [YARD.x - 21 + (i % 3) * 21, YARD.z - 9 + Math.floor(i / 3) * 21];
export function ground(): Built {
  const k = new Kit(41, 1, 2), dirt = '#4b4336', track = (x: number, z: number, w: number, d: number): void => { k.add(x, 0, z, w, 0.14, d, dirt); for (let i = 0; i < Math.max(w, d) / 7; i++) k.add(x + (w > d ? k.rr(-w / 2, w / 2) : k.rr(-2.4, 2.4)), 0.12, z + (w > d ? k.rr(-2.4, 2.4) : k.rr(-d / 2, d / 2)), k.rr(1, 3), 0.06, k.rr(0.6, 2), k.el(['#3a3429', '#5c5242'])); };
  track((14 + RIVER - 14) / 2, BRIDGE_Z, RIVER - 28, 8.5); track(X0 - 14, 7, 7, 270); for (const z of [ZONE_Z[0], ZONE_Z[2]]) track((X0 + 118) / 2 + 6, z, 96, 5.5); track((RIVER + 14 + 440) / 2, BRIDGE_Z, 170, 9);
  k.add(YARD.x, 0, YARD.z, 66, 0.16, 50, '#55503f'); for (let i = 0; i < 12; i++) for (const s of [-1, 1]) k.add(YARD.x - 30 + i * 5.5, 0, YARD.z + s * 25, 3.6, 0.9, 0.4, '#ece7dc'); k.add(YARD.x + 30, 0, YARD.z - 20, 0.5, 15, 0.5, 'm4'); k.add(YARD.x + 33, 11.5, YARD.z - 20, 5.6, 3.4, 0.25, '#d99a3c'); track(X0 - 14, YARD.z, 7, 40);
  // La loma, con su torre de vigía.
  for (const [r, y] of RISE) { const c = y > 6 ? '#58563f' : y > 4 ? '#4c4f34' : '#444a2e'; k.add(HILL.x, -1, HILL.z, r * 2, y + 1, r, c); k.add(HILL.x, -1, HILL.z, r, y + 1, r * 2, c); k.add(HILL.x, -1, HILL.z, r * 1.5, y + 0.94, r * 1.5, c); }
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) k.add(HILL.x + a * 1.7, 7.5, HILL.z + b * 1.7, 0.4, 9, 0.4, '#6b4c2e'); k.add(HILL.x, 16.4, HILL.z, 5, 0.4, 5, '#7a5835'); k.add(HILL.x, 16.8, HILL.z, 4.6, 1.1, 0.3, '#7a5835'); k.add(HILL.x, 19.2, HILL.z, 5.6, 0.4, 5.6, '#4a3a2a'); k.add(HILL.x + 1.6, 17, HILL.z, 0.9, 0.9, 0.9, 'l0', 3);
  // La veta: el tajo, el castillo del pozo y la banda.
  const { x, z } = MINE; k.add(x, 0, z, 44, 0.3, 40, '#3b3228'); k.add(x + 3, 0.2, z + 2, 34, 0.3, 30, '#2a241d'); k.add(x + 5, 0.4, z + 4, 23, 0.25, 20, '#191613'); for (let i = 0; i < 16; i++) k.add(x + k.rr(-19, 19), 0, z + k.rr(-17, 17), k.rr(1, 3.4), k.rr(0.6, 2.2), k.rr(1, 3), k.el(['#6e5a3a', '#8a7043', '#4c4438'])); for (let i = 0; i < 9; i++) k.add(x + 5 + k.rr(-9, 9), 0.6, z + 4 + k.rr(-8, 8), 1.1, 0.7, 1.1, '#c08a34');
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) for (let i = 0; i < 6; i++) k.add(x - 9 + a * (4.2 - i * 0.5), i * 3.2, z - 8 + b * (4.2 - i * 0.5), 0.9, 3.4, 0.9, 'm3'); for (let i = 1; i < 6; i++) k.add(x - 9, i * 3.2, z - 8, 8.6 - i, 0.5, 8.6 - i, 'm2'); k.add(x - 9, 19, z - 8, 5, 1, 5, 'm4'); k.add(x - 9, 19.8, z - 8, 0.9, 4.6, 4.6, '#b8472f'); k.add(x - 9, 21, z - 8, 1.3, 1.6, 1.6, 'l0', 3);
  k.add(x - 16, 0, z + 9, 10, 6, 8, 'c4', 8); k.add(x - 16, 6, z + 9, 11, 0.7, 9, 'm2'); k.add(x - 10.9, 2.4, z + 9, 0.2, 1.6, 5, 'l0', 3); for (let i = 0; i < 7; i++) k.add(x - 13 + i * 2.6, 6 - i * 0.75, z + 1, 2.8, 0.5, 2.2, 'm3');
  return k.out;
}
/** El puente: entero, partido o con el de tablas que ponen después. */
export function bridge(how: 'bien' | 'roto' | 'tablas'): Built {
  const k = new Kit(77, 1, 3), top = 4.2, z = BRIDGE_Z, L = 40, x0 = RIVER - L / 2;
  for (const g of [-1, 1]) { k.add(RIVER + g * (L / 2 + 1), 0, z, 7, top, 12, 'c5', 8); for (let i = 0; i < 6; i++) k.add(RIVER + g * (L / 2 + 6 + i * 2.6), 0, z, 2.8, top - i * 0.68, 9, 'c4'); }
  const bay = (i: number, y: number, tip: number): void => { const x = x0 + 4 + i * 8; k.add(x, top - 0.6 + y, z + tip, 8, 0.7, 9, 'm2'); k.add(x, top + 0.1 + y, z + tip, 7.6, 0.12, 7.2, '#3b3a37'); for (const s of [-1, 1]) { const zz = z + tip + s * 4.6; k.add(x, top + y, zz, 8, 0.6, 0.6, '#8d3f28'); k.add(x, top + 6.4 + y, zz, 8, 0.7, 0.7, '#8d3f28'); k.add(x - 3.8, top + y, zz, 0.7, 6.6, 0.7, '#7a3522'); for (let j = 0; j < 6; j++) k.add(x - 3 + j * 1.2, top + 0.7 + j * 0.95 + y, zz, 1.3, 1, 0.45, '#8d3f28'); } k.add(x, top + 6.8 + y, z + tip, 0.6, 0.5, 9.6, '#7a3522'); };
  for (let i = 0; i < 5; i++) if (how === 'bien' || i === 0 || i === 4) bay(i, 0, 0);
  if (how !== 'bien') { bay(1, -3.6, 1.4); bay(3, -4, -1.8); for (let i = 0; i < 9; i++) k.add(RIVER + k.rr(-13, 13), -0.4, z + k.rr(-9, 9), k.rr(1, 5), k.rr(0.7, 2), k.rr(0.5, 1.6), k.el(['#7a3522', '#8d3f28', 'm2'])); }
  if (how === 'tablas') for (let i = 0; i < 13; i++) { k.add(RIVER - 18 + i * 3, 0, z + 14, 2.6, 0.9, 7, '#6b4c2e'); k.add(RIVER - 18 + i * 3, 0.9, z + 14, 2.8, 0.25, 5.4, '#8a6a42'); }
  if (how === 'bien') for (const s of [-1, 1]) for (const g of [-14, 0, 14]) { k.add(RIVER + g, top + 7, z + s * 4.6, 0.8, 0.8, 0.8, 'l0', 3); }
  return k.out;
}
/** Las torres que le llevan la luz a la fábrica de blindados de Ferralia. */
export function towers(down: boolean): Built {
  const k = new Kit(9, 1, 3); for (let i = 0; i < 4; i++) {
    const x = TOWERS.x + i * 62, z = TOWERS.z; if (down && i < 2) { for (let j = 0; j < 9; j++) k.add(x + j * 2.7, 0.2 + (j % 3) * 0.4, z + j * 0.8, 2.9, 0.6, 3 - j * 0.28, 'm3'); k.add(x + 17, 0.4, z + 5, 1, 1.2, 13, 'm4'); k.add(x, 0, z, 4.6, 1, 4.6, 'c4'); continue; }
    k.add(x, 0, z, 5.4, 0.8, 5.4, 'c4'); for (let j = 0; j < 9; j++) { const r = 2.3 - j * 0.21; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) k.add(x + a * r, j * 2.8, z + b * r, 0.42, 2.9, 0.42, 'm4'); k.add(x, j * 2.8 + 2.6, z, r * 2, 0.26, r * 2, 'm3'); }
    for (const y of [18, 22]) { k.add(x, y, z, 0.7, 0.6, 15 - (y - 18), 'm4'); for (const s of [-1, 1]) k.add(x, y - 1.4, z + s * (6.6 - (y - 18) / 2), 0.4, 1.5, 0.4, '#8fc3d6'); } k.add(x, 25, z, 0.7, 0.7, 0.7, 'l1', 3);
    if (i < 3 && !(down && i < 2)) for (const s of [-1, 1]) for (let j = 0; j < 12; j++) { const f = (j + 0.5) / 12; k.add(x + f * 62, 16.4 - Math.sin(f * Math.PI) * 3, z + s * 6.6, 5.3, 0.14, 0.14, '#1b1d1f'); }
  }
  return k.out;
}
/** El campamento de Ferralia, al otro lado del río. */
export function camp(): Built {
  const k = new Kit(23, 1, 2), red = '#8d3020'; for (let i = 0; i < 14; i++) { const x = 318 + (i % 5) * 17, z = [-34, 42, 62][Math.floor(i / 5)]! + k.rr(-2, 2); k.add(x, 0, z, 8, 2.4, 6, i % 3 ? '#5b4a36' : red); k.add(x, 2.4, z, 6, 1.1, 6.4, i % 3 ? '#5b4a36' : red); k.add(x, 3.5, z, 3.4, 0.9, 6.8, i % 3 ? '#6b583f' : red); k.add(x, 0, z + 3.05, 1.6, 1.9, 0.12, 'm0'); }
  for (let i = 0; i < 34; i++) k.add(312 + k.rr(0, 78), 0, k.rr(-22, -14) + (i % 2) * 44, 1.5, 1.4, 1.5, k.el(['#6b4c2e', '#7a5835', '#4e5a4a'])); for (const x of [308, 398]) { k.add(x, 0, 30, 0.35, 12, 0.35, 'm4'); k.add(x + 2.4, 9.4, 30, 4.6, 2.6, 0.2, red); }
  return k.out;
}

// ---------- caminos ----------
export type Path = { pts: [number, number][]; /** Hasta qué metro va por calles de la ciudad. */ street: number; len: number };
const measure = (pts: [number, number][], street: number): Path => { let len = 0, st = 0; for (let i = 1; i < pts.length; i++) { len += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]); if (i <= street) st = len; } return { pts, street: st, len }; };
export function along(p: Path, d: number): { x: number; z: number; a: number } {
  let left = Math.max(0, Math.min(p.len, d)); for (let i = 1; i < p.pts.length; i++) { const [x0, z0] = p.pts[i - 1]!, [x1, z1] = p.pts[i]!, l = Math.hypot(x1 - x0, z1 - z0); if (left <= l || i === p.pts.length - 1) { const k = l ? Math.min(1, left / l) : 0; return { x: x0 + (x1 - x0) * k, z: z0 + (z1 - z0) * k, a: Math.atan2(z1 - z0, x1 - x0) }; } left -= l; }
  return { x: p.pts[0]![0], z: p.pts[0]![1], a: 0 };
}
/** Por qué calles se sale del cuartel: las esquinas unidas por lotes construidos. */
export function streets(s: Stage): { out: Path; busy: Path; /** Por dónde llega cada quien a inscribirse: de su casa al patio. */ joins: Path[] } {
  const N = SIDE + 1, on = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < SIDE && y < SIDE && s.city.lots[y * SIDE + x]! > 0, X = (i: number): number => (i - MID - 0.5) * P;
  const walk = (from: number, weight: (x: number, y: number) => number, tx = X0, tz = BRIDGE_Z): number[] => {
    const cost = new Map<number, number>([[from, 0]]), prev = new Map<number, number>(), open = new Set([from]); while (open.size) { let u = -1; for (const o of open) if (u < 0 || cost.get(o)! < cost.get(u)!) u = o; open.delete(u); const x = u % N, y = Math.floor(u / N);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= N || b >= N) continue; const lo: [number, number][] = dx ? [[Math.min(x, a), y - 1], [Math.min(x, a), y]] : [[x - 1, Math.min(y, b)], [x, Math.min(y, b)]]; if (!lo.some(([p, q]) => on(p, q))) continue; const c = cost.get(u)! + weight(a, b), v = b * N + a; if (c < (cost.get(v) ?? 1e9)) { cost.set(v, c); prev.set(v, u); open.add(v); } } }
    let end = from, low = 1e9; for (const v of cost.keys()) { const d = Math.hypot(X(v % N) - tx, X(Math.floor(v / N)) - tz) + cost.get(v)! * 0.01; if (d < low) { low = d; end = v; } } const out = [end]; while (prev.has(out[0]!)) out.unshift(prev.get(out[0]!)!); return out;
  };
  const l = s.depot.lot, start = (yOf(l) + 1) * N + xOf(l) + 1, nodes = walk(start, () => 1).map((v): [number, number] => [X(v % N) + 0, X(Math.floor(v / N))]), [bx, bz] = lotAt(l), pts: [number, number][] = [[bx + 6, bz + 14], ...nodes, [X0 - 14, nodes.at(-1)![1]], [X0 - 14, BRIDGE_Z]];
  const homes = s.city.buildings.filter((b) => kind(b.kind).family === 'homes').slice(0, 9), joins = homes.map((b) => { const n = walk((yOf(b.lot) + 1) * N + xOf(b.lot) + 1, () => 1, YARD.x - 30, YARD.z).map((v): [number, number] => [X(v % N), X(Math.floor(v / N))]); return measure([...n, [YARD.x - 30, YARD.z - 27], [YARD.x - 30, YARD.z]], n.length); });
  return { out: measure(pts, nodes.length), busy: measure(nodes, nodes.length), joins };
}
/** Por dónde van los camiones hasta una zona: la ciudad entera y después el campo. */
export const haul = (home: Path, z: Zone, line: readonly number[]): Path => measure([...home.pts.slice(0, -1), [X0 - 14, ZONE_Z[z]], [xAt(line[z]!) - 22, ZONE_Z[z]]], home.pts.length - 2);
/** Adónde llega cada orden, en el suelo. */
export function spot(s: Stage, to: Place, line: readonly number[]): [number, number] {
  if (to === 'casa') return [YARD.x + 26, YARD.z]; if (to === 'puente') return [RIVER - 27, BRIDGE_Z + 13]; if (to === 'torres') return [TOWERS.x + 5, TOWERS.z + 7]; if (to === 'planta') { const [x, z] = lotAt(s.plant.lot); return [x + 13, z + 13]; }
  return [xAt(line[to]!) - 15, ZONE_Z[to]];
}
export function route(s: Stage, from: Place, to: Place, line: readonly number[]): Path {
  const a = spot(s, from, line), b = spot(s, to, line), town = (p: Place): boolean => p === 'casa' || p === 'planta';
  if (town(from) && town(to)) return measure([a, [a[0], b[1]], b], 9);
  if (town(from)) return measure([a, [X0 - 14, a[1]], [X0 - 14, b[1]], b], 0);
  if (town(to)) { const back = route(s, to, from, line).pts.slice().reverse(); return measure(back, 0); }
  return measure([a, [Math.min(a[0], b[0]) - 14, a[1]], [Math.min(a[0], b[0]) - 14, b[1]], b], 0);
}
