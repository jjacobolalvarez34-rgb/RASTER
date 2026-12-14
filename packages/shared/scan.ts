// Escaneo con cámara, paso 1: la captura (Etapa 9, D-051). El proyector muestra 4 marcas verdes en
// las esquinas de su ventana; el operador toma una foto de la pared con el celular; aquí se
// encuentran las marcas en la foto y con ellas se pasa de la foto a lo que ve el proyector
// (homografía foto → ventana). Con eso la foto se "endereza": queda como si la tomara el proyector,
// y cada cosa que se detecte después (repisas, cuadros) ya cae en coordenadas de la ventana.
//
// Puro: recibe pixeles RGBA. Sin OpenCV: las marcas son cuadrados del verde de la marca sobre negro,
// fáciles de separar del resto (en una pared casi nada es tan verde).

import { applyHomography, homography, type Mat3, type Point, type Quad } from './geometry/homography.ts';

/** Centro de cada marca en la ventana del proyector (0–1): arriba-izq., arriba-der., abajo-der., abajo-izq. */
export const SCAN_MARKERS: Quad = [
  { x: 0.08, y: 0.1 },
  { x: 0.92, y: 0.1 },
  { x: 0.92, y: 0.9 },
  { x: 0.08, y: 0.9 },
];
/** Lado de cada marca, en fracción del alto de la ventana. */
export const SCAN_MARKER_SIZE = 0.09;
/** La foto enderezada (ventana del proyector, 16:9), en pixeles. */
export const SCAN_OUT_W = 320;
export const SCAN_OUT_H = 180;

/**
 * Lo que devuelve el escaneo con la webcam de la pantalla (Etapa 9): la foto ya enderezada (RGBA,
 * SCAN_OUT_W × SCAN_OUT_H), o qué salió mal, en español.
 */
export type WebcamScan = { ok: true; pixels: ArrayBuffer } | { ok: false; reason: string };

export interface ScanFound {
  /** Centro de cada marca en la foto (pixeles), en el orden de SCAN_MARKERS. */
  points: Quad;
  /** De la ventana del proyector (0–1) a la foto (pixeles). */
  toPhoto: Mat3;
  /** De la foto (pixeles) a la ventana (0–1). */
  toWindow: Mat3;
}

/**
 * Busca las 4 marcas verdes en la foto (RGBA, w × h). Devuelve dónde están y la homografía, o un
 * mensaje en español que dice qué hacer.
 */
export function findMarkers(px: Uint8ClampedArray, w: number, h: number): ScanFound | string {
  const n = w * h;
  // Qué tan verde es cada pixel: el verde menos el mayor de los otros dos.
  const score = new Int16Array(n);
  let max = 0;
  for (let i = 0; i < n; i++) {
    const s = px[i * 4 + 1]! - Math.max(px[i * 4]!, px[i * 4 + 2]!);
    score[i] = s;
    if (s > max) max = s;
  }
  if (max < 45) return 'No veo las marcas verdes: revisa que la pantalla las esté mostrando y que se vean en la foto.';
  const th = Math.max(35, max * 0.45);
  // Manchas verdes (pixeles vecinos), con su tamaño y su centro.
  const label = new Int32Array(n).fill(-1);
  const blobs: { area: number; sx: number; sy: number }[] = [];
  const stack: number[] = [];
  for (let start = 0; start < n; start++) {
    if (label[start] !== -1 || score[start]! <= th) continue;
    const id = blobs.length;
    const b = { area: 0, sx: 0, sy: 0 };
    label[start] = id;
    stack.push(start);
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % w, y = (i - x) / w;
      b.area++;
      b.sx += x;
      b.sy += y;
      const visit = (j: number) => {
        if (label[j] !== -1 || score[j]! <= th) return;
        label[j] = id;
        stack.push(j);
      };
      if (x > 0) visit(i - 1);
      if (x < w - 1) visit(i + 1);
      if (y > 0) visit(i - w);
      if (y < h - 1) visit(i + w);
    }
    blobs.push(b);
  }
  const minArea = Math.max(6, n * 0.00002);
  const big = blobs.filter((b) => b.area >= minArea).sort((a, b) => b.area - a.area);
  if (big.length < 4) return `Encontré ${big.length} de las 4 marcas verdes: que se vea toda la imagen del proyector en la foto.`;
  const four = big.slice(0, 4);
  if (four[0]!.area > four[3]!.area * 12) return 'Las marcas se ven muy distintas: toma la foto más de frente y que se vea toda la imagen.';
  const pts = four.map((b) => ({ x: b.sx / b.area + 0.5, y: b.sy / b.area + 0.5 }));
  // Orden: arriba-izq. tiene el menor x+y, abajo-der. el mayor; arriba-der. el menor y−x, abajo-izq. el mayor.
  const by = (f: (p: Point) => number) => pts.reduce((a, p) => (f(p) < f(a) ? p : a));
  const tl = by((p) => p.x + p.y), br = by((p) => -(p.x + p.y)), tr = by((p) => p.y - p.x), bl = by((p) => p.x - p.y);
  const points: Quad = [tl, tr, br, bl];
  if (new Set(points).size !== 4 || !convex(points)) return 'No pude ordenar las marcas: toma la foto con el celular derecho (no de lado).';
  const toWindow = homography(points, SCAN_MARKERS);
  const toPhoto = homography(SCAN_MARKERS, points);
  if (!toWindow || !toPhoto) return 'Las marcas quedaron en línea: toma la foto más de frente.';
  return { points, toPhoto, toWindow };
}

/** ¿Las 4 esquinas forman una figura convexa en el mismo sentido? */
function convex(q: Quad): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i]!, b = q[(i + 1) % 4]!, c = q[(i + 2) % 4]!;
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1e-9) return false;
    const s = Math.sign(cross);
    if (sign && s !== sign) return false;
    sign = s;
  }
  return true;
}

/**
 * La foto enderezada: lo que ve el proyector (outW × outH, RGBA). Cada pixel de la ventana toma el
 * color del punto de la foto que le corresponde (promedio de los 4 vecinos); fuera de la foto, negro.
 */
export function rectify(px: Uint8ClampedArray, w: number, h: number, toPhoto: Mat3, outW: number, outH: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(outW * outH * 4);
  for (let y = 0; y < outH; y++)
    for (let x = 0; x < outW; x++) {
      const p = applyHomography(toPhoto, { x: (x + 0.5) / outW, y: (y + 0.5) / outH });
      const fx = p.x - 0.5, fy = p.y - 0.5;
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      const o = (y * outW + x) * 4;
      if (x0 < 0 || y0 < 0 || x0 + 1 >= w || y0 + 1 >= h) {
        out[o + 3] = 255;
        continue;
      }
      const ax = fx - x0, ay = fy - y0;
      for (let c = 0; c < 3; c++) {
        const i = (y0 * w + x0) * 4 + c;
        const top = px[i]! * (1 - ax) + px[i + 4]! * ax;
        const bot = px[i + w * 4]! * (1 - ax) + px[i + w * 4 + 4]! * ax;
        out[o + c] = top * (1 - ay) + bot * ay;
      }
      out[o + 3] = 255;
    }
  return out;
}

/** Dónde cae la ventana entera del proyector en la foto (para dibujarla encima). */
export function windowInPhoto(found: ScanFound): Quad {
  return [
    applyHomography(found.toPhoto, { x: 0, y: 0 }),
    applyHomography(found.toPhoto, { x: 1, y: 0 }),
    applyHomography(found.toPhoto, { x: 1, y: 1 }),
    applyHomography(found.toPhoto, { x: 0, y: 1 }),
  ];
}
