// Fondos de RISCO (beta), estilo Noche. La profundidad sale de capas con niebla: lo lejano se
// funde con el color de la niebla y lo cercano es casi negro, con detalle en los bordes. Las
// capas son altas porque la subida tiene varias salas apiladas: cada sala muestra un trozo, y
// las capas lejanas se mueven menos (paralaje vertical y un poco horizontal).
//
//   node scripts/risco-fondos.mjs            -> capas en apps/screen/public/risco/fondo/
//   node scripts/risco-fondos.mjs --preview  -> además una vista armada en .tmp/risco/fondos.png
//
// Colores: mezclas del azul de la marca con negro y un toque de magenta muy apagado en las
// plantas lejanas (el magenta vivo es solo del cristal). Usa el núcleo de codixel (MIT).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const req = createRequire(import.meta.url);
const P = (() => { const m = { exports: {} }; new Function('module', 'exports', 'require', fs.readFileSync(path.join(ROOT, '.claude/skills/codixel/core/pixel.js'), 'utf8'))(m, m.exports, req); return m.exports; })();
const OUT = path.join(ROOT, 'apps/screen/public/risco/fondo');
fs.mkdirSync(OUT, { recursive: true });

const arr = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const BLUE = arr('#2E6BFF'), BLUE_T = arr('#5C8BFF'), MAG = arr('#FF3DCB'), BLACK = [0, 0, 0];
const shade = (c, k) => P.mix(c, BLACK, 1 - k); // k = cuánto del color queda (0 negro)
const col = (c) => P.col(c);

// Medidas: la vista es 640×368 y la subida tiene 5 salas. Cada capa se corre `depth` por sala.
const VIEW_W = 640, VIEW_H = 368, ROOMS = 5;
const layerSize = (depth, margin) => ({ w: VIEW_W + margin * 2, h: Math.ceil(VIEW_H + (ROOMS - 1) * VIEW_H * depth) + margin });

// Niebla: más clara arriba (hacia la cumbre hay luz), muy oscura abajo.
const fogAt = (v) => P.mix(shade(BLUE, 0.11), shade(BLUE, 0.42), Math.pow(1 - v, 1.2)); // v: 0 arriba, 1 abajo

const rnd = P.rng(7);
const R = (a, b) => a + rnd() * (b - a);

// ---- Capa lejana: cielo de niebla, torres, una tubería grande, cables, haces de luz ----
function far() {
  const { w, h } = layerSize(0.12, 32);
  const b = new P.Buf(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = fogAt(y / h);
    const n = P.fbm(x * 0.01, y * 0.02, 3, 3) - 0.5; // nubes de niebla
    b.pset(x, y, col(P.mix(c, shade(BLUE_T, 0.5), P.clamp(n * 0.5 + 0.08 * P.bt(x, y)))));
  }
  const sil = (y, k) => col(P.mix(fogAt(y / h), BLACK, k));
  // Torres: rectángulos con ventanas, antenas y vigas; más oscuras cuanto más abajo empiezan.
  for (let i = 0; i < 9; i++) {
    const tw = Math.round(R(26, 70)), tx = Math.round(R(-10, w - 20)), top = Math.round(R(h * 0.05, h * 0.75));
    for (let y = top; y < h; y++) {
      const k = 0.22 + 0.05 * (i % 3);
      for (let x = tx; x < tx + tw; x++) b.pset(x, y, sil(y, k));
      // ventanas: huecos de niebla en una cuadrícula, algunas rotas
      if ((y - top) % 14 > 3 && (y - top) % 14 < 10) for (let x = tx + 4; x < tx + tw - 4; x += 9) if (P.hash(x, Math.floor((y - top) / 14), i) > 0.45) for (let q = 0; q < 4; q++) b.pset(x + q, y, sil(y, 0.1));
    }
    // corona rota y antena
    for (let x = tx; x < tx + tw; x++) { const d = Math.round(P.fbm(x * 0.2, i, 2, 5) * 10); for (let y = top - d; y < top; y++) b.pset(x, y, sil(y, 0.22)); }
    const ax = tx + Math.round(tw * R(0.2, 0.8));
    b.line(ax, top - 10, ax, top - 10 - R(20, 60), sil(top, 0.25), 1);
  }
  // Tubería grande en arco, como un acueducto.
  const cx = w * 0.62, cy = h * 0.42, r = 150;
  for (let a = Math.PI; a < Math.PI * 2; a += 0.004) {
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.6;
    for (let t = -9; t <= 9; t++) b.pset(Math.round(x), Math.round(y + t), sil(y, Math.abs(t) > 7 ? 0.3 : 0.24));
  }
  for (let x = cx - r; x < cx + r; x += 22) b.rect(Math.round(x), Math.round(cy), Math.round(x) + 5, h, sil(cy, 0.24));
  // Cables colgando entre torres.
  for (let i = 0; i < 7; i++) {
    const x0 = R(0, w), x1 = x0 + R(80, 240), y0 = R(h * 0.05, h * 0.8), sag = R(10, 40);
    for (let x = x0; x < x1; x++) { const u = (x - x0) / (x1 - x0); b.pset(Math.round(x), Math.round(y0 + Math.sin(u * Math.PI) * sag), sil(y0, 0.3)); }
  }
  // Haces de luz diagonales, tramados.
  for (let i = 0; i < 5; i++) {
    const x0 = R(0, w), wd = R(14, 40);
    for (let y = 0; y < h; y++) for (let x = Math.round(x0 + y * 0.35); x < x0 + y * 0.35 + wd; x++) {
      if (P.bt(x, y) < 0.22 * (1 - y / h)) { const c = P.unpack(b.get(x, y) || 0); b.pset(x, y, col(P.mix(c, BLUE_T, 0.18))); }
    }
  }
  return b;
}

// ---- Capa media: ruinas con textura de ladrillo y piedra, vigas, tuberías, cadenas, árboles coral ----
function mid() {
  const { w, h } = layerSize(0.35, 48);
  const b = new P.Buf(w, h);
  const fog = (y) => fogAt(y / h);
  const rampAt = (y) => [P.mix(fog(y), BLACK, 0.4), P.mix(fog(y), BLACK, 0.3), P.mix(fog(y), BLACK, 0.2), P.mix(P.mix(fog(y), BLUE_T, 0.14), BLACK, 0.06)].map(col);
  const rock = P.rockHeight({ sx: 22, sy: 10, seed: 4, crack: 0.12 });
  // Pilares y muros en ruinas con huecos.
  const solids = [];
  for (let i = 0; i < 11; i++) {
    const pw = Math.round(R(26, 80)), px = Math.round(R(-20, w)), top = Math.round(R(0, h - 120)), ph = Math.round(R(120, 420));
    solids.push([px, top, pw, ph]);
  }
  const inside = (x, y) => solids.some(([px, top, pw, ph]) => {
    if (x < px || x >= px + pw || y < top || y >= top + ph) return false;
    const edge = P.fbm(x * 0.08, y * 0.08, 2, 9) * 14; // bordes comidos
    if (y < top + edge || x < px + edge * 0.4 || x >= px + pw - edge * 0.4) return false;
    // huecos (ventanas rotas)
    const hole = P.fbm(x * 0.03, y * 0.03, 3, 21);
    return hole < 0.66;
  });
  for (let y = 0; y < h; y++) {
    const pal = rampAt(y);
    P.surface(b, { height: rock, cols: pal, mask: inside, y0: y, y1: y + 1, relief: 3, ambient: 0.35 });
  }
  // Vigas horizontales y tuberías.
  for (let i = 0; i < 14; i++) {
    const y = Math.round(R(0, h)), x0 = Math.round(R(-40, w)), len = Math.round(R(60, 260)), th = rnd() < 0.5 ? 4 : 7;
    const [c0, , c2, c3] = rampAt(y);
    b.rect(x0, y, x0 + len, y + th, c2);
    b.rect(x0, y, x0 + len, y + 1, c3);
    b.rect(x0, y + th - 1, x0 + len, y + th, c0);
    if (th === 7) for (let x = x0 + 6; x < x0 + len; x += 18) b.rect(x, y - 1, x + 2, y + th + 1, c3); // anillos de tubería
    else for (let x = x0; x < x0 + len - 8; x += 8) b.line(x, y + th, x + 8, y + th + 6, c0, 1); // celosía
  }
  // Cadenas y raíces colgando.
  for (let i = 0; i < 22; i++) {
    const x = Math.round(R(0, w)), y0 = Math.round(R(0, h)), len = Math.round(R(20, 110)), c = rampAt(y0)[1];
    for (let y = y0; y < y0 + len; y++) b.pset(x + Math.round(Math.sin(y * 0.05 + i) * 2), y, (y % 4 === 0 && i % 2) ? rampAt(y0)[3] : c);
  }
  // Árboles coral: ramas finas con hojas en magenta muy apagado y fundido con la niebla.
  for (let i = 0; i < 7; i++) {
    const x = Math.round(R(20, w - 20)), base = Math.round(R(h * 0.15, h));
    const leaf = [0.5, 0.68, 0.85].map((k) => col(P.mix(P.mix(fog(base), MAG, 0.42), BLACK, 1 - k)));
    P.branchTree(b, { x, base, trunk: R(28, 60), width: 3, depth: 5, spread: 0.85, decay: 0.72, up: 0.2, clumpR: 4, tipClumps: true, cols: leaf, bark: i % 3 === 0 ? rampAt(base).slice(0, 3) : leaf, seed: 100 + i }); // la mayoría, árboles coral
  }
  return b;
}

// ---- Capa cercana: siluetas casi negras de plantas, raíces y cadenas, sobre todo en los bordes ----
function near() {
  const { w, h } = layerSize(0.7, 64);
  const b = new P.Buf(w, h);
  const dark = [col(shade(BLUE, 0.05)), col(shade(BLUE, 0.08)), col(shade(BLUE, 0.12))];
  // Enredaderas largas desde arriba de cada tramo.
  for (let i = 0; i < 60; i++) {
    const x0 = R(0, w), y0 = R(0, h), len = R(30, 160), side = x0 < w * 0.25 || x0 > w * 0.75;
    if (!side && rnd() < 0.7) continue; // el centro queda más limpio para jugar
    for (let t = 0; t < len; t++) {
      const x = Math.round(x0 + Math.sin(t * 0.06 + i) * 4), y = Math.round(y0 + t);
      b.pset(x, y, dark[1]);
      if (t % 7 === 0) { b.pset(x + 1, y, dark[2]); b.pset(x - 1, y + 1, dark[2]); b.pset(x + 2, y + 1, dark[0]); }
    }
  }
  // Matorrales en los costados.
  for (let i = 0; i < 26; i++) {
    const left = i % 2 === 0, x = left ? R(-20, 90) : R(w - 90, w + 20), y = R(0, h), r = R(14, 40);
    b.blob(x, y, r, dark[0], 0.9, 0.5);
    for (let k = 0; k < 18; k++) { const a = R(0, Math.PI * 2), d = R(r * 0.7, r * 1.15); b.blob(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, R(2, 5), dark[1], 1, 0.4); }
  }
  // Cadenas gruesas.
  for (let i = 0; i < 6; i++) {
    const x = Math.round(rnd() < 0.5 ? R(10, 120) : R(w - 120, w - 10)), y0 = Math.round(R(0, h)), len = Math.round(R(60, 200));
    for (let y = y0; y < y0 + len; y += 5) { b.rect(x - 1, y, x + 2, y + 3, dark[2]); b.rect(x, y + 1, x + 1, y + 2, 0); }
  }
  return b;
}

// ---- Textura de los bloques: piedra y ladrillo que se repite sin costura (128×128) ----
function blocks() {
  const S = 128, b = new P.Buf(S, S);
  const per = (x, y, s) => { // ruido periódico en S
    let v = 0;
    for (let k = 1; k <= 4; k++) for (let j = 0; j < 3; j++) {
      const a = P.hash(k, j, s) * 6.28, fx = Math.round(P.hash(k, j, s + 1) * 4 * k) + 1, fy = Math.round(P.hash(k, j, s + 2) * 4 * k);
      v += Math.sin(((x * fx + y * fy) / S) * 6.28 + a) / k;
    }
    return v * 0.25;
  };
  const height = (x, y) => {
    const xx = ((x % S) + S) % S, yy = ((y % S) + S) % S;
    const row = Math.floor(yy / 8), off = row % 2 ? 8 : 0, bx = Math.floor((xx + off) / 16) % 8;
    const mx = (xx + off) % 16, my = yy % 8;
    const mortar = mx === 0 || my === 0 ? -0.9 : 0;
    const tilt = (P.hash(bx, row, 3) - 0.5) * 0.06 * mx + (P.hash(bx, row, 4) - 0.5) * 0.08 * my;
    const broken = per(xx, yy, 9) > 0.32 ? -0.6 : 0; // ladrillo roto: se ve la piedra
    return mortar + tilt + broken + per(xx, yy, 5) * 0.8;
  };
  const pal = [shade(BLUE, 0.04), shade(BLUE, 0.07), shade(BLUE, 0.11), shade(BLUE, 0.16), shade(BLUE_T, 0.2)].map(col);
  P.surface(b, { height, cols: pal, relief: 2.4, ambient: 0.3 });
  return b;
}

// ---- Niebla que se mueve (se repite a lo ancho): azul con transparencia ----
function fogTex() {
  const W = 320, H = 96, b = new P.Buf(W, H);
  const f = P.tile((x, y) => P.fbm(x * 0.02, y * 0.05, 3, 31), W);
  const c = arr('#193B8C');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = f(x, y) * Math.sin((y / H) * Math.PI); // se apaga arriba y abajo
    const a = P.clamp((v - 0.32) * 1.6) * 0.55;
    if (a > 0.02 && P.bt(x, y) < a * 1.6) b.pset(x, y, P.col(c) & 0x00ffffff | (Math.round(a * 255) << 24));
  }
  return b;
}

const layers = { lejos: far(), medio: mid(), cerca: near(), bloques: blocks(), niebla: fogTex() };
for (const [name, buf] of Object.entries(layers)) P.save(buf, path.join(OUT, `${name}.png`));
fs.writeFileSync(path.join(OUT, 'fondo.json'), `${JSON.stringify({ rooms: ROOMS, view: { w: VIEW_W, h: VIEW_H }, layers: { lejos: { depth: 0.12, margin: 32 }, medio: { depth: 0.35, margin: 48 }, cerca: { depth: 0.7, margin: 64 } } }, null, 2)}\n`);
console.log('fondos en', path.relative(ROOT, OUT));

if (process.argv.includes('--preview')) {
  // Vista armada de la sala 1 y la 3, como se verían sin bloques.
  const view = (room) => {
    const v = new P.Buf(VIEW_W, VIEW_H);
    for (const [name, depth, margin] of [['lejos', 0.12, 32], ['medio', 0.35, 48], ['cerca', 0.7, 64]]) {
      const L = layers[name], oy = L.h - VIEW_H - Math.round(room * VIEW_H * depth) - (name === 'lejos' ? 0 : 0);
      for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) { const c = L.get(x + margin, y + oy - (L.h - (VIEW_H + (ROOMS - 1) * VIEW_H * depth) - margin > 0 ? 0 : 0)); if (c) v.pset(x, y, c); }
    }
    return v;
  };
  fs.mkdirSync(path.join(ROOT, '.tmp/risco'), { recursive: true });
  P.save(P.sheet([{ buf: view(0), label: 'SALA 1', scale: 1 }, { buf: view(4), label: 'SALA 5', scale: 1 }, { buf: layers.bloques, label: 'BLOQUES', scale: 2 }], { cols: 2, gap: 8 }), path.join(ROOT, '.tmp/risco/fondos.png'));
}
