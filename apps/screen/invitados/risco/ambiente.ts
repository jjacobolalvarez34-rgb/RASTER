// Ambiente de RISCO: lo que hace que la subida se sienta viva y húmeda. Inspiración de clima y
// fluidez (lluvia que va y viene, cosas colgando que se mueven con peso, agua que responde), con
// arte y formas propias de RASTER. Todo barato para el procesador (el PC del bar puede no tener
// gráfica): lo que no cambia se dibuja una vez, lo que se mueve son píxeles sueltos y líneas.
//
// Reglas de calma (D-054): nada de relámpagos ni destellos; la luz cambia en decenas de segundos.

import { cellAt, DT, TILE } from '../../../../packages/games/risco/physics.ts';
import type { RoomData } from '../../../../packages/games/risco/game.ts';
import { COLS, ROWS } from '../../../../packages/games/risco/levels.ts';

const VW = COLS * TILE;
const VH = ROWS * TILE;

// Colores de la marca (docs/marca/tokens.css) con transparencia.
const BLUE_T = [92, 139, 255] as const; // #5C8BFF
const WHITE = [242, 242, 242] as const; // #F2F2F2
const rgba = (c: readonly number[], a: number) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;

/** Umbrales de Bayer 4×4: el tramado que usa todo el juego para degradar sin bandas. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bayer = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)]!;

function rng(seed: number): () => number {
  let s = (seed * 9301 + 49297) % 233280 || 1;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

const solidAt = (data: RoomData, x: number, y: number) => {
  const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
  if (cy < 0 || cy >= ROWS) return false;
  return cellAt(data.room, cx, cy) === '#';
};

// ---- Cuerdas con peso (raíces y cadenas): verlet, empujadas por el viento y el personaje ----
export interface Rope {
  x: Float32Array;
  y: Float32Array;
  ox: Float32Array;
  oy: Float32Array;
  seg: number;
  kind: 'raiz' | 'cadena';
}
function makeRope(x: number, y: number, len: number, kind: Rope['kind']): Rope {
  const seg = kind === 'cadena' ? 3 : 2;
  const n = Math.max(3, Math.round(len / seg) + 1);
  const r: Rope = { x: new Float32Array(n), y: new Float32Array(n), ox: new Float32Array(n), oy: new Float32Array(n), seg, kind };
  for (let i = 0; i < n; i++) {
    r.x[i] = r.ox[i] = x;
    r.y[i] = r.oy[i] = y + i * seg;
  }
  return r;
}

// ---- Agua con resortes: la superficie de cada estanque es una fila de resortes unidos ----
export interface Pool {
  x0: number;
  y: number;
  h: Float32Array;
  v: Float32Array;
}

// ---- Gotera: una gota que se forma bajo un techo, cae y salpica ----
interface Drip {
  x: number;
  y0: number;
  land: number;
  water: boolean;
  t: number;
  grow: number;
  y: number;
  vy: number;
  falling: boolean;
}

export interface Polilla {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  retarget: number;
  ph: number;
}

/** Lo que cada sala tiene de ambiente; se arma una vez al crear el nivel. */
export interface RoomAmbient {
  ropes: Rope[];
  pools: Pool[];
  drips: Drip[];
  moths: Polilla[];
  /** Haces de luz en diagonal desde arriba. */
  shafts: { x: number; w: number; slant: number; reach: number }[];
  /** Los haces ya dibujados (tramados, con los bordes suaves): se hacen una vez por sala. */
  rays: { img: HTMLCanvasElement; x: number }[];
  /** Luz del aire del bioma y colores de lo que cuelga (claro y oscuro). */
  light: readonly [number, number, number];
  hang: readonly [string, string];
  /** Sala de fuego: las goteras son gotas tibias, no agua. */
  warm: boolean;
  /** Cadenas grandes del fondo (lejos, se mecen lentas) y luces lejanas que respiran. */
  bgChains: { x: number; len: number; amp: number; w: number; ph: number }[];
  bgLights: { x: number; y: number; ph: number; p: number }[];
  /** Caídas de agua lejanas (detrás de la niebla). */
  falls: { x: number; y: number; len: number; w: number }[];
  /** Tramos de piso con aire arriba: brillan mojados cuando llueve. */
  wet: { x: number; y: number; w: number }[];
  /** Puntas de repisas por donde chorrea el agua cuando llueve fuerte. */
  spouts: { x: number; y: number; land: number; ph: number; side: number }[];
}

/** Arma el ambiente de una sala. `vines` son las raíces que ya eligió el dibujo de la sala. */
export function buildAmbient(data: RoomData, seed: number, vines: { x: number; y: number; len: number }[], light: readonly [number, number, number] = BLUE_T, hang: readonly [string, string] = ['#193B8C', '#0F2457']): RoomAmbient {
  const rnd = rng(seed * 7 + 3);
  const room = data.room;
  const ropes = vines.map((v) => makeRope(v.x + 0.5, v.y, v.len, 'raiz'));
  // Cadenas largas: cuelgan de techos con mucho aire debajo (como mucho 3 por sala).
  const spots: { x: number; y: number; free: number }[] = [];
  for (let cy = 0; cy < ROWS - 1; cy++)
    for (let cx = 1; cx < COLS - 1; cx++) {
      if (cellAt(room, cx, cy) !== '#' || cellAt(room, cx, cy + 1) !== '.') continue;
      let free = 0;
      while (cy + 1 + free < ROWS && cellAt(room, cx, cy + 1 + free) === '.') free++;
      if (free >= 5) spots.push({ x: cx * TILE + 8, y: (cy + 1) * TILE, free });
    }
  for (let i = 0; i < 3 && spots.length; i++) {
    const s = spots.splice(Math.floor(rnd() * spots.length), 1)[0]!;
    if (ropes.some((r) => Math.abs(r.x[0]! - s.x) < 20 && Math.abs(r.y[0]! - s.y) < 4)) continue;
    ropes.push(makeRope(s.x, s.y, Math.min(s.free * TILE - 10, 36 + rnd() * 60), 'cadena'));
  }

  // Estanques: tramos seguidos de superficie de agua.
  const pools: Pool[] = [];
  for (let cy = 0; cy < ROWS; cy++) {
    let start = -1;
    for (let cx = 0; cx <= COLS; cx++) {
      const surf = cx < COLS && cellAt(room, cx, cy) === '~' && cellAt(room, cx, cy - 1) !== '~';
      if (surf && start < 0) start = cx;
      if (!surf && start >= 0) {
        const w = (cx - start) * TILE;
        pools.push({ x0: start * TILE, y: cy * TILE, h: new Float32Array(w), v: new Float32Array(w) });
        start = -1;
      }
    }
  }

  // Goteras: bajo techos, donde la gota tiene por dónde caer.
  const drips: Drip[] = [];
  const cand: { x: number; y: number }[] = [];
  for (let cy = 0; cy < ROWS - 2; cy++)
    for (let cx = 1; cx < COLS - 1; cx++) if (cellAt(room, cx, cy) === '#' && cellAt(room, cx, cy + 1) === '.') cand.push({ x: cx * TILE + 2 + Math.floor(rnd() * 12), y: (cy + 1) * TILE });
  for (let i = 0; i < 7 && cand.length; i++) {
    const c = cand.splice(Math.floor(rnd() * cand.length), 1)[0]!;
    let land = VH + 8, water = false;
    for (let y = Math.floor(c.y / TILE); y < ROWS; y++) {
      const cell = cellAt(room, Math.floor(c.x / TILE), y);
      if (cell === '#' || cell === '^' || cell === '~') {
        land = y * TILE;
        water = cell === '~';
        break;
      }
    }
    drips.push({ x: c.x, y0: c.y, land, water, t: rnd() * 4, grow: 1.5 + rnd() * 3, y: c.y, vy: 0, falling: false });
  }

  // Polillas: unas pocas, en el aire.
  const moths: Polilla[] = [];
  for (let tries = 0; moths.length < 6 && tries < 200; tries++) {
    const x = 20 + rnd() * (VW - 40), y = 20 + rnd() * (VH - 60);
    if (solidAt(data, x, y) || cellAt(room, Math.floor(x / TILE), Math.floor(y / TILE)) !== '.') continue;
    moths.push({ x, y, vx: 0, vy: 0, tx: x, ty: y, retarget: rnd() * 3, ph: rnd() * 6.28 });
  }

  const bgChains = Array.from({ length: 4 }, () => ({ x: rnd() * VW, len: 70 + rnd() * 170, amp: 0.02 + rnd() * 0.04, w: 0.25 + rnd() * 0.3, ph: rnd() * 6.28 }));
  const bgLights = Array.from({ length: 9 }, () => ({ x: rnd() * VW, y: 20 + rnd() * VH * 0.55, ph: rnd() * 6.28, p: 5 + rnd() * 9 }));
  const shafts = Array.from({ length: 2 + Math.floor(rnd() * 2) }, () => ({ x: rnd() * VW * 1.1 - 60, w: 22 + rnd() * 46, slant: 0.28 + rnd() * 0.2, reach: 0.6 + rnd() * 0.35 }));
  const wet: RoomAmbient['wet'] = [];
  const spouts: RoomAmbient['spouts'] = [];
  for (let cy = 1; cy < ROWS; cy++) {
    let start = -1;
    for (let cx = 0; cx <= COLS; cx++) {
      const top = cx < COLS && cellAt(room, cx, cy) === '#' && cellAt(room, cx, cy - 1) === '.';
      if (top && start < 0) start = cx;
      if (!top && start >= 0) {
        wet.push({ x: start * TILE, y: cy * TILE, w: (cx - start) * TILE });
        // Las puntas que dan al vacío chorrean.
        for (const [ex, side] of [[start - 1, -1], [cx, 1]] as const) {
          // Solo repisas delgadas (debajo de la punta hay aire): en un pilar el agua bajaría pegada a la pared.
          const tip = side < 0 ? start : cx - 1;
          if (ex < 1 || ex >= COLS - 1 || cellAt(room, ex, cy) !== '.' || cellAt(room, ex, cy + 1) !== '.' || cellAt(room, tip, cy + 1) === '#') continue;
          let land = VH + 8;
          for (let y = cy + 1; y < ROWS; y++) {
            const cell = cellAt(room, ex, y);
            if (cell !== '.') {
              land = y * TILE;
              break;
            }
          }
          if (land - cy * TILE > TILE * 2 && rnd() < 0.6) spouts.push({ x: side < 0 ? start * TILE : cx * TILE - 1, y: cy * TILE + 1, land, ph: rnd() * 10, side });
        }
        start = -1;
      }
    }
  }
  const falls = Array.from({ length: Math.floor(rnd() * 3) }, () => ({ x: rnd() * VW, y: rnd() * VH * 0.3, len: 80 + rnd() * 160, w: 2 + Math.floor(rnd() * 4) }));
  return { ropes, pools, drips, moths, shafts, rays: shafts.map((s) => ({ img: makeRay(s, light), x: Math.floor(s.x - s.w / 2) })), light, hang, warm: light[0] > light[2] * 3, bgChains, bgLights, wet, spouts: spouts.slice(0, 5), falls };
}

/** Un haz de luz: más claro en el centro, se apaga hacia los lados y hacia abajo, tramado. */
function makeRay(s: { w: number; slant: number; reach: number }, light: readonly [number, number, number]): HTMLCanvasElement {
  const len = Math.round(VH * s.reach), c = document.createElement('canvas');
  c.width = Math.ceil(s.w + len * s.slant);
  c.height = len;
  const g = c.getContext('2d')!;
  const img = g.createImageData(c.width, len);
  const W = Math.ceil(s.w), across = Float32Array.from({ length: W + 2 }, (_, i) => Math.sin(Math.PI * Math.min(1, i / s.w)) ** 1.2 * (0.75 + 0.25 * Math.sin((i / s.w) * 17 + s.w))); // con hilos dentro
  for (let y = 0; y < len; y++) {
    const x0 = y * s.slant, fade = (1 - y / len) ** 1.3;
    for (let x = Math.floor(x0); x < x0 + s.w; x++) {
      const lv = Math.floor(Math.max(0, across[Math.max(0, Math.round(x - x0))] ?? 0) * fade * 6 + bayer(x, y)) / 6;
      if (lv <= 0) continue;
      const i = (y * c.width + x) * 4;
      img.data[i] = light[0];
      img.data[i + 1] = light[1];
      img.data[i + 2] = light[2];
      img.data[i + 3] = Math.round(lv * 255);
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** Ancho de la viñeta en los bordes de la vista. */
const VIG = { top: 36, side: 56 };

/** Luz suave alrededor del personaje, para que se lea aun en los rincones oscuros. */
function makeHalo(r: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = r * 2;
  const g = c.getContext('2d')!;
  const img = g.createImageData(r * 2, r * 2);
  for (let y = 0; y < r * 2; y++)
    for (let x = 0; x < r * 2; x++) {
      const d = Math.hypot(x - r + 0.5, y - r + 0.5) / r;
      const lv = Math.floor(Math.max(0, 1 - d) ** 1.5 * 4 + bayer(x, y)) / 4;
      if (lv <= 0) continue;
      const i = (y * r * 2 + x) * 4;
      img.data.set([BLUE_T[0], BLUE_T[1], BLUE_T[2], Math.round(lv * 255)], i);
    }
  g.putImageData(img, 0, 0);
  return c;
}

export interface Who {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  a: number;
}
interface RainDrop {
  x: number;
  y: number;
  v: number;
  len: number;
}

/** El clima y la vida de la sala actual. Un solo objeto para toda la partida. */
export class Ambient {
  private halo = makeHalo(40);
  private far: RainDrop[] = [];
  private near: RainDrop[] = [];
  private bits: Bit[] = [];
  private t = Math.random() * 60;
  /** Bandada lejana que cruza de vez en cuando. */
  private flock: { x: number; y: number; vx: number; birds: { dx: number; dy: number; ph: number }[] } | null = null;
  private flockWait = 8 + Math.random() * 20;
  /** De 0 (seco) a 1 (aguacero). Va y viene en un ciclo lento. */
  rain = 0;
  /** Viento del momento: lo usan el pasto, las cuerdas y la lluvia. */
  gust = 0;
  /** Para pruebas y capturas: fija la lluvia (null = el ciclo normal). */
  forceRain: number | null = null;
  /** Modo liviano de RASTER (equipos lentos): menos gotas, sin haces de luz ni polillas. */
  lite = false;

  constructor() {
    for (let i = 0; i < 90; i++) this.far.push(this.newDrop(0.6, Math.random() * VH));
    for (let i = 0; i < 40; i++) this.near.push(this.newDrop(1, Math.random() * VH));
  }

  private newDrop(depth: number, y = -12 - Math.random() * 40): RainDrop {
    return { x: Math.random() * (VW + 80) - 40, y, v: (240 + Math.random() * 120) * (depth < 1 ? 0.75 : 1.3), len: depth < 1 ? 5 + Math.random() * 3 : 9 + Math.random() * 5 };
  }

  /** Reinicia lo que es de la sala (al entrar a otra). */
  enter(a: RoomAmbient): void {
    this.bits = [];
    for (const r of a.ropes) for (let i = 0; i < r.x.length; i++) {
      r.ox[i] = r.x[i]!;
      r.oy[i] = r.y[i]!;
    }
  }

  /** Un paso de 1/60 s. `who` es el personaje vivo (o nada en el título y entre salas). */
  step(a: RoomAmbient, data: RoomData, who: Who | null): void {
    this.t += DT;
    const t = this.t;
    // Ciclo de lluvia de unos 2 minutos y medio: calma, llovizna, aguacero, escampa.
    const c = 0.5 - 0.5 * Math.cos((t / 150) * Math.PI * 2);
    this.rain = this.forceRain ?? Math.min(1, Math.max(0, (c - 0.15) / 0.75)) ** 1.4;
    this.gust = Math.sin(t * 0.37) * 0.6 + Math.sin(t * 0.91) * 0.3 + Math.sin(t * 0.13) * 0.4;
    this.stepRain(a, data, who);
    this.stepLife(a, data, who);
    const k = Math.max(0, (this.rain - 0.35) / 0.65);
    for (const s of a.spouts) if (s.land < s.y + 110 && s.land < VH && Math.random() < 0.25 * k) this.splash(s.x + s.side * (1 + Math.sqrt(s.land - s.y) * 1.2), s.land, 1, 0.5);
    this.flockWait -= DT;
    if (!this.flock && this.flockWait <= 0 && this.rain < 0.5) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      const n = 4 + Math.floor(Math.random() * 6);
      this.flock = { x: dir > 0 ? -40 : VW + 40, y: 30 + Math.random() * 90, vx: dir * (14 + Math.random() * 8), birds: Array.from({ length: n }, (_, i) => ({ dx: -dir * i * (5 + Math.random() * 4), dy: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 3 + Math.random() * 3, ph: Math.random() * 6 })) };
    }
    if (this.flock) {
      this.flock.x += this.flock.vx * DT;
      this.flock.y += Math.sin(t * 0.4) * 3 * DT;
      if (this.flock.x < -120 || this.flock.x > VW + 120) {
        this.flock = null;
        this.flockWait = 25 + Math.random() * 40;
      }
    }
    this.bits = this.bits.filter((b) => {
      b.vy += 420 * DT;
      b.x += b.vx * DT;
      b.y += b.vy * DT;
      return (b.t += DT) < b.life;
    });
  }

  /** Solo lo que vive en la sala (cuerdas, agua, goteras, polillas): en la torre se ven dos tramos a la vez. */
  stepLife(a: RoomAmbient, data: RoomData, who: Who | null): void {
    this.stepRopes(a, who);
    this.stepPools(a, who);
    this.stepDrips(a);
    this.stepMoths(a, data, who);
  }

  private stepRopes(a: RoomAmbient, who: Who | null): void {
    const wind = this.gust * (18 + this.rain * 26) * DT * DT;
    const g = 380 * DT * DT;
    for (const r of a.ropes) {
      const n = r.x.length;
      const heavy = r.kind === 'cadena' ? 0.992 : 0.975;
      for (let i = 1; i < n; i++) {
        const x = r.x[i]!, y = r.y[i]!;
        const vx = (x - r.ox[i]!) * heavy, vy = (y - r.oy[i]!) * heavy;
        r.ox[i] = x;
        r.oy[i] = y;
        r.x[i] = x + vx + wind * (i / n) * (r.kind === 'cadena' ? 0.4 : 1);
        r.y[i] = y + vy + g;
      }
      // El personaje aparta lo que toca y le pasa parte de su impulso.
      if (who && Math.abs(who.x - r.x[0]!) < 40) {
        const top = who.y - 15, bottom = who.y + 1;
        for (let i = 1; i < n; i++) {
          const y = r.y[i]!;
          if (y < top || y > bottom) continue;
          const dx = r.x[i]! - who.x;
          if (Math.abs(dx) < 7) {
            const side = dx === 0 ? Math.sign(who.vx || 1) : Math.sign(dx);
            r.x[i] = who.x + side * 7;
            r.ox[i] = r.x[i]! - who.vx * DT * 0.6;
          }
        }
      }
      for (let it = 0; it < 4; it++) {
        for (let i = 0; i < n - 1; i++) {
          const dx = r.x[i + 1]! - r.x[i]!, dy = r.y[i + 1]! - r.y[i]!;
          const d = Math.hypot(dx, dy) || 0.0001;
          const k = (d - r.seg) / d;
          if (i === 0) {
            r.x[1] = r.x[1]! - dx * k;
            r.y[1] = r.y[1]! - dy * k;
          } else {
            r.x[i] = r.x[i]! + dx * k * 0.5;
            r.y[i] = r.y[i]! + dy * k * 0.5;
            r.x[i + 1] = r.x[i + 1]! - dx * k * 0.5;
            r.y[i + 1] = r.y[i + 1]! - dy * k * 0.5;
          }
        }
      }
    }
  }

  /** Empuja la superficie del agua en `x` (positivo hunde). */
  disturb(a: RoomAmbient, x: number, y: number, strength: number): void {
    for (const p of a.pools) {
      const i = Math.round(x - p.x0);
      if (i < 0 || i >= p.h.length || Math.abs(y - p.y) > TILE * 1.5) continue;
      for (let k = -3; k <= 3; k++) {
        const j = i + k;
        if (j >= 0 && j < p.v.length) p.v[j] = p.v[j]! + strength * (1 - Math.abs(k) / 4);
      }
    }
  }

  private stepPools(a: RoomAmbient, who: Who | null): void {
    for (const p of a.pools) {
      const n = p.h.length;
      // Siempre un poco de vida: ondas chicas al azar, más con lluvia.
      if (Math.random() < 0.04 + this.rain * 0.5) {
        const j = Math.floor(Math.random() * n);
        p.v[j] = p.v[j]! + (Math.random() - 0.3) * (0.3 + this.rain * 0.5);
      }
      if (who && who.x > p.x0 && who.x < p.x0 + n && Math.abs(who.y - p.y) < 18) {
        const j = Math.round(who.x - p.x0);
        p.v[j] = p.v[j]! + Math.max(-0.6, Math.min(0.6, who.vx * 0.002 + who.vy * 0.002));
      }
      for (let i = 0; i < n; i++) {
        p.v[i] = p.v[i]! - 0.03 * p.h[i]! - 0.035 * p.v[i]!;
        p.h[i] = Math.max(-5, Math.min(5, p.h[i]! + p.v[i]!));
      }
      for (let pass = 0; pass < 3; pass++)
        for (let i = 1; i < n; i++) {
          const d = 0.22 * (p.h[i]! - p.h[i - 1]!);
          p.v[i - 1] = p.v[i - 1]! + d;
          p.v[i] = p.v[i]! - d;
        }
    }
  }

  private splash(x: number, y: number, n: number, a = 0.6): void {
    for (let i = 0; i < n; i++) this.bits.push({ x, y: y - 1, vx: (Math.random() - 0.5) * 70, vy: -40 - Math.random() * 60, t: 0, life: 0.25 + Math.random() * 0.2, a });
  }

  private stepRain(a: RoomAmbient, data: RoomData, who: Who | null): void {
    const slant = this.gust * 40;
    for (const d of this.far) {
      d.y += d.v * DT;
      d.x += slant * 0.5 * DT;
      if (d.y > VH + 10) Object.assign(d, this.newDrop(0.6));
    }
    const active = this.near.length * this.rain;
    for (let i = 0; i < this.near.length; i++) {
      const d = this.near[i]!;
      d.y += d.v * DT;
      d.x += slant * DT;
      if (d.y > VH + 10) {
        Object.assign(d, this.newDrop(1));
        continue;
      }
      // La lluvia también le pega al personaje: salpica en la cabeza.
      if (who && i < active && Math.abs(d.x - who.x) < 5 && d.y > who.y - 15 && d.y < who.y - 8) {
        if (Math.random() < 0.6) this.splash(d.x, who.y - 14, 2, 0.5);
        Object.assign(d, this.newDrop(1));
        continue;
      }
      // Solo las gotas "activas" según la intensidad chocan y se ven.
      const cx = Math.floor(d.x / TILE), cy = Math.floor(d.y / TILE);
      if (cy < 0 || cy >= ROWS) continue;
      const cell = cellAt(data.room, cx, cy);
      if (cell === '#' || cell === '^' || cell === '~') {
        const top = cy * TILE;
        if (cellAt(data.room, cx, cy - 1) === '.' && i < active) {
          if (cell === '~') this.disturb(a, d.x, top, 0.35);
          else if (Math.random() < 0.5) this.splash(d.x, top, 2, 0.45);
        }
        Object.assign(d, this.newDrop(1));
      }
    }
  }

  private stepDrips(a: RoomAmbient): void {
    const speed = 1 + this.rain * 2.5;
    for (const d of a.drips) {
      if (!d.falling) {
        d.t += DT * speed;
        if (d.t >= d.grow) {
          d.falling = true;
          d.y = d.y0 + 2;
          d.vy = 0;
        }
        continue;
      }
      d.vy += 500 * DT;
      d.y += d.vy * DT;
      if (d.y >= d.land) {
        if (d.water) this.disturb(a, d.x, d.land, 0.9);
        else if (d.land < VH) this.splash(d.x, d.land, 3, 0.7);
        d.falling = false;
        d.t = 0;
        d.grow = 1.5 + Math.random() * 3.5;
      }
    }
  }

  private stepMoths(a: RoomAmbient, data: RoomData, who: Who | null): void {
    for (const m of a.moths) {
      m.retarget -= DT;
      if (m.retarget <= 0) {
        m.tx = Math.max(16, Math.min(VW - 16, m.x + (Math.random() - 0.5) * 120));
        m.ty = Math.max(16, Math.min(VH - 40, m.y + (Math.random() - 0.5) * 70));
        m.retarget = 1.5 + Math.random() * 3;
      }
      let ax = (m.tx - m.x) * 0.9 + Math.sin(this.t * 7 + m.ph) * 40;
      let ay = (m.ty - m.y) * 0.9 + Math.cos(this.t * 9 + m.ph * 2) * 50;
      let max = 38;
      if (who) {
        const dx = m.x - who.x, dy = m.y - (who.y - 7);
        const d = Math.hypot(dx, dy);
        if (d < 34) {
          ax += (dx / (d || 1)) * 900;
          ay += (dy / (d || 1)) * 900 - 200;
          max = 130;
          m.retarget = Math.min(m.retarget, 0.4);
        }
      }
      // Con lluvia buscan refugio: bajan menos y se quedan quietas cerca de los techos.
      ay -= this.rain * 30;
      m.vx += ax * DT;
      m.vy += ay * DT;
      const sp = Math.hypot(m.vx, m.vy);
      if (sp > max) {
        m.vx *= max / sp;
        m.vy *= max / sp;
      }
      const nx = m.x + m.vx * DT, ny = m.y + m.vy * DT;
      if (solidAt(data, nx, m.y) || nx < 4 || nx > VW - 4) m.vx = -m.vx;
      else m.x = nx;
      if (solidAt(data, m.x, ny) || ny < 4 || ny > VH - 20) m.vy = -m.vy;
      else m.y = ny;
    }
  }

  // ---------------------------------------------------------------- dibujo

  /** Detrás de la niebla: cadenas grandes del fondo y luces lejanas que respiran. */
  drawFar(ctx: CanvasRenderingContext2D, a: RoomAmbient, camX: number, dy: number): void {
    const t = this.t;
    for (const L of a.bgLights) {
      const k = 0.5 + 0.5 * Math.sin((t / L.p) * Math.PI * 2 + L.ph);
      ctx.fillStyle = rgba(a.light, 0.12 + 0.3 * k);
      const x = Math.round(L.x - camX * 0.05), y = Math.round(L.y + dy * 0.2);
      ctx.fillRect(x, y, 2, 1);
      ctx.fillStyle = rgba(a.light, 0.05 + 0.08 * k);
      ctx.fillRect(x - 1, y - 1, 4, 3);
    }
    // Caídas de agua lejanas: rayas que bajan, más llenas con lluvia.
    for (const f of a.falls) {
      const x = Math.round(f.x - camX * 0.08);
      ctx.fillStyle = rgba(a.light, 0.06 + 0.06 * this.rain);
      ctx.fillRect(x, f.y + dy * 0.2, f.w, f.len);
      ctx.fillStyle = rgba(a.light, 0.1 + 0.1 * this.rain);
      for (let k = 0; k < f.w; k++) {
        const off = (t * (40 + k * 7) + k * 13) % 12;
        for (let y = off; y < f.len; y += 12) ctx.fillRect(x + k, Math.round(f.y + y + dy * 0.2), 1, 4);
      }
      // Niebla al pie.
      ctx.fillStyle = rgba(a.light, 0.05);
      ctx.fillRect(x - 4, Math.round(f.y + f.len - 3 + dy * 0.2), f.w + 8, 4);
    }
    // Bandada lejana: uves chicas que baten.
    if (this.flock) {
      ctx.fillStyle = 'rgba(4, 9, 20, 0.6)';
      for (const b of this.flock.birds) {
        const x = Math.round(this.flock.x + b.dx - camX * 0.04), y = Math.round(this.flock.y + b.dy + dy * 0.1);
        const up = Math.sin(t * 9 + b.ph) > 0;
        ctx.fillRect(x, y, 1, 1);
        ctx.fillRect(x - 1, up ? y - 1 : y + 1, 1, 1);
        ctx.fillRect(x + 1, up ? y - 1 : y + 1, 1, 1);
      }
    }
    ctx.fillStyle = 'rgba(4, 9, 20, 0.75)';
    for (const ch of a.bgChains) {
      const ang = Math.sin(t * ch.w + ch.ph) * ch.amp + this.gust * 0.01;
      const ax = ch.x - camX * 0.18;
      for (let k = 0; k < ch.len; k += 3) {
        const bend = Math.sin(t * 0.6 + k * 0.04 + ch.ph) * k * 0.012;
        const x = Math.round(ax + Math.sin(ang) * k + bend), y = Math.round(k * Math.cos(ang) + dy * 0.3);
        if ((k / 3) % 2 === 0) ctx.fillRect(x - 1, y, 3, 2);
        else ctx.fillRect(x, y, 1, 3);
      }
      // Gancho al final.
      const ex = Math.round(ax + Math.sin(ang) * ch.len), ey = Math.round(ch.len * Math.cos(ang) + dy * 0.3);
      ctx.fillRect(ex - 2, ey, 5, 2);
      ctx.fillRect(ex - 2, ey + 2, 1, 3);
      ctx.fillRect(ex + 2, ey + 2, 1, 2);
    }
  }

  /** Entre el fondo y los bloques: haces de luz y la lluvia lejana. */
  drawBack(ctx: CanvasRenderingContext2D, a: RoomAmbient, dy: number): void {
    const t = this.t;
    // La luz respira lento y se apaga cuando llueve. El haz ya está dibujado: solo se pone.
    const light = (0.3 + 0.09 * Math.sin(t * 0.21)) * (1 - this.rain * 0.7);
    if (light > 0.02 && !this.lite) {
      ctx.globalAlpha = +light.toFixed(3);
      const drift = Math.round(Math.sin(t * 0.05) * 6);
      for (const r of a.rays) ctx.drawImage(r.img, r.x + drift, dy);
      ctx.globalAlpha = 1;
    }
    this.drawRain(ctx, this.far, rgba(BLUE_T, 0.16), 2 / 3);
  }

  private drawRain(ctx: CanvasRenderingContext2D, drops: RainDrop[], color: string, width: number): void {
    const n = Math.floor(drops.length * this.rain * (this.lite ? 0.35 : 1));
    if (!n) return;
    // Rectángulos alineados al píxel de pantalla (la vista va ×3): mucho más barato que trazar
    // líneas suavizadas, y la inclinación del viento se nota igual por el corrimiento de cada gota.
    ctx.fillStyle = color;
    for (let i = 0; i < n; i++) {
      const d = drops[i]!;
      ctx.fillRect(Math.round(d.x * 3) / 3, Math.round(d.y - d.len), width, d.len);
    }
  }

  /** Raíces y cadenas, con su física; con lluvia, el piso brilla mojado y las repisas chorrean. */
  drawRopes(ctx: CanvasRenderingContext2D, a: RoomAmbient, dy: number): void {
    if (this.rain > 0.05) {
      ctx.fillStyle = rgba(BLUE_T, +(0.45 * this.rain).toFixed(3));
      for (const w of a.wet) ctx.fillRect(w.x, w.y + dy, w.w, 1);
      const k = Math.max(0, (this.rain - 0.35) / 0.65);
      if (k > 0) {
        ctx.fillStyle = rgba(BLUE_T, +(0.55 * k).toFixed(3));
        for (const s of a.spouts) {
          // El agua sale de la punta en una curva y se va deshaciendo en gotas al caer.
          const end = Math.min(s.land, s.y + 110);
          for (let y = s.y; y < end; y += 1) {
            const dy0 = y - s.y;
            const seg = (dy0 - this.t * 150 + s.ph * 7) % (dy0 < 40 ? 4 : 9);
            if ((seg + 9) % (dy0 < 40 ? 4 : 9) > 1.5) continue;
            const x = s.x + s.side * (1 + Math.sqrt(dy0) * 1.2) + this.gust * dy0 * 0.03;
            ctx.globalAlpha = Math.max(0, 1 - dy0 / 110);
            ctx.fillRect(Math.round(x), y + dy, 1, 2);
          }
          ctx.globalAlpha = 1;
        }
      }
    }
    for (const r of a.ropes) {
      const n = r.x.length;
      if (r.kind === 'raiz') {
        for (let i = 0; i < n; i++) {
          ctx.fillStyle = i % 3 === 2 ? a.hang[0] : a.hang[1];
          ctx.fillRect(Math.round(r.x[i]! - 0.5), Math.round(r.y[i]! + dy), 1, 1);
          if (i < n - 1) ctx.fillRect(Math.round((r.x[i]! + r.x[i + 1]!) / 2 - 0.5), Math.round((r.y[i]! + r.y[i + 1]!) / 2 + dy), 1, 1);
        }
        // Una hojita en la punta.
        ctx.fillStyle = a.hang[0];
        ctx.fillRect(Math.round(r.x[n - 1]! - 1), Math.round(r.y[n - 1]! + dy), 2, 1);
      } else {
        for (let i = 0; i < n - 1; i++) {
          const x = (r.x[i]! + r.x[i + 1]!) / 2, y = (r.y[i]! + r.y[i + 1]!) / 2 + dy;
          ctx.fillStyle = i % 2 ? a.hang[1] : a.hang[0];
          if (i % 2) ctx.fillRect(Math.round(x - 0.5), Math.round(y - 1), 1, 3);
          else ctx.fillRect(Math.round(x - 1), Math.round(y - 1), 2, 2);
        }
        // Peso al final: un farol apagado, de hierro.
        const x = Math.round(r.x[n - 1]!), y = Math.round(r.y[n - 1]! + dy);
        ctx.fillStyle = a.hang[1];
        ctx.fillRect(x - 2, y, 5, 6);
        ctx.fillStyle = a.hang[0];
        ctx.fillRect(x - 2, y, 5, 1);
        ctx.fillRect(x - 1, y + 6, 3, 1);
        ctx.fillStyle = rgba(a.light, 0.5);
        ctx.fillRect(x - 1, y + 2, 3, 2);
      }
    }
  }

  /** Superficie del agua con resortes (lo de abajo lo pinta la sala como siempre). */
  drawPools(ctx: CanvasRenderingContext2D, a: RoomAmbient, dy: number, water: string, surface: string): void {
    for (const p of a.pools) {
      for (let i = 0; i < p.h.length; i++) {
        const h = Math.round(p.h[i]! + Math.sin(this.t * 2.4 + (p.x0 + i) * 0.25) * 0.8);
        const x = p.x0 + i, y = p.y + dy;
        ctx.fillStyle = water;
        ctx.fillRect(x, y + h, 1, TILE - h);
        ctx.fillStyle = surface;
        ctx.fillRect(x, y + h, 1, 1);
        // Brillo bajo la superficie donde el agua sube.
        if (p.h[i]! < -0.8) {
          ctx.fillStyle = rgba(WHITE, 0.35);
          ctx.fillRect(x, y + h, 1, 1);
        }
      }
    }
  }

  /** Por delante de todo: gotas, salpicaduras, polillas, lluvia cercana, viñeta. */
  drawFront(ctx: CanvasRenderingContext2D, a: RoomAmbient, dy: number, who: Who | null): void {
    // Goteras.
    for (const d of a.drips) {
      ctx.fillStyle = rgba(a.warm ? a.light : BLUE_T, 0.8);
      if (!d.falling) {
        const k = d.t / d.grow;
        if (k > 0.3) ctx.fillRect(Math.round(d.x), d.y0 + dy, 1, k > 0.75 ? 2 : 1);
      } else ctx.fillRect(Math.round(d.x), Math.round(d.y + dy), 1, d.vy > 200 ? 3 : 2);
    }
    for (const b of this.bits) {
      ctx.fillStyle = rgba(BLUE_T, b.a * (1 - b.t / b.life));
      ctx.fillRect(Math.round(b.x), Math.round(b.y + dy), 1, 1);
    }
    // Polillas: un punto claro y alas que baten (no en el modo liviano).
    for (const m of this.lite ? [] : a.moths) {
      const x = Math.round(m.x), y = Math.round(m.y + dy);
      const up = Math.sin(this.t * 38 + m.ph) > 0;
      ctx.fillStyle = rgba(BLUE_T, 0.22);
      ctx.fillRect(x - 1, y - 1, 3, 3);
      ctx.fillStyle = rgba(WHITE, 0.85);
      ctx.fillRect(x, y, 1, 1);
      ctx.fillStyle = rgba(WHITE, 0.45);
      if (up) {
        ctx.fillRect(x - 1, y - 1, 1, 1);
        ctx.fillRect(x + 1, y - 1, 1, 1);
      } else {
        ctx.fillRect(x - 1, y, 1, 1);
        ctx.fillRect(x + 1, y, 1, 1);
      }
    }
    if (who) {
      ctx.globalAlpha = 0.1;
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(this.halo, Math.round(who.x - 40), Math.round(who.y - 7 - 40 + dy));
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    this.drawRain(ctx, this.near, rgba(BLUE_T, 0.32), 1);
  }

  /** Lo último: la viñeta cierra los bordes con tres escalones por lado (rectángulos lisos).
   *  Nada de primer plano tapando el piso: los peligros se tienen que leer siempre. */
  drawMood(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    for (let k = 1; k <= 3; k++) {
      const T = VIG.top * (k / 3), S = VIG.side * (k / 3);
      ctx.fillRect(0, 0, VW, T);
      ctx.fillRect(0, VH - T, VW, T);
      ctx.fillRect(0, T, S, VH - 2 * T);
      ctx.fillRect(VW - S, T, S, VH - 2 * T);
    }
  }

  /** Cuánto pesa el velo de niebla del fondo: con lluvia el aire se pone más espeso. */
  veil(): number {
    return 0.28 + 0.14 * this.rain;
  }

  /** Gotitas que caen del personaje al salir del agua. */
  shed(x: number, y: number): void {
    this.bits.push({ x: x + (Math.random() - 0.5) * 10, y: y - Math.random() * 10, vx: (Math.random() - 0.5) * 20, vy: 10, t: 0, life: 0.5, a: 0.7 });
  }
}
