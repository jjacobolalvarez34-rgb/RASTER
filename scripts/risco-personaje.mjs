// Personaje de RISCO (docs/juegos/RISCO.md), desde el boceto del dueño: un gato babosa.
// El cuerpo son formas fundidas (cabeza, pecho, lomo, cola) y cada animación las mueve; así un
// cambio de proporción vale para todos los cuadros. Sombreado en bandas planas y contorno de color
// (en el proyector el negro no da luz: un contorno negro desaparece sobre fondo oscuro).
//
//   node scripts/risco-personaje.mjs            -> hojas del juego en apps/screen/public/risco/
//   node scripts/risco-personaje.mjs --preview  -> además hoja ampliada y GIF en .tmp/risco/
//
// Usa el núcleo de codixel (.claude/skills/codixel, MIT). La raíz es de módulos ES, así que se
// evalúa como CommonJS a mano.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const req = createRequire(import.meta.url);
const P = (() => { const m = { exports: {} }; new Function('module', 'exports', 'require', fs.readFileSync(path.join(ROOT, '.claude/skills/codixel/core/pixel.js'), 'utf8'))(m, m.exports, req); return m.exports; })();
const PREVIEW = process.argv.includes('--preview');
const dir = path.join(ROOT, '.tmp/risco') + '/';
const arr = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const hex = (h) => P.col(arr(h));
const mx = (a, b, u) => P.col(P.mix(arr(a), arr(b), u));

// Rampa del cuerpo: blanco de la marca con sombras hacia el azul (mezclas, no colores inventados).
const SKINS = {
  blanco: { ramp: [mx('#5C8BFF', '#000000', 0.45), mx('#F2F2F2', '#5C8BFF', 0.62), mx('#F2F2F2', '#5C8BFF', 0.3), hex('#F2F2F2')], lit: mx('#5C8BFF', '#000000', 0.45), shade: mx('#2E6BFF', '#000000', 0.72) },
  azul: { ramp: [mx('#2E6BFF', '#000000', 0.55), mx('#2E6BFF', '#000000', 0.2), hex('#5C8BFF'), mx('#5C8BFF', '#F2F2F2', 0.45)], lit: mx('#2E6BFF', '#000000', 0.55), shade: mx('#2E6BFF', '#000000', 0.8) },
};
const VISOR = { on: hex('#00FF85'), off: hex('#5A5A5A') };
const G = 29; // fila del piso en el lienzo de 30 (antes del contorno)

function render(p, skin) {
  const S = SKINS[skin], k = 0.8, M = new Uint8Array(30 * 30);
  const Hf = (x, y) => { let s = 0, any = false; for (const q of p.prims) { const h = P.shapeHeight(q, x, y); if (h > 0) { s += Math.exp(h / k); any = true; } } return any ? k * Math.log(s) : 0; };
  for (let y = 0; y < 30; y++) for (let x = 0; x < 30; x++) if (!(p.ground && y > G) && Hf(x, y) > 0.35) M[y * 30 + x] = 1;
  let mask = P.smoothMask(M, 30, 30);
  // Orejas dentro de la silueta, para que tengan el mismo contorno y la misma luz.
  const [hx, hy, , ry] = p.head, e = p.ears ?? 0, up = p.earUp ?? 0;
  const tmp = new P.Buf(30, 30), ON = P.rgb(255, 255, 255);
  const ca = Math.cos(p.ang ?? 0), sa = Math.sin(p.ang ?? 0);
  const rot = ([x, y]) => [hx + (x - hx) * ca - (y - hy) * sa, hy + (x - hx) * sa + (y - hy) * ca];
  if (p.ears !== null) for (const side of [-1, 1]) {
    const bx0 = hx + side * 0.9, bx1 = hx + side * 3.9, by0 = hy - ry + 0.6, by1 = hy - ry + 2.2;
    const tx = hx + side * 3.2 - e * 2.4, ty = hy - ry - 2.9 - up + e * 1.3;
    tmp.poly([[bx0, by0], [tx, ty], [bx1, by1]].map(rot), ON);
  }
  for (let i = 0; i < 900; i++) if (tmp.px[i]) mask[i] = 1;
  const m = (x, y) => x >= 0 && y >= 0 && x < 30 && y < 30 && mask[y * 30 + x];
  // Luz desde arriba a la izquierda: borde de luz, cuerpo, sombra abajo y a la derecha.
  const o = new P.Buf(30, 30);
  for (let y = 0; y < 30; y++) for (let x = 0; x < 30; x++) {
    if (!m(x, y)) continue;
    let c = 2;
    if (!m(x, y + 1) || !m(x + 1, y) || (p.ground && y >= G) ) c = 1;
    else if (!m(x, y + 2) || !m(x + 2, y + 1)) c = 1;
    if (!m(x, y - 1) || (!m(x - 1, y) && m(x, y + 1))) c = c === 1 && !m(x + 1, y) ? 1 : 3;
    if (p.ground && y >= G && !m(x - 1, y)) c = 1;
    o.pset(x, y, S.ramp[p.flash ? 3 : c]);
  }
  if (p.eyePts) { // ojos sueltos (nado en diagonal o en vertical): dos píxeles con su sombra
    for (const [x, y] of p.eyePts) { const X = Math.round(x), Y = Math.round(y); if (o.get(X - 1, Y)) o.pset(X - 1, Y, S.lit); o.pset(X, Y, VISOR[p.visor ?? 'on']); if (!p.blink) o.pset(X, Y + 1, VISOR[p.visor ?? 'on']); }
    return P.selout(o, p.flash ? S.ramp[2] : S.lit, S.shade);
  }
  // Ojos = visor del dash.
  const ex = p.eyes ?? [hx - 0.6, hx + 2.6], eh = p.blink ? 1 : 2, eyy = Math.round(hy - 0.6 + (p.blink ? 0.6 : 0));
  const EYE = 'borde';
  if (EYE === 'banda') { // visor: franja oscura detrás de los ojos
    const x0 = Math.round(Math.min(...ex)) - 1, x1 = Math.round(Math.max(...ex)) + 1;
    for (let x = x0; x <= x1; x++) for (let j = 0; j < 2; j++) if (o.get(x, eyy + j)) o.pset(x, eyy + j, S.shade);
  } else if (EYE === 'borde') { // un píxel oscuro detrás y debajo de cada ojo
    for (const x of ex) { const X = Math.round(x); for (let j = 0; j < eh; j++) if (o.get(X - 1, eyy + j)) o.pset(X - 1, eyy + j, S.lit); }
  }
  if (p.eyes !== null) for (const x of ex) for (let j = 0; j < eh; j++) o.pset(Math.round(x), eyy + j, VISOR[p.visor ?? 'on']);
  return P.selout(o, p.flash ? S.ramp[2] : S.lit, S.shade);
}

// ---- Poses ----
const C = P.cap, E = P.ell;
function idle(bre = 0, tail = 0) {
  const hx = 19, hy = 18.2 + bre, rx = 5.6 + bre * 0.3, ry = 5 - bre * 0.2;
  return { head: [hx, hy, rx, ry], ground: true, prims: [E(hx, hy, rx, ry), C(19, 21, 18.5, 26.5, 4.4 + bre * 0.2, 4.6), C(16, 25.5, 6, 27.6, 4.2, 2.6), C(6, 27.6, 1.5 + tail, 28.4, 2.6, 1.3)] };
}
function stretch(s) {
  const hx = 19 - s * 1.5, hy = 18.5 - s * 7.5, rx = 5.2 - s * 0.6, ry = 4.6 - s * 0.2;
  return { head: [hx, hy, rx, ry], ground: true, earUp: s * 0.6, prims: [E(hx, hy, rx, ry), C(hx, hy + 2, 18, 26.5, 4.2 - s * 1.1, 4.6 - s * 0.5), C(16, 25.5, 7 + s * 3, 27.6, 4 - s * 0.6, 2.4), C(7 + s * 3, 27.6, 2.5 + s * 4, 28.4, 2.4, 1.2)] };
}
function run(k, n = 6) {
  const ph = (k / n) * Math.PI * 2, e = (1 + Math.sin(ph)) / 2; // 1 = estirado, 0 = encogido
  const hx = 21 + 3.5 * (e - 0.5), hy = 20.5 + e * 0.8, tx = 3 + 4.5 * (1 - e), hump = 3.2 * (1 - e);
  const mxp = (hx + tx) / 2 - 1;
  return { head: [hx, hy, 5, 4.3 - e * 0.3], ears: 0.8, ground: true, eyes: [hx + 0.2, hx + 3], prims: [E(hx, hy, 5, 4.3 - e * 0.3), C(hx - 1, hy + 1.5, mxp, 24.5 - hump, 4.2, 4 - e * 0.5), C(mxp, 24.5 - hump, tx + 2, 27.4, 4 - e * 0.5, 2.4), C(tx + 2, 27.4, tx - 1.5 - e * 1.5, 28.4, 2.4, 1.2)] };
}
function dash(f) {
  const D = [
    { x: 17, y: 23, rx: 5.6, ry: 5.2, v: 'on', ears: 0.6 },   // se encoge
    { x: 16, y: 21, rx: 7.2, ry: 3.8, v: 'off', ears: 1.4 },  // bala
    { x: 16, y: 21, rx: 7.6, ry: 3.6, v: 'off', ears: 1.6 },
    { x: 17, y: 22, rx: 6, ry: 4.6, v: 'off', ears: 0.9 },    // se abre
  ][f];
  return { head: [D.x + 1, D.y - 0.5, D.rx - 1, D.ry], ears: D.ears, ground: false, visor: D.v, eyes: [D.x + 1.5, D.x + 4], prims: [E(D.x, D.y, D.rx, D.ry), C(D.x - D.rx + 1.5, D.y + 0.5, D.x - D.rx - 2.5 - f, D.y + 1.2, 1.8, 0.9)] };
}
function jump(f) {
  if (f === 0) { const p = idle(1.6, 1); p.prims[0] = E(19, 20.1, 5.9, 4.1); p.head = [19, 20.1, 5.9, 4.1]; return p; } // anticipación
  if (f === 1) return { head: [18, 12, 4.6, 4.6], earUp: 0.8, ground: false, prims: [E(18, 12, 4.6, 4.6), C(17.5, 14, 14.5, 22, 4.1, 2.8), C(14.5, 22, 12, 27, 2.8, 1.3)] }; // despegue
  if (f === 2) return { head: [18, 15, 5.4, 4.8], ground: false, prims: [E(18, 15, 5.4, 4.8), C(17, 17.5, 11.5, 20, 4.4, 3), C(11.5, 20, 6, 21.5, 3, 1.3)] }; // cima
  if (f === 3) return { head: [18, 19, 5.2, 4.6], earUp: 1.4, ground: false, prims: [E(18, 19, 5.2, 4.6), C(17, 18, 14.5, 12.5, 4.3, 3.2), C(14.5, 12.5, 13, 6.5, 3.2, 1.6)] }; // caída
  const p = idle(2.2, -0.5); p.prims[0] = E(19.5, 20.7, 6.3, 3.8); p.head = [19.5, 20.7, 6.3, 3.8]; return p; // aterriza
}
function wall(f) {
  const hx = 22 - f * 0.4, hy = 11 + f * 1.2;
  return { head: [hx, hy, 4.8, 4.8], ground: true, eyes: [hx - 2.8, hx - 0.2], blink: f === 2, prims: [E(hx, hy, 4.8, 4.8), C(hx + 0.8, hy + 2, 24, 20, 4.4, 3.8), C(24, 20, 23.5, 26.5, 3.8, 2.6), C(23.5, 26.5, 21.5, 29.5, 2.6, 1.3)] };
}

function swim(k, n = 6) {
  const ph = (k / n) * Math.PI * 2, pts = [];
  for (let i = 0; i < 6; i++) { const a = 0.3 + i * 0.6; pts.push([22 - i * 3.6, 19 + a * Math.sin(ph - i * 0.95), 4.4 - i * 0.62]); }
  const [hx, hy] = pts[0], prims = [E(hx, hy, 5.1, 4.4)];
  for (let i = 0; i < 5; i++) prims.push(C(pts[i][0], pts[i][1] + (i ? 0 : 1), pts[i + 1][0], pts[i + 1][1], pts[i][2], pts[i + 1][2]));
  return { head: [hx, hy, 5.1, 4.4], ears: 1.2, ground: false, eyes: [hx + 0.4, hx + 3], prims };
}

/** Nado hacia el ángulo `ang` (0 derecha, negativo arriba). Centrado en el cuadro: el juego lo dibuja
 *  con el centro en el centro del cuerpo. En vertical el cuerpo se acorta un poco (se ve en escorzo). */
function swimDir(k, ang, n = 6) {
  const ph = (k / n) * Math.PI * 2, ca = Math.cos(ang), sa = Math.sin(ang), f = 1 - 0.2 * Math.abs(sa);
  const cx = 15, cy = 16, at = (u, v) => [cx + u * ca - v * sa, cy + u * sa + v * ca], pts = [];
  for (let i = 0; i < 6; i++) { const a = 0.3 + i * 0.6, [x, y] = at((9 - i * 3.6) * f, a * Math.sin(ph - i * 0.95)); pts.push([x, y, 4.4 - i * 0.62]); }
  const [hx, hy] = pts[0], hr = 4.8 + 0.3 * Math.abs(sa), prims = [E(hx, hy, hr, hr)];
  for (let i = 0; i < 5; i++) prims.push(C(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], pts[i][2], pts[i + 1][2]));
  // Ojos: de lado se ven uno tras otro; de frente (subiendo o bajando) uno al lado del otro.
  const [ex, ey] = at(9 * f + 1.7, -0.8), w = 1.3 * Math.abs(sa);
  const eyePts = Math.abs(sa) > 0.9 ? [[ex - w - 0.2, ey], [ex + w, ey]] : [[ex - 1.3 * ca, ey - 1.3 * sa * 0.5], [ex + 1.3 * ca, ey + 1.3 * sa * 0.5]];
  return { head: [hx, hy, hr, hr], ang, ears: 1.2, ground: false, eyes: null, eyePts, prims };
}

// Daño: da un respingo hacia atrás (ojos cerrados, orejas gachas), destello blanco y se estira del susto.
function hurt(f) {
  if (f === 0) { const hx = 17, hy = 19; return { head: [hx, hy, 5.8, 4.4], ears: 1.8, ground: true, blink: true, prims: [E(hx, hy, 5.8, 4.4), C(17, 22, 16, 26.5, 4.8, 4.8), C(14, 26, 6, 26.8, 3.8, 2.4), C(6, 26.8, 2, 24.5, 2.4, 1.2)] }; }
  if (f === 1) return { ...hurt(0), flash: true };
  const hx = 18, hy = 15; return { head: [hx, hy, 5, 4.8], ears: 0.9, earUp: 0.3, ground: true, blink: true, prims: [E(hx, hy, 5, 4.8), C(18, 18, 18, 26.5, 3.8, 4.4), C(16, 26, 8, 27.4, 3.6, 2.2), C(8, 27.4, 4, 23, 2.2, 1.1)] };
}

// Morir: se hace bolita, se infla, destella y estalla en píxeles.
const deathBall = (r, flash) => ({ head: [16, 18, r, r], ears: 0.4 + r * 0.05, ground: false, blink: true, visor: 'off', eyes: [16.5, 19], flash, prims: [E(16, 18, r, r), C(16 - r + 1, 19, 16 - r - 2, 20, 1.6, 0.8)] });
function burst(src, t, seed) {
  const b = new P.Buf(32, 32), rnd = P.rng(seed), cx = 17, cy = 19;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const c = src.get(x, y), r1 = rnd(), r2 = rnd();
    if (!c || r1 < t * 0.28) continue;
    const g = 1 + t * (0.55 + r2 * 0.35);
    b.pset(Math.round(cx + (x - cx) * g), Math.round(cy + (y - cy) * g), c);
  }
  return b;
}
const NEW_ANIMS = (skin) => {
  const pop = render(deathBall(7.2, true), skin);
  return [
    ['NADAR-ARRIBA', [0, 1, 2, 3, 4, 5].map((k) => swimDir(k, -Math.PI / 2)), 100],
    ['NADAR-DIAG-ARRIBA', [0, 1, 2, 3, 4, 5].map((k) => swimDir(k, -Math.PI / 4)), 100],
    ['NADAR-LADO', [0, 1, 2, 3, 4, 5].map((k) => swimDir(k, 0)), 100],
    ['NADAR-DIAG-ABAJO', [0, 1, 2, 3, 4, 5].map((k) => swimDir(k, Math.PI / 4)), 100],
    ['NADAR-ABAJO', [0, 1, 2, 3, 4, 5].map((k) => swimDir(k, Math.PI / 2)), 100],
    ['DANO', [0, 1, 2].map(hurt), 70],
    ['MORIR', [render(deathBall(5.2, false), skin), render(deathBall(6.4, false), skin), pop, burst(pop, 1, 7), burst(pop, 2, 7), burst(pop, 3, 7)], 70],
  ];
};

const ANIMS = [
  ['QUIETO', [idle(0), idle(0.5), idle(1, 0.5), idle(0.5), { ...idle(0), blink: true }], 160],
  ['ESTIRARSE', [stretch(0.3), stretch(0.65), stretch(1), { ...stretch(1), eyes: [17.5 - 0.6 + 0.0, 17.5 + 2.6] }], 120],
  ['CORRER', [0, 1, 2, 3, 4, 5].map((k) => run(k)), 80],
  ['DASH', [0, 1, 2, 3].map(dash), 70],
  ['SALTO', [0, 1, 2, 3, 4].map(jump), 110],
  ['PARED', [0, 1, 2].map(wall), 200],
  ['NADAR', [0, 1, 2, 3, 4, 5].map((k) => swim(k)), 100],
];

function build(skin) {
const rows = [], all = [];
for (const [name, poses, ms] of ANIMS) {
  const fr = poses.map((p) => render(p, skin));
  rows.push(...fr.map((f, i) => ({ buf: f, label: i === 0 ? name : String(i + 1), scale: 5 })));
  for (let i = 6 - fr.length; i > 0; i--) rows.push({ buf: new P.Buf(32, 32), label: ' ', scale: 5 });
  all.push({ name, fr, ms });
}
if (!PREVIEW) return all;
P.save(P.sheet(rows, { cols: 6, gap: 10 }), dir + 'pj-v3-hoja-' + skin + '.png');

// GIF: cada animación se repite sobre un trozo de piso, a ×4.
const BG = hex('#040914'), FLOOR = hex('#193B8C'), FLOOR_IN = hex('#060F24');
const frames = [], delays = [];
for (const { fr, ms, name } of all) {
  const reps = name === 'PARED' || name === 'NADAR' ? 3 : name === 'ESTIRARSE' || name === 'SALTO' ? 2 : 4;
  for (let r = 0; r < reps; r++) fr.forEach((f) => {
    const s = new P.Buf(48, 40); s.rect(0, 0, 48, 40, BG);
    s.rect(0, 36, 48, 40, FLOOR); s.rect(0, 37, 48, 40, FLOOR_IN);
    if (name === 'PARED') { s.rect(40, 0, 48, 36, FLOOR); s.rect(41, 0, 48, 36, FLOOR_IN); }
    if (name === 'NADAR') { s.rect(0, 8, 48, 36, mx('#2E6BFF', '#000000', 0.72)); s.rect(0, 8, 48, 9, mx('#5C8BFF', '#000000', 0.35)); }
    const lift = name === 'NADAR' ? -2 : name === 'SALTO' ? [0, 5, 10, 6, 0][fr.indexOf(f)] : name === 'DASH' ? 3 : 0;
    s.sprite(f, name === 'PARED' ? 11 : 8, 4 - lift);
    frames.push(s); delays.push(ms);
  });
}
P.save(P.sheet(all.map(({ name }) => ({ buf: frames[delays.length ? frames.findIndex((_, i) => i === all.slice(0, all.findIndex((a) => a.name === name)).reduce((s, a) => s + a.fr.length * (a.name === 'PARED' || a.name === 'NADAR' ? 3 : a.name === 'ESTIRARSE' || a.name === 'SALTO' ? 2 : 4), 0) + (name === 'SALTO' ? 2 : 1)) : 0], label: name, scale: 3 })), { cols: 3, gap: 10 }), dir + 'pj-v3-escena-' + skin + '.png');
fs.writeFileSync(dir + 'pj-v3-' + skin + '.gif', P.gif(frames, { delay: delays, scale: 4 }));
return all;
}

// Vista previa de las animaciones nuevas (aún sin aprobar): hoja ampliada y GIF en .tmp/risco/.
const asBuf = (q, skin) => (q instanceof P.Buf ? q : render(q, skin));
function previewNew(skin) {
  const anims = NEW_ANIMS(skin).map(([name, poses, ms]) => ({ name, fr: poses.map((q) => asBuf(q, skin)), ms }));
  const cells = [];
  for (const { name, fr } of anims) {
    fr.forEach((f, i) => cells.push({ buf: f, label: i === 0 ? name : String(i + 1), scale: 5 }));
    for (let i = 6 - fr.length; i > 0; i--) cells.push({ buf: new P.Buf(32, 32), label: ' ', scale: 5 });
  }
  P.save(P.sheet(cells, { cols: 6, gap: 10 }), dir + 'pj-nuevas-hoja-' + skin + '.png');
  // GIF: nada en círculo dentro del agua (elige la dirección por la velocidad) y después pisa unos pinchos.
  const by = Object.fromEntries(anims.map((a) => [a.name, a.fr]));
  const BG = hex('#040914'), WATER = mx('#2E6BFF', '#000000', 0.72), SURF = mx('#5C8BFF', '#000000', 0.35), FLOOR = hex('#193B8C'), FLOOR_IN = hex('#060F24'), RED = hex('#FF2D55');
  const frames = [], delays = [], W = 96, H = 72;
  const DIRS = [['NADAR-LADO', 0], ['NADAR-DIAG-ABAJO', 1], ['NADAR-ABAJO', 2], ['NADAR-DIAG-ARRIBA', -1], ['NADAR-ARRIBA', -2]];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2, x = 48 + Math.cos(a) * 26, y = 38 + Math.sin(a) * 16;
    const vx = -Math.sin(a) * 26, vy = Math.cos(a) * 16, ang = Math.atan2(vy, Math.abs(vx));
    const oct = Math.round(ang / (Math.PI / 4)), name = DIRS.find((d) => d[1] === oct)[0];
    const s = new P.Buf(W, H); s.rect(0, 0, W, H, BG); s.rect(0, 10, W, H, WATER); s.rect(0, 10, W, 11, SURF);
    const f = by[name][i % 6], flip = vx < 0;
    const img = flip ? (() => { const b = new P.Buf(32, 32); for (let yy = 0; yy < 32; yy++) for (let xx = 0; xx < 32; xx++) { const c = f.get(xx, yy); if (c) b.pset(31 - xx, yy, c); } return b; })() : f;
    s.sprite(img, Math.round(x - 16), Math.round(y - 17));
    frames.push(s); delays.push(90);
  }
  const ground = (s) => { s.rect(0, 0, W, H, BG); s.rect(0, 60, W, H, FLOOR); s.rect(0, 61, W, H, FLOOR_IN); for (let x = 40; x < 56; x++) for (let r = 0; r < 4; r++) if ((x % 4) >= r >> 1 && (x % 4) < 4 - (r >> 1)) s.pset(x, 59 - r, RED); };
  for (const [name, list, ms] of [['DANO', [0, 1, 2, 1, 0], 80], ['MORIR', [0, 1, 2, 3, 4, 5], 70]]) for (const k of list) {
    const s = new P.Buf(W, H); ground(s); s.sprite(by[name][k], 48 - 19, 60 - 31); frames.push(s); delays.push(ms);
  }
  for (let i = 0; i < 6; i++) { const s = new P.Buf(W, H); ground(s); frames.push(s); delays.push(70); }
  fs.writeFileSync(dir + 'pj-nuevas-' + skin + '.gif', P.gif(frames, { delay: delays, scale: 4 }));
  P.save(P.sheet([0, 6, 12, 18, 24, 30, 36, 42, 50, 54, 58].map((i) => ({ buf: frames[i], label: String(i + 1), scale: 3 })), { cols: 6, gap: 8 }), dir + 'pj-nuevas-escena-' + skin + '.png');
}
if (process.argv.includes('--nuevas')) {
  fs.mkdirSync(dir, { recursive: true });
  for (const skin of Object.keys(SKINS)) previewNew(skin);
  console.log('vista previa en', path.relative(ROOT, dir));
  process.exit(0);
}

// Hoja del juego: una fila por animación, 6 columnas de 32×32. El ancla es el punto del piso
// bajo el pecho; el juego dibuja el cuadro con ese punto en los pies del cuerpo físico.
const out = path.join(ROOT, 'apps/screen/public/risco');
fs.mkdirSync(out, { recursive: true });
const FPS = { QUIETO: 6, ESTIRARSE: 8, CORRER: 12, DASH: 14, SALTO: 0, PARED: 5, NADAR: 10 };
const KEY = { QUIETO: 'quieto', ESTIRARSE: 'estirarse', CORRER: 'correr', DASH: 'dash', SALTO: 'salto', PARED: 'pared', NADAR: 'nadar' };
let meta = null;
for (const skin of Object.keys(SKINS)) {
  const all = build(skin), cells = [];
  meta = { frame: { w: 32, h: 32 }, cols: 6, anchor: { x: 19, y: 31 }, anims: {} };
  all.forEach(({ name, fr }, row) => {
    meta.anims[KEY[name]] = { row, count: fr.length, fps: FPS[name] };
    for (let c = 0; c < 6; c++) cells.push(fr[c] ?? new P.Buf(32, 32));
  });
  P.save(P.pack(cells, { cols: 6 }), path.join(out, `personaje-${skin}.png`));
}
fs.writeFileSync(path.join(out, 'personaje.json'), `${JSON.stringify(meta, null, 2)}\n`);
console.log('hojas en', path.relative(ROOT, out), Object.keys(meta.anims).join(', '));
