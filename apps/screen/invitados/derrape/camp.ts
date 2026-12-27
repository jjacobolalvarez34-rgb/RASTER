// DAKART: el campamento de la salida. Una carpa por equipo, con los colores de su carro y su país arriba, y el arco
// por donde salen todos a la vez.

import { countryById, FLAG_H, FLAG_W, runs } from '../../../../packages/games/derrape/flags.ts';
import type { MeshData, V3 } from './gl.ts';
import { hex, Shape, type Mat3 } from './mesh.ts';
import { INK, plate } from './signs.ts';

/** Letras de 5 x 7 puntos: cada número es un renglón. */
const FONT: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 14], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 27, 17], X: [17, 17, 10, 4, 10, 17, 17], Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
  0: [14, 17, 19, 21, 25, 17, 14], '!': [4, 4, 4, 4, 4, 0, 4], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31], 3: [30, 1, 1, 14, 1, 1, 30], 4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [14, 16, 30, 17, 17, 17, 14], 7: [31, 1, 2, 4, 4, 4, 4], 8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 1, 14],
};
const lit = (color: V3, glow: number): Mat3 => ({ color, glow, layer: 'brillo' });
/** Escribe centrado en (x, y), sobre un plano que mira hacia +z. Nunca pasa del ancho ni del alto que se le dé. Los puntos
 *  que solo se tocan por la esquina se unen en diagonal: quedan letras de molde y no de tablero. `lean` las acuesta y `fat` las
 *  engorda, en puntos. */
export function write(s: Shape, text: string, x: number, y: number, z: number, wide: number, tall: number, m: Mat3, lean = 0, fat = 0): void {
  const letters = [...text.toUpperCase()].map((l) => { const [base, mark] = [...l.normalize('NFD')]; return { rows: FONT[base!], mark: mark === '\u0301' ? 'tilde' : mark === '\u0303' ? 'virgulilla' : '' }; });
  const cols = letters.reduce((a, l) => a + (l.rows ? 6 : 3), -1), q = Math.min(wide / cols, tall / 7);
  let at = x - (cols * q) / 2;
  const pt = (cx: number, row: number): V3 => { const v = (3.5 - row) * q; return [at + cx * q + v * lean, y + v, z]; };
  const bar = (cx: number, row: number, n: number): void => { s.face(pt(cx - fat, row + 1 + fat), pt(cx + n + fat, row + 1 + fat), pt(cx + n + fat, row - fat), pt(cx - fat, row - fat)); };
  s.use(m);
  for (const l of letters) {
    const on = (c: number, row: number): boolean => c >= 0 && c < 5 && !!((l.rows![row] ?? 0) & (16 >> c));
    l.rows?.forEach((bits, row) => {
      // Esquina con esquina: media celda a cada lado.
      for (let c = 0; c < 4; c++) {
        if (on(c, row) && on(c + 1, row + 1) && !on(c + 1, row) && !on(c, row + 1)) { s.face(pt(c + 1, row + 1), pt(c + 2, row + 1), pt(c + 1, row)); s.face(pt(c, row + 1), pt(c + 1, row + 2), pt(c + 1, row + 1)); }
        if (!on(c, row) && !on(c + 1, row + 1) && on(c + 1, row) && on(c, row + 1)) { s.face(pt(c, row + 1), pt(c + 1, row + 1), pt(c + 1, row)); s.face(pt(c + 1, row + 1), pt(c + 1, row + 2), pt(c + 2, row + 1)); }
      }
      for (let c = 0; c < 5;) { let n = 0; while (c + n < 5 && bits & (16 >> (c + n))) n++; if (n) bar(c, row, n); c += n + 1; }
    });
    if (l.mark === 'tilde') bar(2.6, -1.4, 1.4);
    if (l.mark === 'virgulilla') bar(1, -1.4, 3);
    at += (l.rows ? 6 : 3) * q;
  }
}
/** Pinta una bandera sobre una superficie: `at` dice dónde queda cada punto (0 a 1). `cut` parte los renglones para que se pueda ondear. */
export function flag(s: Shape, id: string, at: (u: number, v: number) => V3, glow: number, cut = FLAG_W, back = false): void {
  for (const [x, y, n, c] of runs(countryById(id).cells)) for (let a = x; a < x + n;) {
    const b = Math.min(x + n, (Math.floor(a / cut) + 1) * cut), u0 = a / FLAG_W, u1 = b / FLAG_W, v0 = y / FLAG_H, v1 = (y + 1) / FLAG_H;
    s.use(lit(hex(c), glow)).face(at(u0, v1), at(u1, v1), at(u1, v0), at(u0, v0));
    if (back) s.face(at(u1, v1), at(u0, v1), at(u0, v0), at(u1, v0));
    a = b;
  }
}

/** Ancho que ocupa cada equipo en la fila. */
export function tentModel(name: string, land: string, paint: V3, paint2: V3): MeshData {
  const s = new Shape(), cloth = (color: V3): Mat3 => ({ color, rough: 0.85 }), main = cloth(paint), trim = cloth(paint2), dark: Mat3 = { color: [0.012, 0.012, 0.015], rough: 0.8 }, pole: Mat3 = { color: [0.45, 0.45, 0.47], rough: 0.35, metal: 1 };
  const w = 2.35, eave = 2.55, tip = 4.15;
  s.use({ color: [0.06, 0.06, 0.065], rough: 0.9, layer: 'caucho' }).box(w * 2, 0.06, w * 2, 0, 0.02, 0);
  s.use(pole);
  for (const x of [-w, w]) for (const z of [-w, w]) s.tube([x, -0.5, z], [x, eave, z], 0.05, 0.05, 6);
  // Techo de cuatro aguas, un poco colgado, con un color en cada paño y faldón alrededor.
  for (let k = 0; k < 4; k++) s.with({ r: [0, (k * Math.PI) / 2, 0] }, () => {
    const steps = 5, row = (i: number): [number, number] => { const u = i / steps, r = (w + 0.12) * (1 - u); return [r, eave + (tip - eave) * u ** 1.7]; };
    for (let i = 0; i < steps; i++) { const [a, ya] = row(i), [b, yb] = row(i + 1); for (const [p, q, m] of [[-1, -0.34, main], [-0.34, 0.34, trim], [0.34, 1, main]] as const) { s.use(m).face([a * p, ya, a], [a * q, ya, a], [b * q, yb, b], [b * p, yb, b]); s.face([a * q, ya - 0.02, a], [a * p, ya - 0.02, a], [b * p, yb - 0.02, b], [b * q, yb - 0.02, b]); } }
    const r = w + 0.12;
    s.use(trim).face([-r, eave - 0.34, r], [r, eave - 0.34, r], [r, eave, r], [-r, eave, r]).face([r, eave - 0.34, r], [-r, eave - 0.34, r], [-r, eave, r], [r, eave, r]);
  });
  s.use(pole).tube([0, tip - 0.1, 0], [0, tip + 0.35, 0], 0.04, 0.02, 5);
  // Paredes: atrás entera y a los lados media.
  s.use(main).box(w * 2, eave, 0.05, 0, eave / 2, -w).box(0.05, 1.05, w * 2, -w, 0.53, 0).box(0.05, 1.05, w * 2, w, 0.53, 0);
  s.use(trim).box(w * 2 + 0.02, 0.16, 0.07, 0, 1.3, -w);
  write(s, name, 0, 1.75, -w + 0.04, w * 1.7, 0.36, lit([0.9, 0.88, 0.8], 0.12));
  // Lo del taller: mesa, caja de herramientas, llantas, bidones y una luz colgada.
  s.use({ color: [0.2, 0.2, 0.21], rough: 0.5, metal: 0.6 }).box(1.9, 0.06, 0.7, -1, 0.84, -1.75);
  for (const x of [-1.85, -0.15]) for (const z of [-2.02, -1.48]) s.tube([x, 0, z], [x, 0.82, z], 0.025, 0.025, 4);
  s.use({ color: [0.5, 0.02, 0.02], rough: 0.35, metal: 0.4 }).box(0.62, 0.34, 0.34, -1.35, 1.04, -1.75).box(0.8, 0.95, 0.5, 0.45, 0.5, -1.95);
  s.use(dark);
  for (let i = 0; i < 3; i++) s.with({ t: [1.65, 0.16 + i * 0.27, -1.6] }, () => s.lathe([[0.2, -0.11], [0.37, -0.12], [0.41, 0], [0.37, 0.12], [0.2, 0.11]], 12));
  s.use({ color: [0.32, 0.2, 0.02], rough: 0.5 }).box(0.34, 0.48, 0.2, 1.95, 0.27, -0.5).box(0.34, 0.48, 0.2, 1.95, 0.27, -0.2);
  s.use(lit([1, 0.86, 0.6], 0.8)).box(1.1, 0.05, 0.09, 0, 2.36, -0.6);
  // El país: letrero sobre la entrada, con bandera y nombre.
  const by = 3.32, bz = w + 0.2, H = 1.16, L = 5.1;
  s.use(pole).tube([-1.9, eave - 0.1, bz - 0.1], [-1.9, by - H / 2, bz - 0.1], 0.04, 0.04, 5).tube([1.9, eave - 0.1, bz - 0.1], [1.9, by - H / 2, bz - 0.1], 0.04, 0.04, 5);
  s.with({ t: [0, by, bz + 0.06] }, () => plate(s, L, H, { text: '', lean: false }));
  const fx = -L / 2 + 0.16, fw = 1.3, fh = 0.87, fz = bz + 0.085;
  flag(s, land, (u, v) => [fx + u * fw, by + fh / 2 - v * fh, fz], 0.2);
  write(s, countryById(land).name, fx + fw + (L - fw - 0.24) / 2 + 0.04, by - 0.04, fz, L - fw - 0.6, 0.52, { color: INK, rough: 0.7 }, 0, 0.18);
  // Y la misma bandera en un asta, ondeando.
  s.use(pole).tube([-w - 0.12, -0.5, -w], [-w - 0.12, 7.2, -w], 0.05, 0.03, 6);
  flag(s, land, (u, v) => [-w - 0.1 + u * 2.1, 7.1 - v * 1.4 - u * 0.12, -w + Math.sin(u * 5.2 + v * 0.7) * 0.2 * u], 0.1, 3, true);
  return s.done();
}

/** Arco de salida para toda la fila. `half` = mitad del ancho libre. */
export function archModel(half: number): MeshData {
  const s = new Shape(), steel: Mat3 = { color: [0.4, 0.4, 0.42], rough: 0.35, metal: 1 }, dark: Mat3 = { color: [0.02, 0.013, 0.012], rough: 0.7 }, clay = hex('#e4572e'), sun = hex('#f5a623');
  const top = 8.4;
  for (const k of [-1, 1]) {
    s.use(steel);
    for (const z of [-0.7, 0.7]) for (const x of [0, 1.4]) s.tube([k * (half + x), -2, z], [k * (half + x), top + 1, z], 0.09, 0.09, 6);
    for (let i = 0; i < 7; i++) s.tube([k * half, i * 1.35, -0.7], [k * (half + 1.4), i * 1.35 + 1.35, -0.7], 0.045, 0.045, 4).tube([k * (half + 1.4), i * 1.35, 0.7], [k * half, i * 1.35 + 1.35, 0.7], 0.045, 0.045, 4);
    // Vela de arena a cada lado.
    s.use({ color: clay, rough: 0.8 }).face([k * (half + 1.6), 0.4, 0], [k * (half + 4.4), 0.4, 0], [k * (half + 1.6), top, 0]).face([k * (half + 4.4), 0.4, 0], [k * (half + 1.6), 0.4, 0], [k * (half + 1.6), top, 0]);
  }
  s.use(steel);
  for (const [y, z] of [[top - 0.95, -0.7], [top - 0.95, 0.7], [top + 1, -0.7], [top + 1, 0.7]] as const) s.tube([-half, y, z], [half, y, z], 0.07, 0.07, 6);
  s.use(dark).box(half * 2, 1.7, 1.2, 0, top, 0);
  const n = Math.floor((half * 2) / 0.6);
  for (let i = 0; i < n; i++) { const x = -half + 0.3 + i * 0.6, far = Math.abs(x); if (far > 6) for (let j = 0; j < 2; j++) if ((i + j) % 2) s.use(lit([1, 1, 1], 0.2)).box(0.6, 0.6, 1.24, x, top - 0.3 + j * 0.6, 0); }
  // El nombre por los dos lados.
  for (const turn of [0, Math.PI]) s.with({ r: [0, turn, 0], t: [0, top, turn ? -0.7 : 0.7] }, () => { plate(s, 12.4, 2.9, { text: '', tape: true, lean: false, glow: 0.18 }); write(s, 'DA', -3.27, 0.2, 0.05, 9, 1.75, { color: INK, rough: 0.7 }, 0.158, 0.2); write(s, 'KART', 1.64, 0.2, 0.05, 9, 1.75, { color: clay, rough: 0.6 }, 0.158, 0.2); });
  s.use(lit(sun, 0.6)).box(half * 2, 0.08, 1.26, 0, top - 0.88, 0).box(half * 2, 0.08, 1.26, 0, top + 0.88, 0);
  return s.done();
}
