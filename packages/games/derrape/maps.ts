// DAKART: los nueve mapas de la historia. Cada recorrido está dibujado a mano con una lista de
// tramos ("plan"); la semilla solo cambia lo que pasa en la pista, nunca por dónde va.
//
// Tramos: s120 = recta de 120 m · l60/40 = curva a la izquierda de 60 grados y 40 m de radio ·
// r... = a la derecha · j2.2 = salto de 2,2 m de alto · g15 = salto sobre un vacío de 15 m ·
// w30 = vado (agua sobre la vía) de 30 m.

export type Surface = 'asfalto' | 'grava' | 'barro' | 'arena' | 'nieve' | 'hielo' | 'roca' | 'sal' | 'pasto' | 'metal' | 'agua';
export type HazardKind =
  | 'roca'
  | 'bola'
  | 'prensa'
  | 'cruce'
  | 'geiser'
  | 'meteoro'
  | 'pisada'
  | 'torre'
  | 'barriles'
  | 'ola';
export type PropKind =
  | 'pino'
  | 'roble'
  | 'palma'
  | 'cactus'
  | 'arbusto'
  | 'piedra'
  | 'pilar'
  | 'helecho'
  | 'tronco'
  | 'edificio'
  | 'farol'
  | 'aviso'
  | 'contenedor'
  | 'grua'
  | 'tanque'
  | 'chatarra'
  | 'hielo'
  | 'pinonevado'
  | 'colmillo'
  | 'huesos'
  | 'casa'
  | 'poste'
  | 'publico'
  | 'iglesia'
  | 'dividivi'
  | 'frailejon'
  | 'montonsal'
  | 'camello'
  | 'carpa';

/** Una clase de adorno: cada cuántos metros sale, a qué distancia del borde de la vía y qué tan grande. */
export interface Scatter {
  kind: PropKind;
  every: number;
  /** Metros desde el borde de la vía: el más cercano y el más lejano. */
  near: number;
  far: number;
  size: [number, number];
  /** Radio del choque a tamaño 1. Sin él, se atraviesa. */
  r?: number;
  /** Solo de un lado: 1 izquierda, -1 derecha. */
  side?: 1 | -1;
}

export interface MapDef {
  id: string;
  name: string;
  /** Lo que se lee al llegar. */
  place: string;
  seed: number;
  plan: string;
  /** Medio ancho de la vía. */
  half: number;
  /** Hasta dónde se puede salir, desde el centro. */
  limit: number;
  road: Surface;
  /** Cambia el piso desde una fracción del recorrido. */
  parts?: [number, Surface][];
  off: Surface;
  /** Subidas y bajadas de la vía: alto y largo de la onda. */
  hills: number;
  wave: number;
  /** Bajada total, en metros por metro. */
  fall?: number;
  /** Cuánto baches tiene la vía. */
  bumps: number;
  /** Terreno lejos de la vía: alto de las lomas, y pared que sube junto al borde. */
  land: { amp: number; size: number; wall: number; at: number; rise: number };
  /** Mar de un lado. */
  sea?: 1 | -1;
  /** Hay agua en el fondo (vados, ríos). */
  water?: boolean;
  /** De qué tierra toma las fotos y la música, si no son suyas. */
  look?: string;
  props: Scatter[];
  hazards: [HazardKind, number][];
  /** Metros entre un peligro y otro, en dificultad normal. */
  gap: number;
  /** Algo persigue a todos desde atrás. */
  chaser?: { name: string; speed: number };
  /** Vueltas de tuerca que se rompen en la vía (cajas, llantas, conos) por kilómetro. */
  junk: number;
}

export const MAPS: readonly MapDef[] = [
  {
    id: 'bosque',
    name: 'Bosque mojado',
    place: 'Kilómetro 0. Llueve hace tres días.',
    seed: 11,
    plan:
      's170 r35/90 s60 l50/70 s40 r70/45 s70 j1.4 l80/38 s50 r60/55 l45/60 s110 j1.8 r85/30 s60 l95/34 s70 r40/80 s50 w26 l60/50 s60 r110/28 s70 l70/42 j1.6 r50/70 l60/60 s90 r45/50 l100/32 s80 r65/55 s60 j2 l40/90 s150',
    half: 4.8,
    limit: 17,
    road: 'barro',
    parts: [
      [0.32, 'grava'],
      [0.62, 'barro'],
    ],
    off: 'pasto',
    hills: 7,
    wave: 230,
    bumps: 0.035,
    land: { amp: 16, size: 160, wall: 5, at: 12, rise: 26 },
    water: true,
    props: [
      { kind: 'pino', every: 5, near: 3.4, far: 60, size: [0.8, 1.5], r: 0.45 },
      { kind: 'roble', every: 16, near: 4.5, far: 40, size: [0.8, 1.3], r: 0.6 },
      { kind: 'helecho', every: 5, near: 0.6, far: 16, size: [0.7, 1.4] },
      { kind: 'tronco', every: 60, near: 3, far: 12, size: [0.8, 1.2], r: 0.6 },
      { kind: 'piedra', every: 30, near: 3, far: 22, size: [0.5, 1.4], r: 0.9 },
      { kind: 'publico', every: 90, near: 3.5, far: 7, size: [1, 1] },
    ],
    hazards: [
      ['torre', 3],
      ['roca', 2],
      ['barriles', 2],
    ],
    gap: 210,
    junk: 5,
  },
  {
    id: 'canon',
    name: 'Garganta roja',
    place: 'La piedra guarda el calor. También los derrumbes.',
    seed: 23,
    plan:
      's150 l40/80 s90 g13 r60/60 s60 l90/36 s80 j2 r75/45 s40 l50/70 s100 g15 r100/32 s70 l65/50 s50 r45/80 j2.4 l110/30 s80 r80/40 s60 l35/110 s80 g16 r55/60 l70/50 s70 j2 r90/34 s60 l60/70 s170',
    half: 5.4,
    limit: 14,
    road: 'grava',
    parts: [[0.55, 'roca']],
    off: 'roca',
    hills: 9,
    wave: 260,
    bumps: 0.04,
    land: { amp: 14, size: 120, wall: 34, at: 9, rise: 12 },
    props: [
      { kind: 'piedra', every: 11, near: 2.8, far: 9, size: [0.6, 1.8], r: 0.9 },
      { kind: 'pilar', every: 34, near: 8, far: 70, size: [0.7, 1.8], r: 3 },
      { kind: 'arbusto', every: 9, near: 1, far: 8, size: [0.5, 1.1] },
      { kind: 'cactus', every: 26, near: 3, far: 8, size: [0.7, 1.3], r: 0.4 },
      { kind: 'publico', every: 170, near: 4, far: 6, size: [1, 1] },
    ],
    hazards: [
      ['roca', 5],
      ['torre', 2],
      ['barriles', 1],
    ],
    gap: 180,
    junk: 5,
  },
  {
    id: 'costa',
    name: 'Costa brava',
    place: 'La marea sube cuando le da la gana.',
    seed: 37,
    plan:
      's180 r40/90 l55/60 s80 r70/50 s90 l80/45 j1.6 r50/70 s70 l60/55 r85/36 s110 l45/90 s60 j2 r65/50 l95/34 s90 r50/80 s60 l70/48 g13 r40/100 s80 l85/40 r75/44 s70 l50/70 s60 r60/60 s180',
    half: 5.6,
    limit: 15,
    road: 'asfalto',
    parts: [
      [0.28, 'arena'],
      [0.5, 'asfalto'],
      [0.8, 'arena'],
    ],
    off: 'arena',
    hills: 5,
    wave: 300,
    bumps: 0.02,
    land: { amp: 18, size: 150, wall: 20, at: 11, rise: 34 },
    sea: -1,
    water: true,
    props: [
      { kind: 'palma', every: 12, near: 3.2, far: 26, size: [0.8, 1.4], r: 0.4 },
      { kind: 'piedra', every: 15, near: 3, far: 30, size: [0.6, 2.2], r: 0.9 },
      { kind: 'arbusto', every: 7, near: 1.5, far: 20, size: [0.6, 1.3] },
      { kind: 'casa', every: 95, near: 11, far: 26, size: [0.9, 1.3], r: 5, side: 1 },
      { kind: 'poste', every: 42, near: 2.6, far: 2.8, size: [1, 1], r: 0.25, side: 1 },
      { kind: 'publico', every: 110, near: 4, far: 7, size: [1, 1], side: 1 },
    ],
    hazards: [
      ['ola', 5],
      ['roca', 2],
      ['cruce', 1],
    ],
    gap: 180,
    junk: 6,
  },
  {
    id: 'sal',
    name: 'Mar de sal',
    place: 'Aquí el agua se fue y se quedó la gente equivocada.',
    seed: 41,
    plan:
      's260 l30/160 s140 j2.4 r45/120 s120 l60/80 s160 r80/60 s80 j3 l40/140 s150 r50/90 l90/48 s180 g17 r35/160 s120 l70/70 s90 r95/50 s140 j3 l45/120 s100 r60/80 s80 l55/90 s260',
    half: 8,
    limit: 34,
    road: 'sal',
    parts: [
      [0.4, 'arena'],
      [0.7, 'sal'],
    ],
    off: 'arena',
    hills: 5,
    wave: 340,
    bumps: 0.03,
    land: { amp: 22, size: 210, wall: 4, at: 30, rise: 60 },
    props: [
      { kind: 'chatarra', every: 34, near: 4, far: 40, size: [0.8, 1.8], r: 1.8 },
      { kind: 'huesos', every: 90, near: 7, far: 50, size: [0.9, 1.8], r: 1.4 },
      { kind: 'cactus', every: 30, near: 4, far: 60, size: [0.8, 1.6], r: 0.4 },
      { kind: 'arbusto', every: 12, near: 2, far: 50, size: [0.5, 1] },
      { kind: 'pilar', every: 110, near: 30, far: 120, size: [1.4, 3], r: 3 },
      { kind: 'aviso', every: 150, near: 5, far: 9, size: [1, 1.3], r: 0.4 },
    ],
    hazards: [
      ['barriles', 3],
      ['bola', 2],
      ['cruce', 3],
      ['prensa', 1],
    ],
    gap: 170,
    junk: 11,
  },
  {
    id: 'selva',
    name: 'Río arriba',
    place: 'El mapa dice carretera. El río dice otra cosa.',
    seed: 53,
    plan:
      's140 l60/50 w30 r80/38 s60 l45/70 j1.8 r65/48 s50 w34 l100/30 s70 r55/60 l75/40 s60 j2 r90/33 w28 s50 l60/55 r50/70 s80 g13 l85/36 s50 r110/28 s60 w32 l70/46 s60 r60/55 l50/60 j2.2 s60 r80/40 s150',
    half: 4.9,
    limit: 14,
    road: 'barro',
    off: 'pasto',
    hills: 8,
    wave: 210,
    bumps: 0.05,
    land: { amp: 18, size: 120, wall: 13, at: 9, rise: 18 },
    water: true,
    props: [
      { kind: 'palma', every: 8, near: 3, far: 40, size: [0.9, 1.7], r: 0.4 },
      { kind: 'roble', every: 9, near: 4, far: 45, size: [1.1, 1.9], r: 0.8 },
      { kind: 'helecho', every: 3.2, near: 0.5, far: 14, size: [0.9, 2] },
      { kind: 'colmillo', every: 80, near: 5, far: 24, size: [0.8, 1.6], r: 1.8 },
      { kind: 'piedra', every: 24, near: 3, far: 14, size: [0.6, 1.6], r: 0.9 },
      { kind: 'tronco', every: 46, near: 3, far: 10, size: [0.9, 1.4], r: 0.6 },
    ],
    hazards: [
      ['torre', 4],
      ['geiser', 2],
      ['roca', 1],
      ['pisada', 2],
    ],
    gap: 165,
    junk: 4,
  },
  {
    id: 'nieve',
    name: 'Paso helado',
    place: 'No toques la bocina. En serio.',
    seed: 67,
    plan:
      's160 r45/80 l70/50 s80 j1.8 r95/36 s70 l50/80 s60 r60/60 l110/32 s90 g13 r40/110 s60 l80/42 r70/50 s80 j2.2 l55/70 s70 r100/34 s60 l65/55 r45/80 s90 l90/38 j1.8 r60/60 s70 l40/100 s170',
    half: 5.2,
    limit: 15,
    road: 'nieve',
    parts: [
      [0.3, 'hielo'],
      [0.42, 'nieve'],
      [0.7, 'hielo'],
      [0.8, 'nieve'],
    ],
    off: 'nieve',
    hills: 8,
    wave: 240,
    fall: -0.035,
    bumps: 0.025,
    land: { amp: 26, size: 170, wall: 24, at: 10, rise: 26 },
    props: [
      { kind: 'pinonevado', every: 6, near: 3.4, far: 60, size: [0.8, 1.6], r: 0.45 },
      { kind: 'hielo', every: 32, near: 3.5, far: 24, size: [0.7, 1.9], r: 1.1 },
      { kind: 'piedra', every: 24, near: 3, far: 26, size: [0.6, 1.8], r: 0.9 },
      { kind: 'casa', every: 170, near: 10, far: 20, size: [0.9, 1.1], r: 5 },
      { kind: 'publico', every: 130, near: 3.6, far: 6, size: [1, 1] },
    ],
    hazards: [
      ['roca', 4],
      ['torre', 2],
      ['barriles', 1],
    ],
    gap: 185,
    chaser: { name: 'La avalancha', speed: 21 },
    junk: 4,
  },
  {
    id: 'refineria',
    name: 'La refinería',
    place: 'Turno de noche. Nadie apagó las máquinas.',
    seed: 71,
    plan:
      's170 r90/40 s70 l90/40 s60 r45/70 l45/70 s80 j2 r90/32 s90 l90/32 l30/80 s60 g14 r75/50 s60 l100/36 s70 r85/38 s50 l60/60 j2.4 s60 r90/34 s80 l90/34 s60 r50/70 l50/70 s160',
    half: 6,
    limit: 12.5,
    road: 'asfalto',
    parts: [
      [0.35, 'metal'],
      [0.5, 'asfalto'],
      [0.74, 'grava'],
    ],
    off: 'grava',
    hills: 3,
    wave: 260,
    bumps: 0.015,
    land: { amp: 3, size: 200, wall: 1, at: 14, rise: 40 },
    props: [
      { kind: 'contenedor', every: 13, near: 7.2, far: 18, size: [0.9, 1.1], r: 2.4 },
      { kind: 'tanque', every: 46, near: 16, far: 70, size: [0.8, 1.7], r: 7 },
      { kind: 'grua', every: 95, near: 14, far: 60, size: [0.9, 1.4], r: 2.4 },
      { kind: 'farol', every: 38, near: 1.8, far: 2, size: [1, 1], r: 0.25 },
      { kind: 'chatarra', every: 40, near: 6, far: 20, size: [0.7, 1.4], r: 1.8 },
      { kind: 'aviso', every: 120, near: 2.6, far: 3.4, size: [1, 1.2], r: 0.4 },
    ],
    hazards: [
      ['bola', 4],
      ['prensa', 4],
      ['barriles', 2],
      ['cruce', 2],
    ],
    gap: 145,
    junk: 12,
  },
  {
    id: 'volcan',
    name: 'Garganta de fuego',
    place: 'La carretera de bajada. La lava también baja.',
    seed: 83,
    plan:
      's150 l55/70 r80/44 s70 g15 l65/55 s60 r100/32 s70 j2.4 l45/90 s60 r70/50 l95/34 s80 g16 r50/80 s60 l85/40 r60/60 s70 j2.6 l110/31 s60 r75/46 s60 g15 l50/80 r90/36 s70 l60/60 s170',
    half: 5.6,
    limit: 14,
    road: 'roca',
    parts: [[0.5, 'grava']],
    off: 'roca',
    hills: 7,
    wave: 220,
    fall: -0.05,
    bumps: 0.045,
    land: { amp: 22, size: 130, wall: 20, at: 10, rise: 18 },
    props: [
      { kind: 'colmillo', every: 17, near: 3.6, far: 40, size: [0.7, 2.2], r: 1.8 },
      { kind: 'piedra', every: 11, near: 2.8, far: 20, size: [0.6, 2], r: 0.9 },
      { kind: 'pilar', every: 60, near: 10, far: 70, size: [0.8, 2], r: 3 },
    ],
    hazards: [
      ['meteoro', 6],
      ['geiser', 3],
      ['roca', 2],
    ],
    gap: 135,
    chaser: { name: 'La lava', speed: 23 },
    junk: 3,
  },
  {
    id: 'ciudad',
    name: 'Última noche',
    place: 'Toda la ciudad mira. Toda la ciudad se mueve.',
    seed: 97,
    plan:
      's240 r90/42 s110 l90/42 s90 j2.4 r45/80 s70 l45/80 s100 r90/36 s80 g16 l90/36 s90 r60/60 l120/34 s110 j3 r60/60 s80 l90/38 s90 r90/38 s70 g17 l45/90 s80 r100/34 s70 l55/70 r30/140 j2.6 s80 l75/50 r45/80 s280',
    half: 7.4,
    limit: 11.5,
    road: 'asfalto',
    parts: [
      [0.45, 'metal'],
      [0.55, 'asfalto'],
    ],
    off: 'asfalto',
    hills: 3.4,
    wave: 320,
    bumps: 0.008,
    land: { amp: 0.6, size: 200, wall: 0.2, at: 14, rise: 30 },
    props: [
      { kind: 'edificio', every: 13, near: 13, far: 15, size: [0.8, 1.5], r: 7 },
      { kind: 'edificio', every: 22, near: 40, far: 80, size: [1.5, 3.2], r: 7 },
      { kind: 'farol', every: 36, near: 2.4, far: 2.6, size: [1, 1], r: 0.25 },
      { kind: 'aviso', every: 64, near: 2.8, far: 3.2, size: [1, 1.5], r: 0.4 },
      { kind: 'publico', every: 44, near: 3.6, far: 4.4, size: [1, 1] },
    ],
    hazards: [
      ['bola', 3],
      ['prensa', 3],
      ['cruce', 3],
      ['pisada', 4],
      ['meteoro', 2],
      ['torre', 2],
      ['barriles', 1],
    ],
    gap: 105,
    chaser: { name: 'El Demoledor', speed: 25 },
    junk: 10,
  },
];

export const mapById = (id: string): MapDef => MAPS.find((m) => m.id === id) ?? MAPS[0]!;

/** Las tierras de la Travesía, por su nombre interno. Están aquí para que la sala no tenga que cargar los relieves. */
export const TREK_IDS: readonly string[] = ['travesia', 'nevado', 'duna'];
/** De qué año es un rally (D-210). Cada uno tiene su tierra, su historia y su partida guardada. */
export type Year = 2026 | 2027;
export const YEARS: readonly Year[] = [2027, 2026];
/** Cuántas etapas tiene cada uno. */
export const DAYS: Record<Year, number> = { 2026: 14, 2027: 10 };
const ids = (year: Year, head: string): readonly string[] => Array.from({ length: DAYS[year] }, (_, i) => `${head}${i + 1}`);
/** Las etapas de cada rally, en orden. */
export const RALLY_IDS: Record<Year, readonly string[]> = { 2026: ids(2026, 'rally'), 2027: ids(2027, 'arabia') };
export const isYear = (v: unknown): v is Year => v === 2026 || v === 2027;
