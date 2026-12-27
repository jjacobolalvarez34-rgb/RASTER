// DAKART: los letreros del rally (D-167). Un solo sistema para todo lo que se lee en el desierto: placa crema con borde
// negro, etiqueta arcilla cortada en diagonal y cinta de peligro abajo. Lo que avisa de algo va en ámbar; lo que manda
// parar, en arcilla. Las letras son de molde, sin curvas, como las pintadas con plantilla.

import { write } from './camp.ts';
import type { MeshData, V3 } from './gl.ts';
import { hex, Shape, type Mat3 } from './mesh.ts';

export const CREAM = hex('#f3ead9'), INK = hex('#1a1210'), CLAY = hex('#e4572e'), AMBER = hex('#f5a623');
/** Pintura que devuelve algo de luz: de noche también se lee. */
const paint = (color: V3, glow = 0.1): Mat3 => (glow > 0.02 ? { color, rough: 0.6, glow: glow * 0.22 } : { color, rough: 0.6 });
const steel: Mat3 = { color: [0.4, 0.4, 0.42], rough: 0.35, metal: 1 }, back: Mat3 = { color: INK, rough: 0.7 };
/** Cuánto se inclinan: lo mismo que los renglones del menú. */
const LEAN = Math.tan((9 * Math.PI) / 180);

export interface Plate {
  text: string;
  /** Va en la etiqueta: un número o una letra. */
  tag?: string;
  /** Aviso (ámbar) o alto (arcilla). */
  tone?: 'aviso' | 'alto';
  /** Cinta de peligro abajo. */
  tape?: boolean;
  lean?: boolean;
  glow?: number;
}
/** Cuadrilátero acostado como la placa: `x` y `y` desde su centro. */
function quad(s: Shape, x0: number, x1: number, y0: number, y1: number, z: number, k: number): void {
  s.face([x0 + y0 * k, y0, z], [x1 + y0 * k, y0, z], [x1 + y1 * k, y1, z], [x0 + y1 * k, y1, z]);
}
/** Pinta una placa de w x h centrada en el origen, mirando hacia +z. */
export function plate(s: Shape, w: number, h: number, o: Plate): void {
  const k = o.lean === false ? 0 : LEAN, b = h * 0.05, glow = o.glow ?? 0.1, W = w / 2, H = h / 2, D = Math.max(0.03, h * 0.04);
  const face = o.tone === 'aviso' ? AMBER : o.tone === 'alto' ? CLAY : CREAM, ink = o.tone === 'alto' ? CREAM : INK;
  // El tablero, con sus cantos.
  s.use(back);
  const p = (x: number, y: number, z: number): V3 => [x + y * k, y, z];
  quad(s, -W, W, -H, H, 0, k);
  s.face(p(W, -H, -D), p(-W, -H, -D), p(-W, H, -D), p(W, H, -D));
  for (const [x0, y0, x1, y1] of [[-W, -H, W, -H], [W, -H, W, H], [W, H, -W, H], [-W, H, -W, -H]] as const) s.face(p(x0, y0, -D), p(x1, y1, -D), p(x1, y1, 0), p(x0, y0, 0));
  const z = h * 0.008 + 0.004, low = o.tape ? -H + b + h * 0.15 : -H + b;
  s.use(paint(face, glow));
  quad(s, -W + b, W - b, low, H - b, z, k);
  if (o.tape) {
    // La cinta: rombos ámbar sobre el negro del tablero.
    const y0 = -H + b, y1 = low - b * 0.8, step = (y1 - y0) * 2.1, slant = (y1 - y0) * 0.7;
    s.use(paint(AMBER, glow));
    for (let x = -W + b; x + step / 2 + slant < W - b; x += step) s.face([x + y0 * k, y0, z], [x + step / 2 + y0 * k, y0, z], [x + step / 2 + slant + y1 * k, y1, z], [x + slant + y1 * k, y1, z]);
  }
  const mid = (low + H - b) / 2, tall = H - b - low;
  let left = -W + b;
  if (o.tag) {
    const wide = Math.max(tall * 0.95, o.tag.length * tall * 0.52 + tall * 0.3), cut = tall * 0.24;
    s.use(paint(o.tone === 'alto' ? INK : CLAY, glow * 1.4)).face([left + low * k, low, z * 1.5], [left + wide + low * k, low, z * 1.5], [left + wide + cut + (H - b) * k, H - b, z * 1.5], [left + (H - b) * k, H - b, z * 1.5]);
    write(s, o.tag, left + wide / 2 + cut * 0.3 + mid * k, mid, z * 2, wide * 0.72, tall * 0.62, paint(CREAM, glow), k, 0.2);
    left += wide + cut;
  }
  if (o.text) write(s, o.text, (left + W - b) / 2 + mid * k, mid, z * 2, (W - b - left) * 0.86, tall * 0.62, o.tone === 'alto' ? paint(ink, glow) : { color: ink, rough: 0.7 }, k, 0.2);
}
const legs = (s: Shape, w: number, y: number, z = -0.06): void => { s.use(steel); for (const x of w > 1.6 ? [-w * 0.32, w * 0.32] : [0]) s.tube([x, -0.6, z], [x, y, z], 0.045, 0.045, 6); };

/** Curva cerrada: flechas de molde hacia donde dobla (1 = derecha de quien la lee) y el número de las notas. */
export function bendModel(dir: 1 | -1, n: number): MeshData {
  const s = new Shape();
  legs(s, 1.9, 2.4);
  s.with({ t: [0, 2.35, 0] }, () => {
    plate(s, 1.9, 1.15, { text: '', tone: 'aviso', lean: false, glow: 0.45 });
    // El número en su recuadro, en la punta de donde se viene.
    s.use(back).box(0.5, 1.03, 0.012, -dir * 0.64, 0, 0.012);
    write(s, String(n), -dir * 0.64, 0, 0.03, 0.34, 0.6, paint(AMBER, 0.2), 0, 0.2);
    s.use({ color: INK, rough: 0.7 });
    for (const x of [-0.08, 0.42]) for (const v of [-1, 1]) {
      const at = (a: number, b: number): V3 => [dir * (x + a), b * v, 0.022];
      const q: [V3, V3, V3, V3] = [at(-0.24, 0.42), at(0.06, 0.42), at(0.34, 0), at(0.04, 0)];
      if (dir * v > 0) s.face(q[3], q[2], q[1], q[0]); else s.face(...q);
    }
  });
  return s.done(30);
}
/** Aviso de lo que viene en la vía: rocas, agua, un vacío. */
export function warnModel(text: string): MeshData {
  const s = new Shape(), w = Math.max(2.1, 1 + text.length * 0.34);
  legs(s, w, 2.4);
  s.with({ t: [0, 2.3, 0] }, () => plate(s, w, 0.95, { text, tag: '!', tone: 'aviso', glow: 0.45 }));
  return s.done(30);
}
/** Mojón de kilómetro, al borde de la vía. */
export function kmModel(n: number): MeshData {
  const s = new Shape();
  s.use({ color: CREAM, rough: 0.85, layer: 'concreto' }).box(0.62, 1.1, 0.24, 0, 0.35, 0, [0.92, 1]);
  s.use({ color: CLAY, rough: 0.8 }).box(0.6, 0.2, 0.26, 0, 0.98, 0).box(0.5, 0.08, 0.25, 0, 1.11, 0);
  for (const turn of [0, Math.PI]) s.with({ r: [0, turn, 0] }, () => { write(s, 'KM', 0, 0.72, 0.126, 0.34, 0.13, { color: INK, rough: 0.8 }); write(s, String(n), 0, 0.42, 0.126, 0.42, 0.3, { color: INK, rough: 0.8 }, 0, 0.2); });
  return s.done(30);
}
/** La placa del hito: tres caras alrededor de la torre, para leerla desde cualquier lado. */
export function hitoModel(n: number, name: string): MeshData {
  const s = new Shape(), w = 6.4, h = 1.75, r = w / (2 * Math.sqrt(3)) + 0.12;
  for (let i = 0; i < 3; i++) s.with({ r: [0, (i * Math.PI * 2) / 3, 0] }, () => s.with({ t: [0, 5.4, r] }, () => plate(s, w, h, { text: name, tag: String(n), tape: true, lean: false, glow: 0.14 })));
  return s.done(30);
}
/** Salida y meta de una pista: pórtico de metal con la placa por los dos lados. */
export function gateModel(half: number, text: string): MeshData {
  const s = new Shape(), w = half + 2.4, y = 6.7;
  s.use(steel);
  for (const k of [-1, 1]) {
    for (const z of [-0.5, 0.5]) s.tube([k * w, -1, z], [k * w, 7.7, z], 0.12, 0.12, 6);
    for (let i = 0; i < 5; i++) s.tube([k * w, i * 1.4, -0.5], [k * w, i * 1.4 + 1.4, 0.5], 0.05, 0.05, 4);
  }
  for (const [dy, z] of [[-1, -0.4], [-1, 0.4], [1, -0.4], [1, 0.4]] as const) s.tube([-w, y + dy, z], [w, y + dy, z], 0.06, 0.06, 6);
  const wide = w * 2 - 0.5, side = Math.min(2.1, wide * 0.17);
  for (const turn of [0, Math.PI]) s.with({ r: [0, turn, 0], t: [0, y, turn ? -0.5 : 0.5] }, () => {
    plate(s, wide, 1.95, { text: '', tape: true, lean: false, glow: 0.16 });
    write(s, text, 0, 0.13, 0.04, wide - side * 2 - 1, 1.06, { color: INK, rough: 0.7 }, LEAN, 0.2);
    checks(s, -wide / 2 + side / 2 + 0.2, 0.13, side, 0.04); checks(s, wide / 2 - side / 2 - 0.2, 0.13, side, 0.04);
  });
  return s.done(30);
}
/** Cuadros de bandera, de `w` de ancho. */
export function checks(s: Shape, x: number, y: number, w: number, z: number, rows = 3): void {
  const q = w / 5;
  s.use({ color: INK, rough: 0.7 });
  for (let i = 0; i < 5; i++) for (let j = 0; j < rows; j++) if ((i + j) % 2 === 0) { const a = x - w / 2 + i * q, b = y - (rows * q) / 2 + j * q; s.face([a, b, z], [a + q, b, z], [a + q, b + q, z], [a, b + q, z]); }
}
