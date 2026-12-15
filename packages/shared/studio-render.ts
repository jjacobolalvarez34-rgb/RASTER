// Dibujo de un arte del Estudio (Etapa 8, D-049) como muro de LED: la imagen se achica a celdas y
// cada celda se prende o no (con tramado), como el resto de RASTER VISUAL. La misma cuenta la usan
// la pantalla y la vista previa del panel del operador. Puro: sin DOM.

import { GLYPH_H, GLYPH_W, textMask, textWidth } from './pixelfont.ts';
import type { ArtColor, StudioArt } from './studio.ts';

type Rgb = readonly [number, number, number];
// docs/marca/tokens.css
const TINT: Record<Exclude<ArtColor, 'original'>, Rgb> = {
  blanco: [242, 242, 242],
  azul: [46, 107, 255],
  magenta: [255, 61, 203],
  rojo: [255, 45, 85],
  verde: [0, 255, 133],
};
const RED: Rgb = [255, 45, 85];
const BLUE: Rgb = [46, 107, 255];
/** "Color con los agudos": el logo recorre estos colores de la marca. */
const TREBLE_RAMP: readonly Rgb[] = [TINT.azul, TINT.magenta, TINT.rojo, TINT.verde];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

/** La imagen hecha celdas: color de cada una y cuánto "es logo" (0–1). */
export interface LogoCells {
  w: number;
  h: number;
  rgb: Uint8ClampedArray;
  mask: Float32Array;
  /** Video o GIF: lo oscuro queda apagado (no se pasa a blanco como en un logo). */
  photo?: boolean;
}

/** Lo que el arte escucha de la música (lo mismo que dan las visuales). */
export interface ArtLevels {
  bass: number;
  treble: number;
  /** Segundos desde el último golpe. */
  beatAge: number;
}

/**
 * Achica la imagen (RGBA, sw × sh) a lo más maxW × maxH celdas sin deformarla (promedio por área).
 * Qué parte es logo: si la imagen tiene transparencia, lo que no es transparente; si no, lo que se
 * distingue del color de las esquinas (un logo sobre fondo blanco queda sin el blanco).
 * Con `photo` (video o GIF) no se busca fondo: cada celda prende según lo clara que es (el negro
 * del video es pared apagada), así no parpadea cuando cambian las esquinas de un cuadro a otro.
 */
export function logoCells(src: Uint8ClampedArray, sw: number, sh: number, maxW: number, maxH: number, photo = false): LogoCells {
  const k = Math.min(maxW / sw, maxH / sh);
  const w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
  // ¿Tiene transparencia de verdad?
  let clear = 0;
  for (let i = 3; i < src.length; i += 4) if (src[i]! < 128) clear++;
  const transparent = clear > (sw * sh) / 50;
  // Color del fondo: promedio de las 4 esquinas.
  const corner = [0, sw - 1, (sh - 1) * sw, sh * sw - 1].map((p) => [src[p * 4]!, src[p * 4 + 1]!, src[p * 4 + 2]!]);
  const bg = [0, 1, 2].map((c) => corner.reduce((s, v) => s + v[c]!, 0) / 4);
  const rgb = new Uint8ClampedArray(w * h * 3);
  const mask = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor((y * sh) / h), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * sh) / h));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor((x * sw) / w), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * sw) / w));
      let r = 0, g = 0, b = 0, a = 0, d = 0, n = 0, wsum = 0;
      for (let yy = y0; yy < y1; yy++)
        for (let xx = x0; xx < x1; xx++) {
          const i = (yy * sw + xx) * 4;
          const al = src[i + 3]! / 255;
          const dist = Math.hypot(src[i]! - bg[0]!, src[i + 1]! - bg[1]!, src[i + 2]! - bg[2]!) / 441.7;
          // El color sale de lo que es logo: sin transparencia, pesa más lo que se aleja del fondo
          // (así el borde de un logo sobre blanco no queda desteñido).
          const wt = transparent || photo ? al : al * dist;
          r += src[i]! * wt;
          g += src[i + 1]! * wt;
          b += src[i + 2]! * wt;
          wsum += wt;
          a += al;
          d += photo ? (Math.max(src[i]!, src[i + 1]!, src[i + 2]!) / 255) * al : dist;
          n++;
        }
      const o = y * w + x;
      rgb[o * 3] = wsum ? r / wsum : 0;
      rgb[o * 3 + 1] = wsum ? g / wsum : 0;
      rgb[o * 3 + 2] = wsum ? b / wsum : 0;
      mask[o] = photo ? Math.min(1, (d / n) * 1.8) : transparent ? a / n : Math.min(1, ((d / n) * 2.2) ** 1.2);
    }
  }
  return photo ? { w, h, rgb, mask, photo } : { w, h, rgb, mask };
}

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * Dibuja el arte encima de lo que ya hay en `px` (W × H, RGBA): el logo al centro, con su efecto.
 * Devuelve cuántas celdas prendió.
 */
export function renderArt(px: Uint8ClampedArray, W: number, H: number, logo: LogoCells, art: Pick<StudioArt, 'effect' | 'color' | 'intensity'>, t: number, lv: ArtLevels): number {
  const k = art.intensity / 100;
  const hit = Math.max(0, 1 - lv.beatAge * 3); // golpe reciente: 1 → 0 en 0,33 s
  const tint = art.color === 'original' ? null : TINT[art.color];
  let lit = 0;
  const put = (x: number, y: number, c: Rgb | readonly number[], gain = 1) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    if (!px[i + 3]) lit++;
    px[i] = c[0]! * gain;
    px[i + 1] = c[1]! * gain;
    px[i + 2] = c[2]! * gain;
    px[i + 3] = 255;
  };
  const colorAt = (o: number): readonly number[] => {
    if (tint) return tint;
    const c = [logo.rgb[o * 3]!, logo.rgb[o * 3 + 1]!, logo.rgb[o * 3 + 2]!];
    if (logo.photo) return c;
    // El negro en un proyector es luz apagada: lo muy oscuro del logo se muestra en blanco.
    return Math.max(c[0]!, c[1]!, c[2]!) < 90 ? TINT.blanco : c;
  };
  // Color con los agudos: el tono avanza solo y salta con los agudos; cuánto tiñe depende de ellos.
  let treble: Rgb | null = null, trebleMix = 0;
  if (art.effect === 'agudos') {
    const pos = (((t * 0.15 + lv.treble * k * 1.5) % 1) + 1) % 1 * TREBLE_RAMP.length;
    const a = TREBLE_RAMP[Math.floor(pos)]!, b = TREBLE_RAMP[(Math.floor(pos) + 1) % TREBLE_RAMP.length]!, f = pos % 1;
    treble = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    trebleMix = Math.min(1, 0.5 + k * (0.45 + 0.3 * lv.treble + 0.3 * hit));
  }
  const cellColor = (o: number): readonly number[] => {
    const c = colorAt(o);
    if (!treble) return c;
    return [c[0]! + (treble[0] - c[0]!) * trebleMix, c[1]! + (treble[1] - c[1]!) * trebleMix, c[2]! + (treble[2] - c[2]!) * trebleMix];
  };

  if (art.effect === 'particulas') {
    // Cada celda del logo es una partícula: con cada golpe salen volando y vuelven a su lugar.
    const spread = k * (2 + 26 * hit + 4 * lv.bass);
    const ox = Math.round((W - logo.w) / 2), oy = Math.round((H - logo.h) / 2);
    for (let y = 0; y < logo.h; y++)
      for (let x = 0; x < logo.w; x++) {
        const o = y * logo.w + x;
        if (logo.mask[o]! <= BAYER[((y & 3) << 2) | (x & 3)]!) continue;
        const a = hash(o) * Math.PI * 2 + t * 0.4 * (hash(o + 7) - 0.5);
        const r = spread * (0.3 + hash(o + 3));
        put(Math.round(ox + x + Math.cos(a) * r), Math.round(oy + y + Math.sin(a) * r * 0.7), colorAt(o), 0.8 + 0.2 * (1 - hit));
      }
    return lit;
  }

  // Pulso: el logo crece con el bajo. Glitch, pulso, barrido y ola comparten el dibujo celda por celda.
  const s = art.effect === 'pulso' ? 1 + k * (0.1 * lv.bass + 0.06 * hit) : 1;
  const bw = logo.w * s, bh = logo.h * s;
  const x0 = (W - bw) / 2, y0 = (H - bh) / 2;
  const gain =
    art.effect === 'pulso' ? 0.75 + 0.25 * Math.min(1, lv.bass + hit) * (0.4 + 0.6 * k) : art.effect === 'agudos' ? 0.75 + 0.25 * Math.min(1, lv.treble + hit) : 0.9;
  // Glitch: renglones corridos (más con cada golpe) y bordes rojo/azul.
  const glitchAmt = art.effect === 'glitch' ? k * (0.06 + 0.5 * hit) : 0;
  const split = art.effect === 'glitch' ? Math.round(k * (1 + 1.5 * hit)) : 0;
  const frame = Math.floor(t * 9);
  // Barrido raster: una franja clara baja por el logo y deja una estela que se apaga de a poco, como
  // una pantalla que se redibuja. La estela se mide en vueltas, así al volver arriba no hay salto.
  const sweepP = bh * 1.25;
  const sweep = y0 - bh * 0.1 + ((t * 0.32) % 1) * sweepP;
  const sample = (fx: number, fy: number) => {
    const sx = Math.floor((fx - x0) / s), sy = Math.floor((fy - y0) / s);
    if (sx < 0 || sy < 0 || sx >= logo.w || sy >= logo.h) return -1;
    return sy * logo.w + sx;
  };
  for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, Math.ceil(y0 + bh)); y++) {
    const band = Math.floor(y / 3);
    let shift = glitchAmt && hash(band * 13 + frame) < glitchAmt ? Math.round((hash(band + frame * 7) - 0.5) * 12 * k) : 0;
    // Ola: cada renglón se corre de lado siguiendo una onda que se hace más alta con el bajo.
    if (art.effect === 'ola') shift = Math.round(Math.sin((y - y0) * 0.22 - t * 3) * k * (1.5 + 3 * lv.bass + 2 * hit));
    let rowGain = gain, rowColor: Rgb | null = null;
    if (art.effect === 'barrido') {
      const behind = (((sweep - y) % sweepP) + sweepP) % sweepP;
      if (behind < 2) rowColor = TINT.blanco;
      rowGain = Math.min(1, 0.6 + (0.3 + 0.1 * hit) * Math.exp(-behind / (bh * 0.2)) + 0.1 * (1 - k));
    }
    for (let x = Math.max(0, Math.floor(x0) - split - 12); x < Math.min(W, Math.ceil(x0 + bw) + split + 12); x++) {
      const th = BAYER[((y & 3) << 2) | (x & 3)]!;
      const o = sample(x - shift, y);
      if (o >= 0 && logo.mask[o]! > th) {
        put(x, y, rowColor ?? cellColor(o), rowGain);
        continue;
      }
      if (!split) continue;
      // Bordes de color corrido: rojo de un lado, azul del otro.
      const l = sample(x - shift - split, y), r = sample(x - shift + split, y);
      if (l >= 0 && logo.mask[l]! > th) put(x, y, RED, 0.85);
      else if (r >= 0 && logo.mask[r]! > th) put(x, y, BLUE, 0.85);
    }
  }
  return lit;
}

/** Celdas que entran en el muro para el tamaño del arte (alto en % del muro; ancho hasta el 90 %). */
export function artBox(W: number, H: number, size: number): { maxW: number; maxH: number } {
  return { maxW: Math.round(W * 0.9), maxH: Math.max(4, Math.round((H * size) / 100)) };
}

/** El texto hecho celdas (blanco; el color del arte lo pinta igual que a un logo). */
export function textCells(text: string, scale = 1): LogoCells {
  const m = textMask(text, scale);
  const rgb = new Uint8ClampedArray(m.w * m.h * 3).fill(242);
  const mask = Float32Array.from(m.mask);
  return { w: m.w, h: m.h, rgb, mask };
}

/** Pega `b` debajo de `a`, centrados, con `gap` celdas entre los dos. */
function stack(a: LogoCells, b: LogoCells, gap: number): LogoCells {
  const w = Math.max(a.w, b.w), h = a.h + gap + b.h;
  const rgb = new Uint8ClampedArray(w * h * 3);
  const mask = new Float32Array(w * h);
  const put = (c: LogoCells, ox: number, oy: number) => {
    for (let y = 0; y < c.h; y++)
      for (let x = 0; x < c.w; x++) {
        const s = y * c.w + x, d = (y + oy) * w + x + ox;
        mask[d] = c.mask[s]!;
        rgb.set(c.rgb.subarray(s * 3, s * 3 + 3), d * 3);
      }
  };
  put(a, Math.floor((w - a.w) / 2), 0);
  put(b, Math.floor((w - b.w) / 2), a.h + gap);
  return a.photo || b.photo ? { w, h, rgb, mask, photo: true } : { w, h, rgb, mask };
}

/** Lo que se dibuja de un arte: el bloque del centro (imagen y/o texto) y, si el texto no cabe, el texto que corre. */
export interface ArtCells {
  cells: LogoCells | null;
  marquee: LogoCells | null;
}

/**
 * Arma el arte: la imagen (si hay) con el texto debajo; solo texto, lo más grande que quepa.
 * Si el texto no cabe ni a tamaño 1, corre de derecha a izquierda (abajo, o al medio si va solo).
 */
export function artCells(src: { px: Uint8ClampedArray; w: number; h: number; photo?: boolean } | null, texto: string, W: number, H: number, size: number): ArtCells {
  const { maxW, maxH } = artBox(W, H, size);
  const text = texto.trim().toUpperCase();
  const flat = text.replace(/\s*\n\s*/g, '  ');
  const tw = text.includes('\n') ? Infinity : textWidth(text);
  if (!text) return { cells: src ? logoCells(src.px, src.w, src.h, maxW, maxH, src.photo) : null, marquee: null };
  if (!src) {
    const block = fitText(text, maxW, maxH, 8);
    if (block) return { cells: block, marquee: null };
    return { cells: null, marquee: textCells(flat, Math.max(1, Math.min(3, Math.floor(maxH / GLYPH_H)))) };
  }
  // Con imagen: el texto debajo, en uno o dos renglones de hasta un sexto del alto cada uno.
  const ts = Math.max(1, Math.min(3, Math.floor((H * 0.16) / GLYPH_H)));
  const block = tw <= maxW ? textCells(text, Math.max(1, Math.min(ts, Math.floor(maxW / tw)))) : fitText(text, maxW, (GLYPH_H * 2 + 2) * ts, ts);
  if (!block) return { cells: logoCells(src.px, src.w, src.h, maxW, Math.max(4, Math.min(maxH, H - GLYPH_H - 12)), src.photo), marquee: textCells(flat, 1) };
  const logo = logoCells(src.px, src.w, src.h, maxW, Math.max(4, maxH - block.h - 3), src.photo);
  return { cells: stack(logo, block, 3), marquee: null };
}

/** Parte el texto en renglones de a lo más `max` letras (por palabras). null si una palabra no cabe. */
export function wrapText(text: string, max: number): string[] | null {
  const lines: string[] = [];
  // "\n" fuerza un renglón nuevo (lo usa la cuenta regresiva).
  for (const para of text.split('\n')) {
    let cur = '';
    for (const w of para.split(/\s+/).filter(Boolean)) {
      if ([...w].length > max) return null;
      const next = cur ? `${cur} ${w}` : w;
      if ([...next].length <= max) cur = next;
      else {
        lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
  }
  return lines;
}

/** Varios renglones de texto, centrados, con 2 casillas (por escala) entre renglones. */
function textBlock(lines: string[], scale: number): LogoCells {
  return lines.map((l) => textCells(l, scale)).reduce((a, b) => stack(a, b, 2 * scale));
}

/** El texto lo más grande que quepa en `maxW` × `maxH`, partido en renglones si hace falta (hasta 4). null si ni a tamaño 1 entra. */
function fitText(text: string, maxW: number, maxH: number, maxScale: number): LogoCells | null {
  for (let sc = maxScale; sc >= 1; sc--) {
    const perLine = Math.floor((maxW / sc + 1) / (GLYPH_W + 1));
    const lines = perLine > 0 ? wrapText(text, perLine) : null;
    if (!lines || lines.length > 4) continue;
    if (lines.length * (GLYPH_H + 2) * sc - 2 * sc <= maxH) return textBlock(lines, sc);
  }
  return null;
}

/** Dibuja el arte entero: el bloque del centro con su efecto y el texto que corre. Devuelve celdas prendidas. */
export function renderArtCells(px: Uint8ClampedArray, W: number, H: number, ac: ArtCells, art: Pick<StudioArt, 'effect' | 'color' | 'intensity'>, t: number, lv: ArtLevels): number {
  let lit = ac.cells ? renderArt(px, W, H, ac.cells, art, t, lv) : 0;
  const m = ac.marquee;
  if (!m) return lit;
  const speed = 14 + 12 * (m.h / GLYPH_H); // celdas por segundo: más rápido si la letra es más grande
  const x0 = Math.round(W - ((t * speed) % (W + m.w)));
  const y0 = ac.cells ? H - m.h - 4 : Math.round((H - m.h) / 2);
  const c = art.color === 'original' ? TINT.blanco : TINT[art.color];
  const gain = 0.8 + 0.2 * Math.min(1, lv.bass * (art.intensity / 100));
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++) {
      if (m.mask[y * m.w + x]! < 0.5) continue;
      const X = x0 + x, Y = y0 + y;
      if (X < 0 || X >= W || Y < 0 || Y >= H) continue;
      const i = (Y * W + X) * 4;
      if (!px[i + 3]) lit++;
      px[i] = c[0] * gain;
      px[i + 1] = c[1] * gain;
      px[i + 2] = c[2] * gain;
      px[i + 3] = 255;
    }
  return lit;
}
