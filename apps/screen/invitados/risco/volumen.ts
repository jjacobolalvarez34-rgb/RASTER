// El volumen de RISCO (D-123). Cada bloque es la cara de adelante de algo hondo: detrás van copias de la misma roca,
// cada vez más chicas hacia el punto de fuga y más metidas en la niebla. Lo que flota se sostiene de algo (pilares, troncos,
// celosías), y la luz del aire choca con los bloques y deja sombra. Todo se pinta una vez por sala; al jugar son unas
// cuantas imágenes corridas unos puntos según dónde esté el personaje, y eso es lo que se siente como fondo de verdad.

import type { Biome } from '../../../../packages/games/risco/world.ts';
import type { RockLight } from './piedra.ts';

type RGB = readonly [number, number, number];

/** Punto de fuga: centro de la sala, un poco arriba de la mitad. Así de cada repisa se ve la tapa o la panza. */
const FUGA = { x: 0.5, y: 0.46 };
const STEPS = 15;
/** Cuánto encoge cada capa. */
const SHRINK = 0.0062;
/** Las capas van en dos tajadas que se corren distinto (más tajadas no se notan y cada una cuesta). */
const CUT = 8;

export interface Volume {
  /** De atrás hacia adelante: lo que sostiene las repisas con la luz del aire, y la roca. */
  slabs: { img: HTMLCanvasElement; move: number }[];
  /** Siluetas fuera de foco, por delante de todo, solo en el borde de arriba (`h` puntos) y en el de abajo. */
  near: { img: HTMLCanvasElement; h: number };
  /** Cuánta luz hay en un punto y de qué color (0 a 1 cada canal). */
  lightAt(x: number, y: number): RGB;
}

const canvasOf = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
};
const css = (c: RGB, a = 1): string => `rgba(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0}, ${a})`;
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const mul = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];

interface Look {
  /** Color del aire de lejos (hacia ahí se va todo). */
  haze: RGB;
  /** Metal, piedra o madera de lo que sostiene. */
  frame: RGB;
  /** Luz general: de dónde viene (x por cada punto de y) y su color. */
  sun: RGB;
  slant: number;
  sunK: number;
}
const LOOK: Record<Biome, Look> = {
  noche: { haze: [17, 38, 92], frame: [22, 44, 100], sun: [92, 139, 255], slant: 0.42, sunK: 0.24 },
  selva: { haze: [4, 58, 36], frame: [10, 60, 36], sun: [120, 232, 110], slant: 0.3, sunK: 0.25 },
  brasa: { haze: [70, 28, 14], frame: [66, 34, 16], sun: [255, 124, 53], slant: -0.36, sunK: 0.2 },
  neon: { haze: [40, 20, 62], frame: [46, 40, 76], sun: [174, 100, 229], slant: -0.5, sunK: 0.2 },
};

/** Tramos de piso con aire debajo: ahí se cuelga o se apoya algo. */
export interface Ledge {
  x0: number;
  x1: number;
  y: number;
  /** Celdas de aire hasta lo que haya debajo, en cada punta. */
  drop0: number;
  drop1: number;
}
export function ledges(cols: number, rows: number, solid: (x: number, y: number) => boolean): Ledge[] {
  const out: Ledge[] = [];
  const drop = (x: number, y: number) => {
    let n = 0;
    while (y + 1 + n < rows && !solid(x, y + 1 + n)) n++;
    return n;
  };
  for (let y = 0; y < rows - 1; y++)
    for (let x = 0; x < cols; x++) {
      const open = (cx: number) => cx < cols && solid(cx, y) && !solid(cx, y + 1);
      if (!open(x) || (x > 0 && open(x - 1))) continue;
      let e = x;
      while (open(e + 1)) e++;
      out.push({ x0: x, x1: e, y, drop0: drop(x, y), drop1: drop(e, y) });
      x = e;
    }
  return out;
}

/** Pilares, troncos o celosías que bajan de cada repisa hasta lo próximo que haya. */
function paintFrame(g: CanvasRenderingContext2D, list: readonly Ledge[], biome: Biome, tile: number, h: number, seed: number, view?: { y0: number; y1: number }): void {
  const L = LOOK[biome], lit = mix(L.frame, L.sun, 0.26), dark = mul(L.frame, 0.42), mid = L.frame;
  let r = seed * 7919 + 17;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const col = (x: number, y0: number, y1: number, w: number) => {
    if (y1 - y0 < 6) return;
    if (biome === 'selva') {
      // Tronco que se tuerce y se abre en raíces, con corteza.
      const k = rnd() * 6;
      for (let y = y0; y < y1; y++) {
        const u = (y - y0) / Math.max(1, y1 - y0), ww = Math.round(w * (0.72 + 0.7 * u ** 5 + 0.5 * (1 - u) ** 8)), cx = x + Math.round(Math.sin(y * 0.035 + k) * 4 + Math.sin(y * 0.11 + k) * 1.2);
        g.fillStyle = css(mid);
        g.fillRect(cx - (ww >> 1), y, ww, 1);
        g.fillStyle = css(lit);
        g.fillRect(cx - (ww >> 1), y, 1 + ((y * 7 + (k | 0)) % 5 === 0 ? 1 : 0), 1);
        g.fillStyle = css(dark);
        g.fillRect(cx + (ww >> 1) - 3, y, 3, 1);
        if ((y + (k * 9 | 0)) % 7 < 3) g.fillRect(cx - 1 + ((y >> 3) % 3), y, 1, 1);
      }
      return;
    }
    const x0 = x - (w >> 1);
    if (biome === 'noche') {
      // Columna de piedra con tambores, basa y capitel.
      g.fillStyle = css(mid);
      g.fillRect(x0, y0, w, y1 - y0);
      g.fillStyle = css(lit);
      g.fillRect(x0, y0, 2, y1 - y0);
      g.fillStyle = css(dark);
      g.fillRect(x0 + w - 4, y0, 4, y1 - y0);
      for (let y = y0 + 11 + ((rnd() * 6) | 0); y < y1; y += 14) g.fillRect(x0, y, w, 1);
      for (const [yy, hh] of [[y0, 5], [y1 - 6, 6]] as const) {
        g.fillStyle = css(mix(mid, lit, 0.4));
        g.fillRect(x0 - 3, yy, w + 6, hh);
        g.fillStyle = css(dark);
        g.fillRect(x0 - 3, yy + hh - 1, w + 6, 1);
      }
      return;
    }
    // Celosía de acero: dos montantes y diagonales; en Brasa, con remaches.
    g.fillStyle = css(mid);
    g.fillRect(x0, y0, 3, y1 - y0);
    g.fillRect(x0 + w - 3, y0, 3, y1 - y0);
    g.fillStyle = css(lit);
    g.fillRect(x0, y0, 1, y1 - y0);
    g.fillRect(x0 + w - 3, y0, 1, y1 - y0);
    const cell = w + 2;
    for (let y = y0, n = 0; y < y1; y += cell, n++) {
      for (let i = 0; i < cell && y + i < y1; i++) {
        const u = Math.round((i / cell) * (w - 4));
        g.fillStyle = css(mix(dark, mid, 0.55));
        g.fillRect(n % 2 ? x0 + 2 + u : x0 + w - 3 - u, y + i, 2, 1);
      }
      g.fillStyle = css(mix(mid, dark, 0.2));
      g.fillRect(x0, y, w, 2);
      if (biome === 'brasa') {
        g.fillStyle = css(lit);
        g.fillRect(x0 + 1, y, 1, 1);
        g.fillRect(x0 + w - 2, y, 1, 1);
      }
    }
  };
  for (const e of list) {
    if (view) {
      // En la torre, solo lo que cruza este tramo, y con un azar propio de cada repisa: así dos tramos la pintan igual.
      if (e.y * tile > view.y1 || (e.y + 1 + Math.max(e.drop0, e.drop1)) * tile < view.y0) continue;
      r = (seed * 7919 + e.x0 * 13007 + e.y * 977) % 2147483646 + 1;
    }
    const X0 = e.x0 * tile, X1 = (e.x1 + 1) * tile, Y = (e.y + 1) * tile, w = X1 - X0;
    if (w < tile * 2 || (e.x0 === 0 && e.x1 * tile > 500)) continue;
    const pw = biome === 'selva' ? 13 : biome === 'noche' ? 14 : 12;
    const floor = (d: number) => Math.min(h, Y + d * tile);
    if (w >= tile * 7) {
      col(X0 + 14, Y, floor(e.drop0), pw);
      col(X1 - 14, Y, floor(e.drop1), pw);
    } else col(X0 + w * (0.35 + rnd() * 0.3), Y, floor(Math.max(e.drop0, e.drop1)), pw);
    // Ménsulas pegadas a la panza: la repisa se ve cargada.
    if (biome !== 'selva') {
      g.fillStyle = css(mix(mid, dark, 0.35));
      g.fillRect(X0 + 3, Y, w - 6, 3);
      for (let i = 0; i < 9; i++) {
        g.fillRect(X0 + 3 + i, Y + 3 + i, 2, 2);
        g.fillRect(X1 - 5 - i, Y + 3 + i, 2, 2);
      }
    }
  }
  if (biome === 'brasa' || biome === 'neon') {
    // Tubos de lado a lado, con uniones; en Neón, algunos con una rendija de luz. Tres por pantalla de alto.
    const pipes = Math.max(3, Math.round(h / 123));
    for (let n = 0; n < pipes; n++) {
      const y = Math.round(pipes === 3 ? h * (0.14 + n * 0.27 + rnd() * 0.1) : (n + 0.2 + rnd() * 0.4) * 123), th = 4 + ((rnd() * 4) | 0), x0 = rnd() < 0.5 ? 0 : 200 + rnd() * 160, x1 = x0 === 0 ? 240 + rnd() * 240 : 640;
      g.fillStyle = css(mix(mid, dark, 0.3));
      g.fillRect(x0, y, x1 - x0, th);
      g.fillStyle = css(mix(mid, lit, 0.6));
      g.fillRect(x0, y, x1 - x0, 1);
      g.fillStyle = css(dark);
      g.fillRect(x0, y + th - 1, x1 - x0, 1);
      for (let x = x0 + 18; x < x1; x += 46) {
        g.fillStyle = css(mid);
        g.fillRect(x, y - 1, 5, th + 2);
        if (biome === 'neon' && rnd() < 0.4) {
          g.fillStyle = css(L.sun, 0.8);
          g.fillRect(x + 12, y + (th >> 1), 14, 1);
        }
      }
    }
  }
}

/**
 * Capas de la misma roca hacia el fondo: cada tajada junta varias. En la torre (`tall`) no hay un punto de fuga a lo
 * alto, porque la cámara sube: las capas se corren hacia arriba y así de cada repisa se ve la tapa.
 */
function extrude(face: HTMLCanvasElement, from: number, to: number, haze: RGB, tall = false): HTMLCanvasElement {
  const W = face.width, H = face.height, fx = W * FUGA.x, fy = H * FUGA.y;
  const [out, g] = canvasOf(W, H);
  const [tint, t] = canvasOf(W, H);
  g.imageSmoothingEnabled = false;
  for (let k = from; k >= to; k--) {
    const u = k / STEPS;
    t.globalCompositeOperation = 'source-over';
    t.clearRect(0, 0, W, H);
    t.drawImage(face, 0, 0);
    t.globalCompositeOperation = 'source-atop';
    // Primero oscuro (es el costado, no le da la luz de frente) y después niebla. Cada cuarta capa es una junta.
    t.fillStyle = `rgba(0, 0, 0, ${k % 4 === 0 ? 0.62 : k === to ? 0.3 : 0.42})`;
    t.fillRect(0, 0, W, H);
    t.fillStyle = css(haze, 0.08 + u * 0.56);
    t.fillRect(0, 0, W, H);
    const s = 1 - k * SHRINK;
    g.drawImage(tint, 0, 0, W, H, Math.round(fx - fx * s), tall ? -Math.round(k * 0.75) : Math.round(fy - fy * s), Math.round(W * s), tall ? H : Math.round(H * s));
  }
  return out;
}

const BT = [0.5, 8.5, 2.5, 10.5, 12.5, 4.5, 14.5, 6.5, 3.5, 11.5, 1.5, 9.5, 15.5, 7.5, 13.5, 5.5].map((v) => v / 16);

/** La luz del aire: la general entra en diagonal y se corta en los bloques; la de cada lámpara también deja sombra. */
function airLight(W: number, H: number, tile: number, solid: (x: number, y: number) => boolean, look: Look, lamps: readonly RockLight[], seed: number, row0 = -1): { img: HTMLCanvasElement; light: Float32Array; w: number } {
  const w = W >> 1, h = H >> 1, light = new Float32Array(w * h * 3);
  const block = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) block[y * w + x] = solid(Math.floor((x * 2) / tile), Math.floor((y * 2) / tile)) ? 1 : 0;
  // Sombra que baja en diagonal: cada fila toma la de arriba, corrida, y se va aclarando.
  const shadow = new Float32Array(w * h);
  for (let y = 1; y < h; y++)
    for (let x = 0; x < w; x++) {
      const sx = x - look.slant, x0 = Math.floor(sx), f = sx - x0;
      const at = (i: number) => (i < 0 || i >= w ? 0 : block[(y - 1) * w + i] ? 1 : shadow[(y - 1) * w + i]!);
      shadow[y * w + x] = (at(x0) * (1 - f) + at(x0 + 1) * f) * 0.982;
    }
  const tall = row0 >= 0, y0 = tall ? (row0 * tile) / 2 : 0; // en la torre, el haz sigue de un tramo al otro
  const wave = (v: number) => 0.5 + 0.5 * Math.sin(v * 0.05 + seed) * Math.sin(v * 0.021 + seed * 2.3) + 0.22 * Math.sin(v * 0.17 + seed * 1.7);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x, beam = Math.max(0, wave(x - (y + y0) * look.slant)), k = look.sunK * (1 - shadow[i]! * 0.92) * (0.3 + 0.7 * beam) * (tall ? 0.85 : 1 - 0.45 * (y / h));
      for (let c = 0; c < 3; c++) light[i * 3 + c] = (look.sun[c]! / 255) * k;
    }
  for (const L of lamps) {
    const lx = L.x / 2, ly = L.y / 2, R = L.r * 0.72;
    for (let y = Math.max(0, Math.floor(ly - R)); y < Math.min(h, ly + R); y++)
      for (let x = Math.max(0, Math.floor(lx - R)); x < Math.min(w, lx + R); x++) {
        const d = Math.hypot(x - lx, y - ly);
        if (d >= R || block[y * w + x]) continue;
        let see = 1;
        for (let q = 3; q < d - 1; q += 2) {
          const qx = Math.round(lx + ((x - lx) * q) / d), qy = Math.round(ly + ((y - ly) * q) / d);
          if (qx >= 0 && qy >= 0 && qx < w && qy < h && block[qy * w + qx]) see -= 0.34;
          if (see <= 0) break;
        }
        if (see <= 0) continue;
        const k = L.k * 0.62 * see * (1 - d / R) ** 2;
        for (let c = 0; c < 3; c++) light[(y * w + x) * 3 + c] = light[(y * w + x) * 3 + c]! + (L.color[c]! / 255) * k;
      }
  }
  const [img, g] = canvasOf(w, h), data = g.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x, r = light[i * 3]!, gr = light[i * 3 + 1]!, b = light[i * 3 + 2]!, m = Math.max(r, gr, b);
      if (m <= 0.004) continue;
      // Escalones tramados: es pixel art, no un degradado.
      const a = Math.min(0.62, Math.floor(m * 22 + BT[((y & 3) << 2) | (x & 3)]!) / 22);
      data.data.set([(r / m) * 255, (gr / m) * 255, (b / m) * 255, a * 255], i * 4);
    }
  g.putImageData(data, 0, 0);
  return { img, light, w };
}

/** Siluetas grandes y borrosas en los bordes: dan la sensación de estar mirando desde adentro de algo. */
function paintNear(W: number, H: number, biome: Biome, seed: number): HTMLCanvasElement {
  const M = 40, [c, g] = canvasOf(W + M * 2, H), [out, o] = canvasOf(W + M * 2, H);
  let r = seed * 48271 + 5;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  g.fillStyle = css(mul(LOOK[biome].haze, 0.1));
  const side = rnd() < 0.5 ? 0 : 1, ex = (v: number) => (side ? W + M * 2 - v : v);
  if (biome === 'selva') {
    // Hojas grandes que asoman por una esquina de arriba.
    for (let n = 0; n < 9; n++) {
      const a = 0.15 + n * 0.17, len = 60 + rnd() * 60;
      for (let i = 0; i < len; i++) {
        const u = i / len, ww = Math.sin(Math.PI * u) * 9 + 1;
        g.fillRect(ex(Math.cos(a) * i) - ww / 2, Math.sin(a) * i * 0.7 - 6 + u * u * 14, ww, 3);
      }
    }
  } else if (biome === 'noche') {
    // Una rama pelada y dos cadenas.
    for (let i = 0; i < 150; i++) g.fillRect(ex(i), 4 + Math.sin(i * 0.05) * 6 + i * 0.05, 3, Math.max(2, 11 - i * 0.06));
    for (const [at, len] of [[46, 74], [104, 44]] as const) for (let y = 6; y < len; y += 7) g.fillRect(ex(at) + (y % 2), y, 4, 5);
  } else {
    // Tubo con codo y cables flojos.
    g.fillRect(side ? W + M * 2 - 190 : 0, 0, 190, 13);
    g.fillRect(ex(172) - 8, 0, 17, 46);
    for (let k = 0; k < 3; k++) for (let i = 0; i < 170; i++) g.fillRect(ex(i), 13 + Math.sin((i / 170) * Math.PI) * (16 + k * 11), 2, 3);
  }
  // Abajo, un filo oscuro e irregular que nunca llega al piso de la sala.
  for (let x = 0; x < W + M * 2; x += 3) g.fillRect(x, H - 5 - Math.abs(Math.sin(x * 0.021 + seed) * 5 + Math.sin(x * 0.07) * 2), 3, 14);
  o.filter = 'blur(2.5px)';
  o.globalAlpha = 0.9;
  o.drawImage(c, 0, 0);
  return out;
}

/** Un tramo de la torre: se dibuja con filas de más arriba y abajo (así no se nota la junta) y después se recorta. */
export interface Tall {
  /** Fila de la torre en la que empieza el dibujo, filas que sobran arriba y filas que quedan. */
  row0: number;
  pad: number;
  rows: number;
  /** Filas de la torre entera y sus repisas (lo que las sostiene puede cruzar varios tramos). */
  total: number;
  ledges: readonly Ledge[];
}

export function buildVolume(face: HTMLCanvasElement, cols: number, rows: number, tile: number, solid: (x: number, y: number) => boolean, biome: Biome, seed: number, lamps: readonly RockLight[], tall?: Tall): Volume {
  const W = cols * tile, H = rows * tile, look = LOOK[biome];
  const [frameFace, fg] = canvasOf(W, H);
  if (tall) {
    fg.translate(0, -tall.row0 * tile);
    paintFrame(fg, tall.ledges, biome, tile, tall.total * tile, seed, { y0: tall.row0 * tile, y1: (tall.row0 + rows) * tile });
  } else paintFrame(fg, ledges(cols, rows, solid), biome, tile, H, seed);
  // Lo que sostiene también tiene fondo: tres copias, y encima la sombra de los bloques (viene del lado de la luz).
  const [frame, g] = canvasOf(W, H), sh = Math.sign(look.slant) * 7;
  g.drawImage(extrude(frameFace, 9, 6, look.haze, !!tall), 0, 0);
  g.drawImage(frameFace, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = css(look.haze, 0.34);
  g.fillRect(0, 0, W, H);
  const [dark, d] = canvasOf(W, H);
  d.drawImage(face, sh, 13);
  d.globalCompositeOperation = 'source-in';
  d.fillStyle = 'rgba(0, 0, 0, 0.5)';
  d.fillRect(0, 0, W, H);
  g.drawImage(dark, 0, 0);
  const { img, light, w } = airLight(W, H, tile, solid, look, lamps, seed, tall ? Math.max(0, tall.row0 + 64) : -1);
  g.globalCompositeOperation = 'source-over';
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0, W, H);
  g.drawImage(extrude(face, STEPS, CUT + 1, look.haze, !!tall), 0, 0);
  const top = tall ? tall.pad * tile : 0, VH = tall ? tall.rows * tile : H;
  const cut = (c: HTMLCanvasElement) => {
    if (!tall) return c;
    const [out, o] = canvasOf(W, VH);
    o.drawImage(c, 0, -top);
    return out;
  };
  return {
    slabs: [{ img: cut(frame), move: 0.016 }, { img: cut(extrude(face, CUT, 1, look.haze, !!tall)), move: 0.006 }],
    near: { img: paintNear(W, VH, biome, seed), h: 112 },
    lightAt(x, y0) {
      const y = y0 + top, i = (Math.max(0, Math.min((H >> 1) - 1, y >> 1)) * w + Math.max(0, Math.min(w - 1, x >> 1))) * 3;
      return [light[i]!, light[i + 1]!, light[i + 2]!];
    },
  };
}
