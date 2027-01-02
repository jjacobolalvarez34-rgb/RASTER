// DAKART: la luz de cada mapa. Hora del día, cielo, niebla, clima y colores de la tierra.

import type { Walls } from './arabia-models.ts';
import { hex, type Layer } from './mesh.ts';
import type { V3 } from './gl.ts';

export interface Mood {
  /** Hacia dónde está el sol (azimut y altura, en grados) y su color con fuerza. */
  sun: [number, number];
  sunCol: V3;
  top: V3;
  mid: V3;
  low: V3;
  fog: V3;
  /** Niebla: densidad, cuánto baja con la altura, brillo hacia el sol. */
  mist: [number, number, number];
  /** Niebla con rayos: densidad y caída con la altura. */
  shafts: [number, number];
  clouds: [cover: number, light: number, speed: number, stars: number];
  ridge: [height: number, rough: number, second: number, city: number];
  ridgeCol: V3;
  aurora?: V3;
  /** Piso junto a la vía, lo empinado y sus capas. */
  land: { color: V3; layer: Layer; steep: V3; steepLayer: Layer; alt?: V3 };
  road: Partial<Record<string, V3>>;
  wet: number;
  snow?: number;
  /** Grietas de lava en la tierra. */
  hot?: number;
  head: boolean;
  rain?: 'lluvia' | 'nieve' | 'ceniza' | 'polvo' | 'polen';
  /** Qué tan duro llueve, de 0 a 1. */
  pour?: number;
  look: [exposure: number, contrast: number, saturation: number, vignette: number];
  tint: V3;
  water?: { color: V3; deep: V3 };
  dust: V3;
  leaf: V3;
  /** Los árboles de hoja ancha son de copa redonda, y de estos colores: de la hoja en sombra a la que le da el sol. */
  crown?: [V3, V3];
  /** De qué son las casas de sus pueblos. Sin esto, las de San Brandón. */
  walls?: Walls;
}

const s = (h: string, k = 1): V3 => hex(h).map((v) => v * k) as V3;

export const MOODS: Record<string, Mood> = {
  bosque: {
    sun: [40, 34], sunCol: s('#dfe6e4', 0.95), top: s('#5d7180', 0.9), mid: s('#a9b8bd', 0.85), low: s('#2c3327', 0.8), fog: s('#9fb0b2', 0.62),
    mist: [0.0046, 0.03, 0.12], shafts: [0.03, 0.05], clouds: [0.75, 0.8, 1.2, 0], ridge: [0.16, 0.8, 0.45, 0], ridgeCol: s('#3a4f4c'),
    land: { color: s('#4c5a2c'), layer: 'pasto', steep: s('#4b3d2e'), steepLayer: 'barro', alt: s('#5d4a2c') },
    road: { barro: s('#5b4330'), grava: s('#7a7062') }, wet: 0.85, head: true, rain: 'lluvia', look: [1.02, 1.14, 1.12, 0.34], tint: [0.97, 1.02, 0.99],
    water: { color: s('#5a5a3c'), deep: s('#1d2a22') }, dust: s('#7b634a'), leaf: s('#2f5a2a'),
  },
  canon: {
    sun: [-62, 21], sunCol: s('#ffb070', 3.1), top: s('#3f6fae', 0.75), mid: s('#eab98a', 0.75), low: s('#6b3420', 0.7), fog: s('#e0a070', 0.62),
    mist: [0.0034, 0.012, 0.3], shafts: [0.016, 0.035], clouds: [0.32, 1.25, 0.6, 0], ridge: [0.2, 0.25, 0.4, 0], ridgeCol: s('#8a4630'),
    land: { color: s('#a65c38'), layer: 'arena', steep: s('#a2492a'), steepLayer: 'roca', alt: s('#c07a4a') },
    road: { grava: s('#b57a52'), roca: s('#a8623f') }, wet: 0, head: false, rain: 'polvo', look: [0.96, 1.08, 1.12, 0.3], tint: [1.03, 1, 0.96],
    dust: s('#c98a5c'), leaf: s('#7d7a3c'),
  },
  costa: {
    sun: [-58, 15], sunCol: s('#ffc88a', 2.7), top: s('#3d7ab8', 0.85), mid: s('#ffd2a6', 0.8), low: s('#5c6a5a', 0.7), fog: s('#ffd4b0', 0.6),
    mist: [0.0022, 0.02, 0.16], shafts: [0.014, 0.05], clouds: [0.4, 1.3, 0.8, 0], ridge: [0.1, 0.6, 0.5, 0], ridgeCol: s('#5f7a86'),
    land: { color: s('#8d9a4c'), layer: 'pasto', steep: s('#8a7a62'), steepLayer: 'roca', alt: s('#d2b98a') },
    road: { asfalto: s('#4e4e50'), arena: s('#d3b182') }, wet: 0.12, head: false, look: [0.95, 1.05, 1.14, 0.26], tint: [1.02, 1, 0.98],
    water: { color: s('#3fa7a4'), deep: s('#0c4460') }, dust: s('#dcc197'), leaf: s('#4f7a34'),
  },
  sal: {
    sun: [18, 58], sunCol: s('#ffe6c0', 2.5), top: s('#2f6cb0', 0.85), mid: s('#dcc7a2', 0.8), low: s('#a08f72', 0.8), fog: s('#dcbf92', 0.7),
    mist: [0.0016, 0.03, 0.08], shafts: [0.008, 0.08], clouds: [0.12, 1.3, 0.5, 0], ridge: [0.075, 0.5, 0.4, 0], ridgeCol: s('#8f8172'),
    land: { color: s('#cfa66c'), layer: 'arena', steep: s('#b98a58'), steepLayer: 'arena', alt: s('#cdb68c') },
    road: { sal: s('#c9bca4'), arena: s('#cf9f63') }, wet: 0, head: false, rain: 'polvo', look: [0.8, 1.14, 1.12, 0.36], tint: [1.04, 1, 0.92],
    dust: s('#e2cda4'), leaf: s('#8a8452'),
  },
  travesia: {
    sun: [68, 21], sunCol: s('#ffd3a0', 2.55), top: s('#2f66ad', 0.95), mid: s('#c4c6cc', 0.85), low: s('#8a5f48', 0.6), fog: s('#b9b0b8', 0.66),
    mist: [0.00026, 0.0022, 0.1], shafts: [0.006, 0.05], clouds: [0.3, 1.25, 0.5, 0], ridge: [0.028, 0.6, 0.4, 0], ridgeCol: s('#8a7280'),
    land: { color: s('#b5653a'), layer: 'grava', steep: s('#9a4a2c'), steepLayer: 'roca' },
    road: {}, wet: 0, head: false, rain: 'polvo', look: [0.9, 1.08, 1.04, 0.34], tint: [1.02, 1, 0.98],
    water: { color: s('#3f9a94'), deep: s('#0d4a63') }, dust: s('#c98d5e'), leaf: s('#67713a'),
  },
  nevado: {
    sun: [-62, 19], sunCol: s('#ffd9ae', 2.4), top: s('#1c55a8', 0.95), mid: s('#a9c8ea', 0.9), low: s('#8fa6c4', 0.6), fog: s('#a9c0de', 0.72),
    mist: [0.00022, 0.0016, 0.1], shafts: [0.004, 0.05], clouds: [0.34, 1.35, 0.7, 0], ridge: [0.05, 0.9, 0.5, 0], ridgeCol: s('#6d84ab'),
    land: { color: s('#dbe6f4'), layer: 'nieve', steep: s('#6a6d76'), steepLayer: 'roca' },
    road: {}, wet: 0, snow: 0.55, head: false, rain: 'nieve', look: [0.64, 1.16, 1.12, 0.34], tint: [0.98, 1, 1.03],
    dust: s('#e4ecf6'), leaf: s('#6d7a48'),
  },
  duna: {
    sun: [76, 24], sunCol: s('#ffcf94', 2.45), top: s('#3f7ab8', 0.95), mid: s('#c3cdd8', 0.88), low: s('#a08464', 0.6), fog: s('#b4bcc6', 0.66),
    mist: [0.00016, 0.0011, 0.14], shafts: [0.005, 0.05], clouds: [0.12, 1.2, 0.4, 0], ridge: [0.02, 0.4, 0.3, 0], ridgeCol: s('#9c8a7a'),
    land: { color: s('#c09a70'), layer: 'arena', steep: s('#8c6b52'), steepLayer: 'roca' },
    road: {}, wet: 0, head: false, rain: 'polvo', look: [0.78, 1.12, 1.1, 0.32], tint: [1.02, 1, 0.98],
    water: { color: s('#3a8fa6'), deep: s('#0b3f63') }, dust: s('#d9b88c'), leaf: s('#7a7650'),
  },
  selva: {
    sun: [32, 48], sunCol: s('#fff0b0', 2.5), top: s('#4d8a9a', 0.7), mid: s('#a3c79c', 0.62), low: s('#1f3a1c', 0.7), fog: s('#6f9a72', 0.36),
    mist: [0.004, 0.035, 0.12], shafts: [0.05, 0.04], clouds: [0.4, 1.1, 0.5, 0], ridge: [0.2, 0.9, 0.4, 0], ridgeCol: s('#2f5a3c'),
    land: { color: s('#3f6a26'), layer: 'pasto', steep: s('#5a4a30'), steepLayer: 'roca', alt: s('#4a3c22') },
    road: { barro: s('#6b4526') }, wet: 0.5, head: false, rain: 'polen', look: [0.98, 1.14, 1.18, 0.4], tint: [1, 1.02, 0.95],
    water: { color: s('#6a7a3c'), deep: s('#1c3a26') }, dust: s('#6e5030'), leaf: s('#2f7a22'),
  },
  nieve: {
    sun: [-48, 11], sunCol: s('#ffb9a0', 1.7), top: s('#1c3468', 0.7), mid: s('#8fa6d6', 0.75), low: s('#6e86b4', 0.6), fog: s('#8ba2cf', 0.55),
    mist: [0.003, 0.025, 0.12], shafts: [0.02, 0.05], clouds: [0.22, 1, 1, 0.8], ridge: [0.3, 0.9, 0.35, 0], ridgeCol: s('#4a5f92'),
    aurora: [0.08, 0.55, 0.32],
    land: { color: s('#dbe6f6'), layer: 'nieve', steep: s('#59627a'), steepLayer: 'roca', alt: s('#c4d4ec') },
    road: { nieve: s('#c9d6ea'), hielo: s('#8fb4d6') }, wet: 0, snow: 0.9, head: true, rain: 'nieve', look: [0.92, 1.12, 1.12, 0.38], tint: [0.97, 1, 1.05],
    dust: s('#e6eefa'), leaf: s('#2a4a3c'),
  },
  refineria: {
    sun: [120, 26], sunCol: s('#7f94c4', 0.42), top: s('#0b0f1e', 0.8), mid: s('#5a3320', 0.5), low: s('#20150f', 0.6), fog: s('#5c3520', 0.3),
    mist: [0.0054, 0.02, 0.1], shafts: [0.02, 0.05], clouds: [0.7, 0.9, 1.5, 0], ridge: [0.13, 0.2, 0.4, 0.55], ridgeCol: s('#15110f'),
    land: { color: s('#3d3a36'), layer: 'grava', steep: s('#3a332c'), steepLayer: 'concreto', alt: s('#4a3c30') },
    road: { asfalto: s('#3a3a3c'), metal: s('#6a625a'), grava: s('#5a5048') }, wet: 0.55, head: true, rain: 'ceniza', look: [1.3, 1.1, 1.08, 0.42], tint: [1.05, 0.99, 0.92],
    dust: s('#6a5a4c'), leaf: s('#3a4a2a'),
  },
  volcan: {
    sun: [70, 17], sunCol: s('#ff7a44', 1.35), top: s('#241c26', 0.8), mid: s('#8a4434', 0.5), low: s('#4a1a0c', 0.6), fog: s('#5a2616', 0.3),
    mist: [0.003, 0.02, 0.12], shafts: [0.024, 0.04], clouds: [0.8, 0.8, 2, 0], ridge: [0.27, 0.9, 0.3, 0], ridgeCol: s('#1c1013'),
    land: { color: s('#2c2523'), layer: 'roca', steep: s('#211b1b'), steepLayer: 'roca', alt: s('#3c2a22') },
    road: { roca: s('#4a4040'), grava: s('#544642') }, wet: 0, hot: 1, head: true, rain: 'ceniza', look: [1.24, 1.12, 1.1, 0.42], tint: [1.02, 0.99, 0.98],
    dust: s('#5c4a44'), leaf: s('#4a3a22'),
  },
  ciudad: {
    sun: [150, 30], sunCol: s('#8a9cff', 0.7), top: s('#070a1c', 0.8), mid: s('#6a3a86', 0.62), low: s('#2a1c3c', 0.8), fog: s('#4c2468', 0.28),
    mist: [0.0046, 0.015, 0.1], shafts: [0.018, 0.04], clouds: [0.55, 0.8, 1.5, 0], ridge: [0.42, 0, 0.4, 1], ridgeCol: s('#0c0a18'),
    land: { color: s('#2c2c36'), layer: 'concreto', steep: s('#33333c'), steepLayer: 'concreto', alt: s('#30303c') },
    road: { asfalto: s('#34343c'), metal: s('#565a66') }, wet: 0.95, head: true, rain: 'lluvia', look: [1.6, 1.08, 1.12, 0.38], tint: [1, 0.98, 1.05],
    dust: s('#6a6a7a'), leaf: s('#2a4a3a'),
  },
};
/** Las etapas del rally: las tierras de la Travesía a otra hora. */
MOODS.rally1 = {
  ...MOODS.travesia!, sun: [-52, 33], sunCol: s('#9db8ff', 0.62), top: s('#070b1e', 0.9), mid: s('#1d2a52', 0.62), low: s('#15131c', 0.7), fog: s('#141c38', 0.34),
  mist: [0.0009, 0.004, 0.1], shafts: [0.004, 0.05], clouds: [0.24, 0.5, 0.5, 0.5], ridgeCol: s('#0d1224'), head: true, look: [1.5, 1.1, 1.05, 0.4], tint: [0.97, 0.99, 1.06],
  water: { color: s('#123a4a'), deep: s('#040c18') }, dust: s('#8a6a54'),
};
MOODS.rally2 = {
  ...MOODS.nevado!, sun: [64, 9], sunCol: s('#ffb48a', 2.1), top: s('#2a4a8a', 0.8), mid: s('#f0b8a0', 0.72), low: s('#7f86b0', 0.6), fog: s('#c4a8b8', 0.62),
  mist: [0.00042, 0.0018, 0.24], clouds: [0.42, 1.2, 0.6, 0.15], ridgeCol: s('#5a6494'), look: [0.74, 1.14, 1.14, 0.34], tint: [1.01, 0.99, 1.03], dust: s('#dfeaff', 1.35),
};
MOODS.rally3 = {
  ...MOODS.duna!, sun: [84, 8], sunCol: s('#ffac70', 2.5), top: s('#3a4f8c', 0.8), mid: s('#ffae74', 0.8), low: s('#8a5a44', 0.6), fog: s('#e0a07c', 0.6),
  mist: [0.0003, 0.0012, 0.32], clouds: [0.26, 1.3, 0.4, 0.1], ridgeCol: s('#7a5a5c'), look: [0.84, 1.12, 1.14, 0.36], tint: [1.04, 0.99, 0.95],
};
MOODS.rally4 = {
  ...MOODS.travesia!, sun: [24, 61], sunCol: s('#fff0d8', 2.7), top: s('#2a68b8', 0.95), mid: s('#b8d0e6', 0.86), low: s('#9c5a3c', 0.7), fog: s('#e0b898', 0.62),
  mist: [0.00026, 0.0032, 0.08], shafts: [0.008, 0.03], clouds: [0.2, 1.35, 0.5, 0], ridgeCol: s('#a86a50'), look: [0.82, 1.12, 1.12, 0.32], tint: [1.03, 1, 0.96], dust: s('#d39464'), leaf: s('#6f7a3c'),
};
MOODS.rally5 = {
  ...MOODS.travesia!, sun: [-24, 26], sunCol: s('#ffe9cc', 2.2), top: s('#2c74c4', 0.98), mid: s('#b4dcf4', 0.92), low: s('#a8c0d4', 0.7), fog: s('#d2e2ee', 0.72),
  mist: [0.00014, 0.0014, 0.12], shafts: [0.003, 0.05], clouds: [0.46, 1.6, 0.35, 0], ridgeCol: s('#8c94ac'), rain: undefined, look: [0.56, 1.16, 1.16, 0.3], tint: [0.99, 1, 1.02], dust: s('#eef2f6'), leaf: s('#5f7444'),
};
MOODS.rally6 = {
  ...MOODS.selva!, sun: [38, 30], sunCol: s('#ffeebc', 2.0), top: s('#4a7e94', 0.8), mid: s('#b6d0c0', 0.76), low: s('#2a4426', 0.7), fog: s('#8fb0a0', 0.52),
  mist: [0.0011, 0.009, 0.14], shafts: [0.014, 0.03], clouds: [0.62, 1.1, 0.7, 0], ridge: [0.05, 0.9, 0.4, 0], ridgeCol: s('#48705c'),
  land: { color: s('#3f6a26'), layer: 'pasto', steep: s('#5a4a38'), steepLayer: 'roca' }, wet: 0.3, rain: 'lluvia', look: [0.92, 1.12, 1.14, 0.36], dust: s('#7a5a3a'), crown: [s('#1c3a16'), s('#6f9a34')],
};
MOODS.rally7 = {
  ...MOODS.travesia!, sun: [-70, 24], sunCol: s('#ffdcae', 2.3), top: s('#1f4f98', 0.92), mid: s('#a8c0dc', 0.84), low: s('#8a6c60', 0.6), fog: s('#b0b8cc', 0.66),
  mist: [0.00018, 0.0012, 0.1], shafts: [0.003, 0.05], clouds: [0.46, 1.3, 1.3, 0], ridge: [0.045, 0.7, 0.4, 0], ridgeCol: s('#7c7c98'), look: [0.8, 1.14, 1.12, 0.34], tint: [1, 1, 1.01], dust: s('#c4a48c'), leaf: s('#a8954c'),
};
MOODS.rally8 = {
  ...MOODS.travesia!, sun: [104, 21], sunCol: s('#ffdcb8', 2.2), top: s('#4a5a70', 0.75), mid: s('#9aa2ae', 0.62), low: s('#453d3c', 0.6), fog: s('#8c8c94', 0.46),
  mist: [0.0003, 0.003, 0.08], shafts: [0.004, 0.04], clouds: [0.6, 0.8, 1.4, 0], ridge: [0.05, 0.4, 0.3, 0], ridgeCol: s('#5c545a'),
  land: { color: s('#3a3537'), layer: 'arena', steep: s('#332d30'), steepLayer: 'roca' }, hot: 1, head: true, rain: 'ceniza', look: [0.98, 1.16, 0.96, 0.34], tint: [1, 0.99, 1], dust: s('#6a6466'), leaf: s('#6a6440'),
};
MOODS.rally9 = {
  ...MOODS.travesia!, sun: [58, 34], sunCol: s('#ffe0b4', 2.6), top: s('#2f6cb8', 0.95), mid: s('#d2dae2', 0.88), low: s('#a0705c', 0.65), fog: s('#dcc4bc', 0.66),
  mist: [0.00022, 0.0022, 0.1], shafts: [0.005, 0.05], clouds: [0.22, 1.35, 0.45, 0], ridgeCol: s('#a87c84'), look: [0.64, 1.16, 1.2, 0.32], tint: [1.02, 1, 0.98], dust: s('#d8a080'), leaf: s('#6c7a40'),
};
MOODS.rally10 = {
  ...MOODS.nevado!, sun: [36, 28], sunCol: s('#eef0ff', 1.7), top: s('#3f6a98', 0.9), mid: s('#b8cee0', 0.88), low: s('#93a8c0', 0.6), fog: s('#c2d2e2', 0.74),
  mist: [0.0006, 0.0022, 0.08], clouds: [0.66, 1.2, 1.8, 0], ridgeCol: s('#7e94b4'), look: [0.66, 1.14, 1.06, 0.34], tint: [0.97, 1, 1.04],
};
MOODS.rally11 = {
  ...MOODS.travesia!, sun: [82, 17], sunCol: s('#ffc88c', 2.1), top: s('#4c6884', 0.85), mid: s('#d4c4b0', 0.76), low: s('#5c4430', 0.65), fog: s('#c4a98e', 0.56),
  mist: [0.00085, 0.006, 0.2], shafts: [0.012, 0.03], clouds: [0.56, 1.1, 0.7, 0], ridge: [0.05, 0.8, 0.4, 0], ridgeCol: s('#7a6a68'),
  land: { color: s('#a8652a'), layer: 'pasto', steep: s('#5c4a3e'), steepLayer: 'roca' }, wet: 0.35, rain: 'lluvia', look: [0.9, 1.12, 1.16, 0.38], tint: [1.03, 1, 0.95], dust: s('#8a6a4a'), leaf: s('#b8642c'), crown: [s('#8a2a14'), s('#e8862c')],
};
MOODS.rally12 = {
  ...MOODS.travesia!, sun: [-44, 27], sunCol: s('#f4ecdc', 1.55), top: s('#5f7c94', 0.85), mid: s('#c0ccd2', 0.84), low: s('#4c5a50', 0.65), fog: s('#b2c0c6', 0.66),
  mist: [0.0009, 0.0075, 0.1], shafts: [0.008, 0.03], clouds: [0.72, 1.15, 1, 0], ridge: [0.06, 0.8, 0.4, 0], ridgeCol: s('#6c7e88'),
  land: { color: s('#4e6e3a'), layer: 'pasto', steep: s('#4a4e52'), steepLayer: 'roca' }, wet: 0.2, rain: undefined, look: [0.88, 1.12, 1.06, 0.36], tint: [0.98, 1, 1.02],
  water: { color: s('#2f6a72'), deep: s('#0a2c3c') }, dust: s('#8a8470'), leaf: s('#41603a'),
};
MOODS.rally13 = {
  ...MOODS.nevado!, sun: [-30, 38], sunCol: s('#a8c0ff', 0.6), top: s('#050a1c', 0.95), mid: s('#1a3050', 0.62), low: s('#182236', 0.7), fog: s('#16243c', 0.36),
  mist: [0.0006, 0.0028, 0.1], clouds: [0.16, 0.5, 0.5, 1], ridgeCol: s('#0e1830'), aurora: [0.1, 0.62, 0.36], head: true, look: [1.42, 1.12, 1.08, 0.42], tint: [0.96, 1, 1.06], dust: s('#b4c4dc'), leaf: s('#2c4638'),
};
MOODS.rally14 = {
  ...MOODS.travesia!, sun: [70, 11], sunCol: s('#ffbe84', 2.5), top: s('#34609c', 0.85), mid: s('#ffcfa4', 0.8), low: s('#7c6a54', 0.62), fog: s('#eec4a0', 0.62),
  mist: [0.00042, 0.0036, 0.26], shafts: [0.006, 0.05], clouds: [0.36, 1.35, 0.8, 0.05], ridgeCol: s('#94808a'),
  land: { color: s('#8f8a48'), layer: 'pasto', steep: s('#7a6a54'), steepLayer: 'roca' }, look: [0.84, 1.12, 1.14, 0.34], tint: [1.03, 1, 0.96],
  water: { color: s('#3a8a9a'), deep: s('#0c3a58') }, dust: s('#d6b88c'), leaf: s('#8c8a48'),
};

/** Las etapas del Rally 2027 (D-210). Cada una, a la hora en que ese lugar se ve mejor. */
MOODS.arabia1 = {
  ...MOODS.travesia!, sun: [58, 27], sunCol: s('#ffe2ba', 2.5), top: s('#2b74b4', 0.95), mid: s('#cfe0e4', 0.88), low: s('#a88a76', 0.62), fog: s('#dccfc4', 0.66),
  mist: [0.0003, 0.0036, 0.16], shafts: [0.005, 0.05], clouds: [0.16, 1.3, 0.5, 0], ridgeCol: s('#a88c8c'), rain: undefined, look: [0.72, 1.13, 1.14, 0.32], tint: [1.01, 1, 0.99],
  water: { color: s('#35b3ab'), deep: s('#0a4a72') }, dust: s('#dcc6a8'), leaf: s('#5f7a3a'), land: { color: s('#a89078'), layer: 'arena', steep: s('#8c7268'), steepLayer: 'roca' }, walls: 'coral',
};
MOODS.arabia2 = {
  ...MOODS.travesia!, sun: [-58, 28], sunCol: s('#ffd8a4', 2.6), top: s('#2f6ab4', 0.95), mid: s('#e0cdbc', 0.86), low: s('#a8583a', 0.65), fog: s('#e0a888', 0.62),
  mist: [0.00028, 0.0026, 0.16], shafts: [0.006, 0.04], clouds: [0.14, 1.3, 0.4, 0], ridgeCol: s('#a86854'), look: [0.8, 1.13, 1.02, 0.33], tint: [1.03, 1, 0.97], dust: s('#dc8c5c'), leaf: s('#76803e'), land: { color: s('#a85a38'), layer: 'arena', steep: s('#7c3c28'), steepLayer: 'roca' }, walls: 'barro',
};
MOODS.arabia3 = {
  ...MOODS.travesia!, sun: [72, 15], sunCol: s('#ffc890', 2.7), top: s('#3a6cb0', 0.9), mid: s('#f4d8b4', 0.84), low: s('#a87048', 0.65), fog: s('#ecc49a', 0.64),
  mist: [0.0005, 0.0055, 0.3], shafts: [0.01, 0.04], clouds: [0.3, 1.35, 0.4, 0], ridgeCol: s('#b4896a'), look: [0.76, 1.13, 1.08, 0.34], tint: [1.04, 1, 0.95], dust: s('#e0b07c'), leaf: s('#5c7a34'), land: { color: s('#b88a5c'), layer: 'arena', steep: s('#a87448'), steepLayer: 'roca' }, walls: 'barro',
};
MOODS.arabia4 = {
  ...MOODS.travesia!, sun: [18, 58], sunCol: s('#fff4e0', 2.5), top: s('#2a62b0', 0.95), mid: s('#b4cae0', 0.88), low: s('#5c5452', 0.65), fog: s('#b4b8c0', 0.6),
  mist: [0.00016, 0.0016, 0.08], shafts: [0.003, 0.05], clouds: [0.34, 1.4, 0.6, 0], ridgeCol: s('#6c6a74'), land: { color: s('#3a3637'), layer: 'roca', steep: s('#332f31'), steepLayer: 'roca' },
  rain: undefined, look: [0.84, 1.15, 1.08, 0.32], tint: [1, 1, 1.01], dust: s('#a89c90'), leaf: s('#77793f'), walls: 'barro',
};
MOODS.arabia5 = {
  ...MOODS.duna!, sun: [-66, 17], sunCol: s('#ffb87c', 2.7), top: s('#3560a4', 0.9), mid: s('#f2c8a0', 0.84), low: s('#b0603c', 0.65), fog: s('#e8ac80', 0.62),
  mist: [0.00022, 0.0014, 0.26], clouds: [0.2, 1.3, 0.4, 0], ridgeCol: s('#b07458'), water: undefined, look: [0.76, 1.13, 1.05, 0.34], tint: [1.04, 0.99, 0.95], dust: s('#e49a64'), leaf: s('#5f7a34'), land: { color: s('#b86a40'), layer: 'arena', steep: s('#84543c'), steepLayer: 'roca' }, walls: 'barro',
};
MOODS.arabia6 = {
  ...MOODS.travesia!, sun: [-96, 12], sunCol: s('#ffb47c', 2.6), top: s('#40609c', 0.85), mid: s('#ffcfa0', 0.82), low: s('#a8825c', 0.62), fog: s('#ecbc90', 0.62),
  mist: [0.00046, 0.0042, 0.3], shafts: [0.008, 0.045], clouds: [0.34, 1.35, 0.5, 0.05], ridgeCol: s('#a08478'), look: [0.72, 1.13, 1.08, 0.35], tint: [1.03, 1, 0.96], dust: s('#e4c698'), leaf: s('#76803c'), land: { color: s('#bc9c74'), layer: 'arena', steep: s('#a88c68'), steepLayer: 'roca' }, walls: 'barro',
};
MOODS.arabia7 = {
  ...MOODS.duna!, sun: [40, 36], sunCol: s('#ffdca8', 2.5), top: s('#2f68b0', 0.95), mid: s('#dcd4c4', 0.9), low: s('#c08c58', 0.62), fog: s('#e0c49c', 0.66),
  mist: [0.00016, 0.0012, 0.14], clouds: [0.05, 1.2, 0.4, 0], ridgeCol: s('#c0946c'), water: undefined, look: [0.68, 1.14, 1.08, 0.33], tint: [1.03, 1, 0.96], dust: s('#eabc84'), leaf: s('#8a8450'), land: { color: s('#c89058'), layer: 'arena', steep: s('#9c7a58'), steepLayer: 'roca' }, walls: 'barro',
};
MOODS.arabia8 = {
  ...MOODS.travesia!, sun: [34, 36], sunCol: s('#b4c4f0', 0.66), top: s('#060a1c', 0.95), mid: s('#1f2a50', 0.62), low: s('#201a20', 0.7), fog: s('#181e38', 0.34),
  mist: [0.0005, 0.003, 0.1], shafts: [0.004, 0.05], clouds: [0.06, 0.5, 0.4, 1.55], ridgeCol: s('#10142a'), rain: undefined, head: true, look: [1.5, 1.1, 1.06, 0.4], tint: [0.98, 0.99, 1.05], dust: s('#8c6c54'), leaf: s('#56603a'), land: { color: s('#8c6a4e'), layer: 'arena', steep: s('#74503e'), steepLayer: 'roca' }, walls: 'barro',
};
MOODS.arabia9 = {
  ...MOODS.travesia!, sun: [50, 32], sunCol: s('#fff0cc', 1.9), top: s('#5688ac', 0.88), mid: s('#c8d8d8', 0.84), low: s('#50644a', 0.66), fog: s('#b8c8c4', 0.64),
  mist: [0.00085, 0.0062, 0.14], shafts: [0.012, 0.035], clouds: [0.64, 1.25, 0.8, 0], ridge: [0.06, 0.85, 0.4, 0], ridgeCol: s('#5f7c70'),
  land: { color: s('#566e34'), layer: 'pasto', steep: s('#5f564c'), steepLayer: 'roca' }, wet: 0.35, rain: 'lluvia', look: [0.86, 1.12, 1.04, 0.35], tint: [1, 1, 1], dust: s('#86664a'), leaf: s('#40602e'), walls: 'piedra',
};
MOODS.arabia10 = {
  ...MOODS.travesia!, sun: [78, 9], sunCol: s('#ffb884', 2.6), top: s('#36609e', 0.88), mid: s('#ffcba0', 0.82), low: s('#8a6a58', 0.62), fog: s('#f0c09c', 0.62),
  mist: [0.00022, 0.0036, 0.3], shafts: [0.006, 0.05], clouds: [0.3, 1.3, 0.6, 0.05], ridgeCol: s('#8c7688'), rain: undefined, look: [0.78, 1.13, 1.02, 0.34], tint: [1.03, 1, 0.97],
  water: { color: s('#3a9ca0'), deep: s('#0c3c5e') }, dust: s('#dcb488'), leaf: s('#5f7a38'), land: { color: s('#a08060'), layer: 'arena', steep: s('#5c4a40'), steepLayer: 'roca' }, walls: 'coral',
};

/** De qué color se pone el cielo con cada tormenta. */
const STORMS: Record<string, { sky: V3; fog: V3; thick: number }> = {
  lluvia: { sky: s('#6c7a80', 0.6), fog: s('#8a989c', 0.42), thick: 0.0022 },
  nieve: { sky: s('#b4c0cc', 0.72), fog: s('#d4dee8', 0.72), thick: 0.0062 },
  polvo: { sky: s('#c09a70', 0.66), fog: s('#d0aa80', 0.56), thick: 0.0036 },
  ceniza: { sky: s('#4c4444', 0.5), fog: s('#5c5250', 0.34), thick: 0.004 },
  niebla: { sky: s('#a8b4ba', 0.66), fog: s('#b8c4c8', 0.6), thick: 0.0052 },
};
/** Lo que llueve en un mapa lluvioso sin tormenta. */
export const POUR = 0.5;
let mixed: { from: Mood; k: number; rain?: string; mood: Mood } | null = null;
/** El mismo lugar con la tormenta encima. `k`: qué tan cerrada está, de 0 a 1. De noche la niebla es más oscura. */
export function stormy(m: Mood, k: number, rain?: Mood['rain']): Mood {
  if (k <= 0.005) return m;
  if (mixed && mixed.from === m && Math.abs(mixed.k - k) < 0.004 && mixed.rain === rain) return mixed.mood;
  const t = STORMS[rain ?? 'niebla']!, dark = Math.min(1, 0.12 + (m.fog[0] + m.fog[1] + m.fog[2]) / 0.9), to = (a: V3, b: V3, q = k): V3 => a.map((v, i) => v + (b[i]! * dark - v) * q) as V3;
  const mood: Mood = {
    ...m, sunCol: m.sunCol.map((v) => v * (1 - 0.8 * k)) as V3, top: to(m.top, t.sky), mid: to(m.mid, t.sky), low: to(m.low, t.sky, k * 0.6), fog: to(m.fog, t.fog),
    mist: [m.mist[0] + t.thick * k * k, m.mist[1] * (1 - 0.8 * k), m.mist[2] * (1 - k)], clouds: [Math.min(1, m.clouds[0] + k), m.clouds[1] * (1 - 0.45 * k), m.clouds[2], m.clouds[3] * (1 - k)], aurora: m.aurora?.map((v) => v * (1 - k)) as V3 | undefined,
    rain: k > 0.15 && rain ? rain : m.rain, pour: rain === 'lluvia' ? Math.max(k, m.rain === 'lluvia' ? POUR : 0) : undefined, head: m.head || k > 0.35,
  };
  mixed = { from: m, k, rain, mood };
  return mood;
}
