// APAGÓN: las ciudades del tutorial. Cada capítulo arranca con la misma ciudad un poco más grande, siempre igual para todo el mundo.
import { busy, crews, eraNeeds } from './actions.ts';
import { think } from './rivals.ts';
import { TICKS, makeWorld, type City, type World } from './world.ts';

/** Con esta semilla las cuatro crecen a buen paso: Industria a los dos años y medio, Concreto antes de los cuatro. */
const SEED = 7, MOST = 90;
export const LESSONS = 5;
/** Hasta dónde se deja crecer la ciudad antes de empezar cada capítulo. */
const READY: ((w: World, c: City) => boolean)[] = [
  () => true,
  (_w, c) => c.era === 1 && (c.eraWork > 0 || eraNeeds(c).every((n) => n.ok)),
  (_w, c) => c.era === 2 && !c.needsDoctrine,
  (w) => w.cities.every((o) => o.era >= 2),
  (_w, c) => c.era === 3 && !c.needsDoctrine,
];
/** Mientras se aprende no pasa nada que no haya puesto el tutorial, y la ciudad no se puede perder. */
export function calmLesson(w: World): void {
  const c = w.cities[0]!; w.over = null; w.nextEvent = 1e9; w.sieges = w.sieges.filter((s) => s.to !== 0);
  c.fear = 0; c.bailouts = 0; c.money = Math.max(c.money, 80 * c.era); for (const b of Object.keys(c.blocs) as (keyof City['blocs'])[]) c.blocs[b] = Math.max(c.blocs[b], 40);
}
/** Arma la ciudad de un capítulo, de 1 a 5. Va soltando el control cada mes para que la pantalla no se congele. */
export function* growLesson(n: number, step: (w: World) => void, name = 'Vela'): Generator<World, World> {
  const w = makeWorld({ seed: SEED, name, difficulty: 'aprendiz' }), c = w.cities[0]!, ready = READY[n - 1] ?? READY[0]!; w.lesson = n; step(w);
  for (let i = 0; i < MOST * TICKS && !ready(w, c); i++) {
    think(w, c, 0.9); step(w); w.pending = null; w.clashes = []; for (const o of w.cities) delete o.lost; w.over = null; w.nextEvent = 1e9; w.sieges = []; if (i % TICKS === 0) yield w;
  }
  // El primero empieza de cero: la clase de ciudad se escoge al llegar a Industria.
  if (n < 3) { c.needsDoctrine = null; c.eraWork = 0; }
  w.news = []; w.seen = []; w.pacts = []; w.doneEvents = {}; return w;
}
/** Deja con qué hacer una obra: dinero, material y una cuadrilla libre. */
export function fundLesson(c: City, money: number, mat: number): void {
  c.money = Math.max(c.money, money * 1.6 + 80 * c.era); c.stock.material = Math.max(c.stock.material, mat * 1.2 + 20);
  while (busy(c) >= crews(c)) { const b = c.buildings.filter((q) => q.work > 0).sort((p, q) => p.work - q.work)[0]; if (!b) return; if (b.next) { b.kind = b.next; b.next = null; } b.work = 0; }
}
