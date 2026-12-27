// DAKART: los vidrios se rompen. No se guarda nada aparte: las grietas salen de las abolladuras del carro
// (race.ts), que ya viajan en línea, se guardan entre etapas y se borran al reparar.

import type { Cabin } from './car-kit.ts';

type P = [number, number, number];
/** Grietas que caben por carro: lugar en el carro y qué tan roto está (0 a 1). */
export const CRACKS = 4;

const mid = (a: number, b: number, t: number): number => a + (b - a) * t;
const hold = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

/** El punto del vidrio más cercano a un golpe. 0 parabrisas, 1 el de atrás, 2 los de los lados. */
function onPane(c: Cabin, drop: number, pane: number, x: number, y: number, z: number): P {
  // Un golpe en la trompa retuerce el marco: la grieta nace en el tercio de abajo, no en el puro borde.
  const t = hold((y - drop - c.belt) / (c.roof - c.belt), pane ? 0.12 : 0.24 + 0.16 * Math.abs(Math.sin(x * 31)), 0.88), w = mid(c.wide, c.top, t), h = drop + mid(c.belt, c.roof, t);
  if (pane === 2) return [Math.sign(x) * w, h, hold(z, mid(c.back, c.rearTop, t) + 0.2, mid(c.front, c.frontTop, t) - 0.2)];
  return [hold(x, -w * 0.8, w * 0.8), h, pane ? mid(c.back, c.rearTop, t) : mid(c.front, c.frontTop, t)];
}
/** Cuánto le llega al vidrio: la lata se come el golpe con la distancia. */
const reach = (deep: number, far: number): number => hold((deep * 1.6 - 0.1 - far * 0.09) / 0.42, 0, 1);

/** Las grietas de un carro, las peores primero, en `out` (x, y, z, fuerza). Devuelve cuánto vidrio roto lleva en total. */
export function cracks(c: Cabin | undefined, drop: number, dents: Float32Array, out: Float32Array, only = -1): number {
  out.fill(0);
  if (!c) return 0;
  let sum = 0;
  for (let k = 0; k < dents.length; k += 4) {
    const deep = dents[k + 3]!;
    if (deep < 0.07) continue;
    const x = dents[k]!, y = dents[k + 1]!, z = dents[k + 2]!, long = mid(c.back, c.front, 0.5);
    for (let pane = 0; pane < 3; pane++) {
      if (only >= 0 && pane !== only) continue;
      // Cada golpe rompe lo que tiene enfrente: el de adelante no llega al vidrio de atrás.
      if (pane === 0 ? z < c.frontTop : pane === 1 ? z > c.rearTop : Math.abs(x) < c.wide * 0.7 || Math.abs(z - long) > (c.front - c.back) * 0.75) continue;
      const p = onPane(c, drop, pane, x, y, z), s = reach(deep, Math.hypot(p[0] - x, p[1] - y, p[2] - z));
      if (s <= 0) continue;
      sum += s;
      let at = 0;
      while (at < CRACKS && out[at * 4 + 3]! >= s) at++;
      if (at === CRACKS) continue;
      out.copyWithin(at * 4 + 4, at * 4, CRACKS * 4 - 4);
      out[at * 4] = p[0]; out[at * 4 + 1] = p[1]; out[at * 4 + 2] = p[2]; out[at * 4 + 3] = s;
    }
  }
  return sum;
}

/** El parabrisas visto desde adentro: sus cuatro esquinas (abajo derecha, abajo izquierda, arriba derecha, arriba izquierda). */
export function windshield(c: Cabin, drop: number): [P, P, P, P] {
  return [[c.wide, c.belt + drop, c.front], [-c.wide, c.belt + drop, c.front], [c.top, c.roof + drop, c.frontTop], [-c.top, c.roof + drop, c.frontTop]];
}
