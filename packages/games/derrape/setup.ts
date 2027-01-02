// DAKART: las piezas y los ajustes del carro (D-160). Todo va en pasos enteros: 0 es de fábrica. Los ajustes generales
// mueven los dos ejes a la vez; los avanzados, cada uno por aparte. Aquí se vuelven números que usa la física.

import type { CarSpec } from './cars.ts';
import type { Surface } from './maps.ts';

export type Tire = 'mixta' | 'tierra' | 'barro' | 'nieve' | 'calle';
export interface Tune {
  tire: Tire;
  /** Tamaño de la llanta: -1, 0 o 1. */
  size: number;
  /** Alerón: 0 nada, 1 labio, 2 alto, 3 doble. -1 es el que trae el carro. */
  wing: number;
  /** Altura, resortes, amortiguadores y barras, adelante (F) y atrás (R). De -3 a 3. */
  hF: number; hR: number; sF: number; sR: number; dF: number; dR: number; bF: number; bR: number;
  /** Aire de las llantas, reparto del freno y de la fuerza (más es más adelante), caja (más es más punta) y giro del volante. */
  press: number; bias: number; split: number; gear: number; lock: number;
}
export const FACTORY: Readonly<Tune> = { tire: 'mixta', size: 0, wing: -1, hF: 0, hR: 0, sF: 0, sR: 0, dF: 0, dR: 0, bF: 0, bR: 0, press: 0, bias: 0, split: 0, gear: 0, lock: 0 };
export const LIMITS = { size: [-1, 1], wing: [-1, 3], all: [-3, 3] } as const;

/** Lo que la física lee de un carro ajustado. */
export interface Setup {
  tire: Tire;
  size: number;
  /** Agarre y arrastre de la llanta en cada piso, sobre los de una mixta. */
  grip: Partial<Record<Surface, number>>;
  drag: Partial<Record<Surface, number>>;
  /** Qué tan rápido se calienta en la lava. */
  soft: number;
  /** Resortes, amortiguadores y barras por eje, y cuánto sube cada eje sobre el promedio (m). */
  k: readonly [number, number];
  d: readonly [number, number];
  b: readonly [number, number];
  h: readonly [number, number];
  /** Parte del freno y de la fuerza que va adelante. */
  brake: number;
  front: number;
  /** Cuánto se deja ir la cola antes de que el carro la recoja (rad). */
  loose: number;
}

/** Cada llanta es mejor en lo suyo y lo paga en lo demás. */
export const TIRES: Record<Tire, { name: string; line: string; grip: Partial<Record<Surface, number>>; drag: number }> = {
  mixta: { name: 'mixtas', line: 'Sirven para todo y no brillan en nada.', grip: {}, drag: 1 },
  tierra: { name: 'de tierra', line: 'Tacos medianos: muerden grava, arena y roca. En asfalto chillan y resbalan.', grip: { grava: 1.07, arena: 1.09, roca: 1.05, sal: 1.03, pasto: 1.05, barro: 1.03, agua: 1.03, nieve: 0.97, hielo: 0.95, asfalto: 0.88, metal: 0.94 }, drag: 0.96 },
  barro: { name: 'de barro', line: 'Tacos altos que se limpian solos. Pesadas y lentas en piso duro.', grip: { barro: 1.22, pasto: 1.14, agua: 1.12, arena: 1.05, nieve: 1.05, grava: 0.98, roca: 0.96, sal: 0.95, hielo: 0.92, asfalto: 0.8, metal: 0.86 }, drag: 1.03 },
  nieve: { name: 'de nieve, con clavos', line: 'Los clavos se agarran del hielo. Fuera de lo blanco sobran.', grip: { nieve: 1.22, hielo: 1.5, pasto: 1.02, barro: 1.02, grava: 0.95, arena: 0.95, roca: 0.9, sal: 0.93, asfalto: 0.82, metal: 0.8 }, drag: 1.04 },
  calle: { name: 'de asfalto', line: 'Lisas y pegajosas. En tierra patinan.', grip: { asfalto: 1.13, metal: 1.06, sal: 1.02, roca: 0.94, grava: 0.86, arena: 0.8, pasto: 0.78, barro: 0.7, nieve: 0.7, hielo: 0.8, agua: 0.85 }, drag: 0.95 },
};
/** Lo que aprieta contra el piso y lo que frena en el aire cada alerón. */
export const WINGS = [{ name: 'sin alerón', down: 0, drag: 0 }, { name: 'labio', down: 0.2, drag: 0.008 }, { name: 'alto', down: 0.5, drag: 0.03 }, { name: 'de dos pisos', down: 1.0, drag: 0.075 }] as const;

const step = (v: number, k: number): number => k ** v;
export const wingOf = (spec: CarSpec, t: Tune): 0 | 1 | 2 | 3 => (t.wing < 0 ? spec.wing : (t.wing as 0 | 1 | 2 | 3));
export const sameTune = (a: Tune, b: Tune): boolean => (Object.keys(FACTORY) as (keyof Tune)[]).every((k) => a[k] === b[k]);
export const FRONT: Record<CarSpec['drive'], number> = { adelante: 1, '4x4': 0.45, atras: 0 };

/** El mismo carro con otras piezas y otros ajustes. De fábrica devuelve la misma ficha. */
export function tuned(spec: CarSpec, t: Tune): CarSpec {
  if (sameTune(t, FACTORY)) return spec;
  const tire = TIRES[t.tire], wing = wingOf(spec, t), a = WINGS[wing], z = WINGS[spec.wing], high = (t.hF + t.hR) / 2, grown = spec.wheel * 0.07 * t.size, grip: Setup['grip'] = {}, drag: Setup['drag'] = {};
  for (const s of ['asfalto', 'metal', 'roca', 'grava', 'sal', 'arena', 'barro', 'pasto', 'nieve', 'hielo', 'agua'] as const) {
    const hard = s === 'asfalto' || s === 'metal';
    // Con poco aire la llanta se aplasta: pisa más terreno suelto. En piso duro rinde mejor un poco inflada.
    drag[s] = tire.drag * (1 + (hard || s === 'roca' || s === 'grava' ? -0.07 : 0.05) * t.press) * (1 - 0.05 * t.size);
    grip[s] = (tire.grip[s] ?? 1) * (hard ? 1 - 0.007 * Math.abs(t.press - 1) + 0.007 : 1 - 0.013 * t.press) * (hard ? 1 - 0.015 * t.size : 1 + 0.015 * t.size);
  }
  return {
    ...spec, wheel: spec.wheel + grown, wing,
    mass: spec.mass + t.size * 14,
    cg: spec.cg + high * 0.02 + grown * 0.65,
    travel: spec.travel * (1 + 0.06 * high),
    stiff: spec.stiff * Math.sqrt((step(t.sF, 1.12) + step(t.sR, 1.12)) / 2),
    steer: spec.steer * (1 + 0.05 * t.lock),
    top: spec.top * (1 + 0.045 * t.gear) * (1 + 0.07 * t.size),
    drag: Math.max(0.2, spec.drag + a.drag - z.drag + high * 0.006),
    down: Math.max(0.02, spec.down + a.down - z.down),
    set: {
      tire: t.tire, size: t.size, grip, drag, soft: 1 - 0.1 * t.press,
      // `stiff` ya lleva el promedio; aquí queda lo que se aparta cada eje.
      k: ((q) => [step(t.sF, 1.12) / q, step(t.sR, 1.12) / q] as const)((step(t.sF, 1.12) + step(t.sR, 1.12)) / 2),
      d: [step(t.dF, 1.16), step(t.dR, 1.16)], b: [step(t.bF, 1.28), step(t.bR, 1.28)], h: [(t.hF - high) * 0.02, (t.hR - high) * 0.02],
      brake: 0.62 + 0.035 * t.bias, front: spec.drive === '4x4' ? 0.45 + 0.07 * t.split : FRONT[spec.drive],
      loose: Math.min(0.42, Math.max(0.14, 0.24 + (t.bR - t.bF) * 0.02 + (t.sR - t.sF) * 0.01 - t.bias * 0.008 - (spec.drive === '4x4' ? t.split * 0.015 : 0))),
    },
  };
}

export type Preset = 'fabrica' | 'desierto' | 'piedra' | 'barro' | 'nieve' | 'asfalto' | 'saltos' | 'derrape';
/** Ajustes listos, para quien no quiere mover nada. */
export const READY: Record<Preset, { name: string; line: string; tune: Tune }> = {
  fabrica: { name: 'De fábrica', line: 'Como sale del taller. Sirve en cualquier parte.', tune: { ...FACTORY } },
  desierto: { name: 'Desierto', line: 'Llanta de tierra más grande y con poco aire, para flotar en la arena. Suspensión blanda y algo alta.', tune: { ...FACTORY, tire: 'tierra', size: 1, hF: 1, hR: 1, sF: -1, sR: -1, press: -2 } },
  piedra: { name: 'Montaña', line: 'Alto y firme: pasa sobre las piedras sin que la panza pegue.', tune: { ...FACTORY, tire: 'tierra', size: 1, hF: 2, hR: 2, sF: 1, sR: 1, dF: 1, dR: 1, press: 0 } },
  barro: { name: 'Barro y selva', line: 'Tacos altos, poco aire y marchas cortas para no quedarse.', tune: { ...FACTORY, tire: 'barro', size: 1, hF: 1, hR: 1, press: -2, gear: -1, bF: -1, bR: -1 } },
  nieve: { name: 'Nieve y hielo', line: 'Clavos, suspensión blanda y freno más parejo, para que todo pase despacio.', tune: { ...FACTORY, tire: 'nieve', sF: -1, sR: -1, bF: -1, bR: -1, press: -2, bias: -1 } },
  asfalto: { name: 'Asfalto', line: 'Bajo, duro y con llanta lisa. Que no se salga de la vía.', tune: { ...FACTORY, tire: 'calle', hF: -2, hR: -2, sF: 2, sR: 2, dF: 2, dR: 2, bF: 1, bR: 1, press: 1, gear: 1 } },
  saltos: { name: 'Saltos', line: 'Todo el recorrido posible y amortiguadores que se tragan la caída.', tune: { ...FACTORY, tire: 'tierra', size: 1, hF: 3, hR: 3, sF: 1, sR: 1, dF: 3, dR: 3 } },
  derrape: { name: 'Derrapes', line: 'Cola suelta: más fuerza y más freno atrás, y más giro en el volante.', tune: { ...FACTORY, bF: -2, bR: 2, split: -3, bias: -2, lock: 3, gear: -1 } },
};
/** Con cuál ajuste conviene salir en cada tierra. Sale de contar los pisos del recorrido y ver qué llanta agarra más. */
export const ADVICE: Record<string, Preset> = {
  bosque: 'barro', canon: 'desierto', costa: 'fabrica', sal: 'desierto', selva: 'barro', nieve: 'nieve', refineria: 'asfalto', volcan: 'piedra', ciudad: 'asfalto',
  travesia: 'desierto', nevado: 'nieve', duna: 'desierto',
  rally1: 'desierto', rally2: 'nieve', rally3: 'desierto', rally4: 'desierto', rally5: 'desierto', rally6: 'barro', rally7: 'piedra', rally8: 'desierto', rally9: 'desierto', rally10: 'nieve', rally11: 'barro', rally12: 'barro', rally13: 'nieve', rally14: 'barro',
  arabia1: 'desierto', arabia2: 'desierto', arabia3: 'desierto', arabia4: 'piedra', arabia5: 'desierto', arabia6: 'desierto', arabia7: 'desierto', arabia8: 'desierto', arabia9: 'barro', arabia10: 'desierto',
};
/** El ajuste listo que lleva puesto, si no le han movido nada. El alerón va aparte: es de gusto. */
export const readyOf = (t: Tune): Preset | null => (Object.keys(READY) as Preset[]).find((k) => sameTune({ ...READY[k].tune, wing: t.wing }, t)) ?? null;
/** Lee un ajuste guardado y deja solo lo que vale. Entiende el de antes, que solo tenía altura y dureza. */
export function readTune(raw: unknown): Tune {
  const t = { ...FACTORY } as Tune, o = (raw ?? {}) as Record<string, unknown>;
  if (typeof o.tire === 'string' && o.tire in TIRES) t.tire = o.tire as Tire;
  for (const k of Object.keys(FACTORY) as (keyof Tune)[]) {
    if (k === 'tire') continue;
    const [lo, hi] = k === 'size' ? LIMITS.size : k === 'wing' ? LIMITS.wing : LIMITS.all, v = o[k];
    if (Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi) t[k] = v as number;
  }
  if (o.height === -1 || o.height === 1) t.hF = t.hR = o.height * 3;
  if (o.hard === -1 || o.hard === 1) { t.sF = t.sR = o.hard * 3; t.dF = t.dR = o.hard; }
  return t;
}
