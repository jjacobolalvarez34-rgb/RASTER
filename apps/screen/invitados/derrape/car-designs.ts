// DAKART: la forma de cada carro. Son diseños propios que parten de familias de carros que sí corren o corrieron rallies:
// compactos y coupés del Grupo B, sedanes de los noventa, safaris de África, camionetas, camperos y camiones del desierto, y
// los monstruos de subir montañas. Sin marcas ni nombres de nadie.

import { bar, block, CANVAS, CHROME, DARK, driver, FLAP, flaps, flare, grille, hook, lamp, mirrors, PAINT, PAINT2, pipe, pod, rack, RED, RIM_W, RUBBER, RUST, slab, spare, STEEL, TRIM, WHITE, wipers, YELLOW, type Cabin, type Design } from './car-kit.ts';
import type { V3 } from './gl.ts';
import { hex, type Mat3, type Shape } from './mesh.ts';

const IVORY: Mat3 = { color: hex('#e4d8ba'), rough: 0.42 };
/** Amortiguador con su resorte, a la vista. */
function coil(s: Shape, a: V3, b: V3, r = 0.062, m: Mat3 = FLAP): void {
  const q = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  s.use(CHROME).tube(a, b, r * 0.5, r * 0.5, 7);
  for (let i = 1; i < 9; i++) s.use(m).tube(q(i / 10), q(i / 10 + 0.035), r, r, 9);
}
const CAB = (id: string): Cabin => DESIGNS[id]!.cabin!;
export const DESIGNS: Record<string, Design> = {
  // Compacto de los ochenta de rally: corto, arcos de caja, alerón alto y rejillas atrás para el radiador.
  colibri: {
    lip: false, tail: { y: 1.24, z: -1.78, w: 1.5 },
    rows: [[-1, 0.76, 0.88, 0.76, 0.34], [-0.96, 0.82, 0.95, 0.82, 0.27], [-0.72, 0.84, 0.965, 0.86, 0.22], [-0.45, 0.84, 0.95, 0.85, 0.2], [0, 0.835, 0.93, 0.82, 0.19], [0.3, 0.84, 0.92, 0.81, 0.19], [0.62, 0.84, 0.85, 0.76, 0.19], [0.88, 0.82, 0.76, 0.68, 0.18], [0.97, 0.78, 0.7, 0.62, 0.17], [1, 0.74, 0.64, 0.56, 0.2]],
    cabin: { back: -1.8, front: 0.82, rearTop: -1.38, frontTop: 0.14, roof: 1.36, belt: 0.92, wide: 0.77, top: 0.62 },
    extra: (s, d, spec) => {
      flare(s, spec, d, d.zf, 0.12, 0.13, 5); flare(s, spec, d, d.zr, 0.13, 0.15, 5);
      mirrors(s, 0.79, 0.98, 0.62); wipers(s, CAB('colibri'));
      // Toma de aire del techo, alerón de dos pisos y antena.
      s.use(PAINT).with({ t: [0, 1.45, -0.06] }, () => s.box(0.4, 0.1, 0.36, 0, 0, 0, [0.84, 0.6])); slab(s, DARK, 0.33, 0.055, 0.02, 0, 1.45, 0.095);
      slab(s, PAINT, 1.36, 0.03, 0.26, 0, 1.36, -1.62, [-0.12, 0, 0]);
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
  // Camioneta de rally raid: cabina adelantada, ruedas enormes en las esquinas y el platón cerrado con los repuestos a la vista.
  mula: {
    ends: PAINT, arch: 1.17, tire: 0.36, lip: false, tail: { y: 1.4, z: -2.12, w: 1.6 },
    rows: [[-1, 0.84, 1.24, 1.14, 0.78], [-0.94, 0.93, 1.38, 1.24, 0.66], [-0.6, 0.97, 1.42, 1.28, 0.52], [-0.25, 0.93, 1.32, 1.2, 0.47], [0, 0.91, 1.25, 1.14, 0.47], [0.3, 0.92, 1.23, 1.13, 0.48], [0.62, 0.95, 1.21, 1.14, 0.5], [0.84, 0.93, 1.1, 1.04, 0.56], [0.96, 0.86, 0.98, 0.92, 0.64], [1, 0.78, 0.9, 0.86, 0.7]],
    cabin: { back: -0.86, front: 1.0, rearTop: -0.56, frontTop: 0.26, roof: 1.84, belt: 1.22, wide: 0.86, top: 0.69 },
    extra: (s, d, spec) => {
      flare(s, spec, d, d.zf, 0.13, 0.11, 2.7); flare(s, spec, d, d.zr, 0.15, 0.12, 2.7);
      mirrors(s, 0.88, 1.34, 0.72, 1.2); wipers(s, CAB('mula'));
      // Toma de aire del techo, barra de luz y antenas.
      s.use(PAINT).with({ t: [0, 1.95, -0.12] }, () => s.box(0.62, 0.13, 0.56, 0, 0, 0, [0.84, 0.6])); slab(s, DARK, 0.52, 0.08, 0.02, 0, 1.945, 0.145);
      bar(s, 1.12, 1.925, 0.27);
      for (const x of [-0.5, 0.5]) s.use(TRIM).tube([x, 1.86, -0.46], [x * 1.04, 2.5, -0.62], 0.007, 0.003, 4);
      // Frente corto: faros delgados, parrilla ancha de malla, focos en el capó y protector de aluminio.
      s.both((k) => {
        block(s, k * 0.62, 0.94, 2.3, 0.34, 0.085, WHITE, k * 0.2, -0.1); slab(s, YELLOW, 0.05, 0.05, 0.16, k * 0.86, 0.92, 2.14);
        slab(s, WHITE, 0.03, 0.17, 0.02, k * 0.77, 0.79, 2.29, [0, k * 0.2, 0]);
        pod(s, k * 0.68, 1.14, 1.8, 0.1, YELLOW);
        slab(s, DARK, 0.34, 0.012, 0.34, k * 0.42, 1.222, 1.36, [0.06, 0, 0]); for (let i = 0; i < 4; i++) slab(s, TRIM, 0.33, 0.014, 0.05, k * 0.42, 1.235, 1.24 + i * 0.075, [0.5, 0, 0]);
        // Rueda de repuesto metida en el costado, con su aro.
        s.use(DARK).with({ t: [k * 0.9, 1.0, -0.28] }, () => s.box(0.08, 0.34, 0.36));
        for (let i = 0; i < 4; i++) slab(s, PAINT2, 0.03, 0.018, 0.34, k * 0.945, 0.88 + i * 0.08, -0.28, [0, 0, k * -0.5]);
        slab(s, STEEL, 0.1, 0.07, 1.5, k * 0.9, 0.43, 0.02);
        block(s, k * 0.7, 1.16, -2.34, 0.22, 0.075, RED); slab(s, RED, 0.03, 0.26, 0.02, k * 0.83, 1.0, -2.33);
        hook(s, k * 0.42, 0.62, 2.42);
      });
      grille(s, 0.92, 0.2, 0.8, 2.355, 5); slab(s, PAINT, 1.0, 0.05, 0.06, 0, 0.93, 2.35); slab(s, TRIM, 1.7, 0.1, 0.14, 0, 0.655, 2.28);
      slab(s, STEEL, 1.24, 0.025, 0.56, 0, 0.52, 2.14, [0.5, 0, 0]);
      // Platón: dos repuestos bajo la jaula, y cola abierta con el escape y la malla del radiador.
      s.use(STEEL).both((k) => s.tube([k * 0.62, 1.78, -0.62], [k * 0.72, 1.4, -1.94], 0.035, 0.035, 8)); s.use(STEEL).tube([-0.66, 1.62, -1.2], [0.66, 1.62, -1.2], 0.03, 0.03, 8);
      for (const z of [-1.08, -1.66]) spare(s, 0, 1.5, z, 0.43, 0.3, 0.16);
      grille(s, 1.16, 0.28, 0.98, -2.345, 7); slab(s, TRIM, 1.6, 0.14, 0.12, 0, 0.74, -2.3); slab(s, STEEL, 1.1, 0.02, 0.44, 0, 0.6, -2.16, [-0.45, 0, 0]);
      pipe(s, [0.36, 0.76, -2.1], [0.36, 0.76, -2.44], 0.055); pipe(s, [0.5, 0.76, -2.1], [0.5, 0.76, -2.44], 0.055);
      flaps(s, d, 0.36, 0.3, RUBBER);
    },
  },
  // Coupé clásico de motor atrás: guardabarros altos con faro redondo, techo que cae hasta la cola y caderas anchas.
  avispa: {
    ends: PAINT, lip: false, tire: 0.27, tail: { y: 0.9, z: -1.72, w: 1.36 },
    rows: [[-1, 0.7, 0.62, 0.56, 0.36], [-0.96, 0.78, 0.74, 0.68, 0.27], [-0.84, 0.85, 0.87, 0.79, 0.22], [-0.58, 0.88, 0.99, 0.87, 0.2], [-0.3, 0.85, 0.97, 0.83, 0.2], [0, 0.81, 0.92, 0.8, 0.19], [0.3, 0.81, 0.86, 0.79, 0.19], [0.55, 0.83, 0.76, 0.8, 0.18], [0.76, 0.82, 0.64, 0.74, 0.18], [0.9, 0.77, 0.53, 0.6, 0.18], [0.97, 0.7, 0.46, 0.5, 0.18], [1, 0.62, 0.42, 0.44, 0.22]],
    cabin: { back: -1.52, front: 0.78, rearTop: -0.4, frontTop: 0.14, roof: 1.26, belt: 0.9, wide: 0.75, top: 0.55 },
    extra: (s, d, spec) => {
      flare(s, spec, d, d.zf, 0.08, 0.08, 2.1); flare(s, spec, d, d.zr, 0.13, 0.1, 2.1);
      mirrors(s, 0.77, 0.99, 0.56); wipers(s, CAB('avispa'));
      s.both((k) => {
        // Faro redondo recostado en la punta del guardabarros.
        s.with({ r: [-0.62, k * 0.1, 0], t: [k * 0.6, 0.645, 1.735] }, () => { s.use(PAINT).with({ r: [Math.PI / 2, 0, 0] }, () => s.lathe([[0.15, -0.2], [0.152, -0.02], [0.14, 0.02]], 20)); });
        s.with({ r: [-0.3, k * 0.1, 0], t: [k * 0.6, 0.645, 1.77] }, () => lamp(s, 0, 0, 0, 0.122, WHITE));
        block(s, k * 0.6, 0.33, 1.97, 0.22, 0.08, YELLOW, k * 0.22); s.use(DARK).with({ t: [k * 0.28, 0.32, 2.02] }, () => s.box(0.26, 0.11, 0.05));
        // Tomas en la cadera, escape y paragolpes de caucho.
        s.use(DARK).box(0.03, 0.2, 0.2, k * 0.945, 0.68, -0.6); for (let i = 0; i < 4; i++) slab(s, PAINT, 0.05, 0.02, 0.2, k * 0.95, 0.61 + i * 0.05, -0.6, [0, 0, k * -0.4]);
        slab(s, TRIM, 0.05, 0.13, 0.05, k * 0.44, 0.43, -2.06); slab(s, PAINT2, 0.07, 0.09, 1.3, k * 0.82, 0.25, 0.0);
        block(s, k * 0.6, 0.63, -1.99, 0.3, 0.1, RED, k * 0.18);
        pipe(s, [k * 0.09, 0.3, -1.8], [k * 0.09, 0.3, -2.12], 0.05);
        // Cabina de tubos detrás del vidrio y pasadores del capó.
        s.use(CHROME).with({ t: [k * 0.42, 0.67, 1.42] }, () => s.lathe([[0.001, 0.02], [0.022, 0.018], [0.024, 0]], 10));
      });
      // Cuatro exploradoras en una caja sobre el capó.
      s.use(TRIM).with({ t: [0, 0.62, 1.74], r: [0.1, 0, 0] }, () => s.box(0.98, 0.21, 0.18, 0, 0, 0, [0.96, 0.5])); for (const x of [-0.35, -0.12, 0.12, 0.35]) lamp(s, x, 0.63, 1.84, 0.1, YELLOW);
      // Tapa del motor con rejilla y franja roja de lado a lado.
      slab(s, DARK, 0.8, 0.012, 0.44, 0, 0.955, -1.5, [-0.34, 0, 0]); for (let i = 0; i < 7; i++) slab(s, TRIM, 0.78, 0.016, 0.03, 0, 0.99 - i * 0.022, -1.32 - i * 0.058, [-0.5, 0, 0]);
      slab(s, { color: [0.3, 0.012, 0.014], rough: 0.25 }, 0.9, 0.09, 0.03, 0, 0.63, -2.02);
      slab(s, PAINT, 1.5, 0.15, 0.12, 0, 0.43, -2.0); slab(s, TRIM, 1.3, 0.05, 0.05, 0, 0.44, -2.07); slab(s, PAINT, 1.34, 0.12, 0.1, 0, 0.33, 1.98); slab(s, TRIM, 1.5, 0.022, 0.26, 0, 0.175, 1.93);
      s.use(PAINT).with({ t: [0, 1.32, -0.12] }, () => s.box(0.3, 0.07, 0.26, 0, 0, 0, [0.84, 0.6])); slab(s, DARK, 0.24, 0.04, 0.02, 0, 1.318, 0.0);
      hook(s, 0.5, 0.26, 2.04); hook(s, -0.5, 0.34, -2.1); flaps(s, d, 0.26, 0.26);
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
  // Gran turismo de safari: capó larguísimo, cabina echada atrás, defensa de tubo y repuestos en el techo.
  buitre: {
    ends: PAINT, lip: false, tire: 0.28, arch: 1.22, tail: { y: 0.94, z: -1.98, w: 1.4 },
    rows: [[-1, 0.7, 0.8, 0.74, 0.46], [-0.96, 0.78, 0.9, 0.82, 0.36], [-0.72, 0.83, 0.99, 0.88, 0.29], [-0.42, 0.82, 0.99, 0.87, 0.27], [0, 0.8, 0.96, 0.84, 0.26], [0.3, 0.8, 0.94, 0.82, 0.26], [0.62, 0.82, 0.89, 0.8, 0.26], [0.86, 0.79, 0.8, 0.73, 0.28], [0.96, 0.73, 0.72, 0.65, 0.3], [1, 0.64, 0.64, 0.58, 0.36]],
    cabin: { back: -1.84, front: 0.42, rearTop: -0.74, frontTop: -0.2, roof: 1.39, belt: 0.96, wide: 0.75, top: 0.55 },
    extra: (s, d, spec) => {
      flare(s, spec, d, d.zf, 0.09, 0.07, 2, TRIM); flare(s, spec, d, d.zr, 0.1, 0.08, 2, TRIM);
      wipers(s, CAB('buitre'));
      s.both((k) => {
        // Faro redondo hundido en su cuenco, y espejo de cromo sobre el guardabarros.
        s.with({ r: [Math.PI / 2 - 0.12, 0, 0], t: [k * 0.58, 0.68, 2.08] }, () => { s.use(PAINT).lathe([[0.13, -0.24], [0.165, 0.0], [0.15, 0.03], [0.13, -0.02]], 20); s.use(DARK).lathe([[0.13, -0.02], [0.001, -0.05]], 20); });
        lamp(s, k * 0.58, 0.68, 2.05, 0.1, WHITE);
        s.use(CHROME).tube([k * 0.72, 0.84, 1.2], [k * 0.8, 1.0, 1.17], 0.01, 0.01, 6).with({ t: [k * 0.8, 1.02, 1.17], r: [Math.PI / 2, 0, 0] }, () => s.lathe([[0.001, -0.05], [0.05, -0.03], [0.066, 0.015], [0.001, 0.02]], 14));
        block(s, k * 0.52, 0.74, -2.2, 0.38, 0.1, RED); slab(s, YELLOW, 0.08, 0.08, 0.02, k * 0.52, 0.74, -2.24);
        slab(s, TRIM, 0.05, 0.1, 1.5, k * 0.8, 0.3, 0.02);
        for (let i = 0; i < 4; i++) slab(s, DARK, 0.02, 0.12, 0.022, k * 0.815, 0.68, 0.62 - i * 0.055, [0.25, 0, 0]);
        // Correas del capó y barra de tubo.
        slab(s, FLAP, 0.05, 0.012, 0.36, k * 0.4, 0.83, 1.88, [0.2, 0, 0]); slab(s, CHROME, 0.062, 0.018, 0.05, k * 0.4, 0.85, 1.84, [0.2, 0, 0]);
        s.use(STEEL).tube([k * 0.42, 0.34, 2.12], [k * 0.42, 0.42, 2.38], 0.032, 0.032, 8).tube([k * 0.42, 0.42, 2.38], [k * 0.42, 0.86, 2.36], 0.032, 0.032, 8).tube([k * 0.42, 0.86, 2.36], [k * 0.42, 0.82, 1.98], 0.026, 0.026, 8).tube([k * 0.42, 0.56, 2.38], [k * 0.78, 0.56, 2.2], 0.03, 0.03, 8);
      });
      s.use(STEEL).tube([-0.42, 0.86, 2.36], [0.42, 0.86, 2.36], 0.032, 0.032, 8).tube([-0.42, 0.56, 2.38], [0.42, 0.56, 2.38], 0.032, 0.032, 8);
      for (const x of [-0.3, 0, 0.3]) lamp(s, x, 0.72, 2.42, 0.125, YELLOW);
      grille(s, 0.76, 0.17, 0.56, 2.19, 5, CHROME); slab(s, STEEL, 0.92, 0.02, 0.5, 0, 0.32, 2.04, [0.42, 0, 0]);
      // Lomo del capó y rejillas.
      s.use(PAINT).with({ t: [0, 0.94, 1.1] }, () => s.box(0.5, 0.05, 1.3, 0, 0, 0, [0.7, 0.86])); for (let i = 0; i < 4; i++) slab(s, DARK, 0.26, 0.012, 0.026, 0, 0.968, 0.86 + i * 0.07);
      // Parrilla del techo con dos repuestos.
      rack(s, 0.98, 1.5, -0.84, -0.12); spare(s, 0, 1.58, -0.5, 0.34, 0.22, 0);
      slab(s, CHROME, 1.44, 0.07, 0.06, 0, 0.56, -2.24); pipe(s, [0.44, 0.34, -1.9], [0.44, 0.34, -2.3], 0.04); pipe(s, [0.54, 0.34, -1.9], [0.54, 0.34, -2.3], 0.04);
      s.use(TRIM).tube([-0.5, 1.4, -0.7], [-0.54, 1.95, -0.92], 0.007, 0.003, 4);
      flaps(s, d, 0.28, 0.34, RUBBER);
    },
  },
  // Camión de rally: trompa corta, cabina con jaula de luces y furgón de lona con los repuestos.
  toro: {
    arch: 1.18, tire: 0.42, lip: false,
    rows: [[-1, 0.86, 1.02, 0.97, 0.66], [-0.9, 0.96, 1.06, 1.01, 0.6], [-0.3, 0.98, 1.1, 1.02, 0.56], [-0.12, 1.08, 1.42, 1.3, 0.54], [0.2, 1.1, 1.5, 1.4, 0.54], [0.5, 1.07, 1.52, 1.41, 0.56], [0.84, 1.03, 1.46, 1.34, 0.58], [0.96, 0.98, 1.38, 1.26, 0.6], [1, 0.92, 1.3, 1.18, 0.66]],
    cabin: { back: -0.42, front: 1.0, rearTop: -0.38, frontTop: 0.66, roof: 2.36, belt: 1.42, wide: 1.0, top: 0.88 },
    extra: (s, d, spec) => {
      flare(s, spec, d, d.zf, 0.1, 0.1, 3, TRIM); flare(s, spec, d, d.zr, 0.14, 0.1, 3, TRIM);
      mirrors(s, 1.02, 1.8, 0.86, 1.7); wipers(s, CAB('toro'));
      // Furgón: piso, arcos, lona tensada y la red de atrás.
      slab(s, TRIM, 2.08, 0.09, 2.2, 0, 1.12, -1.7);
      s.use(CANVAS).loft([-2.78, -2.2, -1.7, -1.2, -0.64].map((z, i): V3[] => { const q = i % 2 ? 0 : 0.03; return [[1.02, 1.36, z], [1.03, 2.16 + q, z], [0.86, 2.4 + q, z], [0, 2.47 + q, z], [-0.86, 2.4 + q, z], [-1.03, 2.16 + q, z], [-1.02, 1.36, z]]; }));
      s.use(CANVAS).face([1.02, 1.36, -0.64], [1.03, 2.19, -0.64], [0.86, 2.43, -0.64], [0, 2.5, -0.64], [-0.86, 2.43, -0.64], [-1.03, 2.19, -0.64], [-1.02, 1.36, -0.64]);
      s.use(DARK).face([-1.0, 1.36, -2.76], [-1.0, 2.17, -2.76], [-0.84, 2.41, -2.76], [0, 2.48, -2.76], [0.84, 2.41, -2.76], [1.0, 2.17, -2.76], [1.0, 1.36, -2.76]);
      for (let i = -3; i <= 3; i++) s.use(FLAP).tube([i * 0.28, 1.36, -2.79], [i * 0.28, 2.38 - Math.abs(i) * 0.05, -2.79], 0.014, 0.014, 4); for (let i = 0; i < 4; i++) s.use(FLAP).tube([-0.98, 1.5 + i * 0.22, -2.79], [0.98, 1.5 + i * 0.22, -2.79], 0.014, 0.014, 4);
      s.both((k) => {
        slab(s, PAINT, 0.05, 0.3, 2.16, k * 1.05, 1.28, -1.71); slab(s, PAINT2, 0.056, 0.07, 2.17, k * 1.05, 1.4, -1.71);
        for (const z of [-2.5, -1.95, -1.4, -0.86]) { slab(s, STEEL, 0.03, 0.05, 0.05, k * 1.085, 1.4, z); s.use(TRIM).tube([k * 1.07, 1.4, z], [k * 1.05, 2.14, z], 0.012, 0.012, 4); }
        // Escape vertical con guarda, tanque pulido, estribo y luces.
        s.use(CHROME).tube([k * 0.98, 1.0, -0.52], [k * 0.98, 2.62, -0.52], 0.075, 0.075, 12); pipe(s, [k * 0.98, 2.6, -0.52], [k * 1.03, 2.84, -0.64], 0.078);
        s.use(TRIM).tube([k * 0.98, 1.5, -0.52], [k * 0.98, 2.3, -0.52], 0.1, 0.1, 12); for (let i = 0; i < 5; i++) slab(s, STEEL, 0.04, 0.05, 0.05, k * 1.07, 1.58 + i * 0.15, -0.52);
        s.use(CHROME).with({ r: [Math.PI / 2, 0, 0], t: [k * 0.96, 0.76, 0.02] }, () => s.lathe([[0.01, -0.52], [0.25, -0.5], [0.27, -0.46], [0.27, 0.46], [0.25, 0.5], [0.01, 0.52]], 18));
        for (const z of [-0.28, 0.32]) s.use(TRIM).with({ r: [Math.PI / 2, 0, 0], t: [k * 0.96, 0.76, z] }, () => s.lathe([[0.275, -0.03], [0.285, 0], [0.275, 0.03]], 18));
        block(s, k * 0.72, 1.0, 2.82, 0.36, 0.2, WHITE); slab(s, YELLOW, 0.06, 0.18, 0.05, k * 0.97, 1.0, 2.76); block(s, k * 0.82, 0.92, -2.82, 0.2, 0.18, RED);
        s.use(STEEL).tube([k * 0.5, 0.5, 2.8], [k * 0.5, 0.6, 3.04], 0.045, 0.045, 8).tube([k * 0.5, 0.6, 3.04], [k * 0.5, 1.34, 3.0], 0.045, 0.045, 8).tube([k * 0.5, 0.72, 3.04], [k * 1.0, 0.72, 2.84], 0.045, 0.045, 8);
        hook(s, k * 0.3, 0.62, 2.96);
      });
      s.use(STEEL).tube([-0.5, 1.34, 3.0], [0.5, 1.34, 3.0], 0.045, 0.045, 8).tube([-0.5, 0.72, 3.04], [0.5, 0.72, 3.04], 0.045, 0.045, 8);
      for (const x of [-0.28, 0.28]) lamp(s, x, 1.5, 2.98, 0.13, YELLOW);
      grille(s, 0.98, 0.42, 1.08, 2.81, 6, CHROME); slab(s, TRIM, 2.0, 0.24, 0.16, 0, 0.7, 2.76); slab(s, STEEL, 1.5, 0.03, 0.7, 0, 0.5, 2.6, [0.42, 0, 0]);
      // Toma del capó, visera y barra de luces del techo.
      s.use(PAINT).with({ t: [0, 1.57, 1.86] }, () => s.box(0.62, 0.14, 0.6, 0, 0, 0, [0.84, 0.66])); slab(s, DARK, 0.5, 0.085, 0.02, 0, 1.565, 2.14);
      slab(s, TRIM, 1.7, 0.03, 0.3, 0, 2.36, 0.82, [0.24, 0, 0]);
      s.use(TRIM).both((k) => s.tube([k * 0.78, 2.4, 0.46], [k * 0.78, 2.62, 0.5], 0.03, 0.03, 7)); s.use(TRIM).tube([-0.8, 2.52, 0.48], [0.8, 2.52, 0.48], 0.03, 0.03, 7);
      for (const x of [-0.62, -0.31, 0, 0.31, 0.62]) lamp(s, x, 2.62, 0.54, 0.13, YELLOW);
      slab(s, TRIM, 1.9, 0.12, 0.12, 0, 0.72, -2.78); flaps(s, d, 0.44, 0.42, RUBBER);
    },
  },
  // Carro de subir montañas: compacto ensanchado hasta el límite, con más ala que carro.
  cometa: {
    ends: PAINT, arch: 1.13, tire: 0.33, lip: false, tail: { y: 0.94, z: -2.02, w: 1.78 },
    rows: [[-1, 0.82, 0.84, 0.76, 0.36], [-0.95, 0.92, 0.93, 0.85, 0.25], [-0.6, 0.97, 0.97, 0.9, 0.16], [-0.3, 0.86, 0.92, 0.77, 0.12], [0, 0.81, 0.88, 0.72, 0.11], [0.3, 0.84, 0.83, 0.71, 0.11], [0.6, 0.95, 0.75, 0.77, 0.12], [0.85, 0.92, 0.58, 0.62, 0.12], [0.97, 0.84, 0.44, 0.48, 0.13], [1, 0.76, 0.38, 0.41, 0.17]],
    cabin: { back: -1.5, front: 0.98, rearTop: -1.02, frontTop: 0.14, roof: 1.27, belt: 0.86, wide: 0.77, top: 0.58 },
    extra: (s, d, spec) => {
      flare(s, spec, d, d.zf, 0.05, 0.07, 2.6); flare(s, spec, d, d.zr, 0.06, 0.07, 2.6);
      mirrors(s, 0.78, 0.94, 0.72, 0.9); s.use(TRIM).tube([0, 0.89, 0.99], [0.12, 1.2, 0.3], 0.009, 0.006, 5);
      // Toma del techo que alimenta el motor de atrás, y aleta.
      s.use(PAINT).with({ t: [0, 1.38, -0.4] }, () => s.box(0.46, 0.16, 0.9, 0, 0, 0, [0.8, 0.8])); slab(s, DARK, 0.38, 0.1, 0.02, 0, 1.37, 0.045);
      s.use(TRIM).face([0.012, 1.4, -0.8], [0.012, 1.46, -0.9], [0.012, 1.3, -1.9], [0.012, 0.95, -1.96], [0.012, 1.24, -1.05]).face([-0.012, 1.24, -1.05], [-0.012, 0.95, -1.96], [-0.012, 1.3, -1.9], [-0.012, 1.46, -0.9], [-0.012, 1.4, -0.8]);
      s.both((k) => {
        block(s, k * 0.62, 0.55, 2.07, 0.3, 0.075, WHITE, k * 0.3, -0.5); lamp(s, k * 0.34, 0.42, 2.2, 0.07, YELLOW);
        // Rejillas sobre cada llanta, tomas de la cadera y difusor.
        for (const [z, y] of [[1.42, 0.78], [-1.34, 0.985]] as const) for (let i = 0; i < 5; i++) slab(s, DARK, 0.3, 0.014, 0.034, k * 0.72, y - i * (z > 0 ? 0.012 : 0), z + i * 0.07, [0.3, 0, k * -0.1]);
        s.use(DARK).with({ t: [k * 0.9, 0.55, -0.56] }, () => s.box(0.16, 0.36, 0.2, 0, 0, 0, [1, 0.8])); slab(s, DARK, 0.02, 0.4, 0.3, k * 0.985, 0.55, -0.48); slab(s, PAINT2, 0.026, 0.4, 0.04, k * 0.985, 0.55, -0.33);
        slab(s, TRIM, 0.24, 0.03, 1.5, k * 0.88, 0.1, 0.04); slab(s, PAINT2, 0.02, 0.12, 1.4, k * 0.99, 0.16, 0.04);
        for (let i = 0; i < 3; i++) slab(s, TRIM, 0.016, 0.24, 0.46, k * (0.2 + i * 0.24), 0.26, -2.12, [0.16, 0, 0]);
        block(s, k * 0.66, 0.74, -2.25, 0.32, 0.055, RED);
        // Alas pequeñas a los lados de la trompa.
        for (const y of [0.3, 0.44]) slab(s, TRIM, 0.24, 0.014, 0.24, k * 0.93, y, 2.0, [0.3, k * 0.2, k * 0.06]); slab(s, PAINT2, 0.018, 0.3, 0.5, k * 1.0, 0.27, 2.2);
      });
      // Ala delantera de dos planos sobre el piso de la trompa.
      slab(s, TRIM, 2.0, 0.022, 0.62, 0, 0.1, 2.2); slab(s, PAINT2, 1.96, 0.02, 0.24, 0, 0.2, 2.34, [0.34, 0, 0]); slab(s, PAINT, 1.96, 0.02, 0.16, 0, 0.33, 2.22, [0.62, 0, 0]);
      grille(s, 0.98, 0.12, 0.5, 2.21, 5); slab(s, DARK, 1.4, 0.26, 0.02, 0, 0.55, -2.255); grille(s, 1.3, 0.2, 0.55, -2.26, 6);
      for (const x of [-0.12, 0.12]) pipe(s, [x, 0.52, -2.0], [x, 0.52, -2.34], 0.06);
      slab(s, DARK, 0.6, 0.012, 0.36, 0, 0.735, 1.5, [0.2, 0, 0]);
    },
  },
  // Carrito de los sesenta: diminuto, de tracción adelante, con más faros que capó.
  grillo: {
    ends: PAINT, lip: false, tire: 0.2, arch: 1.24, tail: { y: 1.3, z: -1.24, w: 1.04 },
    rows: [[-1, 0.58, 0.74, 0.68, 0.38], [-0.95, 0.67, 0.84, 0.77, 0.29], [-0.7, 0.72, 0.88, 0.81, 0.22], [-0.3, 0.72, 0.87, 0.8, 0.2], [0.1, 0.71, 0.86, 0.79, 0.2], [0.4, 0.71, 0.84, 0.78, 0.2], [0.72, 0.71, 0.8, 0.74, 0.2], [0.9, 0.69, 0.74, 0.68, 0.21], [0.97, 0.64, 0.68, 0.62, 0.23], [1, 0.58, 0.62, 0.57, 0.28]],
    cabin: { back: -1.5, front: 0.6, rearTop: -1.2, frontTop: 0.26, roof: 1.31, belt: 0.85, wide: 0.67, top: 0.585 }, roof: PAINT2,
    extra: (s, d, spec) => {
      flare(s, spec, d, d.zf, 0.055, 0.05, 2, TRIM); flare(s, spec, d, d.zr, 0.055, 0.05, 2, TRIM);
      wipers(s, CAB('grillo'));
      s.both((k) => {
        lamp(s, k * 0.52, 0.62, 1.555, 0.105, WHITE); s.use(YELLOW).with({ r: [Math.PI / 2, 0, 0], t: [k * 0.52, 0.45, 1.585] }, () => s.lathe([[0.036, -0.02], [0.034, 0.01], [0.001, 0.016]], 12));
        s.use(CHROME).tube([k * 0.68, 0.86, 0.66], [k * 0.76, 0.95, 0.64], 0.01, 0.01, 6).with({ t: [k * 0.77, 0.97, 0.64], r: [Math.PI / 2, 0, 0] }, () => s.lathe([[0.001, -0.04], [0.045, -0.024], [0.058, 0.012], [0.001, 0.016]], 14));
        slab(s, RED, 0.09, 0.2, 0.03, k * 0.56, 0.6, -1.59); slab(s, YELLOW, 0.085, 0.06, 0.034, k * 0.56, 0.68, -1.592);
        slab(s, CHROME, 0.05, 0.16, 0.05, k * 0.3, 0.36, 1.64); slab(s, CHROME, 0.05, 0.14, 0.05, k * 0.34, 0.38, -1.64); slab(s, TRIM, 0.04, 0.08, 1.2, k * 0.71, 0.23, 0);
        slab(s, FLAP, 0.045, 0.012, 0.3, k * 0.3, 0.755, 1.36, [0.24, 0, 0]);
      });
      // Bigote cromado, parrilla de lamas, paragolpes y cuatro exploradoras.
      grille(s, 0.66, 0.19, 0.54, 1.585, 6, CHROME); slab(s, CHROME, 0.74, 0.035, 0.05, 0, 0.655, 1.59); slab(s, CHROME, 1.3, 0.07, 0.07, 0, 0.335, 1.61); slab(s, CHROME, 1.26, 0.07, 0.07, 0, 0.36, -1.61);
      s.use(STEEL).tube([-0.46, 0.4, 1.66], [0.46, 0.4, 1.66], 0.016, 0.016, 6); for (const x of [-0.36, -0.12, 0.12, 0.36]) lamp(s, x, 0.52, 1.7, 0.1, YELLOW);
      slab(s, STEEL, 0.8, 0.02, 0.4, 0, 0.23, 1.46, [0.34, 0, 0]);
      rack(s, 0.94, 1.42, -1.1, 0.16); spare(s, 0, 1.5, -0.7, 0.27, 0.17, 0);
      slab(s, PAINT, 0.4, 0.13, 0.02, 0, 0.55, -1.6); pipe(s, [0.1, 0.27, -1.4], [0.1, 0.27, -1.68], 0.032); pipe(s, [-0.1, 0.27, -1.4], [-0.1, 0.27, -1.68], 0.032);
      s.use(TRIM).tube([0.44, 1.32, 0.2], [0.5, 1.8, 0.02], 0.006, 0.003, 4); hook(s, 0.42, 0.24, 1.66); flaps(s, d, 0.2, 0.22);
    },
  },
  // Sedán de los noventa: tres volúmenes, toma enorme en el capó, faros de niebla redondos y alerón alto.
  lince: {
    ends: PAINT, lip: false, tire: 0.26, tail: { y: 1.02, z: -1.98, w: 1.5 },
    rows: [[-1, 0.7, 0.88, 0.8, 0.38], [-0.96, 0.79, 0.99, 0.88, 0.28], [-0.78, 0.84, 1.03, 0.92, 0.22], [-0.5, 0.84, 1.01, 0.9, 0.2], [0, 0.82, 0.96, 0.86, 0.19], [0.35, 0.82, 0.94, 0.83, 0.19], [0.65, 0.84, 0.88, 0.79, 0.19], [0.88, 0.82, 0.78, 0.7, 0.18], [0.97, 0.76, 0.69, 0.62, 0.17], [1, 0.68, 0.6, 0.55, 0.2]],
    cabin: { back: -1.46, front: 0.86, rearTop: -0.94, frontTop: 0.14, roof: 1.4, belt: 0.97, wide: 0.77, top: 0.6 },
    extra: (s, d, spec) => {
      flare(s, spec, d, d.zf, 0.08, 0.09, 2.6); flare(s, spec, d, d.zr, 0.09, 0.1, 2.6);
      mirrors(s, 0.79, 1.04, 0.64); wipers(s, CAB('lince'));
      // Toma del capó, rejillas a los lados y toma del techo.
      s.use(PAINT).with({ t: [0, 1.0, 1.12] }, () => s.box(0.66, 0.13, 0.56, 0, 0, 0, [0.86, 0.62])); slab(s, DARK, 0.55, 0.075, 0.02, 0, 0.99, 1.39);
      s.use(PAINT).with({ t: [0, 1.49, -0.06] }, () => s.box(0.3, 0.08, 0.28, 0, 0, 0, [0.84, 0.6])); slab(s, DARK, 0.24, 0.045, 0.02, 0, 1.488, 0.07);
      s.both((k) => {
        for (let i = 0; i < 4; i++) slab(s, DARK, 0.2, 0.012, 0.03, k * 0.52, 0.935 - i * 0.012, 1.0 + i * 0.075, [0.4, 0, 0]);
        block(s, k * 0.56, 0.62, 2.1, 0.36, 0.13, WHITE, k * 0.16, -0.14); slab(s, YELLOW, 0.09, 0.11, 0.03, k * 0.79, 0.62, 2.02, [0, k * 0.5, 0]);
        // Niebla grande y redonda en la defensa.
        s.use(DARK).with({ t: [k * 0.52, 0.36, 2.16] }, () => s.box(0.3, 0.24, 0.06)); lamp(s, k * 0.52, 0.36, 2.21, 0.105, YELLOW);
        block(s, k * 0.58, 0.84, -2.16, 0.36, 0.13, RED, k * 0.08); slab(s, PAINT, 0.09, 0.09, 1.4, k * 0.82, 0.25, 0);
        for (const y of [0.26, 0.4]) slab(s, PAINT2, 0.16, 0.013, 0.16, k * 0.82, y, 1.98, [0.24, k * 0.3, 0]);
      });
      grille(s, 0.62, 0.1, 0.61, 2.17, 3); slab(s, PAINT, 1.58, 0.14, 0.12, 0, 0.5, 2.13); grille(s, 0.6, 0.18, 0.34, 2.18, 5); slab(s, PAINT, 1.6, 0.07, 0.14, 0, 0.23, 2.12); slab(s, TRIM, 1.72, 0.02, 0.3, 0, 0.17, 2.1);
      slab(s, PAINT, 1.54, 0.2, 0.12, 0, 0.5, -2.14); slab(s, TRIM, 1.2, 0.14, 0.06, 0, 0.34, -2.12); slab(s, DARK, 0.5, 0.14, 0.02, 0, 0.7, -2.185); pipe(s, [0.5, 0.31, -1.9], [0.5, 0.31, -2.28], 0.065);
      s.use(TRIM).tube([0.24, 1.44, -0.86], [0.28, 1.86, -1.08], 0.007, 0.003, 4); hook(s, 0.26, 0.24, 2.22); hook(s, -0.5, 0.36, -2.22); flaps(s, d, 0.26, 0.3);
    },
  },
  // Campero cuadrado de los raid viejos: corto, alto y cargado de todo lo que se puede dañar.
  tapir: {
    arch: 1.2, tire: 0.31, lip: false,
    rows: [[-1, 0.83, 1.13, 1.08, 0.52], [-0.96, 0.87, 1.17, 1.12, 0.48], [-0.5, 0.88, 1.18, 1.12, 0.46], [0, 0.88, 1.18, 1.12, 0.46], [0.36, 0.88, 1.17, 1.11, 0.46], [0.8, 0.87, 1.14, 1.08, 0.47], [0.95, 0.86, 1.1, 1.04, 0.49], [1, 0.82, 1.04, 1.0, 0.54]],
    cabin: { back: -1.98, front: 0.76, rearTop: -1.9, frontTop: 0.5, roof: 1.9, belt: 1.16, wide: 0.855, top: 0.78 }, roof: PAINT2,
    extra: (s, d, spec) => {
      flare(s, spec, d, d.zf, 0.1, 0.07, 4, TRIM); flare(s, spec, d, d.zr, 0.1, 0.07, 4, TRIM);
      mirrors(s, 0.87, 1.3, 0.66, 1.15); wipers(s, CAB('tapir'));
      s.both((k) => {
        lamp(s, k * 0.6, 0.86, 2.02, 0.115, WHITE); slab(s, YELLOW, 0.08, 0.08, 0.05, k * 0.79, 1.06, 1.94); slab(s, YELLOW, 0.05, 0.05, 0.05, k * 0.6, 0.69, 2.04);
        slab(s, RED, 0.09, 0.24, 0.04, k * 0.77, 0.9, -2.05); slab(s, YELLOW, 0.085, 0.07, 0.044, k * 0.77, 1.0, -2.052);
        slab(s, STEEL, 0.16, 0.05, 1.24, k * 0.94, 0.45, 0); for (const z of [-0.5, 0.5]) s.use(STEEL).tube([k * 0.8, 0.52, z], [k * 0.94, 0.45, z], 0.02, 0.02, 5);
        // Bisagras a la vista, manijas y correas del capó.
        for (const y of [0.72, 1.0]) slab(s, TRIM, 0.03, 0.06, 0.08, k * 0.89, y, 0.6); slab(s, TRIM, 0.05, 0.014, 0.22, k * 0.5, 1.19, 1.9, [0.1, 0, 0]);
        s.use(STEEL).tube([k * 0.44, 0.5, 2.04], [k * 0.44, 0.56, 2.26], 0.036, 0.036, 8).tube([k * 0.44, 0.56, 2.26], [k * 0.44, 1.12, 2.22], 0.036, 0.036, 8).tube([k * 0.44, 0.74, 2.26], [k * 0.8, 0.74, 2.12], 0.032, 0.032, 8);
      });
      s.use(STEEL).tube([-0.44, 1.12, 2.22], [0.44, 1.12, 2.22], 0.036, 0.036, 8).tube([-0.44, 0.74, 2.26], [0.44, 0.74, 2.26], 0.036, 0.036, 8); for (const x of [-0.24, 0.24]) lamp(s, x, 1.24, 2.2, 0.115, YELLOW);
      grille(s, 0.84, 0.3, 0.88, 2.045, 8, PAINT, true); slab(s, TRIM, 1.7, 0.16, 0.14, 0, 0.58, 2.06); slab(s, STEEL, 1.1, 0.025, 0.5, 0, 0.44, 1.94, [0.44, 0, 0]);
      // Tubo para vadear ríos y escalera de atrás.
      s.use(TRIM).tube([-0.9, 1.02, 1.16], [-0.93, 1.2, 0.86], 0.042, 0.042, 8).tube([-0.93, 1.2, 0.86], [-0.86, 1.98, 0.56], 0.042, 0.042, 8); slab(s, TRIM, 0.12, 0.14, 0.12, -0.855, 2.04, 0.56);
      s.use(STEEL).tube([-0.66, 0.62, -2.1], [-0.62, 1.98, -2.0], 0.016, 0.016, 6).tube([-0.4, 0.62, -2.1], [-0.38, 1.98, -2.0], 0.016, 0.016, 6); for (let i = 0; i < 5; i++) s.use(STEEL).tube([-0.655 + i * 0.006, 0.78 + i * 0.25, -2.09 + i * 0.018], [-0.395 + i * 0.003, 0.78 + i * 0.25, -2.09 + i * 0.018], 0.013, 0.013, 5);
      // Techo: parrilla con repuestos, bidones y planchas para la arena; repuesto en la puerta de atrás.
      rack(s, 1.4, 2.02, -1.78, 0.42); spare(s, 0.24, 2.12, -1.24, 0.41, 0.26, 0); spare(s, 0.24, 2.12, -0.42, 0.41, 0.26, 0);
      for (const z of [-1.45, -1.05]) s.use(FLAP).with({ t: [-0.46, 2.18, z] }, () => s.box(0.18, 0.3, 0.32, 0, 0, 0, [0.9, 0.94])); s.use(STEEL).with({ t: [-0.46, 2.12, -0.36], r: [0, 0, 0.08] }, () => s.box(0.2, 0.05, 0.86));
      for (const x of [-0.54, -0.18, 0.18, 0.54]) lamp(s, x, 2.14, 0.48, 0.12, YELLOW);
      s.with({ r: [Math.PI / 2, 0, 0], t: [0.24, 0.98, -2.16] }, () => spare(s, 0, 0, 0, 0.4, 0.24, 0));
      slab(s, TRIM, 1.72, 0.14, 0.12, 0, 0.56, -2.08); pipe(s, [0.86, 0.5, -0.5], [1.0, 0.44, -0.74], 0.045); flaps(s, d, 0.32, 0.36, RUBBER);
    },
  },
  // Todoterreno levantado: llantas más altas que el capó de un compacto, ejes a la vista y dos colmillos en la defensa.
  mamut: {
    arch: 1.14, tire: 0.5, lip: false, tail: { y: 1.62, z: -1.98, w: 1.6 },
    rows: [[-1, 0.84, 1.48, 1.4, 1.04], [-0.95, 0.9, 1.55, 1.46, 0.94], [-0.5, 0.92, 1.58, 1.49, 0.86], [0, 0.92, 1.6, 1.5, 0.84], [0.3, 0.92, 1.6, 1.5, 0.84], [0.7, 0.9, 1.56, 1.45, 0.88], [0.93, 0.85, 1.47, 1.37, 0.98], [1, 0.76, 1.36, 1.27, 1.06]],
    cabin: { back: -0.82, front: 0.82, rearTop: -0.7, frontTop: 0.2, roof: 2.3, belt: 1.57, wide: 0.86, top: 0.71 },
    extra: (s, d, spec) => {
      flare(s, spec, d, d.zf, 0.24, 0.09, 3.2, TRIM); flare(s, spec, d, d.zr, 0.24, 0.09, 3.2, TRIM);
      mirrors(s, 0.88, 1.74, 0.56, 1.3); wipers(s, CAB('mamut'));
      // Ejes rígidos con su bola, barras y amortiguadores largos.
      for (const c of [d.zf, d.zr]) {
        s.use(STEEL).tube([-0.8, spec.wheel, c], [0.8, spec.wheel, c], 0.075, 0.075, 10).with({ t: [0.16, spec.wheel, c] }, () => s.blob(0.2, 8, 12));
        s.both((k) => {
          s.use(STEEL).tube([k * 0.5, spec.wheel - 0.06, c], [k * 0.5, 0.86, c > 0 ? 0.55 : -0.55], 0.036, 0.036, 7);
          coil(s, [k * 0.56, 1.3, c - 0.16], [k * 0.66, 0.66, c - 0.06], 0.085); coil(s, [k * 0.56, 1.3, c + 0.18], [k * 0.66, 0.66, c + 0.07], 0.06, { color: hex('#f2b01e'), rough: 0.45 });
        });
      }
      s.both((k) => {
        lamp(s, k * 0.57, 1.22, 2.34, 0.135, WHITE); slab(s, YELLOW, 0.2, 0.05, 0.04, k * 0.57, 1.05, 2.33);
        // Colmillos: salen de la defensa, bajan y vuelven a subir.
        const tusk: [V3, number][] = [[[k * 0.5, 0.98, 2.26], 0.09], [[k * 0.58, 0.84, 2.42], 0.085], [[k * 0.64, 0.76, 2.58], 0.075], [[k * 0.67, 0.77, 2.74], 0.063], [[k * 0.65, 0.88, 2.87], 0.048], [[k * 0.59, 1.04, 2.93], 0.031], [[k * 0.52, 1.18, 2.92], 0.01]];
        for (let i = 1; i < tusk.length; i++) s.use(IVORY).tube(tusk[i - 1]![0], tusk[i]![0], tusk[i - 1]![1], tusk[i]![1], 10);
        for (const i of [0, 1]) s.use(STEEL).tube([tusk[i]![0][0], tusk[i]![0][1], tusk[i]![0][2] + 0.02], [tusk[i]![0][0] + k * 0.02, tusk[i]![0][1] - 0.02, tusk[i]![0][2] + 0.06], 0.1, 0.1, 10);
        // Estribo de tubo, chimenea detrás de la cabina y luces de atrás.
        s.use(STEEL).tube([k * 0.98, 0.8, 0.72], [k * 0.98, 0.8, -0.72], 0.046, 0.046, 8); for (const z of [-0.6, 0, 0.6]) s.use(STEEL).tube([k * 0.98, 0.8, z], [k * 0.8, 0.92, z], 0.03, 0.03, 6);
        pipe(s, [k * 0.72, 1.5, -1.0], [k * 0.72, 2.46, -1.04], 0.062); s.use(TRIM).tube([k * 0.72, 1.7, -1.008], [k * 0.72, 2.2, -1.03], 0.08, 0.08, 10);
        block(s, k * 0.7, 1.26, -2.32, 0.2, 0.2, RED);
        // Barra antivuelco del platón y ganchos.
        s.use(PAINT2).tube([k * 0.62, 1.56, -0.98], [k * 0.58, 2.24, -1.0], 0.045, 0.045, 8).tube([k * 0.58, 2.24, -1.0], [k * 0.76, 1.54, -2.0], 0.04, 0.04, 8);
        hook(s, k * 0.24, 0.96, 2.42); slab(s, FLAP, 0.05, 0.014, 0.3, k * 0.46, 1.54, 1.9, [0.14, 0, 0]);
      });
      s.use(PAINT2).tube([-0.58, 2.24, -1.0], [0.58, 2.24, -1.0], 0.045, 0.045, 8);
      // Frente: parrilla parada, defensa de acero con malacate y placa de abajo.
      grille(s, 0.82, 0.28, 1.2, 2.3, 9, PAINT, true); slab(s, TRIM, 1.5, 0.18, 0.2, 0, 0.98, 2.24); s.use(STEEL).with({ r: [0, 0, Math.PI / 2], t: [0, 1.0, 2.36] }, () => s.lathe([[0.001, -0.17], [0.09, -0.17], [0.09, -0.14], [0.055, -0.13], [0.055, 0.13], [0.09, 0.14], [0.09, 0.17], [0.001, 0.17]], 12));
      slab(s, STEEL, 1.1, 0.03, 0.5, 0, 0.88, 2.08, [0.5, 0, 0]);
      // Toma del capó, tubo para vadear, barra de faros y antenas.
      s.use(PAINT).with({ t: [0, 1.66, 1.36] }, () => s.box(0.56, 0.13, 0.62, 0, 0, 0, [0.84, 0.66])); slab(s, DARK, 0.46, 0.08, 0.02, 0, 1.655, 1.655);
      s.use(TRIM).tube([-0.93, 1.42, 1.0], [-0.92, 1.62, 0.84], 0.048, 0.048, 8).tube([-0.92, 1.62, 0.84], [-0.8, 2.36, 0.3], 0.048, 0.048, 8); slab(s, TRIM, 0.13, 0.15, 0.14, -0.795, 2.43, 0.31);
      s.use(TRIM).tube([-0.72, 2.4, 0.16], [0.72, 2.4, 0.16], 0.03, 0.03, 7); for (const x of [-0.58, -0.29, 0, 0.29, 0.58]) lamp(s, x, 2.5, 0.2, 0.125, YELLOW);
      for (const x of [-0.6, 0.6]) s.use(TRIM).tube([x, 2.3, -0.62], [x * 1.05, 3.0, -0.84], 0.008, 0.003, 4);
      // Repuesto del mismo tamaño, recostado en el platón.
      spare(s, 0, 1.86, -1.55, 0.6, 0.42, -0.5); slab(s, TRIM, 1.62, 0.16, 0.14, 0, 1.02, -2.28); slab(s, PAINT, 1.2, 0.24, 0.04, 0, 1.28, -2.3);
      flaps(s, d, 0.5, 0.5, RUBBER);
    },
  },
  // Prototipo del desierto: motor en la mitad, caderas enormes, cabina de burbuja y los repuestos en los costados.
  condor: {
    ends: PAINT, arch: 1.15, tire: 0.38, lip: false, tail: { y: 1.28, z: -2.02, w: 1.74 },
    rows: [[-1, 0.84, 1.1, 1.02, 0.74], [-0.94, 0.96, 1.24, 1.15, 0.6], [-0.65, 0.99, 1.31, 1.2, 0.47], [-0.3, 0.86, 1.24, 1.06, 0.42], [0, 0.82, 1.16, 1.0, 0.42], [0.3, 0.86, 1.13, 1.02, 0.43], [0.62, 0.98, 1.12, 1.13, 0.46], [0.84, 0.95, 0.98, 1.02, 0.52], [0.95, 0.85, 0.85, 0.85, 0.6], [1, 0.7, 0.77, 0.74, 0.66]],
    cabin: { back: -1.7, front: 1.06, rearTop: -0.72, frontTop: 0.2, roof: 1.7, belt: 1.13, wide: 0.79, top: 0.57 },
    extra: (s, d, spec) => {
      flare(s, spec, d, d.zf, 0.11, 0.09, 2.3); flare(s, spec, d, d.zr, 0.12, 0.1, 2.3);
      mirrors(s, 0.8, 1.26, 0.78, 1.1); s.use(TRIM).tube([0, 1.16, 1.07], [0.14, 1.54, 0.5], 0.01, 0.007, 5);
      // Toma del techo con su aleta, que alimenta el motor.
      s.use(PAINT).with({ t: [0, 1.82, -0.34] }, () => s.box(0.56, 0.17, 0.86, 0, 0, 0, [0.8, 0.74])); slab(s, DARK, 0.47, 0.11, 0.02, 0, 1.815, 0.08);
      for (const x of [-0.012, 0.012]) { const p: V3[] = [[x, 1.86, -0.6], [x, 1.88, -0.8], [x, 1.62, -1.96], [x, 1.26, -1.98], [x, 1.64, -0.95]]; s.use(PAINT2).face(...(x > 0 ? p : [...p].reverse())); }
      s.both((k) => {
        // Mirada: tres láminas de luz inclinadas y el foco bajo.
        for (let i = 0; i < 3; i++) slab(s, WHITE, 0.24 - i * 0.05, 0.028, 0.02, k * (0.66 + i * 0.018), 0.86 - i * 0.055, 2.2 + i * 0.012, [0, k * 0.34, k * 0.12]);
        s.use(DARK).with({ t: [k * 0.66, 0.81, 2.16], r: [0, k * 0.34, 0] }, () => s.box(0.32, 0.24, 0.06)); pod(s, k * 0.3, 0.98, 1.98, 0.085, YELLOW);
        // Repuesto parado en el costado, delante de la rueda de atrás.
        s.use(DARK).with({ t: [k * 0.8, 0.84, -0.42] }, () => s.box(0.14, 0.72, 0.86)); s.with({ r: [0, 0, -k * Math.PI / 2], t: [k * 0.86, 0.85, -0.42] }, () => spare(s, 0, 0, 0, 0.385, 0.2, 0));
        slab(s, STEEL, 0.1, 0.08, 1.7, k * 0.88, 0.42, 0.02); slab(s, DARK, 0.03, 0.18, 0.2, k * 0.87, 1.0, 0.36); for (let i = 0; i < 3; i++) slab(s, PAINT2, 0.04, 0.016, 0.2, k * 0.88, 0.95 + i * 0.05, 0.36, [0, 0, k * -0.4]);
        // Rejillas sobre las llantas y luces de atrás paradas.
        for (let i = 0; i < 5; i++) slab(s, DARK, 0.24, 0.014, 0.036, k * 0.74, 1.142 - i * 0.003, 1.28 + i * 0.07, [0.3, 0, 0]);
        slab(s, RED, 0.05, 0.3, 0.02, k * 0.84, 1.0, -2.3); slab(s, RED, 0.2, 0.045, 0.02, k * 0.73, 1.13, -2.28); hook(s, k * 0.36, 0.64, 2.34); hook(s, k * 0.5, 0.7, -2.36);
        pipe(s, [k * 0.16, 1.02, -2.0], [k * 0.16, 1.06, -2.38], 0.062);
      });
      // Pico, boca, protector y cola abierta con malla.
      s.use(PAINT2).with({ t: [0, 0.87, 2.16], r: [0.34, 0, 0] }, () => s.box(0.3, 0.1, 0.4, 0, 0, 0, [0.6, 0.7]));
      grille(s, 0.86, 0.13, 0.71, 2.3, 4); slab(s, TRIM, 1.62, 0.08, 0.14, 0, 0.61, 2.2); slab(s, STEEL, 1.2, 0.025, 0.6, 0, 0.5, 2.06, [0.46, 0, 0]);
      slab(s, DARK, 1.36, 0.34, 0.03, 0, 0.94, -2.29); for (let i = 0; i < 6; i++) slab(s, STEEL, 1.3, 0.01, 0.02, 0, 0.8 + i * 0.056, -2.31); slab(s, TRIM, 1.66, 0.1, 0.12, 0, 0.7, -2.26); slab(s, STEEL, 1.1, 0.02, 0.5, 0, 0.58, -2.12, [-0.5, 0, 0]);
      for (let i = 0; i < 6; i++) slab(s, TRIM, 0.96 - i * 0.02, 0.018, 0.09, 0, 1.63 - i * 0.075, -0.88 - i * 0.13, [-0.3, 0, 0]);
      for (const x of [-0.44, 0.44]) s.use(TRIM).tube([x, 1.72, -0.6], [x * 1.05, 2.3, -0.8], 0.007, 0.003, 4);
      flaps(s, d, 0.38, 0.32, RUBBER);
    },
  },
  // Cuña de los ochenta con el motor en la mitad: faros que se levantan, persiana en el vidrio de atrás y alerón ancho.
  zorro: {
    ends: PAINT, lip: false, tire: 0.27, tail: { y: 0.92, z: -1.78, w: 1.62 },
    rows: [[-1, 0.8, 0.84, 0.8, 0.42], [-0.95, 0.87, 0.92, 0.86, 0.3], [-0.62, 0.9, 0.94, 0.88, 0.2], [-0.3, 0.86, 0.89, 0.8, 0.17], [0, 0.82, 0.82, 0.74, 0.16], [0.3, 0.82, 0.77, 0.73, 0.16], [0.62, 0.86, 0.68, 0.77, 0.16], [0.82, 0.83, 0.56, 0.62, 0.16], [0.96, 0.77, 0.43, 0.46, 0.16], [1, 0.7, 0.37, 0.4, 0.19]],
    cabin: { back: -1.36, front: 0.84, rearTop: -0.56, frontTop: 0.0, roof: 1.16, belt: 0.83, wide: 0.75, top: 0.53 },
    extra: (s, d, spec) => {
      flare(s, spec, d, d.zf, 0.07, 0.07, 4); flare(s, spec, d, d.zr, 0.1, 0.09, 4);
      mirrors(s, 0.77, 0.9, 0.52); s.use(TRIM).tube([0.05, 0.85, 0.86], [-0.3, 1.06, 0.32], 0.008, 0.006, 5);
      s.both((k) => {
        // Faros levantados, con su tapa.
        s.use(PAINT).with({ t: [k * 0.54, 0.665, 1.42], r: [-0.06, 0, 0] }, () => s.box(0.34, 0.14, 0.26, 0, 0, 0, [0.96, 0.8])); block(s, k * 0.54, 0.67, 1.555, 0.28, 0.1, WHITE); slab(s, YELLOW, 0.16, 0.05, 0.02, k * 0.66, 0.33, 1.94, [0, k * 0.4, 0]);
        // Agallas de la cadera y toma del motor.
        s.use(DARK).box(0.03, 0.26, 0.44, k * 0.885, 0.6, -0.5); for (let i = 0; i < 5; i++) slab(s, PAINT, 0.05, 0.022, 0.46, k * 0.9, 0.5 + i * 0.05, -0.5, [0, 0, k * -0.4]);
        s.use(PAINT).with({ t: [k * 0.74, 0.98, -0.86], r: [0.08, 0, 0] }, () => s.box(0.13, 0.2, 0.5, 0, 0, 0, [0.7, 0.8])); slab(s, DARK, 0.1, 0.15, 0.02, k * 0.74, 0.98, -0.6);
        slab(s, PAINT2, 0.05, 0.1, 1.5, k * 0.84, 0.22, 0.02);
        // Dos luces redondas por lado, en una cola negra de lado a lado.
        for (const x of [0.46, 0.68]) lamp(s, k * x, 0.7, -2.0, 0.085, RED, -1);
        pipe(s, [k * 0.07, 0.34, -1.7], [k * 0.07, 0.34, -2.1], 0.05); slab(s, TRIM, 0.018, 0.2, 0.4, k * 0.34, 0.26, -1.86, [0.14, 0, 0]);
      });
      // Nariz: seis exploradoras en fila, labio hondo y salida de aire en el capó.
      s.use(TRIM).with({ t: [0, 0.545, 1.8] }, () => s.box(1.28, 0.17, 0.16, 0, 0, 0, [0.97, 0.6])); for (const x of [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5]) lamp(s, x, 0.55, 1.89, 0.088, YELLOW);
      slab(s, DARK, 1.0, 0.11, 0.03, 0, 0.27, 1.97); slab(s, TRIM, 1.72, 0.022, 0.32, 0, 0.15, 1.9); slab(s, DARK, 0.66, 0.012, 0.26, 0, 0.695, 1.14, [0.18, 0, 0]); for (let i = 0; i < 3; i++) slab(s, TRIM, 0.64, 0.016, 0.05, 0, 0.72 - i * 0.012, 1.06 + i * 0.08, [0.6, 0, 0]);
      slab(s, TRIM, 1.56, 0.26, 0.04, 0, 0.7, -1.965); for (let i = 0; i < 4; i++) slab(s, DARK, 0.56, 0.02, 0.03, 0, 0.61 + i * 0.05, -1.99); slab(s, PAINT, 1.62, 0.15, 0.12, 0, 0.47, -1.94); slab(s, TRIM, 1.4, 0.03, 0.42, 0, 0.28, -1.84, [0.2, 0, 0]);
      // Persiana del vidrio de atrás.
      for (let i = 0; i < 7; i++) slab(s, TRIM, 1.0 + i * 0.045, 0.018, 0.13, 0, 1.155 - i * 0.045, -0.64 - i * 0.115, [-0.14, 0, 0]);
      s.use(PAINT).with({ t: [0, 1.225, -0.26] }, () => s.box(0.34, 0.08, 0.34, 0, 0, 0, [0.8, 0.6])); slab(s, DARK, 0.27, 0.045, 0.02, 0, 1.222, -0.1);
      s.use(TRIM).tube([0.24, 1.2, -0.44], [0.27, 1.62, -0.66], 0.007, 0.003, 4); hook(s, 0.46, 0.24, 2.0); hook(s, -0.5, 0.38, -2.04); flaps(s, d, 0.26, 0.24);
    },
  },
  // Arenero de dos puestos: jaula, puertas de plástico filudas, brazos larguísimos y una cresta en el techo.
  iguana: {
    arch: 0.01, tire: 0.3, lip: false,
    rows: [[-1, 0.3, 0.8, 0.7, 0.5], [-0.78, 0.44, 0.92, 0.8, 0.42], [-0.45, 0.56, 0.72, 0.66, 0.36], [0, 0.6, 0.62, 0.56, 0.35], [0.36, 0.56, 0.84, 0.72, 0.37], [0.62, 0.48, 0.94, 0.78, 0.42], [0.86, 0.38, 0.82, 0.66, 0.47], [1, 0.24, 0.62, 0.56, 0.52]],
    extra: (s, d) => {
      const T = 0.03;
      s.both((k) => {
        const p: V3[] = [[k * 0.46, 0.9, 0.98], [k * 0.56, 1.0, 0.62], [k * 0.53, 1.6, 0.14], [k * 0.53, 1.64, -0.66], [k * 0.46, 1.02, -1.34]];
        s.use(PAINT2); for (let i = 1; i < p.length; i++) s.tube(p[i - 1]!, p[i]!, T, T, 8);
        s.tube([k * 0.53, 1.64, -0.66], [k * 0.66, 0.52, -0.74], T, T, 8).tube([k * 0.56, 1.0, 0.62], [k * 0.68, 0.5, 0.5], T, T, 8).tube([k * 0.68, 0.46, 0.5], [k * 0.68, 0.46, -0.74], T, T, 8);
        // Brazos y amortiguadores.
        for (const [c, z] of [[d.zf, 1.0], [d.zr, -0.92]] as const) {
          s.use(STEEL).tube([k * 0.34, 0.5, z], [k * d.hx * 0.88, 0.42, c], 0.028, 0.028, 6).tube([k * 0.3, 0.5, c + (c > 0 ? 0.24 : -0.24)], [k * d.hx * 0.88, 0.42, c], 0.028, 0.028, 6).tube([k * 0.34, 0.64, z], [k * d.hx * 0.86, 0.52, c], 0.022, 0.022, 6);
          coil(s, [k * 0.44, 1.02, c * 0.86], [k * d.hx * 0.74, 0.47, c]);
        }
        // Puerta en dos planos, guardabarros y espejo.
        s.use(PAINT).face([k * 0.7, 0.5, 0.44], [k * 0.7, 0.5, -0.66], [k * 0.72, 0.84, -0.7], [k * 0.7, 0.98, -0.1], [k * 0.66, 0.92, 0.5]).face([k * 0.66, 0.92, 0.5], [k * 0.7, 0.98, -0.1], [k * 0.72, 0.84, -0.7], [k * 0.7, 0.5, -0.66], [k * 0.7, 0.5, 0.44]);
        slab(s, TRIM, 0.03, 0.1, 0.7, k * 0.715, 0.62, -0.12); slab(s, PAINT2, 0.035, 0.05, 0.86, k * 0.72, 0.5, -0.1);
        for (const [c, x] of [[d.zf, 0.88], [d.zr, 0.88]] as const) { const rows: V3[][] = []; for (let i = 0; i <= 8; i++) { const a = 0.35 + (i / 8) * 2.1, y = 0.43 + Math.sin(a) * 0.5, z = c + Math.cos(a) * 0.5; rows.push([[k * (x - 0.2), y + 0.02, z], [k * x, y + 0.035, z], [k * (x + 0.16), y - 0.03, z]]); } s.use(PAINT).loft(rows).loft(rows.map((r) => [...r].reverse())); }
        // Ojos rasgados, luz de niebla y luces de atrás.
        s.use(DARK).with({ t: [k * 0.3, 0.75, 1.62], r: [-0.3, k * 0.42, k * 0.3] }, () => s.box(0.3, 0.12, 0.06)); s.use(WHITE).with({ t: [k * 0.305, 0.75, 1.655], r: [-0.3, k * 0.42, k * 0.3] }, () => s.box(0.24, 0.045, 0.02)); lamp(s, k * 0.17, 0.58, 1.77, 0.06, YELLOW);
        block(s, k * 0.36, 0.94, -1.64, 0.18, 0.07, RED, k * 0.2);
        slab(s, TRIM, 0.13, 0.09, 0.03, k * 0.76, 1.16, 0.52, [0, k * 0.2, 0]); s.use(TRIM).tube([k * 0.57, 1.08, 0.56], [k * 0.72, 1.15, 0.53], 0.01, 0.01, 5);
        // Papada de plástico a cada lado de la nariz.
        s.use(PAINT).with({ t: [k * 0.4, 0.9, 1.12], r: [0.24, 0, k * -0.24] }, () => s.box(0.2, 0.09, 0.74, 0, 0, 0, [0.7, 0.8]));
      });
      s.use(PAINT2); for (const [z, y, x] of [[0.14, 1.6, 0.53], [-0.66, 1.64, 0.53], [-1.34, 1.02, 0.46], [0.62, 1.0, 0.56]] as const) s.tube([-x, y, z], [x, y, z], T, T, 8);
      s.tube([-0.53, 1.62, -0.66], [0.46, 1.02, -1.34], T * 0.8, T * 0.8, 7).tube([0.53, 1.62, -0.66], [-0.46, 1.02, -1.34], T * 0.8, T * 0.8, 7);
      // Techo con cresta, barra de luz y defensa.
      s.use(PAINT).with({ t: [0, 1.67, -0.27] }, () => s.box(1.14, 0.045, 0.98, 0, 0, 0, [0.92, 0.94]));
      for (let i = 0; i < 8; i++) { const z = 0.1 - i * 0.115, h = 0.07 + Math.sin(((i + 1) / 9) * Math.PI) * 0.09; for (const x of [-0.012, 0.012]) { const q: V3[] = [[x, 1.69, z + 0.05], [x, 1.69 + h, z - 0.07], [x, 1.69, z - 0.055]]; s.use(PAINT2).face(...(x < 0 ? q : [...q].reverse())); } }
      bar(s, 0.82, 1.62, 0.22); grille(s, 0.4, 0.13, 0.64, 1.735, 4); s.use(STEEL).tube([-0.3, 0.52, 1.82], [0.3, 0.52, 1.82], 0.028, 0.028, 7); s.both((k) => s.use(STEEL).tube([k * 0.3, 0.52, 1.82], [k * 0.34, 0.72, 1.6], 0.026, 0.026, 7)); slab(s, STEEL, 0.56, 0.02, 0.4, 0, 0.45, 1.6, [0.4, 0, 0]);
      // Motor, escape alto y repuesto parado atrás.
      slab(s, STEEL, 0.5, 0.28, 0.4, 0, 0.98, -1.12); for (let i = 0; i < 5; i++) slab(s, CHROME, 0.52, 0.014, 0.42, 0, 0.9 + i * 0.045, -1.12); pipe(s, [0.24, 0.98, -1.3], [0.24, 1.08, -1.78], 0.055);
      s.with({ r: [Math.PI / 2 - 0.3, 0, 0], t: [-0.02, 1.32, -1.22] }, () => spare(s, 0, 0, 0, 0.36, 0.22, 0));
      if (!d.open) for (const x of [-0.28, 0.28]) { driver(s, x, 0.8, -0.24); slab(s, FLAP, 0.42, 0.66, 0.09, x, 0.94, -0.46, [-0.14, 0, 0]); }
      s.use(TRIM).tube([-0.44, 1.04, -1.34], [-0.5, 2.5, -1.6], 0.008, 0.003, 4); slab(s, FLAP, 0.02, 0.16, 0.3, -0.495, 2.4, -1.72);
    },
  },
  // Furgoneta de reparto: trompa corta, costados de lata con bandas y el techo cargado.
  armadillo: {
    ends: PAINT, lip: false, tire: 0.26, tail: { y: 1.98, z: -1.98, w: 1.4 },
    rows: [[-1, 0.86, 1.14, 1.1, 0.42], [-0.96, 0.89, 1.17, 1.12, 0.34], [-0.5, 0.9, 1.17, 1.12, 0.28], [0, 0.89, 1.17, 1.12, 0.27], [0.45, 0.89, 1.15, 1.08, 0.27], [0.7, 0.89, 1.08, 1.0, 0.27], [0.88, 0.86, 0.97, 0.89, 0.27], [0.97, 0.8, 0.86, 0.79, 0.28], [1, 0.73, 0.79, 0.73, 0.33]],
    cabin: { back: -2.14, front: 1.26, rearTop: -2.08, frontTop: 0.6, roof: 1.98, belt: 1.14, wide: 0.86, top: 0.75 },
    extra: (s, d, spec) => {
      flare(s, spec, d, d.zf, 0.08, 0.09, 3); flare(s, spec, d, d.zr, 0.08, 0.09, 3);
      mirrors(s, 0.89, 1.32, 0.96, 1.35); wipers(s, CAB('armadillo'));
      s.both((k) => {
        // El furgón no lleva vidrio: lata con bandas, como el caparazón.
        s.use(PAINT).with({ t: [k * 0.822, 1.565, -1.4], r: [0, 0, k * 0.13] }, () => s.box(0.03, 0.86, 1.5));
        for (let i = 0; i < 8; i++) s.use(i % 2 ? PAINT2 : TRIM).with({ t: [k * 0.835, 1.565, -0.74 - i * 0.185], r: [0, 0, k * 0.13] }, () => s.box(0.034, 0.84, 0.05, 0, 0, 0, [1, 0.8]));
        slab(s, TRIM, 0.03, 0.03, 1.5, k * 0.905, 1.02, -1.38);
        // Faros con ceja, exploradoras en el capó y luces altas atrás.
        block(s, k * 0.58, 0.67, 2.17, 0.3, 0.17, WHITE, k * 0.12); slab(s, YELLOW, 0.1, 0.16, 0.03, k * 0.8, 0.67, 2.1, [0, k * 0.5, 0]);
        block(s, k * 0.78, 1.3, -2.18, 0.1, 0.34, RED); slab(s, TRIM, 0.07, 0.1, 1.5, k * 0.88, 0.3, 0);
        slab(s, STEEL, 0.03, 0.07, 0.12, k * 0.06, 1.2, -2.21); hook(s, k * 0.4, 0.34, 2.24);
        for (const y of [0.7, 1.7]) slab(s, STEEL, 0.05, 0.06, 0.05, k * 0.82, y, -2.17);
      });
      s.use(TRIM).with({ t: [0, 1.0, 1.98] }, () => s.box(1.24, 0.24, 0.2, 0, 0, 0, [0.96, 0.5])); for (const x of [-0.45, -0.15, 0.15, 0.45]) lamp(s, x, 1.01, 2.07, 0.125, YELLOW);
      grille(s, 0.74, 0.16, 0.66, 2.19, 5); slab(s, PAINT2, 0.8, 0.03, 0.04, 0, 0.77, 2.18); slab(s, PAINT, 1.66, 0.17, 0.13, 0, 0.45, 2.15); grille(s, 0.8, 0.1, 0.44, 2.22, 7, TRIM, true); slab(s, TRIM, 1.76, 0.024, 0.32, 0, 0.27, 2.12); slab(s, STEEL, 1.0, 0.02, 0.5, 0, 0.28, 1.94, [0.3, 0, 0]);
      // Techo: visera, toma, parrilla con repuestos y una canasta.
      slab(s, PAINT2, 1.36, 0.03, 0.26, 0, 2.03, 0.62, [0.2, 0, 0]); s.use(PAINT).with({ t: [0, 2.09, 0.2] }, () => s.box(0.42, 0.11, 0.4, 0, 0, 0, [0.84, 0.6])); slab(s, DARK, 0.35, 0.065, 0.02, 0, 2.085, 0.375);
      rack(s, 1.3, 2.13, -1.72, -0.1); spare(s, 0.26, 2.2, -0.5, 0.35, 0.22, 0); spare(s, 0.26, 2.2, -1.24, 0.35, 0.22, 0); s.use(CANVAS).with({ t: [-0.4, 2.25, -0.9] }, () => s.box(0.34, 0.2, 1.2, 0, 0, 0, [0.9, 0.94])); for (const z of [-1.3, -0.5]) slab(s, FLAP, 0.36, 0.22, 0.04, -0.4, 2.25, z);
      slab(s, TRIM, 0.016, 1.3, 0.02, 0, 1.2, -2.2); slab(s, PAINT, 1.6, 0.18, 0.13, 0, 0.5, -2.16); slab(s, TRIM, 1.4, 0.05, 0.05, 0, 0.5, -2.24); pipe(s, [0.5, 0.3, -1.9], [0.5, 0.3, -2.3], 0.058);
      s.use(TRIM).tube([0.6, 2.0, 0.4], [0.64, 2.6, 0.16], 0.007, 0.003, 4); flaps(s, d, 0.28, 0.32);
    },
  },
};

/** Aro: material, cuántos radios, qué tan anchos y si lleva anillo atornillado que agarra la llanta. */
export const RIMS: Record<string, [Mat3, spokes: number, wide: number, lock?: boolean]> = {
  colibri: [{ color: [0.6, 0.4, 0.13], rough: 0.36, metal: 0.45 }, 8, 0.13], mula: [{ color: [0.05, 0.05, 0.055], rough: 0.4, metal: 0.4 }, 6, 0.2, true], avispa: [{ color: [0.62, 0.62, 0.64], rough: 0.24, metal: 0.55 }, 5, 0.27], sapo: [{ color: [0.6, 0.6, 0.6], rough: 0.42, metal: 0.3 }, 8, 0.12],
  buitre: [{ color: [0.32, 0.33, 0.35], rough: 0.34, metal: 0.6 }, 8, 0.16], toro: [RIM_W, 8, 0.26, true], cometa: [{ color: [0.05, 0.05, 0.055], rough: 0.24, metal: 0.4 }, 10, 0.08],
  grillo: [RIM_W, 8, 0.2], lince: [{ color: [0.66, 0.66, 0.68], rough: 0.3, metal: 0.3 }, 12, 0.09], tapir: [{ color: hex('#d9cfb4'), rough: 0.5 }, 8, 0.24],
  mamut: [{ color: [0.62, 0.62, 0.64], rough: 0.32, metal: 0.5 }, 6, 0.24, true], condor: [{ color: [0.05, 0.05, 0.055], rough: 0.36, metal: 0.4 }, 9, 0.12, true], zorro: [RIM_W, 5, 0.22],
  iguana: [{ color: [0.06, 0.06, 0.065], rough: 0.4, metal: 0.4 }, 7, 0.15, true], armadillo: [RIM_W, 10, 0.13],
};
/** Bocas de escape: por ahí salen el humo y los truenos. Alto desde el piso. */
export const PIPES: Record<string, V3[]> = {
  colibri: [[0.4, 0.3, -2.05], [0.52, 0.3, -2.05]], mula: [[0.36, 0.76, -2.46], [0.5, 0.76, -2.46]], avispa: [[0.09, 0.3, -2.14], [-0.09, 0.3, -2.14]], sapo: [[0.3, 1.3, -1.95], [-0.3, 1.3, -1.95]],
  buitre: [[0.44, 0.34, -2.32], [0.54, 0.34, -2.32]], toro: [[1.04, 2.88, -0.66], [-1.04, 2.88, -0.66]], cometa: [[0.12, 0.52, -2.36], [-0.12, 0.52, -2.36]],
  grillo: [[0.1, 0.27, -1.7], [-0.1, 0.27, -1.7]], lince: [[0.5, 0.31, -2.3]], tapir: [[1.02, 0.43, -0.78]],
  mamut: [[0.72, 2.5, -1.06], [-0.72, 2.5, -1.06]], condor: [[0.16, 1.06, -2.42], [-0.16, 1.06, -2.42]], zorro: [[0.07, 0.34, -2.12], [-0.07, 0.34, -2.12]], iguana: [[0.24, 1.09, -1.82]], armadillo: [[0.5, 0.3, -2.34]],
};
