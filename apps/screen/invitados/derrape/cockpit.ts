// DAKART: el carro por dentro, para la cámara de cabina. Tablero, relojes con aguja, volante con
// manos, parales, techo, sillas y jaula. La carrocería abierta (sin vidrios) sale de car-models.ts.

import { rideHeight } from '../../../../packages/games/derrape/physics.ts';
import { carById } from '../../../../packages/games/derrape/cars.ts';
import { DESIGNS } from './car-designs.ts';
import type { Cabin } from './car-kit.ts';
import type { MeshData, V3 } from './gl.ts';
import { hex, Shape, type Mat3 } from './mesh.ts';

/** Medidas de una cabina, en metros desde el piso. `eye`: ojos de quien maneja. */
interface Inside {
  eye: V3;
  back: number; front: number; rearTop: number; frontTop: number;
  roof: number; belt: number; wide: number; top: number;
  /** Material del tablero y segundo color. */
  dash: Mat3;
  trim: Mat3;
  /** Una sola silla en el centro. */
  solo?: boolean;
  /** Sin techo ni puertas propias: la jaula ya está en la carrocería. */
  bare?: boolean;
}
const PLASTIC: Mat3 = { color: [0.03, 0.03, 0.033], rough: 0.62, layer: 'cuero' };
const SMOOTHP: Mat3 = { color: [0.02, 0.02, 0.022], rough: 0.38 };
const RUBBER: Mat3 = { color: [0.012, 0.012, 0.013], rough: 0.8 };
const SUEDE: Mat3 = { color: [0.05, 0.047, 0.045], rough: 1, layer: 'tela' };
const LINER: Mat3 = { color: [0.23, 0.22, 0.2], rough: 1, layer: 'tela' };
const POST: Mat3 = { color: [0.085, 0.083, 0.08], rough: 0.75, layer: 'cuero' };
const CARBON: Mat3 = { color: [0.045, 0.047, 0.052], rough: 0.16, layer: 'carbono' };
const CAGE: Mat3 = { color: [0.3, 0.3, 0.31], rough: 0.32, metal: 0.35 };
const FOAM: Mat3 = { color: [0.016, 0.016, 0.018], rough: 0.95, layer: 'cuero' };
const IRON: Mat3 = { color: [0.1, 0.1, 0.105], rough: 0.5, metal: 0.4, layer: 'cuero' };
const ALU: Mat3 = { color: [0.55, 0.55, 0.57], rough: 0.34, metal: 1 };
const CHROME: Mat3 = { color: [0.72, 0.72, 0.74], rough: 0.14, metal: 1 };
const RED: Mat3 = { color: hex('#8e1420'), rough: 0.8, layer: 'tela' };
const TAN: Mat3 = { color: hex('#7a4a26'), rough: 0.6, layer: 'cuero' };
const GLOVE: Mat3 = { color: hex('#1d1f25'), rough: 0.9, layer: 'tela' };
const LEATHER: Mat3 = { color: [0.02, 0.018, 0.017], rough: 0.5, layer: 'cuero' };
const PAPER: Mat3 = { color: [0.62, 0.58, 0.48], rough: 0.95 };
const INK: Mat3 = { color: [0.03, 0.03, 0.035], rough: 0.95 };
const WARN: Mat3 = { color: hex('#c81e1e'), rough: 0.35 };
const lit = (color: V3, glow: number): Mat3 => ({ color, glow, layer: 'brillo' });

/** Las medidas de la cabina son las mismas de la carrocería; aquí solo va dónde están los ojos y de qué está forrada. */
const body = (id: string): Cabin => DESIGNS[id]!.cabin!;
const INSIDE: Record<string, Inside> = {
  colibri: { ...body('colibri'), eye: [0.36, 1.17, -0.18], dash: SUEDE, trim: RED },
  grillo: { ...body('grillo'), eye: [0.32, 1.12, -0.24], dash: { color: hex('#5a3420'), rough: 0.6, layer: 'cuero' }, trim: TAN },
  mula: { ...body('mula'), eye: [0.41, 1.6, -0.02], dash: PLASTIC, trim: { color: hex('#2c5fa8'), rough: 0.7, layer: 'tela' } },
  tapir: { ...body('tapir'), eye: [0.42, 1.64, -0.1], dash: PLASTIC, trim: TAN },
  lince: { ...body('lince'), eye: [0.37, 1.2, -0.16], dash: SUEDE, trim: { color: hex('#2450d8'), rough: 0.75, layer: 'tela' } },
  avispa: { ...body('avispa'), eye: [0.35, 1.08, -0.22], dash: SUEDE, trim: { color: hex('#c79a1e'), rough: 0.7, layer: 'tela' } },
  sapo: { eye: [0, 1.34, -0.14], back: -0.45, front: 0.72, rearTop: -0.55, frontTop: 0.12, roof: 1.58, belt: 0.86, wide: 0.44, top: 0.44, dash: IRON, trim: RED, solo: true, bare: true },
  buitre: { ...body('buitre'), eye: [0.35, 1.19, -0.56], dash: LEATHER, trim: TAN },
  toro: { ...body('toro'), eye: [0.46, 2.02, 0.16], dash: IRON, trim: TAN },
  cometa: { ...body('cometa'), eye: [0.34, 1.07, -0.18], dash: CARBON, trim: { color: hex('#1b6f8f'), rough: 0.5, layer: 'tela' } },
  mamut: { ...body('mamut'), eye: [0.42, 1.98, -0.12], dash: IRON, trim: { color: hex('#b9a06a'), rough: 0.75, layer: 'tela' } },
  condor: { ...body('condor'), eye: [0.36, 1.46, -0.06], dash: SUEDE, trim: { color: hex('#c9d2da'), rough: 0.6, layer: 'tela' } },
  zorro: { ...body('zorro'), eye: [0.34, 0.98, -0.2], dash: SUEDE, trim: { color: hex('#d8582a'), rough: 0.7, layer: 'tela' } },
  iguana: { eye: [0.28, 1.32, -0.16], back: -0.6, front: 0.72, rearTop: -0.66, frontTop: 0.14, roof: 1.62, belt: 0.92, wide: 0.6, top: 0.53, dash: PLASTIC, trim: { color: hex('#3f8f3a'), rough: 0.7, layer: 'tela' }, bare: true },
  armadillo: { ...body('armadillo'), eye: [0.4, 1.56, 0.1], dash: PLASTIC, trim: TAN },
};

export interface Cockpit {
  mesh: MeshData;
  wheel: MeshData;
  /** Cada guante (izquierdo y derecho), agarrado y abierto. Comparten centro con el volante. */
  hands: readonly [readonly [MeshData, MeshData], readonly [MeshData, MeshData]];
  /** La palanca de cambios, con el pie en el origen; dónde va el pie, y la perilla desde ahí. */
  lever: { mesh: MeshData; foot: V3; knob: V3 };
  needle: MeshData;
  arm: MeshData;
  /** Ojos, volante y centro de los dos relojes (revoluciones y velocidad), desde el centro del carro. */
  eye: V3;
  hub: V3;
  dials: [V3, V3];
  /** Retrovisor: centro del cristal y sus ejes (derecha de quien mira, arriba y hacia los ojos). */
  glass: { p: V3; u: V3; v: V3; n: V3 };
  /** Desde dónde se ve hacia atrás: el centro de la cabina, para que la silla no tape. El Toro lleva una cámara en la cola. */
  rear: V3;
  /** Medidas de las ventanas y luz de los relojes, para el dibujante (INTERIOR en shaders.ts). */
  box: Float32Array;
  /** Dónde nacen las dos plumillas y cuánto barren. Un carro sin parabrisas no tiene. */
  wipe?: readonly [number, number, number, number];
}
/** Medio ancho y medio alto del cristal del retrovisor, en metros. */
export const GLASS: readonly [number, number] = [0.118, 0.03];
/** Inclinación del volante y de los relojes. */
export const RAKE = 0.36, DIAL = 0.052;
/** La aguja recorre de abajo a la izquierda a abajo a la derecha. */
export const needleAt = (f: number): number => 2.2 - 4.4 * Math.min(1, Math.max(0, f));

/** Números de reloj, hechos de rayitas. */
const STROKES = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
const STROKE: Record<string, [number, number, number]> = { a: [0, 1, 0], b: [1, 0.5, 1], c: [1, -0.5, 1], d: [0, -1, 0], e: [-1, -0.5, 1], f: [-1, 0.5, 1], g: [0, 0, 0] };
function digits(s: Shape, text: string, x: number, y: number, z: number, h: number): void {
  const w = h * 0.5, step = w * 1.5, k = h * 0.13;
  // Se ve desde -z: la derecha de quien mira es -x.
  [...text].forEach((ch, i) => { const cx = x + ((text.length - 1) / 2 - i) * step; for (const q of STROKES[+ch] ?? '') { const [a, b, up] = STROKE[q]!; s.box(up ? k : w, up ? h / 2 : k, 0.0012, cx - (a * w) / 2, y + (b * h) / 2, z); } });
}
function dial(s: Shape, p: V3, red: number, ticks: number, label: (i: number) => string): void {
  s.with({ r: [RAKE, 0, 0], t: p }, () => {
    s.with({ r: [Math.PI / 2, 0, 0] }, () => {
      s.use(ALU).lathe([[DIAL * 1.0, 0.004], [DIAL * 1.02, -0.012], [DIAL * 1.07, -0.016], [DIAL * 1.12, -0.012], [DIAL * 1.14, 0.012]], 40);
      s.use({ color: [0.006, 0.006, 0.007], rough: 0.5 }).lathe([[DIAL, 0.004], [0.001, 0.004]], 40);
    });
    for (let i = 0; i <= ticks * 2; i++) {
      const f = i / ticks / 2, long = i % 4 === 0, mid = i % 2 === 0;
      s.use(f >= red ? lit([1, 0.06, 0.04], 0.12) : lit([0.9, 0.86, 0.74], 0.055)).with({ r: [0, 0, -needleAt(f)] }, () => s.box(long ? 0.0026 : 0.0012, long ? 0.0095 : mid ? 0.0065 : 0.004, 0.0015, 0, DIAL * (long ? 0.86 : mid ? 0.89 : 0.91), -0.0052));
      if (long) { const a = needleAt(f); s.use(f >= red ? lit([1, 0.12, 0.08], 0.1) : lit([0.9, 0.88, 0.8], 0.06)); const n = label(i / 4), k = n.length > 2 ? 0.6 : 0.64; digits(s, n, Math.sin(a) * DIAL * k, Math.cos(a) * DIAL * k, -0.005, n.length > 2 ? 0.0062 : 0.0085); }
    }
    // El vidrio de encima apenas se nota: un arco de luz.
    s.use(lit([0.5, 0.6, 0.7], 0.006)).with({ r: [0, 0, 0.7] }, () => s.box(DIAL * 0.8, 0.0008, 0.0006, 0, DIAL * 0.42, -0.014));
  });
}
/** Hilera de puntadas entre dos puntos. */
function stitch(s: Shape, a: V3, b: V3, step = 0.013): void {
  const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / step)), at = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i < n; i++) s.tube(at((i + 0.18) / n), at((i + 0.82) / n), 0.0011, 0.0011, 4);
}
/** Silla de carreras: una concha con orejas a los lados, cabecera y arnés. */
function seat(s: Shape, x: number, y: number, z: number, m: Mat3, trim: Mat3): void {
  const U = (w: number, side: number, cy: number, cz: number, back: number): V3[] => Array.from({ length: 13 }, (_, i): V3 => { const t = i / 6 - 1, a = Math.abs(t); return [Math.sign(t) * Math.min(1, a * 1.12) * w, cy, cz + (a > 0.6 ? ((a - 0.6) / 0.4) ** 1.5 * side : 0) - back * (1 - a * a) * 0.02]; });
  s.with({ t: [x, y, z], r: [-0.14, 0, 0] }, () => {
    // Espaldar: angosto en la cintura, ancho en los hombros, y la cabecera con sus orejas.
    const rows: [number, number, number, number][] = [[-0.22, 0.2, 0.13, 0], [-0.05, 0.2, 0.16, 0], [0.1, 0.215, 0.15, 0], [0.24, 0.235, 0.12, 0], [0.33, 0.225, 0.08, 0], [0.38, 0.15, 0.07, 0], [0.44, 0.15, 0.12, 0], [0.56, 0.15, 0.13, 0], [0.62, 0.125, 0.07, 0]];
    const inner = rows.map(([h, w, side]) => U(w, side, h, 0.02, 1)), outer = rows.map(([h, w, side]) => U(w * 1.06 + 0.008, side + 0.004, h, -0.03, 1));
    s.use(m).loft(inner); s.use(CARBON).loft(outer);
    const rimOf = (k: number): void => { s.use(m).loft(rows.map((_, i) => { const a = inner[i]![k]!, b = outer[i]![k]!; return [a, [(a[0] + b[0]) / 2 + Math.sign(a[0]) * 0.006, a[1], Math.max(a[2], b[2]) + 0.01] as V3, b]; })); };
    rimOf(0); rimOf(12);
    s.use(m).loft([inner[8]!, outer[8]!]);
    // Cojín, con su borde.
    s.use(m).loft([[0.0, 0.05], [0.16, 0.055], [0.34, 0.07], [0.46, 0.05], [0.49, 0.0]].map(([dz, up]) => Array.from({ length: 13 }, (_, i): V3 => { const t = i / 6 - 1, a = Math.abs(t); return [t * 0.215, -0.24 + up! + (a > 0.65 ? ((a - 0.65) / 0.35) ** 1.4 * 0.07 : 0), 0.02 + dz!]; })));
    s.use(CARBON).box(0.44, 0.1, 0.47, 0, -0.27, 0.25);
    // Costuras y arnés: dos correas que bajan de los hombros a la hebilla.
    s.use(trim).both((k) => { for (let i = 0; i < 4; i++) s.box(0.004, 0.13, 0.004, k * 0.13, -0.1 + i * 0.13, 0.03); });
    s.use(trim).both((k) => s.loft([[0.42, 0.055, -0.03], [0.36, 0.075, 0.035], [0.2, 0.08, 0.05], [0.0, 0.06, 0.07], [-0.12, 0.02, 0.1]].map(([h, dx, dz]) => [[k * dx! - 0.024, h!, dz!], [k * dx! + 0.024, h!, dz!]] as V3[])));
    s.use(ALU).both((k) => s.box(0.056, 0.03, 0.008, k * 0.08, 0.17, 0.056));
    s.use(WARN).with({ t: [0, -0.14, 0.105], r: [Math.PI / 2 - 0.3, 0, 0] }, () => s.lathe([[0.001, 0.012], [0.024, 0.01], [0.028, 0]], 16));
  });
}
/** Rejilla redonda de aire. */
function vent(s: Shape, x: number, y: number, z: number, r: number): void {
  s.with({ t: [x, y, z] }, () => {
    s.with({ r: [Math.PI / 2, 0, 0] }, () => { s.use(ALU).lathe([[r * 0.86, 0.004], [r * 0.9, -0.008], [r, -0.01], [r * 1.06, 0.004]], 28); s.use(RUBBER).lathe([[r * 0.87, 0.008], [0.001, 0.012]], 24); });
    for (let i = -2; i <= 2; i++) { const w = Math.sqrt(1 - (i / 3) ** 2) * r * 1.66; s.use(SMOOTHP).with({ t: [0, (i / 3) * r * 0.86, -0.002], r: [0.5, 0, 0] }, () => s.box(w, 0.0022, 0.012)); }
    s.use(SMOOTHP).box(0.005, r * 1.6, 0.008, 0, 0, -0.004);
  });
}
/** Interruptor de palanca con su guarda, y perilla. */
function toggle(s: Shape, x: number, y: number, up: boolean, guard: Mat3): void {
  s.with({ t: [x, y, 0] }, () => {
    s.with({ r: [Math.PI / 2, 0, 0] }, () => s.use(ALU).lathe([[0.001, -0.006], [0.006, -0.005], [0.0075, 0]], 12));
    s.use(CHROME).tube([0, 0, -0.004], [0, up ? 0.011 : -0.011, -0.022], 0.0022, 0.0034, 8);
    s.use(guard).both((k) => s.box(0.002, 0.026, 0.016, k * 0.011, 0, -0.008, [1, 0.5]));
  });
}
function knob(s: Shape, x: number, y: number, r: number, m: Mat3, turn: number): void {
  s.with({ t: [x, y, 0] }, () => {
    s.with({ r: [Math.PI / 2, 0, 0] }, () => s.use(m).lathe([[0.001, -0.018], [r * 0.82, -0.018], [r * 0.9, -0.015], [r, 0]], 20, (a) => 1 + 0.04 * Math.cos(a * Math.PI * 40)));
    s.use(lit([1, 0.95, 0.85], 0.012)).with({ r: [0, 0, turn] }, () => s.box(0.0018, r * 0.6, 0.001, 0, r * 0.45, -0.0188));
  });
}

export function cockpit(id: string): Cockpit {
  const spec = carById(id), c = INSIDE[spec.id] ?? INSIDE['colibri']!, drop = -rideHeight(spec), [ex, ey, ez] = c.eye, s = new Shape();
  const depth = Math.min(0.46, c.front - ez - 0.46), edge = c.front - depth, w = c.wide - 0.02, gy = Math.max(c.belt + 0.03, ey - 0.22), lid = Math.max(c.belt, ey - 0.33), gz = edge + 0.015;
  // La palanca es alta, como en los carros de rally: la perilla queda junto al volante, a la mano y a la vista.
  const foot: V3 = [ex - 0.27, lid - 0.62, edge - 0.09], knobAt: V3 = [ex - 0.27, ey - 0.2, Math.min(edge - 0.035, ez + 0.54)];
  const B = (x: number, z: number): V3 => [x * c.wide, c.belt, z], T = (x: number, z: number): V3 => [x * c.top, c.roof - 0.02, z];
  // Abajo llega poca luz del cielo; el techo tapa casi toda la de arriba.
  s.shade = (_x, y) => Math.min(0.95, Math.max(0.3, 0.75 + (y - drop - c.belt) * 0.7));
  // El cristal queda a mitad de camino entre los ojos y la ventana de atrás, como en un carro de verdad.
  const gp: V3 = [ex * 0.3, c.roof - (c.bare ? 0.15 : 0.085), c.bare ? c.frontTop + 0.02 : c.frontTop + Math.min(0.07, ((c.front - c.frontTop) / (c.roof - c.belt)) * 0.085 - 0.045)], unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const see = unit([ex - gp[0], ey - gp[1], ez - gp[2]]), gn = unit([see[0], see[1] - 0.03, see[2] - 1]), gu = unit(cross([-gn[0], -gn[1], -gn[2]], [0, 1, 0])), gv = cross(gn, gu);
  const back = (x: number, y: number, z: number): V3 => [0, 1, 2].map((i) => gp[i]! + gu[i]! * x + gv[i]! * y + gn[i]! * z) as V3;
  s.with({ t: [0, drop, 0] }, () => {
    // Tablero de lado a lado: tapa con grano, labio redondo con costura y la parte de abajo recogida.
    const wrap = (x: number): number => x * x * 0.045;
    const cut: [number, number][] = [[c.front + 0.03, c.belt - 0.015], [c.front - depth * 0.35, lid + 0.02], [edge + 0.09, lid + 0.03], [edge + 0.045, lid + 0.029], [edge + 0.018, lid + 0.02], [edge + 0.004, lid + 0.004], [edge, lid - 0.014], [edge + 0.006, lid - 0.034], [edge + 0.022, lid - 0.046]];
    const under: [number, number][] = [[edge + 0.022, lid - 0.046], [edge + 0.03, lid - 0.13], [edge + 0.06, lid - 0.2], [edge + 0.13, lid - 0.34]];
    const xs = Array.from({ length: 15 }, (_, i) => i / 7 - 1);
    s.use(c.dash).loft(xs.map((x) => cut.map(([z, y]): V3 => [x * w, y, z + wrap(x)])));
    s.use(PLASTIC).loft(xs.map((x) => under.map(([z, y]): V3 => [x * w, y, z + wrap(x)])));
    // Franja del color del carro bajo el labio.
    s.use(c.trim).loft(xs.map((x) => [[edge + 0.012, lid - 0.05], [edge + 0.008, lid - 0.064], [edge + 0.016, lid - 0.078]].map(([z, y]): V3 => [x * w, y!, z! + wrap(x)])));
    s.use({ ...c.trim, layer: 'liso' });
    for (let i = 1; i < xs.length; i++) { const at = (x: number): V3 => [x * w, lid + 0.0275, edge + 0.036 + wrap(x)]; stitch(s, at(xs[i - 1]!), at(xs[i]!)); }
    // Salidas de aire contra el parabrisas.
    if (!c.bare) s.both((k) => { const z = c.front - depth * 0.3, y = lid + 0.021; s.use(RUBBER).box(w * 0.62, 0.004, 0.034, k * w * 0.42, y, z); s.use(SMOOTHP); for (let i = 0; i < 18; i++) s.box(0.003, 0.006, 0.034, k * w * (0.13 + i * 0.034), y + 0.002, z); });
    // Capucha con espesor y relojes.
    const hood = (z: number, k: number): V3[] => Array.from({ length: 17 }, (_, i): V3 => { const a = (i / 16) * Math.PI; return [ex + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.72 * 0.158 * k, gy - 0.06 + Math.sin(a) ** 0.62 * 0.12 * k, z]; });
    s.use(c.dash).loft([hood(edge - 0.045, 1.0), hood(edge - 0.05, 1.03), hood(edge - 0.042, 1.055), hood(edge + 0.02, 1.05), hood(edge + 0.16, 0.92), hood(edge + 0.26, 0.45)]);
    s.use(RUBBER).loft([hood(edge - 0.045, 1.0), hood(edge + 0.05, 0.94)]);
    s.use(CARBON).face(...hood(edge + 0.045, 0.95));
    dial(s, [ex + 0.069, gy, gz], 0.84, 16, (i) => String(i)); dial(s, [ex - 0.069, gy, gz], 2, 14, (i) => String(i * 40));
    // Testigos: aceite, luces, batería, freno; y la hilera de luces de cambio sobre la capucha.
    for (const [i, col] of ([[1, 0.55, 0.05], [0.1, 0.9, 0.25], [0.2, 0.5, 1], [1, 0.1, 0.06]] as V3[]).entries()) s.use(lit(col, 0.045)).box(0.006, 0.005, 0.004, ex + (i - 1.5) * 0.012, gy + 0.046, edge + 0.006);
    s.use(SMOOTHP).box(0.12, 0.014, 0.014, ex, gy + 0.074, edge - 0.034);
    for (let i = 0; i < 8; i++) s.use(lit(i < 3 ? [0.1, 0.9, 0.2] : i < 6 ? [1, 0.6, 0.05] : [1, 0.08, 0.05], 0.006)).box(0.009, 0.006, 0.003, ex + 0.049 - i * 0.014, gy + 0.074, edge - 0.042);
    if (!c.solo) {
      // Consola: panel de carbono con pantalla, interruptores, perillas, arranque y cortacorriente.
      s.with({ t: [0, lid - 0.155, edge + 0.004], r: [0.2, 0, 0] }, () => {
        s.use(CARBON).box(0.31, 0.2, 0.05, 0, 0, 0.025);
        s.use(SMOOTHP).both((k) => s.box(0.006, 0.2, 0.054, k * 0.157, 0, 0.023));
        s.use(ALU); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) s.with({ t: [x * 0.146, y * 0.09, 0], r: [Math.PI / 2, 0, 0] }, () => s.lathe([[0.001, -0.002], [0.004, -0.0016], [0.0045, 0.001]], 8));
        // Pantalla de temperatura y presiones.
        s.use(SMOOTHP).box(0.136, 0.062, 0.012, 0.062, 0.05, -0.004); s.use({ color: [0.004, 0.006, 0.008], rough: 0.12 }).box(0.122, 0.05, 0.002, 0.062, 0.05, -0.0105);
        for (let i = 0; i < 3; i++) { s.use(lit([0.25, 0.8, 0.6], 0.03)).box(0.05, 0.0025, 0.001, 0.09, 0.064 - i * 0.014, -0.012); s.use(lit(i === 2 ? [1, 0.5, 0.08] : [0.3, 0.85, 0.65], 0.05)).box(0.016 + i * 0.008, 0.006, 0.001, 0.105 - i * 0.004, 0.058 - i * 0.014, -0.012); }
        s.use(lit([0.9, 0.95, 0.9], 0.05)); digits(s, '92', 0.03, 0.052, -0.012, 0.018);
        for (let i = 0; i < 5; i++) toggle(s, 0.12 - i * 0.034, -0.022, i % 3 !== 1, i === 0 ? WARN : SMOOTHP);
        s.use(PAPER); for (let i = 0; i < 5; i++) s.box(0.018, 0.0045, 0.001, 0.12 - i * 0.034, -0.043, -0.0005);
        knob(s, -0.062, 0.058, 0.017, SMOOTHP, 0.6); knob(s, -0.112, 0.058, 0.017, SMOOTHP, -0.9);
        s.with({ t: [-0.1, -0.03, 0], r: [Math.PI / 2, 0, 0] }, () => { s.use(ALU).lathe([[0.017, -0.004], [0.021, -0.005], [0.024, 0]], 24); s.use(WARN).lathe([[0.001, -0.011], [0.013, -0.01], [0.016, -0.002]], 20); });
        knob(s, 0.1, -0.072, 0.012, ALU, 0.3); knob(s, 0.066, -0.072, 0.012, ALU, 1.4); knob(s, 0.032, -0.072, 0.012, ALU, -0.4);
      });
      s.both((k) => vent(s, k * w * 0.84, lid - 0.105, edge + 0.004 + wrap(0.84), 0.036));
      // Libro de ruta del copiloto, prendido al tablero: rollo de papel con sus notas.
      s.with({ t: [-ex, lid + 0.062, edge + 0.1], r: [0.5, 0, 0] }, () => {
        s.use(SMOOTHP).box(0.21, 0.135, 0.028).box(0.214, 0.018, 0.034, 0, 0.066, -0.004).box(0.214, 0.018, 0.034, 0, -0.066, -0.004);
        s.use(PAPER).box(0.168, 0.106, 0.003, 0, 0, -0.0155); s.use(INK);
        for (let i = 0; i < 4; i++) { const y = 0.039 - i * 0.026; s.box(0.166, 0.0012, 0.001, 0, y - 0.013, -0.0175); digits(s, String(17 + i * 6), 0.066, y, -0.0175, 0.01); s.box(0.003, 0.016, 0.001, 0.028, y, -0.0175); s.with({ t: [0.028 - (i % 2 ? 0.006 : -0.006), y + 0.006, -0.0175], r: [0, 0, i % 2 ? 0.8 : -0.8] }, () => s.box(0.003, 0.014, 0.001)); s.box(0.05 - (i % 3) * 0.01, 0.0026, 0.001, -0.035, y + 0.005, -0.0175).box(0.036 + (i % 2) * 0.014, 0.0026, 0.001, -0.035, y - 0.003, -0.0175); }
        s.use(ALU).both((k) => s.with({ t: [k * 0.11, 0.066, -0.004], r: [0, 0, Math.PI / 2] }, () => s.lathe([[0.001, 0.008], [0.01, 0.007], [0.01, -0.007], [0.001, -0.008]], 14)));
      });
      s.use(ALU).tube([-ex - 0.05, lid + 0.02, edge + 0.11], [-ex - 0.04, lid + 0.05, edge + 0.115], 0.005, 0.005, 8).tube([-ex + 0.05, lid + 0.02, edge + 0.11], [-ex + 0.04, lid + 0.05, edge + 0.115], 0.005, 0.005, 8);
      // Agarradera del copiloto.
      s.use(RUBBER).tube([-ex - 0.09, lid - 0.1, edge - 0.006], [-ex - 0.075, lid - 0.1, edge - 0.036], 0.008, 0.009, 8).tube([-ex + 0.09, lid - 0.1, edge - 0.006], [-ex + 0.075, lid - 0.1, edge - 0.036], 0.008, 0.009, 8).tube([-ex - 0.075, lid - 0.1, edge - 0.036], [-ex + 0.075, lid - 0.1, edge - 0.036], 0.0095, 0.0095, 10);
      // El fuelle de la palanca de cambios, y el freno de mano hidráulico.
      s.with({ t: foot }, () => s.use(LEATHER).lathe([[0.075, -0.02], [0.062, 0.02], [0.066, 0.034], [0.045, 0.07], [0.049, 0.082], [0.024, 0.13], [0.014, 0.15]], 16));
      for (const [x, h, m] of [[ex - 0.43, 0.3, c.trim]] as const) { s.use(ALU).tube([x, lid - 0.62, edge - 0.08], [x, lid - 0.62 + h, edge - 0.14], 0.009, 0.008, 10); s.use(m).with({ t: [x, lid - 0.62 + h, edge - 0.14] }, () => s.lathe([[0.001, 0.034], [0.017, 0.028], [0.024, 0.01], [0.019, -0.02], [0.012, -0.034], [0.009, -0.036]], 18)); }
      // Extintor entre las sillas.
      s.with({ t: [0, lid - 0.56, ez - 0.02], r: [Math.PI / 2, 0, 0] }, () => { s.use(WARN).lathe([[0.001, 0.17], [0.03, 0.165], [0.045, 0.14], [0.046, -0.14], [0.03, -0.165], [0.001, -0.17]], 20); s.use(ALU).lathe([[0.0475, 0.07], [0.0475, 0.05]], 20).lathe([[0.0475, -0.05], [0.0475, -0.07]], 20); });
    }
    // Columna, con el buje de soltar el volante y las dos palancas.
    s.use(SMOOTHP).tube([ex, lid - 0.1, edge + 0.1], [ex, ey - 0.27, ez + 0.52], 0.036, 0.03, 16);
    s.use(RUBBER).both((k) => s.tube([ex, ey - 0.275, ez + 0.545], [ex + k * 0.13, ey - 0.255, ez + 0.525], 0.006, 0.005, 8).tube([ex + k * 0.13, ey - 0.255, ez + 0.525], [ex + k * 0.165, ey - 0.25, ez + 0.52], 0.0085, 0.0075, 8));
    if (!c.bare) {
      // Parales forrados, con el caucho del vidrio por dentro.
      const rib = (k: number, x: number, y: number, z: number): V3 => [k * x, y, z];
      const zb = c.back + (c.front - c.back) * 0.46, zt = c.rearTop + (c.frontTop - c.rearTop) * 0.5;
      const post = (a: V3, b: V3, wx: number, wz: number): void => { s.loft([a, b].map(([x, y, z]) => Array.from({ length: 16 }, (_, i): V3 => { const t = (i / 16) * Math.PI * 2, cx = Math.cos(t), cz = Math.sin(t); return [x + Math.sign(cx) * Math.abs(cx) ** 0.7 * wx, y, z + Math.sign(cz) * Math.abs(cz) ** 0.7 * wz]; })), true); };
      s.both((k) => {
        s.use(POST); post(B(k, c.front), T(k, c.frontTop), 0.032, 0.042); post(B(k, zb), T(k, zt), 0.024, 0.05); post(B(k, c.back), T(k, c.rearTop), 0.045, 0.07);
        s.use(LINER).tube(T(k, c.frontTop), T(k, c.rearTop), 0.036, 0.036, 12);
        const seal = (a: V3, b: V3): void => { const m = (p: V3): V3 => [p[0] * 0.975, p[1], p[2]]; s.tube(m(a), m(b), 0.0085, 0.0085, 8); };
        s.use(RUBBER); seal(T(k, c.frontTop - 0.02), T(k, zt)); seal(T(k, zt), T(k, c.rearTop)); seal(B(k, c.front - 0.02), B(k, zb)); seal(B(k, zb), B(k, c.back)); seal(B(k, zb + 0.05), T(k, zt + 0.05)); seal(B(k, c.front - 0.05), T(k, c.frontTop - 0.045));
        // Puerta: panel moldeado, tela, apoyabrazos, correa de abrir, manija y parlante.
        const door: [number, number][] = [[c.wide, 0.004], [c.wide - 0.03, 0.006], [c.wide - 0.048, -0.006], [c.wide - 0.055, -0.03], [c.wide - 0.058, -0.13], [c.wide - 0.075, -0.17], [c.wide - 0.115, -0.19], [c.wide - 0.12, -0.205], [c.wide - 0.108, -0.225], [c.wide - 0.06, -0.25], [c.wide - 0.05, -0.3], [c.wide - 0.04, -0.6]];
        s.use(c.dash).loft([c.back, (c.back + zb) / 2, zb, (zb + c.front) / 2, c.front].map((z) => door.map(([x, y]): V3 => [k * x, c.belt + y, z])));
        const zf = c.front - depth - 0.02, z0 = zb + 0.09, dx = c.wide - 0.0605;
        s.use(c.trim).loft([z0, (z0 + zf) / 2, zf].map((z) => [[dx, -0.042], [dx - 0.004, -0.05], [dx - 0.005, -0.118], [dx, -0.126]].map(([x, y]): V3 => rib(k, x!, c.belt + y!, z))));
        s.use({ ...c.trim, layer: 'liso' }); stitch(s, rib(k, c.wide - 0.057, c.belt - 0.034, z0), rib(k, c.wide - 0.057, c.belt - 0.034, zf));
        const zh = zb + (c.front - zb) * 0.52;
        s.use(ALU).tube(rib(k, c.wide - 0.07, c.belt - 0.085, zh - 0.05), rib(k, c.wide - 0.088, c.belt - 0.085, zh + 0.05), 0.0065, 0.0055, 10);
        s.with({ t: [k * (c.wide - 0.062), c.belt - 0.085, zh - 0.05], r: [0, 0, Math.PI / 2] }, () => s.lathe([[0.001, k * 0.014], [0.018, k * 0.012], [0.022, 0]], 18));
        s.use(RED).loft([[-0.1, 0.0], [-0.13, 0.03], [-0.16, 0.034], [-0.185, 0.0]].map(([y, out1]) => [zh + 0.14, zh + 0.17].map((z): V3 => rib(k, c.wide - 0.062 - out1!, c.belt + y!, z))));
        s.with({ t: [k * (c.wide - 0.052), c.belt - 0.4, c.front - depth - 0.12], r: [0, 0, Math.PI / 2] }, () => { s.use(SMOOTHP).lathe([[0.07, k * 0.002], [0.078, k * 0.01], [0.085, 0]], 26); s.use(RUBBER).lathe([[0.071, k * 0.003], [0.001, k * 0.006]], 24); });
        // Jaula de seguridad, con espuma donde puede pegar la cabeza.
        const p0 = rib(k, c.wide - 0.1, c.belt - 0.55, ez - 0.34), p1 = rib(k, c.top - 0.04, c.roof - 0.07, ez - 0.34), p2 = rib(k, c.top - 0.03, c.roof - 0.06, c.frontTop - 0.02);
        const on = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        s.use(CAGE).tube(p0, p1, 0.02, 0.02, 14).tube(p1, p2, 0.018, 0.018, 14).with({ t: p1 }, () => s.blob(0.021, 8, 12));
        s.use(FOAM).tube(on(p1, p2, 0.06), on(p1, p2, 0.62), 0.031, 0.031, 14).tube(on(p1, p0, 0.05), on(p1, p0, 0.4), 0.032, 0.032, 14);
        s.use({ color: [0.5, 0.5, 0.48], rough: 0.6 }); for (const t of [0.14, 0.34, 0.54]) s.tube(on(p1, p2, t), on(p1, p2, t + 0.02), 0.0322, 0.0322, 14);
        // Barra en equis de la puerta.
        s.use(CAGE).tube(p0, rib(k, c.wide - 0.1, c.belt - 0.24, c.front - depth + 0.05), 0.018, 0.018, 12);
      });
      // Techo tapizado, marco de adelante, viseras, luz de mapa e intercomunicador.
      s.use(LINER).loft([0, 0.25, 0.5, 0.75, 1].map((t) => { const z = c.rearTop + (c.frontTop - c.rearTop) * t; return [-1, -0.8, -0.5, 0, 0.5, 0.8, 1].map((x): V3 => [x * c.top, c.roof - 0.012 + (1 - x * x) * 0.03 - (t === 1 ? 0.012 : 0), z]); }));
      s.use(POST).tube(T(-1, c.frontTop), T(1, c.frontTop), 0.03, 0.03, 12).tube(T(-1, c.rearTop), T(1, c.rearTop), 0.035, 0.035, 12).tube(B(-1, c.back), B(1, c.back), 0.04, 0.04, 12);
      s.use(RUBBER).tube([-c.top * 0.96, c.roof - 0.05, c.frontTop + 0.022], [c.top * 0.96, c.roof - 0.05, c.frontTop + 0.022], 0.009, 0.009, 8);
      s.use(CAGE).tube([-c.top + 0.04, c.roof - 0.07, ez - 0.34], [c.top - 0.04, c.roof - 0.07, ez - 0.34], 0.02, 0.02, 14).tube([-c.top + 0.06, c.roof - 0.08, ez - 0.36], [c.wide - 0.12, c.belt - 0.5, ez - 0.36], 0.017, 0.017, 12);
      s.both((k) => s.with({ t: [k * c.top * 0.53, c.roof - 0.044, c.frontTop - 0.075], r: [-0.12, 0, 0] }, () => {
        s.use(LINER).loft([0.0085, -0.0085].flatMap((y, n) => (n ? [0.94, 0.8] : [0.8, 0.94]).map((q) => Array.from({ length: 20 }, (_, i): V3 => { const a = (i / 20) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); return [Math.sign(x) * Math.abs(x) ** 0.45 * c.top * 0.32 * q ** 0.2, y * (q > 0.9 ? 0.6 : 1), Math.sign(z) * Math.abs(z) ** 0.45 * 0.068 * q ** 0.4]; }))), true);
        s.box(c.top * 0.6, 0.012, 0.118); s.use(c.trim).box(c.top * 0.3, 0.0016, 0.012, 0, -0.0085, -0.03);
      }));
      s.use(SMOOTHP).box(0.13, 0.022, 0.075, 0, c.roof - 0.018, c.frontTop - 0.13, [1.1, 1.1]); s.use(lit([1, 0.9, 0.7], 0.012)).both((k) => s.box(0.034, 0.002, 0.034, k * 0.036, c.roof - 0.03, c.frontTop - 0.13));
      seat(s, -ex, c.belt - 0.26, ez - 0.24, SUEDE, c.trim);
    }
    // Retrovisor: el brazo, la caja redondeada y el borde. El cristal lo pone el dibujante, con lo que hay atrás.
    s.use(SMOOTHP).tube([gp[0], c.roof - 0.02, c.bare ? c.frontTop : c.frontTop + 0.02], back(0, 0, -0.03), 0.0075, 0.007, 10).with({ t: back(0, 0, -0.03) }, () => s.blob(0.013, 8, 12));
    const ring = (k: number, z: number): V3[] => Array.from({ length: 41 }, (_, i): V3 => { const a = (i / 40) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), e = 0.42; return back(Math.sign(x) * Math.abs(x) ** e * (GLASS[0] + (k - 1) * 0.05), Math.sign(y) * Math.abs(y) ** e * (GLASS[1] + (k - 1) * 0.05), z); });
    s.use(PLASTIC).loft([ring(0.6, -0.034), ring(0.86, -0.03), ring(1.04, -0.018), ring(1.09, -0.004), ring(1.08, 0.003), ring(1.03, 0.0055), ring(0.995, 0.003)]);
    seat(s, ex, c.belt - 0.26, ez - 0.24, SUEDE, c.trim);
  });

  const rim = new Shape(), R = 0.172;
  const on = (a: number, r = R, z = 0): V3 => [Math.sin(a) * r, Math.cos(a) * r, z];
  // El aro: abajo es plano, gamuza a los lados y cuero arriba, con la costura por dentro y la marca del centro.
  const flat = (a: number): number => (Math.cos(a) < -0.5 ? Math.min(R, 0.147 / -Math.cos(a)) : R);
  const hoop = (a: number, thick = 0.0155): V3[] => Array.from({ length: 14 }, (_, i): V3 => { const t = (i / 14) * Math.PI * 2, r = flat(a) + Math.cos(t) * thick * 0.92; return on(a, r, Math.sin(t) * thick * 1.08); });
  const TURN = 72;
  for (let i = 0; i < TURN; i++) {
    const a = (i / TURN) * Math.PI * 2, b = ((i + 1) / TURN) * Math.PI * 2, top = i === 0 || i === TURN - 1, side = Math.abs(Math.sin((a + b) / 2)) > 0.62;
    rim.use(top ? { color: hex('#e0a81c'), rough: 0.7, layer: 'cuero' } : side ? SUEDE : LEATHER).loft([hoop(a, side ? 0.0165 : 0.0155), hoop(b, side ? 0.0165 : 0.0155)], true);
    rim.use({ ...c.trim, layer: 'liso' }).tube(on(a, flat(a) - 0.0148, -0.005), on((a + b) / 2, flat((a + b) / 2) - 0.0148, 0.003), 0.001, 0.001, 4);
  }
  // Rayos de aluminio, con sus huecos; centro con botones.
  for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) rim.with({ r: [0, 0, -a] }, () => {
    const len = a === Math.PI ? 0.14 : R - 0.004;
    rim.use(ALU).loft([[0.03, 0.02, 0.022], [0.06, 0.017, 0.016], [len * 0.72, 0.0125, 0.004], [len, 0.016, 0]].flatMap(([y, x, z]) => [[[-x!, y!, z! - 0.0025], [x!, y!, z! - 0.0025], [x!, y!, z! + 0.0025], [-x!, y!, z! + 0.0025]] as V3[]]), true);
    for (let i = 0; i < 3; i++) rim.use(RUBBER).with({ t: [0, 0.072 + i * 0.023, 0.012 - i * 0.004 - 0.0028], r: [Math.PI / 2 - 0.17, 0, 0] }, () => rim.lathe([[0.001, -0.0004], [0.0062 - i * 0.0008, -0.0004]], 14));
  });
  rim.with({ r: [Math.PI / 2, 0, 0] }, () => { rim.use(CARBON).lathe([[0.001, 0.0], [0.044, 0.001], [0.051, 0.006], [0.052, 0.014], [0.04, 0.05]], 32); rim.use(ALU).lathe([[0.034, 0.03], [0.047, 0.032], [0.047, 0.044], [0.034, 0.046]], 28); });
  rim.use(c.trim).with({ r: [Math.PI / 2, 0, 0] }, () => rim.lathe([[0.001, -0.006], [0.02, -0.005], [0.0235, 0.002]], 28));
  for (const [x, y, m] of [[0.036, 0.018, WARN], [-0.036, 0.018, { color: hex('#1f7a3a'), rough: 0.4 }], [0.034, -0.022, { color: hex('#d8a21a'), rough: 0.4 }], [-0.034, -0.022, SMOOTHP]] as [number, number, Mat3][]) rim.with({ t: [x, y, 0], r: [Math.PI / 2, 0, 0] }, () => { rim.use(ALU).lathe([[0.0062, -0.001], [0.0078, -0.001], [0.008, 0.004]], 14); rim.use(m).lathe([[0.001, -0.0055], [0.0052, -0.005], [0.0062, 0.001]], 14); });
  // Los guantes van aparte del aro: cuando gira mucho, sueltan y vuelven a agarrar (helm.ts).
  const hand = (k: 1 | -1, open: boolean): MeshData => {
    const one = new Shape();
    // Guantes cerrados sobre el aro. Cada dedo son tres huesos con su coyuntura; el pulgar monta sobre el rayo.
    const bone = (pts: V3[], r: number[]): void => { for (let i = 1; i < pts.length; i++) { one.tube(pts[i - 1]!, pts[i]!, r[i - 1]!, r[i]!, 10); one.with({ t: pts[i]! }, () => one.blob(r[i]! * 1.03, 6, 10)); } };
    one.use(GLOVE).with({ t: [k * (R + 0.02), -0.004, -0.016], r: [0, k * 0.35, k * 0.1] }, () => one.with({ s: [0.52, 1.0, 0.74] }, () => one.blob(0.05, 10, 14)));
    for (let i = 0; i < 4; i++) {
      const y = 0.037 - i * 0.0205, long = [0.96, 1.05, 1, 0.86][i]!, r = [0.0102, 0.0106, 0.0102, 0.0092][i]!, o = R + 0.0005;
      bone([[k * (o + 0.027), y * 0.92 - 0.002, -0.012], [k * (o + 0.0265 * long), y, 0.011], ...(open ? [[k * (o + 0.012), y * 1.12, 0.036 * long], [k * (o - 0.009), y * 1.2, 0.05 * long]] as V3[] : [[k * (o + 0.004), y + 0.001, 0.0285 * long], [k * (o - 0.0185 * long), y + 0.002, 0.017]] as V3[])], [r * 1.12, r * 1.08, r, r * 0.86]);
      one.use({ ...c.trim, layer: 'liso' }).with({ t: [k * (o + 0.0355), y * 0.94, -0.004], r: [0, 0, 0] }, () => one.box(0.004, 0.0125, 0.017, 0, 0, 0, [0.7, 0.8])); one.use(GLOVE);
    }
    bone([[k * (R + 0.012), 0.004, -0.032], [k * (R + 0.004), 0.034, -0.03], ...(open ? [[k * (R - 0.006), 0.06, -0.034], [k * (R - 0.012), 0.08, -0.036]] as V3[] : [[k * (R - 0.012), 0.056, -0.022], [k * (R - 0.024), 0.07, -0.012]] as V3[])], [0.0165, 0.0135, 0.0118, 0.0095]);
    // Muñeca y puño del guante, con su velcro.
    one.use(GLOVE).tube([k * (R + 0.019), -0.018, -0.024], [k * (R + 0.026), -0.045, -0.055], 0.029, 0.032, 16);
    one.use(c.trim).tube([k * (R + 0.023), -0.034, -0.043], [k * (R + 0.0265), -0.047, -0.0575], 0.0325, 0.0345, 16);
    return one.done(50);
  };
  const stick = new Shape(), kn: V3 = [knobAt[0] - foot[0], knobAt[1] - foot[1], knobAt[2] - foot[2]];
  stick.shade = () => 0.8;
  stick.use(ALU).tube([0, 0, 0], [0, kn[1] - 0.05, kn[2]], 0.0105, 0.0085, 12).tube([0, kn[1] - 0.056, kn[2]], [0, kn[1] - 0.046, kn[2]], 0.013, 0.013, 14);
  stick.use(c.trim).with({ t: kn }, () => stick.lathe([[0.001, 0.05], [0.015, 0.046], [0.02, 0.03], [0.0165, 0.004], [0.0175, -0.02], [0.0125, -0.046], [0.01, -0.05]], 20));
  const needle = new Shape();
  needle.use(lit([1, 0.16, 0.03], 0.16)).box(0.0034, DIAL * 0.86, 0.002, 0, DIAL * 0.34, -0.01, [0.5, 1]);
  needle.use(PLASTIC).with({ r: [Math.PI / 2, 0, 0] }, () => needle.lathe([[0.001, -0.013], [0.007, -0.012], [0.008, 0]], 10));
  const arm = new Shape();
  // Manga del overol: arrugas apretadas en la muñeca y en el codo, y una franja del color del carro.
  arm.shade = () => 0.75;
  const fold = (t: number, a: number): number => (0.036 + t * 0.021) * (1 + 0.075 * Math.sin(t * 46 + 2.2 * Math.sin(a + t * 5)) * (0.25 + 0.75 * Math.abs(2 * t - 0.9)) + 0.04 * Math.sin(a * 3 + t * 13));
  const sleeve = Array.from({ length: 41 }, (_, i) => Array.from({ length: 18 }, (_x, j): V3 => { const t = i / 40, a = (j / 18) * Math.PI * 2, r = fold(t, a); return [Math.cos(a) * r, Math.sin(a) * r, t]; }));
  const CLOTH: Mat3 = { color: hex('#3b4152'), rough: 1, layer: 'tela' };
  arm.use(CLOTH).loft(sleeve, true, (_r, k) => (k >= 3 && k <= 5 ? c.trim : CLOTH));

  const up = (p: V3): V3 => [p[0], p[1] + drop, p[2]];
  const sweep = Math.min(c.wide * 0.82, Math.hypot(c.roof - c.belt, c.front - c.frontTop) * 0.92);
  const box = new Float32Array([c.back, c.front, c.rearTop, c.frontTop, c.roof + drop, c.belt + drop, c.bare ? 0 : c.wide, c.top, ex, gy + drop, gz - 0.03, 1]);
  return { box, wipe: c.bare ? undefined : [0.62 * c.wide, -0.12 * c.wide, sweep, sweep], mesh: s.done(40), wheel: rim.done(50), hands: [[hand(1, false), hand(1, true)], [hand(-1, false), hand(-1, true)]], lever: { mesh: stick.done(50), foot: up(foot), knob: kn }, needle: needle.done(), arm: arm.done(60), eye: up(c.eye), hub: up([ex, ey - 0.25, ez + 0.47]), dials: [up([ex + 0.069, gy, gz]), up([ex - 0.069, gy, gz])], glass: { p: up(back(0, 0, 0.005)), u: gu, v: gv, n: gn }, rear: up(spec.id === 'toro' ? [0, c.roof, -spec.size[2] / 2 - 0.25] : [0, gp[1] - 0.01, gp[2] - 0.04]) };
}
/** Hueco de la cabina: la lata de arriba se quita para que quepa quien maneja. */
export function hollow(id: string): { back: number; front: number; belt: number; wide: number } {
  const c = INSIDE[id] ?? INSIDE['colibri']!;
  return { back: c.back + 0.1, front: c.front + 0.02, belt: c.belt, wide: c.wide };
}
