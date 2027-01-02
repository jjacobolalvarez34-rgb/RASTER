// DAKART: arma cada carro: carrocería, ruedas y lo que se ve desde adentro. Las formas están en car-designs.ts y las
// piezas en car-kit.ts.

import { CARS } from '../../../../packages/games/derrape/cars.ts';
import { rideHeight } from '../../../../packages/games/derrape/physics.ts';
import type { Tire } from '../../../../packages/games/derrape/setup.ts';
import { lampsOf, type Lamp } from './lamps.ts';
import { cabin, CHROME, DARK, hull, PAINT, PAINT2, roofOf, RUBBER, spoiler, STEEL, type Built } from './car-kit.ts';
import { DESIGNS, PIPES, RIMS } from './car-designs.ts';
import { hollow } from './cockpit.ts';
import type { MeshData, V3 } from './gl.ts';
import { hex, type Mat3, Shape } from './mesh.ts';

export interface CarModel {
  body: MeshData;
  /** Faros y luces de atrás, desde el centro del carro. */
  lamps: Lamp[];
  front: V3[];
  rear: V3[];
  pipes: V3[];
  /** Centro de cada rueda sin carga (x, z) y su radio. */
  hubs: [number, number][];
}
/** Pintura y segundo color. 0 es el jugador. */
export const PAINTS: [V3, V3][] = ([
  ['#e8e8ea', '#e0203e'], ['#1f7be0', '#f2f2f2'], ['#f2b01e', '#14141a'], ['#6f7f4a', '#d9cfb4'], ['#d8482a', '#f0e2c0'], ['#4a4642', '#b0301c'], ['#5a3a28', '#c08a3c'], ['#17a27a', '#f4f0e0'],
  ['#8a2be2', '#ffe14a'], ['#101014', '#00d48a'], ['#ff5a1f', '#1a1a20'], ['#c9d2da', '#2450d8'],
] as const).map(([a, b]) => [hex(a), hex(b)]);

/** La llanta con su rin. Cada tipo tiene su dibujo; la mixta es la que trae el carro. */
/** Qué tan borrosa se ve una llanta según lo rápido que gira (radianes por segundo): 0 nítida, 1 los radios corridos, 2 un solo disco. Nítida y rápida parece quieta, o que gira al revés. */
export const smearOf = (spin: number): 0 | 1 | 2 => (Math.abs(spin) < 15 ? 0 : Math.abs(spin) < 42 ? 1 : 2);
/** La borrosa gira más despacio que la de verdad: así el ojo alcanza a seguirle los visos. */
export const SLUR = [1, 0.3, 0.2] as const;
/** `smear`: la misma llanta vista en movimiento. */
export function wheelModel(id: string, tire: Tire = 'mixta', size = 0, smear: 0 | 1 | 2 = 0): MeshData {
  const spec = CARS.find((c) => c.id === id) ?? CARS[0]!, s = new Shape(), r = spec.wheel * (1 + 0.07 * size), w = (DESIGNS[spec.id]!.tire ?? 0.24) * (1 + 0.06 * size), [rim, spokes, wide, lock] = RIMS[spec.id]!;
  const rough = tire === 'tierra' || (tire === 'mixta' && ['mula', 'sapo', 'toro', 'tapir', 'buitre', 'mamut', 'condor', 'iguana'].includes(spec.id)), face = tire === 'barro' ? 0.925 : rough ? 0.955 : tire === 'nieve' ? 0.975 : 1;
  s.with({ r: [0, 0, Math.PI / 2] }, () => {
    // Llanta con costado redondeado; las de monte, con tacos.
    s.use(RUBBER).lathe([[r * 0.62, -w * 0.4], [r * 0.7, -w * 0.49], [r * 0.84, -w * 0.5], [r * Math.min(face, 0.95), -w * 0.43], [r * face, -w * 0.32], [r * face, w * 0.32], [r * Math.min(face, 0.95), w * 0.43], [r * 0.84, w * 0.5], [r * 0.7, w * 0.49], [r * 0.62, w * 0.4]], 30);
    const n = tire === 'barro' ? 15 : rough ? 20 : 30;
    // Girando, los tacos son una banda pareja.
    if (smear && tire !== 'calle') s.lathe([[r * 0.9, -w * 0.46], [r * 0.985, -w * 0.4], [r * 0.985, w * 0.4], [r * 0.9, w * 0.46]], 30);
    if (!smear && tire !== 'calle') for (let i = 0; i < n; i++) for (const k of [-1, 1]) {
      const a = (i / n) * Math.PI * 2 + (k > 0 ? Math.PI / n : 0);
      s.with({ r: [0, a, 0] }, () => {
        // Barro: tacos altos y separados, en espina, que se asoman por el costado. Nieve: tacos finos con clavos.
        if (tire === 'barro') s.with({ t: [0, k * w * 0.26, r * 0.955], r: [0, 0, k * 0.5] }, () => s.box(r * 0.13, w * 0.52, r * 0.11, 0, 0, 0));
        else if (tire === 'nieve') { s.box(r * 0.1, w * 0.4, r * 0.05, 0, k * w * 0.23, r * 0.98); if (i % 2) s.use(CHROME).box(r * 0.03, w * 0.05, r * 0.04, 0, k * w * 0.3, r * 1.005); s.use(RUBBER); }
        else if (rough) s.box(r * 0.17, w * 0.42, r * 0.09, 0, k * w * 0.25, r * 0.965);
        else s.box(r * 0.11, w * 0.34, r * 0.022, 0, k * w * 0.22, r * 0.998);
      });
    }
    // Las de asfalto son lisas: se reconocen por la raya del costado.
    if (tire === 'calle') for (const k of [-1, 1]) s.use(PAINT2).lathe([[r * 0.86, k * w * 0.503], [r * 0.8, k * w * 0.508]], 30);
    for (const k of [-1, 1]) {
      // Aro con borde, radios, tuercas y tapa.
      s.use(rim).lathe([[r * 0.65, k * w * 0.4], [r * 0.64, k * w * 0.46], [r * 0.6, k * w * 0.46], [r * 0.57, k * w * 0.38], [r * 0.56, k * w * 0.05]], 28);
      if (!smear) for (let i = 0; i < spokes; i++) s.with({ r: [0, (i / spokes) * Math.PI * 2, 0] }, () => s.box(r * wide, w * 0.1, r * 0.48, 0, k * w * 0.32, r * 0.34));
      else {
        // Cada anillo lleva el color del radio en la parte que alcanza a tapar; lo demás es la sombra de adentro.
        const tone = (q: number, more = 1): Mat3 => { const part = Math.min(0.94, (spokes * wide) / (Math.PI * 2 * q)) * more; return { ...rim, color: rim.color.map((v) => 0.012 + v * part * 0.8) as V3, metal: (rim.metal ?? 0) * 0.5, rough: 0.55 }; };
        for (let q = 0; q < 6; q++) { const a = 0.17 + q * 0.072; s.use(tone(a + 0.036)).lathe([[r * a, k * w * 0.35], [r * (a + 0.073), k * w * 0.345]], 30); }
        const arms = smear === 1 ? spokes : 3, fat = smear === 1 ? wide * 1.5 : 0.34;
        for (let i = 0; i < arms; i++) for (const q of [0.25, 0.37, 0.49]) s.use(tone(q, smear === 1 ? 1.45 : 1.16)).with({ r: [0, (i / arms) * Math.PI * 2, 0] }, () => s.box(r * fat * (0.7 + q), w * 0.02, r * 0.12, 0, k * w * 0.35, r * q));
        s.use(rim);
      }
      s.lathe([[0.001, k * w * 0.4], [r * 0.14, k * w * 0.4], [r * 0.2, k * w * 0.35], [r * 0.2, k * w * 0.2]], 14);
      s.use(CHROME);
      if (smear) s.lathe([[r * 0.13, k * w * 0.405], [r * 0.175, k * w * 0.405]], 20);
      else for (let i = 0; i < 5; i++) { const a = ((i + 0.5) / 5) * Math.PI * 2; s.with({ t: [Math.sin(a) * r * 0.15, k * w * 0.4, Math.cos(a) * r * 0.15] }, () => s.lathe([[r * 0.026, 0], [r * 0.026, k * 0.012], [0.001, k * 0.014]], 6)); }
      if (lock) {
        s.use(STEEL).lathe([[r * 0.69, k * w * 0.47], [r * 0.68, k * w * 0.5], [r * 0.6, k * w * 0.5], [r * 0.59, k * w * 0.46]], 28);
        if (!smear) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; s.use(CHROME).box(r * 0.035, w * 0.03, r * 0.035, Math.sin(a) * r * 0.645, k * w * 0.51, Math.cos(a) * r * 0.645); }
      }
      s.use(PAINT2).lathe([[r * 0.09, k * w * 0.405], [0.001, k * w * 0.42]], 10);
    }
    // Disco de freno.
    s.use(STEEL).lathe([[r * 0.5, w * 0.1], [r * 0.5, w * 0.14], [r * 0.2, w * 0.14]], 24).lathe([[r * 0.5, -w * 0.1], [r * 0.5, -w * 0.14], [r * 0.2, -w * 0.14]], 24);
    s.use(DARK).lathe([[r * 0.55, 0], [0.001, 0]], 20);
  });
  return s.done(34);
}

/** La carrocería vista desde adentro: sin vidrios, sin quien maneja y sin la tapa de la cabina. */
export function openBody(id: string, wing?: number): MeshData {
  const spec = CARS.find((c) => c.id === id) ?? CARS[0]!, d = DESIGNS[spec.id]!, s = new Shape(), drop = -rideHeight(spec), c = hollow(spec.id);
  s.shade = (_x, y) => Math.min(1, 0.35 + Math.max(0, y - drop * 0.8) * 1.1);
  s.with({ t: [0, drop, 0] }, () => {
    const built = hull(s, spec, d), keep: number[] = [];
    for (let t = 0; t < s.tri.length; t += 3) {
      const inside = [0, 1, 2].every((k) => { const v = s.tri[t + k]! * 3; return Math.abs(s.p[v]!) < c.wide * 0.97 && s.p[v + 1]! > c.belt + drop - 0.4 && s.p[v + 2]! > c.back && s.p[v + 2]! < c.front; });
      if (!inside) keep.push(s.tri[t]!, s.tri[t + 1]!, s.tri[t + 2]!);
    }
    s.tri = keep;
    if (d.cabin) roofOf(s, d.cabin, d.roof ?? PAINT);
    spoiler(s, d, wing ?? spec.wing);
    d.extra(s, { ...built, open: true }, spec);
  });
  return s.done(34);
}

export function carModel(id: string, wing?: number): CarModel {
  const spec = CARS.find((c) => c.id === id) ?? CARS[0]!, d = DESIGNS[spec.id]!;
  const s = new Shape(), drop = -rideHeight(spec);
  // Sombra pintada: abajo y por dentro, más oscuro.
  s.shade = (_x, y) => Math.min(1, 0.35 + Math.max(0, y - drop * 0.8) * 1.1);
  let built!: Built;
  s.with({ t: [0, drop, 0] }, () => {
    built = hull(s, spec, d);
    if (d.cabin) cabin(s, d.cabin, d.roof);
    spoiler(s, d, wing ?? spec.wing);
    d.extra(s, built, spec);
  });
  const L = spec.size[2] / 2, y = drop + spec.size[1] * 0.45, x = spec.size[0] * 0.33;
  return {
    lamps: lampsOf(s), body: s.done(34), front: [[x, y, L], [-x, y, L]], rear: [[x, y, -L], [-x, y, -L]],
    pipes: (PIPES[spec.id] ?? [[0.45, 0.3, -L - 0.02]]).map(([px, py, pz]): V3 => [px, py + drop, pz]),
    hubs: [[spec.track / 2, spec.base / 2], [-spec.track / 2, spec.base / 2], [spec.track / 2, -spec.base / 2], [-spec.track / 2, -spec.base / 2]],
  };
}
