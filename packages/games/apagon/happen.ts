// APAGÓN: las piezas con que se escriben los sucesos.
import { kind } from './catalog.ts';
import { clamp, roll } from './rng.ts';
import { BLOCS, TICKS, type Bloc, type City, type World } from './world.ts';

/** Si se puede escoger: null, o por qué no. Con `n` es un precio, y la pantalla lo dice siempre. */
export type Gate = ((w: World, c: City) => string | null) & { n?: number };
export interface Choice { label: string; hint: string; can?: Gate; go: (w: World, c: City) => string }
export interface Happening {
  id: string; tag: string; title: string; body: (w: World, c: City) => string;
  /** Peso en el sorteo; 0 si no viene al caso. */
  when: (w: World, c: City) => number;
  /** Meses hasta que pueda repetirse. */
  rest: number;
  choices: readonly Choice[];
  /** Si es una carta, qué ciudad la manda. */
  by?: (w: World, c: City) => City | undefined;
}
export const has = (c: City, id: string): boolean => c.buildings.some((b) => b.kind === id && b.work === 0);
export const count = (c: City, id: string): number => c.buildings.filter((b) => b.kind === id && b.work === 0).length;
export const cash = (c: City, n: number): number => Math.round(n * [0, 1, 2.6, 6, 13][c.era]!);
export const need = (n: number): Gate => Object.assign((_w: World, c: City): string | null => (c.money >= cash(c, n) ? null : `Te faltan ${String(Math.ceil(cash(c, n) - c.money))}`), { n });
export const lift = (c: City, b: Bloc | 'todos', v: number): void => { for (const x of BLOCS) if (b === 'todos' || x === b) c.blocs[x] = clamp(c.blocs[x] + v, 0, 100); };
export const hurtOne = (w: World, c: City, ids: string[], months: number): string => {
  const list = c.buildings.filter((b) => ids.includes(b.kind) && b.work === 0 && !b.hurt);
  const b = list[Math.floor(roll(w.rng) * list.length)];
  if (b) b.hurt = months * TICKS;
  return b ? kind(b.kind).name : '';
};
export const favor = (w: World, id: 'boreas' | 'austral', c: City, v: number): void => { const p = w.powers.find((x) => x.id === id), o = w.powers.find((x) => x.id !== id); if (p) p.favor[c.id] = clamp((p.favor[c.id] ?? 0) + v, -100, 100); if (o && v > 0) o.favor[c.id] = clamp((o.favor[c.id] ?? 0) - v * 0.6, -100, 100); };
