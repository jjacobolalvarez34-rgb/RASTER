// Maquetas de arte de TRAZO (fase 1 del plan, D-023): la misma escena en tres estilos para que el
// dueño elija. No es código del juego: personajes con movimiento armado a mano, sin servidor.
//
// La escena es una pared de bar con objetos reales (banca, caja, repisa con botellas, cuadro,
// televisor y bafle). Lo que se ve = color de la pared × (luz del bar + luz del proyector), igual
// que en el simulador (D-006). Los objetos son el nivel: el proyector solo los traza y los ilumina.
//
// Teclas: 1 neón · 2 LED · 3 mezcla · W pared o solo proyección · L luz del bar · Espacio pausa.
// Por dirección: ?estilo=neon|led|mezcla&vista=pared|cruda&luz=oscuro|luces&t=3.4 (tiempo fijo).

import { Application, Container, Graphics, Rectangle, RenderTexture, Sprite, Texture, TilingSprite } from 'pixi.js';
import { AdvancedBloomFilter } from 'pixi-filters';
import { paintWall } from '../sim/projection.ts';

type Style = 'neon' | 'led' | 'mezcla';
type View = 'pared' | 'cruda';
type Light = 'oscuro' | 'luces';

const W = 1920;
const H = 1080;
/** Tamaño de un LED en pantalla (px). La pared de LED queda de 320 × 180. */
const CELL = 6;
const LW = W / CELL;
const LH = H / CELL;

const COL = {
  red: 0xff2d55,
  green: 0x00ff85,
  blue: 0x2e6bff,
  amber: 0xffb020,
  white: 0xf2f2f2,
  gray: 0x9a9a9a,
};
const css = (c: number, a = 1) => `rgb(${(c >> 16) & 255} ${(c >> 8) & 255} ${c & 255} / ${a})`;

// ─── Los objetos reales de la pared ─────────────────────────────────────────

interface Obj {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Arriba se pisa. */
  walk: boolean;
  /** Los costados se trepan. */
  climb: boolean;
}

const FLOOR = 960;
const OBJS: Obj[] = [
  { name: 'banca', x: 0, y: FLOOR, w: W, h: H - FLOOR, walk: true, climb: false },
  { name: 'caja', x: 260, y: 840, w: 170, h: 120, walk: true, climb: true },
  { name: 'repisa', x: 150, y: 560, w: 490, h: 22, walk: true, climb: false },
  { name: 'cuadro', x: 800, y: 250, w: 320, h: 220, walk: true, climb: false },
  { name: 'tele', x: 1240, y: 170, w: 460, h: 260, walk: true, climb: false },
  { name: 'bafle', x: 1400, y: 620, w: 180, h: 340, walk: true, climb: true },
];
/** Botellas sobre la repisa: centro, ancho, alto, color del vidrio. */
const BOTTLES: [number, number, number, string][] = [
  [250, 34, 120, '#3f5a2e'],
  [300, 30, 98, '#6b3a1e'],
  [360, 38, 132, '#9fb4b0'],
  [540, 34, 110, '#2e3f5a'],
];
const SHELF = OBJS[2]!;

function bottlePath(ctx: CanvasRenderingContext2D | null, [cx, w, h]: (typeof BOTTLES)[number]): number[] {
  const b = SHELF.y;
  const neck = w * 0.32;
  const pts = [
    cx - w / 2, b,
    cx - w / 2, b - h * 0.6,
    cx - neck / 2, b - h * 0.8,
    cx - neck / 2, b - h,
    cx + neck / 2, b - h,
    cx + neck / 2, b - h * 0.8,
    cx + w / 2, b - h * 0.6,
    cx + w / 2, b,
  ];
  if (ctx) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i]!, pts[i + 1]!);
    ctx.closePath();
  }
  return pts;
}

/** La pared con sus objetos, como la vería una cámara con luz blanca pareja (el "albedo"). */
function paintRealWall(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(paintWall('pintura', W, H, 7), 0, 0);
  // Sombras suaves de los objetos sobre la pared.
  ctx.save();
  ctx.filter = 'blur(14px)';
  ctx.fillStyle = 'rgb(0 0 0 / 0.28)';
  for (const o of OBJS.slice(1)) ctx.fillRect(o.x + 10, o.y + 14, o.w, o.h);
  ctx.restore();
  // Banca de madera.
  ctx.fillStyle = '#6b4a32';
  ctx.fillRect(0, FLOOR, W, H - FLOOR);
  ctx.fillStyle = '#8a6244';
  ctx.fillRect(0, FLOOR, W, 12);
  ctx.strokeStyle = 'rgb(40 24 12 / 0.35)';
  for (let y = FLOOR + 30; y < H; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(600, y + 6, 1300, y - 6, W, y + 3);
    ctx.stroke();
  }
  // Caja de cartón con cinta.
  const caja = OBJS[1]!;
  ctx.fillStyle = '#b48a58';
  ctx.fillRect(caja.x, caja.y, caja.w, caja.h);
  ctx.fillStyle = '#9c744a';
  ctx.fillRect(caja.x + caja.w - 26, caja.y, 26, caja.h);
  ctx.fillStyle = '#d8c49a';
  ctx.fillRect(caja.x + caja.w / 2 - 14, caja.y, 28, caja.h);
  // Repisa con escuadras y botellas.
  ctx.fillStyle = '#555';
  for (const bx of [200, 590]) {
    ctx.beginPath();
    ctx.moveTo(bx - 4, SHELF.y + SHELF.h);
    ctx.lineTo(bx + 4, SHELF.y + SHELF.h);
    ctx.lineTo(bx + 4, SHELF.y + SHELF.h + 60);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#8c5f3a';
  ctx.fillRect(SHELF.x, SHELF.y, SHELF.w, SHELF.h);
  for (const bt of BOTTLES) {
    bottlePath(ctx, bt);
    ctx.fillStyle = bt[3];
    ctx.fill();
    ctx.fillStyle = 'rgb(240 230 210 / 0.75)';
    ctx.fillRect(bt[0] - bt[1] / 2 + 3, SHELF.y - bt[2] * 0.45, bt[1] - 6, bt[2] * 0.22);
    ctx.fillStyle = 'rgb(255 255 255 / 0.25)';
    ctx.fillRect(bt[0] - bt[1] / 2 + 5, SHELF.y - bt[2] * 0.58, 4, bt[2] * 0.5);
  }
  // Cuadro: marco de madera y un paisaje apagado.
  const q = OBJS[3]!;
  ctx.fillStyle = '#3a2a1e';
  ctx.fillRect(q.x, q.y, q.w, q.h);
  const sky = ctx.createLinearGradient(0, q.y, 0, q.y + q.h);
  sky.addColorStop(0, '#c9b896');
  sky.addColorStop(1, '#8a9474');
  ctx.fillStyle = sky;
  ctx.fillRect(q.x + 18, q.y + 18, q.w - 36, q.h - 36);
  ctx.fillStyle = '#5f6e4c';
  ctx.beginPath();
  ctx.moveTo(q.x + 18, q.y + q.h - 18);
  ctx.quadraticCurveTo(q.x + 120, q.y + 90, q.x + 200, q.y + 150);
  ctx.quadraticCurveTo(q.x + 260, q.y + 120, q.x + q.w - 18, q.y + 140);
  ctx.lineTo(q.x + q.w - 18, q.y + q.h - 18);
  ctx.fill();
  // Televisor apagado.
  const tv = OBJS[4]!;
  ctx.fillStyle = '#141416';
  ctx.fillRect(tv.x, tv.y, tv.w, tv.h);
  ctx.fillStyle = '#0b0c10';
  ctx.fillRect(tv.x + 10, tv.y + 10, tv.w - 20, tv.h - 24);
  ctx.fillStyle = 'rgb(255 255 255 / 0.04)';
  ctx.beginPath();
  ctx.moveTo(tv.x + 10, tv.y + 10);
  ctx.lineTo(tv.x + 200, tv.y + 10);
  ctx.lineTo(tv.x + 60, tv.y + tv.h - 14);
  ctx.lineTo(tv.x + 10, tv.y + tv.h - 14);
  ctx.fill();
  // Bafle negro con conos.
  const bf = OBJS[5]!;
  ctx.fillStyle = '#1d1d20';
  ctx.fillRect(bf.x, bf.y, bf.w, bf.h);
  for (const [cy, r] of [
    [bf.y + 80, 46],
    [bf.y + 230, 70],
  ] as const) {
    ctx.fillStyle = '#2c2c30';
    ctx.beginPath();
    ctx.arc(bf.x + bf.w / 2, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(bf.x + bf.w / 2, cy, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

// ─── Personajes (movimiento armado a mano) ──────────────────────────────────

type Mode = 'run' | 'air' | 'cling' | 'idle' | 'strike' | 'down';
interface Pose {
  x: number;
  y: number;
  mode: Mode;
  face: 1 | -1;
  ph: number;
}
interface Actor {
  color: number;
  foe: boolean;
  at(t: number): Pose;
}
type Seg = [t0: number, t1: number, x0: number, y0: number, x1: number, y1: number, mode: Mode, face: 1 | -1, arc?: number];

function track(period: number, segs: Seg[]): (t: number) => Pose {
  return (t) => {
    const u = ((t % period) + period) % period;
    const s = segs.find((g) => u >= g[0] && u < g[1]) ?? segs[segs.length - 1]!;
    const k = Math.min(1, Math.max(0, (u - s[0]) / (s[1] - s[0])));
    const x = s[2] + (s[4] - s[2]) * k;
    const y = s[3] + (s[5] - s[3]) * k - (s[8] ?? 0) * 4 * k * (1 - k);
    return { x, y, mode: s[6], face: s[7], ph: t * 11 };
  };
}

const RED_PERIOD = 7;
const RED_HIT = 2.7;
const ACTORS: Actor[] = [
  {
    color: COL.red,
    foe: false,
    at: track(RED_PERIOD, [
      [0, 2.5, 560, FLOOR, 1170, FLOOR, 'run', 1],
      [2.5, 2.55, 1170, FLOOR, 1170, FLOOR, 'idle', 1],
      [2.55, 2.9, 1170, FLOOR, 1178, FLOOR, 'strike', 1],
      [2.9, 3.3, 1178, FLOOR, 1178, FLOOR, 'idle', 1],
      [3.3, 5.8, 1178, FLOOR, 560, FLOOR, 'run', -1],
      [5.8, 7, 560, FLOOR, 560, FLOOR, 'idle', 1],
    ]),
  },
  {
    color: COL.amber,
    foe: true,
    at: track(RED_PERIOD, [
      [0, 2.5, 1360, FLOOR, 1240, FLOOR, 'run', -1],
      [2.5, RED_HIT, 1240, FLOOR, 1240, FLOOR, 'idle', -1],
      [RED_HIT, 3.2, 1240, FLOOR, 1340, FLOOR, 'air', -1, 90],
      [3.2, 4.5, 1340, FLOOR, 1340, FLOOR, 'down', -1],
      [4.5, 7, 1355, FLOOR, 1360, FLOOR, 'idle', -1],
    ]),
  },
  {
    color: COL.green,
    foe: false,
    at: (t) => {
      const u = t % 6;
      const x = u < 3 ? 170 + 150 * u : 620 - 150 * (u - 3);
      let lift = 0;
      for (const [cx, , h] of BOTTLES) {
        const d = Math.abs(x - cx);
        if (d < 50) lift = Math.max(lift, (h + 25) * (1 - (d / 50) ** 2));
      }
      return { x, y: SHELF.y - lift, mode: lift > 8 ? 'air' : 'run', face: u < 3 ? 1 : -1, ph: t * 11 };
    },
  },
  {
    color: COL.blue,
    foe: false,
    at: track(6.4, [
      [0, 1, 1240, FLOOR, 1360, FLOOR, 'run', 1],
      [1, 1.4, 1360, FLOOR, 1384, 800, 'air', 1, 30],
      [1.4, 1.7, 1384, 800, 1384, 830, 'cling', 1],
      [1.7, 2.1, 1384, 830, 1320, 700, 'air', -1, 40],
      [2.1, 2.45, 1320, 700, 1384, 660, 'air', 1, 30],
      [2.45, 2.6, 1384, 660, 1384, 668, 'cling', 1],
      [2.6, 3, 1384, 668, 1440, 620, 'air', 1, 50],
      [3, 4, 1440, 620, 1550, 620, 'run', 1],
      [4, 4.6, 1550, 620, 1550, 620, 'idle', 1],
      [4.6, 5.3, 1550, 620, 1640, FLOOR, 'air', 1, 60],
      [5.3, 6.4, 1640, FLOOR, 1240, FLOOR, 'run', -1],
    ]),
  },
  {
    color: COL.amber,
    foe: true,
    at: (t) => {
      const u = t % 5;
      const x = u < 2.5 ? 830 + 104 * u : 1090 - 104 * (u - 2.5);
      return { x, y: 250, mode: 'run', face: u < 2.5 ? 1 : -1, ph: t * 8 };
    },
  },
  { color: COL.amber, foe: true, at: (t) => ({ x: 345, y: 840 - Math.abs(Math.sin(t * 2)) * 3, mode: 'idle', face: -1, ph: t }) },
  {
    color: COL.amber,
    foe: true,
    at: (t) => {
      const u = t % 8;
      const x = u < 4 ? 1290 + 90 * u : 1650 - 90 * (u - 4);
      return { x, y: 170, mode: 'run', face: u < 4 ? 1 : -1, ph: t * 8 };
    },
  },
];

type P = [number, number];
interface Figure {
  segs: [P, P][];
  head: [number, number, number];
  weapon: [P, P] | null;
  horns: [P, P][];
}

/** Huesos de un stickman en una pose (x, y = pies). */
function figure(p: Pose, foe: boolean): Figure {
  const f = p.face;
  const s = 1.3;
  let hip: P = [p.x, p.y - 50 * s];
  let neck: P = [p.x + f * 4, p.y - 92 * s];
  let head: P = [p.x + f * 6, p.y - 108 * s];
  let feet: [P, P];
  let knees: [P, P];
  let hands: [P, P];
  let elbows: [P, P];
  let weapon: [P, P] | null = null;
  const sw = Math.sin(p.ph);
  if (p.mode === 'down') {
    hip = [p.x, p.y - 10];
    neck = [p.x - f * 50, p.y - 12];
    head = [p.x - f * 70, p.y - 14];
    feet = [
      [p.x + f * 62, p.y - 4],
      [p.x + f * 58, p.y - 18],
    ];
    knees = [
      [p.x + f * 30, p.y - 8],
      [p.x + f * 30, p.y - 22],
    ];
    elbows = [
      [neck[0] + f * 10, p.y - 30],
      [neck[0] + f * 20, p.y - 4],
    ];
    hands = [
      [neck[0] + f * 26, p.y - 38],
      [neck[0] + f * 40, p.y - 2],
    ];
  } else if (p.mode === 'cling') {
    hip = [p.x - f * 2, p.y - 50 * s];
    neck = [p.x, p.y - 92 * s];
    head = [p.x - f * 4, p.y - 108 * s];
    feet = [
      [p.x + f * 12, p.y - 6],
      [p.x + f * 12, p.y - 34],
    ];
    knees = [
      [p.x - f * 10, p.y - 30],
      [p.x - f * 8, p.y - 52],
    ];
    elbows = [
      [p.x + f * 4, p.y - 140],
      [p.x - f * 12, p.y - 100],
    ];
    hands = [
      [p.x + f * 13, p.y - 160],
      [p.x - f * 20, p.y - 78],
    ];
  } else if (p.mode === 'air') {
    feet = [
      [hip[0] - f * 16, hip[1] + 40],
      [hip[0] + f * 6, hip[1] + 46],
    ];
    knees = [
      [hip[0] + f * 10, hip[1] + 22],
      [hip[0] + f * 24, hip[1] + 18],
    ];
    elbows = [
      [neck[0] - f * 26, neck[1] - 10],
      [neck[0] + f * 26, neck[1] + 4],
    ];
    hands = [
      [neck[0] - f * 44, neck[1] - 30],
      [neck[0] + f * 50, neck[1] - 8],
    ];
  } else if (p.mode === 'strike') {
    hip = [p.x + f * 4, p.y - 46 * s];
    neck = [p.x + f * 22, p.y - 86 * s];
    head = [p.x + f * 30, p.y - 101 * s];
    feet = [
      [p.x - f * 34, p.y],
      [p.x + f * 40, p.y],
    ];
    knees = [
      [p.x - f * 16, p.y - 30],
      [p.x + f * 30, p.y - 34],
    ];
    elbows = [
      [neck[0] - f * 26, neck[1] + 20],
      [neck[0] + f * 30, neck[1] + 4],
    ];
    hands = [
      [neck[0] - f * 40, neck[1] + 40],
      [neck[0] + f * 60, neck[1] + 2],
    ];
  } else if (p.mode === 'run') {
    const leg = (k: number): [P, P] => {
      const a = p.ph + k * Math.PI;
      const fx = hip[0] + f * Math.sin(a) * 30;
      const fy = p.y - Math.max(0, Math.cos(a)) * 16;
      return [
        [(hip[0] + fx) / 2 + f * 12, (hip[1] + fy) / 2 - 2],
        [fx, fy],
      ];
    };
    const [kb, fb] = leg(0);
    const [kf, ff] = leg(1);
    knees = [kb, kf];
    feet = [fb, ff];
    hip = [p.x + f * 4, p.y - 49 * s];
    neck = [p.x + f * 14, p.y - 90 * s];
    head = [p.x + f * 20, p.y - 106 * s];
    elbows = [
      [neck[0] - f * sw * 18, neck[1] + 26],
      [neck[0] + f * sw * 18, neck[1] + 26],
    ];
    hands = [
      [neck[0] - f * sw * 30 + f * 8, neck[1] + 46],
      [neck[0] + f * sw * 30 + f * 8, neck[1] + 46],
    ];
  } else {
    const breath = Math.sin(p.ph * 0.4) * 2;
    neck = [neck[0], neck[1] + breath];
    head = [head[0], head[1] + breath];
    feet = [
      [p.x - 18, p.y],
      [p.x + 18, p.y],
    ];
    knees = [
      [p.x - 14, p.y - 30],
      [p.x + 16, p.y - 30],
    ];
    elbows = [
      [neck[0] - f * 14, neck[1] + 30],
      [neck[0] + f * 22, neck[1] + 26],
    ];
    hands = [
      [neck[0] - f * 18, neck[1] + 58],
      [neck[0] + f * 38, neck[1] + 40],
    ];
  }
  const hand = hands[1];
  if (!foe || p.mode !== 'down') {
    const ang =
      p.mode === 'strike' ? 0 : p.mode === 'cling' ? -Math.PI / 2 : p.mode === 'air' ? -0.5 : p.mode === 'down' ? 0.3 : -1.1;
    const dx = Math.cos(ang) * f;
    const dy = Math.sin(ang);
    weapon = [
      [hand[0] - dx * 8, hand[1] - dy * 8],
      [hand[0] + dx * 58, hand[1] + dy * 58],
    ];
  }
  const segs: [P, P][] = [
    [hip, neck],
    [hip, knees[0]],
    [knees[0], feet[0]],
    [hip, knees[1]],
    [knees[1], feet[1]],
    [neck, elbows[0]],
    [elbows[0], hands[0]],
    [neck, elbows[1]],
    [elbows[1], hands[1]],
  ];
  const r = 15;
  const horns: [P, P][] = foe
    ? [
        [
          [head[0] - 9, head[1] - 10],
          [head[0] - 16, head[1] - 28],
        ],
        [
          [head[0] + 9, head[1] - 10],
          [head[0] + 16, head[1] - 28],
        ],
      ]
    : [];
  return { segs, head: [head[0], head[1], r], weapon, horns };
}

// ─── Tinta y chispas (deterministas: se pueden congelar en un tiempo) ──────

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}
interface Splat {
  x: number;
  y: number;
  r: number;
  drip: number;
  color: number;
}
interface Spark {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  a: number;
  color: number;
}

function inkAt(t: number): Splat[] {
  const out: Splat[] = [];
  const hits = Math.floor((t - RED_HIT - 0.5) / RED_PERIOD) + 1;
  for (let k = Math.max(0, hits - 6); k < hits; k++) {
    const r = rng(k * 7 + 3);
    for (let i = 0; i < 5; i++) out.push({ x: 1220 + r() * 160, y: FLOOR, r: 5 + r() * 9, drip: r() < 0.4 ? 10 + r() * 24 : 0, color: COL.amber });
  }
  // Manchas viejas de otras peleas, para que la escena se vea jugada.
  const r = rng(99);
  for (let i = 0; i < 6; i++) out.push({ x: 820 + r() * 280, y: 250, r: 4 + r() * 7, drip: r() < 0.5 ? 14 + r() * 30 : 0, color: COL.amber });
  for (let i = 0; i < 4; i++) out.push({ x: 1420 + r() * 150, y: 620, r: 4 + r() * 6, drip: r() < 0.5 ? 20 + r() * 40 : 0, color: COL.blue });
  return out;
}

function sparksAt(t: number): Spark[] {
  const u = (((t - RED_HIT) % RED_PERIOD) + RED_PERIOD) % RED_PERIOD;
  if (u > 0.6) return [];
  const k = Math.floor((t - RED_HIT) / RED_PERIOD);
  const r = rng(k * 13 + 5);
  const out: Spark[] = [];
  for (let i = 0; i < 26; i++) {
    const ang = -Math.PI * (0.05 + r() * 0.9);
    const sp = 300 + r() * 700;
    const vx = Math.cos(ang) * sp * (r() < 0.8 ? 1 : -1);
    const vy = Math.sin(ang) * sp;
    const x = 1236 + vx * u;
    const y = FLOOR - 70 + vy * u + 900 * u * u;
    out.push({ x0: x, y0: y, x1: x - vx * 0.025, y1: y - (vy + 1800 * u) * 0.025, a: 1 - u / 0.6, color: i % 3 ? COL.amber : COL.white });
  }
  return out;
}

// ─── Dibujo: neón (vectores con resplandor) ─────────────────────────────────

const PAD = 8;

function neonStructures(g: Graphics, full: boolean): void {
  for (const o of OBJS) {
    const x1 = o.x - PAD;
    const x2 = o.x + o.w + PAD;
    const y1 = o.y - PAD;
    const y2 = o.y + o.h + PAD;
    if (full && o.name !== 'banca') {
      g.rect(x1, y1, x2 - x1, y2 - y1).stroke({ width: 2, color: COL.gray, alpha: 0.55 });
    }
    if (o.walk) {
      // Borde que se pisa: línea blanca gruesa con remates.
      g.moveTo(x1 - 6, y1).lineTo(x2 + 6, y1).stroke({ width: 5, color: COL.white, cap: 'round' });
      g.moveTo(x1 - 6, y1).lineTo(x1 - 6, y1 + 14).stroke({ width: 3, color: COL.white, cap: 'round' });
      g.moveTo(x2 + 6, y1).lineTo(x2 + 6, y1 + 14).stroke({ width: 3, color: COL.white, cap: 'round' });
    }
    if (o.climb) {
      // Marcas de agarre a los costados.
      for (let y = y1 + 26; y < Math.min(y2, FLOOR) - 10; y += 30) {
        g.moveTo(x1 - 14, y).lineTo(x1 - 2, y).stroke({ width: 3, color: COL.white, alpha: 0.85, cap: 'round' });
        g.moveTo(x2 + 2, y).lineTo(x2 + 14, y).stroke({ width: 3, color: COL.white, alpha: 0.85, cap: 'round' });
      }
    }
  }
  if (full) {
    for (const bt of BOTTLES) {
      const pts = bottlePath(null, bt);
      const out = pts.map((v, i) => (i % 2 ? v + (v < SHELF.y ? -5 : 0) : v + (v < bt[0] ? -5 : 5)));
      g.poly(out, true).stroke({ width: 2, color: COL.gray, alpha: 0.5 });
    }
  }
}

function neonFigure(g: Graphics, fig: Figure, color: number, foe: boolean): void {
  for (const [a, b] of fig.segs) g.moveTo(a[0], a[1]).lineTo(b[0], b[1]).stroke({ width: foe ? 7 : 9, color, cap: 'round', join: 'round' });
  const [hx, hy, r] = fig.head;
  if (foe) {
    g.circle(hx, hy, r).fill({ color: 0x000000 }).stroke({ width: 5, color });
    for (const [a, b] of fig.horns) g.moveTo(a[0], a[1]).lineTo(b[0], b[1]).stroke({ width: 5, color, cap: 'round' });
  } else {
    g.circle(hx, hy, r).fill({ color });
  }
  if (fig.weapon) {
    const [a, b] = fig.weapon;
    g.moveTo(a[0], a[1]).lineTo(b[0], b[1]).stroke({ width: 4, color: foe ? color : COL.white, cap: 'round' });
  }
}

function neonInk(g: Graphics, ink: Splat[]): void {
  for (const s of ink) {
    g.ellipse(s.x, s.y - 3, s.r * 1.6, s.r * 0.55).fill({ color: s.color, alpha: 0.9 });
    if (s.drip) g.moveTo(s.x, s.y).lineTo(s.x, s.y + s.drip).stroke({ width: 3, color: s.color, alpha: 0.8, cap: 'round' });
  }
}

function neonSparks(g: Graphics, sparks: Spark[]): void {
  for (const s of sparks) g.moveTo(s.x0, s.y0).lineTo(s.x1, s.y1).stroke({ width: 3, color: s.color, alpha: s.a, cap: 'round' });
}

/** Luz del color de cada héroe sobre la pared (círculos muy tenues apilados, sin resplandor). */
function heroLights(g: Graphics, t: number): void {
  for (const a of ACTORS) {
    if (a.foe) continue;
    const p = a.at(t);
    for (let i = 0; i < 9; i++) g.circle(p.x, p.y - 70, 40 + i * 26).fill({ color: a.color, alpha: 0.022 });
  }
}

// ─── Dibujo: LED (pared de 320 × 180 puntos, tramado y paleta corta) ───────

const PALETTE = [
  [0, 0, 0],
  [18, 10, 48],
  [34, 18, 84],
  [20, 46, 120],
  [46, 107, 255],
  [140, 175, 255],
  [64, 30, 140],
  [128, 80, 230],
  [60, 60, 70],
  [154, 154, 154],
  [242, 242, 242],
  [255, 45, 85],
  [120, 20, 40],
  [0, 255, 133],
  [0, 110, 60],
  [255, 176, 32],
  [120, 80, 14],
  [255, 61, 203],
  [110, 26, 90],
] as const;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function quantize(ctx: CanvasRenderingContext2D): void {
  const img = ctx.getImageData(0, 0, LW, LH);
  const d = img.data;
  for (let y = 0; y < LH; y++) {
    for (let x = 0; x < LW; x++) {
      const i = (y * LW + x) * 4;
      const n = (BAYER[(y & 3) * 4 + (x & 3)]! / 16 - 0.47) * 44;
      const r = d[i]! + n;
      const g = d[i + 1]! + n;
      const b = d[i + 2]! + n;
      let best = 0;
      let bd = Infinity;
      for (let k = 0; k < PALETTE.length; k++) {
        const c = PALETTE[k]!;
        const dr = r - c[0];
        const dg = g - c[1];
        const db = b - c[2];
        const dist = dr * dr * 0.35 + dg * dg * 0.45 + db * db * 0.2;
        if (dist < bd) {
          bd = dist;
          best = k;
        }
      }
      const c = PALETTE[best]!;
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

function ledBackground(ctx: CanvasRenderingContext2D, t: number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1a0e44');
  sky.addColorStop(0.6, '#0c0a26');
  sky.addColorStop(1, '#05050d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // Barrido raster que baja despacio (el estilo LED aprobado por el dueño).
  const sy = ((t * 240) % (H + 300)) - 150;
  const band = ctx.createLinearGradient(0, sy - 120, 0, sy + 120);
  band.addColorStop(0, 'rgb(46 107 255 / 0)');
  band.addColorStop(0.5, 'rgb(90 130 255 / 0.32)');
  band.addColorStop(1, 'rgb(46 107 255 / 0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, sy - 120, W, 240);
  // Puntos que titilan.
  const r = rng(5);
  for (let i = 0; i < 70; i++) {
    const x = r() * W;
    const y = r() * FLOOR * 0.9;
    const on = Math.sin(t * (1 + r() * 3) + i) > 0.4;
    if (on) {
      ctx.fillStyle = 'rgb(140 175 255 / 0.9)';
      ctx.fillRect(x, y, CELL, CELL);
    }
  }
}

/** Halo de luz detrás de cada objeto (como si estuviera retroiluminado) y el objeto en negro. */
function ledStructures(ctx: CanvasRenderingContext2D, edges: boolean): void {
  for (const o of OBJS) {
    if (o.name === 'banca') continue;
    for (const [grow, a] of [
      [54, 0.18],
      [34, 0.28],
      [18, 0.45],
    ] as const) {
      ctx.fillStyle = `rgb(128 80 230 / ${a})`;
      ctx.beginPath();
      ctx.roundRect(o.x - grow, o.y - grow, o.w + grow * 2, o.h + grow * 2, grow);
      ctx.fill();
    }
  }
  for (const bt of BOTTLES) {
    bottlePath(ctx, bt);
    ctx.lineWidth = 26;
    ctx.strokeStyle = 'rgb(128 80 230 / 0.4)';
    ctx.stroke();
  }
  ctx.fillStyle = '#000';
  for (const o of OBJS) ctx.fillRect(o.x - 4, o.y - 4, o.w + 8, o.h + 8);
  for (const bt of BOTTLES) {
    bottlePath(ctx, bt);
    ctx.fill();
  }
  ctx.lineCap = 'butt';
  for (const o of OBJS) {
    if (o.name !== 'banca') {
      ctx.strokeStyle = 'rgb(154 154 154 / 0.8)';
      ctx.lineWidth = CELL;
      ctx.strokeRect(o.x - 9, o.y - 9, o.w + 18, o.h + 18);
    }
    if (edges && o.walk) {
      ctx.fillStyle = '#f2f2f2';
      ctx.fillRect(o.x - 18, o.y - 14, o.w + 36, CELL * 1.6);
    }
    if (edges && o.climb) {
      ctx.fillStyle = '#f2f2f2';
      for (let y = o.y + 18; y < Math.min(o.y + o.h, FLOOR) - 8; y += 30) {
        ctx.fillRect(o.x - 26, y, CELL * 2, CELL);
        ctx.fillRect(o.x + o.w + 14, y, CELL * 2, CELL);
      }
    }
  }
}

function ledFigure(ctx: CanvasRenderingContext2D, fig: Figure, color: number, foe: boolean): void {
  ctx.strokeStyle = css(color);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 11;
  ctx.beginPath();
  for (const [a, b] of fig.segs) {
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
  }
  ctx.stroke();
  const [hx, hy, r] = fig.head;
  ctx.beginPath();
  ctx.arc(hx, hy, r + 2, 0, Math.PI * 2);
  if (foe) {
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.beginPath();
    for (const [a, b] of fig.horns) {
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
    }
    ctx.stroke();
  } else {
    ctx.fillStyle = css(color);
    ctx.fill();
  }
  if (fig.weapon) {
    ctx.strokeStyle = foe ? css(color) : '#f2f2f2';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(fig.weapon[0][0], fig.weapon[0][1]);
    ctx.lineTo(fig.weapon[1][0], fig.weapon[1][1]);
    ctx.stroke();
  }
}

function ledLights(ctx: CanvasRenderingContext2D, t: number): void {
  for (const a of ACTORS) {
    if (a.foe) continue;
    const p = a.at(t);
    const gr = ctx.createRadialGradient(p.x, p.y - 70, 10, p.x, p.y - 70, 200);
    gr.addColorStop(0, css(a.color, 0.16));
    gr.addColorStop(1, css(a.color, 0));
    ctx.fillStyle = gr;
    ctx.fillRect(p.x - 240, p.y - 310, 480, 480);
  }
}

function ledInkAndSparks(ctx: CanvasRenderingContext2D, ink: Splat[], sparks: Spark[]): void {
  for (const s of ink) {
    ctx.fillStyle = css(s.color);
    ctx.beginPath();
    ctx.ellipse(s.x, s.y - 3, s.r * 1.6, Math.max(CELL * 0.6, s.r * 0.55), 0, 0, Math.PI * 2);
    ctx.fill();
    if (s.drip) ctx.fillRect(s.x - 3, s.y, CELL, s.drip);
  }
  ctx.lineWidth = 8;
  for (const s of sparks) {
    ctx.strokeStyle = css(s.color, s.a);
    ctx.beginPath();
    ctx.moveTo(s.x0, s.y0);
    ctx.lineTo(s.x1, s.y1);
    ctx.stroke();
  }
}

// ─── Armado ─────────────────────────────────────────────────────────────────

const INFO: Record<Style, [string, string]> = {
  neon: ['1 · Neón', 'Los objetos reales se trazan con líneas de luz por fuera del borde. Personajes de neón con resplandor.'],
  led: ['2 · Pantalla LED', 'Toda la pared es un muro de LED: halo detrás de cada objeto, personajes en pixel art.'],
  mezcla: ['3 · Mezcla', 'Fondo y halos de LED; los bordes que se pisan, los personajes y los golpes en neón.'],
};
const AMBIENT: Record<Light, number> = { oscuro: 0x17130f, luces: 0x3a3024 };

async function main(): Promise<void> {
  const q = new URLSearchParams(location.search);
  let style: Style = (['neon', 'led', 'mezcla'] as const).find((s) => s === q.get('estilo')) ?? 'neon';
  let view: View = q.get('vista') === 'cruda' ? 'cruda' : 'pared';
  let light: Light = q.get('luz') === 'luces' ? 'luces' : 'oscuro';
  const frozen = q.has('t') ? Number(q.get('t')) : null;
  let paused = false;

  const app = new Application();
  await app.init({ width: W, height: H, background: 0x000000, antialias: true, preference: 'webgl', autoDensity: false, resolution: 1 });
  document.getElementById('stage')!.appendChild(app.canvas);

  // Lo que sale del proyector se arma aparte y después se "proyecta" sobre la pared.
  const proj = new Container();
  const wash = new Graphics();
  const ledCanvas = document.createElement('canvas');
  ledCanvas.width = LW;
  ledCanvas.height = LH;
  const lctx = ledCanvas.getContext('2d', { willReadFrequently: true })!;
  const ledTex = Texture.from(ledCanvas);
  ledTex.source.scaleMode = 'nearest';
  const ledSprite = new Sprite(ledTex);
  ledSprite.scale.set(CELL);
  const dot = document.createElement('canvas');
  dot.width = CELL;
  dot.height = CELL;
  const dctx = dot.getContext('2d')!;
  const dimg = dctx.createImageData(CELL, CELL);
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const dd = Math.hypot(x - (CELL - 1) / 2, y - (CELL - 1) / 2);
      const v = dd < 2 ? 255 : dd < 2.8 ? 120 : 40;
      const i = (y * CELL + x) * 4;
      dimg.data.set([v, v, v, 255], i);
    }
  }
  dctx.putImageData(dimg, 0, 0);
  const dotTex = Texture.from(dot);
  dotTex.source.scaleMode = 'nearest';
  const ledMask = new TilingSprite({ texture: dotTex, width: W, height: H });
  ledMask.blendMode = 'multiply';
  const ledLayer = new Container();
  ledLayer.addChild(ledSprite, ledMask);
  const lights = new Graphics();
  const neon = new Graphics();
  const neonLayer = new Container();
  neonLayer.addChild(neon);
  neonLayer.filters = [new AdvancedBloomFilter({ threshold: 0.18, bloomScale: 1.5, brightness: 1.05, blur: 9, quality: 7 })];
  neonLayer.filterArea = new Rectangle(0, 0, W, H);
  proj.addChild(wash, ledLayer, lights, neonLayer);
  const projRT = RenderTexture.create({ width: W, height: H });

  // La pared: luz del bar + luz del proyector, multiplicadas por el color de la pared.
  const ambient = new Graphics();
  const projSprite = new Sprite(projRT);
  projSprite.blendMode = 'add';
  const wall = new Sprite(Texture.from(paintRealWall()));
  wall.blendMode = 'multiply';
  app.stage.addChild(ambient, projSprite, wall);

  const label = document.getElementById('label')!;
  const relabel = () => {
    const [name, desc] = INFO[style];
    label.innerHTML = `<b>${name}</b><br>${desc}<br>${view === 'pared' ? 'Sobre la pared (bar ' + light + ')' : 'Solo lo que sale del proyector'} · 1 2 3 estilo · W pared · L luz · Espacio pausa`;
    ambient.clear().rect(0, 0, W, H).fill(AMBIENT[light]);
    ambient.visible = wall.visible = view === 'pared';
    projSprite.blendMode = view === 'pared' ? 'add' : 'normal';
  };
  relabel();
  addEventListener('keydown', (e) => {
    if (e.key === '1') style = 'neon';
    else if (e.key === '2') style = 'led';
    else if (e.key === '3') style = 'mezcla';
    else if (e.key === 'w' || e.key === 'W') view = view === 'pared' ? 'cruda' : 'pared';
    else if (e.key === 'l' || e.key === 'L') light = light === 'oscuro' ? 'luces' : 'oscuro';
    else if (e.key === ' ') paused = !paused;
    else return;
    relabel();
  });

  const start = performance.now();
  let t = frozen ?? 0;
  app.ticker.add(() => {
    if (frozen === null && !paused) t = (performance.now() - start) / 1000;
    const ink = inkAt(t);
    const sparks = sparksAt(t);
    const figs = ACTORS.map((a) => ({ a, fig: figure(a.at(t), a.foe) }));

    wash.clear();
    lights.clear();
    neon.clear();
    const useLed = style !== 'neon';
    ledLayer.visible = useLed;
    if (style === 'neon') {
      // Un velo azul oscuro: la pared no queda "apagada" y el neón resalta.
      wash.rect(0, 0, W, FLOOR).fill({ color: 0x0a0c2a });
      heroLights(lights, t);
      neonStructures(neon, true);
      neonInk(neon, ink);
      for (const { a, fig } of figs) neonFigure(neon, fig, a.color, a.foe);
      neonSparks(neon, sparks);
    } else {
      lctx.setTransform(1, 0, 0, 1, 0, 0);
      lctx.clearRect(0, 0, LW, LH);
      lctx.setTransform(1 / CELL, 0, 0, 1 / CELL, 0, 0);
      ledBackground(lctx, t);
      ledLights(lctx, t);
      ledStructures(lctx, style === 'led');
      if (style === 'led') {
        ledInkAndSparks(lctx, ink, sparks);
        for (const { a, fig } of figs) ledFigure(lctx, fig, a.color, a.foe);
      }
      lctx.setTransform(1, 0, 0, 1, 0, 0);
      quantize(lctx);
      ledTex.source.update();
      if (style === 'mezcla') {
        neonStructures(neon, false);
        neonInk(neon, ink);
        for (const { a, fig } of figs) neonFigure(neon, fig, a.color, a.foe);
        neonSparks(neon, sparks);
      }
    }
    app.renderer.render({ container: proj, target: projRT, clear: true, clearColor: 0x000000 });
  });
  (window as unknown as { __ready: boolean }).__ready = true;
}

void main();
