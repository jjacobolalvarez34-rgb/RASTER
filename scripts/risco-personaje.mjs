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
  blanco: { ramp: [mx('#5C8BFF', '#000000', 0.3), mx('#F2F2F2', '#5C8BFF', 0.85), mx('#F2F2F2', '#5C8BFF', 0.58), mx('#F2F2F2', '#5C8BFF', 0.34), mx('#F2F2F2', '#5C8BFF', 0.13), hex('#F2F2F2')], ear: mx('#FF3DCB', '#F2F2F2', 0.45), lit: mx('#5C8BFF', '#000000', 0.45), shade: mx('#2E6BFF', '#000000', 0.72) },
  azul: { ramp: [mx('#2E6BFF', '#000000', 0.55), mx('#2E6BFF', '#000000', 0.32), mx('#2E6BFF', '#000000', 0.08), hex('#5C8BFF'), mx('#5C8BFF', '#F2F2F2', 0.25), mx('#5C8BFF', '#F2F2F2', 0.5)], ear: mx('#FF3DCB', '#5C8BFF', 0.5), lit: mx('#2E6BFF', '#000000', 0.55), shade: mx('#2E6BFF', '#000000', 0.8) },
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
  // Volumen de verdad: la altura de las formas fundidas da hacia dónde mira cada punto, y eso, el tono (luz de arriba a la izquierda).
  const o = new P.Buf(30, 30), at = (x, y) => (m(x, y) ? Math.sqrt(Math.max(0.2, Hf(x, y))) : 0);
  for (let y = 0; y < 30; y++) for (let x = 0; x < 30; x++) {
    if (!m(x, y)) continue;
    const nx = at(x - 1, y) - at(x + 1, y), ny = at(x, y - 1) - at(x, y + 1), nl = Math.hypot(nx, ny, 0.9);
    let v = (0.9 * 0.42 - nx * 0.42 - ny * 0.78) / nl; // -1 a 1
    if (p.ground) v -= Math.max(0, y - G + 4) * 0.085; // la panza, en sombra
    let c = v > 0.74 ? 5 : v > 0.42 ? 4 : v > 0.05 ? 3 : v > -0.34 ? 2 : 1;
    if (!m(x, y - 1) && !(p.ground && y >= G - 1)) c = Math.max(c, 5);
    if (!m(x, y + 1) && c > 1) c = 1; // rebote frío abajo
    o.pset(x, y, S.ramp[p.flash ? 5 : c]);
  }
  // Adentro de la oreja de más acá, un punto rosado.
  if (p.ears !== null && !p.flash && !p.eyePts && ry > 3.7) { const [x, y] = rot([hx + 2.9 - e * 1.9, hy - ry - 0.6 - up * 0.6 + e * 1.2]).map(Math.round); if (o.get(x, y) && o.get(x, y - 1)) o.pset(x, y, S.ear); }
  if (p.eyePts) { // ojos sueltos (nado en diagonal o en vertical): dos píxeles con su sombra
    for (const [x, y] of p.eyePts) { const X = Math.round(x), Y = Math.round(y); if (o.get(X - 1, Y)) o.pset(X - 1, Y, S.lit); o.pset(X, Y, VISOR[p.visor ?? 'on']); if (!p.blink) o.pset(X, Y + 1, VISOR[p.visor ?? 'on']); }
    return P.selout(o, p.flash ? S.ramp[3] : S.lit, S.shade);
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
  return P.selout(o, p.flash ? S.ramp[3] : S.lit, S.shade);
}

// ---- Poses ----
const C = P.cap, E = P.ell;
/** Patas: dos bultitos que asoman debajo del pecho y de la cadera. */
const paw = (x, y, r = 1.5) => C(x, y - 1.6, x + 0.7, y, r, r * 0.86);
function idle(bre = 0, tail = 0, o = {}) {
  const hx = 19 + (o.look ?? 0), hy = 18.2 + bre, rx = 5.6 + bre * 0.3, ry = 5 - bre * 0.2, up = o.tip ?? 0;
  return { head: [hx, hy, rx, ry], ground: true, blink: o.blink, earUp: o.earUp, ears: o.ears, prims: [E(hx, hy, rx, ry), C(19, 21, 18.5, 26.5, 4.4 + bre * 0.2, 4.6), C(16, 25.5, 6, 27.6, 4.2, 2.6), C(6, 27.6, 2.6 + tail, 28.2 - up * 0.45, 2.5, 1.7), C(2.6 + tail, 28.2 - up * 0.45, 1.4 + tail * 1.5, 26.6 - up, 1.7, 1.1), paw(21.6, 29), paw(18, 29.2)] };
}
function stretch(s) {
  const hx = 19 - s * 1.5, hy = 18.5 - s * 7.5, rx = 5.2 - s * 0.6, ry = 4.6 - s * 0.2;
  return { head: [hx, hy, rx, ry], ground: true, earUp: s * 0.6, prims: [E(hx, hy, rx, ry), C(hx, hy + 2, 18, 26.5, 4.2 - s * 1.1, 4.6 - s * 0.5), C(16, 25.5, 7 + s * 3, 27.6, 4 - s * 0.6, 2.4), C(7 + s * 3, 27.6, 2.5 + s * 4, 28.4, 2.4, 1.2)] };
}
function run(k, n = 8) {
  // Galope: se encoge (patas juntas debajo), empuja, se estira en el aire y vuelve a caer.
  const ph = (k / n) * Math.PI * 2, e = (1 + Math.sin(ph)) / 2, air = Math.max(0, Math.sin(ph - 0.5)) * 1.7;
  const hx = 20.8 + 3.4 * (e - 0.5), hy = 19.9 + (1 - e) * 1.1 - air, tx = 4 + 4.4 * (1 - e), hump = 3.6 * (1 - e) + air * 0.8;
  const mxp = (hx + tx) / 2 - 0.5, wave = Math.sin(ph - 1.6);
  const fa = Math.cos(ph), ba = Math.cos(ph + 2.4);
  return { head: [hx, hy, 5, 4.4 - e * 0.3], ears: 0.7 + e * 0.5, ground: true, eyes: [hx + 0.2, hx + 3], prims: [E(hx, hy, 5, 4.4 - e * 0.3), C(hx - 1, hy + 1.5, mxp, 24.2 - hump, 4.1, 3.9 - e * 0.5), C(mxp, 24.2 - hump, tx + 2.5, 26.2 - air * 0.6, 3.9 - e * 0.5, 2.7),
    C(tx + 2.5, 25.8 - air * 0.6, tx - 1.5, 24.6 - wave * 1.8 - air * 0.4, 2.3, 1.6), C(tx - 1.5, 24.6 - wave * 1.8 - air * 0.4, tx - 3.6, 23 - wave * 3.2, 1.6, 0.9),
    C(hx - 1.2, 25.4 - air, hx - 0.6 + fa * 3.6, 28.6 - Math.max(0, -Math.sin(ph)) * 0.4 - air * 0.5, 1.9, 1.3), C(hx - 3, 25.6 - air, hx - 3 - fa * 2.4, 28.8 - air * 0.8, 1.8, 1.2),
    C(tx + 4, 26 - air * 0.6, tx + 4 + ba * 3.6, 28.7 - air * 0.6, 2, 1.3)] };
}
/** Frenada: clava las patas, el cuerpo se va para atrás y la cola se pasa de largo. */
function skid(f) {
  const hx = 17 + f, hy = 18.4 + f * 0.4;
  return { head: [hx, hy, 5.2, 4.7], ears: -0.5, earUp: 0.3, ground: true, eyes: [hx + 0.4, hx + 3.1], prims: [E(hx, hy, 5.2, 4.7), C(hx - 1, hy + 2, 12.5, 25.2, 4.2, 4), C(12.5, 25.4, 7, 26.4, 3.8, 2.4), C(7, 26.4, 4 - f, 22 + f * 2, 2.2, 1.1), C(18, 24.6, 23.4 - f, 28.8, 2, 1.4), C(14, 26, 18.6 - f, 29, 2, 1.3)] };
}
/** Caer al piso: aplastado, rebote y de vuelta. */
function land(f) {
  const q = [3.1, 1.5, -0.5][f], p = idle(q, -0.5, { tip: [0, 3, 5][f], ears: [1.5, 0.7, -0.2][f] });
  if (f === 0) { p.prims[0] = E(19.5, 21.4, 6.8, 3.7); p.head = [19.5, 21.4, 6.8, 3.7]; }
  return p;
}
/** Segundo salto: voltereta de un giro entero, hecha un ovillo. */
function spin(k, n = 6) {
  const a = (k / n) * Math.PI * 2, cx = 16, cy = 17, at = (d, r) => [cx + Math.cos(a + d) * r, cy + Math.sin(a + d) * r];
  const [hx, hy] = at(-0.5, 3.4), t = [2.2, 3, 3.8, 4.5].map((d, i) => at(d, 5.4 + i * 0.5));
  return { head: [hx, hy, 4.4, 4.4], ang: a, ears: 1.5, ground: false, eyes: null, eyePts: [at(-0.25, 5), at(0.3, 5.3)], blink: true, prims: [E(cx, cy, 5.8, 5.8), E(hx, hy, 4.5, 4.5), C(...t[0], ...t[1], 2.5, 2), C(...t[1], ...t[2], 2, 1.4), C(...t[2], ...t[3], 1.4, 0.8)] };
}
/** Trepar: el cuerpo se alarga (agarra arriba con una pata) y se recoge. */
function climb(k, n = 6) {
  const ph = (k / n) * Math.PI * 2, e = Math.sin(ph), hx = 21.6, hy = 10.4 - e * 1.5, b = 20 + e * 1.4;
  return { head: [hx, hy, 4.8, 4.7], earUp: 0.3, ground: true, eyes: [hx - 2.8, hx - 0.2], prims: [E(hx, hy, 4.8, 4.7), C(hx + 0.8, hy + 2, 23.6, b, 4.3, 3.8), C(23.6, b, 23, b + 5.6, 3.8, 2.6), C(23, b + 5.6, 20.6 + e, 29.2, 2.4, 1.6), C(20.6 + e, 29.2, 17.6 + e * 2, 28.4, 1.6, 0.9),
    C(24, hy + 5, 27.4, hy + 1.6 - Math.max(0, e) * 3, 1.8, 1.3), C(24.4, b, 27.4, b + 1 + Math.max(0, -e) * 3, 1.9, 1.3)] };
}
/** Acicalarse cuando pasa rato quieto: levanta la pata y agacha la cabeza dos veces. */
function groom(k) {
  const d = [0.4, 1.6, 0.8, 1.9][k];
  const hx = 20 + d * 0.5, hy = 18.8 + d;
  return { ...idle(0.6, 0.4, { tip: 3 }), head: [hx, hy, 5.4, 4.6], blink: true, eyes: [hx, hx + 2.8], prims: [E(hx, hy, 5.4, 4.6), C(19, 21.5, 18, 26.5, 4.4, 4.7), C(16, 25.5, 6, 27.6, 4.2, 2.6), C(6, 27.6, 2, 24.8, 2.4, 1.1), C(20, 26, 25, 23.4 - d * 0.4, 1.8, 1.7), paw(18, 29.2)] };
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
  if (f === 1) return { head: [18, 12, 4.6, 4.6], earUp: 0.8, ground: false, prims: [E(18, 12, 4.6, 4.6), C(17.5, 14, 14.5, 22, 4.1, 2.8), C(14.5, 22, 12, 26, 2.6, 1.6), C(12, 26, 9.6, 28.2, 1.6, 0.9), C(19, 17, 23, 14.6, 1.8, 1.3), C(15.5, 21, 18, 25.6, 1.8, 1.2)] }; // despegue
  if (f === 2) return { head: [18, 15, 5.4, 4.8], ground: false, prims: [E(18, 15, 5.4, 4.8), C(17, 17.5, 11.5, 20, 4.4, 3), C(11.5, 20, 6.5, 20.5, 2.8, 1.5), C(6.5, 20.5, 3.6, 18, 1.5, 0.9), C(18.5, 20, 21.6, 22.6, 1.8, 1.3), C(12.5, 21, 13, 24.6, 1.9, 1.3)] }; // cima
  if (f === 5) { const p = jump(3); p.head = [18, 19.4, 5.2, 4.5]; p.earUp = 2; p.prims[0] = E(18, 19.4, 5.2, 4.5); p.prims[2] = C(14.5, 12.8, 10.4, 7.4, 3.1, 1.2); return p; }
  if (f === 3) return { head: [18, 19, 5.2, 4.6], earUp: 1.4, ground: false, prims: [E(18, 19, 5.2, 4.6), C(17, 18, 14.5, 12.5, 4.3, 3.2), C(14.5, 12.5, 13, 6.5, 3.2, 1.2), C(20, 21, 23.4, 23.4, 1.8, 1.3), C(16.4, 21, 17, 25.2, 1.8, 1.3)] }; // caída
  const p = idle(2.2, -0.5); p.prims[0] = E(19.5, 20.7, 6.3, 3.8); p.head = [19.5, 20.7, 6.3, 3.8]; return p; // aterriza
}
function wall(f) {
  const hx = 22 - f * 0.4, hy = 11 + f * 1.2;
  return { head: [hx, hy, 4.8, 4.8], ground: true, eyes: [hx - 2.8, hx - 0.2], blink: f === 2, prims: [E(hx, hy, 4.8, 4.8), C(hx + 0.8, hy + 2, 24, 20, 4.4, 3.8), C(24, 20, 23.5, 26, 3.8, 2.6), C(23.5, 26, 20.5, 28.8, 2.4, 1.5), C(20.5, 28.8, 17.5, 27.6 - f, 1.5, 0.9), C(24, hy + 5, 27.4, hy + 2.6, 1.8, 1.3), C(24.4, 21, 27.4, 22.4, 1.8, 1.3)] };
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

const LOOKS = [idle(0, 0), idle(0.35, 0.3, { tip: 1 }), idle(0.7, 0.5, { tip: 2.4 }), idle(0.9, 0.4, { tip: 3.6 }), idle(0.6, 0.1, { tip: 2.6 }), idle(0.25, -0.1, { tip: 1 }), idle(0, 0, { blink: true }), idle(0.2, 0.2, { tip: 1.6, earUp: 1.2, look: 0.8 })];
const ANIMS = [
  ['QUIETO', LOOKS, 160],
  ['ESTIRARSE', [stretch(0.3), stretch(0.65), stretch(1), { ...stretch(1), eyes: [17.5 - 0.6 + 0.0, 17.5 + 2.6] }], 120],
  ['CORRER', [0, 1, 2, 3, 4, 5, 6, 7].map((k) => run(k)), 62],
  ['DASH', [0, 1, 2, 3].map(dash), 70],
  ['SALTO', [0, 1, 2, 3, 4, 5].map(jump), 110],
  ['PARED', [0, 1, 2].map(wall), 200],
  ['NADAR', [0, 1, 2, 3, 4, 5].map((k) => swim(k)), 100],
  ['TREPAR', [0, 1, 2, 3, 4, 5].map((k) => climb(k)), 90],
  ['GIRO', [0, 1, 2, 3, 4, 5].map((k) => spin(k)), 50],
  ['ATERRIZAR', [0, 1, 2].map(land), 70],
  ['FRENAR', [0, 1].map(skid), 90],
  ['ACICALARSE', [0, 1, 2, 3].map(groom), 180],
];
const COLS = 8;

function build(skin) {
const rows = [], all = [];
for (const [name, poses, ms] of ANIMS) {
  const fr = poses.map((p) => asBuf(p, skin));
  rows.push(...fr.map((f, i) => ({ buf: f, label: i === 0 ? name : String(i + 1), scale: 5 })));
  for (let i = COLS - fr.length; i > 0; i--) rows.push({ buf: new P.Buf(32, 32), label: ' ', scale: 5 });
  all.push({ name, fr, ms });
}
if (!PREVIEW) return all;
P.save(P.sheet(rows, { cols: COLS, gap: 10 }), dir + 'pj-v4-hoja-' + skin + '.png');

// GIF: cada animación se repite sobre un trozo de piso, a ×4.
const BG = hex('#040914'), FLOOR = hex('#193B8C'), FLOOR_IN = hex('#060F24');
const frames = [], delays = [];
for (const { fr, ms, name } of all) {
  const reps = ['PARED', 'NADAR', 'TREPAR'].includes(name) ? 3 : ['ESTIRARSE', 'SALTO', 'ACICALARSE'].includes(name) ? 2 : 4;
  for (let r = 0; r < reps; r++) fr.forEach((f) => {
    const s = new P.Buf(48, 40); s.rect(0, 0, 48, 40, BG);
    s.rect(0, 36, 48, 40, FLOOR); s.rect(0, 37, 48, 40, FLOOR_IN);
    if (name === 'PARED' || name === 'TREPAR') { s.rect(40, 0, 48, 36, FLOOR); s.rect(41, 0, 48, 36, FLOOR_IN); }
    if (name === 'NADAR') { s.rect(0, 8, 48, 36, mx('#2E6BFF', '#000000', 0.72)); s.rect(0, 8, 48, 9, mx('#5C8BFF', '#000000', 0.35)); }
    const lift = name === 'NADAR' ? -2 : name === 'SALTO' ? [0, 5, 10, 6, 0, 4][fr.indexOf(f)] : name === 'DASH' ? 3 : name === 'GIRO' ? 8 : 0;
    s.sprite(f, name === 'PARED' || name === 'TREPAR' ? 11 : 8, 4 - lift);
    frames.push(s); delays.push(ms);
  });
}
fs.writeFileSync(dir + 'pj-v4-' + skin + '.gif', P.gif(frames, { delay: delays, scale: 4 }));
return all;
}

// Vista previa de las animaciones nuevas (el dueño pidió mejorarlas el 2026-12-25): hoja ampliada y GIF en .tmp/risco/.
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

// Hoja del juego: una fila por animación, 8 columnas de 32×32. El ancla es el punto del piso
// bajo el pecho; el juego dibuja el cuadro con ese punto en los pies del cuerpo físico.
const out = path.join(ROOT, 'apps/screen/public/risco');
fs.mkdirSync(out, { recursive: true });
const FPS = { QUIETO: 6, ESTIRARSE: 8, CORRER: 16, DASH: 14, SALTO: 0, PARED: 5, NADAR: 10, TREPAR: 11, GIRO: 20, ATERRIZAR: 14, FRENAR: 12, ACICALARSE: 5, 'NADAR-ARRIBA': 10, 'NADAR-DIAG-ARRIBA': 10, 'NADAR-DIAG-ABAJO': 10, 'NADAR-ABAJO': 10, DANO: 20, MORIR: 16 };
const KEY = { QUIETO: 'quieto', ESTIRARSE: 'estirarse', CORRER: 'correr', DASH: 'dash', SALTO: 'salto', PARED: 'pared', NADAR: 'nadar', TREPAR: 'trepar', GIRO: 'giro', ATERRIZAR: 'aterrizar', FRENAR: 'frenar', ACICALARSE: 'acicalarse', 'NADAR-ARRIBA': 'nadarArriba', 'NADAR-DIAG-ARRIBA': 'nadarDiagArriba', 'NADAR-DIAG-ABAJO': 'nadarDiagAbajo', 'NADAR-ABAJO': 'nadarAbajo', DANO: 'dano', MORIR: 'morir' };
let meta = null;
for (const skin of Object.keys(SKINS)) {
  const all = [...build(skin), ...NEW_ANIMS(skin).filter(([n]) => KEY[n]).map(([name, poses]) => ({ name, fr: poses.map((q) => asBuf(q, skin)) }))], cells = [];
  meta = { frame: { w: 32, h: 32 }, cols: COLS, anchor: { x: 19, y: 31 }, anims: {} };
  all.forEach(({ name, fr }, row) => {
    meta.anims[KEY[name]] = { row, count: fr.length, fps: FPS[name] };
    for (let c = 0; c < COLS; c++) cells.push(fr[c] ?? new P.Buf(32, 32));
  });
  P.save(P.pack(cells, { cols: COLS }), path.join(out, `personaje-${skin}.png`));
}
fs.writeFileSync(path.join(out, 'personaje.json'), `${JSON.stringify(meta, null, 2)}\n`);
console.log('hojas en', path.relative(ROOT, out), Object.keys(meta.anims).join(', '));
