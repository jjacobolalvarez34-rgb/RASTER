// DAKART: el campamento de la meta, inspirado en los campamentos de asistencia de los rallies del desierto: camiones
// que hacen de pared, toldos con luz para trabajar de noche, un comedor para todos y el podio al fondo de la calle.

import type { What } from '../../../../packages/games/derrape/arrival.ts';
import { COUNTRIES } from '../../../../packages/games/derrape/flags.ts';
import { flag, write } from './camp.ts';
import { person } from './crew.ts';
import type { MeshData, V3 } from './gl.ts';
import { hex, Shape, type Mat3 } from './mesh.ts';
import { checks, plate } from './signs.ts';

const clay = hex('#e4572e'), sun = hex('#f5a623'), pale = hex('#f3ead9'), night = hex('#1a1210');
const steel: Mat3 = { color: [0.4, 0.4, 0.42], rough: 0.35, metal: 1 }, dark: Mat3 = { color: [0.014, 0.014, 0.017], rough: 0.6 }, rubber: Mat3 = { color: [0.02, 0.02, 0.022], rough: 0.9, layer: 'caucho' };
const lit = (color: V3, glow: number): Mat3 => ({ color, glow, layer: 'brillo' }), cloth = (color: V3): Mat3 => ({ color, rough: 0.9 });
/** Los colores de cada equipo de asistencia. */
const TEAMS: [V3, V3][] = [[pale, clay], [hex('#23405c'), sun], [sun, night], [hex('#7a2a20'), pale], [hex('#2f5a4a'), pale], [hex('#c9c2b4'), hex('#23405c')], [clay, night], [hex('#4a4038'), sun]];

/** Arco inflable de la meta, ancho para que quepan dos carros. */
export function goalModel(): MeshData {
  const s = new Shape(), half = 10.5, top = 7.2, bend = 2.4, R = 0.78, path: V3[] = [[-half, -0.6, 0], [-half, 2.4, 0]];
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI * 0.5; path.push([-half + bend - Math.cos(a) * bend, top - bend + Math.sin(a) * bend, 0]); }
  for (let i = 6; i >= 0; i--) { const a = (i / 6) * Math.PI * 0.5; path.push([half - bend + Math.cos(a) * bend, top - bend + Math.sin(a) * bend, 0]); }
  path.push([half, 2.4, 0], [half, -0.6, 0]);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!, b = path[i]!;
    s.use({ color: i % 2 ? clay : pale, rough: 0.45 }).tube(a, b, R, R, 14);
    s.use({ color: [0.25, 0.1, 0.06], rough: 0.6 }).with({ t: b }, () => s.blob(R * 0.995, 8, 14));
  }
  // El letrero, por los dos lados.
  for (const turn of [0, Math.PI]) s.with({ r: [0, turn, 0], t: [0, top, turn ? -0.86 : 0.86] }, () => {
    plate(s, 12, 2.1, { text: '', tape: true, lean: false, glow: 0.2 });
    write(s, 'META', 0, 0.14, 0.05, 6, 1.15, cloth(night), 0.158, 0.2);
    checks(s, -4.55, 0.14, 1.9, 0.05); checks(s, 4.55, 0.14, 1.9, 0.05);
  });
  // Vientos, contrapesos y la raya de cuadros en el piso.
  for (const k of [-1, 1]) { s.use(steel); for (const z of [-3.6, 3.6]) s.tube([k * half, top - 2, 0], [k * (half + 1.2), -0.2, z], 0.02, 0.02, 4); s.use(cloth(sun)).box(1.9, 0.5, 1.9, k * half, 0.15, 0); }
  for (let i = 0; i < 32; i++) for (let j = 0; j < 2; j++) s.use((i + j) % 2 ? cloth([0.85, 0.83, 0.78]) : dark).box(0.6, 0.12, 0.6, -9.3 + i * 0.6, 0.0, -0.3 + j * 0.6);
  return s.done();
}

/** Camión de asistencia: cabina adelante (+z) y el toldo hacia la calle (-x). */
export function truck(n: number, open = true): MeshData {
  const s = new Shape(), [main, trim] = TEAMS[n % TEAMS.length]!, paint: Mat3 = { color: main, rough: 0.4 }, line: Mat3 = { color: trim, rough: 0.4 };
  s.use(dark).box(2.3, 0.35, 8.2, 0, 0.95, 0);
  s.use(paint).box(2.5, 2.7, 5.5, 0, 2.5, -1.2).box(2.45, 2.1, 1.9, 0, 2.15, 3.05, [0.96, 0.8]);
  s.use({ color: [0.012, 0.018, 0.026], rough: 0.08, metal: 0.3 }).box(2.2, 0.85, 0.06, 0, 2.5, 3.93).box(2.5, 0.7, 0.9, 0, 2.55, 3.2);
  s.use(line).box(2.54, 0.42, 5.52, 0, 1.75, -1.2).box(2.5, 0.3, 0.2, 0, 1.15, 4.02).box(2.2, 0.16, 0.5, 0, 3.32, 3.2);
  s.use(lit([1, 0.9, 0.7], 0.8)).box(0.34, 0.2, 0.05, 0.85, 1.42, 4.02).box(0.34, 0.2, 0.05, -0.85, 1.42, 4.02);
  s.use(rubber);
  for (const z of [2.9, -1.9, -3.1]) for (const k of [-1, 1]) s.with({ t: [k * 1.08, 0.55, z] }, () => s.with({ r: [0, 0, Math.PI / 2] }, () => s.lathe([[0.2, -0.17], [0.52, -0.18], [0.56, 0], [0.52, 0.18], [0.2, 0.17]], 14)));
  // Llantas de repuesto en el techo y una escalera atrás.
  for (const z of [-2.6, -1.4]) s.with({ t: [0.3, 4.0, z] }, () => s.lathe([[0.2, -0.13], [0.46, -0.14], [0.5, 0], [0.46, 0.14], [0.2, 0.13]], 12));
  s.use(steel);
  for (const x of [0.6, 1.0]) s.tube([x, 0.9, -4], [x, 3.9, -4], 0.025, 0.025, 4);
  for (let i = 0; i < 7; i++) s.tube([0.6, 1.2 + i * 0.4, -4], [1.0, 1.2 + i * 0.4, -4], 0.02, 0.02, 4);
  // El nombre del equipo, sobre el furgón.
  s.with({ r: [0, -Math.PI / 2, 0] }, () => write(s, 'ASISTENCIA', -1.2, 3.05, 1.27, 4.2, 0.5, lit(trim, 0.15)));
  if (!open) return s.done();
  // Toldo con luces, mesa y cajas: donde se trabaja de noche.
  s.use(cloth(trim)).face([-1.25, 3.5, -3.8], [-1.25, 3.5, 1.3], [-4.3, 2.7, 1.3], [-4.3, 2.7, -3.8]).face([-1.25, 3.47, 1.3], [-1.25, 3.47, -3.8], [-4.3, 2.67, -3.8], [-4.3, 2.67, 1.3]);
  s.use(steel).tube([-4.25, -0.3, -3.7], [-4.25, 2.7, -3.7], 0.035, 0.035, 5).tube([-4.25, -0.3, 1.2], [-4.25, 2.7, 1.2], 0.035, 0.035, 5);
  s.use(lit([1, 0.86, 0.6], 1)).box(0.1, 0.05, 3.6, -2.7, 2.98, -1.2);
  s.use({ color: [0.2, 0.2, 0.21], rough: 0.5, metal: 0.6 }).box(0.7, 0.06, 1.9, -1.8, 0.85, -2.4).box(0.05, 0.85, 1.8, -1.8, 0.42, -2.4);
  s.use({ color: [0.5, 0.02, 0.02], rough: 0.35, metal: 0.4 }).box(0.55, 0.9, 0.8, -1.75, 0.45, 0.4);
  return s.done();
}
/** El podio: tarima con rampa, tres escalones y el telón con el nombre. Mira hacia +z. */
function podium(): MeshData {
  const s = new Shape();
  s.use(cloth(night)).box(9, 1.3, 5, 0, 0.05, 0);
  s.use(lit(clay, 0.7)).box(9.04, 0.07, 5.04, 0, 0.66, 0);
  s.use(steel);
  for (const x of [-4.4, 4.4]) s.tube([x, -0.6, -2.3], [x, 6.4, -2.3], 0.1, 0.1, 6);
  s.tube([-4.4, 6.3, -2.3], [4.4, 6.3, -2.3], 0.08, 0.08, 6);
  s.use(cloth(night)).box(8.8, 4.8, 0.1, 0, 3.8, -2.3);
  const dune = (c: V3, x: number, a: number, h: number): void => { s.use(lit(c, 0.12)); for (let i = 0; i < 16; i++) { const p = (u: number): V3 => [x - a + u * a * 2, 1.45 + h * Math.sin(u * Math.PI) ** 1.5 * (0.7 + 0.3 * u), -2.23], u = i / 16, v = (i + 1) / 16; s.face([x - a + u * a * 2, 1.45, -2.23], [x - a + v * a * 2, 1.45, -2.23], p(v), p(u)); } };
  dune([0.36, 0.2, 0.03], 2.2, 2.1, 2.2); dune([0.34, 0.08, 0.03], -1.8, 2.5, 1.6);
  write(s, 'DA', -1.95, 5.2, -2.2, 3.4, 1.05, lit(pale, 0.6));
  write(s, 'KART', 1.1, 5.2, -2.2, 5, 1.05, lit(clay, 0.8));
  for (const [x, h, n] of [[0, 0.85, '1'], [-1.75, 0.55, '2'], [1.75, 0.35, '3']] as const) { s.use(cloth(pale)).box(1.65, h, 1.3, x, 0.7 + h / 2, -0.6); write(s, n, x, 0.7 + h / 2, 0.06, 1, h * 0.7, lit(clay, 0.4)); }
  s.use(lit([1, 0.9, 0.7], 1));
  for (const x of [-3, -1, 1, 3]) s.box(0.5, 0.12, 0.3, x, 6.15, -2.05);
  // Champaña no: agua, que en el desierto vale más.
  s.use({ color: [0.2, 0.4, 0.6], rough: 0.1 }).box(0.22, 0.4, 0.22, 3.2, 0.9, 0.6).box(0.22, 0.4, 0.22, 3.5, 0.9, 0.8);
  return s.done();
}
/** Dónde se para cada uno de los tres primeros. */
export const STEPS: V3[] = [[0, 1.55, -0.6], [-1.75, 1.25, -0.6], [1.75, 1.05, -0.6]];
/** El comedor: carpa larga abierta, con mesas y tiras de bombillos. */
function mess(): MeshData {
  const s = new Shape(), w = 5, d = 3, eave = 2.7, tip = 4.4;
  for (let i = 0; i < 5; i++) {
    const a = -w + (i * w * 2) / 5, b = a + (w * 2) / 5;
    s.use(cloth(i % 2 ? pale : sun));
    s.face([a, eave, d + 0.3], [b, eave, d + 0.3], [b, tip, 0], [a, tip, 0]).face([b, eave, -d - 0.3], [a, eave, -d - 0.3], [a, tip, 0], [b, tip, 0]);
    s.face([b, eave - 0.03, d + 0.3], [a, eave - 0.03, d + 0.3], [a, tip - 0.03, 0], [b, tip - 0.03, 0]).face([a, eave - 0.03, -d - 0.3], [b, eave - 0.03, -d - 0.3], [b, tip - 0.03, 0], [a, tip - 0.03, 0]);
  }
  s.use(cloth(pale)).box(w * 2, eave, 0.05, 0, eave / 2, -d);
  s.use(steel);
  for (const x of [-w, 0, w]) for (const z of [-d, d]) s.tube([x, -0.4, z], [x, eave, z], 0.05, 0.05, 5);
  s.use(cloth(clay)).box(w * 2 + 0.1, 0.35, 0.06, 0, eave - 0.1, d + 0.3);
  s.with({ t: [0, eave + 0.5, d + 0.4] }, () => plate(s, 4, 0.95, { text: 'COMEDOR', tape: true, glow: 0.2 }));
  for (const x of [-3.2, 0, 3.2]) { s.use(cloth([0.5, 0.42, 0.32])).box(1, 0.07, 3.6, x, 0.78, -0.4).box(0.35, 0.05, 3.6, x - 0.8, 0.45, -0.4).box(0.35, 0.05, 3.6, x + 0.8, 0.45, -0.4); s.use(steel).box(0.5, 0.75, 0.05, x, 0.38, -1.9).box(0.5, 0.75, 0.05, x, 0.38, 1.1); }
  s.use(lit([1, 0.8, 0.45], 1.2));
  for (let i = 0; i < 14; i++) { const x = -w + 0.4 + i * 0.71; s.with({ t: [x, eave + 0.05 - Math.abs(Math.sin(i * 0.9)) * 0.18, d + 0.36] }, () => s.blob(0.06, 4, 6)); }
  return s.done();
}
function fuel(): MeshData {
  const s = new Shape();
  s.use({ color: pale, rough: 0.4 }).with({ t: [0, 1.25, 0], r: [Math.PI / 2, 0, 0] }, () => s.lathe([[0, -2.2], [0.85, -2.1], [0.95, 0], [0.85, 2.1], [0, 2.2]], 16));
  s.use(dark).box(1.4, 0.4, 0.3, 0, 0.3, 1.2).box(1.4, 0.4, 0.3, 0, 0.3, -1.2);
  for (const [x, z] of [[1.6, 0.6], [1.6, -0.1], [2.2, 0.2], [1.7, -0.9]] as const) s.use({ color: clay, rough: 0.5 }).with({ t: [x, 0.44, z] }, () => s.lathe([[0, -0.44], [0.29, -0.44], [0.3, 0], [0.29, 0.44], [0, 0.44]], 12));
  return s.done();
}
/** Torre de luz con su generador. */
function mast(): MeshData {
  const s = new Shape();
  s.use({ color: sun, rough: 0.45 }).box(1, 0.8, 1.5, 0, 0.7, 0);
  s.use(rubber).box(1.3, 0.5, 0.5, 0, 0.25, 0);
  s.use(steel).tube([0, 1, 0], [0, 7.4, 0], 0.08, 0.05, 6).tube([-1, 7.2, 0], [1, 7.2, 0], 0.05, 0.05, 5);
  for (const x of [-0.8, -0.28, 0.28, 0.8]) { s.use(dark).box(0.42, 0.34, 0.16, x, 7.45, 0.02); s.use(lit([1, 0.92, 0.78], 1.6)).box(0.36, 0.28, 0.03, x, 7.45, 0.12); }
  return s.done();
}
/** Bandera de pluma, de las que marcan la recta final. */
function feather(n: number): MeshData {
  const s = new Shape(), c = [clay, sun, pale][n % 3]!, N = 12;
  s.use(steel).tube([0, -0.4, 0], [0, 4.6, 0], 0.035, 0.02, 5);
  s.use(cloth(c));
  for (let i = 0; i < N; i++) { const p = (k: number): [number, number, number] => { const u = k / N; return [0.95 * Math.sin(Math.min(1, u * 1.25 + 0.12) * Math.PI) ** 0.6 + 0.05, 0.7 + u * 3.9, Math.sin(u * 4 + n) * 0.09]; }, [wa, ya, za] = p(i), [wb, yb, zb] = p(i + 1); s.face([0, ya, 0], [wa, ya, za], [wb, yb, zb], [0, yb, 0]).face([wa, ya, za], [0, ya, 0], [0, yb, 0], [wb, yb, zb]); }
  return s.done();
}
/** Letrero de la frenada: cuántos metros faltan para el control, y el PARE. Se lee viniendo de la meta. */
function board(n: number): MeshData {
  const s = new Shape(), stop = n === 2, y = stop ? 2.7 : 2.1;
  s.use(steel);
  for (const x of [-0.75, 0.75]) s.tube([x, -0.5, -0.08], [x, y + 0.6, -0.08], 0.045, 0.045, 6);
  s.with({ t: [0, y, 0] }, () => plate(s, 2.7, 1.45, stop ? { text: 'PARE', tone: 'alto', glow: 0.2 } : { text: n ? '50' : '100', tape: true, glow: 0.14 }));
  return s.done();
}
/** La raya del control, a todo lo ancho. */
function stopLine(): MeshData {
  const s = new Shape();
  for (let i = 0; i < 13; i++) s.use(cloth(i % 2 ? pale : clay)).box(1.2, 0.12, 0.7, -7.2 + i * 1.2, 0, 0);
  return s.done();
}
const SKINS: V3[] = [[0.42, 0.22, 0.13], [0.55, 0.33, 0.22], [0.2, 0.11, 0.07], [0.6, 0.38, 0.27], [0.32, 0.17, 0.1]], HAIRS: V3[] = [[0.02, 0.012, 0.01], [0.1, 0.05, 0.02], [0.015, 0.012, 0.012], [0.22, 0.12, 0.04]], SHIRTS: V3[] = [clay, sun, hex('#23405c'), pale, hex('#2f5a4a'), hex('#7a2a20')];
/** Un grupo de gente celebrando, con una bandera. */
function crowd(n: number): MeshData {
  const s = new Shape();
  for (let i = 0; i < 6; i++) {
    const k = n * 5 + i * 3 + 1, x = (i % 3 - 1) * 0.95 + ((k * 37) % 10) * 0.03, z = i < 3 ? 0.5 : -0.5, up = k % 3;
    s.with({ t: [x, 0, z], r: [0, ((k * 53) % 10) * 0.06 - 0.3, 0], s: 0.94 + ((k * 29) % 10) * 0.014 }, () => person(s, { skin: SKINS[k % 5]!, hair: HAIRS[k % 4]!, shirt: SHIRTS[k % 6]!, pants: [[0.03, 0.03, 0.05], [0.12, 0.1, 0.07], [0.04, 0.05, 0.09]][k % 3]! as V3, long: k % 2 === 0, cap: k % 4 === 1 ? clay : undefined }, up === 0 ? 'arriba' : up === 1 ? 'uno' : 'aplaude'));
  }
  const land = COUNTRIES[(n * 7) % COUNTRIES.length]!.id;
  s.use(steel).tube([1.5, 0, 0.3], [1.5, 3.3, 0.3], 0.025, 0.02, 5);
  flag(s, land, (u, v) => [1.52 + u * 1.4, 3.25 - v * 0.93, 0.3 + Math.sin(u * 5 + v) * 0.1 * u], 0.1, 4, true);
  return s.done();
}
/** Quien maneja, de pie y con overol del color de su carro. En el podio celebra; con `calm` está quieto. */
export function pilotModel(paint: V3, trim: V3, n: number, calm = false, name = ''): MeshData {
  const s = new Shape(), who = FACES[name], base = { skin: SKINS[n % 5]!, hair: HAIRS[n % 4]!, long: n % 2 === 0, ...who }, does = calm ? 'quieto' : n % 3 ? 'arriba' : 'uno';
  const one = (): void => {
    person(s, { ...base, shirt: paint, pants: paint, cap: trim }, does);
    if (who?.patch) s.use(cloth([0.01, 0.01, 0.012])).box(0.07, 0.055, 0.02, 0.045, 1.695, 0.146).box(0.27, 0.014, 0.27, 0, 1.735, 0.02);
    if (who?.beard) s.use(cloth(base.hair)).box(0.17, 0.09, 0.05, 0, 1.565, 0.12).box(0.12, 0.03, 0.03, 0, 1.635, 0.145);
  };
  if (!who?.twin) { one(); return s.done(); }
  // Las Gemelas van de a dos, hombro con hombro.
  for (const k of [-1, 1]) s.with({ t: [k * 0.3, 0, k * 0.05], r: [0, -k * 0.12, 0], s: 0.95 }, one);
  return s.done();
}
/** Cómo es cada rival de la historia. Los demás salen al azar. */
const FACES: Record<string, { skin: V3; hair: V3; long: boolean; patch?: true; beard?: true; twin?: true }> = {
  'Nadia Vela': { skin: SKINS[3]!, hair: [0.1, 0.05, 0.02], long: true },
  'El Tuerto': { skin: SKINS[0]!, hair: [0.02, 0.012, 0.01], long: false, patch: true, beard: true },
  'Don Cemento': { skin: SKINS[1]!, hair: [0.4, 0.39, 0.37], long: false, beard: true },
  'Las Gemelas': { skin: SKINS[4]!, hair: [0.015, 0.012, 0.012], long: true, twin: true },
  'Óxido': { skin: SKINS[4]!, hair: [0.22, 0.12, 0.04], long: false, beard: true },
  Kilo: { skin: SKINS[0]!, hair: [0.02, 0.012, 0.01], long: false },
};
/** El cable de remolque: de un metro, hacia +z. Se estira al ponerlo. */
export function ropeModel(): MeshData {
  const s = new Shape();
  s.use({ color: sun, rough: 0.6 }).tube([0, 0, 0], [0, 0, 1], 0.045, 0.045, 5);
  return s.done();
}
/** Doña Berta: overol de taller, canas y gorra. */
export function chiefModel(): MeshData {
  const s = new Shape();
  person(s, { skin: [0.42, 0.22, 0.13], hair: [0.42, 0.4, 0.38], shirt: hex('#23405c'), pants: hex('#23405c'), long: true, cap: clay }, 'quieto');
  // El trapo del taller, al hombro.
  s.use(cloth(pale)).box(0.13, 0.03, 0.26, 0.17, 1.44, 0).box(0.13, 0.26, 0.02, 0.17, 1.31, 0.135);
  return s.done();
}
export function villageModel(what: What, n: number): MeshData | null {
  if (what === 'camion') return truck(n);
  if (what === 'podio') return podium();
  if (what === 'comedor') return mess();
  if (what === 'gasolina') return fuel();
  if (what === 'torre') return mast();
  if (what === 'bandera') return feather(n);
  if (what === 'letrero') return n === 3 ? stopLine() : board(n);
  if (what === 'porra') return crowd(n);
  return null;
}
