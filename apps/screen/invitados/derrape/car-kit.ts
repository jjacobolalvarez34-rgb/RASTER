// DAKART: las piezas con que se arman los carros. El casco sale de una tabla de secciones (de la cola a la nariz) que se
// estira; las ruedas abren su hueco en el costado. Medidas en metros, x izquierda, z adelante.

import type { CarSpec } from '../../../../packages/games/derrape/cars.ts';
import type { V3 } from './gl.ts';
import { hex, type Mat3, type Shape } from './mesh.ts';

export const PAINT: Mat3 = { color: [1, 1, 1], rough: 0.3, metal: 0.1, layer: 'pintura' };
export const PAINT2: Mat3 = { color: [0, 1, 0], rough: 0.32, metal: 0.1, layer: 'pintura' };
export const TRIM: Mat3 = { color: [0.018, 0.018, 0.02], rough: 0.65, layer: 'caucho' };
export const DARK: Mat3 = { color: [0.007, 0.007, 0.008], rough: 0.95, layer: 'caucho' };
export const GLASS: Mat3 = { color: [0.012, 0.016, 0.02], rough: 0.06, layer: 'vidrio' };
export const STEEL: Mat3 = { color: [0.42, 0.42, 0.44], rough: 0.32, metal: 1, layer: 'oxido' };
export const CHROME: Mat3 = { color: [0.72, 0.72, 0.74], rough: 0.14, metal: 1 };
export const RUST: Mat3 = { color: [0.24, 0.1, 0.045], rough: 0.8, metal: 0.35, layer: 'oxido' };
export const RUBBER: Mat3 = { color: [0.022, 0.022, 0.024], rough: 0.88, layer: 'caucho' };
/** Lona de carga. */
export const CANVAS: Mat3 = { color: [0.2, 0.19, 0.15], rough: 0.95 };
export const FLAP: Mat3 = { color: [0.42, 0.016, 0.03], rough: 0.6 };
export const RIM_W: Mat3 = { color: [0.7, 0.7, 0.7], rough: 0.4, metal: 0.15 };
export const WHITE: Mat3 = { color: [1, 0.94, 0.82], glow: 0.5, layer: 'brillo' };
export const YELLOW: Mat3 = { color: [1, 0.72, 0.2], glow: 0.35, layer: 'brillo' };
export const RED: Mat3 = { color: [1, 0.05, 0.03], glow: 0.32, layer: 'brillo' };

/** Sección: z (−1 cola, 1 nariz), medio ancho, alto de la tapa, alto del hombro, borde de abajo. */
export type Row = [number, number, number, number, number];
export interface Cabin { back: number; front: number; rearTop: number; frontTop: number; roof: number; belt: number; wide: number; top: number }
export interface Design { rows: Row[]; cabin?: Cabin; arch?: number; tire?: number; lip?: boolean; roof?: Mat3; /** Tapas de adelante y de atrás. */ ends?: Mat3; /** Dónde se para el alerón: alto, atrás y ancho. Sin esto, el carro no lo lleva. */ tail?: { y: number; z: number; w: number }; extra: (s: Shape, d: Built, spec: CarSpec) => void }
export interface Built { open?: boolean; L: number; W: number; zf: number; zr: number; R: number; hx: number; at: (z: number) => Row }

export function pick(rows: Row[], z: number): Row {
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

export function hull(s: Shape, spec: CarSpec, d: Design): Built {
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
  s.use(d.ends ?? TRIM);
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
export function cabin(s: Shape, c: Cabin, roof: Mat3 = PAINT): void {
  const { belt, wide: w, top: t, roof: y } = c;
  const B = (x: number, z: number): V3 => [x * w, belt, z], T = (x: number, z: number): V3 => [x * t, y, z];
  const pane = (a: V3, b: V3, q: V3, d: V3, inset: number): void => {
    const m: V3 = [(a[0] + b[0] + q[0] + d[0]) / 4, (a[1] + b[1] + q[1] + d[1]) / 4, (a[2] + b[2] + q[2] + d[2]) / 4];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[2]! * v[1]! - u[1]! * v[2]!, u[0]! * v[2]! - u[2]! * v[0]!, u[1]! * v[0]! - u[0]! * v[1]!], l = Math.hypot(...n) || 1;
    const g = (p: V3, f: number, out: number): V3 => [m[0] + (p[0] - m[0]) * f + (n[0]! / l) * out, m[1] + (p[1] - m[1]) * f + (n[1]! / l) * out, m[2] + (p[2] - m[2]) * f + (n[2]! / l) * out];
    // Lata y empaque son marcos, no tapas: si el carro se abolla, no asoman por delante del vidrio.
    const ring = (p: Mat3, from: number, to: number, out: number): void => { s.use(p); for (const [i, j] of [[a, b], [b, q], [q, d], [d, a]] as const) s.face(g(i, from, out), g(j, from, out), g(j, to, out), g(i, to, out)); };
    ring(PAINT, 1, inset, 0); ring(TRIM, inset + 0.035, inset - 0.02, 0.006);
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
export function roofOf(s: Shape, c: Cabin, roof: Mat3): void {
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
export function lamp(s: Shape, x: number, y: number, z: number, r: number, m: Mat3, dir = 1): void {
  s.with({ r: [(Math.PI / 2) * dir, 0, 0], t: [x, y, z] }, () => {
    s.use(CHROME).lathe([[r * 0.7, -0.05], [r * 1.12, -0.03], [r * 1.12, 0.02], [r * 0.95, 0.03]], 12);
    s.use(m).lathe([[r * 0.95, 0.015], [r * 0.5, 0.026], [0.001, 0.03]], 12);
  });
}
export function slab(s: Shape, m: Mat3, w: number, h: number, l: number, x: number, y: number, z: number, r: V3 = [0, 0, 0]): void {
  s.use(m).with({ r, t: [x, y, z] }, () => s.box(w, h, l));
}
export function wing(s: Shape, m: Mat3, w: number, y: number, z: number, chord: number, tilt: number, post: number): void {
  slab(s, m, w, 0.028, chord, 0, y, z, [tilt, 0, 0]);
  s.both((k) => { slab(s, m, 0.022, 0.2, chord * 1.15, (k * w) / 2, y - 0.03, z); slab(s, TRIM, 0.03, post, 0.1, k * w * 0.32, y - post / 2, z); });
}
/** Lo que se le puede poner atrás: nada, labio, alerón alto o de dos pisos. */
export function spoiler(s: Shape, d: Design, kind: number): void {
  const t = d.tail;
  if (!t || !kind) return;
  if (kind === 1) { slab(s, PAINT2, t.w * 0.94, 0.03, 0.3, 0, t.y + 0.075, t.z - 0.02, [-0.3, 0, 0]); slab(s, TRIM, t.w * 0.95, 0.018, 0.07, 0, t.y + 0.125, t.z - 0.17, [-0.42, 0, 0]); s.both((k) => slab(s, PAINT2, 0.05, 0.08, 0.22, k * t.w * 0.38, t.y + 0.03, t.z)); }
  if (kind === 2) wing(s, PAINT2, t.w, t.y + 0.29, t.z, 0.34, -0.2, 0.3);
  if (kind === 3) {
    const w = t.w * 1.05;
    slab(s, PAINT2, w, 0.03, 0.4, 0, t.y + 0.46, t.z - 0.06, [-0.16, 0, 0]); slab(s, PAINT, w, 0.022, 0.2, 0, t.y + 0.58, t.z - 0.27, [-0.5, 0, 0]); slab(s, TRIM, w * 0.96, 0.02, 0.22, 0, t.y + 0.26, t.z - 0.02, [-0.1, 0, 0]);
    s.both((k) => { slab(s, TRIM, 0.022, 0.52, 0.62, (k * w) / 2, t.y + 0.4, t.z - 0.1); slab(s, PAINT2, 0.03, 0.15, 0.62, (k * w) / 2, t.y + 0.54, t.z - 0.1); slab(s, PAINT, 0.03, 0.025, 0.62, (k * w) / 2, t.y + 0.435, t.z - 0.1); slab(s, TRIM, 0.03, 0.5, 0.16, k * w * 0.28, t.y + 0.22, t.z + 0.02, [0.12, 0, 0]); });
  }
}
/** Llanta de repuesto acostada, con su aro y una correa. */
export function spare(s: Shape, x: number, y: number, z: number, r: number, w: number, lean: number): void {
  const h = w / 2;
  s.with({ r: [lean, 0, 0], t: [x, y, z] }, () => {
    s.use(RUBBER).lathe([[r * 0.5, -h * 0.9], [r * 0.8, -h], [r, -h * 0.7], [r, h * 0.7], [r * 0.8, h], [r * 0.5, h * 0.9]], 20);
    for (let i = 0; i < 16; i++) s.with({ r: [0, (i / 16) * Math.PI * 2, 0] }, () => s.box(r * 0.2, h * 1.3, 0.03, 0, 0, r));
    s.use(RIM_W).lathe([[r * 0.52, h * 0.92], [r * 0.5, h * 0.5], [r * 0.2, h * 0.62], [0.001, h * 0.62]], 16);
    slab(s, FLAP, r * 2.02, 0.012, 0.045, 0, h + 0.004, 0);
  });
}
/** Parrilla de techo entre dos puntos de z. */
export function rack(s: Shape, w: number, y: number, a: number, b: number): void {
  s.use(STEEL);
  for (const q of [0, 0.09]) s.both((k) => s.tube([(k * w) / 2, y + q, a], [(k * w) / 2, y + q, b], 0.013, 0.013, 6)).tube([-w / 2, y + q, a], [w / 2, y + q, a], 0.013, 0.013, 6).tube([-w / 2, y + q, b], [w / 2, y + q, b], 0.013, 0.013, 6);
  const n = Math.max(3, Math.round((b - a) / 0.24));
  for (let i = 1; i < n; i++) { const z = a + ((b - a) * i) / n; s.tube([-w / 2, y, z], [w / 2, y, z], 0.01, 0.01, 5); }
  s.both((k) => { for (const z of [a + 0.05, b - 0.05]) s.tube([(k * w) / 2, y + 0.09, z], [(k * w) / 2, y - 0.09, z], 0.013, 0.013, 6); });
}
/** Barra de luz delgada. */
export function bar(s: Shape, w: number, y: number, z: number): void {
  s.use(TRIM).with({ t: [0, y, z] }, () => s.box(w + 0.05, 0.075, 0.07));
  const n = Math.round(w / 0.09);
  for (let i = 0; i < n; i++) slab(s, i > 1 && i < n - 2 ? WHITE : YELLOW, (w / n) * 0.8, 0.045, 0.012, ((i + 0.5) / n - 0.5) * w, y, z + 0.038);
}
/** Foco con su caja aerodinámica. */
export function pod(s: Shape, x: number, y: number, z: number, r: number, m: Mat3): void {
  s.use(TRIM).with({ t: [x, y + r * 0.8, z], r: [Math.PI / 2, 0, 0] }, () => s.lathe([[0.001, -r * 2.4], [r * 0.6, -r * 1.8], [r * 1.16, -0.02], [r * 1.18, 0.02]], 16));
  lamp(s, x, y + r * 0.8, z + 0.01, r, m);
}

/** Ensanche del guardabarro, como los de rally: sale del costado y cubre la llanta. `n` 2 = redondo, 5 = casi cuadrado. */
export function flare(s: Shape, spec: CarSpec, d: Built, c: number, out: number, thick: number, n: number, m: Mat3 = PAINT): void {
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
export function mirrors(s: Shape, x: number, y: number, z: number, big = 1): void {
  s.both((k) => {
    s.use(TRIM).tube([k * (x - 0.07), y - 0.03, z], [k * (x + 0.05), y, z - 0.01], 0.012, 0.012, 5);
    s.use(PAINT).with({ t: [k * (x + 0.1 * big), y + 0.02, z] }, () => s.box(0.17 * big, 0.12 * big, 0.09, 0, 0, 0, [0.86, 0.7]));
    slab(s, { color: [0.62, 0.66, 0.7], rough: 0.04, metal: 1 }, 0.14 * big, 0.085 * big, 0.01, k * (x + 0.1 * big), y + 0.02, z - 0.048);
  });
}
export function wipers(s: Shape, c: Cabin): void {
  const g = (x: number, f: number): V3 => [x * (c.wide + (c.top - c.wide) * f), c.belt + (c.roof - c.belt) * f + 0.022, c.front + (c.frontTop - c.front) * f + 0.018];
  for (const x of [0.62, -0.12]) s.use(TRIM).tube(g(x, 0.02), g(x - 0.5, 0.36), 0.007, 0.006, 4);
}
/** Boca negra con lamas o malla. */
export function grille(s: Shape, w: number, h: number, y: number, z: number, n: number, m: Mat3 = TRIM, up = false): void {
  slab(s, DARK, w, h, 0.03, 0, y, z);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5; if (up) slab(s, m, 0.018, h, 0.03, t * w, y, z + 0.014); else slab(s, m, w, 0.012, 0.03, 0, y + t * h, z + 0.014); }
}
/** Faro cuadrado: caja oscura, espejo y lente. */
export function block(s: Shape, x: number, y: number, z: number, w: number, h: number, m: Mat3, turn = 0, lean = 0): void {
  s.with({ r: [lean, turn, 0], t: [x, y, z] }, () => {
    s.use(DARK).box(w + 0.03, h + 0.03, 0.05);
    const back = m === RED;
    s.use(CHROME).box(w, h, 0.02, 0, 0, back ? -0.022 : 0.022);
    s.use(m).box(w * (back ? 0.94 : 0.44), h * 0.8, 0.02, 0, 0, back ? -0.032 : 0.032);
  });
}
/** Faldón rojo detrás de la llanta y argolla de remolque: cosas que un carro de rally sí lleva. */
export function flaps(s: Shape, d: Built, w: number, h: number, m: Mat3 = FLAP): void {
  s.both((k) => { for (const c of [d.zf, d.zr]) slab(s, m, w, h, 0.014, k * d.hx, 0.1 + h / 2, c - d.R - 0.05, [0.16, 0, 0]); });
}
export function hook(s: Shape, x: number, y: number, z: number): void {
  s.use(FLAP).with({ r: [0, 0, 0], t: [x, y, z] }, () => { for (let i = 0; i < 8; i++) { const p = (q: number): V3 => [0, Math.sin((q / 8) * Math.PI * 2) * 0.04, Math.cos((q / 8) * Math.PI * 2) * 0.04]; s.tube(p(i), p(i + 1), 0.011, 0.011, 5); } });
}
/** Escape con boca negra. */
export function pipe(s: Shape, a: V3, b: V3, r: number, m: Mat3 = CHROME): void {
  s.use(m).tube(a, b, r, r * 1.06, 10);
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), u: V3 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l];
  s.use(DARK).tube(b, [b[0] + u[0] * 0.006, b[1] + u[1] * 0.006, b[2] + u[2] * 0.006], r * 0.84, r * 0.84, 10);
}

export function driver(s: Shape, x: number, y: number, z: number): void {
  s.use({ color: hex('#2a2c34'), rough: 0.8 }).with({ t: [x, y, z] }, () => {
    s.box(0.44, 0.5, 0.26, 0, 0.1, 0, [0.9, 0.8]);
    s.both((k) => s.tube([k * 0.2, 0.26, 0.05], [k * 0.16, 0.12, 0.42], 0.055, 0.045, 6));
  });
  s.use(PAINT2).with({ t: [x, y + 0.5, z + 0.02] }, () => s.blob(0.16, 8, 12));
  s.use(GLASS).with({ t: [x, y + 0.5, z + 0.05] }, () => s.box(0.24, 0.09, 0.26));
}
