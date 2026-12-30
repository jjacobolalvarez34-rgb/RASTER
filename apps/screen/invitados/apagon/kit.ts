// APAGÓN: las piezas con las que se arma todo. Un edificio es una lista de cubos; cada cubo dice de qué está hecho.
// Sale del prototipo del dueño ("Ciudad brutalista modular"): mismas piezas, ahora con semilla propia y más materiales.

/** Material de un cubo: c0–c9 concreto, m0–m9 metal, ox acento, l0 luz tibia, l1 roja, l2 fría, n0–n5 neón, #rrggbb pintado. */
export type Ink = string;
/** 0 liso, 1 fachada con ventanas, 2 rejilla, 3 luz, 4 letrero, 5 suelo, 6 una ventana, 8 tablas o ladrillo. */
export type Skin = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 8;
export interface Cube { x: number; y: number; z: number; w: number; h: number; d: number; r: number; g: number; b: number; k: Skin; s: number; u: number }
export interface Glow { x: number; y: number; z: number; r: number; g: number; b: number; f: number }
/** Luces y humos vivos: 0 farola o antena, 3 dron, 4 fuego, 5 humo de chimenea, 6 vapor, 8 humo de cocina. */
export interface Spark { x: number; y: number; z: number; t: number; s: number; c: number; v: number; u: number }
/** Algo que gira o se mueve: aspas, grúas. */
export interface Mover { x: number; y: number; z: number; w: number; h: number; d: number; r: number; g: number; b: number; kind: number; s: number }
export interface Built { cubes: Cube[]; glows: Glow[]; sparks: Spark[]; movers: Mover[]; top: number }
type Box = [x: number, z: number, w: number, d: number];

const hex = (h: string): [number, number, number] => [0, 2, 4].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2) as [number, number, number];
export const NEON = ['2fd8c0', 'ff4a1c', 'ff2f9e', '6cf23a', 'ffa51c', '2f8dff'] as const;
export const CON: Ink[] = ['c0', 'c2', 'c4', 'c6', 'c8', 'c9'];
export const MET: Ink[] = ['m2', 'm3', 'm4', 'm5'];
export const BRICK: Ink[] = ['#7d4632', '#6f3d2c', '#8a5138', '#744a38'];
export const PAINT: Ink[] = ['#b9a98a', '#a8907a', '#c2b59b', '#8f9a94', '#b58a6a', '#9c7f74', '#cdbfa6'];
export const TILE: Ink[] = ['#8a4326', '#7a3a22', '#96502e', '#6d3524'];
export const LEAF: Ink[] = ['#3f5a2c', '#4d6a33', '#35502c', '#5b7338', '#47602a'];
export const WOOD: Ink[] = ['#5b4230', '#6c5038', '#4a3527'];
export const CLOTH: Ink[] = ['#b8472f', '#d59b3a', '#3f7f7a', '#c9bda5', '#7a4a6d', '#4f6f94'];

function ink(c: Ink, k: Skin): [number, number, number] {
  const n = Number(c[1]);
  if (c[0] === 'c') return [0, n / 9, 0];
  if (c[0] === 'm') return [1, n / 9, 0];
  if (c === 'ox') return [2, 0, 0];
  if (c[0] === 'l') return [3, n === 0 ? 0 : n === 1 ? 0.5 : 1, 0];
  if (c[0] === 'n') { const h = hex(NEON[n % 6] ?? NEON[0]); return [10 + h[0], h[1], h[2]]; }
  const h = hex(c.slice(1));
  void k;
  return [10 + h[0], h[1], h[2]];
}

export class Kit {
  readonly out: Built = { cubes: [], glows: [], sparks: [], movers: [], top: 0 };
  /** Umbral de apagón propio: con poca luz, unos se apagan antes que otros. */
  u = 0.3;
  private s: number;
  readonly fine: number;
  readonly era: number;
  /** `fine`: de 0 a 1, cuánto detalle menudo. */
  constructor(seed: number, fine: number, era: number) { this.fine = fine; this.era = era; this.s = (Math.abs(seed) % 2147483645) + 1; this.r(); this.r(); this.u = 0.05 + 0.6 * this.r(); }
  r = (): number => (this.s = (this.s * 16807) % 2147483647) / 2147483647;
  rr = (a: number, b: number): number => a + this.r() * (b - a);
  ri = (a: number, b: number): number => Math.floor(this.rr(a, b + 1));
  el = <T>(a: readonly T[]): T => a[(this.r() * a.length) | 0] as T;
  static q(x: number): number { return Math.round(x * 2) / 2; }
  q = Kit.q;

  add(x: number, y: number, z: number, w: number, h: number, d: number, c: Ink, k: Skin = 0, s = this.r()): void {
    if (w <= 0.02 || h <= 0.02 || d <= 0.02) return;
    const [r, g, b] = ink(c, k);
    this.out.cubes.push({ x, y, z, w, h, d, r, g, b, k, s, u: this.u });
    if (y + h > this.out.top && k !== 4) this.out.top = y + h;
  }
  glow(x: number, y: number, z: number, c: string, f: number): void { const h = hex(c); this.out.glows.push({ x, y, z, r: h[0], g: h[1], b: h[2], f }); }
  spark(x: number, y: number, z: number, t: number, c: number, v = 0, u = this.u): void { this.out.sparks.push({ x, y, z, t, s: this.r(), c, v, u }); }
  mover(x: number, y: number, z: number, w: number, h: number, d: number, c: Ink, kind: number, s: number): void { const [r, g, b] = ink(c, 0); this.out.movers.push({ x, y, z, w, h, d, r, g, b, kind, s }); }

  /** Pega un cubo a una cara de la caja. Cara: 0 +x, 1 −x, 2 +z, 3 −z. `a`: posición a lo largo; `out`: cuánto sobresale. */
  face([x, z, w, d]: Box, f: number, a: number, y: number, wide: number, tall: number, out: number, c: Ink, k: Skin = 0, s = this.r()): void {
    const g = f % 2 ? -1 : 1;
    if (f < 2) this.add(x + g * (w / 2 + out / 2), y, z + a, out, tall, wide, c, k, s); else this.add(x + a, y, z + g * (d / 2 + out / 2), wide, tall, out, c, k, s);
  }
  static len = (T: Box, f: number): number => (f < 2 ? T[3] : T[2]);

  /** Lo menudo que ensucia una fachada: ductos, balcones, aires, escaleras. */
  greeble(T: Box, y: number, h: number, much = 1): void {
    const n = Math.round(3.6 * this.fine * much * Math.max(1, h / 9));
    for (let f = 0; f < 4; f++) for (let i = 0; i < n; i++) if (this.r() < 0.8) this.bit(T, f, (-0.5 + (i + 0.5) / n) * Kit.len(T, f) * 0.84, y + this.rr(0.4, Math.max(0.5, h - 4)), Math.min(5, h * 0.5));
  }
  private bit(T: Box, f: number, a: number, y: number, h: number): void {
    const { rr, r, el, q, ri } = this;
    switch (ri(0, 10)) {
      case 0: { const w = q(rr(2, 5)), t = q(rr(1.5, Math.min(5, h))); this.face(T, f, a, y, w, t, 0.5, el(CON)); if (r() < 0.5) this.face(T, f, a, y + t * 0.35, w - 1, 0.5, 0.7, el(MET), 2); break; }
      case 1: { const w = q(rr(2, 4)), t = q(rr(1.5, 3)); this.face(T, f, a, y, w + 0.6, t + 0.6, 0.4, el(MET)); this.face(T, f, a, y + 0.3, w, t, 0.6, 'm1', 2); break; }
      case 2: { const w = q(rr(3, 6)), t = q(rr(2.5, Math.min(6, h))), s = q(rr(1, 2.5)); this.face(T, f, a, y, w, t, s, el(CON), 1); this.face(T, f, a, y - 0.5, w + 0.5, 0.5, s + 0.5, el(MET)); this.face(T, f, a, y + t, w + 0.5, 0.5, s + 0.5, el(CON)); if (r() < 0.35) this.face(T, f, a, y - 0.6, w, 0.12, s + 0.4, el(['l0', 'l2', 'l1']), 3); break; }
      case 3: { const g = 0.5 + 0.5 * (r() < 0.4 ? 1 : 0); this.face(T, f, a, y - rr(0, 3), g, h + rr(1, 5), g, el(['ox', ...MET])); for (let i = 1; i < h; i += 2.5) this.face(T, f, a, y + i, g + 0.4, 0.35, g + 0.2, el(MET)); break; }
      case 4: for (let i = 0, n = ri(3, 5); i < n; i++) this.face(T, f, a + i * 0.7, y - rr(0, 2), 0.35, h + rr(0, 4), 0.35 + 0.25 * (i % 2), el(['ox', 'm1', 'm2'])); break;
      case 5: for (let i = 0; i * 1.5 < h; i++) { this.face(T, f, a, y + i * 1.5, 4, 0.2, 1.4, 'm1'); this.face(T, f, a + (i % 2 ? -1.2 : 1.2), y + i * 1.5 + 0.2, 0.3, 1.3, 1.2, 'm1'); } for (const e of [-2, 2]) this.face(T, f, a + e, y, 0.2, h, 1.4, 'm0'); break;
      case 6: { const w = q(rr(3, 5)); for (let i = 0; i < h; i += 3) { this.face(T, f, a, y + i, w, 0.35, 1.5, el(CON)); this.face(T, f, a, y + i + 1.1, w, 0.15, 1.55, 'm1'); if (r() < 0.6) this.face(T, f, a + rr(-1, 1), y + i + 0.35, 0.8, 0.8, 0.8, el(MET), 2); } break; }
      case 7: for (let i = 0; i < ri(2, 6); i++) this.face(T, f, a + (i % 3) * 1.5 - 1.5, y + ((i / 3) | 0) * 1.8, 1, 1, 0.8, 'm6', 2); break;
      case 8: { const s = q(rr(2, 4)); this.face(T, f, a, y, 0.7, 0.7, s, 'ox'); this.face(T, f, a, y - 1.5, 0.5, 1.5, s * 0.45, 'ox'); break; }
      case 9: { const c = el(['l1', 'l0', 'l2', 'l1']); for (let i = 0; i < ri(3, 7); i++) this.face(T, f, a + (i % 3) * 0.9, y + ((i / 3) | 0) * 0.9, 0.45, 0.45, 0.55, c, 3); break; }
      default: for (let i = 0; i < 4; i++) this.face(T, f, a, y + (i * h) / 4, 1.5, h / 4, 2.4 - i * 0.55, el(CON));
    }
  }
  /** Lo que hay encima: antepecho, tanques, antenas. */
  roof(T: Box, y: number, tall: boolean): void {
    const [x, z, w, d] = T, { rr, r, el, q, ri } = this;
    for (const g of [-1, 1]) { this.add(x + g * (w / 2 - 0.25), y, z, 0.5, 1, d, 'm3'); this.add(x, y, z + g * (d / 2 - 0.25), w - 1, 1, 0.5, 'm3'); }
    for (let i = 0, n = Math.round(ri(3, 7) * (0.4 + 0.6 * this.fine)); i < n; i++) this.add(x + rr(-0.34, 0.34) * w, y, z + rr(-0.34, 0.34) * d, q(rr(1, 3)), q(rr(1, 3)), q(rr(1, 3)), el([...MET, ...CON]), el([0, 2, 0] as const));
    if (r() < 0.4 && w > 7) this.tank(x + rr(-0.2, 0.2) * w, y, z + rr(-0.2, 0.2) * d, 3);
    for (let i = 0, n = tall ? ri(2, 4) : ri(0, 2); i < n; i++) this.mast(x + rr(-0.4, 0.4) * w, y, z + rr(-0.4, 0.4) * d, tall ? rr(6, 20) : rr(3, 8));
    if (this.era > 2) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) if (r() < 0.6) this.spark(x + i * w * 0.48, y + 1.4, z + j * d * 0.48, 0, el([0, 1, 1, 2]));
  }
  tank(x: number, y: number, z: number, s: number): void {
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) this.add(x + (i * s) / 3, y, z + (j * s) / 3, 0.3, s * 0.8, 0.3, 'm1');
    this.drum(x, y + s * 0.8, z, s / 2 + 0.2, s, 'ox'); this.drum(x, y + s * 1.8, z, s / 2 - 0.3, 0.5, 'm1');
  }
  mast(x: number, y: number, z: number, h: number): void {
    this.add(x, y, z, 0.3, h, 0.3, 'm1'); this.add(x, y + h * 0.5, z, 1.3, 0.18, 0.18, 'm1'); this.add(x, y + h * 0.7, z, 0.18, 0.18, 1.1, 'm1');
    this.spark(x, y + h + 0.3, z, 0, this.el([0, 0, 1, 2]), 0, 0.02);
  }
  /** Algo redondo hecho con tres cajas cruzadas. */
  drum(x: number, y: number, z: number, r: number, h: number, c: Ink, k: Skin = 0): void {
    const a = r * 0.92, b = r * 0.38, s = this.r();
    this.add(x, y, z, a * 2, h, b * 2, c, k, s); this.add(x, y, z, b * 2, h, a * 2, c, k, s); this.add(x, y, z, r * 1.42, h, r * 1.42, c, k, s);
  }
  chimney(x: number, y: number, z: number, h: number, w: number, c: Ink, smoke: number): void {
    this.add(x, y, z, w * 1.25, h * 0.12, w * 1.25, c); this.add(x, y + h * 0.12, z, w, h * 0.88, w, c, 8);
    for (let q = y + 5; q < y + h - 1; q += 6) this.add(x, q, z, w + 0.5, 0.6, w + 0.5, 'm2');
    this.add(x, y + h, z, w + 0.7, 1, w + 0.7, 'ox'); this.add(x, y + h + 1, z, w * 0.55, 0.12, w * 0.55, 'm0');
    if (h > 14) this.spark(x, y + h + 1.7, z, 0, 0, 0, 0.02);
    for (let i = 0; i < smoke; i++) this.spark(x, y + h + 1.5, z, 5, 0, 0, i / smoke);
  }
  /** Una casa con techo de aguas hecho en escalones. `turn`: el caballete va por z. */
  house(x: number, z: number, w: number, d: number, h: number, wall: Ink, tile: Ink, turn = false): void {
    this.add(x, 0, z, w + 0.4, 0.4, d + 0.4, 'c4'); this.add(x, 0.4, z, w, h - 0.4, d, wall, 8);
    const T: Box = [x, z, w, d], n = 4, span = (turn ? w : d) + 1.2;
    for (let i = 0; i < n; i++) { const s = span * (1 - i / n); if (turn) this.add(x, h + i * 0.5, z, s, 0.55, d + 0.9, tile, 8); else this.add(x, h + i * 0.5, z, w + 0.9, 0.55, s, tile, 8); }
    // El humo no usa el azar de la casa: si lo usara, cambiaría la forma de todo lo que viene después.
    if (this.r() < 0.6) { this.add(x + w * 0.28, h + 0.6, z + d * 0.18, 0.7, 2.2, 0.7, '#6f4334', 8); const s = Math.abs(Math.sin(x * 12.9 + z * 78.2)) % 1; if (s > 0.35) for (let i = 0; i < 5; i++) this.out.sparks.push({ x: x + w * 0.28, y: h + 2.8, z: z + d * 0.18, t: 8, s: (s * 7 + i * 0.37) % 1, c: 0, v: 0, u: i / 5 + s * 0.1 }); }
    const door = this.ri(0, 3);
    for (let f = 0; f < 4; f++) {
      const L = Kit.len(T, f);
      if (f === door) { this.face(T, f, 0, 0.4, 1.1, 2.1, 0.12, this.el(WOOD)); this.face(T, f, 0, 2.6, 1.7, 0.15, 0.7, tile); }
      for (let a = -L / 2 + 1; a <= L / 2 - 0.9; a += 1.9) if (Math.abs(a) > (f === door ? 1 : 0.2) || f !== door) { this.face(T, f, a, 1.35, 0.95, 1.05, 0.1, '#201c18', 6); this.face(T, f, a, 1.2, 1.2, 0.12, 0.22, 'c8'); }
    }
  }
  tree(x: number, z: number, h: number, y = 0): void {
    const g = this.el(LEAF), t = h * 0.34;
    this.add(x, y, z, 0.35 + h * 0.03, t + 0.6, 0.35 + h * 0.03, this.el(WOOD));
    const s = h * 0.42;
    this.add(x, y + t, z, s * 1.5, h * 0.3, s * 1.25, g); this.add(x + this.rr(-0.3, 0.3), y + t + h * 0.16, z + this.rr(-0.3, 0.3), s * 1.15, h * 0.36, s * 1.45, this.el(LEAF)); this.add(x + this.rr(-0.4, 0.4), y + t + h * 0.4, z, s * 0.8, h * 0.28, s * 0.85, g);
    if (this.fine > 0.6) { this.add(x + s * 0.62, y + t + h * 0.12, z + s * 0.2, s * 0.6, h * 0.2, s * 0.6, this.el(LEAF)); this.add(x - s * 0.5, y + t + h * 0.2, z - s * 0.45, s * 0.55, h * 0.18, s * 0.6, this.el(LEAF)); }
  }
  pine(x: number, z: number, h: number): void {
    this.add(x, 0, z, 0.4, h * 0.3, 0.4, WOOD[2]!);
    for (let i = 0; i < 4; i++) { const s = h * 0.42 * (1 - i * 0.23); this.add(x, h * 0.18 + i * h * 0.2, z, s, h * 0.21, s, i % 2 ? '#2f4a30' : '#28422b'); }
  }
  lamp(x: number, z: number, h = 4): void { this.add(x, 0, z, 0.16, h, 0.16, 'm1'); this.add(x, h, z, 0.5, 0.25, 0.5, 'l0', 3); this.spark(x, h + 0.1, z, 0, 3, 0, 0.1); }
  crate(x: number, z: number, y = 0): void { const s = this.rr(0.8, 1.5); this.add(x, y, z, s, s * 0.9, s, this.el(WOOD), 8); }
  container(x: number, y: number, z: number, along: boolean): void { const c = this.el(['#7d3a26', '#35566a', '#8a7a3c', '#4a5a4a', '#6d6d6a', 'ox']); this.add(x, y, z, along ? 6 : 2.4, 2.5, along ? 2.4 : 6, c, 2, 0.1); }
  truck(x: number, z: number, along: boolean): void { const c = this.el(CLOTH); if (along) { this.add(x - 0.6, 0.5, z, 3.8, 2, 1.9, c, 0); this.add(x + 2.1, 0.4, z, 1.4, 1.6, 1.8, 'm5'); } else { this.add(x, 0.5, z - 0.6, 1.9, 2, 3.8, c, 0); this.add(x, 0.4, z + 2.1, 1.8, 1.6, 1.4, 'm5'); } }
  fence(R: number): void { for (const g of [-1, 1]) for (const y of [0.45, 0.95]) { this.add(0, y, g * R, R * 2, 0.1, 0.1, WOOD[1]!); this.add(g * R, y, 0, 0.1, 0.1, R * 2, WOOD[1]!); } for (let a = -R; a <= R; a += 3) for (const g of [-1, 1]) { this.add(a, 0, g * R, 0.18, 1.2, 0.18, WOOD[0]!); this.add(g * R, 0, a, 0.18, 1.2, 0.18, WOOD[0]!); } }

  /** Ritmo de la fachada: se repite entero, y eso le da seriedad. */
  rhythm(kind: string, T: Box, y: number, h: number, c: Ink): void {
    const L = (f: number): number => Kit.len(T, f);
    if (kind === 'trays') for (let i = 0; i * 3 < h - 1; i++) this.add(T[0], y + i * 3 + 0.6, T[1], T[2] + 2, 1.1, T[3] + 2, c);
    else if (kind === 'ribs') for (let f = 0; f < 4; f++) { const n = Math.max(2, Math.round(L(f) / 2)); for (let i = 0; i <= n; i++) this.face(T, f, -L(f) / 2 + (i * L(f)) / n, y, 0.5, h, 1.4, c); }
    else if (kind === 'shade') { for (let i = 0; i * 3 < h; i++) this.add(T[0], y + i * 3, T[1], T[2] + 2.4, 0.4, T[3] + 2.4, c); for (let f = 0; f < 4; f++) { const n = Math.max(2, Math.round(L(f) / 3)); for (let i = 0; i <= n; i++) this.face(T, f, -L(f) / 2 + (i * L(f)) / n, y, 0.4, h, 1.2, c); } }
    else if (kind === 'boxes') for (let f = 0; f < 4; f++) { const n = Math.max(1, Math.floor(L(f) / 3.5)); for (let j = 0; j * 3 < h - 2.5; j++) for (let i = 0; i < n; i++) { const a = ((i + 0.5 - n / 2) * L(f)) / n; this.face(T, f, a, y + j * 3 + 0.4, 2.6, 2.2, 1.1, c, 1); if (this.fine > 0.5) this.face(T, f, a, y + j * 3 + 2.6, 3, 0.35, 1.6, c); } }
    else if (kind === 'piers') { for (let f = 0; f < 4; f++) { const n = Math.max(1, Math.round(L(f) / 5)); for (let i = 0; i <= n; i++) this.face(T, f, -L(f) / 2 + (i * L(f)) / n, y, 1.3, h, 1.5, c); } for (let i = 0; i * 6 < h; i++) this.add(T[0], y + i * 6, T[1], T[2] + 1.4, 0.9, T[3] + 1.4, c); }
    else if (kind === 'blind') for (let f = 0; f < 4; f++) if (this.r() < 0.7) this.face(T, f, this.rr(-0.2, 0.2) * L(f), y + h * 0.2, L(f) * 0.45, h * 0.6, 0.7, c);
  }
  body(x: number, z: number, w: number, d: number, y: number, h: number, c: Ink, rhythm = '', much = 1): Box {
    const T: Box = [x, z, w, d];
    this.add(x, y, z, w, h, d, c, rhythm === 'blind' ? 0 : 1);
    if (rhythm) this.rhythm(rhythm, T, y, h, c);
    this.greeble(T, y, h, much);
    return T;
  }
  plinth(x: number, z: number, w: number, d: number, c: Ink): void { this.add(x, 0, z, w + 2, 2.5, d + 2, c); for (let f = 0; f < 4; f++) { const T: Box = [x, z, w + 2, d + 2], L = Kit.len(T, f); for (let a = -L / 2 + 1.5; a < L / 2; a += 3) this.face(T, f, a, 0, 1, 3.4, 0.6, 'm3'); } }
  /** Letrero de una marca inventada, con su luz. `id` de 0 a 11; de 12 a 17, la pizarra de precios. */
  sign(T: Box, y: number, h: number, id: number, upright: boolean, power = 70): void {
    const f = upright ? this.ri(0, 3) : this.el([0, 0, 2, 2, 1, 3]), W = Kit.len(T, f), g = f % 2 ? -1 : 1;
    let t: number;
    if (upright) { t = this.q(Math.min(15, h + 5)); const w = this.q(t / 4.2), a = W / 2 - w / 2 - 0.4; this.face(T, f, a, y, w, t, 1, 'm0', 4, id); this.face(T, f, a, y - 0.5, w + 0.6, 0.5, 1.3, 'm1'); this.face(T, f, a, y + t, w + 0.6, 0.5, 1.3, 'm1'); }
    else { const w = this.q(Math.min(W * 0.95, this.rr(8, 15))); t = w / 4; this.face(T, f, 0, y, w, t, 1, 'm0', 4, id); this.face(T, f, 0, y - 0.4, w + 0.8, 0.4, 1.3, 'm1'); this.face(T, f, 0, y + t, w + 0.8, 0.4, 1.3, 'm1'); }
    const s = (f < 2 ? T[2] : T[3]) / 2 + 5, c = SIGN_GLOW[id % 12] ?? '#fff0cf';
    this.glow(f < 2 ? T[0] + g * s : T[0], y + t / 2, f < 2 ? T[1] : T[1] + g * s, c.slice(1), power);
  }
}
/** Color de la luz que tira cada letrero. */
export const SIGN_GLOW = ['#2fd8c0', '#ff4a1c', '#ffe9d0', '#ff2f9e', '#6cf23a', '#ffa51c', '#2f8dff', '#ff6a1f', '#fff0cf', '#37d39a', '#ff2a20', '#ff3d74'] as const;
export type { Box };
