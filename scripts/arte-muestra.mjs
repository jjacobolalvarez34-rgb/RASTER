// Arte de muestra para el Estudio (2026-12-14): piezas dibujadas con código, pensadas para verse
// como muro de LED (formas grandes, contraste alto, colores de docs/marca/tokens.css).
// Escribe PNG en apps/screen/public/muestras/ y un indice.json. Uso: node scripts/arte-muestra.mjs
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = 'apps/screen/public/muestras';
const W = 480, H = 270;
const C = { red: [255, 45, 85], green: [0, 255, 133], blue: [46, 107, 255], white: [242, 242, 242], amber: [255, 176, 32], magenta: [255, 61, 203] };

// ─── PNG mínimo (RGBA, sin filtros) ───
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (b) => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
function png(px) {
  const raw = Buffer.alloc((W * 4 + 1) * H);
  for (let y = 0; y < H; y++) px.copy(raw, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/** Dibuja con una función por píxel (con 4×4 muestras: bordes suaves). f(x, y) → [r, g, b, a] o null. */
function paint(f) {
  const px = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < 4; sy++)
        for (let sx = 0; sx < 4; sx++) {
          const c = f(x + (sx + 0.5) / 4, y + (sy + 0.5) / 4);
          if (!c) continue;
          const al = c[3] ?? 1;
          r += c[0] * al; g += c[1] * al; b += c[2] * al; a += al;
        }
      const i = (y * W + x) * 4;
      if (a > 0) { px[i] = r / a; px[i + 1] = g / a; px[i + 2] = b / a; }
      px[i + 3] = Math.round((a / 16) * 255);
    }
  return px;
}

const mix = (p, q, t) => p.map((v, k) => v + (q[k] - v) * t);
const inPoly = (x, y, pts) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const cx = W / 2, cy = H / 2;

const pieces = [
  {
    id: 'ondas', name: 'Ondas', effect: 'pulso', color: 'original',
    // Anillos concéntricos que pasan del rojo al azul.
    f: (x, y) => {
      const d = Math.hypot(x - cx, y - cy);
      if (d > 128) return null;
      const ring = Math.floor(d / 16);
      if ((d % 16) > 9) return null;
      return [...mix(C.red, C.blue, ring / 7), 1];
    },
  },
  {
    id: 'rayo', name: 'Rayo', effect: 'glitch', color: 'original',
    f: (x, y) => {
      const bolt = [[262, 20], [180, 150], [236, 150], [200, 252], [300, 110], [242, 110], [290, 20]].map(([a, b]) => [a, b]);
      if (inPoly(x, y, bolt)) return [...mix(C.white, C.amber, Math.min(1, (y - 20) / 230)), 1];
      return null;
    },
  },
  {
    id: 'corazon', name: 'Corazón', effect: 'pulso', color: 'original',
    f: (x, y) => {
      const u = (x - cx) / 95, v = -(y - cy - 10) / 95;
      const k = u * u + v * v - 1;
      if (k * k * k - u * u * v * v * v > 0) return null;
      return [...mix(C.magenta, C.red, (y - 40) / 200), 1];
    },
  },
  {
    id: 'ecualizador', name: 'Ecualizador', effect: 'agudos', color: 'original',
    // Barras de alturas distintas, del verde al ámbar y rojo arriba (como un vúmetro).
    f: (x, y) => {
      const n = 12, bw = 28, gap = 10, x0 = (W - (n * bw + (n - 1) * gap)) / 2;
      const i = Math.floor((x - x0) / (bw + gap));
      if (i < 0 || i >= n || (x - x0) % (bw + gap) > bw) return null;
      const h = [90, 140, 190, 230, 170, 120, 200, 240, 160, 110, 150, 80][i];
      const top = 250 - h;
      if (y < top || y > 250) return null;
      if ((250 - y) % 16 > 11) return null; // segmentos, como LED
      const t = (250 - y) / 240;
      return [...(t < 0.6 ? mix(C.green, C.amber, t / 0.6) : mix(C.amber, C.red, (t - 0.6) / 0.4)), 1];
    },
  },
  {
    id: 'estrella', name: 'Estrella', effect: 'particulas', color: 'original',
    f: (x, y) => {
      const pts = Array.from({ length: 10 }, (_, k) => {
        const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 50 : 120;
        return [cx + r * Math.cos(a), cy + 8 + r * Math.sin(a)];
      });
      if (!inPoly(x, y, pts)) return null;
      return [...mix(C.amber, C.white, Math.max(0, 1 - Math.hypot(x - cx, y - cy - 8) / 120)), 1];
    },
  },
  {
    id: 'ojo', name: 'Ojo', effect: 'agudos', color: 'original',
    f: (x, y) => {
      const u = (x - cx) / 170, v = (y - cy) / 85;
      const lid = Math.abs(v) < (1 - u * u) && Math.abs(u) < 1;
      if (!lid) return null;
      const d = Math.hypot(x - cx, y - cy);
      if (d < 22) return [0, 0, 0, 1];
      if (d < 60) return [...mix(C.green, C.blue, d / 60), 1];
      return [...C.white, 1];
    },
  },
];

mkdirSync(OUT, { recursive: true });
for (const p of pieces) writeFileSync(`${OUT}/${p.id}.png`, png(paint(p.f)));
const textos = [
  { id: 'bienvenidos', name: 'Bienvenidos', texto: 'BIENVENIDOS', effect: 'particulas', color: 'blanco' },
  { id: 'promo', name: 'Promo', texto: '2X1 HASTA LAS 12', effect: 'pulso', color: 'rojo' },
];
writeFileSync(`${OUT}/indice.json`, JSON.stringify({ imagenes: pieces.map(({ f: _f, ...rest }) => ({ ...rest, file: `${rest.id}.png` })), carteles: textos }, null, 2) + '\n');
console.log(`Listo: ${pieces.length} imágenes y ${textos.length} carteles en ${OUT}`);
