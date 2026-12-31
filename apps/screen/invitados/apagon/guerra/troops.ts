// APAGÓN, guerra de prueba: todo lo que se mueve en el campo. Se vuelve a armar en cada cuadro.
import { BRIDGE_Z, HALF, RIVER, X0, ZONE_Z, YARD, along, haul, rise, route, spot, xAt, yard, type Path, type Stage } from './scene.ts';
import { VEIN, WARN, ZONES, at, bridgeDown, isZone, joining, power, type Unit, type War, type Zone } from './war.ts';

type RGB = readonly [number, number, number];
const rgb = (h: string): RGB => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2) as unknown as RGB;
const h1 = (a: number, b = 0): number => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const OURS = rgb('#d99a3c'), THEIRS = rgb('#a8301c'), CAL = rgb('#ece7dc'), DARK = rgb('#17191b'), SKIN = [rgb('#8a5a3c'), rgb('#b57f56'), rgb('#5e3b28')], PANTS = rgb('#4a4238'), RUST = rgb('#6e2c1c'), STEEL = rgb('#6f7376'), SACK = rgb('#8f7d59'), WOOD = rgb('#6b4c2e'), GLASS = rgb('#1c262c'), SHADE: RGB = [0.02, 0.018, 0.016], CARS = ['#d8d2c4', '#b8472f', '#3f6f8f', '#d5a33a', '#8f9a94'].map(rgb), GREEN = rgb('#5d6b45'), SHIRTS = ['#d8d2c4', '#b8472f', '#3f6f8f', '#8f9a94', '#c9a24a'].map(rgb), EARTH = rgb('#3a3026');
const WARM: RGB = [4.2, 2.35, 0.95], HOT: RGB = [4.5, 0.8, 0.3], FLASH: RGB = [7, 5, 2.4];
/** La gente se dibuja más grande de lo que es: desde donde se manda, si no, no se ve. */
const BIG = 1.75, ROLL = 1.35;

interface Boom { x: number; z: number; t: number; s: number }
export class Troops {
  readonly boxes = new Float32Array(16 * 5200); readonly dots = new Float32Array(8 * 1400); m = 0; s = 0;
  private T = 0; private booms: Boom[] = []; private next = [0, 0, 0]; private readonly seen = new Map<number, { x: number; z: number; from: number }>(); private paths = new Map<string, Path>();
  /** Se oye un golpe: dónde fue y qué tan grande. */
  onBoom: (x: number, z: number, s: number) => void = () => undefined;
  constructor(private readonly stage: Stage, private readonly home: Path, private readonly joins: Path[]) {}

  private box(x: number, y: number, z: number, a: number, w: number, h: number, d: number, q: RGB): void { const o = this.m * 16, b = this.boxes; if (o + 16 > b.length) return; b[o] = x; b[o + 1] = y; b[o + 2] = z; b[o + 3] = a; b[o + 4] = w; b[o + 5] = h; b[o + 6] = d; b[o + 7] = 0; b[o + 8] = q[0]; b[o + 9] = q[1]; b[o + 10] = q[2]; b[o + 11] = 0; b[o + 12] = 9; b[o + 13] = b[o + 14] = b[o + 15] = 0; this.m++; }
  private dot(x: number, y: number, z: number, t: number, s: number, tone: number, size: number, u: number): void { const o = this.s * 8, d = this.dots; if (o + 8 > d.length) return; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = t; d[o + 4] = s; d[o + 5] = tone; d[o + 6] = size; d[o + 7] = u; this.s++; }
  /** Polvo o humo que nació hace `age` segundos: la tarjeta lo mueve sola con su reloj, así que se le corre la fase. */
  private smoke(x: number, y: number, z: number, black: boolean, seed: number, size: number, age: number): void { const sp = black ? 0.1 : 0.42, li = age * sp; if (li >= 1) return; const u = li - this.T * sp; this.dot(x, y, z, black ? 7 : 9, seed, 0, size, u - Math.floor(u)); }

  /** Alguien de pie. `f`: hacia dónde mira (1 a la derecha). `go`: si camina. */
  private person(x: number, z: number, y: number, f: number, seed: number, coat: RGB, hat: RGB, go: boolean, gun: boolean, low = false): void {
    const k = BIG, b = go ? Math.abs(Math.sin(this.T * 7 + seed * 40)) * 0.22 : 0, h = low ? 0.62 : 1, sway = go ? 0 : Math.sin(this.T * 1.3 + seed * 50) * 0.12;
    this.box(x, y + 0.03, z, 0, 0.9 * k, 0.05, 0.7 * k, SHADE); this.box(x, y + b, z, 0, 0.42 * k, 0.8 * k * h, 0.42 * k, PANTS); this.box(x + sway, y + b + 0.78 * k * h, z, 0, 0.62 * k, 0.78 * k * h, 0.52 * k, coat); this.box(x + sway, y + b + 1.52 * k * h, z, 0, 0.4 * k, 0.34 * k, 0.4 * k, SKIN[Math.floor(seed * 97) % 3]!); this.box(x + sway, y + b + 1.8 * k * h, z, 0, 0.54 * k, 0.2 * k, 0.54 * k, hat);
    if (gun) this.box(x + sway + f * 0.62 * k, y + b + 1.1 * k * h, z + 0.18 * k, 0, 1.1 * k, 0.12 * k, 0.12 * k, DARK);
  }
  private part(x: number, z: number, y: number, a: number, k: number): (l: number, u: number, s: number, w: number, h: number, d: number, q: RGB) => void { const c = Math.cos(a), n = Math.sin(a); return (l, u, s, w, h, d, q) => { this.box(x + (l * c - s * n) * k, y + u * k, z + (l * n + s * c) * k, a, w * k, h * k, d * k, q); }; }
  private tank(x: number, z: number, a: number, aim: number, fire: number): void {
    const y = rise(x, z), p = this.part(x, z, y, a, ROLL), kick = Math.max(0, 1 - fire * 5) * 0.7; p(0, 0.02, 0, 8.4, 0.05, 5, SHADE); for (const s of [-1, 1]) { p(0, 0.1, s * 1.75, 7, 1.25, 0.95, DARK); p(0, 1.3, s * 1.75, 6.6, 0.22, 1.1, RUST); } p(-0.1, 0.6, 0, 6.2, 1.2, 2.7, RUST); p(2.6, 0.9, 0, 1.4, 0.7, 2.6, THEIRS); p(-2.6, 1.7, 0, 1.4, 0.4, 2, DARK);
    const t = this.part(x, z, y, aim, ROLL); t(-0.4, 1.75, 0, 3.4, 1.15, 2.4, RUST); t(-0.6, 2.9, 0, 1.3, 0.4, 1.2, THEIRS); t(3 - kick, 2.15, 0, 4.2, 0.36, 0.36, STEEL); t(-0.9, 1.9, 1.25, 1.5, 0.8, 0.06, CAL); if (fire < 0.14) t(6, 2, 0, 1.8, 0.7, 0.8, FLASH);
  }
  private truck(x: number, z: number, a: number, q: RGB, load = true): void { const p = this.part(x, z, rise(x, z), a, ROLL); p(0, 0.02, 0, 6.6, 0.05, 2.9, SHADE); for (const l of [-1.7, 1.8]) p(l, 0.05, 0, 0.95, 0.9, 2.4, DARK); p(2, 0.6, 0, 1.6, 1.8, 2.1, q); p(2.3, 1.5, 0, 1.2, 0.7, 2.16, GLASS); p(-0.9, 0.7, 0, 4.1, 0.4, 2.2, STEEL); if (load) { p(-0.9, 1.1, 0, 4, 1.4, 2.2, SACK); p(-0.9, 2.5, 0, 4, 0.35, 1.6, SACK); p(-0.9, 1.4, 0, 1, 0.8, 2.26, q); } p(2.95, 0.8, 0.7, 0.2, 0.3, 0.4, WARM); p(2.95, 0.8, -0.7, 0.2, 0.3, 0.4, WARM); }
  private car(x: number, z: number, a: number, q: RGB): void { const p = this.part(x, z, 0, a, 1.1); p(0, 0.02, 0, 4.6, 0.05, 2.3, SHADE); p(0, 0.35, 0, 4, 0.72, 1.85, q); p(-0.2, 1.05, 0, 2.1, 0.62, 1.6, GLASS); p(-2, 0.6, 0, 0.12, 0.25, 1.5, HOT); }

  /** Por dónde va la línea a esa altura del mapa: pareja en cada zona y suave entre una y otra. */
  front(w: War, z: number): number {
    const e = (a: number): number => a * a * (3 - 2 * a), x = [0, 1, 2].map((i) => xAt(w.line[i as Zone])); if (z < ZONE_Z[0]) return x[0]! + (X0 + 200 - x[0]!) * e(Math.min(1, Math.max(0, (ZONE_Z[0] - HALF - z) / 40))) * 0.5; if (z > ZONE_Z[2]) return x[2]! + (X0 + 200 - x[2]!) * e(Math.min(1, Math.max(0, (z - ZONE_Z[2] - HALF) / 40))) * 0.5;
    const i = z < ZONE_Z[1] ? 0 : 1, k = (z - ZONE_Z[i]!) / (ZONE_Z[i + 1]! - ZONE_Z[i]!); return x[i]! + (x[i + 1]! - x[i]!) * e(Math.max(0, Math.min(1, (k - 0.25) / 0.5)));
  }
  private way(u: Unit, w: War): Path { const key = `${u.id}/${String(u.at)}/${String(u.to)}/${u.total.toFixed(3)}`; let p = this.paths.get(key); if (!p) { if (this.paths.size > 60) this.paths.clear(); p = route(this.stage, u.at, u.to!, w.line); this.paths.set(key, p); } return p; }
  /** Una compañía formada: seis filas de cuatro, con la bandera adelante. `n`: cuántos hay de los veinticuatro. `a`: hacia dónde miran. */
  private block(x: number, z: number, a: number, n: number, u: { id: number; kind: Unit['kind']; side: 0 | 1 }, go: boolean, flag = true, num = 0): void {
    const c = Math.cos(a), s = Math.sin(a), coat = u.side ? THEIRS : u.kind === 'milicia' ? GREEN : OURS, hat = u.side ? DARK : u.kind === 'zapa' ? OURS : CAL, k = BIG, b = go ? Math.abs(Math.sin(this.T * 7)) * 0.3 : 0;
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / 4), l = 6.6 - row * 2.65, d = ((i % 4) - 1.5) * 2.15, px = x + l * c - d * s, pz = z + l * s + d * c, y = rise(px, pz), step = go ? Math.sin(this.T * 7) * 0.42 : 0, f = (o: number): [number, number] => [px + o * c, pz + o * s], [lx, lz] = f(step * (i % 2 ? 1 : -1));
      this.box(px, y + 0.02, pz, a, 1.5, 0.05, 1.3, SHADE); this.box(lx, y, lz, a, 0.4 * k, 0.8 * k, 0.55 * k, PANTS); this.box(px, y + b * 0.4 + 0.78 * k, pz, a, 0.5 * k, 0.8 * k, 0.68 * k, coat); this.box(px, y + b * 0.4 + 1.55 * k, pz, a, 0.38 * k, 0.3 * k, 0.4 * k, SKIN[(i + u.id) % 3]!); this.box(px, y + b * 0.4 + 1.82 * k, pz, a, 0.54 * k, 0.24 * k, 0.56 * k, hat);
      const [gx, gz] = f(-0.42 * k); this.box(gx + d * 0 - s * 0.5, y + b * 0.4 + 0.95 * k, gz + c * 0.5, a, 0.13, 1.5 * k, 0.13, DARK);
    }
    if (!flag || n < 4) return; const px = x + 10 * c, pz = z + 10 * s, y = rise(px, pz); this.box(px, y, pz, a, 0.9, 2.6, 0.9, coat); this.box(px, y + 2.6, pz, a, 0.8, 0.9, 0.8, hat); this.box(px, y + 1, pz, 0, 0.3, 10, 0.3, STEEL); for (let j = 0; j < 3; j++) this.box(px - 1.1 - j * 1.5, y + 7.6 + Math.sin(this.T * 5 + j) * 0.2, pz, 0, 1.55, 3.2, 0.25, u.side ? THEIRS : j === 1 && num % 2 ? CAL : OURS);
  }
  /** Dónde está cada compañía, para ponerle su nombre encima. */
  where(id: number): { x: number; z: number } | undefined { return this.seen.get(id); }

  draw(w: War, T: number, dt: number, fast: number): void {
    this.T = T; this.m = this.s = 0; const war = w.phase === 'guerra'; this.line(w); this.jam(w); this.convoys(w); this.camp(w);
    for (const u of w.units) if (u.to !== null) this.move(u, w); else if (isZone(u.at)) this.stand(u, w, u.at); else this.busy(u, w);
    this.recruits(w);
    for (const z of ZONES) if (war) this.fight(w, z, dt * fast);
    this.booms = this.booms.filter((b) => T - b.t < 11); for (const b of this.booms) this.burst(b);
  }
  private line(w: War): void {
    const T = this.T, war = w.phase !== 'prepara', far = ZONE_Z[2] + HALF + 24; let px = 0, pz = 0;
    for (let i = 0, z = ZONE_Z[0] - HALF - 24; z <= far; i++, z += 6) {
      const x = this.front(w, z) + (h1(i, 3) - 0.5) * 2.4, y = rise(x, z); if (i) { const dx = x - px, dz = z - pz, l = Math.hypot(dx, dz) + 0.7, a = Math.atan2(dz, dx), mx = (x + px) / 2, mz = (z + pz) / 2, p = (war ? 0.8 : 0.45) + 0.2 * Math.sin(T * 2.4 - i * 0.5); this.box(mx, y + 0.12, mz, a, l, 0.12, 4.6, [0.42 * p, 0.2 * p, 0.07 * p]); this.box(mx, y + 0.22, mz, a, l, 0.35, 1.25, [WARM[0] * p, WARM[1] * p, WARM[2] * p]); } px = x; pz = z;
    }
    for (const z of ZONES) {
      const cx = xAt(w.line[z]), zc = ZONE_Z[z], v = w.speed[z];
      // Sacos y zanja de cada lado: crecen mientras la gente cava.
      for (const side of [0, 1] as const) { const d = w.dug[side][z], g = side ? 1 : -1; if (d < 0.08 || (side && !war)) continue; const n = Math.round(4 + d * 14); for (let i = 0; i < n; i++) { const zz = zc + (i - (n - 1) / 2) * (100 / 17), x = cx + g * (9 + (i % 2) * 1.6), y = rise(x, zz), tall = 0.7 + d * 1.5; this.box(x, y, zz, 0, 1.8, tall, 5.2, SACK); this.box(x + g * 0.3, y + tall, zz + 1, 0, 1.4, 0.55, 3.2, SACK); this.box(x + g * 3.2, y + 0.04, zz, 0, 3.4, 0.08, 6, EARTH); } }
      // Hacia dónde va: tres flechas en el piso.
      if (war && Math.abs(v) > 1) { const g = Math.sign(v), q = g > 0 ? WARM : HOT; for (let i = 0; i < 3; i++) { const f = (T * 0.55 + i / 3) % 1, x = cx + g * (6 + f * 24), b = Math.sin(f * Math.PI); for (const s of [-1, 1]) this.box(x - g * 2.6, rise(x, zc) + 0.3, zc + s * 3.4, s * g * 0.9, 9, 0.2, 2, [q[0] * b * 0.6, q[1] * b * 0.6, q[2] * b * 0.6]); } }
      if (w.taken[z]) for (let i = 0; i < 9; i++) { const zz = zc + (i - 4) * 9; this.box(X0 - 24, 0, zz, 0, 0.4, 9, 0.4, STEEL); this.box(X0 - 22, 6, zz, 0, 4, 2.4, 0.2, THEIRS); }
    }
    // De quién es la veta: la bandera del pozo.
    const mine = w.line[2] > VEIN; this.box(149, 23, 142, 0, 0.4, 9, 0.4, STEEL); for (let i = 0; i < 4; i++) this.box(150.4 + i * 1.7, 28.4 + Math.sin(T * 4 + i) * 0.3, 142, 0, 1.75, 3, 0.25, mine ? OURS : THEIRS);
  }
  /** Los carros de siempre, uno pegado al otro, hasta que se les cierra la calle. */
  private jam(w: War): void { const p = this.home; if (w.clear) { for (let i = 0; i < 9; i++) { const q = along(p, 30 + i * 36); this.box(q.x - Math.sin(q.a) * 4.2, 0, q.z + Math.cos(q.a) * 4.2, q.a, 3.4, 1.1, 0.35, i % 2 ? CAL : THEIRS); } return; } const n = 34, gap = (p.street - 20) / n; for (let i = 0; i < n; i++) { const crawl = (this.T * 1.1) % gap, q = along(p, 12 + i * gap + crawl), o = i % 3 === 2 ? -2.2 : 2.2; this.car(q.x - Math.sin(q.a) * o, q.z + Math.cos(q.a) * o, o < 0 ? q.a + Math.PI : q.a, CARS[i % 5]!); } }
  private convoys(w: War): void {
    const T = this.T, h = this.home; for (const z of ZONES) if (at(w, 0, z).length) { const p = haul(h, z, w.line), v = w.clear ? 26 : 11; for (let i = 0; i < 2; i++) { const d = (T * v + i * p.len * 0.5 + z * 90) % p.len, q = along(p, d); this.truck(q.x - Math.sin(q.a) * 2, q.z + Math.cos(q.a) * 2, q.a, OURS); } }
    // Los de ellos vienen de Ferralia y cruzan. Con el puente caído se quedan haciendo fila.
    const down = bridgeDown(w), stop = RIVER + 40, y = 4.3; for (let i = 0; i < 8; i++) { if (down) { const x = stop + i * 11 + Math.max(0, 60 - (T % 1000)) * 0; this.truck(x, BRIDGE_Z + 2 + (i % 2) * 1.2, Math.PI, THEIRS); continue; } if (w.phase === 'prepara' && i > 4) continue; const len = 330, d = (T * 17 + i * (len / 8)) % len, x = 585 - d; if (x > RIVER - 24 && x < RIVER + 24) { const p = this.part(x, BRIDGE_Z + 1.8, y, Math.PI, ROLL); p(0, 0.7, 0, 4.1, 1.8, 2.2, SACK); p(2.2, 0.6, 0, 1.6, 1.8, 2.1, THEIRS); } else if (w.phase !== 'prepara' || x > RIVER + 28) this.truck(x, BRIDGE_Z + 1.8, Math.PI, THEIRS); }
  }
  /** Los reflectores de Ferralia, que barren el campo. */
  private camp(w: War): void { const T = this.T; for (let i = 0; i < 4; i++) { const sx = 304 + (i % 2) * 6, sz = [-70, -28, 40, 84][i]!, r = 60 + 46 * Math.sin(T * 0.23 + i * 1.7), x = sx - 58 - r * 0.7, z = sz + Math.sin(T * 0.31 + i * 2.1) * 52; this.box(sx, 0, sz, 0, 0.7, 11, 0.7, STEEL); this.box(sx, 11, sz, 0, 2.4, 2, 2.4, DARK); this.box(sx - 1.3, 11.3, sz, 0, 0.4, 1.4, 1.6, [7, 6.6, 5]); if (w.phase === 'fin') continue; const y = rise(x, z) + 0.06; for (let j = 0; j < 3; j++) this.box(x, y + j * 0.02, z, j * 1.047, 15, 0.05, 8.6, [0.17, 0.165, 0.085]); } }

  private stand(u: Unit, w: War, z: Zone): void {
    const list = at(w, u.side, z), i = list.indexOf(u), n = list.length, gap = Math.min(44, 104 / n), T = this.T, cross = u.side && w.t < WARN + 0.7 ? Math.max(0, (w.t - WARN) / 0.7) : 1;
    const zc = ZONE_Z[z] + (i - (n - 1) / 2) * gap, g = u.side ? 1 : -1, x0 = this.front(w, zc) + g * (u.kind === 'blindados' ? 24 : 15), gx = 322 + (u.id % 3) * 22, gz = -8 + (u.id % 5) * 11, q = !u.side || cross >= 1 ? { x: x0, z: zc } : this.cross(cross, gx, gz, x0, zc), go = Math.abs(w.speed[z]) > 1.5 || cross < 1; this.seen.set(u.id, { x: q.x, z: q.z, from: 0 });
    if (u.kind === 'blindados') { const m = Math.max(1, Math.round(3 * u.men)); for (let k = 0; k < 3; k++) { const x = q.x + (k === 1 ? -4 : 3), zz = q.z + (k - 1) * 12, f = (T * 0.33 + h1(u.id, k)) % 1; if (k >= m) { this.tank(x + 26, zz, 0.3, 0.3, 9); this.smoke(x + 26, 3, zz, true, h1(k), 0.7, (T * 0.9 + k) % 9); continue; } this.tank(x, zz, Math.PI, Math.PI + Math.sin(T * 0.4 + k * 2 + u.id) * 0.25, w.phase === 'guerra' && cross >= 1 ? f * 3 : 9); } return; }
    const m = Math.max(4, Math.round(24 * u.men)), across = Math.min(3.1, (gap - 4) / 12), coat = u.side ? THEIRS : u.kind === 'milicia' ? GREEN : OURS, hat = u.side ? DARK : u.kind === 'zapa' ? OURS : CAL, low = !go && w.dug[u.side][z] > 0.4;
    for (let k = 0; k < m; k++) { const row = k % 2, s = h1(u.id * 7, k), zz = q.z + (Math.floor(k / 2) - (m - 1) / 4) * across, x = this.front(w, zz) - this.front(w, q.z) + q.x + g * (row * 3.6); this.person(x, zz, rise(x, zz), -g, s, coat, hat, go, u.kind !== 'zapa', low && !row); if (u.kind === 'zapa' && k % 3 === 0) this.smoke(x + 3, 0.4, zz, false, s, 0.7, (T + k) % 2.4); }
    if (!u.side) { const x = q.x - 11, y = rise(x, q.z - 9); this.box(x, y, q.z - 9, 0, 0.4, 12, 0.4, STEEL); for (let j = 0; j < 3; j++) this.box(x - 1.4 - j * 1.7, y + 8.6 + Math.sin(T * 5 + j) * 0.25, q.z - 9, 0, 1.75, 3.2, 0.25, OURS); }
  }
  private cross(k: number, gx: number, gz: number, x: number, z: number): { x: number; z: number } { const p: Path = { pts: [[gx, gz], [RIVER + 34, BRIDGE_Z], [RIVER - 26, BRIDGE_Z], [x, z]], street: 0, len: 0 }; for (let i = 1; i < 4; i++) p.len += Math.hypot(p.pts[i]![0] - p.pts[i - 1]![0], p.pts[i]![1] - p.pts[i - 1]![1]); return along(p, k * p.len); }
  private move(u: Unit, w: War): void {
    if (u.side) { const a = isZone(u.at) ? u.at : 1, b = isZone(u.to) ? u.to : 1, k = 1 - u.left / Math.max(0.01, u.total), z = ZONE_Z[a] + (ZONE_Z[b] - ZONE_Z[a]) * k, x = this.front(w, z) + 42, dir = Math.sign(ZONE_Z[b] - ZONE_Z[a]) * Math.PI / 2; this.seen.set(u.id, { x, z, from: 0 }); for (let i = 0; i < 3; i++) if (u.kind === 'blindados') this.tank(x, z - Math.sign(dir) * i * 12, dir, dir, 9); else this.truck(x, z - Math.sign(dir) * i * 11, dir, THEIRS); return; }
    const p = this.way(u, w), d = (1 - u.left / Math.max(0.001, u.total)) * p.len, hurt = u.rest; if (!hurt) { const q = along(p, d); this.seen.set(u.id, { x: q.x, z: q.z, from: 0 }); this.block(q.x, q.z, q.a, Math.max(4, Math.round(24 * u.men)), u, true, true, u.num); const e = along(p, d - 17); if (d > 17) this.truck(e.x, e.z, e.a, OURS); return; }
    for (let i = 0; i < 4; i++) { const q = along(p, d - i * 11), x = q.x - Math.sin(q.a) * 2, z = q.z + Math.cos(q.a) * 2; if (!i) this.seen.set(u.id, { x, z, from: 0 }); if (d - i * 11 < 0) continue; this.truck(x, z, q.a, hurt ? CAL : OURS, true); if (hurt) { this.box(x, 3.9, z, q.a, 1.9, 0.12, 0.6, THEIRS); this.box(x, 3.95, z, q.a, 0.6, 0.12, 1.9, THEIRS); } }
  }
  /** La zapa trabajando, o la compañía formada en el patio. */
  private busy(u: Unit, w: War): void {
    if (u.at === 'casa') { const home = w.units.filter((o) => !o.side && o.at === 'casa' && o.to === null), [x, z] = yard(home.indexOf(u)); this.seen.set(u.id, { x, z, from: 0 }); this.block(x, z, 0, Math.max(3, Math.round(24 * u.men)), u, false, true, u.num); return; }
    const [x, z] = spot(this.stage, u.at, w.line); this.seen.set(u.id, { x, z, from: 0 });
    for (let i = 0; i < 12; i++) { const s = h1(i, 9), a = x + (s - 0.5) * 15, b = z + (h1(i, 4) - 0.5) * 10; this.person(a, b, 0, 1, s, OURS, OURS, i % 2 === 0, false); } this.truck(x - 12, z + 6, 0.2, OURS); for (let i = 0; i < 5; i++) this.dot(x + (h1(i, 2) - 0.5) * 12, 1.4, z + (h1(i, 5) - 0.5) * 8, 10, h1(i, 7), 3, 1.6, 0.1);
  }
  /** Los que se van a inscribir: salen de su casa, y en el patio se va llenando la compañía nueva. */
  private recruits(w: War): void {
    if (!w.enlist || w.phase === 'fin') return; const T = this.T, rate = joining(w), n = Math.round(rate * 34); if (!rate) return;
    this.joins.forEach((p, j) => { for (let i = 0; i < Math.ceil(n / this.joins.length); i++) { const q = along(p, (T * 9 + i * 41 + j * 23) % p.len), s = h1(i, j); this.person(q.x - Math.sin(q.a) * 4.4, q.z + Math.cos(q.a) * 4.4, 0, 1, s, SHIRTS[(i * 3 + j) % SHIRTS.length]!, SKIN[(i + j) % 3]!, true, false); } });
    const home = w.units.filter((o) => !o.side && o.at === 'casa' && o.to === null).length, [x, z] = yard(home); this.block(x, z, 0, Math.floor(24 * w.pool), { id: 7, kind: 'milicia', side: 0 }, false, false); this.box(YARD.x - 30, 0, YARD.z - 4, 0, 2.4, 1.7, 9, WOOD); this.box(YARD.x - 30, 4.6, YARD.z - 4, 0, 5, 0.4, 11, CAL); for (const s of [-1, 1]) this.box(YARD.x - 30, 0, YARD.z - 4 + s * 5, 0, 0.35, 4.8, 0.35, STEEL);
  }
  boom(x: number, z: number, s: number): void { this.booms.push({ x, z, t: this.T, s }); if (this.booms.length > 26) this.booms.shift(); this.onBoom(x, z, s); }
  private burst(b: Boom): void { const age = this.T - b.t, y = rise(b.x, b.z); if (age < 0.16) { this.box(b.x, y, b.z, 0.4, 4.4 * b.s, 5 * b.s, 4.4 * b.s, FLASH); this.box(b.x, y, b.z, 1.2, 7.5 * b.s, 2.2 * b.s, 7.5 * b.s, HOT); } for (let i = 0; i < 6; i++) this.smoke(b.x + (h1(i, b.x) - 0.5) * 4 * b.s, y + 0.5, b.z + (h1(i, b.z) - 0.5) * 4 * b.s, false, h1(b.x, i), 2.1 * b.s, age + i * 0.05); this.smoke(b.x, y + 1, b.z, true, h1(b.z), 0.75 * b.s, age); for (let i = 0; i < 9 && age < 1; i++) { const a = h1(i, b.t) * 6.28, r = (5 + 9 * h1(i, b.x)) * age * b.s; this.box(b.x + Math.cos(a) * r, y + Math.max(0, (11 * age - 14 * age * age) * b.s), b.z + Math.sin(a) * r, a, 0.9, 0.9, 0.9, EARTH); } this.box(b.x, y + 0.05, b.z, 0.5, 5 * b.s, 0.07, 5 * b.s, SHADE); }
  /** Trazos de luz de un lado al otro, y golpes de vez en cuando. Más seguido donde más se pelea. */
  private fight(w: War, z: Zone, dt: number): void {
    const a = power(w, 0, z), b = power(w, 1, z), hot = w.t > WARN + 0.65 ? Math.min(a, b) : 0; if (!hot) return; const T = this.T, zc = ZONE_Z[z], n = Math.round(6 + Math.min(3, hot) * 6);
    for (let i = 0; i < n; i++) { const beat = 0.55 + h1(i, z) * 0.7, c = Math.floor(T / beat + h1(z, i) * 9), f = (T / beat + h1(z, i) * 9) % 1; if (h1(c, i) > 0.62 || f > 0.5) continue; const g = h1(i, c + z) > a / (a + b) ? -1 : 1, z0 = zc + (h1(c, i + 7) - 0.5) * 100, z1 = z0 + (h1(c, i + 11) - 0.5) * 22, x0 = this.front(w, z0) - g * 13, L = 30, k = f * 2, x = x0 + g * L * k, zz = z0 + (z1 - z0) * k; if (f < 0.09) this.box(x0, rise(x0, z0) + 2.2, z0, 0.6, 1.7, 1.3, 1.7, FLASH); this.box(x, rise(x, zz) + 2.4 + Math.sin(k * Math.PI) * 0.8, zz, Math.atan2(z1 - z0, g * L), 5.5, 0.32, 0.32, g > 0 ? WARM : HOT); }
    this.next[z]! -= dt; if (this.next[z]! < 0) { this.next[z] = 1.1 + Math.random() * 2.6 / Math.max(0.6, hot); const tanks = at(w, 1, z).some((u) => u.kind === 'blindados'), g = Math.random() < (tanks ? 0.72 : 0.5) ? -1 : 1, zz = zc + (Math.random() - 0.5) * 104; this.boom(this.front(w, zz) + g * (7 + Math.random() * 20), zz, tanks && g < 0 ? 1.25 : 0.85); }
    for (let i = 0; i < 3; i++) { const zz = zc + (i - 1) * 40; this.dot(this.front(w, zz) + 6, 7 + i * 2, zz, 12, h1(i, z), 0.55, 5.5, 0.1); }
  }
}
