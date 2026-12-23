// Fondos de RISCO. Cada bioma del mundo tiene los suyos: Noche (ciudad en ruinas bajo la luna),
// Selva (troncos gigantes y lianas), Brasa (fundición con el resplandor abajo) y Neón (torres
// con ventanas prendidas). La profundidad sale de tres capas: lo lejano se funde con el aire,
// lo del medio es más oscuro y lleva un filo de luz, y lo cercano es casi negro y va a los lados.
// Las capas son altas porque hay varias salas apiladas: cada sala muestra un trozo, y las capas
// lejanas se mueven menos.
//
//   node scripts/risco-fondos.mjs            -> capas en apps/screen/public/risco/fondo/
//   node scripts/risco-fondos.mjs --preview  -> además las vistas armadas en .tmp/risco/fondos.png
//
// Colores: solo los de la marca, mezclados entre sí y con negro. El rojo, el ámbar y el magenta
// vivos son del juego (peligro, fragmento y cristal): aquí van siempre apagados.
// Usa el núcleo de codixel (MIT).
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
const BLUE = arr('#2E6BFF'), BLUE_T = arr('#5C8BFF'), MAG = arr('#FF3DCB'), GREEN = arr('#00FF85'), RED = arr('#FF2D55'), AMBER = arr('#FFB020'), WHITE = arr('#F2F2F2'), BLACK = [0, 0, 0];
const shade = (c, k) => P.mix(c, BLACK, 1 - k); // k = cuánto del color queda (0 negro)
const col = (c) => P.col(c);

// Medidas: la vista es 640×368 y la subida tiene 5 salas. Cada capa se corre `depth` por sala.
const VIEW_W = 640, VIEW_H = 368, ROOMS = 5;
const LAYERS = { lejos: { depth: 0.12, margin: 32 }, medio: { depth: 0.35, margin: 48 }, cerca: { depth: 0.7, margin: 64 } };
const sizeOf = ({ depth, margin }) => ({ w: VIEW_W + margin * 2, h: Math.ceil(VIEW_H + (ROOMS - 1) * VIEW_H * depth) + margin });

/** El aire de cada bioma, de arriba (0) a abajo (1). `glow` y `glow2`: luces que se ven a lo lejos. */
const BIOMES = {
  noche: { sky: [[0, shade(BLUE_T, 0.4)], [0.45, shade(BLUE, 0.25)], [1, shade(BLUE, 0.09)]], glow: shade(BLUE_T, 0.75), glow2: shade(BLUE_T, 0.5) },
  selva: { sky: [[0, shade(P.mix(GREEN, AMBER, 0.25), 0.3)], [0.4, shade(P.mix(GREEN, BLUE, 0.2), 0.17)], [1, shade(P.mix(GREEN, BLUE, 0.35), 0.06)]], glow: shade(GREEN, 0.5), glow2: shade(P.mix(GREEN, BLUE_T, 0.5), 0.45) },
  brasa: { sky: [[0, shade(P.mix(RED, BLUE, 0.35), 0.1)], [0.5, shade(P.mix(RED, AMBER, 0.35), 0.15)], [1, shade(P.mix(RED, AMBER, 0.6), 0.3)]], glow: shade(P.mix(AMBER, RED, 0.25), 0.62), glow2: shade(P.mix(AMBER, RED, 0.5), 0.42) },
  neon: { sky: [[0, shade(BLUE, 0.1)], [0.45, shade(P.mix(BLUE, MAG, 0.5), 0.2)], [1, shade(P.mix(MAG, BLUE, 0.2), 0.3)]], glow: shade(MAG, 0.55), glow2: shade(BLUE_T, 0.6) },
};
const airAt = (bio, v) => {
  const s = BIOMES[bio].sky, x = P.clamp(v);
  for (let i = 1; i < s.length; i++) if (x <= s[i][0]) return P.mix(s[i - 1][1], s[i][1], (x - s[i - 1][0]) / (s[i][0] - s[i - 1][0]));
  return s[s.length - 1][1];
};
/** El mismo aire en escalones planos, con tramado solo donde se juntan dos. */
const airBand = (bio, v, x, y, n = 18) => airAt(bio, P.band(P.clamp(v), n, x, y, 0.6) / (n - 1));

// ---- Lienzo de siluetas: cada punto guarda un tono; el color se pone al final, con el aire ----
// Tonos: 1 el más oscuro … 5 el más claro; 6 y 7 son las dos luces del bioma. 0 = vacío.
class Sil {
  constructor(w, h, seed) { this.w = w; this.h = h; this.m = new Uint8Array(w * h); this.r = P.rng(seed); }
  R(a, b) { return a + this.r() * (b - a); }
  I(a, b) { return Math.round(this.R(a, b)); }
  set(x, y, t) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.m[y * this.w + x] = t; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.m[y * this.w + x] : 0; }
  rect(x0, y0, w, h, t) { for (let y = Math.max(0, y0 | 0); y < Math.min(this.h, y0 + h); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(this.w, x0 + w); x++) this.m[y * this.w + x] = t; }
  disc(cx, cy, r, t, ry = r) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (((x - cx) / r) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.set(x, y, t); }
  /** Trazo que adelgaza de w0 a w1. */
  stroke(x0, y0, x1, y1, w0, w1, t) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u, w = (w0 + (w1 - w0) * u) / 2;
      if (w <= 0.6) this.set(Math.round(x), Math.round(y), t); else this.disc(x, y, w, t);
    }
  }
  /** Cable o liana que cuelga entre dos puntos. */
  sag(x0, y0, x1, y1, drop, t, w = 1) { let px = x0, py = y0; const n = Math.max(6, Math.abs(x1 - x0) >> 2); for (let i = 1; i <= n; i++) { const u = i / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u + drop * 4 * u * (1 - u); this.stroke(px, py, x, y, w, w, t); px = x; py = y; } }
  chain(x, y0, len, t) { for (let y = 0; y < len; y += 6) { this.rect(x - 1, y0 + y, 3, 4, t); this.set(x, y0 + y + 1, 0); this.set(x, y0 + y + 2, 0); this.set(x, y0 + y + 4, t); this.set(x, y0 + y + 5, t); } }
  gear(cx, cy, r, t, teeth = Math.round(r / 2.4)) {
    for (let y = Math.floor(cy - r - 4); y <= cy + r + 4; y++) for (let x = Math.floor(cx - r - 4); x <= cx + r + 4; x++) {
      const d = Math.hypot(x - cx, y - cy), a = Math.atan2(y - cy, x - cx);
      const tooth = Math.cos(a * teeth) > 0 ? r + 3.5 : r;
      if (d > tooth) continue;
      const spoke = Math.abs(Math.sin(a * 2.5)) < 3.2 / Math.max(4, d);
      if (d < r * 0.72 && d > r * 0.3 && !spoke) continue;
      if (d < r * 0.1) continue;
      this.set(x, y, d > r * 0.86 && d < r * 0.92 ? t - 1 : t);
    }
  }
  /** Hoja ancha con nervio, desde su tallo. */
  leaf(x, y, a, len, wid, t, rib = t + 1) {
    const ca = Math.cos(a), sa = Math.sin(a);
    for (let i = 0; i <= len * 1.5; i++) {
      const u = i / (len * 1.5), bend = u * u * len * 0.35, half = wid * Math.sin(Math.PI * Math.pow(u, 0.75)) * (1 - u * 0.25);
      const cx = x + ca * len * u, cy = y + sa * len * u + bend;
      for (let k = -half; k <= half; k += 0.5) this.set(Math.round(cx - sa * k), Math.round(cy + ca * k), t);
      if (u < 0.92) this.set(Math.round(cx), Math.round(cy), rib);
    }
  }
  /** Helecho: un tallo curvo con hojitas a los dos lados. */
  fern(x, y, a, len, t) {
    let px = x, py = y, ang = a;
    const down = Math.cos(a) >= 0 ? 1 : -1;
    for (let i = 0; i < len; i += 1) {
      px += Math.cos(ang); py += Math.sin(ang); ang += down * 0.9 / len * (1 + i / len);
      this.set(Math.round(px), Math.round(py), t);
      if (i % 3 === 0 && i > 3) { const l = Math.sin(Math.PI * Math.min(1, i / len + 0.12)) * len * 0.26; for (const s of [-1, 1]) this.stroke(px, py, px + Math.cos(ang + s * 1.1) * l, py + Math.sin(ang + s * 1.1) * l + l * 0.2, 1.6, 0.5, t); }
    }
  }
  /** Masa de follaje: racimos de hojas chicas con hueco en el borde. */
  bush(cx, cy, rx, ry, t) {
    for (let i = 0; i < rx * ry * 0.16; i++) {
      const a = this.R(0, 6.283), d = Math.sqrt(this.r()), x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d;
      const s = this.R(1.6, 3.6);
      this.disc(x, y, s, t, s * 0.7);
      if (this.r() < 0.22 && y < cy) this.disc(x - 1, y - 1, s * 0.45, t + 1, s * 0.3);
    }
  }
  /** Ramas que se abren hacia arriba y se afinan. */
  branches(x, y, a, len, w, d, t, tip) {
    const x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len;
    this.stroke(x, y, x1, y1, w, w * 0.68, t);
    if (d === 0) { if (tip) tip(x1, y1); return; }
    const n = this.r() < 0.35 ? 3 : 2;
    for (let i = 0; i < n; i++) { let na = a + (i / (n - 1) - 0.5) * 1.35 + this.R(-0.2, 0.2); na += (-Math.PI / 2 - na) * 0.16; this.branches(x1, y1, na, len * this.R(0.62, 0.86), w * 0.66, d - 1, t, tip); }
  }
  /** Pasa los tonos a color: `dark` es cuánto negro lleva el tono 1 y el 5; los bordes hacia la luz suben un tono. */
  paint(b, bio, { dark, rim = 1, dir = [-1, -1], tint = null, lamp = 1 }) {
    const G = [col(shade(BIOMES[bio].glow, lamp)), col(shade(BIOMES[bio].glow2, lamp))];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const t = this.m[y * this.w + x];
      if (!t) continue;
      if (t >= 6 && t <= 7) { b.pset(x, y, G[t - 6]); continue; }
      const base = t >= 8 ? t - 7 : t; // 8 a 12: los mismos tonos, con el tinte
      const up = rim && !this.get(x, y + dir[1]), side = rim && !this.get(x + dir[0], y);
      const tone = Math.min(6, base + (up ? rim : 0) + (side ? rim * 0.6 : 0));
      const k = dark[0] + ((dark[1] - dark[0]) * (tone - 1)) / 4;
      let c = airBand(bio, y / this.h, x, y);
      if (t >= 8 && tint) c = P.mix(c, tint, 0.42);
      b.pset(x, y, col(k >= 0 ? P.mix(c, BLACK, k) : P.mix(c, WHITE, -k * 0.5)));
    }
  }
}

/** Ventanas prendidas en racimos: pocas y agrupadas, como en un edificio de verdad. */
const windows = (s, x0, y0, w, h, gx, gy, ww, wh, seed, rate, on, off) => {
  for (let j = 0; y0 + j * gy + wh < y0 + h; j++) for (let i = 0; x0 + i * gx + ww < x0 + w; i++) {
    const lit = P.noise(i * 0.45, j * 0.3, seed) > 1 - rate && P.hash(i, j, seed) > 0.25;
    s.rect(x0 + i * gx, y0 + j * gy, ww, wh, lit ? on(i, j) : off);
  }
};

// ================================ lejos ================================
function far(bio) {
  const { w, h } = sizeOf(LAYERS.lejos), b = new P.Buf(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = (P.fbm(x * 0.006, y * 0.018, 3, 3) - 0.5) * 0.34; // bancos de niebla largos
    b.pset(x, y, col(airBand(bio, y / h - n, x, y, 22)));
  }
  const A = new Sil(w, h, 11), B = new Sil(w, h, 29); // dos planos: el de más atrás y el siguiente
  if (bio === 'noche') {
    // Luna con halo en escalones y cráteres.
    const mx = w * 0.7, my = h * 0.36, r = 30, moon = P.mix(BLUE_T, WHITE, 0.35);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const d = Math.hypot(x - mx, y - my);
      if (d < r) {
        const cr = P.fbm(x * 0.09, y * 0.09, 3, 41) > 0.56 ? 0.1 : 0, edge = P.clamp((d / r - 0.6) * 0.35);
        b.pset(x, y, col(shade(moon, 0.62 - cr - edge)));
      } else if (d < r + 90) {
        const k = P.band(1 - (d - r) / 90, 6, x, y, 0.8) / 5;
        b.pset(x, y, col(P.mix(P.unpack(b.get(x, y)), BLUE_T, k * k * 0.26)));
      }
    }
    for (const [S, n, tall, t] of [[A, 13, 0.34, 4], [B, 9, 0.5, 3]]) for (let i = 0; i < n; i++) {
      const tw = S.I(24, 62), x = Math.round((i + S.R(0.05, 0.6)) * (w / n)) - 12, top = Math.round(h * S.R(tall, tall + 0.36));
      S.rect(x, top, tw, h - top, t);
      if (S.r() < 0.6) S.rect(x + (tw >> 2), top - S.I(10, 26), tw >> 1, 30, t); // cuerpo de arriba
      for (let q = 0; q < tw; q++) { const d = P.fbm(q * 0.16, i + n, 2, 5) * 12; for (let k = 0; k < d; k++) S.set(x + q, top - k, t); } // corona rota
      const ax = x + S.I(4, tw - 4); S.stroke(ax, top, ax, top - S.I(18, 52), 1, 1, t); S.rect(ax - 2, top - 16, 5, 1, t);
      windows(S, x + 4, top + 8, tw - 6, h - top, 7, 11, 3, 5, i + n * 7, S === A ? 0.26 : 0.32, () => 7, t - 1);
      S.rect(x + tw - 5, top, 5, h - top, t - 1); // costado en sombra
    }
    // Acueducto: arcos seguidos.
    const y0 = Math.round(h * 0.7);
    B.rect(0, y0, w, 9, 3); B.rect(0, y0 - 2, w, 2, 4);
    for (let x = -10; x < w; x += 52) { B.rect(x, y0, 10, h - y0, 3); for (let q = 0; q < 42; q++) { const d = Math.round(21 - Math.sqrt(Math.max(0, 21 * 21 - (q - 21) ** 2))); B.rect(x + 10 + q, y0 + 9, 1, d, 3); } }
  } else if (bio === 'selva') {
    // Troncos gigantes que se abren abajo, y el techo de hojas con huecos de luz.
    for (const [S, n, t] of [[A, 9, 4], [B, 6, 3]]) for (let i = 0; i < n; i++) {
      const cx = (i + S.R(0.15, 0.85)) * (w / n), tw = S === A ? S.R(9, 20) : S.R(20, 38), ph = S.R(0, 6);
      for (let y = 0; y < h; y++) {
        const v = y / h, half = (tw / 2) * (1 + Math.pow(v, 6) * 1.6 + Math.pow(1 - v, 8) * 0.8), c = cx + Math.sin(y * 0.012 + ph) * tw * 0.3;
        for (let x = Math.round(c - half); x <= c + half; x++) S.set(x, y, P.noise(x * 0.3, y * 0.02, i) > 0.66 || x > c + half * 0.55 ? t - 1 : t);
      }
      for (let k = 0; k < 4; k++) { const y = S.R(h * 0.12, h * 0.6), s = S.r() < 0.5 ? -1 : 1; S.branches(cx, y, -Math.PI / 2 + s * S.R(0.7, 1.1), S.R(26, 52), tw * 0.3, 2, t, (px, py) => S.bush(px, py, 15, 8, t)); }
    }
    for (const [S, t, y, amp] of [[A, 4, 0.13, 54], [B, 3, 0.06, 46]]) for (let i = 0; i < 26; i++) S.bush((i / 25) * w, h * y + (P.fbm(i * 0.6, 2, 2, t) - 0.5) * amp * 2, 30, 20, t);
    for (let i = 0; i < 12; i++) { const x = B.R(0, w), x1 = x + B.R(60, 170); B.sag(x, h * B.R(0.08, 0.4), x1, h * B.R(0.08, 0.4), B.R(24, 70), 3, 1.6); }
  } else if (bio === 'brasa') {
    // Volcanes atrás; delante, hornos con chimeneas y humo; el resplandor viene de abajo.
    for (let i = 0; i < 4; i++) { const cx = (i + 0.5) * (w / 4) + A.R(-40, 40), top = h * A.R(0.42, 0.56); for (let y = Math.round(top); y < h; y++) { const half = 12 + (y - top) * 0.85 + P.fbm(y * 0.05, i, 2, 3) * 16; A.rect(Math.round(cx - half), y, Math.round(half * 2), 1, 4); if (P.noise(cx + y * 0.1, y * 0.06, 9) > 0.45) A.rect(Math.round(cx + Math.sin(y * 0.07 + i) * 9), y, 2, 1, 7); } }
    for (let i = 0; i < 8; i++) {
      const x = Math.round((i + B.R(0.1, 0.7)) * (w / 8)), tw = B.I(12, 22), top = Math.round(h * B.R(0.36, 0.66));
      for (let y = top; y < h; y++) { const f = Math.round(((y - top) / h) * 9); B.rect(x - f, y, tw + f * 2, 1, (y - top) % 34 < 3 ? 4 : 3); B.rect(x + tw + f - 4, y, 4, 1, 2); }
      B.rect(x - 2, top, tw + 4, 4, 4);
      B.rect(x + 2, top, tw - 4, 1, 6); // boca encendida
      let sx = x + tw / 2, r = tw * 0.4; for (let y = top - 4; y > top - 130; y -= 5) { sx += 2.2 + Math.sin(y * 0.06 + i) * 1.6; r += 0.75; for (let k = 0; k < 3; k++) A.disc(sx + A.R(-r, r) * 0.5, y + A.R(-3, 3), r * 0.7, 3); }
      const bx = x - B.I(10, 26), bw = B.I(46, 74), by = Math.round(h * B.R(0.78, 0.9)); B.rect(bx, by, bw, h - by, 3); for (let q = 0; q < bw; q += 12) { B.stroke(bx + q, by, bx + q + 12, by - 7, 1, 1, 3); B.rect(bx + q + 4, by + 10, 4, 7, 7); }
    }
  } else {
    // Torres tupidas con ventanas prendidas, remates escalonados y faros de antena.
    for (const [S, n, lo, hi, t] of [[A, 19, 0.24, 0.52, 4], [B, 12, 0.36, 0.66, 3]]) for (let i = 0; i < n; i++) {
      const tw = S.I(26, 52), x = Math.round((i + S.R(0, 0.5)) * (w / n)) - 14, top = Math.round(h * S.R(lo, hi));
      S.rect(x, top, tw, h - top, t);
      const st = S.I(0, 3); for (let q = 1; q <= st; q++) S.rect(x + q * 5, top - q * 8, tw - q * 10, 8, t);
      const cx = x + (tw >> 1); S.stroke(cx, top - st * 8, cx, top - st * 8 - S.I(14, 44), 1, 1, t);
      const kind = i % 3;
      if (kind === 0) for (let y = top + 6; y < h; y += 6) { if (P.hash(i, y, 4) > 0.5) S.rect(x + 4, y, tw - 10, 2, P.hash(i, y, 8) > 0.72 ? 7 : t - 1); }
      else windows(S, x + 4, top + 6, tw - 6, h - top, kind === 1 ? 5 : 8, 7, kind === 1 ? 2 : 4, 3, i + n * 3, 0.42, (q, j) => (P.hash(q >> 1, j >> 1, i) > 0.5 ? 6 : 7), t - 1);
      S.rect(x + tw - 3, top, 3, h - top, t - 1);
    }
    for (let i = 0; i < 3; i++) { const y = Math.round(h * (0.72 + i * 0.07)); B.rect(0, y, w, 4, 3); B.rect(0, y + 4, w, 1, 2); for (let x = i * 17; x < w; x += 58) B.rect(x, y + 4, 5, h - y, 3); for (let x = 0; x < w; x += 13) if (P.hash(x, i, 2) > 0.55) B.rect(x, y - 1, 4, 1, i % 2 ? 6 : 7); } // vías elevadas
  }
  A.paint(b, bio, { dark: [0.26, -0.03], rim: 0.7 });
  // Aire entre los dos planos.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (A.get(x, y) && P.bt(x, y) < 0.34 + 0.2 * (y / h)) b.pset(x, y, col(airBand(bio, y / h, x, y)));
  B.paint(b, bio, { dark: [0.44, 0.12], rim: 0.8 });
  return b;
}

// ================================ medio ================================
function mid(bio) {
  const { w, h } = sizeOf(LAYERS.medio), b = new P.Buf(w, h), S = new Sil(w, h, 47), F = new Sil(w, h, 61);
  if (bio === 'noche') {
    // Galería en ruinas: pilares de ladrillo unidos por arcos a varias alturas.
    const cols = [30, 176, 318, 470, 622, 724];
    const pillar = (x, y0, y1, pw) => {
      for (let y = y0; y < y1; y++) for (let q = 0; q < pw; q++) {
        const ex = P.fbm((x + q) * 0.09, y * 0.09, 2, 9);
        if ((q < 3 || q > pw - 4) && ex > 0.56) continue;
        if (y - y0 < ex * 26) continue;
        const row = Math.floor(y / 7), joint = y % 7 === 0 || (q + (row % 2) * 6) % 13 === 0;
        S.set(x + q, y, joint ? 1 : q > pw * 0.7 ? 2 : P.hash(Math.floor((q + (row % 2) * 6) / 13), row, x) > 0.8 ? 4 : 3);
      }
    };
    cols.forEach((x, i) => { const y0 = [0, 180, 0, 330, 60, 0][i], pw = [40, 30, 44, 34, 40, 30][i]; pillar(x, y0, h, pw); for (let y = y0 + 90; y < h; y += 210) { S.rect(x - 4, y, pw + 8, 5, 4); S.rect(x - 2, y + 5, pw + 4, 3, 2); } });
    for (const [i, y] of [[0, 300], [1, 510], [2, 408], [3, 640], [0, 730], [2, 800], [4, 560], [3, 420]]) {
      const x0 = cols[i] + 34, x1 = cols[i + 1] + 4, r = (x1 - x0) / 2, broken = (i + y) % 3 === 0 ? 0.62 : 2;
      for (let x = x0; x < x1; x++) { const u = (x - x0) / (x1 - x0); if (u > broken + P.fbm(x * 0.2, y, 2, 3) * 0.12) continue; const d = r * 0.62 * (1 - Math.sqrt(Math.max(0, 1 - ((x - x0 - r) / r) ** 2))); S.rect(x, y - 10, 1, 10 + d + 5, 3); S.rect(x, y - 10, 1, 2, 4); S.rect(x, y + d + 3, 1, 2, 2); if (x % 13 === 0) S.rect(x, y - 7, 1, 6, 2); }
    }
    // Árboles coral: nacen sobre un arco o un pilar, nunca en el aire.
    const tint = (px, py) => { F.disc(px, py, 2.4, 11); F.disc(px + F.R(-4, 4), py + F.R(-3, 3), 1.6, 12); };
    for (const [x, y, l] of [[126, 292, 30], [398, 400, 36], [486, 352, 30], [570, 632, 38], [250, 502, 30], [122, 722, 38], [690, 552, 30], [398, 792, 38]]) { F.branches(x, y, -Math.PI / 2 + F.R(-0.12, 0.12), l, 7, 5, 10, tint); F.stroke(x, y, x - 9, y + 3, 3, 1, 10); F.stroke(x, y, x + 9, y + 3, 3, 1, 10); }
    for (let i = 0; i < 12; i++) S.chain(S.I(10, w - 10), S.I(0, h - 160), S.I(30, 120), 2);
  } else if (bio === 'selva') {
    const trunk = (cx, tw, y0, y1, lean) => {
      for (let y = y0; y < y1; y++) {
        const v = (y - y0) / (y1 - y0), half = (tw / 2) * (0.8 + Math.pow(v, 5) * 1.5), c = cx + lean * (v - 0.5) * 60 + Math.sin(y * 0.014 + cx) * 9;
        for (let x = Math.round(c - half); x <= c + half; x++) { const g = P.fbm((x - c) * 0.24 + Math.sin(y * 0.03) * 1.2, y * 0.018, 2, cx | 0); S.set(x, y, g > 0.6 ? 1 : x > c + half * 0.45 ? 2 : g < 0.38 && x < c ? 4 : 3); }
      }
    };
    trunk(96, 58, 0, h, 0.5); trunk(356, 38, 0, h, -0.6); trunk(610, 74, 0, h, 0.3); trunk(236, 22, 120, h, 0.9); trunk(480, 18, 0, h, -0.4);
    const tip = (px, py) => { F.bush(px, py, 22, 11, 3); if (F.r() < 0.6) F.stroke(px, py + 6, px + F.R(-4, 4), py + F.R(26, 70), 1.4, 0.6, 2); };
    for (const [x, y, s] of [[104, 190, 1], [350, 120, -1], [366, 330, 1], [590, 260, -1], [104, 460, 1], [596, 560, -1], [350, 640, 1], [120, 740, 1], [600, 820, -1], [354, 850, -1]]) F.branches(x, y, -Math.PI / 2 + s * 0.95, F.R(38, 58), 12, 3, 3, tip);
    // Hongos repisa en los troncos, lianas entre ellos y helechos en las horquetas.
    for (let i = 0; i < 30; i++) { const [cx, tw] = [[96, 58], [356, 38], [610, 74]][i % 3], y = F.I(40, h - 30), s = F.r() < 0.5 ? -1 : 1, x = cx + s * tw * 0.42 + Math.sin(y * 0.014 + cx) * 9, r = F.R(5, 11); for (let q = 0; q <= r; q++) { F.rect(Math.round(x + s * q), y - Math.round((r - q) * 0.28), 1, 3, 4); } F.rect(Math.round(x + (s < 0 ? -r : 0)), y + 3, r, 1, i % 4 === 0 ? 7 : 1); }
    for (let i = 0; i < 16; i++) { const x = F.R(-20, w - 60), y = F.R(0, h - 120); F.sag(x, y, x + F.R(90, 220), y + F.R(-40, 40), F.R(26, 76), 2, 2); }
    for (let i = 0; i < 22; i++) { const x = F.R(0, w), y = F.R(40, h); for (let k = 0; k < 5; k++) F.fern(x, y, -Math.PI / 2 + (k - 2) * 0.5, F.R(16, 28), 3); }
  } else if (bio === 'brasa') {
    // Fundición: tanques, tuberías con bridas, pasarelas con baranda, engranajes y cucharones.
    const pipeV = (x, y0, y1, pw) => { S.rect(x, y0, pw, y1 - y0, 3); S.rect(x + 1, y0, Math.max(1, pw >> 2), y1 - y0, 4); S.rect(x + pw - (pw >> 2), y0, pw >> 2, y1 - y0, 2); for (let y = y0 + 20; y < y1; y += 58) { S.rect(x - 3, y, pw + 6, 5, 4); S.rect(x - 3, y + 5, pw + 6, 2, 1); } };
    const pipeH = (x0, x1, y, pw) => { S.rect(x0, y, x1 - x0, pw, 3); S.rect(x0, y + 1, x1 - x0, Math.max(1, pw >> 2), 4); S.rect(x0, y + pw - (pw >> 2), x1 - x0, pw >> 2, 2); for (let x = x0 + 16; x < x1; x += 58) S.rect(x, y - 3, 5, pw + 6, 4); };
    F.gear(196, 250, 44, 3); F.gear(262, 306, 26, 3); F.gear(560, 470, 56, 3); F.gear(474, 520, 30, 3); F.gear(160, 700, 50, 3); F.gear(640, 820, 40, 3); F.gear(420, 120, 34, 3);
    pipeV(24, 0, h, 22); pipeV(334, 0, 560, 16); pipeV(358, 200, h, 26); pipeV(690, 0, h, 20); pipeV(566, 560, h, 14);
    pipeH(40, 340, 150, 14); pipeH(370, 700, 380, 18); pipeH(40, 366, 520, 16); pipeH(376, 700, 690, 14);
    for (const [x, y, tw, th] of [[84, 384, 70, 96], [590, 210, 78, 110], [440, 760, 84, 110], [96, 800, 74, 100]]) { S.rect(x, y, tw, th, 3); for (let q = 0; q < tw; q++) S.rect(x + q, y - Math.round(Math.sqrt(Math.max(0, 1 - ((q - tw / 2) / (tw / 2)) ** 2)) * 13), 1, 14, 3); S.rect(x + 4, y, 5, th, 4); S.rect(x + tw - 14, y, 14, th, 2); for (const k of [0.25, 0.8]) { S.rect(x - 2, y + Math.round(th * k), tw + 4, 4, 4); for (let q = 4; q < tw; q += 9) S.set(x + q, y + Math.round(th * k) + 1, 1); } for (let k = 0; k < 4; k++) S.rect(x + 16, y + Math.round(th * 0.42) + k * 6, tw - 34, 3, k % 2 ? 6 : 7); } // rejilla encendida
    for (const [x0, x1, y] of [[0, 300, 330], [400, 736, 300], [180, 560, 600], [0, 240, 670], [470, 736, 640], [150, 460, 880]]) { S.rect(x0, y, x1 - x0, 4, 3); S.rect(x0, y, x1 - x0, 1, 5); for (let x = x0; x < x1; x += 14) { S.rect(x, y - 13, 1, 13, 3); S.stroke(x, y + 4, x + 14, y + 11, 1, 1, 2); } S.rect(x0, y - 13, x1 - x0, 1, 4); S.rect(x0, y - 7, x1 - x0, 1, 2); S.rect(x0, y + 11, x1 - x0, 2, 2); }
    for (const [x, y, l] of [[280, 0, 120], [520, 0, 90], [120, 340, 70], [450, 610, 90], [640, 660, 70]]) { S.chain(x, y, l, 3); S.rect(x - 12, y + l + 4, 25, 16, 3); S.rect(x - 9, y + l + 20, 19, 4, 3); S.rect(x - 11, y + l + 4, 23, 2, 6); S.stroke(x, y + l, x - 12, y + l + 5, 1, 1, 3); S.stroke(x, y + l, x + 12, y + l + 5, 1, 1, 3); }
  } else {
    // Fachadas de callejón: ventanas, escaleras de incendio, aparatos, antenas y letreros verticales.
    const wall = (x, y0, ww, i) => {
      S.rect(x, y0, ww, h - y0, 3); S.rect(x - 3, y0, ww + 6, 5, 4); S.rect(x + ww - 8, y0 + 5, 8, h, 2);
      windows(S, x + 7, y0 + 16, ww - 16, h - y0, 17, 24, 10, 13, i * 5 + 1, 0.3, (q, j) => (P.hash(q, j, i) > 0.6 ? 6 : 7), 1);
      for (let y = y0 + 16; y < h; y += 24) for (let q = x + 7; q < x + ww - 16; q += 17) { S.rect(q, y + 13, 10, 1, 4); S.rect(q + 4, y, 1, 13, 3); if (P.hash(q, y, i) > 0.86) { S.rect(q + 1, y + 14, 9, 7, 2); S.rect(q + 1, y + 14, 9, 1, 4); S.rect(q + 3, y + 17, 4, 1, 1); } }
      for (let k = 0; k < 3; k++) { const ax = x + S.I(6, ww - 6), al = S.I(18, 46); S.stroke(ax, y0, ax, y0 - al, 1, 1, 3); for (let q = 0; q < 3; q++) S.rect(ax - 4 + q, y0 - al + 4 + q * 5, 9 - q * 2, 1, 3); }
      S.rect(x + 12, y0 - 14, 20, 14, 3); S.rect(x + 10, y0 - 17, 24, 3, 4); // tanque
    };
    wall(-10, 210, 104, 1); wall(150, 470, 92, 2); wall(286, 120, 74, 3); wall(424, 380, 110, 4); wall(588, 40, 150, 5);
    for (const [x, y] of [[98, 260], [364, 250], [364, 640], [246, 560]]) for (let k = 0; k < 5; k++) { F.rect(x - 6, y + k * 48, 44, 3, 4); F.rect(x, y + k * 48 - 9, 34, 1, 4); for (let q = 0; q <= 34; q += 6) F.rect(x + q, y + k * 48 - 9, 1, 9, 3); F.stroke(x + (k % 2 ? 4 : 30), y + k * 48, x + (k % 2 ? 30 : 4), y + (k + 1) * 48, 2, 2, 3); }
    // Letreros: caja oscura, marco de luz y barras que parecen letras (no dicen nada).
    for (const [x, y, sw, sh, t] of [[112, 420, 22, 86, 6], [262, 300, 20, 70, 7], [398, 470, 22, 92, 7], [560, 190, 22, 80, 6], [560, 600, 22, 96, 7], [128, 660, 22, 80, 7], [262, 740, 20, 84, 6], [398, 800, 22, 70, 6]]) {
      F.rect(x, y, sw, sh, 1); F.rect(x, y, sw, 1, t); F.rect(x, y + sh - 1, sw, 1, t); F.rect(x, y, 1, sh, t); F.rect(x + sw - 1, y, 1, sh, t);
      for (let k = 0; k < Math.floor((sh - 6) / 15); k++) { const g = Math.floor(P.hash(x, y, k) * 4), gy = y + 5 + k * 15, gx = x + 5, gw = sw - 10; if (g !== 1) F.rect(gx, gy, gw, 2, t); if (g !== 2) F.rect(gx, gy + 8, gw, 2, t); if (g !== 0) F.rect(gx, gy, 2, 10, t); F.rect(gx + gw - 2, gy + (g > 1 ? 4 : 0), 2, g > 1 ? 6 : 10, t); }
    }
    for (let i = 0; i < 14; i++) { const x = F.R(-20, w - 80), y = F.R(60, h - 80); F.sag(x, y, x + F.R(80, 230), y + F.R(-30, 30), F.R(12, 40), 1, 1); }
  }
  const dark = { noche: [0.66, 0.2], selva: [0.72, 0.26], brasa: [0.76, 0.3], neon: [0.74, 0.36] }[bio];
  const dir = bio === 'brasa' || bio === 'neon' ? [-1, 1] : [-1, -1]; // en Brasa y Neón la luz sube del piso
  const lamp = bio === 'neon' ? 0.56 : 1;
  S.paint(b, bio, { dark, dir, lamp }); F.paint(b, bio, { dark, dir, lamp: lamp * 1.15, tint: shade(MAG, 0.62) });
  return b;
}

// ================================ cerca ================================
function near(bio) {
  const { w, h } = sizeOf(LAYERS.cerca), b = new P.Buf(w, h), S = new Sil(w, h, 83);
  const side = (i) => (i % 2 ? w - S.R(0, 118) : S.R(0, 118)); // el centro queda limpio para jugar
  if (bio === 'noche' || bio === 'selva') {
    for (let i = 0; i < 34; i++) {
      const x0 = side(i), y0 = S.R(-20, h), len = S.R(50, 190), ph = S.R(0, 6);
      for (let t = 0; t < len; t++) { const x = x0 + Math.sin(t * 0.05 + ph) * 5; S.set(x, y0 + t, 2); if (t % 9 === 0) S.leaf(x, y0 + t, t % 18 ? 0.5 : Math.PI - 0.5, 7, 2, 2, 3); }
    }
    for (let i = 0; i < (bio === 'selva' ? 46 : 22); i++) {
      const left = i % 2 === 0, x = left ? S.R(-14, 26) : w - S.R(-14, 26), y = S.R(20, h), a = left ? 0 : Math.PI;
      if (bio === 'selva' && i % 3 !== 0) for (let k = -2; k <= 2; k++) S.leaf(x, y, a + k * 0.42 + (left ? -0.3 : 0.3), S.R(44, 92), S.R(9, 15), 2, 3);
      else for (let k = -2; k <= 2; k++) S.fern(x, y, a + k * 0.4 + (left ? -0.4 : 0.4), S.R(34, 66), 2);
    }
    if (bio === 'noche') for (let i = 0; i < 7; i++) S.chain(Math.round(side(i)), S.I(0, h), S.I(80, 220), 3);
  } else if (bio === 'brasa') {
    for (let i = 0; i < 40; i++) { // roca en punta desde los lados
      const left = i % 2 === 0, y = S.R(0, h), len = S.R(26, 92), th = S.R(12, 30);
      for (let q = 0; q < len; q++) { const u = q / len, half = th * (1 - u) * (0.8 + P.fbm(q * 0.12, i, 2, 5) * 0.5), x = left ? q : w - 1 - q; S.rect(x, Math.round(y + u * 10 - half), 1, Math.round(half * 2), 2); }
    }
    for (let i = 0; i < 9; i++) S.chain(Math.round(side(i)), S.I(0, h), S.I(90, 260), 3);
  } else {
    for (let i = 0; i < 8; i++) { const x = Math.round(side(i)), pw = S.I(5, 11); const y0 = S.I(0, h), l = S.I(160, 420); S.rect(x, y0, pw, l, 2); S.rect(x + 1, y0, 1, l, 4); for (let y = y0; y < y0 + l; y += 46) S.rect(x - 2, y, pw + 4, 4, 3); }
    for (let i = 0; i < 26; i++) { const left = i % 2 === 0, y = S.R(0, h), x0 = left ? -10 : w + 10; S.sag(x0, y, left ? S.R(50, 130) : w - S.R(50, 130), y - S.R(10, 70), S.R(20, 60), 2, 2); }
    for (let i = 0; i < 9; i++) { const left = i % 2 === 0, y = S.I(20, h - 60), x = left ? 0 : w - S.I(40, 74), sw = left ? S.I(40, 74) : w - x; S.rect(x, y, sw, 28, 2); S.rect(x, y, sw, 2, 4); for (let q = 6; q < 24; q += 4) S.rect(x + 6, y + q, sw - 12, 1, 1); }
  }
  // Casi negro: el color de abajo del aire, con un filo apenas más claro.
  const base = airAt(bio, bio === 'brasa' || bio === 'neon' ? 0.7 : 0.5), tones = [0.9, 0.82, 0.7, 0.58, 0.5].map((k) => col(P.mix(base, BLACK, k)));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const t = S.get(x, y); if (t) b.pset(x, y, tones[Math.min(4, t - 1 + (S.get(x, y - 1) ? 0 : 1))]); }
  return b;
}

// ---- Niebla que se mueve (se repite a lo ancho). Va en gris: cada bioma la tiñe con su aire ----
function fogTex() {
  const W = 320, H = 96, b = new P.Buf(W, H);
  const f = P.tile((x, y) => P.fbm(x * 0.02, y * 0.05, 3, 31), W), c = arr('#193B8C');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = f(x, y) * Math.sin((y / H) * Math.PI), a = P.clamp((v - 0.32) * 1.6) * 0.55; // se apaga arriba y abajo
    if (a > 0.02 && P.bt(x, y) < a * 1.6) b.pset(x, y, (P.col(c) & 0x00ffffff) | (Math.round(a * 255) << 24));
  }
  return b;
}

const only = process.argv.find((a) => BIOMES[a]);
const made = {};
for (const bio of only ? [only] : Object.keys(BIOMES)) {
  made[bio] = { lejos: far(bio), medio: mid(bio), cerca: near(bio) };
  for (const [name, buf] of Object.entries(made[bio])) P.save(buf, path.join(OUT, `${bio}-${name}.png`));
}
if (!only) {
  P.save(fogTex(), path.join(OUT, 'niebla.png'));
  fs.writeFileSync(path.join(OUT, 'fondo.json'), `${JSON.stringify({ rooms: ROOMS, view: { w: VIEW_W, h: VIEW_H }, layers: LAYERS }, null, 2)}\n`);
}
console.log('fondos en', path.relative(ROOT, OUT));

if (process.argv.includes('--preview')) {
  // Cada bioma armado en la fila de abajo y en la de arriba del mundo, como se vería sin bloques.
  const view = (L, room) => {
    const v = new P.Buf(VIEW_W, VIEW_H);
    for (const [name, { depth, margin }] of Object.entries(LAYERS)) {
      const oy = Math.max(0, L[name].h - VIEW_H - Math.round(room * VIEW_H * depth));
      for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) { const c = L[name].get(x + margin, y + oy); if (c) v.pset(x, y, c); }
    }
    return v;
  };
  fs.mkdirSync(path.join(ROOT, '.tmp/risco'), { recursive: true });
  P.save(P.sheet(Object.entries(made).flatMap(([bio, L]) => [{ buf: view(L, 0), label: `${bio.toUpperCase()} 0`, scale: 1 }, { buf: view(L, 2), label: `${bio.toUpperCase()} 2`, scale: 1 }]), { cols: 2, gap: 8 }), path.join(ROOT, '.tmp/risco/fondos.png'));
}
