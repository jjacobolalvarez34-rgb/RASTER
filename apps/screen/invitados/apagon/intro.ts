// APAGÓN: la entrada. El nombre son seis torres en medio de la ciudad: suben, todo se prende, la red se cae
// y queda una sola ventana, la de la O. La portada se queda en ese mismo sitio.
import type { World } from './rules.ts';
import { LOTS, SIDE } from './rules.ts';
import { lotX, lotZ, type Engine } from './engine.ts';
import type { Kit } from './kit.ts';
import { LETTERS, WORD } from './mark.ts';
import type { Sound } from './sound.ts';

const CELL = 4.8, ROW = (SIDE - 1) / 2, FIRST = ROW - 3, EDGE = (SIDE - 13) / 2;
/** Lote de cada letra, y el de la O. */
export const MARK_LOTS = WORD.map((_, i) => ROW * SIDE + FIRST + i), O_LOT = MARK_LOTS[4]!;
interface Rect { r: number; c: number; w: number; h: number }
/** Parte la letra en los bloques más grandes que quepan. */
function blocks(g: string[]): Rect[] {
  const free = g.map((s) => [...s].map((x) => x === '1')), out: Rect[] = [];
  for (;;) {
    let best: Rect | null = null, size = 0;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 6; c++) for (let w = 1; c + w <= 6; w++) for (let h = 1; r + h <= 8; h++) {
      let ok = true; for (let i = r; i < r + h && ok; i++) for (let j = c; j < c + w; j++) if (!free[i]![j]) { ok = false; break; } if (!ok) break;
      if (w * h + (h > w ? 0.5 : 0) > size) { size = w * h + (h > w ? 0.5 : 0); best = { r, c, w, h }; }
    }
    if (!best) return out; out.push(best); for (let i = best.r; i < best.r + best.h; i++) for (let j = best.c; j < best.c + best.w; j++) free[i]![j] = false;
  }
}
/** Una letra hecha edificio, mirando a +z. */
function tower(k: Kit, l: string): void {
  const g = LETTERS[l]!, on = (r: number, c: number): boolean => g[r]?.[c] === '1', X = (c: number): number => (c - 3) * CELL, Y = (r: number): number => (8 - r) * CELL;
  k.add(0, 0, 0, 30, 0.8, 17, 'c4');
  blocks(g).forEach((b, i) => {
    const w = b.w * CELL, h = b.h * CELL, x = X(b.c) + w / 2, y = Y(b.r + b.h), d = 11 + ((i * 7) % 3) * 0.8, tone = k.el(['#8f897c', '#99927f', '#a29b8b', '#8a867c'] as const);
    k.u = 0.04 + k.r() * 0.55; k.add(x, y, 0, w, h, d, tone, 1, (0.02 + (i % 4) * 0.0258) % 1);
    // Losas y pilares: el mismo ritmo en las seis letras.
    for (let q = 0; q <= h - 1; q += 2.4) k.add(x, y + q, 0, w + 0.02, 0.36, d + 1.1, '#c9c2b2');
    for (const s of [-1, 1]) k.add(x + s * (w / 2 - 0.3), y, 0, 0.6, h, d + 1.5, tone);
    if (h > 12) for (let n = 0; n < 3; n++) k.face([x, 0, w, d], 2, k.rr(-0.3, 0.3) * w, y + k.rr(1, h - 5), k.rr(1.2, 2.2), k.rr(1.4, 3.4), k.rr(0.8, 1.3), k.el(['c6', 'm4', 'ox'] as const), k.el([0, 2, 0] as const));
  });
  // Lo que queda al aire por arriba se vuelve terraza, con sus antenas.
  for (let c = 0; c < 6; c++) for (let r = 0; r < 8; r++) if (on(r, c) && !on(r - 1, c)) {
    const x = X(c) + CELL / 2, y = Y(r); k.add(x, y, 0, CELL, 0.8, 12.6, '#c9c2b2');
    if (r === 0 && k.r() < 0.55) k.add(x + k.rr(-1, 1), y + 0.8, k.rr(-3, 3), k.rr(1, 2.4), k.rr(0.8, 2), k.rr(1, 2.4), k.el(['m3', 'm4', 'c5'] as const), 2);
  }
  // Esquinas a 45 grados, en escalones.
  for (const r of [0, 7]) for (const c of [0, 5]) if (!on(r, c) && on(r, c ? 4 : 1) && on(r ? 6 : 1, c)) for (let i = 0; i < 4; i++) {
    const s = CELL / 4, w = CELL - (i + 0.5) * s, x = c ? X(c) + w / 2 : X(c + 1) - w / 2; k.add(x, r ? Y(r) - (i + 1) * s : Y(r + 1) + i * s, 0, w, s, 11, '#99927f');
  }
  if (l === 'O') {
    // La tilde, en escalones, y la ventana de siempre.
    for (let i = 0; i < 6; i++) k.add(X(3.0) + i * 1.25, Y(0) + 3.4 + i * 1.15, 0, 6, 2.2, 7, '#c9c2b2');
    for (const s of [0, 1]) k.add(X(3.1) + s * 6, Y(0), -1, 0.5, 4 + s * 5, 0.5, 'm1');
    k.add(0, Y(6), -3.6, 2 * CELL, 4 * CELL, 1, 'c2');
    k.glow(0, Y(4), 13, 'ffa552', 62); k.glow(0, 5, 20, 'ffa552', 44);
  } else if (l === 'A' || l === 'N') { k.mast(X(l === 'A' ? 2.4 : 5), Y(0) + 0.8, 0, l === 'A' ? 9 : 13); }
}
/** La ventana va aparte porque tiene su propia luz. */
export function theWindow(k: Kit): void {
  const w = 2 * CELL, h = 4 * CELL, y = 2 * CELL; k.u = 0;
  for (const i of [0, 1]) for (const j of [0, 1]) k.add((i - 0.5) * (w / 2), y + 0.35 + (j * h) / 2, -2.4, w / 2 - 0.7, h / 2 - 0.7, 0.5, '#ffb869', 3);
  for (const s of [-1, 0, 1]) k.add(s * (w / 2 - 0.15), y, -1.9, s ? 0.4 : 0.6, h, 0.9, 'c1');
  for (const s of [0, 1, 2]) k.add(0, y + (s * h) / 2 - (s === 2 ? 0.5 : 0), -1.9, w, 0.5, 0.9, 'c1');
  // Alguien despierto.
  k.add(2.2, y + 0.5, -1.7, 0.7, 1.9, 0.4, 'm0'); k.add(2.2, y + 2.4, -1.7, 0.45, 0.5, 0.4, 'm0');
}
export const MARK_MAKES = new Map(Array.from({ length: LOTS }, (_, l) => l).filter((l) => MARK_LOTS.includes(l) || l >= (ROW + 1) * SIDE).map((l) => [l, (k: Kit): void => { const i = MARK_LOTS.indexOf(l); if (i >= 0) tower(k, WORD[i]!); }]));
const LOW = ['plaza', 'escuela', 'tienda', 'taller', 'parque', 'mercado'];
/** La ciudad del fondo, despejada al frente para que el nombre se lea. */
export function markWorld(demo: World): World {
  const w = structuredClone(demo); w.seed += 7919; const c = w.cities[0]!, any = c.buildings[0]!; c.buildings = c.buildings.filter((b) => Math.floor(b.lot / SIDE) < ROW); c.lots = c.lots.map(() => 0);
  c.terrain = c.terrain.map((t) => (t === 'river' ? 'plain' : t)); let id = 1; const tall = [...c.buildings];
  for (let l = 0; l < LOTS; l++) {
    const y = Math.floor(l / SIDE), x = l % SIDE; if (y > ROW || y < EDGE || x < EDGE || x >= SIDE - EDGE) continue; let b = c.buildings.find((q) => q.lot === l);
    if (!b) { const from = y < ROW && tall.length ? tall[(l * 7) % tall.length]! : any; b = { ...from, lot: l, seed: from.seed + l * 13 }; c.buildings.push(b); }
    if ((y === ROW - 1 || y === ROW - 2) && x > EDGE && x < EDGE + 11) b.kind = LOW[(l * 5) % LOW.length]!;
    Object.assign(b, { id: ++id, work: 0, next: undefined, wear: 0, hurt: 0, lit: true, idle: false, eff: 1 }); c.lots[l] = id;
  }
  return w;
}

/** Las grúas de la obra, en cámara rápida: una detrás de cada hueco entre letras. */
type Ink3 = [number, number, number];
const YEL: Ink3 = [0.86, 0.44, 0.03], GREY: Ink3 = [0.24, 0.26, 0.27], PALE: Ink3 = [0.85, 0.80, 0.70], BLACK: Ink3 = [0.01, 0.01, 0.012], WOODY: Ink3 = [0.36, 0.14, 0.05], VESTS: Ink3 = [0.85, 0.2, 0.02];
const TALL = [51, 60, 47, 56, 64, 50], PART = 2.6, luck = (a: number, b: number): number => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
/** `t` es el tiempo de la película; `tops` dice por dónde va cada letra. */
function cranes(t: number, tops: number[]): { boxes: number[]; dots: number[] } {
  const boxes: number[] = [], dots: number[] = [], box = (x: number, y: number, z: number, rot: number, w: number, h: number, d: number, q: Ink3): void => { boxes.push(x, y, z, rot, w, h, d, 0, q[0], q[1], q[2], 0, 9, 0, 0, 0); };
  TALL.forEach((full, j) => {
    // Sube por tramos, como suben de verdad, y al final se desarma igual.
    const up = Math.min(1, Math.max(0, (t - 0.05 - j * 0.09) / 0.75)), down = Math.min(1, Math.max(0, (t - 4.02 - j * 0.07) / 0.6)), H = Math.round((full * Math.min(up, 1 - down)) / PART) * PART; if (H <= 0) return;
    const x = lotX(MARK_LOTS[0]!) - 17 + j * 34, z = lotZ(MARK_LOTS[0]!) - 13, W = 1.9;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) box(x + (a * W) / 2, 0, z + (b * W) / 2, 0, 0.42, H, 0.42, YEL);
    for (let y = PART; y <= H; y += PART) for (const g of [-1, 1]) { box(x, y - 0.3, z + (g * W) / 2, 0, W, 0.3, 0.3, YEL); box(x + (g * W) / 2, y - 0.3, z, 0, 0.3, 0.3, W, YEL); }
    box(x, 0, z, 0, 4.4, 1.6, 4.4, GREY); if (up < 1 || down > 0) return;
    // El brazo da un tirón, para, da otro: horas de trabajo en un parpadeo.
    const beat = t * 2.3 + j * 0.37, k = Math.floor(beat), f = Math.min(1, (beat - k) / 0.7), e = f * f * (3 - 2 * f), at = (n: number): number => (luck(j, n) - 0.5) * 2.7 + (n % 2 ? 1.57 : -1.2), rot = at(k) + (at(k + 1) - at(k)) * e, c = Math.cos(rot), s = Math.sin(rot);
    const arm = (off: number, y: number, w: number, h: number, d: number, q: Ink3): void => { box(x + off * c, y, z + off * s, rot, w, h, d, q); };
    arm(9, H, 34, 0.7, 0.7, YEL); arm(9, H + 2.2, 34, 0.45, 0.45, YEL); for (let i = 0; i < 12; i++) arm(-7 + i * 2.9, H + 0.5, 0.32, 1.9, 0.32, YEL);
    arm(-6.4, H - 1.6, 3.4, 2.6, 2.2, GREY); arm(1.7, H - 2.4, 2, 2.3, 2, PALE); arm(2.1, H - 1.6, 1.6, 1.1, 2.1, BLACK); arm(0, H + 0.6, 0.7, 5.4, 0.7, YEL);
    // La carga sube desde la calle hasta el piso que se está haciendo.
    const top = Math.max(tops[Math.max(0, j - 1)]!, tops[Math.min(5, j)]!) + 3, y = k % 2 ? top : 3 + (top - 3) * e, out = 10 + 12 * luck(j, k + 40) * (1 - e) + 12 * luck(j, k + 41) * e; if (y > H - 3) return;
    arm(out, H - 0.6, 1.4, 0.7, 1.4, GREY); arm(out, y + 1.3, 0.22, H - y - 1.6, 0.22, BLACK); arm(out, y, 5.4, 1.3, 1.8, [WOODY, PALE, VESTS][(k + j) % 3]!);
  });
  // Chispas de soldadura y polvo en el piso que va subiendo.
  tops.forEach((y, i) => { if (y < 1 || y > 37.5) return; const x = lotX(MARK_LOTS[i]!), z = lotZ(MARK_LOTS[i]!); for (let n = 0; n < 4; n++) dots.push(x + (luck(i, n) - 0.5) * 26, y - 0.4 - luck(n, i) * 3, z + 7.4, 10, luck(i, n + 9), 3, 1.7, 0.1); for (let n = 0; n < 5; n++) dots.push(x + (luck(i, n + 20) - 0.5) * 30, 0.5, z + 9 + luck(n, i) * 3, 9, luck(i, n), 0, 1.5, n / 5); });
  return { boxes, dots };
}
const FLOORS = 16;
const LEN = 9.6, ease = (t: number): number => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };
/** La película de la entrada, por segundos. Devuelve si sigue. */
export class Intro {
  t = 0; private cut = false; private spark = false;
  private readonly order: { l: number; at: number }[];
  constructor(private readonly eng: Engine, private readonly snd: Sound) {
    this.order = []; for (let l = 0; l < LOTS; l++) if (!MARK_LOTS.includes(l)) this.order.push({ l, at: 5.15 + Math.hypot((l % SIDE) - EDGE - 11, Math.floor(l / SIDE) - EDGE) * 0.075 });
    eng.set({ win: 0 }); for (const l of MARK_LOTS) eng.set({ lot: l, grow: 0, lit: 0 }); this.frame(0);
  }
  frame(dt: number): boolean {
    const e = this.eng; this.t += dt; const t = this.t;
    const tops: number[] = []; MARK_LOTS.forEach((l, i) => { const k = Math.max(0, Math.min(1, (t - 0.75 - i * 0.14) / 2.55)) * FLOORS, n = Math.floor(k), g = Math.min(1, (n + ease((k - n) * 1.8)) / FLOORS); tops.push(g * 38); const off = 6.0 + [0, 0.13, 0.22, 0.38, 0.75, 0.5][i]!; e.set({ lot: l, grow: g >= 1 ? 1 : g, lit: t < off - 0.35 ? ease((t - 3.3 - i * 0.12) / 0.7) : t < off ? (Math.sin(t * 53 + i * 9) > 0.1 ? 0.75 : 0.18) : 0 }); });
    // Tres días en cuatro segundos; la obra termina de noche, justo antes del corte.
    e.hour = t < 4.4 ? { at: 0.93 + (t / 4.4) * 2.8, how: ease(t / 0.3) * (1 - ease((t - 3.9) / 0.5)) } : null; e.crew(t < 4.95 ? cranes(t, tops) : null);
    for (const q of this.order) e.set({ lot: q.l, lit: t < q.at ? 1 : t < q.at + 0.16 ? 0.3 : 0 });
    e.set({ far: 1 - ease((t - 5.0) / 0.9) });
    if (!this.cut && t > 5.1) { this.cut = true; this.snd.sfx('dark'); }
    const w = t < 7.35 ? 0 : t < 7.42 ? 0.7 : t < 7.56 ? 0 : t < 7.6 ? 0.5 : t < 7.74 ? 0 : 1; if (!this.spark && w > 0) { this.spark = true; this.snd.sfx('power'); } e.set({ win: w });
    const a = ease(t / 5.4), b = ease((t - 5.4) / 4.2); e.cam.jump({ x: -17 - 30 * (1 - a), y: 15 + 1 * a, z: 0, dist: 120 + 108 * a - 14 * b, yaw: -0.7 * (1 - a) - 0.02 + 0.05 * b, pitch: 0.045 + 0.025 * a, fov: 0.62, ap: 0.2 }); e.moving();
    return t < LEN;
  }
}
/** Cómo queda la portada: todo apagado menos la ventana; la ciudad vuelve de a poco. */
export function rest(eng: Engine): void {
  eng.crew(null); eng.hour = null;
  for (let l = 0; l < LOTS; l++) if (MARK_LOTS.includes(l)) eng.set({ lot: l, grow: 1, lit: 0 });
  eng.set({ win: 1, far: 0.25 });
}
