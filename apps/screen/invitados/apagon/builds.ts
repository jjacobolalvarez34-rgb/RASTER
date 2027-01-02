// APAGÓN: cómo se ve cada edificio. El lote mide 34 m con la calle; lo construido cabe en 25.
import { BRICK, CLOTH, CON, Kit, LEAF, MET, PAINT, TILE, WOOD, type Box, type Built, type Ink } from './kit.ts';

type Make = (k: Kit) => void;
const slab = (k: Kit, c: Ink = 'm3'): void => { k.add(0, 0, 0, 25, 0.4, 25, c); };
const yard = (k: Kit): void => { k.add(0, 0, 0, 24.6, 0.12, 24.6, '#6d6a55'); };

// Las siete estructuras grandes del prototipo.
function modular(k: Kit, x: number, z: number, w: number, d: number, top: number, c: Ink): [Box, number] {
  const a = k.el(['trays', 'ribs', 'shade', 'boxes', 'piers']), b = k.el(['trays', 'ribs', 'shade', 'boxes', 'piers', 'blind']);
  let y = 2.5, ox = 0, oz = 0, T: Box = [x, z, w, d];
  while (y < top) {
    const h = k.q(k.rr(6, top > 60 ? 16 : 10)), s = (1 - (0.22 * y) / top) * k.rr(0.82, 1.06);
    ox = k.q(Math.max(-2, Math.min(2, ox + k.rr(-2, 2)))); oz = k.q(Math.max(-2, Math.min(2, oz + k.rr(-2, 2))));
    k.add(x + ox, y, z + oz, w * s - 2, 1.2, d * s - 2, 'm0');
    if (k.r() < 0.16) k.add(x + ox, y + 0.4, z + oz, w * s - 1.4, 0.25, d * s - 1.4, k.el(['l0', 'l0', 'l1', 'l2']), 3);
    T = k.body(x + ox, z + oz, k.q(w * s), k.q(d * s), y + 1.2, h, c, k.r() < 0.75 ? a : b); y += h + 1.2;
  }
  return [T, y];
}
function ziggurat(k: Kit, x: number, z: number, w: number, d: number, top: number, c: Ink, n = 6): [Box, number] {
  const a = k.el(['trays', 'shade', 'boxes']), sx = k.el([-1, 1]), sz = k.el([-1, 1]); let y = 2.5, T: Box = [x, z, w, d];
  for (let i = 0; i < n; i++) { const s = 1 - (i * 0.81) / n, h = k.q((top - 2.5) * (i === n - 1 ? 0.26 : 0.74 / (n - 1))), W = k.q(w * s), D = k.q(d * s); T = k.body(x + (sx * (w - W)) / 2, z + (sz * (d - D)) / 2, W, D, y, h, c, a, 0.7); y += h; for (let f = 0; f < 4; f++) k.face(T, f, 0, y, Kit.len(T, f), 0.9, 0.4, c); if (i < n - 1) for (let t = 0; t < 3; t++) k.tree(T[0] + k.rr(-0.4, 0.4) * W, T[1] + k.rr(-0.4, 0.4) * D, 2.4, y); }
  return [T, y];
}
function slabTower(k: Kit, x: number, z: number, w: number, d: number, top: number, c: Ink): [Box, number] {
  const g = Math.min(9, d * 0.5), a = k.el(['boxes', 'trays', 'shade']);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.add(x - 1.5 + ((i - 1.5) * (w - 5)) / 3, 2.5, z + s * g * 0.3, 1.6, 6, 1.6, c);
  const T = k.body(x - 1.5, z, w - 4, g, 8.5, top - 8.5, c, a), N: Box = [x + w / 2 - 1.5, z - g * 0.1, 4, 5];
  k.body(N[0], N[1], 4, 5, 0, k.q(top * 1.13), c, 'blind', 0.5);
  for (let y = 11; y < top - 3; y += 9) k.add(x + w / 2 - 3.6, y, z - g * 0.1, 3, 2.6, 2.6, c, 1);
  k.add(N[0], k.q(top * 1.13), N[1], 6, 3.5, 7, c); k.roof(N, k.q(top * 1.13) + 3.5, true);
  return [T, top];
}
function cluster(k: Kit, x: number, z: number, w: number, top: number, c: Ink): [Box, number] {
  const q = k.q(w * 0.4), T: Box = [x, z, q, q];
  k.add(x, 0, z, q, top, q, c);
  for (const [i, j] of [[-1, -1], [1, 1]] as const) k.body(x + i * q * 0.62, z + j * q * 0.62, 3, 3, 0, top + k.rr(3, 8), c, 'blind', 0.3);
  for (let y = 7; y < top - 5; y += 4) for (let f = 0; f < 4; f++) for (const a of [-1, 0, 1]) if (k.r() < 0.74) {
    const s = k.q(k.rr(3.5, 6)), v = y + k.el([0, 0, 0.5, 1]);
    k.face(T, f, a * 4.1, v, 3.7, 3.3, s, k.el([c, c, k.el(CON)]), 1); k.face(T, f, a * 4.1, v + 3.3, 4, 0.3, s + 0.3, 'm2');
    if (k.fine > 0.5 && k.r() < 0.4) k.face(T, f, a * 4.1 + k.rr(-1, 1), v + 3.6, 1, 0.9, 1.6, 'm4', 2);
  }
  return [T, top];
}
function gate(k: Kit, x: number, z: number, w: number, d: number, top: number, c: Ink): [Box, number] {
  const q = k.q(w * 0.27), h = k.q(Math.min(20, top * 0.3)), a = k.el(['ribs', 'piers', 'trays']);
  for (const s of [-1, 1]) k.body(x + (s * (w - q)) / 2, z, q, d * 0.8, 2, top - 2 - h, c, k.el(['blind', 'ribs']), 0.8);
  k.add(x, top * 0.36, z, w - q, 4, d * 0.4, c, 1); k.add(x, top * 0.36 - 0.6, z, w - q, 0.6, d * 0.5, c);
  for (let i = 1; i < 4; i++) k.add(x, top - h - i * 1.1, z, w - i * 3, 1.1, d * (1 - 0.12 * i), c);
  return [k.body(x, z, w + 3, d + 3, top - h, h, c, a, 1.4), top];
}
function inverted(k: Kit, x: number, z: number, w: number, d: number, top: number, c: Ink): [Box, number] {
  const n = 5, a = k.el(['trays', 'ribs', 'boxes']); let y = 2.5, T: Box = [x, z, w, d];
  k.body(x, z, k.q(w * 0.5), k.q(d * 0.5), y, top * 0.32, c, 'ribs', 0.6); y += top * 0.32;
  for (let i = 0; i < n; i++) { const s = 0.55 + 0.14 * i, h = k.q((top * 0.68) / n); T = k.body(x, z, k.q(w * s), k.q(d * s), y, h, c, a, 0.8); y += h; }
  for (const [i, j] of [[-1, -1], [1, 1]] as const) k.add(x + i * w * 0.32, 0, z + j * d * 0.32, 2.5, y + 5, 2.5, c);
  return [T, y];
}
/** Techo de sierra, como el de las fábricas. */
function sawtooth(k: Kit, x: number, z: number, w: number, d: number, y: number, n: number, c: Ink): void {
  for (let i = 0; i < n; i++) { const X = x - w / 2 + ((i + 0.5) * w) / n, s = w / n; k.add(X, y, z, s, 0.6, d, c); k.add(X - s * 0.18, y + 0.6, z, s * 0.62, 0.8, d - 0.4, c); k.add(X - s * 0.3, y + 1.4, z, s * 0.36, 0.8, d - 0.6, c); k.add(X + s * 0.14, y + 0.8, z, 0.12, 1.1, d - 1.4, '#1c1c1a', 6); }
}
const lattice = (k: Kit, x: number, z: number, w: number, y0: number, h: number, c: Ink = 'm2'): void => {
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.add(x + (i * w) / 2, y0, z + (j * w) / 2, 0.3, h, 0.3, c);
  for (let y = y0 + 2.4; y < y0 + h; y += 2.6) { for (const g of [-1, 1]) { k.add(x + (g * w) / 2, y, z, 0.18, 0.18, w, c); k.add(x, y, z + (g * w) / 2, w, 0.18, 0.18, c); } }
};
const rocks = (k: Kit, n: number, r: number, c: Ink[] = ['#7d776c', '#6d675d', '#8c867a', '#5f5a52']): void => { for (let i = 0; i < n; i++) { const a = k.rr(0, 6.28), q = k.rr(0, r), s = k.rr(0.8, 3.4); k.add(Math.cos(a) * q, 0, Math.sin(a) * q, s, s * k.rr(0.4, 0.9), s * k.rr(0.7, 1.2), k.el(c)); } };

export const MAKES: Record<string, Make> = {
  caserio(k) {
    yard(k);
    const at: [number, number][] = [[-7.4, -7], [0.8, -8], [8, -4.6], [7, 5.6], [-7.2, 6.2]];
    for (const [x, z] of at) k.house(x + k.rr(-0.6, 0.6), z + k.rr(-0.6, 0.6), k.rr(4.6, 6.2), k.rr(4.4, 5.6), k.rr(2.8, 3.5), k.el(PAINT), k.el(TILE), k.r() < 0.5);
    k.tree(-0.6, 1.4, k.rr(5, 7)); k.tree(1.4, 9.4, k.rr(3.4, 5)); k.lamp(-1.8, -3.6); k.lamp(3.4, 8.8);
    for (const z of [0, 3.4]) k.add(-11 + z * 0.1, 0, z - 1, 0.14, 2, 0.14, WOOD[0]!);
    for (let i = 0; i < 4; i++) k.add(-11, 1.1, -0.7 + i * 0.85, 0.08, 0.8, 0.6, k.el(CLOTH));
    for (let i = 0; i < 3; i++) k.crate(k.rr(2, 5), k.rr(1, 3));
  },
  vecindad(k) {
    slab(k, '#5f5346'); const c = k.el(BRICK), h = 10;
    for (const [x, z, w, d] of [[0, -8.6, 24, 7], [-8.6, 2.6, 7, 14.6], [8.6, 2.6, 7, 14.6]] as Box[]) {
      k.add(x, 0.4, z, w, h, d, c, 8); const T: Box = [x, z, w, d];
      for (let f = 0; f < 4; f++) for (let y = 1.4; y < h - 1; y += 3) for (let a = -Kit.len(T, f) / 2 + 1.3; a < Kit.len(T, f) / 2 - 0.8; a += 2.1) { k.face(T, f, a, y, 1, 1.5, 0.12, '#1d1a17', 6); k.face(T, f, a, y - 0.18, 1.3, 0.18, 0.3, 'c8'); }
      for (let y = 3.4; y < h; y += 3) k.add(x, y, z, w + 0.5, 0.25, d + 0.5, 'c6');
      k.add(x, h + 0.4, z, w + 0.6, 0.8, d + 0.6, 'c4'); k.greeble(T, 0.4, h, 0.5);
      if (k.r() < 0.8) k.tank(x + k.rr(-0.2, 0.2) * w, h + 1.2, z, 2.2);
    }
    for (let i = 0; i < 5; i++) k.add(k.rr(-4, 4), 5 + i * 0.8, 1 + i * 2, 9, 0.05, 0.05, 'm2'); for (let i = 0; i < 9; i++) k.add(k.rr(-4, 4), k.rr(3.8, 7.2), 1 + (i % 5) * 2, 0.7, 0.9, 0.06, k.el(CLOTH));
    k.tree(0, 4, 6); k.lamp(-2.6, 0.5); k.lamp(2.6, 8);
  },
  losa(k) { const c = k.el(CON); slab(k); k.plinth(0, 0, 20, 14, c); const [T, y] = slabTower(k, 0, 0, 22, 16, k.rr(32, 40), c); k.roof(T, y, false); for (let i = 0; i < 5; i++) k.tree(-9 + i * 4.4, 10.6, k.rr(3, 5)); k.lamp(-6, 9); k.lamp(6, 9); },
  colmena(k) { const c = k.el(CON); slab(k); k.plinth(0, 0, 18, 18, c); const [T, y] = cluster(k, 0, 0, 25, k.rr(66, 82), c); k.roof(T, y, true); k.sign(T, y - 14, 8, 8, true); for (let i = 1; i < 5; i++) k.add(0, i * 15, 0, 12, 0.3, 12, 'l2', 3); },

  huerta(k) {
    k.add(0, 0, 0, 24.6, 0.14, 24.6, '#4f3b29');
    for (let i = 0; i < 9; i++) { const z = -10.4 + i * 2.1, g = k.el(LEAF); k.add(-2, 0.1, z, 18, 0.3, 1, '#5d452f'); for (let x = -10.4; x < 6.6; x += k.fine > 0.5 ? 1.15 : 2.2) if (k.r() < 0.92) k.add(x + k.rr(-0.1, 0.1), 0.38, z, 0.75, k.rr(0.4, 1), 0.75, i % 3 === 1 ? k.el(['#7f8a3a', '#96893b']) : g); }
    k.house(9.2, -8, 4.4, 5, 2.7, k.el(WOOD), k.el(TILE), true); k.tree(9.6, 8.6, 5); k.add(9.4, 0, 0.8, 1.8, 1, 1.8, 'c6'); k.add(9.4, 1, 0.8, 1.4, 0.1, 1.4, '#27404a');
    k.add(-1.6, 0, 2, 0.16, 2.3, 0.16, WOOD[1]!); k.add(-1.6, 1.5, 2, 1.7, 0.14, 0.14, WOOD[1]!); k.add(-1.6, 1, 2, 0.6, 0.8, 0.35, CLOTH[0]!); k.add(-1.6, 2.2, 2, 0.75, 0.2, 0.75, '#a88a4a'); k.fence(12.1); k.lamp(6.8, -4.6, 3);
  },
  granja(k) {
    k.add(0, 0, 0, 24.8, 0.14, 24.8, '#54402c');
    for (let i = 0; i < 6; i++) for (let x = -11; x < 11.6; x += k.fine > 0.5 ? 1 : 2) k.add(x, 0.1, 2.4 + i * 1.7, 0.8, k.rr(1, 1.6), 0.8, k.el(['#a18a3c', '#8d8a3a', '#b39a48']));
    const red = '#7a2f22'; k.add(-6, 0, -6.6, 9, 4.6, 8, red, 8); for (let i = 0; i < 5; i++) k.add(-6, 4.6 + i * 0.75, -6.6, 9.8 * [1, 0.9, 0.72, 0.48, 0.2][i]!, 0.8, 8.8, i > 1 ? '#5c5b57' : '#6b6a65'); k.add(-6, 0.1, -2.5, 3.2, 3.4, 0.15, 'c9'); k.add(-6, 4.9, -2.45, 1, 1, 0.12, '#201c18', 6);
    for (const x of [2.8, 7.6]) { k.drum(x, 0, -7.6, 2.1, 12, 'm7'); for (let y = 2; y < 12; y += 2.4) k.drum(x, y, -7.6, 2.2, 0.2, 'm4'); k.drum(x, 12, -7.6, 1.5, 0.9, 'm6'); k.drum(x, 12.9, -7.6, 0.7, 0.8, 'm5'); }
    k.add(5.2, 12.6, -7.6, 6, 0.4, 0.8, 'm3'); k.truck(1, 0.4, true); k.lamp(-0.4, -1.4); k.tree(-11, -1.6, 4.4);
  },
  frigorifico(k) { slab(k); const c = 'c9', T: Box = [0, -2, 23, 17]; k.add(0, 0.4, -2, 23, 15, 17, c); k.rhythm('piers', T, 0.4, 15, 'c7'); k.greeble(T, 1, 14, 0.8); for (let i = 0; i < 6; i++) { k.add(-9 + i * 3.6, 15.4, -5, 2.8, 2, 2.8, 'm6', 2); k.add(-9 + i * 3.6, 17.4, -5, 2, 0.2, 2, 'm1'); } k.roof(T, 15.4, false); for (let i = 0; i < 5; i++) { k.add(-9 + i * 4.5, 0.6, 6.7, 3, 3.2, 0.4, 'm2', 2); k.add(-9 + i * 4.5, 4, 7.2, 3.6, 0.3, 1.6, 'ox'); if (i % 2) k.truck(-9 + i * 4.5, 9.6, false); } k.sign([0, -2, 23, 19], 9.5, 6, 2, false, 60); k.lamp(-11, 11); k.lamp(11, 11); },
  vertical(k) { slab(k); const c = k.el(CON); k.plinth(0, 0, 18, 18, c); let y = 3; const top = k.rr(52, 62); let T: Box = [0, 0, 18, 18]; while (y < top) { const s = 18 - (y / top) * 4; T = [0, 0, s, s]; k.add(0, y, 0, s, 0.6, s, c); k.add(0, y + 0.6, 0, s - 3, 3.4, s - 3, '#251522'); k.add(0, y + 3.5, 0, s - 1.4, 0.2, s - 1.4, k.el(['n2', 'n2', 'n3']), 3); for (let f = 0; f < 4; f++) for (let a = -s / 2 + 0.8; a < s / 2; a += k.fine > 0.5 ? 1.5 : 3) k.face([0, 0, s - 2, s - 2], f, a, y + 0.6, 1, k.rr(0.8, 2.2), 1.2, k.el(LEAF)); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.add((i * s) / 2 - i * 0.5, y, (j * s) / 2 - j * 0.5, 0.9, 4, 0.9, c); y += 4; } k.roof(T, y, true); k.glow(0, top * 0.4, 15, 'ff4fa8', 70); k.glow(15, top * 0.6, 0, '8cf26a', 50); k.sign(T, top - 12, 7, 2, true); },

  pozo(k) { yard(k); k.drum(-4, 0, 3, 1.8, 1.1, 'c5'); k.drum(-4, 1.1, 3, 1.3, 0.06, '#20343c'); for (const g of [-1.5, 1.5]) k.add(-4 + g, 1, 3, 0.2, 2.6, 0.2, WOOD[0]!); for (let i = 0; i < 3; i++) k.add(-4, 3.5 + i * 0.35, 3, 4.4, 0.4, 3.4 - i * 1.1, k.el(TILE), 8); k.tank(5.4, 0, -4.6, 4.4); k.add(1, 0.2, -1, 9, 0.3, 0.3, 'm4'); k.house(-6.6, -7.6, 4.6, 4.4, 2.7, k.el(PAINT), k.el(TILE)); k.tree(8, 7.4, 6); k.tree(-9.6, 9, 4.4); for (let i = 0; i < 4; i++) k.drum(1 + i * 1.3, 0, 4.4, 0.5, 1, 'm5'); k.lamp(-1, 0.6); k.fence(12.1); },
  acueducto(k) { yard(k); for (let i = 0; i < 4; i++) { const x = -9.4 + i * 6.2; k.add(x, 0, 8.6, 1.8, 8, 1.8, BRICK[i % 4]!, 8); if (i < 3) { k.add(x + 3.1, 6.6, 8.6, 4.6, 0.8, 1.6, BRICK[1]!, 8); k.add(x + 1.2, 5.8, 8.6, 0.8, 0.9, 1.6, BRICK[1]!); k.add(x + 5, 5.8, 8.6, 0.8, 0.9, 1.6, BRICK[1]!); } } k.add(0, 8, 8.6, 24, 1.2, 2.2, BRICK[0]!, 8); k.add(0, 9.2, 8.6, 24, 0.1, 1.2, '#2b4650'); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { k.add(i * 3.4 - 2, 0, j * 3.4 - 4, 0.8, 12, 0.8, 'm3'); } for (const y of [4, 8]) { k.add(-2, y, -4, 7.4, 0.3, 0.3, 'm3'); k.add(-2, y, -4, 0.3, 0.3, 7.4, 'm3'); } k.drum(-2, 12, -4, 5, 5.4, 'ox'); for (const y of [12.4, 14.6, 16.8]) k.drum(-2, y, -4, 5.15, 0.3, 'm3'); k.drum(-2, 17.4, -4, 3.6, 0.8, 'm4'); k.drum(-2, 18.2, -4, 1.6, 0.8, 'm3'); k.mast(-2, 19, -4, 3); k.house(8, -7, 5, 6, 3.4, k.el(BRICK), k.el(TILE), true); k.lamp(4, 2); k.tree(9.4, 2.4, 5); },
  bombeo(k) { slab(k); const c = k.el(CON), T = k.body(-4, -3, 14, 16, 0.4, 13, c, 'piers', 1.1); k.roof(T, 13.4, false); for (let i = 0; i < 3; i++) { const z = -7.6 + i * 7.4; k.drum(8, 0.4, z, 3.1, 8, 'c8'); k.drum(8, 8.4, z, 2.6, 0.5, 'm4'); k.add(4, 2 + i, z, 6, 1.3, 1.3, 'ox'); } for (const x of [-9, -5, -1]) { k.add(x, 0.6, 8.6, 1.6, 1.6, 8, 'ox'); k.add(x, 0.4, 10.4, 2.4, 2, 0.8, 'm3'); } k.sign(T, 7, 5, 6, false, 55); k.lamp(3, 11); },
  desaladora(k) { slab(k); const c = k.el(CON); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { k.add(-3.4, 0.8 + j * 2.8, -9 + i * 5, 15, 2.2, 2.2, j % 2 ? 'c9' : 'm7'); for (const x of [-9, -3.4, 2.2]) k.add(x, 0.4 + j * 2.8, -9 + i * 5, 0.6, 2.8, 3, 'm3'); k.add(4.3, 1.1 + j * 2.8, -9 + i * 5, 0.5, 1.6, 1.6, 'l2', 3); } const [T, y] = modular(k, 8, -2, 8, 14, 34, c); k.roof(T, y, true); k.drum(8, 0.4, 9, 3, 11, 'c8'); k.sign(T, 20, 8, 6, true); k.glow(-3, 6, 12, '2f8dff', 50); },

  molino(k) { k.add(0, 0, 0, 24.6, 0.12, 24.6, '#5b6638'); const c = '#c2b59b'; for (let i = 0; i < 6; i++) k.drum(-1, i * 2.3, 0, 3 - i * 0.26, 2.35, c); k.drum(-1, 13.8, 0, 1.9, 1.2, k.el(TILE)); k.drum(-1, 15, 0, 1.1, 0.8, k.el(TILE)); k.add(-1, 0, 3, 1.2, 2.2, 0.4, WOOD[0]!); for (const y of [4.6, 9.2]) k.add(-1, y, 2.55 - y * 0.05, 0.9, 1.2, 0.2, '#201c18', 6); k.add(-1, 13.4, 2.6, 0.6, 0.6, 1.6, WOOD[0]!); for (let i = 0; i < 4; i++) { k.mover(-1, 13.7, 3.5, 0.3, 8.4, 0.2, WOOD[0]!, 1, i / 4); k.mover(-1, 13.7, 3.45, 1.9, 7.6, 0.08, '#d8cfb8', 2, i / 4); } k.house(7.6, -7, 5, 5, 3, k.el(PAINT), k.el(TILE)); k.tree(-9.4, 8.4, 5); k.fence(12.1); k.lamp(3.4, 6); for (let i = 0; i < 4; i++) k.crate(5 + i * 1.6, 3); },
  vapor(k) { slab(k, '#4b443c'); const c = k.el(BRICK), T: Box = [-3, -1.6, 17, 15]; k.add(-3, 0.4, -1.6, 17, 9.4, 15, c, 8); for (let f = 0; f < 4; f++) for (let a = -Kit.len(T, f) / 2 + 2; a < Kit.len(T, f) / 2 - 1; a += 3.4) { k.face(T, f, a, 2.4, 1.7, 4.6, 0.14, '#241a12', 6); k.face(T, f, a - 1.7, 0.4, 0.8, 9.4, 0.5, c, 8); } k.add(-3, 9.8, -1.6, 17.8, 0.7, 15.8, 'c4'); sawtooth(k, -3, -1.6, 17, 14, 10.5, 3, 'm3'); k.chimney(8.4, 0, -8, 27, 2.6, BRICK[1]!, 9); k.chimney(8.4, 0, -1.6, 20, 2, BRICK[0]!, 5); for (let i = 0; i < 26; i++) { const a = k.rr(0, 6.3), q = k.rr(0, 3.4), s = k.rr(0.7, 1.6); k.add(7.6 + Math.cos(a) * q, 0.3, 8 + Math.sin(a) * q, s, s + (3.4 - q) * 0.6, s, 'm0'); } for (let i = 0; i < 8; i++) k.add(5.6 - i * 0.6, 2 + i * 0.85, 6.4 - i * 0.2, 1.2, 0.5, 1.6, 'm3'); k.sign([-3, -1.6, 17, 16], 6.4, 4, 4, false, 45); k.lamp(-11, 10); k.lamp(2, 10.6); },
  central(k) { slab(k); const c = k.el(CON), top = k.rr(50, 60), w = 22, h = k.q(Math.max(12, top * 0.42)), T = k.body(0, -1, w, 20, 0.4, h, c, 'piers', 1.4); const y = h + 0.4; for (let i = 0; i < 3; i++) k.add((i - 1) * w * 0.3, y, -4.6, w * 0.2, 3 + i, 11, c, 2); for (let i = 0; i < 3; i++) { const X = (i - 1) * w * 0.3, H = k.q(top * k.rr(0.78, 1.05)); k.chimney(X, y, 6, H - y, 3.4, c, 9); } for (let i = 0; i < 7; i++) k.add(-w / 2 - 0.9 + i * 1.4, 3 + i * 2.6, -11.4, 3, 2, 2, 'ox'); k.sign(T, h * 0.5, 9, 4, false, 80); k.glow(0, 5, 14, 'ff6a1f', 55); for (let i = 0; i < 4; i++) k.add(-9 + i * 6, 1, 9.6, 3, 2.4, 0.4, 'l0', 3); },
  reactor(k) { slab(k); const c = 'c8'; for (const [x, z, s] of [[-6.4, -5.6, 1], [6.4, 5.6, 0.92]] as const) { for (let i = 0; i < 12; i++) { const t = i / 11, r = (5.7 - 2.6 * Math.sin(Math.min(1, t * 1.25) * 1.45) + (t > 0.8 ? (t - 0.8) * 5 : 0)) * s; k.drum(x, i * 3.1 * s, z, r, 3.2 * s, i % 4 === 3 ? 'c5' : c); } for (let i = 0; i < 8; i++) k.spark(x, 38 * s, z, 6, 0, 0, i / 8); k.drum(x, 37 * s, z, 3, 0.2, 'l2', 3); } k.drum(6, 0.4, -6, 4.4, 9, 'c9'); k.drum(6, 9.4, -6, 3.8, 1.8, 'c8'); k.drum(6, 11.2, -6, 2.6, 1.4, 'c7'); k.drum(6, 4, -6, 4.6, 0.4, 'l2', 3); const T = k.body(-6, 6, 11, 9, 0.4, 14, 'c4', 'ribs'); k.roof(T, 14.4, true); k.glow(6, 9, -13, '5fe3d0', 80); k.glow(0, 6, 0, '5fe3d0', 60); k.sign(T, 8, 5, 4, false); },
  bateria(k) { slab(k); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = -9 + i * 6, z = -8 + j * 7.4; k.add(x, 0.4, z, 4.4, 5, 5.4, k.el(['c8', 'c9', 'm6']), 0); k.add(x, 5.4, z, 3.4, 0.8, 4, 'm3', 2); for (let q = 0; q < 4; q++) k.add(x - 1.3 + q * 0.9, 1.2, z + 2.75, 0.35, 3 * (0.4 + 0.6 * k.r()), 0.12, q % 3 ? 'l2' : 'l0', 3); } for (const x of [-6, 0, 6]) { lattice(k, x, 11, 1.4, 0, 9); k.add(x, 8.6, 11, 4.6, 0.25, 0.25, 'm2'); } k.glow(0, 4, 3, '5fe3d0', 40); },

  cantera(k) { k.add(0, 0, 0, 24.8, 0.2, 24.8, '#8a8172'); for (let i = 0; i < 3; i++) { const R = 11.6 - i * 0.2; for (let a = -R; a < R; a += 2.6) if (k.r() < 0.92 - i * 0.18) { const h = 4.6 - i * 1.3 + k.rr(-0.5, 1); k.add(a, 0, -R + i * 2.6, 2.7, h, 2.7, k.el(['#7d776c', '#8c867a', '#6d675d'])); k.add(-R + i * 2.6, 0, a, 2.7, h * 0.9, 2.7, k.el(['#7d776c', '#8c867a', '#6d675d'])); } } rocks(k, 16, 7); k.add(6, 0, 4, 0.9, 11, 0.9, WOOD[0]!); k.add(3, 10.4, 4, 9, 0.5, 0.5, WOOD[1]!); k.add(-1, 5, 4, 0.08, 5.4, 0.08, 'm2'); k.add(-1, 3.8, 4, 1.6, 1.3, 1.6, '#8c867a'); k.house(8.6, -4, 4.2, 4.4, 2.6, k.el(WOOD), k.el(TILE)); for (let i = 0; i < 6; i++) k.add(4 + (i % 3) * 2, 0, 9 + ((i / 3) | 0) * 2, 1.7, 1.1, 1.5, '#9a9486'); k.lamp(5, 0); k.truck(-2.5, 9, true); },
  ladrillera(k) { k.add(0, 0, 0, 24.8, 0.2, 24.8, '#7a5440'); for (let i = 0; i < 3; i++) { const x = -8 + i * 7.6; for (let j = 0; j < 5; j++) k.drum(x, j * 1.15, -7, 3.3 - j * 0.55, 1.2, k.el(BRICK), 8); k.add(x, 0.2, -3.8, 1.5, 1.9, 0.5, 'l0', 3); k.glow(x, 1.6, -2.4, 'ff7a2a', 26); } k.chimney(9.6, 0, 0.6, 19, 1.9, BRICK[1]!, 7); for (let i = 0; i < 12; i++) for (let y = 0; y < k.ri(1, 3); y++) k.add(-10 + (i % 6) * 3, 0.2 + y * 1.2, 5 + ((i / 6) | 0) * 4, 2.3, 1.1, 1.5, k.el(BRICK), 8); k.add(-3, 0, 1, 12, 3.6, 3.4, 'c6'); k.add(-3, 3.6, 1, 13, 0.4, 4.6, 'm3', 2); k.truck(8, 9, false); k.lamp(-11, 2.6); },
  cementera(k) { slab(k); for (let i = 0; i < 4; i++) { const x = -8.6 + (i % 2) * 6, z = -8 + ((i / 2) | 0) * 6.2; k.drum(x, 0.4, z, 2.8, 22, 'c8'); for (let y = 5; y < 22; y += 5.4) k.drum(x, y, z, 2.95, 0.4, 'c5'); k.drum(x, 22.4, z, 2.2, 1, 'm4'); } k.add(-5.6, 23.4, -4.9, 10, 3, 3.6, 'c6', 1); lattice(k, 6.6, -6, 7, 0, 30, 'm3'); for (let y = 4; y < 29; y += 5) { k.add(6.6, y, -6, 7.6, 0.4, 7.6, 'm3'); k.drum(6.6 + k.rr(-1.4, 1.4), y + 0.4, -6 + k.rr(-1.4, 1.4), 1.7, 3.6, 'c7'); } k.chimney(11, 0, 1.6, 34, 2, 'c6', 7); for (let i = 0; i < 12; i++) k.add(-1 + i * 0.62, 21 - i * 1.5, 3 + i * 0.4, 1.4, 0.7, 1.8, 'm4'); const T = k.body(-2, 7.6, 18, 7, 0.4, 8, k.el(CON), 'piers'); k.roof(T, 8.4, false); k.sign(T, 4, 4, 7, false, 45); for (let i = 0; i < 14; i++) k.add(8.4 + k.rr(-2.2, 2.2), 0.3, 8 + k.rr(-2.4, 2.4), 1.7, k.rr(0.8, 3), 1.7, 'c7'); },
  recicladora(k) { slab(k); const c = k.el(CON), T = k.body(-2, -4, 20, 14, 0.4, 20, c, 'ribs', 1.4); k.roof(T, 20.4, true); for (let i = 0; i < 44; i++) k.add(k.rr(-11, 6), 0.4 + k.rr(0, 1.6), k.rr(5, 11.4), k.rr(0.7, 1.9), k.rr(0.6, 1.5), k.rr(0.7, 1.9), k.el(['ox', '#35566a', '#8a7a3c', '#4a5a4a', '#8c867a', '#a9452e', 'm6'])); for (const x of [-8, 0]) { k.add(x, 0, 8, 0.8, 12, 0.8, 'ox'); k.add(x + 2.6, 11.4, 8, 6, 0.7, 0.7, 'ox'); k.add(x + 5, 6, 8, 0.15, 5.4, 0.15, 'm1'); k.add(x + 5, 5, 8, 1.6, 1.2, 1.6, 'm3'); } k.drum(10, 0.4, 6, 2.4, 15, 'm6'); k.add(-2, 12, 3.4, 20, 0.3, 0.3, 'l2', 3); k.sign(T, 12, 7, 0, false, 70); },

  taller(k) { yard(k); const c = k.el(BRICK); k.add(-3, 0, -4.6, 15, 4.4, 10, c, 8); const T: Box = [-3, -4.6, 15, 10]; for (let f = 0; f < 4; f++) for (let a = -Kit.len(T, f) / 2 + 1.5; a < Kit.len(T, f) / 2 - 1; a += 2.6) k.face(T, f, a, 1.5, 1.5, 1.6, 0.12, '#1f1a15', 6); sawtooth(k, -3, -4.6, 15, 10, 4.4, 3, 'm4'); k.add(-3, 0, 0.6, 3, 3, 0.3, WOOD[1]!); for (let i = 0; i < 9; i++) k.crate(k.rr(-10, 3), k.rr(3.4, 10)); for (let i = 0; i < 6; i++) k.add(8.4, 0.2 + i * 0.32, -4 + (i % 2) * 0.3, 1.8, 0.28, 8, WOOD[i % 3]!); k.chimney(6.6, 0, 3, 9, 1.1, BRICK[1]!, 4); k.truck(-6, 9.4, true); k.lamp(3.6, 2.4); k.tree(9.6, 9.4, 4.6); },
  fabrica(k) { slab(k, '#544c43'); const c = k.el(BRICK), T: Box = [-1.6, -3, 21, 17]; k.add(-1.6, 0.4, -3, 21, 8, 17, c, 8); for (let f = 0; f < 4; f++) for (let a = -Kit.len(T, f) / 2 + 1.7; a < Kit.len(T, f) / 2 - 1; a += 2.8) { k.face(T, f, a, 1.6, 1.9, 4.6, 0.14, '#1f1a15', 6); k.face(T, f, a + 1.4, 0.4, 0.6, 8, 0.4, c, 8); } sawtooth(k, -1.6, -3, 21, 16.4, 8.4, 5, 'm4'); k.chimney(10.8, 0, -9, 24, 2.2, BRICK[0]!, 8); k.chimney(10.8, 0, -4.6, 18, 1.8, BRICK[2]!, 5); for (let i = 0; i < 3; i++) { k.add(-8 + i * 6.4, 0.6, 5.7, 3.4, 3.4, 0.4, 'm2', 2); k.truck(-8 + i * 6.4, 9.6, false); } k.sign([-1.6, -3, 21, 18], 6, 4, k.el([7, 1]), false, 45); k.lamp(-11.4, 8); k.lamp(8, 8); },
  racimo(k) { const c = k.el(CON); slab(k); k.plinth(0, 0, 18, 18, c); const [T, y] = cluster(k, 0, 0, 25, k.rr(36, 46), c); k.roof(T, y, false); k.sign(T, y * 0.6, 7, k.ri(0, 11), k.r() < 0.5); },
  automata(k) { slab(k); const top = k.rr(40, 50); let T: Box = [0, 0, 22, 22]; for (let i = 0; i < 5; i++) { const y = 0.4 + (i * top) / 5, s = i % 2 ? 19 : 22; T = [0, 0, s, s]; k.add(0, y, 0, s, top / 5 - 0.8, s, i % 2 ? 'm2' : 'm3', i % 2 ? 2 : 0); k.add(0, y + top / 5 - 0.8, 0, s - 1, 0.5, s - 1, i % 2 ? 'l2' : 'l0', 3); k.greeble(T, y, top / 5 - 1, 0.8); } for (const [i, j] of [[-1, -1], [1, 1]] as const) { k.add(i * 11, 0, j * 11, 1.6, top + 5, 1.6, 'c8'); k.add(i * 11, top + 1, j * 8, 0.8, 0.8, 8, 'ox'); } k.roof(T, top, true); k.sign(T, top * 0.55, 9, 0, true, 90); k.glow(-15, top * 0.4, 0, '5fe3d0', 80); },

  tienda(k) { k.add(0, 0, 0, 24.6, 0.2, 24.6, '#77705f'); for (let i = 0; i < 4; i++) { const x = -9 + i * 6, h = k.rr(3.4, 6.6), c = k.el(PAINT); k.add(x, 0.2, -5, 5.7, h, 9, c, 8); k.add(x, h + 0.2, -5, 6, 0.5, 9.3, k.el(TILE)); const T: Box = [x, -5, 5.7, 9]; k.face(T, 2, -0.9, 0.7, 2.6, 1.9, 0.12, '#2a2118', 6); k.face(T, 2, 1.7, 0.2, 1.1, 2.3, 0.14, k.el(WOOD)); const t = k.el(CLOTH); for (let q = 0; q < 5; q++) k.add(x - 2.2 + q * 1.1, 2.9 - (q % 2) * 0.02, 0.5, 1.1, 0.16, 2, q % 2 ? '#d9cdb4' : t); if (h > 5) for (const a of [-1.4, 1.4]) { k.face(T, 2, a, 4, 1, 1.3, 0.12, '#201c18', 6); } k.add(x, h + 0.7, -5.4, 1.4, 0.8, 1.4, 'm5', 2); } for (let i = 0; i < 7; i++) k.crate(k.rr(-10, 10), k.rr(1.8, 3)); k.tree(-9, 8.4, 5); k.tree(9, 8.4, 5); for (let i = 0; i < 3; i++) { k.lamp(-5 + i * 5, 6); } k.add(0, 0.3, 9.6, 8, 0.4, 0.8, WOOD[1]!); },
  banco(k) { slab(k, 'c5'); k.add(0, 0.4, 0, 22, 1.2, 19, 'c8'); k.add(0, 1.6, 0, 20.6, 0.6, 17.6, 'c9'); k.add(0, 2.2, -1.4, 18, 10, 13, 'c7'); const T: Box = [0, -1.4, 18, 13]; for (const f of [0, 1, 3]) for (let a = -Kit.len(T, f) / 2 + 2; a < Kit.len(T, f) / 2 - 1; a += 3) for (const y of [3.4, 8]) k.face(T, f, a, y, 1.3, 2.6, 0.14, '#1f1a15', 6); for (let i = 0; i < 6; i++) { const x = -8 + i * 3.2; k.drum(x, 2.2, 7, 0.75, 9, 'c9'); k.add(x, 11.2, 7, 2, 0.6, 2, 'c8'); k.add(x, 2.2, 7, 2, 0.5, 2, 'c8'); } k.add(0, 4, 5.2, 3, 5.6, 0.2, 'l0', 3); k.add(0, 11.8, 1.4, 20.4, 1.5, 16, 'c8'); for (let i = 0; i < 5; i++) k.add(0, 13.3 + i * 0.85, 1.4, 20 - i * 4, 0.9, 15.4, 'c7'); k.sign([0, 1.4, 20, 16.4], 12, 3, 9, false, 45); k.lamp(-10.6, 10.6); k.lamp(10.6, 10.6); k.glow(0, 5, 13, 'ffb45a', 40); },
  oficinas(k) { const c = k.el(CON); slab(k); const w = k.rr(17, 20), top = k.rr(52, 74); k.plinth(0, 0, w, w, c); const [T, y] = modular(k, 0, 0, w, w, top, c); k.roof(T, y, true); k.sign(T, y - k.rr(9, 18), 8, k.ri(0, 11), k.r() < 0.6); if (k.r() < 0.6) k.sign([0, 0, w, w], k.rr(8, 18), 6, k.ri(0, 11), false); },
  bolsa(k) { slab(k); k.plinth(0, 0, 22, 20, 'c6'); const [A, a] = modular(k, -5.6, 0, 10.5, 19, 112, 'c6'); k.roof(A, a, true); const [B, b] = inverted(k, 6, 0, 10, 17, 94, 'c4'); k.roof(B, b, true); for (const y of [34, 56, 78]) { k.add(0, y, 0, 4, 4, 9, 'c5', 1); k.add(0, y - 0.5, 0, 4.4, 0.6, 10, 'm2'); } for (let i = 0; i < 6; i++) { const f = i % 2 ? -1 : 1, y = 24 + i * 11; k.add(0, y, f * 10.6, 15, 2.4, 0.7, 'm0', 4, 12 + i); k.add(0, y - 0.3, f * 10.6, 15.6, 0.3, 1.1, 'm1'); } k.sign(A, 70, 9, 9, true, 90); k.glow(0, 46, 17, 'ffb24a', 120); k.glow(0, 56, -17, '5fe3d0', 110); },

  mercado(k) { k.add(0, 0, 0, 24.6, 0.2, 24.6, '#7d7462'); for (let i = 0; i < 9; i++) { const x = -8 + (i % 3) * 8 + k.rr(-0.5, 0.5), z = -8 + ((i / 3) | 0) * 7.6, c = k.el(CLOTH); if (i === 4) { k.tree(x, z, 7.4); continue; } for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.add(x + a * 2.3, 0.2, z + b * 1.7, 0.16, 2.6, 0.16, WOOD[0]!); for (let q = 0; q < 6; q++) k.add(x - 2.25 + q * 0.9, 2.8 + (q === 2 || q === 3 ? 0.35 : 0), z, 0.9, 0.18, 4.2, q % 2 ? '#d9cdb4' : c); k.add(x, 0.2, z + 0.7, 4, 1, 1.1, k.el(WOOD), 8); for (let q = 0; q < 7; q++) k.add(x - 1.7 + q * 0.56, 1.2, z + 0.7 + k.rr(-0.3, 0.3), 0.42, 0.35, 0.42, k.el(['#b8472f', '#d59b3a', '#5b7338', '#8c5a2b', '#a33a4a'])); k.add(x, 2.4, z, 0.35, 0.35, 0.35, 'l0', 3); if (i % 2) k.spark(x, 2.6, z, 0, 3, 0, 0.1); } for (let i = 0; i < 8; i++) k.crate(k.rr(-11, 11), k.rr(8.8, 11.4)); k.lamp(-11.4, 0); k.lamp(11.4, 0); k.glow(0, 3.4, 3, 'ffb45a', 34); },
  estacion(k) { slab(k, '#55504a'); for (const z of [6, 9.6]) { for (const g of [-0.7, 0.7]) k.add(0, 0.4, z + g, 25, 0.18, 0.16, 'm6'); for (let x = -12; x < 12.4; x += 1.3) k.add(x, 0.34, z, 0.4, 0.12, 2.4, WOOD[2]!); } for (let i = 0; i < 3; i++) { k.add(-8 + i * 7.4, 0.8, 6, 6.6, 0.4, 2.2, 'm2'); if (i) k.container(-8 + i * 7.4, 1.2, 6, true); else k.add(-8, 1.2, 6, 5, 2.6, 2, 'ox'); } const c = k.el(BRICK), T: Box = [-2, -5, 20, 10]; k.add(-2, 0.4, -5, 20, 7, 10, c, 8); for (let i = 0; i < 5; i++) { k.add(-10 + i * 4, 1, 0.1, 2.6, 3.4, 0.2, WOOD[1]!); k.face(T, 3, -8 + i * 4, 3, 1.4, 1.8, 0.12, '#1f1a15', 6); } for (let i = 0; i < 4; i++) k.add(-2, 7.4 + i * 0.6, -5, 21, 0.65, 11.4 - i * 2.7, 'm4', 2); k.add(-2, 4.8, 2, 21, 0.3, 4, 'm3', 2); for (const x of [-10, 6]) k.add(x, 0.4, 3.6, 0.3, 4.4, 0.3, 'm2'); k.add(9.6, 0, -6, 3.4, 13, 3.4, c, 8); k.add(9.6, 13, -6, 4, 0.6, 4, 'c6'); k.add(9.6, 10, -4.2, 2, 2, 0.2, 'l0', 3); for (let i = 0; i < 3; i++) k.add(9.6, 13.6 + i * 0.7, -6, 3.4 - i, 0.7, 3.4 - i, 'm3'); k.sign([-2, -5, 20, 11], 5, 3, 11, false, 40); k.lamp(-11, 3); k.lamp(3, 11.6); },
  portal(k) { const c = k.el(CON); slab(k); const [T, y] = gate(k, 0, 0, 20, 16, k.rr(42, 52), c); k.roof(T, y, true); k.sign(T, y - 10, 8, 5, false, 80); for (let i = 0; i < 4; i++) k.container(-3 + (i % 2) * 6, 0.4 + ((i / 2) | 0) * 2.5, 10.8, true); k.add(0, y * 0.36 - 0.9, 0, 10, 0.25, 8, 'l0', 3); k.truck(0, 0, false); k.lamp(-11, 11); },
  franca(k) { slab(k); for (let i = 0; i < 30; i++) { const col = i % 5, row = ((i / 5) | 0) % 2, y = ((i / 10) | 0); if (k.r() < 0.94) k.container(-9 + col * 2.7, 0.4 + y * 2.5, -7 + row * 6.6, false); } for (const x of [-10.6, 3.6]) { for (const z of [-11, 5]) { k.add(x, 0, z, 1, 26, 1, 'ox'); } k.add(x, 25, -3, 1.2, 1.2, 17, 'ox'); } k.add(-3.4, 26, -3, 15.4, 1.6, 1.6, 'ox'); k.add(-3.4, 24.4, -3, 2.6, 1.8, 2.6, 'm3'); k.add(-3.4, 14, -3, 0.2, 10.4, 0.2, 'm1'); k.container(-3.4, 11.6, -3, false); const [T, y] = modular(k, 8.6, 3, 7, 14, 44, k.el(CON)); k.roof(T, y, true); k.sign(T, 30, 8, 5, true, 90); k.sign(T, 12, 6, 11, false, 70); k.add(-3, 0.5, 11.4, 16, 0.3, 0.3, 'l1', 3); k.glow(-4, 10, 11, 'ffa51c', 70); },

  plaza(k) { k.add(0, 0, 0, 24.8, 0.25, 24.8, 'c7'); for (let i = -3; i <= 3; i++) { k.add(i * 3.6, 0.25, 0, 0.12, 0.03, 24, 'c4'); k.add(0, 0.25, i * 3.6, 24, 0.03, 0.12, 'c4'); } k.drum(0, 0.25, 2, 3.8, 0.7, 'c8'); k.drum(0, 0.9, 2, 3.2, 0.1, '#2e4c57'); k.drum(0, 0.9, 2, 0.7, 2.4, 'c9'); k.drum(0, 3.3, 2, 1.5, 0.3, 'c9'); for (const [x, z] of [[-9, -2], [-9, 5], [-9, 10.4], [9, -2], [9, 5], [9, 10.4], [-3, 10.4], [3, 10.4]] as const) { k.add(x, 0.25, z, 2.4, 0.5, 2.4, 'c5'); k.tree(x, z, k.rr(4.6, 6.6), 0.4); } for (const [x, z] of [[-5.6, 2], [5.6, 2], [0, 7.8]] as const) k.add(x, 0.25, z, x ? 0.8 : 3, 0.5, x ? 3 : 0.8, WOOD[1]!); k.add(0, 0.25, -8.4, 14, 5, 6, k.el(PAINT), 8); const T: Box = [0, -8.4, 14, 6]; for (const f of [0, 1, 2, 3]) for (let a = -Kit.len(T, f) / 2 + 1.4; a < Kit.len(T, f) / 2 - 0.6; a += 2) k.face(T, f, a, 1.6, 1, 1.8, 0.12, '#201c18', 6); k.add(0, 5.25, -8.4, 15, 0.5, 7, k.el(TILE)); k.add(0, 5.75, -8.4, 4, 3, 3, 'c9'); k.add(0, 6.6, -6.8, 1.6, 0.5, 0.2, 'l1', 3); k.add(0, 6.05, -6.8, 0.5, 1.6, 0.2, 'l1', 3); for (const [x, z] of [[-5, -3], [5, -3], [-5, 7], [5, 7]] as const) k.lamp(x, z); },
  escuela(k) { slab(k, 'c5'); const c = k.el(BRICK); for (const [x, z, w, d] of [[-7.6, -2, 8, 20], [4.4, -8, 16, 8]] as Box[]) { const T: Box = [x, z, w, d]; k.add(x, 0.4, z, w, 10, d, c, 8); for (let f = 0; f < 4; f++) for (let y = 1.4; y < 9; y += 3.2) for (let a = -Kit.len(T, f) / 2 + 1.2; a < Kit.len(T, f) / 2 - 0.8; a += 1.8) k.face(T, f, a, y, 1.3, 1.9, 0.12, '#1d1a17', 6); for (const y of [3.6, 6.8]) k.add(x, y, z, w + 0.4, 0.3, d + 0.4, 'c8'); k.add(x, 10.4, z, w + 0.8, 0.7, d + 0.8, 'c7'); k.roof(T, 11.1, false); } k.add(4.4, 0.42, 4, 13, 0.05, 12, '#8a5138'); k.add(4.4, 0.48, 4, 12, 0.03, 0.12, 'c9'); k.add(4.4, 0.48, 4, 0.12, 0.03, 11, 'c9'); for (const z of [-1.6, 9.6]) { k.add(4.4, 0.4, z, 0.2, 3, 0.2, 'm2'); k.add(4.4, 2.8, z, 1.6, 1.1, 0.12, 'c9'); } k.add(-1.6, 0, 9.6, 0.18, 12, 0.18, 'm5'); k.add(-0.2, 9.8, 9.6, 2.6, 1.7, 0.08, 'ox'); k.tree(10.8, 10.6, 5.4); k.tree(-1.6, 1, 5); k.lamp(-2.4, 5); k.lamp(10.6, -2.6); },
  hospital(k) { const c = k.el(['c7', 'c8', 'c9']); slab(k); k.plinth(0, 0, 21, 21, c); const [T, y] = ziggurat(k, 0, 0, 22, 22, k.rr(34, 42), c); k.roof(T, y, false); k.face(T, 2, 0, y - 6, 4, 1.3, 0.5, 'l1', 3); k.face(T, 2, 0, y - 7.35, 1.3, 4, 0.5, 'l1', 3); k.glow(0, 6, 15, 'ffe0b0', 40); },
  ministerio(k) { const c = k.el(CON); slab(k); k.plinth(0, 0, 16, 16, c); const [T, y] = inverted(k, 0, 0, 22, 22, k.rr(56, 68), c); k.roof(T, y, true); k.sign(T, y - 9, 7, 3, false, 80); k.add(0, y * 0.33, 0, 12.4, 0.4, 12.4, 'l0', 3); for (const x of [-10, 10]) { k.add(x, 0, 10, 0.2, 14, 0.2, 'm6'); k.add(x + 1.4, 11, 10, 2.6, 2, 0.08, 'ox'); } },

  parque(k) { k.add(0, 0, 0, 24.8, 0.14, 24.8, '#55683a'); k.add(0, 0.14, 0, 24, 0.04, 1.8, '#8a7a5c'); k.add(-3, 0.14, 0, 1.8, 0.04, 24, '#8a7a5c'); for (let i = 0; i < 6; i++) { const a = i * 1.05; k.drum(6 + Math.cos(a) * 1.4, 0.1, 6 + Math.sin(a), 2.6, 0.08, '#2c4a54'); } for (let i = 0; i < 26; i++) { const x = k.rr(-11.4, 11.4), z = k.rr(-11.4, 11.4); if (Math.abs(z) < 1.8 || Math.abs(x + 3) < 1.8 || Math.hypot(x - 6, z - 6) < 4.6) continue; if (k.r() < 0.25) k.pine(x, z, k.rr(6, 10)); else k.tree(x, z, k.rr(4, 8.4)); } for (let i = 0; i < 20; i++) k.add(k.rr(-12, 12), 0.1, k.rr(-12, 12), 0.7, 0.6, 0.7, k.el([...LEAF, '#a33a4a', '#d59b3a'])); k.lamp(-1.2, 3); k.lamp(-1.2, -7); k.lamp(7, 1.6); },
  radio(k) { slab(k, 'c5'); const c = k.el(BRICK), T: Box = [-5, 3, 13, 13]; k.add(-5, 0.4, 3, 13, 7, 13, c, 8); for (let f = 0; f < 4; f++) for (let a = -5; a < 6; a += 2.4) for (const y of [1.6, 4.8]) k.face(T, f, a, y, 1.4, 1.6, 0.12, '#1d1a17', 6); k.add(-5, 7.4, 3, 13.8, 0.6, 13.8, 'c7'); k.roof(T, 8, false); let y = 0; for (let i = 0; i < 6; i++) { lattice(k, 6.4, -6, 4.6 - i * 0.7, y, 7.4, i % 2 ? 'c9' : 'ox'); y += 7.4; } k.add(6.4, y, -6, 0.3, 8, 0.3, 'm5'); for (let i = 1; i < 6; i++) k.spark(6.4, i * 8.4, -6, 0, 0, 0, 0.02); for (const h of [22, 30]) { k.drum(6.4 + 2, h, -6, 1.2, 0.5, 'c9'); } k.sign([-5, 3, 13, 14], 5, 3, 3, false, 50); k.lamp(3, 10); },
  cuartel(k) { slab(k, 'm3'); const c = k.el(['c2', 'c4']); for (const g of [-1, 1]) { k.add(g * 11, 0.4, 0, 1.6, 6, 22, c); k.add(0, 0.4, g * 11, 22, g > 0 ? 6 : 6, 1.6, c); } for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { k.add(i * 10.6, 0.4, j * 10.6, 4, 11, 4, c); k.add(i * 10.6, 11.4, j * 10.6, 5, 2.6, 5, c, 1); k.add(i * 10.6, 14, j * 10.6, 5.6, 0.4, 5.6, 'm2'); k.add(i * 9, 11, j * 9, 0.8, 0.5, 0.8, 'l2', 3); } const T = k.body(0, -2, 13, 11, 0.4, 11, c, 'piers', 0.8); k.roof(T, 11.4, true); k.add(0, 0.6, 11.9, 5, 4.6, 0.3, 'm1', 2); for (let i = 0; i < 3; i++) k.truck(-6 + i * 5, 6.6, false); k.glow(0, 8, 8, 'dfe9ff', 40); },
  agencia(k) { slab(k, 'm2'); const h = k.rr(32, 40); k.add(0, 0.4, 0, 17, h, 17, 'm1'); const T: Box = [0, 0, 17, 17]; k.rhythm('ribs', T, 0.4, h, 'm2'); for (let y = 6; y < h; y += 7) k.add(0, y, 0, 18.6, 0.5, 18.6, 'm0'); k.face(T, 2, 3.2, h * 0.62, 1.6, 1.8, 1.7, 'l0', 3); k.roof(T, h + 0.4, true); for (const [x, z] of [[-4, 4], [4, -3]] as const) { k.add(x, h, z, 0.5, 3, 0.5, 'm4'); k.drum(x, h + 3, z, 2.4, 0.5, 'c9'); k.drum(x, h + 3.5, z, 1.4, 0.4, 'c8'); } for (const g of [-1, 1]) { k.add(g * 11.8, 0.4, 0, 0.3, 3, 23.6, 'm0', 2); k.add(0, 0.4, g * 11.8, 23.6, 3, 0.3, 'm0', 2); } k.spark(0, h + 14, 0, 3, 0, 0.12, 0.1); },
  vela(k) { slab(k, 'c5'); k.plinth(0, 0, 23, 23, 'c7'); let y = 2.5, w = 22; for (let i = 0; i < 9; i++) { const h = 17 - i * 0.7, T = k.body(0, 0, k.q(w), k.q(w), y, h, i % 2 ? 'c6' : 'c8', i % 3 === 0 ? 'ribs' : i % 3 === 1 ? 'boxes' : 'piers', 1); y += h; k.add(0, y, 0, w + 1.6, 0.8, w + 1.6, 'c9'); k.add(0, y + 0.8, 0, w - 1, 0.5, w - 1, 'l0', 3); y += 1.3; w *= 0.87; for (const f of [0, 1, 2, 3]) if (i < 7) k.face(T, f, 0, y - h * 0.8, 1.2, h * 0.6, 0.4, 'l0', 3); } for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) for (let q = 0; q < 6; q++) k.add(i * (11 - q * 1.3), q * 22, j * (11 - q * 1.3), 2.2, 22, 2.2, 'c5'); k.add(0, y, 0, w, 12, w, 'l0', 3); k.add(0, y + 12, 0, w * 0.6, 7, w * 0.6, 'l0', 3); k.add(0, y + 19, 0, w * 0.28, 6, w * 0.28, 'l0', 3); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.add((i * w) / 2, y - 2, (j * w) / 2, 0.7, 16, 0.7, 'm2'); k.glow(0, y + 8, 14, 'ffbd75', 260); k.glow(14, y + 6, 0, 'ffbd75', 240); k.glow(0, 20, 16, 'ffbd75', 90); k.glow(-16, 20, 0, 'ffbd75', 90); for (let i = 0; i < 5; i++) k.spark(k.rr(-3, 3), y + 14 + i * 2, k.rr(-3, 3), 3, 3, 0.3, 0.02); },
  // Las alternativas: otra manera de resolver lo mismo, y otra silueta para reconocerla de lejos.
  finca(k) {
    k.add(0, 0, 0, 24.6, 0.12, 24.6, '#5b6638'); k.add(0, 0.12, 3, 1.6, 0.05, 18, '#8a7a5c'); const w = k.el(PAINT), t = k.el(TILE);
    k.house(-4.6, -6.4, 11, 6.4, 3.8, w, t); k.house(3.8, -4.2, 5.4, 6, 3.2, w, t, true); for (const x of [-9, -6, -3, 0]) k.add(x, 0, -2.2, 0.24, 2.7, 0.24, WOOD[0]!); k.add(-4.6, 2.7, -2.5, 11.4, 0.25, 1.8, t, 8); k.add(-4.6, 0.1, -2.4, 11, 0.3, 1.8, WOOD[1]!, 8);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = -9.4 + i * 2.8, z = 3 + j * 3; k.tree(x, z, k.rr(2.6, 3.4)); if (k.fine > 0.4) for (let q = 0; q < 3; q++) k.add(x + k.rr(-0.8, 0.8), k.rr(1.4, 2.4), z + k.rr(-0.8, 0.8), 0.24, 0.24, 0.24, k.el(['#d5762b', '#b8472f'])); }
    k.add(7.4, 0.1, 6.4, 7, 0.2, 7.6, '#4f3b29'); for (let i = 0; i < 4; i++) for (let x = 4.6; x < 10.6; x += k.fine > 0.5 ? 1 : 2) k.add(x, 0.3, 3.6 + i * 1.9, 0.6, k.rr(0.4, 0.9), 0.6, k.el(LEAF)); k.tree(9.6, -9, 7); k.drum(9, 0, -1.4, 0.9, 1, 'c6'); k.fence(12.1); k.lamp(1.8, 0.4, 3.4); k.lamp(-10.4, -1.2, 3);
  },
  corral(k) {
    yard(k); k.house(-7, -7.4, 6.6, 5.6, 3, k.el(WOOD), k.el(TILE)); k.add(2.4, 0, -8.4, 8, 2, 4, k.el(WOOD), 8); for (let i = 0; i < 3; i++) k.add(2.4, 2 + i * 0.4, -8.4 - i * 0.5, 8.6, 0.45, 4.4 - i * 1.1, k.el(TILE), 8); for (let i = 0; i < 4; i++) k.add(-0.6 + i * 2, 0.5, -6.3, 1, 0.9, 0.12, '#201c18', 6);
    for (const [x, z, R] of [[-5.4, 5, 5.4], [6.4, 4, 4.6]] as const) { for (const y of [0.4, 0.95]) for (const g of [-1, 1]) { k.add(x, y, z + g * R, R * 2, 0.1, 0.1, WOOD[1]!); k.add(x + g * R, y, z, 0.1, 0.1, R * 2, WOOD[1]!); } for (let a = -R; a <= R + 0.1; a += R / 2) for (const g of [-1, 1]) { k.add(x + a, 0, z + g * R, 0.2, 1.3, 0.2, WOOD[0]!); k.add(x + g * R, 0, z + a, 0.2, 1.3, 0.2, WOOD[0]!); } }
    for (let i = 0; i < 5; i++) { const x = -5.4 + k.rr(-3.6, 3.6), z = 5 + k.rr(-3.6, 3.6), c = k.el(['#d9cdb4', '#6b4c31', '#3a2f27', '#c9bda5']); k.add(x, 0.55, z, 1.7, 0.9, 0.8, c); k.add(x + 1, 1, z, 0.6, 0.6, 0.5, c); for (const [a, b] of [[-0.6, -0.25], [0.6, -0.25], [0.6, 0.25], [-0.6, 0.25]] as const) k.add(x + a, 0, z + b, 0.18, 0.6, 0.18, '#3a2f27'); }
    for (let i = 0; i < 14; i++) { const x = 6.4 + k.rr(-3.8, 3.8), z = 4 + k.rr(-3.8, 3.8); k.add(x, 0.1, z, 0.42, 0.42, 0.34, k.el(['#e4dac4', '#a35a34', '#d9cdb4'])); k.add(x + 0.2, 0.45, z, 0.2, 0.26, 0.2, '#e4dac4'); k.add(x + 0.2, 0.7, z, 0.12, 0.1, 0.12, '#b8472f'); }
    for (let i = 0; i < 5; i++) k.add(-0.2 + (i % 3) * 1.5, ((i / 3) | 0) * 1.1, -2.6, 1.4, 1.1, 1.1, '#c4a254', 8); k.add(-5.4, 0.1, 1.2, 3.4, 0.6, 0.9, 'm4'); k.add(-5.4, 0.66, 1.2, 3, 0.05, 0.6, '#27404a'); k.tree(9.8, -4.4, 6); k.tree(-10.6, -2.2, 4.6); k.lamp(0.6, 2, 3.4);
  },
  carbonera(k) {
    k.add(0, 0, 0, 24.6, 0.14, 24.6, '#4d443a'); const c = k.el(BRICK), T: Box = [-4.6, -4.4, 12, 9]; k.add(-4.6, 0.1, -4.4, 12, 5, 9, c, 8); for (let f = 0; f < 4; f++) for (const a of [-3, 0, 3]) k.face(T, f, a, 1.6, 1.4, 2.2, 0.14, '#241a12', 6); for (let i = 0; i < 4; i++) k.add(-4.6, 5.1 + i * 0.6, -4.4, 13, 0.65, 10 - i * 2.4, 'm3', 2);
    k.chimney(4, 0, -7, 14, 1.5, BRICK[1]!, 6); k.add(5, 0.1, -1.6, 5, 2.6, 3, 'm4'); k.drum(5, 2.7, -1.6, 0.9, 1.4, 'm2'); k.add(7.9, 0.4, -1.6, 0.4, 3.6, 3.6, 'ox'); k.add(8.2, 1.4, -1.6, 0.3, 1.6, 1.6, 'm1'); for (const q of [0, 1.4]) k.add(5 - q, 1.4, 0, 0.6, 0.6, 0.12, 'l0', 3);
    for (let i = 0; i < 30; i++) { const a = k.rr(0, 6.3), q = k.rr(0, 3.6), s = k.rr(0.6, 1.3); k.add(-5 + Math.cos(a) * q, 0.1, 6.4 + Math.sin(a) * q, s, s + (3.6 - q) * 0.45, s, 'm0'); } k.add(-0.6, 0.4, 5, 2.4, 1, 1.4, WOOD[1]!, 8); k.add(-0.6, 1.2, 5, 2, 0.4, 1, 'm0');
    for (const x of [6, 10.8]) { k.add(x, 0, 8.6, 0.3, 8.4, 0.3, WOOD[0]!); k.add(x, 7.4, 8.6, 0.2, 0.2, 2.6, WOOD[0]!); for (const g of [-1, 1]) k.add(x, 7.6, 8.6 + g, 0.16, 0.3, 0.16, 'c9'); } for (const g of [-1, 1]) k.add(8.4, 7.75, 8.6 + g, 4.8, 0.05, 0.05, 'm1'); k.lamp(1.8, 2.4, 3.8); k.tree(-10.4, 10.4, 4.4); k.glow(5, 2, 1.6, 'ffb45a', 18);
  },
  lenador(k) {
    k.add(0, 0, 0, 24.6, 0.12, 24.6, '#55603a'); k.add(1.6, 0.12, 2.4, 12, 0.05, 11, '#7a6547'); k.house(-6.4, -5, 6.4, 5.4, 3, WOOD[1]!, k.el(TILE)); k.add(-1.6, 0, -5, 3, 2.4, 4.6, WOOD[0]!, 8); k.add(-1.6, 2.4, -5, 3.6, 0.3, 5.2, k.el(TILE), 8);
    for (let y = 0; y < 4; y++) for (let i = 0; i < 4 - y; i++) { const x = 7 + (i - (3 - y) / 2) * 1.1; k.add(x, 0.1 + y * 0.92, -2.4, 1, 0.92, 6, y % 2 ? '#6b4c31' : '#5b4028'); k.add(x, 0.26 + y * 0.92, 0.64, 0.7, 0.6, 0.08, '#b98f5c'); }
    for (let i = 0; i < 7; i++) { const x = k.rr(-3, 6), z = k.rr(3.4, 7.4); k.drum(x, 0.1, z, 0.55, k.rr(0.5, 0.9), '#6b4c31'); k.drum(x, 0.72, z, 0.44, 0.24, '#b98f5c'); } k.drum(0.4, 0.1, 0.8, 0.8, 1, '#6b4c31'); k.add(0.4, 1.1, 0.8, 0.14, 1.4, 0.14, '#b98f5c'); k.add(0.6, 2.2, 0.8, 0.7, 0.4, 0.16, 'm6');
    for (let i = 0; i < 12; i++) k.add(-10 + (i % 6) * 0.72, 0.1 + ((i / 6) | 0) * 0.6, 0.6, 0.62, 0.55, 1.6, i % 2 ? '#b98f5c' : '#a9804e'); k.add(4.4, 0.1, 10, 3.2, 0.9, 1.8, WOOD[1]!, 8); for (const g of [-1, 1]) k.drum(4.4 + g, 0.1, 11, 0.5, 0.3, WOOD[0]!);
    for (const [x, z] of [[-10.6, -10], [-4, -10.8], [1.6, -10.4], [6.4, -9.4], [10.8, -8.4], [11, 4.6], [10.6, 9.6], [-10.6, 6], [-9.6, 10.6], [-4.6, 10.8]] as const) k.pine(x + k.rr(-0.5, 0.5), z, k.rr(6.5, 10.5)); k.lamp(-2.4, -0.4, 3.4);
  },
  embarcadero(k) {
    k.add(0, 0, -6, 24.6, 0.4, 12.6, '#7a6a4e'); k.add(0, 0, 6.6, 24.6, 0.14, 12, '#2b4c58'); for (let i = 0; i < 9; i++) k.add(k.rr(-10, 10), 0.15, k.rr(2, 12), k.rr(1.6, 3.4), 0.03, 0.14, '#52808c'); for (let i = 0; i < 9; i++) k.add(k.rr(-12, 12), 0, 0.4 + k.rr(-0.4, 0.6), k.rr(0.8, 1.8), k.rr(0.4, 0.8), k.rr(0.8, 1.4), k.el(['#8c867a', '#7d776c']));
    k.house(-6.6, -7, 7.4, 5.4, 3.2, k.el(PAINT), k.el(TILE)); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.add(5 + a * 3.6, 0.3, -6 + b * 2.4, 0.2, 2.9, 0.2, WOOD[0]!); for (let q = 0; q < 6; q++) k.add(1.9 + q * 1.25, 3.2, -6, 1.25, 0.18, 5.6, q % 2 ? '#d9cdb4' : CLOTH[2]!); for (let i = 0; i < 9; i++) k.crate(k.rr(2.4, 8), k.rr(-8, -4), 0.4); k.add(5, 2.8, -6, 0.35, 0.35, 0.35, 'l0', 3);
    k.add(0, 1, 4.8, 2.6, 0.2, 13, WOOD[1]!, 8); k.add(0, 1, 10.4, 10, 0.2, 2.4, WOOD[1]!, 8); for (let z = 0; z < 12; z += 2.8) for (const g of [-1.1, 1.1]) k.add(g, 0, z, 0.26, 1.9, 0.26, WOOD[0]!); for (const g of [-4.6, 4.6]) k.add(g, 0, 11.4, 0.26, 1.9, 0.26, WOOD[0]!);
    for (const [x, z, c] of [[-3.6, 4.4, '#6b4c31'], [3.6, 5.4, '#b8472f'], [7.8, 6.6, '#3f7f7a'], [-8.4, 7, '#6b4c31']] as const) { k.add(x, 0.1, z, 1.5, 0.7, 4.4, c); for (const g of [-1, 1]) k.add(x, 0.3, z + g * 2.6, 0.8, 0.65, 0.9, c); k.add(x, 0.75, z, 1.1, 0.1, 4, WOOD[2]!); for (let q = 0; q < 3; q++) k.add(x, 0.8, z - 1.2 + q * 1.1, 0.9, k.rr(0.5, 0.9), 0.8, k.el(['#c4a254', '#8c5a2b', '#5b7338', '#b8472f'])); }
    k.tree(10, -10, 6); k.tree(-11, -2.4, 4.6); k.lamp(1.8, 1, 4); k.lamp(-1.6, 10.4, 3.4); k.glow(4, 3, -3, 'ffb45a', 20);
  },
  policia(k) {
    const BLUE = '#2f5d8a', WHITE = '#c9c4b6', T: [number, number, number, number] = [-3.5, -5.5, 16, 11]; slab(k, 'c5');
    k.add(T[0], 0.4, T[1], T[2], 8.4, T[3], 'c8', 1); k.add(T[0], 4, T[1], T[2] + 0.3, 1.1, T[3] + 0.3, BLUE); k.add(T[0], 8.8, T[1], T[2] + 1, 0.6, T[3] + 1, 'c6'); k.roof(T, 9.4, false);
    // La entrada, con su alero azul y la luz de siempre prendida.
    k.add(-5.5, 0.4, 0.8, 5, 3.2, 1.8, 'c9'); k.add(-5.5, 3.6, 1.2, 6, 0.5, 3, BLUE); k.face([-5.5, 0.8, 5, 1.8], 2, 0, 0.7, 2.4, 2.4, 0.15, '#1d1a17', 6);
    for (const s of [-1, 1]) { k.add(-5.5 + s * 3.4, 0.4, 3, 0.25, 3.4, 0.25, 'm2'); k.add(-5.5 + s * 3.4, 3.8, 3, 0.8, 0.8, 0.8, 'l2', 3); }
    // La torre de radio.
    k.add(8.6, 0.4, -8.2, 5, 15, 5, 'c6', 1); k.add(8.6, 12.6, -8.2, 5.3, 1, 5.3, BLUE); k.add(8.6, 15.4, -8.2, 5.8, 0.6, 5.8, 'm2'); k.mast(8.6, 16, -8.2, 9);
    for (const s of [-1, 1]) k.add(8.6 + s * 1.7, 16, -6.4, 0.9, 0.6, 0.9, s > 0 ? 'l1' : 'l2', 3);
    // El patio: las patrullas en batería y el mástil.
    for (let i = 0; i < 6; i++) k.add(-10.2 + i * 3.6, 0.42, 7.6, 0.14, 0.04, 6, 'c9');
    for (let i = 0; i < 5; i++) { if (i === 3) continue; const x = -8.4 + i * 3.6; k.add(x, 0.6, 7.6, 1.9, 0.9, 4.3, WHITE); k.add(x, 0.95, 7.6, 1.96, 0.3, 4.36, BLUE); k.add(x, 1.5, 7.2, 1.6, 0.75, 2.1, '#15181a'); k.add(x, 2.25, 7.2, 1.5, 0.12, 1.7, WHITE); k.add(x, 1.5, 9, 1.7, 0.08, 1.1, BLUE); k.add(x, 1.5, 5.7, 1.7, 0.08, 0.6, BLUE); k.add(x - 0.4, 2.37, 7.2, 0.7, 0.3, 0.5, '#c2301c'); k.add(x + 0.4, 2.37, 7.2, 0.7, 0.3, 0.5, '#1f5fc4'); }
    k.add(9.6, 0.4, 2, 0.18, 10, 0.18, 'm5'); k.add(10.9, 8.5, 2, 2.4, 1.6, 0.08, BLUE); k.tree(10.6, 10.4, 4.6); k.glow(-5.5, 5, 6, 'cfe0ff', 26);
  },
  barricada(k) {
    // Hacia −z queda la vecina: el motor la gira para que mire a la cerca.
    k.add(0, 0, 0, 24.8, 0.12, 24.8, '#6b5f49'); const sack = ['#a8946c', '#b7a47c', '#94825e', '#c2b089'];
    for (let y = 0; y < 4; y++) for (let i = 0; i < 12 - y; i++) k.add(-11.5 + y * 0.95 + i * 1.92, 0.1 + y * 0.72, -10 + (i % 2) * 0.2 + y * 0.16, 1.86, 0.74, 1.5 - y * 0.12, k.el(sack));
    for (const g of [-1, 1]) for (let y = 0; y < 3; y++) for (let i = 0; i < 4 - y; i++) k.add(g * 11.4, 0.1 + y * 0.72, -7.9 + i * 1.75 + y * 0.6, 1.4, 0.74, 1.7, k.el(sack));
    // Un bus viejo atravesado, sin llantas, con tablas en las ventanas.
    k.add(-3.4, 0.35, -5.2, 11.5, 3, 3, '#b8472f'); k.add(-3.4, 1.85, -5.2, 11.6, 0.95, 3.06, '#23201d'); for (let i = 0; i < 6; i++) k.add(-8 + i * 1.9, 1.75, -6.76, 0.5, 1.2, 0.12, '#8a6a42'); k.add(-3.4, 3.35, -5.2, 10.8, 0.22, 2.6, '#8f3a28'); k.add(2.45, 0.9, -5.2, 0.2, 0.5, 2.2, '#d8d2c4');
    for (const x of [-7.2, 0.6]) k.add(x, 0.05, -5.2, 1.3, 0.6, 3.1, '#17181a');
    // Garita con reflector, tablones y llantas.
    for (const [x, z] of [[6.4, -6.6], [9.4, -6.6], [6.4, -3.6], [9.4, -3.6]] as const) k.add(x, 0, z, 0.35, 6.4, 0.35, '#6a4c30'); k.add(7.9, 6.2, -5.1, 4.2, 0.3, 4.2, '#7d5a38'); for (const [x, z, w, d] of [[7.9, -7, 4.2, 0.2], [7.9, -3.2, 4.2, 0.2], [6, -5.1, 0.2, 4], [9.8, -5.1, 0.2, 4]] as const) k.add(x, 6.5, z, w, 1, d, '#8a6a42'); k.add(7.9, 9.2, -5.1, 4.8, 0.25, 4.8, '#4d5358'); for (const x of [6.2, 9.6]) k.add(x, 6.5, -5.1, 0.2, 2.8, 0.2, '#6a4c30');
    k.add(7.9, 7.5, -7.3, 0.8, 0.6, 0.5, 'l0', 3); k.glow(7.9, 7.6, -8, 'ffd9a0', 8); for (let i = 0; i < 9; i++) k.drum(3.6 + (i % 3) * 1.5, 0.1 + Math.floor(i / 3) * 0.5, -8 + (Math.floor(i / 3) % 2) * 0.4, 0.75, 0.5, '#1d1e20');
    // Tambores prendidos y las carpas de los que se quedan de noche.
    for (const [x, z] of [[-9.6, -1.6], [2.8, 0.6], [9.2, 2.2]] as const) { k.drum(x, 0.1, z, 0.7, 1.7, '#7a4030'); k.spark(x, 1.9, z, 4, 0, 0.42, 0.5); k.spark(x + 0.1, 1.9, z, 4, 0, 0.36, 0.8); k.spark(x, 2.8, z, 7, 0, 0.35, 0.4); k.glow(x, 2.6, z, 'ff8a3a', 7); }
    for (const [x, z, c] of [[-7, 6.4, '#5b6a4a'], [0.4, 7.6, '#8f8a78'], [7, 7.2, '#4f6470']] as const) for (let i = 0; i < 4; i++) k.add(x, 0.1 + i * 0.62, z, 5 - i * 1.25, 0.64, 5.4, c); for (let i = 0; i < 7; i++) k.add(k.rr(-11, 11), 0.1, k.rr(1, 11.5), 1.1, 0.9, 1.1, k.el(['#8a6a42', '#7d5a38', '#a8946c']));
  },
  puente(k) {
    // Tres arcos de piedra de orilla a orilla. El río pasa por debajo, así que no lleva piso.
    const tone = ['c4', 'c5', 'c6'] as const, top = 5.2;
    for (const g of [-1, 1]) { k.add(g * 15.2, 0, 0, 4, top, 11, 'c5', 8); for (let i = 0; i < 3; i++) k.add(g * (12.6 - i * 0.4), 0, (i - 1) * 4.2, 1, 1.6 + i * 0.5, 2.6, '#7d776c'); }
    for (const x of [-5.6, 5.6]) { k.add(x, 0, 0, 2.6, top - 1, 9.4, 'c4', 8); for (const g of [-1, 1]) { k.add(x, 0, g * 5.4, 1.7, 2.6, 1.6, 'c6'); k.add(x, 2.6, g * 5.2, 1.1, 0.8, 1.1, 'c5'); } }
    for (const x of [-10.2, 0, 10.2]) for (let i = 0; i < 6; i++) for (const g of [-1, 1]) { const w = 4.4 - i * 0.62; k.add(x + g * (4.6 - w / 2), top - 0.7 - (5 - i) * 0.42 - 0.42, 0, w * 0.55, 0.46, 9.2, tone[i % 3]!); }
    k.add(0, top - 0.7, 0, 34, 0.9, 10, 'c5'); k.add(0, top + 0.2, 0, 34, 0.14, 7.4, 'm2'); for (let i = 0; i < 9; i++) k.add(-15 + i * 3.75, top + 0.34, 0, 1.6, 0.03, 0.2, '#d9cdb4');
    for (const g of [-1, 1]) { k.add(0, top + 0.2, g * 4.6, 34, 1.1, 0.5, 'c4'); k.add(0, top + 1.3, g * 4.6, 34, 0.24, 0.8, 'c6'); for (let i = 0; i < 9; i++) k.add(-16 + i * 4, top + 0.2, g * 4.6, 0.9, 1.7, 0.9, 'c5');
      for (const x of [-12, -4, 4, 12]) { k.add(x, top + 1.9, g * 4.6, 0.18, 3.2, 0.18, 'm1'); k.add(x, top + 5, g * 4.6, 0.6, 0.6, 0.6, 'l0', 3); k.spark(x, top + 5.3, g * 4.6, 0, 3, 0, 0.1); } }
    k.glow(0, top + 4, 0, 'ffb45a', 9);
  },
  taberna(k) {
    k.add(0, 0, 0, 24.6, 0.2, 24.6, '#7d7462'); const w = k.el(PAINT), t = k.el(TILE), T: Box = [-2.6, -5.6, 14, 8.6]; k.add(-2.6, 0.2, -5.6, 14, 3.4, 8.6, BRICK[1]!, 8); k.add(-2.6, 3.6, -5.6, 14.8, 0.35, 9.4, WOOD[0]!); k.add(-2.6, 3.95, -5.6, 14.4, 3.2, 9, w, 8); for (let i = 0; i < 5; i++) k.add(-2.6, 7.15 + i * 0.6, -5.6, 15.4, 0.65, 10 - i * 2, t, 8);
    for (let f = 0; f < 4; f++) for (let a = -Kit.len(T, f) / 2 + 1.6; a < Kit.len(T, f) / 2 - 1; a += 2.7) { k.face(T, f, a, 4.7, 1.1, 1.5, 0.3, '#241a12', 6); if (f !== 2 || Math.abs(a) > 1.4) k.face(T, f, a, 1.2, 1.5, 1.5, 0.14, '#241a12', 6); } for (let a = -6.4; a < 7; a += 2.7) k.add(-2.6 + a, 3.95, -1, 0.24, 3.2, 0.24, WOOD[0]!);
    k.add(-2.6, 0.2, -1.2, 2, 2.6, 0.16, 'l0', 3); k.add(-2.6, 3, 0.2, 5, 0.2, 2.6, CLOTH[0]!); k.chimney(5, 0.2, -8, 9.4, 1.2, BRICK[0]!, 4); k.add(5.2, 3.4, -0.4, 0.14, 0.14, 1.8, 'm1'); k.add(5.2, 2.1, 0.3, 0.12, 1.3, 1.1, CLOTH[1]!);
    for (const [x, z] of [[-8, 4], [-3, 5], [2.4, 4], [-6, 8.6], [0, 9]] as const) { k.drum(x, 0.2, z, 0.9, 0.9, WOOD[1]!); k.drum(x, 1.1, z, 1.2, 0.14, WOOD[0]!); k.add(x, 1.24, z, 0.2, 0.3, 0.2, 'l0', 3); for (const [a, b] of [[-1.7, 0], [1.7, 0], [0, 1.7]] as const) k.add(x + a, 0.2, z + b, 0.6, 0.6, 0.6, WOOD[2]!); }
    for (let i = 0; i < 6; i++) k.drum(8 + (i % 3) * 1.3, 0.2 + ((i / 3) | 0) * 1.3, -4.4, 0.58, 1.25, WOOD[1]!); for (let i = 0; i < 11; i++) k.add(-9 + i * 1.3, 3.8 - Math.sin((i / 10) * 3.14) * 0.6, 6.4, 0.22, 0.22, 0.22, 'l0', 3); for (const x of [-9.4, 4.4]) k.add(x, 0.2, 6.4, 0.2, 3.8, 0.2, WOOD[0]!); k.tree(9.4, 4, 7); k.tree(9, 10, 5); k.lamp(-10.6, 1, 4); k.glow(-2.6, 2.4, 3, 'ffb45a', 34);
  },
  casataller(k) {
    slab(k, '#5f5346'); const c = k.el(BRICK), T: Box = [-3.4, -3, 16, 14];
    k.add(-3.4, 0.4, -3, 16, 12.4, 14, c, 8); k.add(-3.4, 4.6, -3, 16.7, 0.4, 14.7, 'c7'); k.add(-3.4, 12.8, -3, 16.8, 0.7, 14.8, 'c4');
    for (let f = 0; f < 4; f++) { const L = Kit.len(T, f); for (let a = -L / 2 + 1.7; a < L / 2 - 1; a += 2.6) for (const y of [5.9, 9.4]) { k.face(T, f, a, y, 1.1, 1.8, 0.12, '#1d1a17', 6); k.face(T, f, a, y - 0.2, 1.5, 0.2, 0.3, 'c8'); } }
    for (let i = 0; i < 3; i++) { k.add(-8.6 + i * 5.2, 0.5, 4.1, 3.6, 3.4, 0.2, i === 1 ? '#3a2c1f' : k.el(WOOD), i === 1 ? 6 : 8); k.add(-8.6 + i * 5.2, 4, 4.6, 4.2, 0.2, 1.4, k.el(CLOTH)); }
    for (const x of [-7.4, 0.6]) for (const y of [5.4, 8.9]) { k.add(x, y, 4.8, 4.2, 0.25, 1.6, 'c6'); k.add(x, y + 1, 5.5, 4.2, 0.1, 0.1, 'm1'); for (let q = 0; q < 6; q++) k.add(x - 2 + q * 0.8, y + 0.2, 5.5, 0.08, 0.9, 0.08, 'm1'); k.add(x + k.rr(-1, 1), y + 0.4, 5.3, 1.2, 0.7, 0.06, k.el(CLOTH)); }
    k.greeble(T, 5, 7, 0.4); k.tank(-6, 13.5, -5, 2.6); k.chimney(2.6, 13.5, -7, 5, 1, BRICK[1]!, 3);
    k.add(8.6, 0.4, -4, 7, 4.4, 11, k.el(BRICK), 8); sawtooth(k, 8.6, -4, 7, 11, 4.8, 2, 'm4'); k.add(8.6, 0.5, 1.6, 3.4, 3, 0.2, 'l0', 3);
    for (let i = 0; i < 7; i++) k.crate(k.rr(4.6, 11), k.rr(3.4, 6.4)); for (let i = 0; i < 4; i++) k.add(9.4, 0.4 + i * 0.3, 9, 5, 0.26, 1.6, WOOD[i % 3]!); k.truck(-1, 9.6, true); k.tree(-10, 9.6, 5); k.lamp(3.6, 7); k.glow(8.6, 2.4, 4, 'ffb45a', 22);
  },
  jardines(k) {
    k.add(0, 0, 0, 24.8, 0.3, 24.8, '#55683a'); const c = k.el(['c7', 'c8', 'c9']);
    for (const [x, z, s] of [[-7, -7, 1], [5.4, -6.6, 0], [-6.6, 5.4, 2]] as const) for (let j = 0; j < 4; j++) {
      const w = 11 - j * 2.1, X = x + (s === 1 ? -j * 0.4 : j * 0.5), Z = z - j * 0.6, y = 0.3 + j * 3.6; k.add(X, y, Z, w, 3.4, w - 0.6, c, 1); k.add(X, y + 3.4, Z, w + 1.2, 0.35, w + 0.8, 'c5');
      if (j < 3) { for (let q = 0; q < 5; q++) k.add(X - w / 2 + (q + 0.5) * (w / 5), y + 3.7, Z + w / 2 - 0.5, w / 5 - 0.2, k.rr(0.6, 1.3), 1, k.el(LEAF)); for (let q = 0; q < 4; q++) k.add(X + w / 2 - 0.5, y + 3.7, Z - w / 2 + (q + 0.5) * (w / 5), 1, k.rr(0.6, 1.2), w / 5 - 0.2, k.el(LEAF)); if (k.r() < 0.8) k.tree(X + w / 2 - 0.9, Z + w / 2 - 0.9, k.rr(2.6, 3.8), y + 3.6); } else { k.tree(X - 0.6, Z, k.rr(3, 4), y + 3.6); k.add(X + 1.2, y + 3.75, Z - 1, 1.6, 1.4, 1.6, 'c6', 1); }
    }
    k.add(5.6, 0.3, 5.6, 9.6, 0.06, 1.4, 'c6'); k.add(5.6, 0.3, 5.6, 1.4, 0.06, 9.6, 'c6'); k.drum(5.6, 0.3, 5.6, 2, 0.5, 'c8'); k.drum(5.6, 0.75, 5.6, 1.6, 0.1, '#2e4c57');
    for (const [x, z] of [[1.6, 1.8], [9.8, 1.8], [10.4, 9.8], [1.6, 10.2], [9.6, 6], [-0.4, -0.8]] as const) k.tree(x, z, k.rr(4, 6.4)); k.lamp(3.6, 3.6); k.lamp(8, 8); k.lamp(-1.4, 11);
  },
  pesquera(k) {
    k.add(0, 0, -5.6, 24.8, 0.5, 13.6, '#6b5b45'); k.add(0, 0, 7, 24.8, 0.16, 11, '#27424d'); for (let i = 0; i < 9; i++) k.add(k.rr(-11, 9), 0.17, k.rr(2.4, 12), k.rr(1.6, 3.4), 0.03, 0.14, '#4d7480');
    const w = k.el(['#8f4a35', '#4f6f74', '#a08a5a']); k.add(-4, 0.5, -7, 15, 4.6, 8, w, 8); for (let i = 0; i < 4; i++) k.add(-4, 5.1 + i * 0.7, -7, 16, 0.75, 9 - i * 2.2, 'm4', 2);
    const T: Box = [-4, -7, 15, 8]; for (const a of [-5.6, -1.9, 1.9, 5.6]) k.face(T, 2, a, 0.6, 2.4, 2.8, 0.14, WOOD[1]!); for (const f of [0, 1, 3]) for (const a of [-2.4, 0, 2.4]) k.face(T, f, a, 2, 1.2, 1.4, 0.12, '#201c18', 6);
    for (const x of [-8, 0.4, 8.6]) { for (let z = 2.4; z < 12; z += 3) for (const g of [-0.8, 0.8]) k.add(x + g, 0, z, 0.3, 1.5, 0.3, WOOD[0]!); k.add(x, 0.9, 6.4, 2.2, 0.2, 11, WOOD[1]!, 8); }
    for (const [x, z, c] of [[-4, 7.4, '#b8472f'], [4.4, 9, '#4f6f94'], [4.6, 3.6, '#d59b3a']] as const) { k.add(x, 0.1, z, 2.2, 1, 5, c); k.add(x, 0.1, z + 2.8, 1.3, 1.2, 1, c); k.add(x, 1.1, z, 1.8, 0.1, 4.6, WOOD[2]!); k.add(x, 1.1, z - 1, 1.5, 1.7, 1.6, 'c9', 1); k.add(x, 1.1, z + 0.8, 0.14, 4.6, 0.14, WOOD[0]!); k.add(x, 4.6, z, 0.1, 0.1, 2.6, WOOD[0]!); k.spark(x, 5.8, z + 0.8, 0, 3, 0, 0.1); }
    for (let i = 0; i < 4; i++) { k.add(5.6 + i * 1.7, 0.5, -2.4, 0.14, 2.8, 0.14, WOOD[0]!); if (i < 3) for (let q = 0; q < 4; q++) k.add(6.45 + i * 1.7, 1 + q * 0.55, -2.4, 1.5, 0.08, 0.1, k.el(['#3f7f7a', '#c9bda5'])); }
    k.chimney(7.6, 0.5, -8.6, 9, 1.1, BRICK[1]!, 4); k.add(7.6, 0.5, -7.4, 5, 3, 4, k.el(BRICK), 8); for (let i = 0; i < 8; i++) k.crate(k.rr(-10, 4), k.rr(-2.2, 0.4), 0.5); for (let i = 0; i < 4; i++) k.drum(-10.6 + i * 1.2, 0.5, -1, 0.5, 1, 'ox'); k.lamp(3.6, -0.6, 4.4); k.lamp(-11, 0.6, 4.4); k.glow(0, 3, 5, 'ffb45a', 26);
  },
  invernadero(k) {
    k.add(0, 0, 0, 24.8, 0.2, 24.8, '#5b5a46');
    for (let n = 0; n < 3; n++) {
      const x = -8 + n * 7.6, w = 6.4; k.add(x, 0.2, -1.6, w, 0.9, 20, 'c7');
      for (let z = -11; z <= 8; z += k.fine > 0.5 ? 1.9 : 3.8) { for (const g of [-1, 1]) { k.add(x + (g * w) / 2, 1.1, z, 0.18, 2.6, 0.18, 'c9'); k.add(x + g * w * 0.4, 3.7, z, w * 0.24, 0.16, 0.18, 'c9'); k.add(x + g * w * 0.24, 4.5, z, w * 0.24, 0.16, 0.18, 'c9'); k.add(x + g * w * 0.09, 5.1, z, w * 0.22, 0.16, 0.18, 'c9'); } }
      for (const g of [-1, 1]) { k.add(x + (g * w) / 2, 3.6, -1.6, 0.16, 0.16, 19.4, 'c9'); k.add(x + g * w * 0.29, 4.4, -1.6, 0.14, 0.14, 19.4, 'c9'); k.add(x + (g * w) / 2, 1.1, -1.6, 0.06, 1, 19.4, '#86a89f'); k.add(x + g * w * 0.42, 3.8, -1.6, w * 0.17, 0.05, 19.2, '#93b3aa'); }
      k.add(x, 5.3, -1.6, 0.4, 0.2, 19.6, 'c9');
      for (const q of [-1.9, 0, 1.9]) for (let z = -10.4; z < 7.6; z += k.fine > 0.5 ? 1.1 : 2.2) k.add(x + q, 1, z, 1.2, k.rr(0.9, 2), 0.9, k.r() < 0.14 ? k.el(['#b8472f', '#d59b3a']) : k.el(LEAF));
      k.add(x, 4, -1.6, 0.5, 0.12, 18, 'l0', 3); k.add(x, 1.1, 8.5, 2, 2.6, 0.2, 'c9', 6); k.glow(x, 3, -1.6, 'ffc46a', 20);
    }
    k.add(-7, 0.2, 10.8, 6, 3, 2.6, k.el(BRICK), 8); k.chimney(-9.4, 0.2, 10.8, 8, 0.9, BRICK[1]!, 3); k.tank(9.6, 0.2, 10.4, 3); for (let i = 0; i < 6; i++) k.crate(k.rr(-2, 6), k.rr(9.8, 11.6), 0.2); k.lamp(0.4, 11.4);
  },
  reuso(k) {
    slab(k); for (const [x, z, r] of [[-6.4, -6.4, 5], [5.4, -6.4, 5], [-6.4, 5.2, 5]] as const) { k.drum(x, 0.4, z, r, 2.6, 'c7'); k.drum(x, 3, z, r - 0.5, 0.08, '#2f5a5c'); k.drum(x, 3, z, 0.7, 1.6, 'c9'); k.add(x, 4, z, r * 2 + 0.4, 0.3, 0.9, 'm4', 2); k.add(x, 5, z + 0.45, r * 2, 0.1, 0.1, 'm2'); for (let i = 0; i < 6; i++) { const a = i * 1.05; k.add(x + Math.cos(a) * (r - 0.4), 0.4, z + Math.sin(a) * (r - 0.4), 0.8, 3.1, 0.8, 'c5'); } }
    for (const [x, z, w, d] of [[-0.5, -6.4, 3, 1], [-6.4, -0.6, 1, 2.4], [-0.6, 5.2, 3, 1]] as const) k.add(x, 1.2, z, w, 1, d, 'ox');
    const c = k.el(CON), T = k.body(6, 6, 11, 10, 0.4, 17, c, 'ribs', 0.9); k.roof(T, 17.4, false); k.add(6, 6, 6, 12, 0.3, 11, 'n0', 3); k.sign(T, 10, 5, 0, false, 50); for (let i = 0; i < 4; i++) k.drum(-9.6 + i * 2.6, 0.4, 11.4, 0.9, 4.4, 'm6'); k.glow(-1, 5, -1, '2fd8c0', 34); k.lamp(0, 11); k.tree(11, -0.4, 4.4); k.tree(-11.4, -0.6, 4.4);
  },
  represa(k) {
    k.add(0, 0, 0, 24.8, 0.2, 24.8, '#5f5a50'); k.add(0, 0, -8.4, 24.6, 10.2, 7.8, '#27424d'); for (let i = 0; i < 8; i++) k.add(k.rr(-10, 10), 10.2, k.rr(-11.6, -5.4), k.rr(1.6, 4), 0.03, 0.14, '#4d7480');
    for (const g of [-1, 1]) { k.add(g * 12, 0, -7, 1.4, 12, 10.6, 'c5'); rocks(k, 3, 2); }
    for (let i = -4; i <= 4; i++) { const z = -3 + (1 - (i / 4) ** 2) * 1.8; k.add(i * 2.75, 0, z, 2.85, 12, 3.4, 'c7'); k.add(i * 2.75, 0, z + 1.4, 2.85, 7, 2.4, 'c6'); k.add(i * 2.75, 0, z + 2.6, 2.85, 3, 2.2, 'c5'); k.add(i * 2.75, 12, z, 2.85, 0.4, 4.2, 'c8'); k.add(i * 2.75, 12.4, z + 1.9, 2.85, 0.9, 0.16, 'm2'); if (i % 2) k.add(i * 2.75 + 1.3, 2, z + 1.9, 0.7, 10, 1.6, 'c8'); }
    for (const i of [-2, 0, 2]) { const x = i * 2.75, z = -3 + (1 - (i / 4) ** 2) * 1.8; k.add(x, 12.4, z, 2, 3, 2, 'c9', 1); k.add(x, 15.4, z, 2.6, 0.4, 2.6, 'm3'); for (let q = 0; q < 6; q++) k.add(x, 0.2, z + 1.8 + q * 0.62, 1.9, 9.4 - q * 1.75, 0.66, q % 2 ? '#a9c0c2' : '#c3d3d3'); for (let q = 0; q < 3; q++) k.spark(x, 1.4, z + 5.6, 6, 0, 0, q / 3); }
    k.add(0, 0.2, 5, 22, 0.1, 5, '#3b6470'); for (let i = 0; i < 9; i++) k.add(k.rr(-9, 9), 0.3, k.rr(3, 6.8), k.rr(1, 2.4), 0.05, 0.5, '#a9c0c2');
    const T: Box = [0, 10, 19, 4.6]; k.add(0, 0.2, 10, 19, 5.4, 4.6, k.el(BRICK), 8); for (const f of [2, 3]) for (let a = -8; a <= 8; a += 2.7) k.face(T, f, a, 1.4, 1.5, 3, 0.14, '#241a12', 6); k.add(0, 5.6, 10, 19.8, 0.6, 5.4, 'c4'); k.add(0, 6.2, 10, 18, 0.7, 3, 'm3', 2);
    for (const x of [-6, 0, 6]) { k.add(x, 6.9, 10, 1.2, 1.8, 1.2, 'm5', 2); k.add(x, 8.7, 10, 0.2, 1.4, 0.2, 'c9'); } k.add(0, 10, 10, 13, 0.1, 0.1, 'm1'); lattice(k, 11, 10.4, 1.6, 0.2, 13); k.add(11, 12.6, 10.4, 5, 0.25, 0.25, 'm2'); k.glow(0, 5, 13, 'ffb45a', 34); k.lamp(-11, 7.4);
  },
  solar(k) {
    k.add(0, 0, 0, 24.8, 0.14, 24.8, '#6f6a50'); const glass = ['#1a2a49', '#1e3054', '#172441'];
    for (let r = 0; r < 5; r++) for (let i = 0; i < 6; i++) {
      const x = -9.6 + i * 3.55, z = -8.8 + r * 4.3; if (r === 4 && i > 3) continue;
      for (let q = 0; q < 4; q++) { k.add(x, 1 + q * 0.5, z - q * 0.62, 3.3, 0.16, 0.68, glass[(i + r) % 3]!); } k.add(x, 0.98, z + 0.36, 3.34, 0.14, 0.08, 'c9'); k.add(x, 2.62, z - 2.2, 3.34, 0.14, 0.08, 'c9'); k.add(x, 1.9, z - 0.9, 0.08, 0.1, 2.4, 'm6');
      for (const g of [-1.2, 1.2]) { k.add(x + g, 0.1, z - 1.7, 0.14, 2.1, 0.14, 'm5'); k.add(x + g, 0.1, z + 0.1, 0.14, 0.9, 0.14, 'm5'); }
    }
    k.add(7.6, 0.2, 9, 6, 3.4, 5, 'c8', 1); k.add(7.6, 3.6, 9, 6.6, 0.3, 5.6, 'm3'); for (let q = 0; q < 4; q++) k.add(5.6 + q * 1.2, 1, 11.6, 0.4, 1.6, 0.12, q % 2 ? 'l2' : 'l0', 3); for (let i = 0; i < 2; i++) k.add(5.8 + i * 3.4, 3.9, 9, 1.6, 1, 2, 'm5', 2);
    lattice(k, 11.4, 4.6, 1.4, 0, 14); k.add(11.4, 13.4, 4.6, 5, 0.25, 0.25, 'm2'); k.spark(11.4, 14.6, 4.6, 0, 1, 0, 0.02); for (const g of [-1, 1]) { k.add(0, 0.9, g * 12.2, 24.4, 0.08, 0.08, 'm4'); k.add(g * 12.2, 0.9, 0, 0.08, 0.08, 24.4, 'm4'); for (let a = -12; a <= 12; a += 3) { k.add(a, 0, g * 12.2, 0.12, 1.3, 0.12, 'm3'); k.add(g * 12.2, 0, a, 0.12, 1.3, 0.12, 'm3'); } } k.lamp(3.4, 11, 4); k.glow(7, 3, 13, 'dfe9ff', 24);
  },
  aserradero(k) {
    k.add(0, 0, 0, 24.8, 0.18, 24.8, '#6a5237'); const w = WOOD;
    for (const [i, j] of [[-1, -1], [0, -1], [1, -1], [1, 1], [0, 1], [-1, 1]] as const) k.add(-3 + i * 6.4, 0.2, -4 + j * 3.6, 0.6, 5, 0.6, w[0]!); k.add(-3, 5.2, -4, 14.4, 0.5, 8.6, w[2]!); for (let i = 0; i < 4; i++) k.add(-3, 5.7 + i * 0.6, -4, 15, 0.65, 9.4 - i * 2.3, 'm4', 2);
    k.add(-3, 0.2, -4, 12, 1.1, 1.6, 'm3'); k.add(-3, 1.3, -4, 9, 0.8, 0.8, '#a9804e'); k.add(-3, 1.2, -4, 0.12, 2.6, 2.6, 'm7'); k.add(-3, 3.8, -4, 3, 0.3, 0.3, 'l0', 3);
    const pile = (x: number, z: number, n: number): void => { for (let y = 0; y < n; y++) for (let i = 0; i < n - y; i++) { const X = x + (i - (n - y - 1) / 2) * 1.15; k.add(X, 0.2 + y * 0.95, z, 1.05, 0.95, 7.4, y % 2 ? '#6b4c31' : '#5b4028'); k.add(X, 0.35 + y * 0.95, z + 3.72, 0.75, 0.66, 0.08, '#b98f5c'); } };
    pile(8.4, -5, 5); pile(-8.6, 6.8, 4); for (let i = 0; i < 4; i++) for (let y = 0; y < 5; y++) k.add(0.4 + i * 2.7, 0.2 + y * 0.42, 6.6, 2.3, 0.3, 5, k.el(['#b98f5c', '#a9804e', '#c39c68']), 8);
    for (let i = 0; i < 9; i++) { const a = k.rr(0, 6.28), q = k.rr(0, 1.8); k.add(3.6 + Math.cos(a) * q, 0.2, 1 + Math.sin(a) * q, 1.4, 0.4 + (1.9 - q), 1.4, '#c9a878'); }
    k.chimney(-10.4, 0.2, -9, 12, 1.2, BRICK[1]!, 4); for (const [x, z] of [[-6, -10.8], [-1, -11], [4, -10.8], [9, -11], [11.2, 1.4], [11, 11]] as const) k.pine(x, z, k.rr(7, 10)); k.truck(-3, 11, true); k.lamp(5, 3.4); k.lamp(-11, 1);
  },
  laboratorio(k) {
    slab(k); const c = 'c9'; k.plinth(0, 0, 21, 21, 'c7'); for (let i = 0; i < 5; i++) { const y = 2.5 + i * 7, s = 17 - (i % 2) * 2.4, T: Box = [-2, -2, s, s]; k.add(-2, y, -2, s, 5.6, s, c, 1); k.add(-2, y + 5.6, -2, s + 1.8, 0.5, s + 1.8, 'c7'); k.add(-2, y + 6.1, -2, s - 2, 0.9, s - 2, i % 2 ? 'n5' : 'n0', 3); k.greeble(T, y, 5, 0.35); }
    const R: Box = [-2, -2, 17, 17]; k.roof(R, 37.5, true); for (let i = 0; i < 5; i++) { const r = [4.2, 4.7, 4.4, 3.4, 1.9][i]!; k.drum(7.2, 12 + i * 1.9, 7.2, r, 1.95, i % 2 ? 'c9' : 'm7'); } k.drum(7.2, 16.4, 7.2, 4.9, 0.4, 'l2', 3); k.drum(7.2, 0.4, 7.2, 1.6, 11.8, 'c6'); for (const [x, z] of [[4.4, 9.6], [10, 4.8]] as const) k.add(x, 0.4, z, 0.7, 13, 0.7, 'm6');
    for (let i = 0; i < 3; i++) { k.drum(-9 + i * 3.4, 2.5, 9.6, 1.2, 7, 'm7'); k.drum(-9 + i * 3.4, 9.5, 9.6, 0.8, 0.6, 'm4'); k.spark(-9 + i * 3.4, 10.4, 9.6, 6, 0, 0, i / 3); } k.sign(R, 28, 7, 6, true, 80); k.glow(7, 14, 14, '5fe3d0', 70); k.glow(-2, 20, 11, '2f8dff', 50);
  },
  casino(k) {
    slab(k, 'c2'); k.add(0, 0.4, 0, 24, 7.6, 23, 'c3', 1); for (const y of [1.6, 6.6]) k.add(0, y, 0, 24.5, 0.18, 23.5, y > 2 ? 'n2' : 'n4', 3); k.add(0, 8, 0, 25, 0.7, 24, 'c5');
    const top = k.rr(38, 46), c = k.el(['c2', 'c4']), T: Box = [-2.4, -2.6, 14, 14]; k.add(-2.4, 8.7, -2.6, 14, top - 8.7, 14, c, 1); k.rhythm('shade', T, 8.7, top - 8.7, c); for (let f = 0; f < 4; f++) { k.face(T, f, 0, 9.4, 1.1, top - 11, 1.9, f % 2 ? 'n2' : 'n4', 3); }
    k.drum(-2.4, top, -2.6, 6.6, 3, 'c6'); k.drum(-2.4, top + 0.8, -2.6, 6.8, 0.5, 'n4', 3); k.drum(-2.4, top + 3, -2.6, 4.4, 1.6, 'c7'); k.mast(-2.4, top + 4.6, -2.6, 12);
    k.add(0, 0.4, 12.2, 9, 5, 0.3, 'l0', 3); k.add(0, 5.4, 12.6, 12, 1.2, 2.4, 'm1'); for (let i = 0; i < 12; i++) k.add(-5.5 + i, 5.7, 13.9, 0.5, 0.5, 0.15, i % 2 ? 'l0' : 'n4', 3); k.sign([-2.4, -2.6, 14, 14], top * 0.52, 10, 3, true, 110); k.sign([0, 0, 24, 24.4], 8.6, 6, 5, false, 90); for (const [x, z] of [[-9.4, 10.6], [9.4, 10.6], [9.4, -9]] as const) { k.drum(x, 8.7, z, 1.6, 3, 'c4'); k.drum(x, 11.7, z, 1.3, 1, 'n2', 3); } k.glow(0, 4, 16, 'ffa51c', 46); k.glow(12, 20, -2, 'ff2f9e', 44);
  },
  muelle(k) {
    k.add(0, 0, -5, 24.8, 1, 15, 'c4'); k.add(0, 0, 7.6, 24.8, 0.16, 9.6, '#27424d'); for (let x = -11; x < 12; x += 3.2) { k.add(x, 0.2, 2.7, 1, 0.9, 0.5, '#1c1c1a'); k.add(x + 1.4, 1, 2, 0.4, 0.6, 0.4, 'ox'); } for (let i = 0; i < 7; i++) k.add(k.rr(-10, 10), 0.17, k.rr(3.6, 12), k.rr(1.6, 3.4), 0.03, 0.14, '#4d7480');
    k.add(-1, 0.1, 8, 19, 2.2, 5.4, '#6a3226'); k.add(9.4, 0.1, 8, 2.4, 2.8, 3.6, '#6a3226'); k.add(-1, 2.3, 8, 18.6, 0.2, 5, 'm3'); for (let i = 0; i < 2; i++) for (let y = 0; y < (i ? 1 : 2); y++) { k.container(-4.6 + i * 6.6, 2.5 + y * 2.5, 6.8, true); k.container(-4.6 + i * 6.6, 2.5 + y * 2.5, 9.3, true); } k.add(-9.2, 2.3, 8, 2.6, 4.4, 4, 'c9', 1); k.add(-9.2, 6.7, 8, 3.2, 0.3, 4.6, 'm2'); k.mast(-9.2, 7, 8, 4);
    for (const x of [-6, 6.4]) { for (const g of [-1.6, 1.6]) for (const z of [-3, 1.4]) k.add(x + g, 1, z, 0.6, 14, 0.6, 'ox'); k.add(x, 8, -0.8, 3.8, 0.5, 5, 'ox'); k.add(x, 15, 1.8, 1.2, 1.2, 18, 'ox'); k.add(x, 16.2, -2, 0.5, 5, 0.5, 'ox'); for (let q = 0; q < 6; q++) k.add(x, 16.2 + q * 0.76, 7 - q * 1.6, 0.14, 0.86, 1.7, 'm2'); k.add(x, 13.2, 4, 2, 1.8, 2, 'c9', 1); k.add(x, 7.6, 7.6, 0.12, 7.4, 0.12, 'm1'); k.add(x, 7.2, 7.6, 3, 0.4, 1.6, 'm3'); k.spark(x, 16.6, 10.6, 0, 1, 0, 0.02); }
    const c = k.el(BRICK), T: Box = [-1, -9, 21, 6.4]; k.add(-1, 1, -9, 21, 6.4, 6.4, c, 8); for (let i = 0; i < 5; i++) { k.add(-9.4 + i * 4.2, 1.2, -5.7, 2.6, 3.4, 0.2, WOOD[1]!); k.face(T, 3, -8 + i * 4, 3.4, 1.4, 1.8, 0.12, '#1f1a15', 6); } for (let i = 0; i < 4; i++) k.add(-1, 7.4 + i * 0.6, -9, 22, 0.65, 7.4 - i * 1.8, 'm4', 2); k.sign([-1, -9, 21, 7], 5.2, 3, 6, false, 45); k.container(0.4, 1, -2.4, true); k.lamp(0.4, 1.6, 6); k.lamp(-11.4, -3, 6); k.glow(0, 5, 5, 'ffb45a', 40);
  },
  cine(k) {
    slab(k, 'c4'); const c = k.el(['#8a5138', '#6f3d2c', '#9c7f74']), T: Box = [0, -2.6, 19, 16]; k.add(0, 0.4, -2.6, 19, 13, 16, c, 8); k.greeble(T, 3, 9, 0.35); k.add(0, 13.4, -2.6, 19.8, 0.8, 16.8, 'c6'); k.add(0, 14.2, -5, 11, 3, 9, 'm3', 2);
    for (let i = 0; i < 5; i++) k.add(-8 + i * 4, 0.4, 5.9, 1.4, 16 - Math.abs(i - 2) * 1.8, 1.2, 'c8'); k.add(0, 5, 7.6, 16, 1.5, 4, 'm0'); k.add(0, 4.9, 7.6, 15.4, 0.12, 3.6, 'l0', 3); for (let i = 0; i < 16; i++) { k.add(-7.5 + i, 5.1, 9.7, 0.42, 0.42, 0.14, i % 2 ? 'l0' : 'l1', 3); k.add(-7.5 + i, 6, 9.7, 0.42, 0.42, 0.14, i % 2 ? 'l1' : 'l0', 3); } k.add(0, 6.5, 8.6, 12, 2, 0.4, '#e9dcc0', 3);
    for (const x of [-4.6, 0, 4.6]) { k.add(x, 0.5, 5.6, 3, 3.6, 0.25, 'l0', 3); k.add(x, 0.5, 5.8, 0.2, 3.6, 0.2, 'm1'); } k.add(-8.9, 0.6, 5.7, 1.6, 2.8, 0.2, CLOTH[0]!); k.add(8.9, 0.6, 5.7, 1.6, 2.8, 0.2, CLOTH[2]!); k.sign([0, -2.6, 19, 17.4], 8.6, 7, 10, true, 70); for (let i = 0; i < 3; i++) k.tree(-9 + i * 9, 11.2, 4); k.lamp(-10.8, 9); k.lamp(10.8, 9); k.glow(0, 3.4, 12, 'ffc46a', 54);
  },
  universidad(k) {
    k.add(0, 0, 0, 24.8, 0.3, 24.8, '#55683a'); const c = 'c8'; for (const g of [-1, 1]) { const T: Box = [g * 8.6, -1, 7, 19]; k.add(g * 8.6, 0.3, -1, 7, 13, 19, c, 0); for (let f = 0; f < 4; f++) for (const y of [1.6, 5.6, 9.6]) for (let a = -Kit.len(T, f) / 2 + 1.3; a < Kit.len(T, f) / 2 - 0.8; a += 2) k.face(T, f, a, y, 1.1, 2.5, 0.12, '#1d1a17', 6); for (const y of [4.7, 8.7]) k.add(g * 8.6, y, -1, 7.5, 0.3, 19.5, 'c6'); k.add(g * 8.6, 13.3, -1, 7.8, 0.8, 19.8, 'c6'); k.greeble(T, 1, 11, 0.25); }
    k.add(0, 0.3, -7.6, 11, 15, 9, c, 0); for (let i = 0; i < 5; i++) { k.drum(-4.4 + i * 2.2, 1.4, -1.8, 0.6, 10, 'c9'); } k.add(0, 0.3, -2, 11, 1.1, 3, 'c7'); k.add(0, 11.4, -2.2, 11.4, 1.2, 3, 'c7'); for (let i = 0; i < 4; i++) k.add(0, 12.6 + i * 0.7, -2.2, 10.6 - i * 2.8, 0.75, 2.8, 'c7'); k.add(0, 2, -3, 3, 5.4, 0.2, 'l0', 3);
    k.drum(0, 15.3, -7.6, 4.6, 4.4, 'c9'); for (let i = 0; i < 8; i++) { const a = i * 0.785; k.add(Math.cos(a) * 4.4, 16, -7.6 + Math.sin(a) * 4.4, 0.8, 2.6, 0.8, i % 2 ? 'l0' : 'c7', i % 2 ? 3 : 0); } for (let i = 0; i < 6; i++) k.drum(0, 19.7 + i * 0.95, -7.6, [4.8, 4.6, 4.1, 3.3, 2.2, 1][i]!, 1, '#3f7f6c'); k.drum(0, 25.4, -7.6, 0.7, 2.4, 'c9'); k.mast(0, 27.8, -7.6, 4);
    k.add(0, 0.3, 5, 2, 0.06, 14, 'c6'); k.add(0, 0.3, 5, 9, 0.06, 1.8, 'c6'); for (const [x, z] of [[-3, 2.4], [3, 2.4], [-3, 8], [3, 8], [-3.4, 11.2], [3.4, 11.2]] as const) k.tree(x, z, k.rr(3.8, 5.6)); k.lamp(-1.6, 6.6); k.lamp(1.6, 3.4); k.glow(0, 6, 1, 'ffc46a', 40); k.glow(0, 18, -1, 'ffe0b0', 34);
  },
  estadio(k) {
    slab(k, 'c4'); k.add(0, 0.4, 0, 15, 0.2, 12.4, '#3f6b35'); for (let i = 0; i < 6; i += 2) k.add(-6.2 + i * 2.5, 0.6, 0, 2.4, 0.03, 12.2, '#4a7a3e'); k.add(0, 0.64, 0, 0.14, 0.03, 11.6, 'c9'); for (const g of [-1, 1]) { k.add(g * 7, 0.64, 0, 0.14, 0.03, 11.6, 'c9'); k.add(0, 0.64, g * 5.8, 14, 0.03, 0.14, 'c9'); k.add(g * 6.9, 0.6, 0, 0.12, 1.1, 2.4, 'c9', 2); } k.drum(0, 0.62, 0, 1.4, 0.04, '#5c8a50');
    for (let j = 0; j < 5; j++) { const a = 8 + j * 0.92, b = 6.8 + j * 1.08, h = 1.2 + j * 1.75, c = j % 2 ? 'c6' : 'c7'; for (const g of [-1, 1]) { k.add(g * a, 0.4, 0, 0.94, h, b * 2, c); k.add(0, 0.4, g * b, a * 2 - 0.9, h, 1.08, c); for (let q = 0; q < 9; q++) { if (k.r() < 0.75) k.add(g * a, 0.4 + h, -b + 1 + q * ((b * 2 - 2) / 8), 0.5, 0.45, 0.9, k.el(CLOTH)); if (k.r() < 0.75) k.add(-a + 1.2 + q * ((a * 2 - 2.4) / 8), 0.4 + h, g * b, 0.9, 0.45, 0.5, k.el(CLOTH)); } } }
    for (let i = 0; i <= 8; i++) for (const g of [-1, 1]) { k.add(g * 12, 0.4, -11.6 + i * 2.9, 0.9, 11, 0.7, 'c8'); k.add(-11.6 + i * 2.9, 0.4, g * 12, 0.7, 11, 0.9, 'c8'); } for (const g of [-1, 1]) { k.add(g * 11.5, 11.4, 0, 2.4, 0.5, 25, 'c9'); k.add(0, 11.4, g * 11.5, 20.6, 0.5, 2.4, 'c9'); k.add(g * 10.4, 11.2, 0, 0.2, 0.2, 20, 'l0', 3); k.add(0, 11.2, g * 10.4, 20.6, 0.2, 0.2, 'l0', 3); k.add(g * 12.3, 5, 0, 0.3, 0.4, 24, 'l1', 3); k.add(0, 5, g * 12.3, 24, 0.4, 0.3, 'l1', 3); }
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { k.add(i * 11.4, 0.4, j * 11.4, 0.7, 21, 0.7, 'm3'); k.add(i * 11.4, 21, j * 11.4, 2.6, 2.6, 2.6, 'm1'); k.add(i * 11.4, 21.3, j * 10.05, 2.3, 2, 0.14, 'l2', 3); k.add(i * 10.05, 21.3, j * 11.4, 0.14, 2, 2.3, 'l2', 3); } k.sign([0, 0, 24.6, 24.6], 6, 4, 4, false, 60); k.glow(0, 8, 0, 'dfe9ff', 60);
  },
};

/** Lo que crece solo en un lote vacío. */
export function wild(terrain: string, seed: number, fine: number, near: boolean): Built {
  const k = new Kit(seed, fine, 1);
  const n = (v: number): number => Math.round(v * (0.45 + 0.55 * fine));
  if (terrain === 'wood') for (let i = 0; i < n(24); i++) { const x = k.rr(-15, 15), z = k.rr(-15, 15); if (k.r() < 0.4) k.pine(x, z, k.rr(6, 11)); else k.tree(x, z, k.rr(4.6, 9)); }
  else if (terrain === 'ore') { rocks(k, n(24), 15); for (let i = 0; i < n(5); i++) { const x = k.rr(-9, 9), z = k.rr(-9, 9), h = k.rr(2.6, 6); k.add(x, 0, z, k.rr(3, 6), h, k.rr(3, 6), '#7d776c'); k.add(x + 0.7, h, z - 0.5, k.rr(1.6, 3), k.rr(1, 2.4), k.rr(1.6, 3), '#8c867a'); k.add(x + 1.4, h * 0.4, z + 1.6, 0.5, 0.5, 2.4, 'ox'); } }
  else if (terrain === 'fertile') { for (let i = 0; i < n(26); i++) k.add(k.rr(-15, 15), 0, k.rr(-15, 15), k.rr(0.5, 1.6), k.rr(0.3, 0.9), k.rr(0.5, 1.4), k.el(['#5d7a34', '#6f8a3a', '#83943f'])); if (near) k.tree(k.rr(-10, 10), k.rr(-10, 10), 5); }
  else if (terrain === 'river') { for (let i = 0; i < n(5); i++) k.add(k.rr(-14, 14), 0, k.rr(-16, 16), k.rr(0.6, 1.8), k.rr(0.3, 0.9), k.rr(0.6, 1.6), k.el(['#7d776c', '#6d675d'])); }
  else { for (let i = 0; i < n(8); i++) k.add(k.rr(-15, 15), 0, k.rr(-15, 15), k.rr(0.4, 1.1), k.rr(0.2, 0.7), k.rr(0.4, 1), k.el(['#6c7a42', '#77753f', '#5f6b3a'])); if (k.r() < 0.5) k.tree(k.rr(-12, 12), k.rr(-12, 12), k.rr(3.6, 6)); }
  return k.out;
}
/** Andamio y torre de la grúa mientras hay obra. El brazo gira: va en alive.ts. */
export function crane(seed: number, h: number): Built {
  const k = new Kit(seed, 1, 2), H = h + 9;
  lattice(k, 10.6, -10.6, 1.5, 0, H, '#f2b632'); k.out.top = H;
  for (let i = 0; i < 8; i++) k.crate(k.rr(-12, 12), k.r() < 0.5 ? -12 : 12);
  for (let y = 0; y < Math.min(h, 40); y += 2.6) for (const g of [-1, 1]) { k.add(g * 12.4, y + 2.4, 0, 0.7, 0.12, 24.6, WOOD[1]!); k.add(0, y + 2.4, g * 12.4, 24.6, 0.12, 0.7, WOOD[1]!); }
  for (let a = -12; a <= 12; a += 4) for (const g of [-1, 1]) { k.add(g * 12.4, 0, a, 0.14, Math.min(h, 40), 0.14, 'm4'); k.add(a, 0, g * 12.4, 0.14, Math.min(h, 40), 0.14, 'm4'); }
  return k.out;
}
/** Una ciudad en el horizonte. `size` de 0 a 1. */
export function skyline(seed: number, size: number, era: number): Built {
  const k = new Kit(seed, 0.2, era), n = Math.round(14 + size * 60);
  for (let i = 0; i < n; i++) { const a = k.rr(0, 6.28), q = Math.sqrt(k.r()) * (60 + 90 * size), x = Math.cos(a) * q, z = Math.sin(a) * q * 0.6, w = k.rr(9, 20), h = k.rr(6, 14) + (era - 1) * k.rr(4, 26) * (1 - q / 170); k.u = k.rr(0.02, 0.9); k.add(x, 0, z, w, h, w * k.rr(0.7, 1.2), k.el(CON), 1); if (k.r() < 0.4) k.add(x, h, z, w * 0.6, h * 0.4, w * 0.6, k.el(CON), 1); if (h > 24) k.spark(x, h * 1.4 + 6, z, 0, 0, 0, 0.02); }
  return k.out;
}
/** Colinas de cubos alrededor del valle. */
export function hills(seed: number): Built {
  const k = new Kit(seed, 1, 1);
  for (let i = 0; i < 90; i++) { const a = (i / 90) * 6.283 + k.rr(-0.03, 0.03), q = k.rr(470, 780), h = k.rr(8, 34) * (0.4 + q / 700), w = k.rr(60, 130); k.add(Math.cos(a) * q, -2, Math.sin(a) * q, w, h, w * k.rr(0.6, 1), k.el(['#4a5535', '#56603a', '#4f5638'])); k.add(Math.cos(a) * q + k.rr(-10, 10), h - 3, Math.sin(a) * q, w * 0.6, h * 0.5, w * 0.5, k.el(['#4f5a38', '#5d6340', '#6a6a52'])); }
  for (let i = 0; i < 260; i++) { const a = k.rr(0, 6.283), q = k.rr(378, 470), x = Math.cos(a) * q, z = Math.sin(a) * q; k.pine(x, z, k.rr(7, 14)); }
  return k.out;
}
void MET;
