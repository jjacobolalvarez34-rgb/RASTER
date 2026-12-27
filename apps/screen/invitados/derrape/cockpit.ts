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
const PLASTIC: Mat3 = { color: [0.042, 0.042, 0.046], rough: 0.85 };
const SUEDE: Mat3 = { color: [0.085, 0.08, 0.077], rough: 0.98 };
const LINER: Mat3 = { color: [0.34, 0.33, 0.31], rough: 0.98 };
const CAGE: Mat3 = { color: [0.3, 0.3, 0.31], rough: 0.45, metal: 0.5 };
const IRON: Mat3 = { color: [0.2, 0.2, 0.21], rough: 0.5, metal: 0.8, layer: 'oxido' };
const CHROME: Mat3 = { color: [0.7, 0.7, 0.72], rough: 0.2, metal: 1 };
const RED: Mat3 = { color: hex('#8e1420'), rough: 0.8 };
const TAN: Mat3 = { color: hex('#7a4a26'), rough: 0.75 };
const GLOVE: Mat3 = { color: hex('#22242b'), rough: 0.9 };
const LEATHER: Mat3 = { color: [0.02, 0.018, 0.017], rough: 0.7 };
const lit = (color: V3, glow: number): Mat3 => ({ color, glow, layer: 'brillo' });

/** Las medidas de la cabina son las mismas de la carrocería; aquí solo va dónde están los ojos y de qué está forrada. */
const body = (id: string): Cabin => DESIGNS[id]!.cabin!;
const INSIDE: Record<string, Inside> = {
  colibri: { ...body('colibri'), eye: [0.36, 1.17, -0.18], dash: SUEDE, trim: RED },
  grillo: { ...body('grillo'), eye: [0.32, 1.12, -0.24], dash: { color: hex('#5a3420'), rough: 0.6 }, trim: TAN },
  mula: { ...body('mula'), eye: [0.41, 1.6, -0.02], dash: PLASTIC, trim: { color: hex('#2c5fa8'), rough: 0.7 } },
  tapir: { ...body('tapir'), eye: [0.42, 1.64, -0.1], dash: PLASTIC, trim: TAN },
  lince: { ...body('lince'), eye: [0.37, 1.2, -0.16], dash: SUEDE, trim: { color: hex('#2450d8'), rough: 0.75 } },
  avispa: { ...body('avispa'), eye: [0.35, 1.08, -0.22], dash: SUEDE, trim: { color: hex('#c79a1e'), rough: 0.7 } },
  sapo: { eye: [0, 1.34, -0.14], back: -0.45, front: 0.72, rearTop: -0.55, frontTop: 0.12, roof: 1.58, belt: 0.86, wide: 0.44, top: 0.44, dash: IRON, trim: RED, solo: true, bare: true },
  buitre: { ...body('buitre'), eye: [0.35, 1.19, -0.56], dash: LEATHER, trim: TAN },
  toro: { ...body('toro'), eye: [0.46, 2.02, 0.16], dash: IRON, trim: TAN },
  cometa: { ...body('cometa'), eye: [0.34, 1.07, -0.18], dash: { color: [0.03, 0.03, 0.034], rough: 0.35 }, trim: { color: hex('#1b6f8f'), rough: 0.5 } },
  mamut: { ...body('mamut'), eye: [0.42, 1.98, -0.12], dash: IRON, trim: { color: hex('#b9a06a'), rough: 0.75 } },
  condor: { ...body('condor'), eye: [0.36, 1.46, -0.06], dash: SUEDE, trim: { color: hex('#c9d2da'), rough: 0.6 } },
  zorro: { ...body('zorro'), eye: [0.34, 0.98, -0.2], dash: SUEDE, trim: { color: hex('#d8582a'), rough: 0.7 } },
  iguana: { eye: [0.28, 1.32, -0.16], back: -0.6, front: 0.72, rearTop: -0.66, frontTop: 0.14, roof: 1.62, belt: 0.92, wide: 0.6, top: 0.53, dash: PLASTIC, trim: { color: hex('#3f8f3a'), rough: 0.7 }, bare: true },
  armadillo: { ...body('armadillo'), eye: [0.4, 1.56, 0.1], dash: PLASTIC, trim: TAN },
};

export interface Cockpit {
  mesh: MeshData;
  wheel: MeshData;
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
}
/** Medio ancho y medio alto del cristal del retrovisor, en metros. */
export const GLASS: readonly [number, number] = [0.118, 0.03];
/** Inclinación del volante y de los relojes. */
export const RAKE = 0.36, DIAL = 0.052;
/** La aguja recorre de abajo a la izquierda a abajo a la derecha. */
export const needleAt = (f: number): number => 2.2 - 4.4 * Math.min(1, Math.max(0, f));

function dial(s: Shape, p: V3, red: number, ticks: number): void {
  s.with({ r: [RAKE, 0, 0], t: p }, () => {
    s.with({ r: [Math.PI / 2, 0, 0] }, () => {
      s.use(CHROME).lathe([[DIAL * 1.02, 0.004], [DIAL * 1.1, -0.008], [DIAL * 1.12, 0.012]], 24);
      s.use({ color: [0.006, 0.006, 0.007], rough: 0.6 }).lathe([[DIAL, 0.004], [0.001, 0.004]], 24);
    });
    for (let i = 0; i <= ticks; i++) {
      const f = i / ticks, long = i % 2 === 0;
      s.use(f >= red ? lit([1, 0.06, 0.04], 0.12) : lit([0.9, 0.86, 0.74], 0.055)).with({ r: [0, 0, -needleAt(f)] }, () => s.box(long ? 0.0036 : 0.002, long ? 0.013 : 0.008, 0.002, 0, DIAL * (long ? 0.82 : 0.86), -0.006));
    }
  });
}
function seat(s: Shape, x: number, y: number, z: number, m: Mat3, trim: Mat3): void {
  s.with({ t: [x, y, z], r: [-0.14, 0, 0] }, () => {
    s.use(m).box(0.4, 0.62, 0.09, 0, 0.1, 0, [0.86, 0.9]);
    s.box(0.27, 0.2, 0.08, 0, 0.5, 0.005, [0.82, 0.9]);
    s.both((k) => { s.use(m).box(0.07, 0.5, 0.2, k * 0.21, 0.06, 0.07, [0.8, 0.5]); s.box(0.05, 0.17, 0.15, k * 0.15, 0.5, 0.05, [0.9, 0.7]); s.use(trim).box(0.05, 0.6, 0.012, k * 0.085, 0.1, 0.052); });
    s.use(m).box(0.42, 0.12, 0.46, 0, -0.24, 0.25);
    s.use(trim).box(0.05, 0.012, 0.4, 0, -0.175, 0.25);
  });
}

export function cockpit(id: string): Cockpit {
  const spec = carById(id), c = INSIDE[spec.id] ?? INSIDE['colibri']!, drop = -rideHeight(spec), [ex, ey, ez] = c.eye, s = new Shape();
  const depth = Math.min(0.46, c.front - ez - 0.46), edge = c.front - depth, w = c.wide - 0.02, gy = Math.max(c.belt + 0.03, ey - 0.22), lid = Math.max(c.belt, ey - 0.33), gz = edge + 0.015;
  const B = (x: number, z: number): V3 => [x * c.wide, c.belt, z], T = (x: number, z: number): V3 => [x * c.top, c.roof - 0.02, z];
  // Abajo llega poca luz del cielo; el techo tapa casi toda la de arriba.
  s.shade = (_x, y) => Math.min(0.95, Math.max(0.3, 0.75 + (y - drop - c.belt) * 0.7));
  // El cristal queda a mitad de camino entre los ojos y la ventana de atrás, como en un carro de verdad.
  const gp: V3 = [ex * 0.3, c.roof - (c.bare ? 0.15 : 0.085), c.frontTop + (c.bare ? 0.02 : 0.07)], unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const see = unit([ex - gp[0], ey - gp[1], ez - gp[2]]), gn = unit([see[0], see[1] - 0.03, see[2] - 1]), gu = unit(cross([-gn[0], -gn[1], -gn[2]], [0, 1, 0])), gv = cross(gn, gu);
  const back = (x: number, y: number, z: number): V3 => [0, 1, 2].map((i) => gp[i]! + gu[i]! * x + gv[i]! * y + gn[i]! * z) as V3;
  s.with({ t: [0, drop, 0] }, () => {
    // Tablero de lado a lado, con la visera del copiloto más baja.
    const cut: [number, number][] = [[c.front + 0.03, c.belt - 0.015], [c.front - depth * 0.35, lid + 0.025], [edge + 0.05, lid + 0.03], [edge + 0.012, lid + 0.012], [edge, lid - 0.03], [edge + 0.03, lid - 0.13], [edge + 0.13, lid - 0.34]];
    s.use(c.dash).loft([-1, -0.5, 0, 0.5, 1].map((x) => cut.map(([z, y]): V3 => [x * w, y, z])));
    s.use(c.trim).box(w * 1.98, 0.012, 0.01, 0, lid - 0.062, edge + 0.004);
    // Capucha y relojes.
    const hood = (z: number, k: number): V3[] => Array.from({ length: 9 }, (_, i): V3 => { const a = (i / 8) * Math.PI; return [ex + Math.cos(a) * 0.155 * k, gy - 0.055 + Math.sin(a) ** 0.7 * 0.118 * k, z]; });
    s.use(c.dash).loft([hood(edge - 0.035, 1), hood(edge + 0.16, 0.86), hood(edge + 0.26, 0.4)]);
    s.use({ color: [0.008, 0.008, 0.009], rough: 0.9 }).face(...hood(edge + 0.05, 0.93));
    dial(s, [ex + 0.066, gy, gz], 0.84, 16); dial(s, [ex - 0.066, gy, gz], 2, 14);
    for (const [i, col] of ([[1, 0.55, 0.05], [0.1, 0.9, 0.25], [0.2, 0.5, 1]] as V3[]).entries()) s.use(lit(col, 0.05)).box(0.008, 0.006, 0.004, ex + (i - 1) * 0.016, gy + 0.043, edge - 0.004);
    if (!c.solo) {
      // Centro: interruptores, radio de carrera y rejillas.
      s.use(PLASTIC).with({ t: [0, lid - 0.13, edge + 0.02], r: [0.2, 0, 0] }, () => {
        s.box(0.26, 0.17, 0.04);
        s.use(lit([0.25, 0.75, 0.5], 0.05)).box(0.12, 0.032, 0.004, 0, 0.045, -0.022);
        for (let i = 0; i < 5; i++) s.use(i === 0 ? RED : CHROME).box(0.012, 0.03, 0.022, -0.09 + i * 0.045, -0.02, -0.03);
      });
      s.use({ color: [0.008, 0.008, 0.009], rough: 0.9 }).both((k) => s.box(0.13, 0.05, 0.02, k * w * 0.86, lid - 0.03, edge));
      // Libro de ruta del copiloto, prendido al tablero.
      s.use(PLASTIC).with({ t: [-ex, lid + 0.06, edge + 0.1], r: [0.5, 0, 0] }, () => { s.box(0.2, 0.13, 0.03); s.use({ color: [0.62, 0.58, 0.48], rough: 0.95 }).box(0.17, 0.1, 0.004, 0, 0, -0.017); s.use(PLASTIC); for (let i = 0; i < 4; i++) s.box(0.12, 0.004, 0.002, 0.01, 0.035 - i * 0.023, -0.02); });
      // Palanca de cambios secuencial y freno de mano.
      for (const [x, h, m] of [[0.05, 0.36, CHROME], [-0.07, 0.3, c.trim]] as const) { s.use(CAGE).tube([x, lid - 0.62, edge - 0.08], [x, lid - 0.62 + h, edge - 0.14], 0.011, 0.009, 8); s.use(m).with({ t: [x, lid - 0.62 + h, edge - 0.14] }, () => s.blob(0.028, 6, 10)); }
    }
    // Columna.
    s.use(PLASTIC).tube([ex, lid - 0.1, edge + 0.1], [ex, ey - 0.27, ez + 0.5], 0.034, 0.03, 10);
    if (!c.bare) {
      // Parales, marcos, techo y puertas.
      s.both((k) => {
        s.use(LINER).tube(B(k, c.front), T(k, c.frontTop), 0.036, 0.03, 8).tube(T(k, c.frontTop), T(k, c.rearTop), 0.034, 0.034, 8).tube(T(k, c.rearTop), B(k, c.back), 0.05, 0.06, 8);
        const zb = c.back + (c.front - c.back) * 0.46, zt = c.rearTop + (c.frontTop - c.rearTop) * 0.5;
        s.tube(B(k, zb), T(k, zt), 0.042, 0.034, 8);
        const door: [number, number][] = [[c.wide, 0], [c.wide - 0.05, -0.02], [c.wide - 0.06, -0.14], [c.wide - 0.1, -0.2], [c.wide - 0.05, -0.27], [c.wide - 0.04, -0.6]];
        s.use(c.dash).loft([c.back, zb, c.front].map((z) => door.map(([x, y]): V3 => [k * x, c.belt + y, z])));
        s.use(c.trim).loft([zb + 0.08, c.front - depth].map((z) => door.slice(1, 3).map(([x, y], i): V3 => [k * (x - 0.004), c.belt + y + (i ? 0.02 : -0.02), z])));
        s.use(CHROME).box(0.02, 0.02, 0.1, k * (c.wide - 0.07), c.belt - 0.1, zb + (c.front - zb) * 0.55);
        // Jaula de seguridad.
        const rib = (x: number, y: number, z: number): V3 => [k * x, y, z];
        s.use(CAGE).tube(rib(c.wide - 0.1, c.belt - 0.55, ez - 0.34), rib(c.top - 0.04, c.roof - 0.07, ez - 0.34), 0.021, 0.021, 8).tube(rib(c.top - 0.04, c.roof - 0.07, ez - 0.34), rib(c.top - 0.03, c.roof - 0.06, c.frontTop - 0.02), 0.019, 0.019, 8);
      });
      s.use(LINER).loft([c.rearTop, (c.rearTop + c.frontTop) / 2, c.frontTop].map((z) => [-1, -0.6, 0, 0.6, 1].map((x): V3 => [x * c.top, c.roof - 0.01 + (1 - x * x) * 0.03, z])));
      s.tube(T(-1, c.frontTop), T(1, c.frontTop), 0.03, 0.03, 8).tube(T(-1, c.rearTop), T(1, c.rearTop), 0.035, 0.035, 8).tube(B(-1, c.back), B(1, c.back), 0.04, 0.04, 8);
      s.use(CAGE).tube([-c.top + 0.04, c.roof - 0.07, ez - 0.34], [c.top - 0.04, c.roof - 0.07, ez - 0.34], 0.021, 0.021, 8).tube([-c.top + 0.06, c.roof - 0.08, ez - 0.36], [c.wide - 0.12, c.belt - 0.5, ez - 0.36], 0.018, 0.018, 8);
      // Viseras.
      s.use(LINER).both((k) => s.with({ t: [k * c.top * 0.5, c.roof - 0.045, c.frontTop - 0.05], r: [-0.12, 0, 0] }, () => s.box(c.top * 0.62, 0.012, 0.12)));
      seat(s, -ex, c.belt - 0.26, ez - 0.24, SUEDE, c.trim);
    }
    // Retrovisor: el brazo, la caja y el borde. El cristal lo pone el dibujante, con lo que hay atrás.
    s.use(PLASTIC).tube([gp[0], c.roof - 0.02, c.bare ? c.frontTop : c.frontTop + 0.02], back(0, 0, -0.03), 0.008, 0.008, 6);
    const ring = (k: number, z: number): V3[] => Array.from({ length: 17 }, (_, i): V3 => { const a = (i / 16) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), e = 0.5; return back(Math.sign(x) * Math.abs(x) ** e * GLASS[0] * k, Math.sign(y) * Math.abs(y) ** e * (GLASS[1] + (k - 1) * GLASS[0]), z); });
    s.loft([ring(0.9, -0.03), ring(1.05, -0.018), ring(1.06, 0.004), ring(1.0, 0.004)]);
    seat(s, ex, c.belt - 0.26, ez - 0.24, SUEDE, c.trim);
  });

  const rim = new Shape(), R = 0.172;
  const on = (a: number, r = R, z = 0): V3 => [Math.sin(a) * r, Math.cos(a) * r, z];
  for (let i = 0; i < 32; i++) rim.use(i === 0 || i === 31 ? lit([1, 0.75, 0.1], 0.02) : LEATHER).tube(on((i / 32) * Math.PI * 2), on(((i + 1) / 32) * Math.PI * 2), 0.0155, 0.0155, 8);
  for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) rim.use({ color: [0.05, 0.05, 0.055], rough: 0.35, metal: 0.8 }).tube(on(a, 0.03, 0.03), on(a, R), 0.011, 0.009, 6);
  rim.with({ r: [Math.PI / 2, 0, 0] }, () => rim.use(PLASTIC).lathe([[0.001, -0.004], [0.042, -0.002], [0.047, 0.012], [0.04, 0.05]], 20));
  rim.use(c.trim).with({ r: [Math.PI / 2, 0, 0] }, () => rim.lathe([[0.001, -0.007], [0.026, -0.006], [0.028, 0]], 16));
  rim.both((k) => {
    // Guantes cerrados sobre el aro: palma, cuatro dedos y pulgar.
    rim.use(GLOVE).with({ t: [k * (R + 0.012), 0.012, -0.012], s: [0.75, 1.15, 0.9] }, () => rim.blob(0.044, 7, 10));
    for (let i = 0; i < 4; i++) { const y = 0.05 - i * 0.021; rim.tube([k * (R + 0.03), y, 0], [k * (R + 0.004), y, 0.028], 0.0115, 0.011, 7).tube([k * (R + 0.004), y, 0.028], [k * (R - 0.02), y - 0.002, 0.012], 0.011, 0.0095, 7); }
    rim.tube([k * (R + 0.006), 0.03, -0.03], [k * (R - 0.016), 0.062, -0.016], 0.013, 0.0105, 7);
    rim.use(c.trim).tube([k * (R + 0.016), -0.02, -0.03], [k * (R + 0.026), -0.045, -0.055], 0.034, 0.037, 10);
  });
  const needle = new Shape();
  needle.use(lit([1, 0.16, 0.03], 0.16)).box(0.0034, DIAL * 0.86, 0.002, 0, DIAL * 0.34, -0.01, [0.5, 1]);
  needle.use(PLASTIC).with({ r: [Math.PI / 2, 0, 0] }, () => needle.lathe([[0.001, -0.013], [0.007, -0.012], [0.008, 0]], 10));
  const arm = new Shape();
  arm.shade = () => 0.55;
  arm.use({ color: hex('#3a3d48'), rough: 0.92 }).tube([0, 0, 0], [0, 0, 1], 0.036, 0.056, 10);

  const up = (p: V3): V3 => [p[0], p[1] + drop, p[2]];
  return { mesh: s.done(40), wheel: rim.done(50), needle: needle.done(), arm: arm.done(60), eye: up(c.eye), hub: up([ex, ey - 0.25, ez + 0.47]), dials: [up([ex + 0.066, gy, gz]), up([ex - 0.066, gy, gz])], glass: { p: up(back(0, 0, 0.005)), u: gu, v: gv, n: gn }, rear: up(spec.id === 'toro' ? [0, c.roof, -spec.size[2] / 2 - 0.25] : [0, gp[1] - 0.01, gp[2] - 0.04]) };
}
/** Hueco de la cabina: la lata de arriba se quita para que quepa quien maneja. */
export function hollow(id: string): { back: number; front: number; belt: number; wide: number } {
  const c = INSIDE[id] ?? INSIDE['colibri']!;
  return { back: c.back + 0.1, front: c.front + 0.02, belt: c.belt, wide: c.wide };
}
