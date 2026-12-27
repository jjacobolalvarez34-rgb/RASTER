// DAKART: los carros. Medidas en metros, kilos y vatios; de aquí salen el manejo y la carrocería.

import type { Setup } from './setup.ts';

export type Drive = '4x4' | 'atras' | 'adelante';
export interface CarSpec {
  id: string;
  name: string;
  line: string;
  /** Etapa del rally que lo entrega al pasarla (D-164). Sin esto, está desde el comienzo. */
  day?: number;
  /** Pista de Clásico que también lo entrega. */
  after?: string;
  mass: number;
  power: number;
  drive: Drive;
  /** Agarre de la llanta. Sobre 1 pega más que la normal. */
  grip: number;
  /** Fuera del asfalto agarra mejor (0 a 1). */
  dirt: number;
  brake: number;
  /** Distancia entre ejes, trocha y alto del centro de masa. */
  base: number;
  track: number;
  cg: number;
  wheel: number;
  /** Suspensión: recorrido (m) y dureza (rebotes por segundo). */
  travel: number;
  stiff: number;
  steer: number;
  /** Resistencia del aire y peso que gana con la velocidad. */
  drag: number;
  /** Velocidad (km/h) a la que la sexta llega al rojo: de aquí sale el largo de toda la caja. */
  top: number;
  down: number;
  /** Cuánto aguanta y cuánto daña al chocar. */
  armor: number;
  nitro: number;
  /** Turbo: cuánta fuerza suma cargado del todo y cuánto tarda en cargar (s). Los de rally lo mantienen al soltar. */
  turbo: { push: number; lag: number; hold: number };
  /** Alerón de fábrica: 0 nada, 1 labio, 2 alto, 3 de dos pisos. */
  wing: 0 | 1 | 2 | 3;
  /** Piezas y ajustes puestos en el taller. Sin esto, el carro va de fábrica. */
  set?: Setup;
  size: [number, number, number];
}

export const CARS: readonly CarSpec[] = [
  {
    id: 'colibri', name: 'Colibrí', line: 'Compacto de rally. Perdona casi todo.',
    mass: 1080, power: 205e3, drive: '4x4', grip: 1.08, dirt: 0.85, brake: 1, base: 2.5, track: 1.56, cg: 0.46, wheel: 0.33,
    travel: 0.24, stiff: 1.9, steer: 0.62, top: 232, drag: 0.52, down: 0.5, armor: 1, nitro: 1, turbo: { push: 0.34, lag: 0.75, hold: 0.6 }, wing: 2, size: [1.8, 1.4, 3.9],
  },
  {
    id: 'grillo', name: 'Grillo', line: 'Diminuto y de tracción adelante. Cabe por donde nadie cabe.', day: 2,
    mass: 720, power: 138e3, drive: 'adelante', grip: 1.17, dirt: 0.82, brake: 1.05, base: 2.1, track: 1.36, cg: 0.4, wheel: 0.29,
    travel: 0.22, stiff: 2.1, steer: 0.66, top: 208, drag: 0.42, down: 0.25, armor: 0.8, nitro: 1.1, turbo: { push: 0.18, lag: 0.45, hold: 0.2 }, wing: 0, size: [1.62, 1.36, 3.2],
  },
  {
    id: 'mula', name: 'Mula', line: 'Camioneta de raid. Se traga lo que otros esquivan.', day: 6,
    mass: 1720, power: 290e3, drive: '4x4', grip: 1.03, dirt: 1, brake: 0.95, base: 3.05, track: 1.82, cg: 0.58, wheel: 0.46,
    travel: 0.38, stiff: 1.6, steer: 0.58, top: 216, drag: 0.78, down: 0.25, armor: 1.7, nitro: 0.9, turbo: { push: 0.26, lag: 1.1, hold: 0.2 }, wing: 1, size: [2.2, 1.9, 4.75],
  },
  {
    id: 'tapir', name: 'Tapir', line: 'Campero cuadrado. No corre: llega.', day: 7, after: 'nieve',
    mass: 1560, power: 245e3, drive: '4x4', grip: 1.04, dirt: 1, brake: 0.95, base: 2.45, track: 1.62, cg: 0.6, wheel: 0.42,
    travel: 0.34, stiff: 1.6, steer: 0.62, top: 204, drag: 0.8, down: 0.1, armor: 1.9, nitro: 0.95, turbo: { push: 0.24, lag: 1, hold: 0.2 }, wing: 0, size: [1.96, 1.95, 4.1],
  },
  {
    id: 'lince', name: 'Lince', line: 'Sedán 4x4 de los noventa. Muerde en cualquier piso.', day: 9, after: 'costa',
    mass: 1180, power: 240e3, drive: '4x4', grip: 1.12, dirt: 0.88, brake: 1.05, base: 2.55, track: 1.58, cg: 0.45, wheel: 0.335,
    travel: 0.24, stiff: 2, steer: 0.62, top: 244, drag: 0.52, down: 0.7, armor: 1, nitro: 1, turbo: { push: 0.44, lag: 0.9, hold: 0.8 }, wing: 2, size: [1.82, 1.44, 4.4],
  },
  {
    id: 'avispa', name: 'Avispa', line: 'Motor atrás, cola suelta. Pica si se descuidan.', day: 8, after: 'canon',
    mass: 960, power: 250e3, drive: 'atras', grip: 1.12, dirt: 0.7, brake: 1.1, base: 2.4, track: 1.56, cg: 0.4, wheel: 0.33,
    travel: 0.2, stiff: 2.2, steer: 0.64, top: 264, drag: 0.46, down: 0.8, armor: 0.8, nitro: 1.05, turbo: { push: 0.42, lag: 1.0, hold: 0.6 }, wing: 1, size: [1.86, 1.3, 4.05],
  },
  {
    id: 'sapo', name: 'Sapo', line: 'Buggy de tubos. Salta más de lo que corre.', day: 1, after: 'sal',
    mass: 820, power: 190e3, drive: 'atras', grip: 1.04, dirt: 1, brake: 1, base: 2.6, track: 1.8, cg: 0.48, wheel: 0.42,
    travel: 0.46, stiff: 1.5, steer: 0.66, top: 230, drag: 0.6, down: 0.1, armor: 0.9, nitro: 1.1, turbo: { push: 0.2, lag: 0.6, hold: 0.1 }, wing: 0, size: [2.1, 1.6, 3.7],
  },
  {
    id: 'buitre', name: 'Buitre', line: 'Coupé de safari. Capó largo, motor grande y cola al aire.', day: 11, after: 'selva',
    mass: 1240, power: 325e3, drive: 'atras', grip: 1.1, dirt: 0.82, brake: 1, base: 2.6, track: 1.58, cg: 0.47, wheel: 0.36,
    travel: 0.3, stiff: 1.8, steer: 0.62, top: 256, drag: 0.54, down: 0.35, armor: 1.25, nitro: 1.1, turbo: { push: 0.12, lag: 0.25, hold: 0.1 }, wing: 1, size: [1.86, 1.42, 4.4],
  },
  {
    id: 'toro', name: 'Toro', line: 'Camión de rally. Los demás se quitan.', day: 12, after: 'refineria',
    mass: 2900, power: 560e3, drive: '4x4', grip: 1.08, dirt: 0.9, brake: 1, base: 3.4, track: 1.95, cg: 0.72, wheel: 0.52,
    travel: 0.34, stiff: 1.7, steer: 0.56, top: 236, drag: 1.05, down: 0.2, armor: 2.6, nitro: 0.9, turbo: { push: 0.3, lag: 1.5, hold: 0.2 }, wing: 0, size: [2.4, 2.4, 5.6],
  },
  {
    id: 'cometa', name: 'Cometa', line: 'Hecho para subir montañas. Más ala que carro.', day: 14, after: 'ciudad',
    mass: 900, power: 420e3, drive: '4x4', grip: 1.28, dirt: 0.8, brake: 1.25, base: 2.7, track: 1.68, cg: 0.34, wheel: 0.34,
    travel: 0.2, stiff: 2.4, steer: 0.6, top: 318, drag: 0.44, down: 1.8, armor: 0.9, nitro: 1.3, turbo: { push: 0.3, lag: 0.5, hold: 0.7 }, wing: 3, size: [1.98, 1.3, 4.5],
  },
  {
    id: 'iguana', name: 'Iguana', line: 'Arenero de dos puestos y tracción en las cuatro. Sube por donde mire.', day: 3,
    mass: 800, power: 158e3, drive: '4x4', grip: 1.06, dirt: 1, brake: 1, base: 2.5, track: 1.72, cg: 0.5, wheel: 0.39,
    travel: 0.5, stiff: 1.5, steer: 0.68, top: 206, drag: 0.64, down: 0.1, armor: 0.95, nitro: 1.15, turbo: { push: 0.22, lag: 0.4, hold: 0.2 }, wing: 0, size: [2.04, 1.72, 3.5],
  },
  {
    id: 'zorro', name: 'Zorro', line: 'Cuña de motor central. Bajito, liviano y de cola juguetona.', day: 4,
    mass: 960, power: 232e3, drive: 'atras', grip: 1.15, dirt: 0.74, brake: 1.12, base: 2.44, track: 1.6, cg: 0.38, wheel: 0.32,
    travel: 0.21, stiff: 2.2, steer: 0.64, top: 260, drag: 0.44, down: 0.9, armor: 0.85, nitro: 1.05, turbo: { push: 0.16, lag: 0.15, hold: 0.1 }, wing: 2, size: [1.9, 1.2, 3.95],
  },
  {
    id: 'mamut', name: 'Mamut', line: 'Todoterreno de llantas gigantes. Lo que otros rodean, lo pisa.', day: 5,
    mass: 2150, power: 385e3, drive: '4x4', grip: 1.04, dirt: 1, brake: 0.95, base: 3, track: 2.06, cg: 0.78, wheel: 0.62,
    travel: 0.52, stiff: 1.5, steer: 0.62, top: 200, drag: 0.98, down: 0.1, armor: 2.4, nitro: 0.95, turbo: { push: 0.26, lag: 1.2, hold: 0.2 }, wing: 0, size: [2.5, 2.42, 4.6],
  },
  {
    id: 'armadillo', name: 'Armadillo', line: 'Furgoneta de repartos con alma de rally. Llega antes que el pedido.', day: 10,
    mass: 1360, power: 228e3, drive: '4x4', grip: 1.1, dirt: 0.9, brake: 1, base: 2.75, track: 1.64, cg: 0.54, wheel: 0.37,
    travel: 0.28, stiff: 1.9, steer: 0.62, top: 222, drag: 0.72, down: 0.3, armor: 1.5, nitro: 1, turbo: { push: 0.34, lag: 0.8, hold: 0.4 }, wing: 1, size: [1.96, 2.06, 4.4],
  },
  {
    id: 'condor', name: 'Cóndor', line: 'Prototipo del desierto. Vuela bajo sobre lo que sea.', day: 13,
    mass: 1650, power: 345e3, drive: '4x4', grip: 1.12, dirt: 1, brake: 1.05, base: 3, track: 1.96, cg: 0.54, wheel: 0.47,
    travel: 0.42, stiff: 1.7, steer: 0.6, top: 252, drag: 0.7, down: 0.5, armor: 1.6, nitro: 1.05, turbo: { push: 0.32, lag: 0.7, hold: 0.4 }, wing: 1, size: [2.3, 1.78, 4.6],
  },
];
export const carById = (id: string): CarSpec => CARS.find((c) => c.id === id) ?? CARS[0]!;
