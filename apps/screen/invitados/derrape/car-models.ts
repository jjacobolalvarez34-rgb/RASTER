// DERRAPE: las carrocerías. Cada carro sale de una tabla de secciones (de la cola a la nariz) que se
// estira; las ruedas abren su hueco en el costado. Medidas en metros, x izquierda, z adelante.

import { CARS, type CarSpec } from '../../../../packages/games/derrape/cars.ts';
import { rideHeight } from '../../../../packages/games/derrape/physics.ts';
import { hollow } from './cockpit.ts';
import type { MeshData, V3 } from './gl.ts';
import { hex, Shape, type Mat3 } from './mesh.ts';

export interface CarModel {
  body: MeshData;
  wheel: MeshData;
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

const PAINT: Mat3 = { color: [1, 1, 1], rough: 0.3, metal: 0.1, layer: 'pintura' };
const PAINT2: Mat3 = { color: [0, 1, 0], rough: 0.32, metal: 0.1, layer: 'pintura' };
const TRIM: Mat3 = { color: [0.018, 0.018, 0.02], rough: 0.65, layer: 'caucho' };
const DARK: Mat3 = { color: [0.007, 0.007, 0.008], rough: 0.95, layer: 'caucho' };
const GLASS: Mat3 = { color: [0.012, 0.016, 0.02], rough: 0.06, layer: 'vidrio' };
const STEEL: Mat3 = { color: [0.42, 0.42, 0.44], rough: 0.32, metal: 1, layer: 'oxido' };
const CHROME: Mat3 = { color: [0.72, 0.72, 0.74], rough: 0.14, metal: 1 };
const RUST: Mat3 = { color: [0.24, 0.1, 0.045], rough: 0.8, metal: 0.35, layer: 'oxido' };
const RUBBER: Mat3 = { color: [0.022, 0.022, 0.024], rough: 0.88, layer: 'caucho' };
const FLAP: Mat3 = { color: [0.42, 0.016, 0.03], rough: 0.6 };
const RIM_W: Mat3 = { color: [0.7, 0.7, 0.7], rough: 0.4, metal: 0.15 };
const WHITE: Mat3 = { color: [1, 0.94, 0.82], glow: 0.5, layer: 'brillo' };
const YELLOW: Mat3 = { color: [1, 0.72, 0.2], glow: 0.35, layer: 'brillo' };
const RED: Mat3 = { color: [1, 0.05, 0.03], glow: 0.32, layer: 'brillo' };

/** Sección: z (−1 cola, 1 nariz), medio ancho, alto de la tapa, alto del hombro, borde de abajo. */
type Row = [number, number, number, number, number];
interface Cabin { back: number; front: number; rearTop: number; frontTop: number; roof: number; belt: number; wide: number; top: number }
interface Design { rows: Row[]; cabin?: Cabin; arch?: number; tire?: number; lip?: boolean; extra: (s: Shape, d: Built, spec: CarSpec) => void }
interface Built { open?: boolean; L: number; W: number; zf: number; zr: number; R: number; hx: number; at: (z: number) => Row }

function pick(rows: Row[], z: number): Row {
  let i = 1;
  while (i < rows.length - 1 && rows[i]![0] < z) i++;
  const a = rows[i - 1]!, b = rows[i]!, t = Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0]))), p = rows[i - 2] ?? a, n = rows[i + 1] ?? b;
  return a.map((_, k) => {
    if (k === 0) return z;
    // Cúbica que no se pasa de los valores vecinos.
    const d = (b[k]! - a[k]!) / (b[0] - a[0]);
    const slope = (l: number, r: number): number => (l * r <= 0 ? 0 : (2 * l * r) / (l + r));
    const m0 = i > 1 ? slope((a[k]! - p[k]!) / (a[0] - p[0]), d) : d, m1 = i < rows.length - 1 ? slope(d, (n[k]! - b[k]!) / (n[0] - b[0])) : d;
    const h = b[0] - a[0], t2 = t * t, t3 = t2 * t;
    return a[k]! * (2 * t3 - 3 * t2 + 1) + m0 * h * (t3 - 2 * t2 + t) + b[k]! * (3 * t2 - 2 * t3) + m1 * h * (t3 - t2);
  }) as Row;
}

function hull(s: Shape, spec: CarSpec, d: Design): Built {
  const L = spec.size[2] / 2, zf = spec.base / 2, zr = -spec.base / 2, R = spec.wheel * (d.arch ?? 1.2), tire = d.tire ?? 0.24;
  const stations: number[] = [];
  for (let i = 0; i <= 26; i++) stations.push(-L + (2 * L * i) / 26);
  for (const c of [zf, zr]) for (let i = -7; i <= 7; i++) stations.push(c + R * Math.sin((i / 7) * (Math.PI / 2)));
  const zs = [...new Set(stations.filter((z) => z >= -L && z <= L).map((z) => Math.round(z * 1000) / 1000))].sort((a, b) => a - b);
  const at = (z: number): Row => pick(d.rows, z / L);
  const rings = zs.map((z): V3[] => {
    const [, w, deck, sh, lo] = at(z);
    let A = lo;
    for (const c of [zf, zr]) { const q = Math.abs(z - c); if (q < R) A = Math.max(A, spec.wheel + Math.sqrt(R * R - q * q)); }
    A = Math.min(A, sh - 0.05);
    const xi = Math.max(0.2, spec.track / 2 - tire / 2 - 0.09), mid = Math.max(A + 0.05, lo + (sh - lo) * 0.55);
    const half: V3[] = [
      [xi, lo, z], [xi, A, z], [Math.max(xi, w * 0.955), A, z], [w * 0.995, Math.max(A + 0.025, lo + 0.1), z], [w, mid, z], [w * 0.985, sh, z],
      [w * 0.86, sh + (deck - sh) * 0.66, z], [w * 0.45, sh + (deck - sh) * 0.96, z],
    ];
    return [...half, [0, deck, z], ...half.map(([x, y, q]): V3 => [-x, y, q]).reverse()];
  });
  s.loft(rings, true, (_r, k) => (k === 0 || k === 15 || k === 16 ? DARK : k === 1 || k === 14 || k === 2 || k === 13 ? TRIM : PAINT));
  s.use(TRIM);
  s.face(...[...rings[0]!].reverse());
  s.face(...rings.at(-1)!);
  // Labio de cada guardabarro (los que llevan ensanche no lo necesitan).
  s.use(TRIM);
  if (d.lip !== false) for (const c of [zf, zr]) s.both((side) => {
    for (let i = 0; i < 9; i++) {
      const p = (k: number): V3 => {
        const a = (k / 9) * Math.PI, z = c + Math.cos(a) * R * 1.01, y = Math.max(spec.wheel + Math.sin(a) * R * 1.01, at(z)[4] + 0.02);
        return [side * (Math.max(at(z)[1], spec.track / 2 + tire / 2 - 0.03) + 0.012), Math.min(y, at(z)[3] + 0.03), z];
      };
      s.tube(p(i), p(i + 1), 0.026, 0.026, 5);
    }
  });
  return { L, W: spec.size[0] / 2, zf, zr, R, hx: spec.track / 2, at };
}

/** Cabina: vidrios metidos en su marco y techo con algo de panza. */
function cabin(s: Shape, c: Cabin, roof: Mat3 = PAINT): void {
  const { belt, wide: w, top: t, roof: y } = c;
  const B = (x: number, z: number): V3 => [x * w, belt, z], T = (x: number, z: number): V3 => [x * t, y, z];
  const pane = (a: V3, b: V3, q: V3, d: V3, inset: number): void => {
    s.use(PAINT).face(a, b, q, d);
    const m: V3 = [(a[0] + b[0] + q[0] + d[0]) / 4, (a[1] + b[1] + q[1] + d[1]) / 4, (a[2] + b[2] + q[2] + d[2]) / 4];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[2]! * v[1]! - u[1]! * v[2]!, u[0]! * v[2]! - u[2]! * v[0]!, u[1]! * v[0]! - u[0]! * v[1]!], l = Math.hypot(...n) || 1;
    const g = (p: V3, f: number, out: number): V3 => [m[0] + (p[0] - m[0]) * f + (n[0]! / l) * out, m[1] + (p[1] - m[1]) * f + (n[1]! / l) * out, m[2] + (p[2] - m[2]) * f + (n[2]! / l) * out];
    s.use(TRIM).face(g(a, inset + 0.035, 0.006), g(b, inset + 0.035, 0.006), g(q, inset + 0.035, 0.006), g(d, inset + 0.035, 0.006));
    s.use(GLASS).face(g(a, inset, 0.011), g(b, inset, 0.011), g(q, inset, 0.011), g(d, inset, 0.011));
  };
  pane(B(1, c.front), B(-1, c.front), T(-1, c.frontTop), T(1, c.frontTop), 0.88);
  pane(B(-1, c.back), B(1, c.back), T(1, c.rearTop), T(-1, c.rearTop), 0.84);
  const zb = c.back + (c.front - c.back) * 0.46, zt = c.rearTop + (c.frontTop - c.rearTop) * 0.5;
  pane(B(1, zb), B(1, c.front), T(1, c.frontTop), T(1, zt), 0.84);
  pane(B(1, c.back), B(1, zb), T(1, zt), T(1, c.rearTop), 0.76);
  pane(B(-1, c.front), B(-1, zb), T(-1, zt), T(-1, c.frontTop), 0.84);
  pane(B(-1, zb), B(-1, c.back), T(-1, c.rearTop), T(-1, zt), 0.76);
  roofOf(s, c, roof);
}
function roofOf(s: Shape, c: Cabin, roof: Mat3): void {
  const { top: t, roof: y } = c;
  s.use(roof);
  const rows: V3[][] = [];
  for (let i = 0; i <= 4; i++) {
    const z = c.rearTop + ((c.frontTop - c.rearTop) * i) / 4, up = Math.sin((i / 4) * Math.PI) * 0.03;
    rows.push([[t, y, z], [t * 0.7, y + 0.035 + up, z], [0, y + 0.05 + up, z], [-t * 0.7, y + 0.035 + up, z], [-t, y, z]]);
  }
  s.loft(rows);
}

/** Farola: caja oscura, aro y luz adentro. */
function lamp(s: Shape, x: number, y: number, z: number, r: number, m: Mat3, dir = 1): void {
  s.with({ r: [(Math.PI / 2) * dir, 0, 0], t: [x, y, z] }, () => {
    s.use(CHROME).lathe([[r * 0.7, -0.05], [r * 1.12, -0.03], [r * 1.12, 0.02], [r * 0.95, 0.03]], 12);
    s.use(m).lathe([[r * 0.95, 0.015], [r * 0.5, 0.026], [0.001, 0.03]], 12);
  });
}
function slab(s: Shape, m: Mat3, w: number, h: number, l: number, x: number, y: number, z: number, r: V3 = [0, 0, 0]): void {
  s.use(m).with({ r, t: [x, y, z] }, () => s.box(w, h, l));
}
function wing(s: Shape, m: Mat3, w: number, y: number, z: number, chord: number, tilt: number, post: number): void {
  slab(s, m, w, 0.028, chord, 0, y, z, [tilt, 0, 0]);
  s.both((k) => { slab(s, m, 0.022, 0.2, chord * 1.15, (k * w) / 2, y - 0.03, z); slab(s, TRIM, 0.03, post, 0.1, k * w * 0.32, y - post / 2, z); });
}
function spikes(s: Shape, m: Mat3, list: [V3, V3][], r = 0.045): void {
  for (const [a, b] of list) s.use(m).tube(a, b, r, 0.004, 6);
}

/** Ensanche del guardabarro, como los de rally: sale del costado y cubre la llanta. `n` 2 = redondo, 5 = casi cuadrado. */
function flare(s: Shape, spec: CarSpec, d: Built, c: number, out: number, thick: number, n: number, m: Mat3 = PAINT): void {
  s.both((k) => {
    const rings: V3[][] = [];
    for (let i = 0; i <= 22; i++) {
      const a = -0.42 + (i / 22) * (Math.PI + 0.84), co = Math.cos(a), si = Math.sin(a), f = (Math.abs(co) ** n + Math.abs(si) ** n) ** (-1 / n);
      const p = (r: number, x: number, q = 1): V3 => {
        const g = 1 + (f - 1) * q, y = Math.max(spec.wheel + si * r * g, d.at(c)[4] + 0.03);
        return [k * x, y, c + co * r * g];
      };
      const w = d.at(Math.max(-d.L, Math.min(d.L, c + co * d.R)))[1], o = d.at(c)[1] + out;
      rings.push([p(d.R + thick, w - 0.07), p(d.R + thick, o - 0.035), p(d.R + thick - 0.03, o), p(d.R + 0.012, o + 0.004, 0.35), p(d.R - 0.01, o - 0.01, 0.2), p(d.R, w - 0.1, 0)]);
    }
    s.loft(rings, false, (_r, q) => (q === 4 ? DARK : q === 3 ? TRIM : m));
  });
}
function mirrors(s: Shape, x: number, y: number, z: number, big = 1): void {
  s.both((k) => {
    s.use(TRIM).tube([k * (x - 0.07), y - 0.03, z], [k * (x + 0.05), y, z - 0.01], 0.012, 0.012, 5);
    s.use(PAINT).with({ t: [k * (x + 0.1 * big), y + 0.02, z] }, () => s.box(0.17 * big, 0.12 * big, 0.09, 0, 0, 0, [0.86, 0.7]));
    slab(s, GLASS, 0.14 * big, 0.085 * big, 0.01, k * (x + 0.1 * big), y + 0.02, z - 0.048);
  });
}
function wipers(s: Shape, c: Cabin): void {
  const g = (x: number, f: number): V3 => [x * (c.wide + (c.top - c.wide) * f), c.belt + (c.roof - c.belt) * f + 0.022, c.front + (c.frontTop - c.front) * f + 0.018];
  for (const x of [0.62, -0.12]) s.use(TRIM).tube(g(x, 0.02), g(x - 0.5, 0.36), 0.007, 0.006, 4);
}
/** Boca negra con lamas o malla. */
function grille(s: Shape, w: number, h: number, y: number, z: number, n: number, m: Mat3 = TRIM, up = false): void {
  slab(s, DARK, w, h, 0.03, 0, y, z);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5; if (up) slab(s, m, 0.018, h, 0.03, t * w, y, z + 0.014); else slab(s, m, w, 0.012, 0.03, 0, y + t * h, z + 0.014); }
}
/** Faro cuadrado: caja oscura, espejo y lente. */
function block(s: Shape, x: number, y: number, z: number, w: number, h: number, m: Mat3, turn = 0, lean = 0): void {
  s.with({ r: [lean, turn, 0], t: [x, y, z] }, () => {
    s.use(DARK).box(w + 0.03, h + 0.03, 0.05);
    const back = m === RED;
    s.use(CHROME).box(w, h, 0.02, 0, 0, back ? -0.022 : 0.022);
    s.use(m).box(w * (back ? 0.94 : 0.44), h * 0.8, 0.02, 0, 0, back ? -0.032 : 0.032);
  });
}
/** Faldón rojo detrás de la llanta y argolla de remolque: cosas que un carro de rally sí lleva. */
function flaps(s: Shape, d: Built, w: number, h: number, m: Mat3 = FLAP): void {
  s.both((k) => { for (const c of [d.zf, d.zr]) slab(s, m, w, h, 0.014, k * d.hx, 0.1 + h / 2, c - d.R - 0.05, [0.16, 0, 0]); });
}
function hook(s: Shape, x: number, y: number, z: number): void {
  s.use(FLAP).with({ r: [0, 0, 0], t: [x, y, z] }, () => { for (let i = 0; i < 8; i++) { const p = (q: number): V3 => [0, Math.sin((q / 8) * Math.PI * 2) * 0.04, Math.cos((q / 8) * Math.PI * 2) * 0.04]; s.tube(p(i), p(i + 1), 0.011, 0.011, 5); } });
}
/** Escape con boca negra. */
function pipe(s: Shape, a: V3, b: V3, r: number, m: Mat3 = CHROME): void {
  s.use(m).tube(a, b, r, r * 1.06, 10);
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), u: V3 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l];
  s.use(DARK).tube(b, [b[0] + u[0] * 0.006, b[1] + u[1] * 0.006, b[2] + u[2] * 0.006], r * 0.84, r * 0.84, 10);
}
/** Placa atornillada encima de la lata. */
function patch(s: Shape, m: Mat3, w: number, h: number, x: number, y: number, z: number, r: V3): void {
  s.use(m).with({ r, t: [x, y, z] }, () => {
    s.box(w, h, 0.014);
    s.use(STEEL);
    for (const i of [-1, 1]) for (const j of [-1, 0, 1]) s.box(0.028, 0.028, 0.03, i * w * 0.44, j * h * 0.42, 0);
  });
}

const DESIGNS: Record<string, Design> = {
  // Compacto de los ochenta de rally: corto, arcos de caja, alerón alto y rejillas atrás para el radiador.
  colibri: {
    lip: false,
    rows: [[-1, 0.76, 0.88, 0.76, 0.34], [-0.96, 0.82, 0.95, 0.82, 0.27], [-0.72, 0.84, 0.965, 0.86, 0.22], [-0.45, 0.84, 0.95, 0.85, 0.2], [0, 0.835, 0.93, 0.82, 0.19], [0.3, 0.84, 0.92, 0.81, 0.19], [0.62, 0.84, 0.85, 0.76, 0.19], [0.88, 0.82, 0.76, 0.68, 0.18], [0.97, 0.78, 0.7, 0.62, 0.17], [1, 0.74, 0.64, 0.56, 0.2]],
    cabin: { back: -1.8, front: 0.82, rearTop: -1.38, frontTop: 0.14, roof: 1.36, belt: 0.92, wide: 0.77, top: 0.62 },
    extra: (s, d, spec) => {
      flare(s, spec, d, d.zf, 0.12, 0.13, 5); flare(s, spec, d, d.zr, 0.13, 0.15, 5);
      mirrors(s, 0.79, 0.98, 0.62); wipers(s, { back: -1.8, front: 0.82, rearTop: -1.38, frontTop: 0.14, roof: 1.36, belt: 0.92, wide: 0.77, top: 0.62 });
      // Toma de aire del techo, alerón de dos pisos y antena.
      s.use(PAINT).with({ t: [0, 1.45, -0.06] }, () => s.box(0.4, 0.1, 0.36, 0, 0, 0, [0.84, 0.6])); slab(s, DARK, 0.33, 0.055, 0.02, 0, 1.45, 0.095);
      wing(s, PAINT2, 1.5, 1.53, -1.78, 0.34, -0.2, 0.3); slab(s, PAINT, 1.36, 0.03, 0.26, 0, 1.36, -1.62, [-0.12, 0, 0]);
      s.use(TRIM).tube([0.3, 1.4, -1.0], [0.34, 1.86, -1.24], 0.007, 0.003, 4);
      // Frente: faros cuadrados, parrilla, cuatro exploradoras en su caja, labio hondo y aletas.
      s.both((k) => {
        block(s, k * 0.57, 0.6, 1.935, 0.3, 0.13, WHITE, k * 0.06);
        slab(s, YELLOW, 0.1, 0.06, 0.02, k * 0.77, 0.6, 1.9, [0, k * 0.5, 0]);
        for (const y of [0.3, 0.42]) slab(s, PAINT2, 0.2, 0.014, 0.17, k * 0.82, y, 1.86, [0.24, k * 0.24, 0]);
        s.use(DARK).with({ t: [k * 0.52, 0.31, 1.95] }, () => s.box(0.26, 0.12, 0.05));
        block(s, k * 0.6, 0.8, -1.94, 0.3, 0.11, RED, k * 0.05);
        s.use(DARK).box(0.03, 0.2, 0.26, k * 0.97, 0.62, -0.68); // toma del arco de atrás
        for (let i = 0; i < 4; i++) slab(s, TRIM, 0.05, 0.014, 0.24, k * 0.975, 0.55 + i * 0.048, -0.68, [0, 0, k * -0.4]);
      });
      grille(s, 0.74, 0.12, 0.6, 1.94, 4);
      slab(s, TRIM, 1.52, 0.1, 0.05, 0, 0.47, 1.955); slab(s, PAINT, 1.6, 0.14, 0.1, 0, 0.27, 1.93, [0.12, 0, 0]); slab(s, TRIM, 1.74, 0.02, 0.3, 0, 0.165, 1.92);
      grille(s, 0.62, 0.13, 0.35, 1.965, 6, TRIM, true); hook(s, 0.4, 0.44, 2.0);
      s.use(TRIM).with({ t: [0, 0.82, 1.78] }, () => s.box(1.16, 0.25, 0.2, 0, 0, 0, [0.96, 0.5]));
      for (const x of [-0.42, -0.14, 0.14, 0.42]) lamp(s, x, 0.83, 1.87, 0.118, YELLOW);
      // Cola: rejillas del radiador, defensa y doble escape.
      for (let i = 0; i < 5; i++) slab(s, TRIM, 0.86, 0.02, 0.05, 0, 0.55 + i * 0.045, -1.955, [0.5, 0, 0]);
      slab(s, DARK, 0.88, 0.24, 0.02, 0, 0.64, -1.945); slab(s, PAINT, 1.56, 0.16, 0.1, 0, 0.42, -1.93); slab(s, TRIM, 1.3, 0.12, 0.06, 0, 0.29, -1.9);
      pipe(s, [0.4, 0.3, -1.6], [0.4, 0.3, -2.02], 0.045); pipe(s, [0.52, 0.3, -1.6], [0.52, 0.3, -2.02], 0.045); hook(s, -0.5, 0.36, -2.0);
      flaps(s, d, 0.26, 0.3);
    },
  },
  // Camioneta de raid: parrilla cromada, estribos, jaula en el platón y llantas de repuesto.
  mula: {
    arch: 1.22, tire: 0.32, lip: false,
    rows: [[-1, 0.9, 1.06, 1.0, 0.56], [-0.96, 0.96, 1.12, 1.07, 0.48], [-0.6, 0.97, 1.13, 1.08, 0.46], [-0.2, 0.96, 1.13, 1.07, 0.44], [0.15, 0.96, 1.17, 1.06, 0.44], [0.42, 0.97, 1.19, 1.08, 0.45], [0.8, 0.97, 1.15, 1.07, 0.46], [0.95, 0.94, 1.09, 1.02, 0.48], [1, 0.9, 1.02, 0.96, 0.54]],
    cabin: { back: -0.52, front: 1.06, rearTop: -0.42, frontTop: 0.5, roof: 1.82, belt: 1.12, wide: 0.88, top: 0.72 },
    extra: (s, d, spec) => {
      flare(s, spec, d, d.zf, 0.1, 0.12, 3, TRIM); flare(s, spec, d, d.zr, 0.1, 0.12, 3, TRIM);
      mirrors(s, 0.9, 1.24, 0.86, 1.35); wipers(s, { back: -0.52, front: 1.06, rearTop: -0.42, frontTop: 0.5, roof: 1.82, belt: 1.12, wide: 0.88, top: 0.72 });
      slab(s, DARK, 1.66, 0.05, 1.7, 0, 1.12, -1.5);
      s.both((k) => { slab(s, PAINT, 0.1, 0.22, 1.86, k * 0.9, 1.2, -1.48); slab(s, TRIM, 0.12, 0.03, 1.88, k * 0.9, 1.32, -1.48); block(s, k * 0.85, 0.95, -2.46, 0.13, 0.28, RED); block(s, k * 0.68, 0.88, 2.45, 0.32, 0.18, WHITE); slab(s, YELLOW, 0.05, 0.16, 0.05, k * 0.91, 0.88, 2.42); });
      slab(s, PAINT, 1.7, 0.24, 0.08, 0, 1.2, -2.38);
      // Barra antivuelco con faros, dos llantas de repuesto amarradas y defensa.
      s.use(STEEL).both((k) => s.tube([k * 0.8, 1.12, -0.74], [k * 0.72, 1.98, -0.74], 0.045, 0.045, 8).tube([k * 0.72, 1.98, -0.74], [k * 0.8, 1.2, -2.0], 0.04, 0.04, 8));
      s.use(STEEL).tube([-0.74, 1.98, -0.74], [0.74, 1.98, -0.74], 0.045, 0.045, 8).tube([-0.74, 1.96, -0.74], [0.78, 1.24, -0.74], 0.03, 0.03, 7);
      for (const x of [-0.5, -0.17, 0.17, 0.5]) lamp(s, x, 2.08, -0.7, 0.12, YELLOW);
      for (const [y, z, a] of [[1.4, -1.42, 0.32], [1.42, -1.86, 0.4]] as const) { s.use(RUBBER).with({ r: [a, 0, 0], t: [0, y, z] }, () => s.lathe([[0.2, -0.13], [0.4, -0.15], [0.45, -0.09], [0.45, 0.09], [0.4, 0.15], [0.2, 0.13]], 18)); s.use(RIM_W).with({ r: [a, 0, 0], t: [0, y, z] }, () => s.lathe([[0.001, 0.05], [0.14, 0.06], [0.22, 0.13]], 14)); }
      s.use(STEEL).tube([-0.75, 0.62, 2.62], [0.75, 0.62, 2.62], 0.05, 0.05, 8).tube([-0.56, 1.04, 2.58], [0.56, 1.04, 2.58], 0.04, 0.04, 8);
      s.both((k) => s.use(STEEL).tube([k * 0.45, 0.45, 2.52], [k * 0.45, 1.06, 2.58], 0.04, 0.04, 8).tube([k * 0.75, 0.62, 2.62], [k * 0.9, 0.66, 2.36], 0.045, 0.045, 8));
      for (const x of [-0.2, 0.2]) lamp(s, x, 1.14, 2.6, 0.11, YELLOW);
      grille(s, 0.98, 0.26, 0.86, 2.45, 5, CHROME); slab(s, TRIM, 1.86, 0.2, 0.16, 0, 0.6, 2.43); slab(s, STEEL, 1.2, 0.02, 0.5, 0, 0.42, 2.3, [0.4, 0, 0]);
      slab(s, STEEL, 1.76, 0.14, 0.12, 0, 0.6, -2.48); pipe(s, [0.6, 0.5, -2], [0.66, 0.48, -2.56], 0.05);
      s.both((k) => { slab(s, STEEL, 0.2, 0.05, 1.66, k * 1.02, 0.46, 0.05); for (const z of [-0.6, 0, 0.6]) s.use(STEEL).tube([k * 0.86, 0.52, z], [k * 1.02, 0.46, z], 0.022, 0.022, 5); });
      // Tubo para vadear ríos.
      s.use(TRIM).tube([-0.95, 1.1, 1.3], [-0.92, 1.3, 1.02], 0.045, 0.045, 8).tube([-0.92, 1.3, 1.02], [-0.78, 1.98, 0.5], 0.045, 0.045, 8); slab(s, TRIM, 0.13, 0.14, 0.12, -0.77, 2.04, 0.5);
      flaps(s, d, 0.34, 0.34, RUBBER);
    },
  },
  // Deportivo de motor atrás: lomo de rejillas, tomas en la puerta y alerón de cola de pato.
  avispa: {
    lip: false,
    rows: [[-1, 0.8, 0.84, 0.78, 0.42], [-0.95, 0.86, 0.92, 0.84, 0.32], [-0.62, 0.88, 0.96, 0.86, 0.22], [-0.3, 0.86, 0.92, 0.8, 0.19], [0, 0.83, 0.84, 0.74, 0.17], [0.3, 0.83, 0.78, 0.7, 0.17], [0.64, 0.85, 0.7, 0.66, 0.17], [0.85, 0.84, 0.58, 0.52, 0.16], [0.97, 0.78, 0.45, 0.4, 0.17], [1, 0.72, 0.38, 0.34, 0.2]],
    cabin: { back: -1.2, front: 0.92, rearTop: -0.42, frontTop: 0.02, roof: 1.16, belt: 0.78, wide: 0.76, top: 0.54 },
    extra: (s, d, spec) => {
      flare(s, spec, d, d.zf, 0.1, 0.1, 2.3); flare(s, spec, d, d.zr, 0.12, 0.13, 2.3);
      mirrors(s, 0.78, 0.86, 0.66); wipers(s, { back: -1.2, front: 0.92, rearTop: -0.42, frontTop: 0.02, roof: 1.16, belt: 0.78, wide: 0.76, top: 0.54 });
      wing(s, PAINT2, 1.76, 1.3, -1.84, 0.4, -0.16, 0.46); slab(s, PAINT2, 1.7, 0.02, 0.14, 0, 1.38, -2.0, [-0.5, 0, 0]);
      for (let i = 0; i < 6; i++) slab(s, TRIM, 1.0 - i * 0.03, 0.02, 0.13, 0, 1.06 - i * 0.022, -0.72 - i * 0.16, [-0.45, 0, 0]);
      s.use(PAINT).with({ t: [0, 1.21, -0.2] }, () => s.box(0.34, 0.12, 0.42, 0, 0, 0, [0.8, 0.55])); slab(s, DARK, 0.27, 0.07, 0.02, 0, 1.215, 0.0);
      s.both((k) => {
        s.use(DARK).with({ t: [k * 0.87, 0.6, -0.42] }, () => s.box(0.09, 0.26, 0.4, 0, 0, 0, [1, 0.6])); slab(s, PAINT2, 0.05, 0.3, 0.03, k * 0.91, 0.6, -0.2, [0.3, 0, 0]);
        block(s, k * 0.56, 0.53, 1.8, 0.34, 0.09, WHITE, k * 0.16, -0.5);
        lamp(s, k * 0.26, 0.45, 1.95, 0.105, YELLOW); lamp(s, k * 0.5, 0.43, 1.93, 0.09, WHITE);
        block(s, k * 0.48, 0.78, -1.97, 0.5, 0.07, RED);
        for (const y of [0.26, 0.36]) slab(s, PAINT2, 0.18, 0.013, 0.16, k * 0.8, y, 1.8, [0.24, k * 0.3, 0]);
        pipe(s, [k * 0.12, 0.42, -1.7], [k * 0.12, 0.42, -2.04], 0.055);
      });
      grille(s, 1.3, 0.2, 0.62, -1.96, 7); for (let i = -3; i <= 3; i++) slab(s, TRIM, 0.016, 0.14, 0.34, i * 0.2, 0.24, -1.86, [0.2, 0, 0]);
      slab(s, TRIM, 1.6, 0.03, 0.34, 0, 0.17, 1.92); grille(s, 0.9, 0.09, 0.27, 1.955, 4); hook(s, -0.42, 0.3, 1.99);
      flaps(s, d, 0.24, 0.26);
    },
  },
  sapo: {
    arch: 0.01, tire: 0.34, lip: false,
    rows: [[-1, 0.2, 0.62, 0.56, 0.44], [-0.8, 0.34, 0.74, 0.64, 0.38], [-0.4, 0.5, 0.82, 0.72, 0.34], [0, 0.52, 0.82, 0.72, 0.32], [0.35, 0.46, 0.84, 0.7, 0.34], [0.7, 0.34, 0.72, 0.6, 0.4], [0.94, 0.24, 0.56, 0.5, 0.42], [1, 0.16, 0.5, 0.46, 0.44]],
    extra: (s, d) => {
      const T = 0.034;
      s.use(PAINT2);
      // Jaula de tubos.
      s.both((k) => {
        const p: V3[] = [[k * 0.36, 0.66, 1.5], [k * 0.56, 0.86, 0.72], [k * 0.5, 1.56, 0.12], [k * 0.52, 1.6, -0.55], [k * 0.44, 1.0, -1.5], [k * 0.3, 0.6, -1.78]];
        for (let i = 1; i < p.length; i++) s.tube(p[i - 1]!, p[i]!, T, T, 8);
        s.tube([k * 0.56, 0.86, 0.72], [k * 0.72, 0.5, 0.5], T, T, 8).tube([k * 0.72, 0.5, 0.5], [k * 0.72, 0.5, -0.7], T, T, 8).tube([k * 0.72, 0.5, -0.7], [k * 0.52, 1.6, -0.55], T, T, 8).tube([k * 0.5, 1.56, 0.12], [k * 0.72, 0.5, -0.7], T * 0.8, T * 0.8, 7);
        // Brazos de suspensión y amortiguadores con su resorte.
        s.use(STEEL);
        s.tube([k * 0.3, 0.5, 1.4], [k * d.hx * 0.86, 0.44, d.zf], 0.03, 0.03, 6).tube([k * 0.36, 0.5, 1.0], [k * d.hx * 0.86, 0.44, d.zf], 0.03, 0.03, 6);
        s.tube([k * 0.34, 0.5, -1.0], [k * d.hx * 0.86, 0.44, d.zr], 0.035, 0.035, 6).tube([k * 0.34, 0.5, -1.5], [k * d.hx * 0.86, 0.44, d.zr], 0.03, 0.03, 6);
        for (const [a, b] of [[[k * 0.4, 0.98, 1.05], [k * d.hx * 0.74, 0.46, d.zf]], [[k * 0.42, 1.12, -1.2], [k * d.hx * 0.74, 0.48, d.zr]]] as [V3, V3][]) {
          s.use(CHROME).tube(a, b, 0.03, 0.03, 7);
          for (let i = 1; i < 9; i++) { const q = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; s.use(FLAP).tube(q(i / 10), q(i / 10 + 0.035), 0.062, 0.062, 9); }
        }
        s.use(PAINT2);
      });
      for (const [z, y, x] of [[0.12, 1.56, 0.5], [-0.55, 1.6, 0.52], [-1.5, 1.0, 0.44], [0.72, 0.86, 0.56]] as const) s.tube([-x, y, z], [x, y, z], T, T, 8);
      s.tube([-0.52, 1.6, -0.55], [0.44, 1.0, -1.5], T * 0.8, T * 0.8, 7).tube([0.52, 1.6, -0.55], [-0.44, 1.0, -1.5], T * 0.8, T * 0.8, 7);
      slab(s, PAINT, 1.0, 0.025, 0.72, 0, 1.62, -0.22);
      for (const x of [-0.42, -0.14, 0.14, 0.42]) lamp(s, x, 1.72, 0.12, 0.11, YELLOW);
      s.both((k) => {
        lamp(s, k * 0.3, 0.78, 1.5, 0.12, WHITE); block(s, k * 0.3, 0.98, -1.56, 0.14, 0.08, RED);
        slab(s, PAINT, 0.03, 0.3, 1.0, k * 0.7, 0.66, -0.12, [0, 0, k * 0.08]);
        // Guardabarros sueltos sobre cada llanta.
        for (const [c, x] of [[d.zf, 0.92], [d.zr, 0.94]] as const) { const rows: V3[][] = []; for (let i = 0; i <= 8; i++) { const a = 0.5 + (i / 8) * 1.9, y = 0.46 + Math.sin(a) * 0.52, z = c + Math.cos(a) * 0.52; rows.push([[k * (x - 0.17), y, z], [k * (x + 0.17), y - 0.01, z]]); } s.use(PAINT).loft(rows); }
      });
      // Motor a la vista, silla y piloto.
      slab(s, STEEL, 0.5, 0.36, 0.56, 0, 0.92, -1.28); slab(s, RUST, 0.36, 0.14, 0.4, 0, 1.16, -1.28); for (let i = 0; i < 6; i++) slab(s, CHROME, 0.54, 0.02, 0.05, 0, 0.8 + i * 0.05, -1.55);
      s.use(CHROME).with({ r: [0, 0, 0], t: [0, 1.24, -1.2] }, () => s.lathe([[0.001, 0.14], [0.17, 0.13], [0.18, 0.02], [0.1, 0]], 14));
      s.both((k) => pipe(s, [k * 0.2, 1.0, -1.5], [k * 0.3, 1.3, -1.95], 0.055));
      if (!d.open) { driver(s, 0, 0.86, -0.2); slab(s, FLAP, 0.5, 0.7, 0.1, 0, 1.0, -0.42, [-0.14, 0, 0]); }
      s.use(RUBBER).with({ r: [Math.PI / 2, 0, 0], t: [0, 0.82, -1.86] }, () => s.lathe([[0.16, -0.12], [0.36, -0.13], [0.4, -0.07], [0.4, 0.07], [0.36, 0.13], [0.16, 0.12]], 18));
      s.use(TRIM).tube([-0.4, 1.0, -1.45], [-0.46, 2.5, -1.7], 0.008, 0.003, 4); slab(s, FLAP, 0.02, 0.16, 0.3, -0.455, 2.4, -1.82);
    },
  },
  // Coupé del yermo: lata pelada, compresor asomado, cola levantada y llantas gordas.
  buitre: {
    arch: 1.18, tire: 0.36,
    rows: [[-1, 0.84, 0.96, 0.9, 0.5], [-0.95, 0.94, 1.04, 0.95, 0.42], [-0.62, 1.0, 1.05, 0.96, 0.32], [-0.3, 0.95, 0.98, 0.86, 0.27], [0, 0.9, 0.95, 0.8, 0.25], [0.3, 0.93, 0.95, 0.82, 0.26], [0.7, 0.97, 0.92, 0.84, 0.28], [0.92, 0.94, 0.88, 0.81, 0.3], [1, 0.88, 0.82, 0.76, 0.38]],
    cabin: { back: -1.72, front: 0.28, rearTop: -0.86, frontTop: -0.36, roof: 1.38, belt: 0.95, wide: 0.8, top: 0.58 },
    extra: (s, d, spec) => {
      flare(s, spec, d, d.zr, 0.12, 0.09, 2, RUST);
      // Compresor que se asoma del capó, con correa y tres bocas.
      slab(s, STEEL, 0.52, 0.2, 0.7, 0, 1.03, 1.05); s.use(CHROME).with({ t: [0, 1.2, 1.05] }, () => s.box(0.42, 0.2, 0.56, 0, 0, 0, [0.8, 1]));
      for (let i = 0; i < 6; i++) slab(s, STEEL, 0.44, 0.17, 0.016, 0, 1.2, 0.82 + i * 0.09);
      s.use(RUST).with({ t: [0, 1.38, 1.08] }, () => s.box(0.46, 0.14, 0.4, 0, 0, 0, [0.9, 0.7])); for (const x of [-0.13, 0, 0.13]) s.use(DARK).with({ r: [Math.PI / 2, 0, 0], t: [x, 1.38, 1.28] }, () => s.lathe([[0.001, 0.01], [0.052, 0.01], [0.062, -0.03]], 10));
      s.use(TRIM).tube([-0.16, 1.18, 1.38], [-0.16, 0.8, 1.42], 0.04, 0.04, 6).tube([0.16, 1.18, 1.38], [0.16, 0.8, 1.42], 0.04, 0.04, 6);
      s.both((k) => {
        s.use(CHROME);
        for (let i = 0; i < 4; i++) s.tube([k * 0.9, 0.72, 1.05 - i * 0.2], [k * 1.06, 0.36, 0.7 - i * 0.2], 0.04, 0.045, 8);
        pipe(s, [k * 1.06, 0.34, 0.8], [k * 1.06, 0.3, -0.62], 0.065);
        lamp(s, k * 0.7, 0.7, 2.38, 0.12, YELLOW); lamp(s, k * 0.44, 0.7, 2.39, 0.09, WHITE);
        block(s, k * 0.56, 0.84, -2.38, 0.36, 0.09, RED);
        spikes(s, STEEL, [0, 1, 2, 3].map((i): [V3, V3] => [[k * 0.96, 0.92, -0.4 - i * 0.42], [k * 1.24, 1.05, -0.45 - i * 0.42]]));
        spikes(s, STEEL, [[[k * 0.4, 0.5, 2.46], [k * 0.44, 0.5, 2.9]], [[k * 0.8, 0.52, 2.4], [k * 0.98, 0.52, 2.8]]], 0.06);
        s.use(STEEL).tube([k * 0.52, 1.42, -0.38], [k * 0.88, 0.96, 0.42], 0.03, 0.03, 7).tube([k * 0.54, 1.42, -0.88], [k * 0.86, 1.02, -1.8], 0.03, 0.03, 7).tube([k * 0.52, 1.42, -0.38], [k * 0.54, 1.42, -0.88], 0.03, 0.03, 7);
        // Bidones amarrados atrás.
        s.use(k > 0 ? RUST : STEEL).with({ r: [Math.PI / 2, 0, 0], t: [k * 0.42, 1.16, -2.05] }, () => s.lathe([[0.001, -0.3], [0.13, -0.29], [0.15, -0.26], [0.15, 0.26], [0.13, 0.29], [0.001, 0.3]], 14));
      });
      s.use(RUST).with({ t: [0, 0.5, 2.42] }, () => s.box(1.96, 0.4, 0.09, 0, 0, 0, [0.94, 1]));
      for (const x of [-0.7, -0.35, 0, 0.35, 0.7]) slab(s, STEEL, 0.05, 0.42, 0.04, x, 0.5, 2.48);
      grille(s, 0.6, 0.16, 0.78, 2.37, 4, STEEL);
      patch(s, RUST, 0.62, 0.5, 0.18, 1.435, -0.62, [Math.PI / 2, 0, 0.1]); patch(s, STEEL, 0.5, 0.3, -0.5, 0.7, -2.4, [0, 0, 0.05]); patch(s, STEEL, 0.42, 0.34, 0.99, 0.62, -0.36, [0, Math.PI / 2, 0.08]); patch(s, RUST, 0.36, 0.3, -0.96, 0.6, 0.44, [0, Math.PI / 2, -0.06]);
      spikes(s, STEEL, [-0.7, 0, 0.7].map((x): [V3, V3] => [[x, 1.0, -2.2], [x, 1.26, -2.52]]), 0.05);
      // Reja en el vidrio de adelante.
      for (const x of [-0.42, -0.14, 0.14, 0.42]) s.use(STEEL).tube([x * 1.25, 0.98, 0.33], [x, 1.4, -0.33], 0.014, 0.014, 5);
      s.use(STEEL).tube([-0.66, 1.12, 0.13], [0.66, 1.12, 0.13], 0.014, 0.014, 5);
    },
  },
  toro: {
    arch: 1.2, tire: 0.42,
    rows: [[-1, 0.7, 1.0, 0.95, 0.62], [-0.9, 0.82, 1.05, 1.0, 0.56], [-0.3, 0.86, 1.1, 1.02, 0.54], [-0.12, 1.08, 1.4, 1.3, 0.52], [0.2, 1.1, 1.5, 1.4, 0.52], [0.5, 1.06, 1.52, 1.4, 0.54], [0.84, 1.02, 1.46, 1.32, 0.56], [0.96, 0.96, 1.38, 1.24, 0.58], [1, 0.9, 1.3, 1.16, 0.64]],
    cabin: { back: -0.42, front: 1.0, rearTop: -0.38, frontTop: 0.66, roof: 2.36, belt: 1.42, wide: 1.0, top: 0.88 },
    extra: (s, d, spec) => {
      flare(s, spec, d, d.zf, 0.12, 0.1, 2.4, RUST);
      mirrors(s, 1.02, 1.8, 0.86, 1.7);
      // Chimeneas perforadas, tanque de atrás, pala y blindaje.
      s.both((k) => {
        s.use(CHROME).tube([k * 0.94, 0.9, -0.6], [k * 0.94, 2.7, -0.6], 0.085, 0.085, 12); pipe(s, [k * 0.94, 2.68, -0.6], [k * 1.02, 2.96, -0.7], 0.09);
        s.use(TRIM).tube([k * 0.94, 1.2, -0.6], [k * 0.94, 2.2, -0.6], 0.115, 0.115, 12);
        for (let i = 0; i < 7; i++) slab(s, STEEL, 0.05, 0.05, 0.05, k * 1.04, 1.32 + i * 0.13, -0.6);
        block(s, k * 0.74, 0.98, 2.84, 0.3, 0.22, WHITE); block(s, k * 0.6, 0.98, -2.82, 0.2, 0.14, RED);
        s.use(CHROME).with({ r: [Math.PI / 2, 0, 0], t: [k * 0.98, 0.72, 0.1] }, () => s.lathe([[0.01, -0.5], [0.26, -0.48], [0.28, -0.44], [0.28, 0.44], [0.26, 0.48], [0.01, 0.5]], 18));
        for (const z of [-0.2, 0.4]) s.use(TRIM).with({ r: [Math.PI / 2, 0, 0], t: [k * 0.98, 0.72, z] }, () => s.lathe([[0.285, -0.03], [0.295, 0], [0.285, 0.03]], 18));
        patch(s, RUST, 0.92, 0.42, k * 1.0, 1.74, 0.16, [0, Math.PI / 2, 0]); patch(s, STEEL, 0.6, 0.34, k * 1.07, 1.12, -0.05, [0, Math.PI / 2, 0]);
        spikes(s, STEEL, [0, 1, 2].map((i): [V3, V3] => [[k * 1.08, 1.34, 1.2 + i * 0.5], [k * 1.4, 1.42, 1.25 + i * 0.5]]), 0.06);
      });
      s.use(RUST).with({ r: [Math.PI / 2, 0, 0], t: [0, 1.62, -1.8] }, () => s.lathe([[0.01, -0.98], [0.5, -0.92], [0.58, -0.8], [0.58, -0.2], [0.58, 0.3], [0.58, 0.8], [0.5, 0.92], [0.01, 0.98]], 22));
      for (const z of [-2.4, -1.8, -1.2]) s.use(STEEL).with({ r: [Math.PI / 2, 0, 0], t: [0, 1.62, z] }, () => s.lathe([[0.585, -0.05], [0.61, -0.04], [0.61, 0.04], [0.585, 0.05]], 22));
      s.use(STEEL).with({ t: [0, 2.24, -1.6] }, () => s.lathe([[0.16, -0.06], [0.16, 0.04], [0.19, 0.05], [0.19, 0.09], [0.001, 0.1]], 14)); s.use(STEEL).both((k) => s.tube([k * 0.2, 2.18, -2.5], [k * 0.2, 2.18, -1.1], 0.018, 0.018, 5));
      s.use(STEEL).face([-1.28, 0.3, 2.84], [0, 0.3, 3.3], [0, 1.0, 3.12], [-1.28, 1.06, 2.76]).face([0, 0.3, 3.3], [1.28, 0.3, 2.84], [1.28, 1.06, 2.76], [0, 1.0, 3.12]);
      s.both((k) => { for (const y of [0.42, 0.9]) s.use(RUST).tube([k * 0.02, y, 3.27 - (y - 0.3) * 0.25], [k * 1.26, y + 0.02, 2.84 - (y - 0.3) * 0.1], 0.03, 0.03, 6); });
      s.use(RUST).both((k) => s.tube([k * 0.5, 0.6, 2.7], [k * 0.6, 0.66, 3.05], 0.07, 0.07, 8));
      grille(s, 1.1, 0.5, 1.12, 2.79, 9, CHROME, true); slab(s, CHROME, 1.16, 0.05, 0.05, 0, 1.38, 2.81);
      slab(s, STEEL, 1.7, 0.09, 0.16, 0, 2.48, 0.6);
      for (const x of [-0.66, -0.33, 0, 0.33, 0.66]) lamp(s, x, 2.6, 0.7, 0.12, YELLOW);
      slab(s, STEEL, 0.5, 0.1, 0.5, 0, 1.58, 1.8); slab(s, CHROME, 0.34, 0.24, 0.4, 0, 1.7, 1.8); s.use(RUST).with({ t: [0, 1.9, 1.86] }, () => s.box(0.4, 0.16, 0.36, 0, 0, 0, [0.9, 0.7])); slab(s, DARK, 0.3, 0.08, 0.02, 0, 1.9, 2.02);
      for (const x of [-0.6, 0, 0.6]) s.use(STEEL).tube([x * 1.4, 1.46, 1.04], [x * 1.2, 2.34, 0.7], 0.02, 0.02, 5);
    },
  },
  cometa: {
    arch: 1.14, tire: 0.3, lip: false,
    rows: [[-1, 0.86, 0.72, 0.68, 0.34], [-0.94, 0.95, 0.78, 0.74, 0.22], [-0.62, 0.97, 0.84, 0.8, 0.12], [-0.34, 0.84, 0.72, 0.58, 0.1], [0, 0.78, 0.66, 0.46, 0.09], [0.3, 0.86, 0.6, 0.52, 0.09], [0.6, 0.95, 0.56, 0.72, 0.1], [0.84, 0.93, 0.38, 0.5, 0.1], [0.97, 0.88, 0.22, 0.26, 0.1], [1, 0.84, 0.16, 0.18, 0.11]],
    extra: (s, d, spec) => {
      flare(s, spec, d, d.zf, 0.035, 0.05, 2); flare(s, spec, d, d.zr, 0.035, 0.05, 2);
      // Burbuja, aleta y líneas de luz.
      if (!d.open) s.use(GLASS).with({ s: [0.44, 0.44, 1.05], t: [0, 0.6, 0.12] }, () => s.blob(1, 14, 26, (_x, y, z) => (y < -0.1 ? 0.8 : z < 0 ? 1 + 0.35 * z * z : 1)));
      if (!d.open) s.use(TRIM).tube([0, 1.045, 0.12], [0, 0.93, 0.86], 0.012, 0.01, 5);
      s.use(PAINT).with({ t: [0, 0.99, -0.62] }, () => s.box(0.24, 0.16, 0.6, 0, 0, 0, [0.7, 0.8])); slab(s, DARK, 0.17, 0.1, 0.02, 0, 1.0, -0.3);
      s.use(PAINT).face([0.014, 0.74, -0.28], [0.014, 1.0, -0.7], [0.014, 1.26, -1.86], [0.014, 0.72, -1.96]).face([-0.014, 0.72, -1.96], [-0.014, 1.26, -1.86], [-0.014, 1.0, -0.7], [-0.014, 0.74, -0.28]);
      wing(s, PAINT2, 1.84, 1.12, -2.0, 0.34, -0.14, 0.36); slab(s, PAINT2, 1.8, 0.016, 0.12, 0, 1.2, -2.18, [-0.6, 0, 0]);
      const cool: Mat3 = { color: [0.35, 0.8, 1], glow: 0.5, layer: 'brillo' };
      s.both((k) => {
        slab(s, cool, 0.03, 0.03, 0.9, k * 0.86, 0.6, 1.2, [0.2, 0, 0]);
        for (let i = 0; i < 3; i++) slab(s, WHITE, 0.09, 0.035, 0.05, k * (0.48 + i * 0.12), 0.47 - i * 0.012, 1.92 - i * 0.03, [-0.4, k * 0.3, 0]);
        slab(s, RED, 0.7, 0.03, 0.03, k * 0.46, 0.7, -2.2); slab(s, cool, 0.02, 0.02, 1.3, k * 0.8, 0.2, -0.05);
        s.use(DARK).with({ t: [k * 0.72, 0.5, -0.5] }, () => s.box(0.2, 0.3, 0.5, 0, 0, 0, [0.6, 0.7]));
        slab(s, TRIM, 0.02, 0.2, 0.36, k * 0.93, 0.2, 2.08); for (let i = 0; i < 3; i++) slab(s, TRIM, 0.016, 0.2, 0.4, k * (0.24 + i * 0.22), 0.26, -2.08, [0.16, 0, 0]);
        s.use(TRIM).tube([k * 0.42, 0.74, 0.62], [k * 0.7, 0.86, 0.6], 0.012, 0.012, 5); s.use(PAINT).with({ t: [k * 0.76, 0.88, 0.6] }, () => s.box(0.14, 0.08, 0.1, 0, 0, 0, [0.8, 0.6]));
        pipe(s, [k * 0.2, 0.5, -2.0], [k * 0.2, 0.5, -2.32], 0.08);
      });
      slab(s, TRIM, 1.9, 0.02, 0.36, 0, 0.1, 2.16);
    },
  },
};

function driver(s: Shape, x: number, y: number, z: number): void {
  s.use({ color: hex('#2a2c34'), rough: 0.8 }).with({ t: [x, y, z] }, () => {
    s.box(0.44, 0.5, 0.26, 0, 0.1, 0, [0.9, 0.8]);
    s.both((k) => s.tube([k * 0.2, 0.26, 0.05], [k * 0.16, 0.12, 0.42], 0.055, 0.045, 6));
  });
  s.use(PAINT2).with({ t: [x, y + 0.5, z + 0.02] }, () => s.blob(0.16, 8, 12));
  s.use(GLASS).with({ t: [x, y + 0.5, z + 0.05] }, () => s.box(0.24, 0.09, 0.26));
}

const RIMS: Record<string, [Mat3, spokes: number, wide: number]> = {
  colibri: [{ color: [0.6, 0.4, 0.13], rough: 0.36, metal: 0.45 }, 8, 0.13], mula: [RIM_W, 5, 0.26], avispa: [{ color: [0.62, 0.62, 0.64], rough: 0.3, metal: 0.4 }, 5, 0.2], sapo: [{ color: [0.6, 0.6, 0.6], rough: 0.42, metal: 0.3 }, 8, 0.12],
  buitre: [RUST, 5, 0.24], toro: [RUST, 6, 0.24], cometa: [{ color: [0.05, 0.05, 0.055], rough: 0.24, metal: 0.4 }, 10, 0.08],
};
function wheel(spec: CarSpec, tire: number): MeshData {
  const s = new Shape(), r = spec.wheel, w = tire, rough = spec.id === 'mula' || spec.id === 'sapo' || spec.id === 'toro', [rim, spokes, wide] = RIMS[spec.id]!;
  s.with({ r: [0, 0, Math.PI / 2] }, () => {
    // Llanta con costado redondeado; las de monte, con tacos.
    s.use(RUBBER).lathe([[r * 0.62, -w * 0.4], [r * 0.7, -w * 0.49], [r * 0.84, -w * 0.5], [r * 0.95, -w * 0.43], [r * (rough ? 0.955 : 1), -w * 0.32], [r * (rough ? 0.96 : 1), w * 0.32], [r * 0.95, w * 0.43], [r * 0.84, w * 0.5], [r * 0.7, w * 0.49], [r * 0.62, w * 0.4]], 30);
    const n = rough ? 20 : 30;
    for (let i = 0; i < n; i++) for (const k of [-1, 1]) {
      const a = (i / n) * Math.PI * 2 + (k > 0 ? Math.PI / n : 0);
      if (rough) s.with({ r: [0, a, 0] }, () => s.box(r * 0.17, w * 0.42, r * 0.09, 0, k * w * 0.25, r * 0.965));
      else s.with({ r: [0, a, 0] }, () => s.box(r * 0.11, w * 0.34, r * 0.022, 0, k * w * 0.22, r * 0.998));
    }
    for (const k of [-1, 1]) {
      // Aro con borde, radios, tuercas y tapa.
      s.use(rim).lathe([[r * 0.65, k * w * 0.4], [r * 0.64, k * w * 0.46], [r * 0.6, k * w * 0.46], [r * 0.57, k * w * 0.38], [r * 0.56, k * w * 0.05]], 28);
      for (let i = 0; i < spokes; i++) s.with({ r: [0, (i / spokes) * Math.PI * 2, 0] }, () => s.box(r * wide, w * 0.1, r * 0.48, 0, k * w * 0.32, r * 0.34));
      s.lathe([[0.001, k * w * 0.4], [r * 0.14, k * w * 0.4], [r * 0.2, k * w * 0.35], [r * 0.2, k * w * 0.2]], 14);
      s.use(CHROME);
      for (let i = 0; i < 5; i++) { const a = ((i + 0.5) / 5) * Math.PI * 2; s.with({ t: [Math.sin(a) * r * 0.15, k * w * 0.4, Math.cos(a) * r * 0.15] }, () => s.lathe([[r * 0.026, 0], [r * 0.026, k * 0.012], [0.001, k * 0.014]], 6)); }
      if (spec.id === 'buitre' || spec.id === 'toro') s.use(STEEL).lathe([[r * 0.12, k * w * 0.4], [r * 0.09, k * (w * 0.4 + 0.05)], [0.004, k * (w * 0.4 + 0.26)]], 8);
      else s.use(PAINT2).lathe([[r * 0.09, k * w * 0.405], [0.001, k * w * 0.42]], 10);
    }
    // Disco de freno.
    s.use(STEEL).lathe([[r * 0.5, w * 0.1], [r * 0.5, w * 0.14], [r * 0.2, w * 0.14]], 24).lathe([[r * 0.5, -w * 0.1], [r * 0.5, -w * 0.14], [r * 0.2, -w * 0.14]], 24);
    s.use(DARK).lathe([[r * 0.55, 0], [0.001, 0]], 20);
  });
  return s.done(34);
}

/** La carrocería vista desde adentro: sin vidrios, sin quien maneja y sin la tapa de la cabina. */
export function openBody(id: string): MeshData {
  const spec = CARS.find((c) => c.id === id) ?? CARS[0]!, d = DESIGNS[spec.id]!, s = new Shape(), drop = -rideHeight(spec), c = hollow(spec.id);
  s.shade = (_x, y) => Math.min(1, 0.35 + Math.max(0, y - drop * 0.8) * 1.1);
  s.with({ t: [0, drop, 0] }, () => {
    const built = hull(s, spec, d), keep: number[] = [];
    for (let t = 0; t < s.tri.length; t += 3) {
      const inside = [0, 1, 2].every((k) => { const v = s.tri[t + k]! * 3; return Math.abs(s.p[v]!) < c.wide * 0.97 && s.p[v + 1]! > c.belt + drop - 0.4 && s.p[v + 2]! > c.back && s.p[v + 2]! < c.front; });
      if (!inside) keep.push(s.tri[t]!, s.tri[t + 1]!, s.tri[t + 2]!);
    }
    s.tri = keep;
    if (d.cabin) roofOf(s, d.cabin, PAINT);
    d.extra(s, { ...built, open: true }, spec);
  });
  return s.done(34);
}

export function carModel(id: string): CarModel {
  const spec = CARS.find((c) => c.id === id) ?? CARS[0]!, d = DESIGNS[spec.id]!;
  const s = new Shape(), drop = -rideHeight(spec);
  // Sombra pintada: abajo y por dentro, más oscuro.
  s.shade = (_x, y) => Math.min(1, 0.35 + Math.max(0, y - drop * 0.8) * 1.1);
  let built!: Built;
  s.with({ t: [0, drop, 0] }, () => {
    built = hull(s, spec, d);
    if (d.cabin) cabin(s, d.cabin);
    d.extra(s, built, spec);
  });
  const L = spec.size[2] / 2, y = drop + spec.size[1] * 0.45, x = spec.size[0] * 0.33;
  const pipes: Record<string, V3[]> = {
    toro: [[1.02, drop + 3, -0.7], [-1.02, drop + 3, -0.7]], buitre: [[1.06, drop + 0.3, -0.64], [-1.06, drop + 0.3, -0.64]], colibri: [[0.4, drop + 0.3, -2.05], [0.52, drop + 0.3, -2.05]], avispa: [[0.12, drop + 0.42, -2.07], [-0.12, drop + 0.42, -2.07]], mula: [[0.66, drop + 0.48, -2.6]], sapo: [[0.3, drop + 1.3, -1.95], [-0.3, drop + 1.3, -1.95]],
    cometa: [[0.2, drop + 0.5, -2.3], [-0.2, drop + 0.5, -2.3]],
  };
  return {
    body: s.done(34), wheel: wheel(spec, d.tire ?? 0.24), front: [[x, y, L], [-x, y, L]], rear: [[x, y, -L], [-x, y, -L]],
    pipes: pipes[spec.id] ?? [[0.45, drop + 0.3, -L - 0.02]],
    hubs: [[spec.track / 2, spec.base / 2], [-spec.track / 2, spec.base / 2], [spec.track / 2, -spec.base / 2], [-spec.track / 2, -spec.base / 2]],
  };
}
