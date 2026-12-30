// APAGÓN: la red eléctrica. Una planta descuidada o muy cargada se dispara, y las que quedan tienen que aguantar lo suyo.
// Es lo que pasa en una red de verdad: sin margen, una falla pequeña se lleva a las demás.
import { kind } from './catalog.ts';
import { clamp, roll } from './rng.ts';
import { TICKS, monthOf, tell, type Building, type City, type World } from './world.ts';

/** Desde esta carga la red empieza a ser peligrosa. */
export const LOAD_LIMIT = 0.9;
/** Los primeros meses no falla nada: primero hay que aprender. */
export const CALM_MONTHS = 14;
const LOW = 0.92;
const EASE = { aprendiz: 0.5, normal: 1, dificil: 1.15, brutal: 1.3 } as const;

const plantsOf = (c: City): Building[] => c.buildings.filter((b) => (b.work === 0 || b.next) && !b.idle && !b.hurt && (kind(b.kind).gives?.energy ?? 0) > 0);
const output = (b: Building): number => (kind(b.kind).gives?.energy ?? 0) * b.eff;

/** Qué tan llena va la red, de 0 a más de 1. */
export const loadOf = (c: City): number => { const e = c.rep.flow.energy; return e.need <= 0 ? 0 : e.need / Math.max(0.5, e.made); };
/** Probabilidad de que esa planta falle este mes. */
export function riskOf(c: City, b: Building): number {
  const over = Math.max(0, Math.min(loadOf(c), 1.15) - LOAD_LIMIT);
  return 0.006 + 0.1 * b.wear ** 2 + over * 0.3;
}
/** Qué parte de lo que la ciudad gasta quedaría cubierta si se cae la planta más grande. */
export function spareOf(c: City): number {
  const e = c.rep.flow.energy, all = plantsOf(c); if (!all.length || e.need <= 0) return 1;
  return (e.made - Math.max(...all.map(output)) + c.charge) / e.need;
}

/** Una vez al mes: ¿falló algo? Devuelve cuántas plantas cayeron. */
export function stepGrid(w: World, c: City): number {
  if (monthOf(w) < CALM_MONTHS || c.dead) return 0;
  const all = plantsOf(c).sort((a, b) => output(b) - output(a)), need = c.rep.flow.energy.need; if (!all.length) return 0;
  const ease = c.human ? EASE[w.difficulty] : 1, load = loadOf(c), first = all.find((b) => roll(w.rng) < riskOf(c, b) * ease); if (!first) return 0;
  const down = [first]; let left = c.rep.flow.energy.made - output(first), cover = c.charge; first.hurt = TICKS + Math.round(roll(w.rng) * TICKS);
  const why = first.wear > 0.35 ? 'Le faltaba mantenimiento' : load > LOAD_LIMIT ? `La red iba al ${String(Math.round(load * 100))} % de su carga` : 'Un rayo, una válvula, mala suerte';
  // Lo que queda carga con todo. Las baterías dan tiempo; si no alcanza, sigue otra.
  for (const b of all.slice(1)) {
    const holds = (left + cover) / Math.max(1, need); if (holds >= LOW || down.length > 3) break;
    if (roll(w.rng) < clamp((LOW - holds) * 1.8, 0, 0.8)) { down.push(b); left -= output(b); b.hurt = TICKS; cover *= 0.5; }
  }
  const name = kind(first.kind).name;
  if (c.human) {
    if (down.length > 1) tell(w, 'grave', `Cascada: cayeron ${String(down.length)} plantas`, `Empezó en ${name}. ${why}, y las demás no aguantaron la carga.`, c.id);
    else tell(w, 'grave', `Se disparó ${name}`, `${why}. Queda por fuera uno o dos meses; repararla la adelanta.`, c.id);
  } else if (down.length > 1) tell(w, 'rival', `Apagón en ${c.name}`, `Cayeron ${String(down.length)} plantas una detrás de otra.`, c.id);
  return down.length;
}
