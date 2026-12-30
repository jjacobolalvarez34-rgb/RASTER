// APAGÓN: lo que se ve en la calle cuando pasa algo. Cada suceso y cada problema tiene su escena, con gente, carros y cosas en el lugar donde pasa.
import { SIDE, around, eventOf, isOpen, kind, monthOf, type Bloc, type City, type World } from './rules.ts';

export type RGB = [number, number, number];
/** Con qué se arma una escena: cajas, chispas y gente. Lo pone `alive`. */
export interface Tools {
  box(x: number, y: number, z: number, rot: number, w: number, h: number, d: number, phase: number, q: RGB, speed: number, move: number, a?: number, b?: number, e?: number): void;
  puff(x: number, y: number, z: number, t: number, s: number, tone?: number, size?: number, u?: number): void;
  person(x: number, z: number, ph: number, shirt: RGB, hat: RGB, step: number): void;
  river(z: number): number;
}
/** Algo que está pasando. `x`, `z`: dónde queda, en la ciudad. `shut`: la calle que se cierra. */
export interface Situation { id: string; title: string; icon: string; tone: 'bad' | 'warn' | 'good' | 'ask'; says: string; x: number; z: number; wide: boolean; shut: number[]; lot: number; seed: number }

const MID = (SIDE - 1) / 2, P = 34, STILL = 9, ALONG_X = 1;
const rgb = (h: string): RGB => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2) as RGB;
const h1 = (a: number, b = 0): number => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const RED = rgb('#d13a24'), WHITE = rgb('#f1ece1'), YEL = rgb('#f2b632'), BLUE = rgb('#2f6f9f'), DARK = rgb('#17191b'), STEEL = rgb('#8a8d8f'), GLASS = rgb('#1c262c'), WOOD = rgb('#8a5f3a'), GREEN = rgb('#4f7a45'), ORANGE = rgb('#ef7a2a'), GREY = rgb('#5d666b'), PINK = rgb('#d86a8a'), EARTH = rgb('#5a4630'), POOL = rgb('#2b4f60'), CLOTHS = ['#b8472f', '#3f6f8f', '#d5a33a', '#ece7dc', '#5b7f5a', '#7a5a86', '#c9773f', '#2f3640'].map(rgb), SKIN = ['#8a5a3c', '#b57f56', '#d6a87c', '#5e3b28'].map(rgb);

/** Una escena: dónde ocurre, cómo se arma y cuántos meses se queda después de decidir. */
interface Play { at: readonly string[] | 'rio' | 'borde'; icon: string; tone: Situation['tone']; stay?: number; draw: (k: Stage) => void }

/** Las piezas de una escena, medidas desde su centro. */
class Stage {
  /** En plena calle caben cuatro metros a cada lado: la escena se aplana. */
  private readonly flat: number;
  constructor(readonly t: Tools, readonly s: Situation) { this.flat = s.shut.length ? 0.3 : 1; }
  r(i: number, j = 0): number { return h1(this.s.seed + i * 1.7, j + 3); }
  b(x: number, y: number, z: number, w: number, h: number, d: number, q: RGB): void { this.t.box(this.s.x + x, y, this.s.z + z * this.flat, 0, w, h, this.flat < 1 ? Math.min(d, 2.6) : d, 0, q, 0, STILL); }
  /** Gente regada en un rectángulo. `step`: cuánto se mueve cada quien. */
  crowd(n: number, x: number, z: number, w: number, d: number, step = 0.8, shirts: readonly RGB[] = CLOTHS, hats: readonly RGB[] = SKIN): void { for (let i = 0; i < n; i++) this.t.person(this.s.x + x + (this.r(i, 1) - 0.5) * w, this.s.z + (z + (this.r(i, 2) - 0.5) * d) * this.flat, this.r(i, 3), shirts[Math.floor(this.r(i, 4) * shirts.length)]!, hats[Math.floor(this.r(i, 5) * hats.length)]!, step); }
  /** Una fila que da la vuelta, con lo que cada quien lleva en la mano. */
  line(n: number, x: number, z: number, carry: RGB): void { for (let i = 0; i < n; i++) { const row = Math.floor(i / 9), px = x + (row % 2 ? 8 - (i % 9) : i % 9) * 1.9, pz = z + row * 2.4; this.t.person(this.s.x + px, this.s.z + pz * this.flat, this.r(i), CLOTHS[Math.floor(this.r(i, 1) * 8)]!, SKIN[i % 4]!, 0.15); if (i % 3 !== 1) this.b(px + 0.7, 0.1, pz + 0.3, 0.8, 0.9, 0.8, carry); } }
  sign(x: number, z: number, q: RGB, tall = 3): void { this.b(x, 0.6, z, 0.16, tall, 0.16, WOOD); this.b(x, tall, z, 2, 1.3, 0.2, q); this.b(x, tall + 0.35, z + 0.12, 1.4, 0.22, 0.05, q === WHITE ? DARK : WHITE); this.b(x, tall + 0.78, z + 0.12, 1.4, 0.22, 0.05, q === WHITE ? DARK : WHITE); }
  signs(n: number, x: number, z: number, w: number, d: number): void { for (let i = 0; i < n; i++) this.sign(x + (this.r(i, 8) - 0.5) * w, z + (this.r(i, 9) - 0.5) * d, [WHITE, RED, YEL][i % 3]!, 2.7 + this.r(i) * 0.9); }
  /** Un trapo largo entre dos palos. */
  cloth(x: number, z: number, w: number, q: RGB, ink: RGB = WHITE): void { for (const s of [-1, 1]) this.b(x + s * w / 2, 0, z, 0.22, 5, 0.22, WOOD); this.b(x, 2.9, z, w, 1.9, 0.14, q); for (let i = 0; i < 6; i++) this.b(x + (i - 2.5) * w / 7.5, 3.4, z + 0.1, w / 11, 0.9, 0.06, ink); }
  tent(x: number, z: number, q: RGB, s = 1, cross = false): void { this.b(x, 0, z, 5 * s, 1.9 * s, 4.4 * s, q); for (let i = 0; i < 3; i++) this.b(x, (1.9 + i * 0.62) * s, z, (5.4 - i * 1.7) * s, 0.64 * s, 4.8 * s, q); this.b(x, 0, z + 2.22 * s, 1.3 * s, 1.6 * s, 0.1, DARK); if (cross) { this.b(x + 1.7 * s, 0.7 * s, z + 2.25 * s, 1.2 * s, 0.36 * s, 0.08, RED); this.b(x + 1.7 * s, 0.3 * s, z + 2.25 * s, 0.36 * s, 1.2 * s, 0.08, RED); } }
  /** Carro, van, camión o tanque de agua, a lo largo de x o de z. */
  car(x: number, z: number, q: RGB, long = 4, tall = 1.5, side = false, lights = 0): void {
    const p = (a: number, y: number, l: number, h: number, w: number, c: RGB): void => { if (side) this.b(x, y, z + a, w, h, l, c); else this.b(x + a, y, z, l, h, w, c); };
    for (const s of [-1, 1]) p(s * long * 0.3, 0.05, 0.8, 0.7, 2.1, DARK); p(0, 0.4, long, tall * 0.55, 1.95, q);
    if (tall > 2) { p(-long * 0.08, 0.4 + tall * 0.5, long * 0.84, tall * 0.55, 1.95, q); p(long * 0.38, 0.4 + tall * 0.42, long * 0.2, 0.8, 2, GLASS); } else { p(-0.2, 0.4 + tall * 0.5, long * 0.52, 0.7, 1.7, GLASS); p(-0.2, 1 + tall * 0.5, long * 0.44, 0.12, 1.6, q); }
    if (lights) { const y = 0.7 + tall; this.t.puff(this.s.x + x - (side ? 0 : 0.5), y, this.s.z + z - (side ? 0.5 : 0), 10, 0.1 + this.r(x), 0, 2); this.t.puff(this.s.x + x + (side ? 0 : 0.5), y, this.s.z + z + (side ? 0.5 : 0), 10, 0.6 + this.r(x), lights > 1 ? 0 : 6, 2); }
  }
  tank(x: number, z: number, q: RGB): void { this.car(x + 3.4, z, WHITE, 2.4, 2.2); this.b(x - 0.6, 0.9, z, 5.4, 2, 2.1, q); this.b(x - 0.6, 1.2, z, 5.6, 1.4, 2.4, q); for (const s of [-2.2, 1.4]) this.b(x + s, 0.05, z, 0.9, 0.8, 2.2, DARK); }
  fence(x: number, z: number, n: number, side = false): void { for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = i * 4.4 + j * 0.95 - (n * 4.4) / 2 + 0.7; this.b(x + (side ? 0 : a), 0.75, z + (side ? a : 0), side ? 0.2 : 0.95, 0.55, side ? 0.95 : 0.2, j % 2 ? WHITE : RED); } }
  crates(x: number, z: number, n: number, q: RGB): void { for (let i = 0; i < n; i++) this.b(x + (i % 4) * 1.5, Math.floor(i / 8) * 1.3, z + (Math.floor(i / 4) % 2) * 1.5, 1.3, 1.25, 1.3, i % 3 ? q : [q[0] * 0.7, q[1] * 0.7, q[2] * 0.7]); }
  flag(x: number, z: number, q: RGB, h = 7, w = 3): void { this.b(x, 0, z, 0.24, h, 0.24, STEEL); this.b(x + w / 2, h - 2, z, w, 1.9, 0.14, q); }
  lamp(x: number, y: number, z: number, tone = 3, size = 1): void { this.t.puff(this.s.x + x, y, this.s.z + z, 0, this.r(x, z), tone, size); }
  fire(x: number, y: number, z: number, size = 0.8, n = 5): void { for (let i = 0; i < n; i++) this.t.puff(this.s.x + x + (this.r(i, 1) - 0.5) * size * 2, y, this.s.z + z + (this.r(i, 2) - 0.5) * size * 2, 4, this.r(i), 0, size); }
  smoke(x: number, y: number, z: number, size = 1, n = 9): void { for (let i = 0; i < n; i++) this.t.puff(this.s.x + x, y, this.s.z + z, 7, this.r(i), 0, size, i / n); }
  dust(n: number, w: number, d: number): void { for (let i = 0; i < n; i++) this.t.puff(this.s.x + (this.r(i, 1) - 0.5) * w, 0.4, this.s.z + (this.r(i, 2) - 0.5) * d, 9, this.r(i), 0, 1, i / n); }
  /** Las luces de una fiesta, en cuerdas de colores entre postes. */
  garland(z: number, w: number): void { for (const s of [-1, 1]) this.b((s * w) / 2, 0, z, 0.24, 6, 0.24, WOOD); for (let i = 0; i <= 12; i++) { const x = (i / 12 - 0.5) * w, y = 5.8 - Math.sin((i / 12) * Math.PI) * 1.5; if (i % 2) this.b(x, y - 0.7, z, 0.9, 0.75, 0.08, [RED, YEL, BLUE, GREEN, PINK][i % 5]!); else this.lamp(x, y, z, 3); } }
  /** Un barco anclado en el río, puesto en el sentido del agua. */
  ship(z: number, q: RGB, guns: boolean): void {
    const Z = this.s.z + z, X = this.t.river(Z), rot = Math.atan2(8, this.t.river(Z + 4) - this.t.river(Z - 4)), c = Math.cos(rot), n = Math.sin(rot), go = (y: number, a: number, w: number, h: number, d: number, tone: RGB): void => { this.t.box(X + a * c, y, Z + a * n, rot, d, h, w, 0, tone, 0, STILL); };
    go(0.1, 0, 6.4, 2.2, 21, q); go(0.1, 11.6, 4, 2.2, 3, q); go(0.1, 13.6, 1.9, 2.1, 2, q); go(2.3, -2, 4.6, 2.4, 7.5, [q[0] * 1.3, q[1] * 1.3, q[2] * 1.3]); go(4.7, -1.2, 3.2, 1.7, 3.6, WHITE); go(5.2, -1.1, 3.3, 0.7, 3.7, GLASS); go(6.4, -2, 0.4, 4.4, 0.4, DARK); go(9, -2, 2.6, 0.24, 0.3, DARK); go(4.7, -4.6, 1.8, 2.6, 1.8, RED);
    if (guns) for (const a of [5.4, 8]) { go(2.3, a, 2.4, 1.3, 2.4, STEEL); go(2.8, a + 2, 0.4, 0.4, 3.4, DARK); }
    this.t.puff(X - 2 * c, 11, Z - 2 * n, 10, this.r(z), 0, 2.4);
  }
  walk(n: number, w: number, z: number): void { for (let i = 0; i < n; i++) { const g = 1, sp = 1 + this.r(i) * 0.5, ph = this.r(i, 2), zz = z + (this.r(i, 3) - 0.5) * 4, q = CLOTHS[i % 8]!, p = (a: number, b: number, c: number, y: number, col: RGB): void => { this.t.box(this.s.x - w / 2, 0, this.s.z + zz, 0, a, b, c, ph, col, sp, ALONG_X, g * w, 0, y); }; p(0.5, 0.85, 0.42, 0.05, DARK); p(0.72, 0.8, 0.5, 0.9, q); p(0.45, 0.45, 0.45, 1.7, SKIN[i % 4]!); if (i % 2) p(0.9, 0.9, 1.1, 1.5, [WOOD, WHITE, BLUE][i % 3]!); } }
}

const FACTORY = ['fabrica', 'taller', 'racimo', 'automata', 'ladrillera', 'goods', 'material'] as const, HOMES = ['homes'] as const, PLANT = ['reactor', 'central', 'vapor', 'carbonera', 'molino', 'energy'] as const, SCHOOL = ['universidad', 'escuela', 'hospital', 'ministerio', 'plaza', 'services'] as const, BANK = ['bolsa', 'banco', 'oficinas', 'money'] as const, FIELD = ['huerta', 'granja', 'vertical', 'finca', 'food'] as const, DOOR = ['mercado', 'estacion', 'portal', 'franca', 'trade'] as const, SQUARE = ['plaza', 'parque', 'services'] as const;
const police = (k: Stage, x: number, z: number, side = false): void => { k.car(x, z, WHITE, 4.2, 1.5, side, 1); };
const envoy = (q: RGB) => (k: Stage): void => { for (let i = 0; i < 3; i++) k.car(-7 + i * 6.2, 1.5, DARK, 4.8, 1.5); for (const x of [-9, 0, 9]) k.flag(x, -3, q, 8, 3.4); k.crowd(8, 0, -5.5, 14, 2, 0.2, [DARK], SKIN); k.crowd(10, 0, 6.5, 18, 3); };

/** Los sucesos, por su nombre en las reglas. */
const PLAYS: Record<string, Play> = {
  sequia: { at: ['pozo', 'acueducto', 'bombeo', 'water'], icon: 'water', tone: 'warn', stay: 5, draw: (k) => { k.line(24, -9, 3, BLUE); k.tank(-5, -3.5, BLUE); for (let i = 0; i < 9; i++) k.b((k.r(i) - 0.5) * 24, 0.02, 9 + (k.r(i, 2) - 0.5) * 5, 0.3 + k.r(i, 3) * 4, 0.05, 0.35, EARTH); } },
  huelga: { at: FACTORY, icon: 'people', tone: 'bad', stay: 1, draw: (k) => { k.cloth(0, -4.5, 13, RED); k.crowd(38, 0, 1.5, 24, 8, 1.1, [...CLOTHS, ORANGE, YEL], [YEL, YEL, ...SKIN]); k.signs(9, 0, 1, 22, 7); for (const x of [-10, 10]) { k.b(x, 0, 6, 1.4, 1.7, 1.4, EARTH); k.fire(x, 1.6, 6, 0.6, 5); k.smoke(x, 2.6, 6, 0.5, 5); } } },
  epidemia: { at: ['hospital', 'plaza', 'homes'], icon: 'services', tone: 'bad', stay: 4, draw: (k) => { for (let i = 0; i < 3; i++) k.tent(-9 + i * 8, -3.5, WHITE, 1.25, true); k.car(-6, 4, WHITE, 5, 2.4, false, 2); k.b(-7, 1.4, 5.02, 1.4, 0.4, 0.06, RED); k.b(-7, 0.9, 5.02, 0.4, 1.4, 0.06, RED); k.line(16, 0, 3.5, GREY); k.crowd(6, 0, 0.5, 20, 2, 1.4, [WHITE], [WHITE]); } },
  refugiados: { at: 'borde', icon: 'people', tone: 'ask', stay: 3, draw: (k) => { for (let i = 0; i < 4; i++) k.tent(-11 + i * 7, -6, [WOOD, GREY, BLUE, EARTH][i]!, 0.95); k.crowd(26, 0, 1, 24, 6, 0.5); k.crates(-11, 3.5, 7, WOOD); k.crates(5, 4, 6, EARTH); for (const x of [-4, 9]) { k.b(x, 0.8, 6.5, 4.4, 1.2, 2.2, WOOD); k.b(x, 2, 6.5, 3.6, 1.3, 1.9, GREY); for (const s of [-1.3, 1.3]) k.b(x + s, 0, 6.5, 0.9, 1, 2.5, DARK); } k.b(0, 0, -1, 1.2, 0.4, 1.2, DARK); k.fire(0, 0.5, -1, 0.7, 6); k.smoke(0, 1.6, -1, 0.4, 5); } },
  incendio: { at: ['tienda', 'taller', 'fabrica', 'mercado', 'goods'], icon: 'fire', tone: 'bad', stay: 0, draw: (k) => { for (const x of [-6, 0, 6]) { k.b(x, 0, -4, 5, 3.4, 5, EARTH); k.fire(x, 3.2, -4, 1.7, 9); k.smoke(x, 5, -4, 1.4, 12); } k.car(-7, 4.5, RED, 7, 2.6, false, 2); k.car(5, 5, RED, 7, 2.6, false, 1); k.crowd(8, 0, 1.8, 18, 2, 1.6, [YEL], [YEL]); k.crowd(14, 0, 9, 24, 2, 0.4); } },
  planta: { at: PLANT, icon: 'energy', tone: 'bad', stay: 1, draw: (k) => { k.fence(0, 4, 5); for (let i = 0; i < 12; i++) k.t.puff(k.s.x + (k.r(i) - 0.5) * 6, 0.6, k.s.z - 3, 6, k.r(i, 1), 0, 1, i / 12); k.b(0, 0.04, -3, 9, 0.06, 0.5, DARK); k.b(2, 0.04, -1.6, 0.5, 0.06, 4, DARK); for (const x of [-9, 9]) { k.b(x, 0, 3, 0.4, 3.4, 0.4, YEL); k.t.puff(k.s.x + x, 3.7, k.s.z + 3, 10, 0.2, 0, 2.6); } k.crowd(9, 0, 7, 16, 3, 1, [ORANGE, WHITE], [YEL, WHITE]); k.car(-9, 8.5, YEL, 5.6, 2.4); } },
  corrupcion: { at: BANK, icon: 'money', tone: 'bad', stay: 1, draw: (k) => { police(k, -7, 1); police(k, 7, 1); k.car(0, 2, DARK, 5, 1.5); k.crowd(24, 0, 7, 24, 4, 0.8); k.signs(5, 0, 7.5, 20, 3); k.crowd(5, 0, -2, 8, 2, 0.3, [BLUE], [BLUE]); } },
  boreas: { at: SCHOOL, icon: 'star', tone: 'ask', draw: envoy(BLUE) },
  austral: { at: SCHOOL, icon: 'star', tone: 'ask', draw: envoy(YEL) },
  tension: { at: 'rio', icon: 'alert', tone: 'bad', stay: 4, draw: (k) => { k.ship(-24, GREY, true); k.ship(24, GREY, true); } },
  empresa: { at: BANK, icon: 'money', tone: 'ask', stay: 2, draw: (k) => { for (const x of [-8, 8]) k.b(x, 0, -3, 0.7, 9, 0.7, STEEL); k.b(0, 7, -3, 19, 7, 0.6, BLUE); k.b(0, 8, -2.6, 16, 5, 0.1, WHITE); for (let i = 0; i < 5; i++) k.b(-6 + i * 3, 9, -2.5, 1.7, 3, 0.1, i % 2 ? BLUE : DARK); for (const x of [-7, 0, 7]) k.lamp(x, 14.4, -2.4, 1); k.car(-4, 4, DARK, 5.2, 1.5); k.crowd(14, 3, 6, 18, 4, 0.5, [DARK, WHITE, BLUE]); } },
  propia: { at: FACTORY, icon: 'goods', tone: 'good', stay: 2, draw: (k) => { for (let i = 0; i < 3; i++) k.car(-9 + i * 9, 2, [YEL, WHITE, YEL][i]!, 7.4, 3); k.crates(-10, 6, 12, WOOD); k.crowd(16, 2, 6.5, 18, 3, 1.4); k.cloth(0, -4, 12, YEL, DARK); } },
  precio: { at: FIELD, icon: 'food', tone: 'warn', stay: 2, draw: (k) => { for (let i = 0; i < 4; i++) { k.smoke(-9 + i * 6, 0.5, -4, 1.1, 8); k.fire(-9 + i * 6, 0.3, -4, 0.9, 4); } k.b(0, 0.03, -4, 26, 0.05, 6, DARK); k.line(12, -8, 4, WOOD); } },
  veta: { at: ['cantera', 'ladrillera', 'cementera', 'material'], icon: 'material', tone: 'good', stay: 2, draw: (k) => { for (let i = 0; i < 3; i++) k.b(0, 0.02 + i * 0.03, 0, 15 - i * 4, 0.05, 10 - i * 3, [EARTH, DARK, YEL][i]!); for (let i = 0; i < 9; i++) k.b((k.r(i) - 0.5) * 5, 0.1, (k.r(i, 1) - 0.5) * 3, 0.9, 0.8, 0.9, YEL); for (const x of [-9, 9]) { k.b(x, 0, -4, 5, 2.4, 5, EARTH); k.b(x, 2.4, -4, 3, 1.4, 3, EARTH); } k.fence(0, 6.5, 5); k.crowd(18, 0, 9, 22, 2.5, 0.3, [ORANGE, ...CLOTHS], [YEL]); for (const x of [-7, 7]) k.lamp(x, 5, 5.5); } },
  festival: { at: SQUARE, icon: 'star', tone: 'good', stay: 2, draw: (k) => { for (const z of [-7, 0, 7]) k.garland(z, 26); k.b(0, 0, -8.5, 12, 1.4, 4, WOOD); k.b(0, 1.4, -10, 12, 5, 0.5, RED); k.crowd(4, 0, -7, 9, 1, 1.2, [WHITE], SKIN); k.crowd(46, 0, 2, 26, 12, 1.6); for (let i = 0; i < 4; i++) { k.b(-11 + i * 7.4, 0, 10, 3.4, 1.7, 2.2, WOOD); k.b(-11 + i * 7.4, 2.8, 10, 4, 0.4, 3, [RED, YEL, BLUE, GREEN][i]!); } for (let i = 0; i < 26; i++) k.t.puff(k.s.x + (k.r(i) - 0.5) * 22, 17 + k.r(i, 1) * 10, k.s.z - 8 + (k.r(i, 2) - 0.5) * 14, 10, k.r(i, 3), [0, 3, 6][i % 3]!, 1.5); } },
  invento: { at: SCHOOL, icon: 'energy', tone: 'good', draw: (k) => { k.b(0, 0, -2, 3.4, 1.4, 2.4, WOOD); k.b(0, 1.4, -2, 1.7, 2.6, 1.7, ORANGE); k.b(0, 2, -2, 2, 0.4, 2, STEEL); k.b(0, 3, -2, 2, 0.4, 2, STEEL); for (let i = 0; i < 6; i++) k.t.puff(k.s.x + (k.r(i) - 0.5) * 2, 4.4, k.s.z - 2, 10, k.r(i, 1), 3, 1.8); k.crowd(22, 0, 3.5, 18, 6, 0.4); k.crowd(1, 2.6, -2, 0, 0, 0.6, [WHITE], [DARK]); } },
  ladrones: { at: ['tienda', 'banco', 'mercado', 'trade', 'money'], icon: 'lock', tone: 'bad', stay: 1, draw: (k) => { k.car(-3, 0, DARK, 6, 2.6); k.crates(1.5, -1, 6, WOOD); k.crowd(6, 2, 2, 8, 3, 2, [DARK], [DARK]); police(k, 10, 6, true); police(k, -11, 6); k.crowd(4, 6, 6, 6, 3, 1.4, [BLUE], [BLUE]); } },
  nevada: { at: PLANT, icon: 'energy', tone: 'warn', stay: 3, draw: (k) => { for (let i = 0; i < 9; i++) k.b(-12 + i * 3, 0, 5 + k.r(i) * 2, 3.2, 0.8 + k.r(i, 1) * 1.6, 2.6, WHITE); k.car(-4, 0, YEL, 7, 2.6, false, 2); k.b(0.6, 0.2, 0, 0.7, 2, 3.6, ORANGE); for (const x of [-10, 9]) { k.b(x, 0, -4, 0.5, 10, 0.5, WOOD); k.b(x, 8.6, -4, 4, 0.4, 0.4, WOOD); } k.b(-0.5, 7.4, -4, 19, 0.14, 0.14, WHITE); k.crowd(9, 3, 1.5, 14, 4, 1.4, [ORANGE], [YEL]); k.t.puff(k.s.x + 9, 9.4, k.s.z - 4, 10, 0.3, 3, 2.4); } },
  deuda: { at: BANK, icon: 'money', tone: 'ask', draw: (k) => { for (let i = 0; i < 3; i++) k.car(-8 + i * 8, 1, DARK, 5.2, 1.5); k.crowd(8, 0, 5, 14, 2, 0.2, [DARK], SKIN); for (let i = 0; i < 4; i++) k.b(-5 + i * 3.4, 0.4, 5.6, 0.9, 0.7, 0.3, WOOD); } },
  cometa: { at: SQUARE, icon: 'star', tone: 'ask', stay: 1, draw: (k) => { k.crowd(34, 0, 1, 26, 12, 0.1); for (let i = 0; i < 6; i++) k.b(-10 + i * 4, 0.03, 4 - (i % 2) * 6, 3, 0.08, 2, CLOTHS[i]!); for (let i = 0; i < 30; i++) k.t.puff(k.s.x - 16 + i * 1.1, 58 - i * 0.5, k.s.z - 22 + i * 0.35, 0, k.r(i), 3, 1); k.lamp(18, 42, -11, 3, 3); } },
  tunel: { at: ['muelle', 'embarcadero', 'trade', 'goods'], icon: 'wrench', tone: 'ask', stay: 7, draw: (k) => { k.b(0, 0, -5, 13, 7, 3, GREY); k.b(0, 0, -3.4, 7.6, 5.2, 0.3, DARK); for (const x of [-2, 2]) k.lamp(x, 4.4, -3); k.b(-10, 0, 3, 5, 2.6, 5, EARTH); k.b(-10, 2.6, 3, 3, 1.4, 3, EARTH); k.car(5, 3, YEL, 6.4, 2.6); k.fence(0, 7, 5); k.crowd(12, 0, 2, 16, 5, 1.6, [ORANGE], [YEL]); k.dust(8, 20, 8); } },
  gotera: { at: ['trade', 'goods'], icon: 'water', tone: 'bad', stay: 1, draw: (k) => { k.b(0, 0, -5, 13, 7, 3, GREY); k.b(0, 0, -3.4, 7.6, 5.2, 0.3, DARK); k.b(0, 0.03, 1, 14, 0.06, 8, POOL); k.b(3, 0.04, 4, 9, 0.06, 5, POOL); k.fence(0, 7, 5); police(k, -8, 5); k.crowd(10, 3, 8.5, 16, 2, 0.6); } },
  nota: { at: FACTORY, icon: 'news', tone: 'ask', stay: 1, draw: (k) => { k.car(-6, 1, WHITE, 6, 2.6); k.b(-7, 3.2, 1, 0.3, 2.4, 0.3, STEEL); k.b(-7, 5.4, 1, 2.6, 1.8, 0.5, WHITE); k.b(2.4, 0, 3, 0.2, 2.2, 0.2, DARK); k.b(2.4, 2, 3, 1.1, 0.8, 1.5, DARK); k.lamp(2.4, 3.2, 2.2, 3, 2); k.crowd(3, 5, 1, 4, 2, 0.4, [RED, WHITE]); k.crowd(12, 1, 7, 20, 2, 0.4); } },
  semilla: { at: FIELD, icon: 'food', tone: 'ask', stay: 3, draw: (k) => { for (let i = 0; i < 40; i++) k.b(-11 + (i % 10) * 2.4, 0, -6 + Math.floor(i / 10) * 2.4, 0.8, 2.6, 0.8, [0.10, 0.26, 0.05]); k.crates(-8, 5, 8, WHITE); k.crowd(8, 2, 6, 14, 3, 1); } },
  vecina: { at: 'borde', icon: 'people', tone: 'ask', draw: (k) => { for (let i = 0; i < 3; i++) k.car(-8 + i * 7.4, -2, [EARTH, GREY, EARTH][i]!, i === 1 ? 7 : 4.6, i === 1 ? 2.8 : 1.5); k.tent(8, 4.5, GREY, 1.1); k.crates(-9, 4, 9, WOOD); k.crowd(12, 0, 4, 12, 4, 0.3); k.flag(3.6, 6.5, WHITE, 6, 2.6); } },
  ninos: { at: FACTORY, icon: 'services', tone: 'bad', stay: 1, draw: (k) => { k.crowd(20, 0, 3, 18, 5, 1.2, [WHITE, BLUE], SKIN); k.crowd(3, 0, 7, 8, 1, 0.2, [GREEN], [DARK]); k.signs(3, 0, 7, 14, 2); for (let i = 0; i < 5; i++) k.b(-8 + i * 4, 0, -2, 1.7, 1, 1.1, WOOD); } },
  grado: { at: SCHOOL, icon: 'star', tone: 'good', stay: 1, draw: (k) => { k.b(0, 0, -5, 12, 1.2, 3.4, WOOD); k.cloth(0, -6, 13, BLUE); for (let i = 0; i < 30; i++) { const x = -9 + (i % 10) * 2, z = Math.floor(i / 10) * 2.6; k.crowd(1, x, z, 0.2, 0.2, 0.1, [BLUE], [DARK]); k.b(x, 2.2, z, 0.95, 0.14, 0.95, DARK); } k.crowd(18, 0, 9, 22, 3, 0.4); } },
  carros: { at: ['oficinas', 'homes', 'money'], icon: 'trade', tone: 'warn', stay: 2, draw: (k) => { for (let i = 0; i < 20; i++) k.car(-13 + (i % 5) * 6, -7 + Math.floor(i / 5) * 4.2, CLOTHS[Math.floor(k.r(i) * 7)]!, 4.2 + k.r(i, 1), i % 7 === 3 ? 2.6 : 1.5); for (let i = 0; i < 10; i++) k.lamp(-10 + (i % 5) * 6, 1, i < 5 ? -7 : 1.4, 0); police(k, 0, 10.5); } },
  moneda: { at: ['tienda', 'mercado', 'banco', 'money'], icon: 'money', tone: 'bad', stay: 2, draw: (k) => { k.line(27, -9, 1, GREEN); k.signs(3, 0, -3, 16, 1); k.crowd(8, 0, 9, 18, 2, 1); } },
  espia: { at: PLANT, icon: 'spy', tone: 'bad', stay: 1, draw: (k) => { police(k, -6, 0); police(k, 6, 0); k.crowd(1, 0, 1.5, 0, 0, 0, [DARK], [DARK]); k.crowd(5, 0, 3, 6, 2, 0.4, [BLUE], [BLUE]); k.fence(0, 6, 4); k.crowd(9, 0, 8.5, 16, 2, 0.3); } },
  fuga: { at: HOMES, icon: 'people', tone: 'warn', stay: 2, draw: (k) => { k.car(-6, 0, YEL, 8, 3.2); k.car(6, 0, WHITE, 6.4, 2.6); k.crates(-3, 4, 9, WOOD); k.walk(12, 26, 7); k.crowd(4, 4, 3.4, 6, 2, 0.8); } },
  mural: { at: BANK, icon: 'star', tone: 'good', stay: 4, draw: (k) => { k.b(0, 0, -5, 16, 12, 0.8, DARK); k.b(0, 1.5, -4.55, 13, 9.4, 0.1, YEL); k.b(0, 1.5, -4.45, 0.7, 9.4, 0.1, DARK); k.b(0, 6, -4.45, 13, 0.7, 0.1, DARK); for (const x of [-4, 4]) for (const y of [4, 8.6]) k.lamp(x, y, -4, 3, 2); k.crowd(26, 0, 4, 22, 7, 0.3); } },
  peces: { at: 'rio', icon: 'water', tone: 'bad', stay: 2, draw: (k) => { for (let i = 0; i < 60; i++) { const z = (k.r(i) - 0.5) * 70, x = k.t.river(k.s.z + z) - k.s.x + (k.r(i, 1) - 0.5) * 12; k.b(x, 0.12, z, 1.7, 0.2, 0.6, i % 3 ? WHITE : STEEL); } } },
  casa: { at: HOMES, icon: 'homes', tone: 'ask', stay: 1, draw: (k) => { k.b(0, 0, -1, 7, 3.6, 6, YEL); k.b(0, 3.6, -1, 8, 1, 7, RED); k.b(0, 4.6, -1, 5, 1, 7, RED); k.b(0, 0, 2.05, 1.3, 2.3, 0.12, WOOD); k.lamp(2.2, 1.9, 2.3); k.b(6, 0, 1, 0.7, 2.6, 0.7, WOOD); k.b(6, 2.4, 1, 3.2, 2.6, 3.2, GREEN); for (let i = 0; i < 5; i++) k.b(5 + k.r(i) * 2.4, 3 + k.r(i, 1) * 1.6, 2.7, 0.4, 0.4, 0.3, YEL); k.fence(0, 5.5, 3); k.car(-9, 2, YEL, 6.4, 2.8, true); k.crowd(7, -3, 8, 12, 2, 0.4, [ORANGE], [YEL]); k.crowd(1, 1.6, 3, 0, 0, 0, [PINK], [WHITE]); } },
};
const LINKED: Record<string, string> = { tunel2: 'tunel', nota2: 'nota', semilla2: 'semilla', vecina2: 'vecina' };
const LETTER: Play = { at: 'borde', icon: 'news', tone: 'ask', draw: (k) => { for (let i = 0; i < 3; i++) k.car(-8 + i * 7, -3, i === 1 ? RED : DARK, 5, 1.5); for (const x of [-10, -3, 4, 11]) k.flag(x, -6, RED, 8, 3.2); k.tent(0, 4.5, WHITE, 1.5); k.crowd(4, 0, 9, 5, 1.4, 0.1, [DARK, WHITE]); k.crowd(12, 0, 0.6, 18, 2, 0.3, [RED, DARK]); } };

/** Los problemas que se ven sin que nadie avise: se quedan mientras duren. */
const TROUBLE: Record<string, Play & { title: string; says: string }> = {
  hambre: { title: 'Fila por comida', says: 'No alcanza la comida', at: ['mercado', 'tienda', 'huerta', 'food'], icon: 'food', tone: 'bad', draw: (k) => { k.line(27, -9, 1, WOOD); k.b(0, 0, -4, 8, 1.6, 2, WOOD); k.b(0, 3, -4, 9, 0.4, 3.4, RED); for (const x of [-4.2, 4.2]) k.b(x, 0, -3, 0.2, 3, 0.2, WOOD); } },
  sed: { title: 'Fila por agua', says: 'Los tanques están vacíos', at: ['pozo', 'acueducto', 'bombeo', 'water', 'homes'], icon: 'water', tone: 'bad', draw: (k) => { k.line(27, -9, 2, BLUE); k.tank(-3, -4, BLUE); } },
  oscuro: { title: 'Sin luz', says: 'La gente sale con velas', at: [], icon: 'energy', tone: 'bad', draw: (k) => { k.crowd(20, 0, 2, 22, 6, 0.4); for (let i = 0; i < 20; i++) k.fire((k.r(i, 1) - 0.5) * 22 + 0.5, 1.5, 2 + (k.r(i, 2) - 0.5) * 6, 0.17, 1); } },
  carpas: { title: 'Duermen en carpas', says: 'No hay casas para todos', at: HOMES, icon: 'homes', tone: 'warn', draw: (k) => { for (let i = 0; i < 6; i++) k.tent(-9 + (i % 3) * 8.5, -4 + Math.floor(i / 3) * 7, [BLUE, ORANGE, GREY, GREEN, WHITE, EARTH][i]!, 0.9); k.crowd(14, 0, 0, 24, 3, 0.6); k.b(0, 0, 7.5, 1.1, 0.4, 1.1, DARK); k.fire(0, 0.5, 7.5, 0.55, 5); } },
  paro: { title: 'Buscan trabajo', says: 'Hay más gente que empleos', at: FACTORY, icon: 'people', tone: 'warn', draw: (k) => { k.line(27, -9, 1, GREY); k.sign(0, -2.6, WHITE, 3.4); } },
  robos: { title: 'Robos', says: 'Falta seguridad', at: ['tienda', 'banco', 'casino', 'money', 'trade'], icon: 'lock', tone: 'warn', draw: (k) => { police(k, -8, 1); police(k, 8, 2, true); k.crowd(4, 0, 0, 14, 5, 2.4, [DARK], [DARK]); k.crowd(4, -4, 4, 8, 2, 1.6, [BLUE], [BLUE]); k.fence(2, -2.5, 2); } },
  protesta: { title: 'Protesta', says: 'Un grupo no aguanta más', at: SCHOOL, icon: 'alert', tone: 'bad', draw: (k) => { k.cloth(0, -4, 14, WHITE, RED); k.crowd(44, 0, 2, 26, 9, 1.3); k.signs(11, 0, 2, 24, 8); police(k, -9, 9); police(k, 9, 9); k.crowd(8, 0, 9, 9, 1, 0.1, [DARK], [BLUE]); } },
  cerrado: { title: 'Puerto cerrado', says: 'Alguien bloquea lo que compras', at: DOOR, icon: 'siege', tone: 'bad', draw: (k) => { k.fence(0, 0, 5); for (let i = 0; i < 4; i++) k.car(-10 + i * 7, 4.5, [WHITE, YEL, STEEL, BLUE][i]!, 6, 2.7); k.crowd(8, 0, 1.8, 18, 1, 0.5); for (const x of [-9, 9]) k.t.puff(k.s.x + x, 2, k.s.z, 10, 0.2, 0, 2.4); } },
  humo: { title: 'No se puede respirar', says: 'El humo cae donde vive la gente', at: HOMES, icon: 'smoke', tone: 'warn', draw: (k) => { for (let i = 0; i < 16; i++) k.t.puff(k.s.x + (k.r(i) - 0.5) * 24, 0.4, k.s.z + (k.r(i, 1) - 0.5) * 10, 9, k.r(i, 2), 0, 2.2, i / 16); k.crowd(14, 0, 3, 20, 5, 0.6, [GREY, WHITE], [WHITE]); k.signs(4, 0, 2, 18, 3); } },
};
const BLOC: Record<Bloc, { name: string; at: readonly string[] }> = { barrios: { name: 'los barrios', at: HOMES }, obreros: { name: 'los obreros', at: FACTORY }, comerciantes: { name: 'los comerciantes', at: BANK }, tecnicos: { name: 'los técnicos', at: SCHOOL } };

/** Un lugar para la escena: al lado de un edificio que venga al caso, en un lote libre si hay, o en la calle. */
function place(c: City, at: Play['at'], seed: number, taken: number[]): Pick<Situation, 'x' | 'z' | 'shut' | 'lot' | 'wide'> | null {
  const X = (l: number): number => ((l % SIDE) - MID) * P, Z = (l: number): number => (Math.floor(l / SIDE) - MID) * P, far = (x: number, z: number): boolean => taken.every((t) => Math.hypot(X(t) - x, Z(t) - z) > 60);
  const ready = c.buildings.filter((b) => b.kind !== 'puente'); if (!ready.length) return null;
  if (at === 'rio') { const own = ready.map((b) => b.lot).sort((p, q) => Math.abs(Z(p)) - Math.abs(Z(q)))[0]!; return { x: 0, z: Z(own), shut: [], lot: own, wide: true }; }
  const open = (l: number): boolean => !c.lots[l] && isOpen(c, l) && c.terrain[l] !== 'river' && c.terrain[l] !== 'wood';
  // Lo de las afueras: el lote libre que queda más hacia la cámara, pegado a la ciudad.
  if (at === 'borde') { const l = ready.flatMap((b) => around(b.lot)).filter(open).sort((p, q) => X(q) + Z(q) - X(p) - Z(p) + (h1(q, seed) - h1(p, seed)) * 40)[0]; return l === undefined ? null : { x: X(l), z: Z(l), shut: [], lot: l, wide: false }; }
  let list = ready; for (const a of at.length ? at : ['']) { const q = a ? ready.filter((b) => b.kind === a || kind(b.kind).family === a) : ready.filter((b) => !b.lit); if (q.length) { list = q; break; } }
  // Un lote libre cerca de un edificio que venga al caso, sin nada alto delante: la cámara mira desde +x, +z.
  let best = -1, low = 1e9;
  for (const b of list) for (const m of around(b.lot, 3)) {
    if (!open(m) || taken.includes(m)) continue; const step = Math.max(Math.abs((m % SIDE) - (b.lot % SIDE)), Math.abs(Math.floor(m / SIDE) - Math.floor(b.lot / SIDE))), hid = [m + SIDE + 1, m + SIDE, m + 1].reduce((a, q, i) => a + (c.lots[q] ? (i ? 0.8 : 1.4) : 0), 0);
    const cost = step * 1.5 + hid + (far(X(m), Z(m)) ? 0 : 3) + h1(m, seed); if (cost < low) { low = cost; best = m; }
  }
  if (best >= 0) return { x: X(best), z: Z(best), shut: [], lot: best, wide: false };
  const l = [...list].sort((p, q) => h1(p.lot, seed) - h1(q.lot, seed))[0]!.lot;
  return { x: X(l), z: Z(l) + P / 2 - 1, shut: [l], lot: l, wide: false };
}

/** Lo que está pasando ahora en esta ciudad, lo más grave primero. Lo que espera respuesta va siempre de primero. */
export function situationsOf(w: World, c: City): Situation[] {
  if (w.lesson && !w.pending) return []; const out: Situation[] = [], m = monthOf(w), taken: number[] = [];
  const put = (id: string, p: Play, title: string, says: string, seed: number, tone = p.tone): void => { if (out.some((s) => s.id === id)) return; const at = place(c, p.at, seed, taken); if (!at) return; taken.push(at.lot); out.push({ id, title, says, icon: p.icon, tone, seed, ...at }); };
  if (c.human) {
    const e = w.pending && eventOf(w.pending.event); if (e) put(e.id, PLAYS[LINKED[e.id] ?? e.id] ?? LETTER, e.title, 'Espera tu respuesta', w.doneEvents[e.id] ?? 0, 'ask');
    for (const [when, id] of [...(w.chose ?? [])].reverse()) { const q = PLAYS[LINKED[id] ?? id], ev = eventOf(id); if (q && ev && m - when <= (q.stay ?? 0) && q.stay !== 0) put(id, q, ev.title, 'Pasó hace poco', w.doneEvents[id] ?? 0, q.tone === 'ask' ? 'good' : q.tone); }
  }
  const f = c.rep.flow, s = c.id * 7 + 1, no = (id: string, on: boolean, seed = s): void => { const t = TROUBLE[id]!; if (on) put(id, t, t.title, t.says, seed); };
  if (m > 1) {
    no('hambre', f.food.short > 0.5); no('sed', f.water.short > 0.5); no('oscuro', c.rep.dark > 0);
    const mad = (Object.keys(BLOC) as Bloc[]).filter((b) => c.blocs[b] < 30).sort((a, b) => c.blocs[a] - c.blocs[b])[0]; if (mad) put('protesta', { ...TROUBLE.protesta!, at: BLOC[mad].at }, `Protestan ${BLOC[mad].name}`, `Su confianza va en ${Math.round(c.blocs[mad])}`, s);
    no('cerrado', w.sieges.some((q) => q.to === c.id) || c.expelled > w.tick); no('robos', c.people > 200 && c.rep.security < c.people / 700); no('carpas', c.people > c.rep.homes * 1.02); no('paro', c.people > 80 && c.rep.workers > c.rep.jobs * 1.25);
  }
  return out.slice(0, 5);
}
export const sceneKey = (l: readonly Situation[]): string => l.map((s) => `${s.id}${s.x}/${s.z}`).join();
/** Arma la escena con las piezas que le pasan. */
export function stage(t: Tools, s: Situation): void { const p = PLAYS[LINKED[s.id] ?? s.id] ?? TROUBLE[s.id] ?? LETTER; const at = s.wide ? { ...s, x: t.river(s.z) } : s; p.draw(new Stage(t, at)); }
