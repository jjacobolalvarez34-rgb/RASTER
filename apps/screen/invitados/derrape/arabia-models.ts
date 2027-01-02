// DAKART: lo que solo hay en el Rally 2027 (D-210): las casas de cada pueblo de Arabia, hechas como se hacen allá, y los
// camellos. Como todo lo del borde de la vía, cada cosa tiene una versión cercana y una lejana.

import { noise } from '../../../../packages/games/derrape/util.ts';
import type { V3 } from './gl.ts';
import { hex, type Mat3, type Shape } from './mesh.ts';

/** De qué se construye en un pueblo: barro en la meseta, coral encalado en la costa y piedra con cuarzo en la montaña. */
export type Walls = 'barro' | 'coral' | 'piedra';
const WOOD: Mat3 = { color: hex('#6b4427'), rough: 0.75, layer: 'corteza' }, HOLE: Mat3 = { color: hex('#1a1512'), rough: 0.6, layer: 'concreto' };
const SHUT = ['#2f7a8c', '#a63d2c', '#3f7a4a', '#c98a2c'].map(hex);

/** Una casa. La puerta mira a la calle (−x) y ocupa lo mismo que las demás: siete por ocho metros. */
export function house(s: Shape, walls: Walls, far: boolean, form: number, base: Mat3): void {
  if (walls === 'piedra') return tower(s, far, form, base);
  const mud = walls === 'barro', wall: Mat3 = { color: hex((mud ? ['#a5805f', '#b39070', '#96745a', '#bda082'] : ['#e4d9c4', '#d8c7a8', '#ece4d4', '#cbb795'])[form]!), rough: 0.92, layer: 'cal' }, trim: Mat3 = mud ? { color: hex('#eadfca'), rough: 0.9, layer: 'cal' } : WOOD;
  const tall = form === 1 || form === 3, h = tall ? 6.6 : 3.9;
  s.use(base).box(7.2, 1.9, 8.2, 0, -0.8, 0);
  s.use(wall).box(7, h + 0.4, 8, 0, h / 2 - 0.2, 0);
  // La azotea queda hundida detrás del antepecho.
  s.box(7.1, 0.9, 0.34, 0, h + 0.4, 3.88).box(7.1, 0.9, 0.34, 0, h + 0.4, -3.88).box(0.34, 0.9, 7.5, 3.38, h + 0.4, 0).box(0.34, 0.9, 7.5, -3.38, h + 0.4, 0);
  if (tall && mud) s.box(3.2, 2.2, 3.4, 1.8, h + 1.2, -2.1);
  if (far) { s.use(HOLE).box(0.06, 2, 1.1, -3.52, 0.9, 0.6); for (const z of [-2.4, 2.6]) s.box(0.06, 0.9, 0.7, -3.52, h - 1.2, z); return; }
  if (mud) {
    // Las almenas de Tuwaiq: triángulos blanqueados en todo el borde.
    s.use(trim);
    const tooth = (x: number, z: number, along: boolean): void => { const a = 0.34, y = h + 0.84, t = 0.62; for (const k of [-0.15, 0.15]) { const p = (u: number, v: number): V3 => (along ? [x + u, y + v, z + k] : [x + k, y + v, z + u]); s.face(p(-a, 0), p(a, 0), p(0, t)).face(p(a, 0), p(-a, 0), p(0, t)); } };
    for (let i = 0; i < 9; i++) { tooth(-3.1 + i * 0.775, 3.88, true); tooth(-3.1 + i * 0.775, -3.88, true); }
    for (let i = 0; i < 10; i++) { tooth(-3.38, -3.5 + i * 0.775, false); tooth(3.38, -3.5 + i * 0.775, false); }
    // Respiraderos en triángulo, tres y dos.
    s.use(HOLE);
    for (const [y, list] of [[h - 0.9, [-0.5, 0, 0.5]], [h - 1.35, [-0.25, 0.25]]] as const) for (const c of [-2.4, 2.4]) for (const z of list) s.face([-3.53, y, c + z - 0.14], [-3.53, y, c + z + 0.14], [-3.53, y + 0.28, c + z]).face([-3.53, y, c + z + 0.14], [-3.53, y, c + z - 0.14], [-3.53, y + 0.28, c + z]);
    // Las vigas de tamarisco que asoman, y el alero de palma sobre la puerta.
    s.use(WOOD);
    for (let z = -3.2; z < 3.6; z += 1.28) s.tube([-3.4, h - 0.1, z], [-4, h - 0.16, z], 0.1, 0.09, 5);
  } else {
    // El cajón de madera que tapa la ventana y deja pasar el aire.
    for (const z of tall ? [-2.2, 2.2] : [2.3]) {
      const y = tall ? 4.4 : 1.9;
      s.use({ ...WOOD, color: SHUT[form]! }).box(0.85, 2.1, 1.7, -3.85, y, z);
      s.use(WOOD).box(1, 0.14, 1.9, -3.9, y + 1.1, z).box(1, 0.14, 1.9, -3.9, y - 1.1, z);
      s.use(HOLE);
      for (let i = 0; i < 3; i++) s.box(0.04, 0.5, 0.4, -4.29, y + 0.4, z - 0.52 + i * 0.52);
      s.use(WOOD);
      for (let i = 0; i < 5; i++) s.box(0.05, 0.06, 1.6, -4.3, y - 0.85 + i * 0.17, z);
    }
    s.use(WOOD);
    for (let z = -3.2; z < 3.6; z += 1.6) s.box(0.4, 0.14, 0.14, -3.65, h - 0.15, z);
  }
  // La puerta, con marco blanco y clavos en fila.
  s.use(mud ? trim : WOOD).box(0.12, 2.5, 0.2, -3.55, 1.05, 0.72).box(0.12, 2.5, 0.2, -3.55, 1.05, -0.72).box(0.14, 0.2, 1.64, -3.55, 2.3, 0);
  s.use({ ...WOOD, color: mud ? hex('#5c3a22') : SHUT[(form + 1) % 4]! }).box(0.1, 2.15, 1.24, -3.54, 1, 0);
  s.use({ color: hex('#c9a25a'), rough: 0.5 });
  for (const y of [0.45, 1, 1.55]) for (const z of [-0.4, -0.13, 0.13, 0.4]) s.box(0.05, 0.08, 0.08, -3.6, y, z);
  s.use(base).box(0.9, 0.3, 1.9, -3.95, -0.12, 0).box(0.7, 0.55, 2, -3.85, 0.15, -2.4);
  s.use({ color: hex('#9a5a38'), rough: 0.9 }).with({ t: [-3.9, 0, 1.35] }, () => s.lathe([[0.2, 0], [0.36, 0.3], [0.3, 0.62], [0.16, 0.72], [0.2, 0.82], [0.02, 0.8]], 9));
}
/** Las torres de Ríyal Alma: piedra oscura, líneas de cuarzo blanco y las ventanas de colores. */
function tower(s: Shape, far: boolean, form: number, base: Mat3): void {
  const floors = [3, 4, 2, 5][form]!, rock: Mat3 = { color: hex(['#6a5c50', '#5c5148', '#776658', '#63564c'][form]!), rough: 0.92, layer: 'roca' }, quartz: Mat3 = { color: hex('#ece8de'), rough: 0.6, layer: 'cal' }, h = floors * 2.7;
  s.use(base).box(7.2, 6, 7.7, 0, -2.8, 0);
  // Se angosta un poco hacia arriba, piso por piso.
  for (let i = 0; i < floors; i++) { const w = 6.9 - i * 0.28; s.use(rock).box(w, 2.72, w + 0.5, 0, 1.35 + i * 2.7, 0); if (!far || i === floors - 1) s.use(quartz).box(w + 0.1, 0.16, w + 0.6, 0, 2.66 + i * 2.7, 0); }
  const last = 6.9 - (floors - 1) * 0.28;
  s.use(rock).box(last, 0.7, 0.3, 0, h + 0.4, last / 2 + 0.1).box(last, 0.7, 0.3, 0, h + 0.4, -last / 2 - 0.1).box(0.3, 0.7, last + 0.4, last / 2 - 0.1, h + 0.4, 0).box(0.3, 0.7, last + 0.4, 0.1 - last / 2, h + 0.4, 0);
  for (let i = 0; i < floors; i++) {
    const w = 6.9 - i * 0.28, x = -w / 2 - 0.02, y = 1.5 + i * 2.7;
    for (const z of i ? [-1.8, 0, 1.8] : [-2, 2]) {
      s.use(quartz).box(0.08, 1.24, 0.96, x, y, z);
      s.use({ ...WOOD, color: SHUT[(form + i) % 4]! }).box(0.1, 0.95, 0.64, x - 0.02, y, z);
      if (!far) s.use(quartz).box(0.08, 1.24, 0.96, -x, y, z).use({ ...WOOD, color: SHUT[(form + i + 1) % 4]! }).box(0.1, 0.95, 0.64, -x + 0.02, y, z);
    }
    if (far) continue;
    // Una hilera de piedras blancas en zigzag.
    s.use(quartz);
    for (let k = 0; k < 9; k++) s.box(0.06, 0.13, 0.3, x, 2.28 + i * 2.7 + (k % 2) * 0.14, -2.6 + k * 0.65);
  }
  s.use(quartz).box(0.12, 2.3, 1.4, -3.5, 1, 0).use({ ...WOOD, color: SHUT[form]! }).box(0.14, 2.05, 1.08, -3.54, 0.95, 0);
  if (!far) s.use(base).box(1, 0.3, 2, -4, -0.1, 0);
}
/** Lo que se ve desde lejos en cada pueblo: la torre de vigía. */
export function watch(s: Shape, walls: Walls, far: boolean, base: Mat3): void {
  const n = far ? 8 : 18;
  if (walls === 'piedra') { s.use(base).box(9, 7, 9, 0, -3.3, 0); s.with({ s: [1.18, 1.32, 1.18] }, () => tower(s, far, 3, base)); return; }
  const wall: Mat3 = { color: hex(walls === 'barro' ? '#a98666' : '#e8dfcc'), rough: 0.92, layer: 'cal' }, white: Mat3 = { color: hex('#eadfca'), rough: 0.9, layer: 'cal' };
  s.use(base).lathe([[4, -2], [4, 0.3], [3.6, 0.4]], n);
  s.use(wall).lathe([[3.6, 0.2], [3.1, 5], [2.5, 11], [2.75, 11.6], [2.75, 12.6], [2.35, 12.6], [2.3, 11.8], [0.02, 11.8]], n);
  s.use(white).lathe([[2.62, 10.2], [2.66, 10.45], [2.56, 10.5]], n);
  // La muralla baja que la acompaña.
  s.use(wall).box(8.5, 3.2, 0.9, 1.6, 1.2, 5.2).box(0.9, 3.2, 3.2, -2.3, 1.2, 4);
  s.use(HOLE).box(0.3, 2.1, 1.1, -3.5, 1.2, 0);
  for (let i = 0; i < (far ? 4 : 9); i++) { const a = (i / (far ? 4 : 9)) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); s.use(HOLE).with({ t: [x * 2.82, 8.2, z * 2.82], r: [0, -a, 0] }, () => s.box(0.16, 0.8, 0.28, 0, 0, 0)); if (!far) s.use(white).with({ t: [x * 2.56, 12.55, z * 2.56], r: [0, -a, 0] }, () => s.box(0.34, 0.75, 0.9, 0, 0.3, 0)); }
}

/** Un camello: de pie, pastando o echado. Mira hacia +z. */
export function camel(s: Shape, far: boolean, form: number): void {
  const coat = ['#b98a58', '#d0aa78', '#8e643e'][form]!, fur: Mat3 = { color: hex(coat), rough: 0.95, layer: 'cuero' }, down = form === 2, y = down ? 0.72 : 1.75, n = far ? 5 : 9;
  s.shade = (_x, q) => Math.min(1, 0.55 + Math.max(0, q) * 0.3);
  s.use(fur);
  const lump = (x: number, h: number, z: number, a: number, b: number, c: number): void => { s.with({ t: [x, h, z], s: [a, b, c] }, () => s.blob(1, far ? 4 : 8, n + 3, (p, q, v) => 0.94 + 0.12 * noise(p * 2 + z, q * 2 + v * 2, 9))); };
  lump(0, y, 0, 0.46, 0.5, 1.02);
  lump(0, y + 0.52, -0.08, 0.3, 0.5, 0.46);
  // El cuello baja y vuelve a subir; el que pasta lo lleva hasta el piso.
  const neck: V3[] = form === 1 ? [[0, y + 0.05, 0.85], [0, y - 0.4, 1.35], [0, y - 0.95, 1.68], [0, 0.42, 1.95]] : [[0, y, 0.85], [0, y - 0.12, 1.35], [0, y + 0.35, 1.72], [0, y + 0.95, 1.82]], end = neck[3]!;
  for (let i = 0; i < 3; i++) s.tube(neck[i]!, neck[i + 1]!, 0.25 - i * 0.045, 0.205 - i * 0.045, n);
  const drop = form === 1 ? -0.16 : 0;
  lump(0, end[1] + 0.06, end[2] + 0.14, 0.14, 0.16, 0.24);
  s.tube([0, end[1] + 0.03, end[2] + 0.26], [0, end[1] - 0.05 + drop, end[2] + 0.55], 0.115, 0.085, n);
  if (!far) {
    s.both((k) => { s.tube([k * 0.1, end[1] + 0.16, end[2] + 0.02], [k * 0.17, end[1] + 0.28, end[2] - 0.05], 0.04, 0.015, 4); });
    s.use(HOLE).both((k) => s.with({ t: [k * 0.125, end[1] + 0.1, end[2] + 0.24] }, () => s.blob(0.028, 3, 5)));
    s.use(fur).tube([0, y + 0.15, -0.98], [0, y - 0.55, -1.16], 0.05, 0.03, 4);
  }
  s.both((k) => { for (const z of [0.62, -0.68]) {
    // Echado, las patas quedan dobladas debajo del cuerpo.
    if (down) { s.use(fur).tube([k * 0.3, 0.55, z], [k * 0.42, 0.12, z + 0.42], 0.15, 0.1, n).tube([k * 0.42, 0.12, z + 0.42], [k * 0.42, 0.09, z - 0.22], 0.1, 0.08, n); continue; }
    const knee = z > 0 ? 0.05 : 0.1;
    s.use(fur).tube([k * 0.25, y - 0.1, z], [k * 0.24, 0.86, z + knee], 0.19, 0.1, n).tube([k * 0.24, 0.9, z + knee], [k * 0.24, 0.1, z], 0.095, 0.065, n);
    s.with({ t: [k * 0.24, 0.05, z + 0.05], s: [0.13, 0.07, 0.17] }, () => s.blob(1, 3, 6));
  } });
  if (form !== 1 && !far) {
    // Manta tejida y una cuerda: tiene dueño.
    s.use({ color: hex(down ? '#a63d2c' : '#2f5d6e'), rough: 0.9 }).with({ t: [0, y + 0.3, -0.05], s: [0.49, 0.42, 0.5] }, () => s.blob(1, 6, 12));
    s.use({ color: hex('#f3ead9'), rough: 0.9 }).with({ t: [0, y + 0.3, -0.05], s: [0.5, 0.1, 0.505] }, () => s.blob(1, 4, 12));
  }
}
