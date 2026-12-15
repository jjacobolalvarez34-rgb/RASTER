// Etapa 7, primer efecto 3D: con RASTER VISUAL prendido, las caras de un objeto (las del
// asistente Objeto 3D o las trazadas a mano) dejan de estar en negro y se iluminan con una luz
// virtual que gira alrededor. Cada cara se aclara o se oscurece según hacia dónde mira: es la
// ilusión de volumen clásica del mapping, con el muro de LED de las escenas (tramado Bayer).
//
// Hacia dónde mira cada cara sale de su nombre (Frente, Derecha, Izquierda, Arriba, Atrás) o de
// su orientación (vertical = de frente; horizontal = hacia arriba). La parte de cuentas es pura.

import { boxShadow, boxTunnel, cssMatrix3d, shapeClipPath, solidInUse, type BoxTunnel, type CalibrationFace, type CalibrationSolid, type Quad, type Vec2 } from '@raster/shared';
import type { Levels } from './audio.ts';

/** Tamaño del lienzo de cada cara, en celdas de LED (se agranda sin suavizar). */
export const LW = 64;
export const LH = 36;
/** Cuánto se agranda cada celda en el lienzo que se deforma (si no, el navegador la suaviza al deformar). */
const UP = 4;

type Vec3 = { x: number; y: number; z: number };
type Rgb = readonly [number, number, number];
// docs/marca/tokens.css
const BLUE: Rgb = [46, 107, 255];
const MAGENTA: Rgb = [255, 61, 203];
const WHITE: Rgb = [242, 242, 242];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Hacia dónde mira la cara (x a la derecha, y arriba, z hacia el público). */
export function faceNormal(f: Pick<CalibrationFace, 'name' | 'orientacion'>): Vec3 {
  const n = fold(f.name);
  if (/derecha/.test(n)) return { x: 1, y: 0, z: 0 };
  if (/izquierda/.test(n)) return { x: -1, y: 0, z: 0 };
  if (/atras|fondo/.test(n)) return { x: 0, y: 0, z: -1 };
  if (f.orientacion === 'horizontal' || /arriba|tapa|mesa|encima|superior/.test(n)) return { x: 0, y: 1, z: 0 };
  return { x: 0, y: 0, z: 1 };
}

/**
 * Hacia dónde mira una cara de un objeto con forma propia (D-087): `${objeto} · Cara k` la toma de
 * las normales guardadas del objeto. null si la cara no es de uno de esos.
 */
export function solidFaceNormal(f: Pick<CalibrationFace, 'name'>, solids: readonly CalibrationSolid[]): Vec3 | null {
  const m = /^(.*) · Cara (\d)$/.exec(f.name);
  if (!m) return null;
  const s = solids.find((o) => o.name === m[1] && o.normales);
  const k = (Number(m[2]) - 1) * 3;
  if (!s?.normales || k < 0 || k + 2 >= s.normales.length) return null;
  return { x: s.normales[k]!, y: s.normales[k + 1]!, z: s.normales[k + 2]! };
}

/** La luz da vueltas alrededor del objeto (una cada `period` s), un poco desde arriba. */
export function lightDir(t: number, period = 9): Vec3 {
  const a = (t / period) * Math.PI * 2;
  const e = 0.55;
  return { x: Math.sin(a) * Math.cos(e), y: Math.sin(e), z: Math.cos(a) * Math.cos(e) };
}

/** Cuánta luz recibe la cara (0–1): un mínimo para que nunca quede del todo apagada. */
export function faceShade(n: Vec3, l: Vec3, ambient = 0.1): number {
  const d = n.x * l.x + n.y * l.y + n.z * l.z;
  return ambient + (1 - ambient) * Math.max(0, d);
}

/**
 * Dibuja una cara en `px` (LW × LH, RGBA). `shade` la luz que le toca; los graves la hacen
 * latir y cada golpe recorre el borde. Los agudos llevan el azul al magenta.
 */
export function drawFace(px: Uint8ClampedArray, shade: number, t: number, lv: Pick<Levels, 'bass' | 'treble' | 'beatAge'>, seed = 0): void {
  const pulse = 0.18 * lv.bass;
  const edgeGlow = Math.max(0, 1 - lv.beatAge * 2.5);
  const tint = Math.min(1, lv.treble * 1.2);
  const base: Rgb = [0, 1, 2].map((k) => BLUE[k]! + (MAGENTA[k]! - BLUE[k]!) * tint) as unknown as Rgb;
  for (let y = 0; y < LH; y++) {
    for (let x = 0; x < LW; x++) {
      const i = (y * LW + x) * 4;
      const th = BAYER[((y & 3) << 2) | (x & 3)]!;
      const edge = x === 0 || y === 0 || x === LW - 1 || y === LH - 1;
      // Un poco de textura que se mueve (no queda una placa plana) y más luz hacia arriba.
      const grain = 0.06 * Math.sin(x * 0.45 + t * 1.3 + seed) * Math.cos(y * 0.5 - t * 0.9 + seed * 2);
      const level = shade * (0.75 + 0.25 * (1 - y / LH)) + pulse + grain;
      let c = base;
      let a = 0;
      if (edge) {
        c = WHITE;
        a = 120 + 135 * Math.max(edgeGlow, shade * 0.6);
      } else if (level > th + 0.42) a = 235;
      else if (level > th) a = 95;
      px[i] = c[0];
      px[i + 1] = c[1];
      px[i + 2] = c[2];
      px[i + 3] = a;
    }
  }
}

/** Píxeles de la ventana por cada píxel de la sombra (la sombra es de LED gruesos, como todo). */
const SHADOW_PX = 8;

/** Cuánto se ve la sombra según de dónde viene la luz: nada si viene de atrás, entera si viene de frente. */
export function shadowStrength(lz: number): number {
  return Math.max(0, Math.min(1, (lz - 0.12) / 0.3));
}

/**
 * Pinta las sombras (polígonos en 0–1 de la ventana) en `px` (w × h, RGBA) con tramado: negro
 * casi entero adentro y un borde que se deshace en puntos. `alpha` 0–1.
 */
export function drawShadows(px: Uint8ClampedArray, w: number, h: number, polys: readonly Vec2[][], alpha: number): number {
  px.fill(0);
  let lit = 0;
  if (alpha <= 0) return lit;
  for (const poly of polys) {
    const pts = poly.map((p) => ({ x: p.x * w, y: p.y * h }));
    const y0 = Math.max(0, Math.floor(Math.min(...pts.map((p) => p.y))));
    const y1 = Math.min(h - 1, Math.ceil(Math.max(...pts.map((p) => p.y))));
    for (let y = y0; y <= y1; y++) {
      const cy = y + 0.5;
      // Cruces del renglón con los bordes (polígono convexo: dos).
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i]!, b = pts[(i + 1) % pts.length]!;
        if ((a.y <= cy) !== (b.y <= cy)) xs.push(a.x + ((cy - a.y) / (b.y - a.y)) * (b.x - a.x));
      }
      if (xs.length < 2) continue;
      const xa = Math.min(...xs), xb = Math.max(...xs);
      for (let x = Math.max(0, Math.ceil(xa - 0.5)); x <= Math.min(w - 1, Math.floor(xb - 0.5)); x++) {
        // Cerca del borde la sombra se deshace (penumbra de puntos).
        const edge = Math.min(x + 0.5 - xa, xb - x - 0.5, cy - y0, y1 + 1 - cy);
        const k = Math.min(1, edge / 2.5);
        const th = BAYER[((y & 3) << 2) | (x & 3)]!;
        if (k < th) continue;
        const i = (y * w + x) * 4 + 3;
        px[i] = Math.max(px[i]!, Math.round(225 * alpha));
        lit++;
      }
    }
  }
  return lit;
}

/** Píxeles de la ventana por cada píxel del relieve (más fino que la sombra: son líneas). */
const RELIEF_PX = 4;
/** Cada cuánto (s) se pasa de "luz y sombra" a "hueco" y de vuelta. */
export const RELIEF_CYCLE = 32;

/** Cuánto se ve el hueco (0–1): media vuelta sí, media no, con un fundido de 1,5 s. */
export function reliefStrength(t: number, cycle = RELIEF_CYCLE): number {
  const half = cycle / 2;
  const k = ((t % cycle) + cycle) % cycle;
  if (k < half) return 0;
  const fade = 1.5;
  return Math.max(0, Math.min(1, (k - half) / fade, (cycle - k) / fade));
}

/** ¿El punto está dentro del polígono convexo? (sirve en cualquier sentido de giro). */
function inside(poly: readonly Vec2[], x: number, y: number): boolean {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!, b = poly[(i + 1) % poly.length]!;
    const c = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
    if (c === 0) continue;
    if (sign === 0) sign = Math.sign(c);
    else if (Math.sign(c) !== sign) return false;
  }
  return true;
}

/**
 * Dibuja el túnel (marcos y aristas) en `px` (w × h, RGBA), solo dentro del frente de la caja.
 * Los marcos cercanos son blancos y los hondos se van al azul y al magenta, más tenues. Devuelve
 * cuántas celdas prendió.
 */
export function drawTunnel(px: Uint8ClampedArray, w: number, h: number, tun: BoxTunnel, alpha: number): number {
  if (alpha <= 0) return 0;
  const front = tun.front.map((p) => ({ x: p.x * w, y: p.y * h }));
  let lit = 0;
  const plot = (x: number, y: number, c: Rgb, a: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h || !inside(front, x + 0.5, y + 0.5)) return;
    const i = (y * w + x) * 4;
    if (px[i + 3]! >= a) return;
    if (!px[i + 3]) lit++;
    px[i] = c[0];
    px[i + 1] = c[1];
    px[i + 2] = c[2];
    px[i + 3] = a;
  };
  const line = (a: Vec2, b: Vec2, c: Rgb, al: number) => {
    let x0 = Math.floor(a.x * w), y0 = Math.floor(a.y * h);
    const x1 = Math.floor(b.x * w), y1 = Math.floor(b.y * h);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (let n = 0; n < 4096; n++) {
      plot(x0, y0, c, al);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  };
  for (const [a, b] of tun.rays) line(a, b, BLUE, Math.round(150 * alpha));
  for (const r of tun.rings) {
    const k = r.depth;
    const c: Rgb = k < 0.35 ? WHITE : k < 0.7 ? BLUE : MAGENTA;
    const al = Math.round(255 * alpha * Math.pow(1 - k, 0.6));
    if (al <= 0) continue;
    for (let i = 0; i < r.pts.length; i++) line(r.pts[i]!, r.pts[(i + 1) % r.pts.length]!, c, al);
  }
  return lit;
}

/** Los lienzos de las caras, encima del negro de las caras (calib-masks). */
export class FaceLights {
  private readonly host = document.createElement('div');
  private canvases: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null }[] = [];
  /** Lienzo chico donde se pinta cada cara antes de agrandarla. */
  private readonly small = document.createElement('canvas');
  private readonly sctx: CanvasRenderingContext2D | null;
  private readonly img: ImageData | null;
  private key = '';
  /** Sombras de los objetos 3D en la pared (debajo de las caras). */
  private readonly shadow = document.createElement('canvas');
  private readonly shctx: CanvasRenderingContext2D | null;
  private shimg: ImageData | null = null;
  /** Relieve: el hueco que se hunde en el frente de cada objeto (encima de las caras). */
  private readonly relief = document.createElement('canvas');
  private readonly rctx: CanvasRenderingContext2D | null;
  private rimg: ImageData | null = null;

  constructor() {
    this.host.className = 'face-lights';
    this.host.dataset.testid = 'face-lights';
    this.host.setAttribute('aria-hidden', 'true');
    this.host.hidden = true;
    this.shadow.className = 'face-shadow';
    this.shadow.dataset.testid = 'face-shadow';
    this.shctx = this.shadow.getContext('2d');
    this.relief.className = 'face-shadow face-relief';
    this.relief.dataset.testid = 'face-relief';
    this.rctx = this.relief.getContext('2d');
    this.host.append(this.shadow, this.relief);
    document.body.append(this.host);
    this.small.width = LW;
    this.small.height = LH;
    this.sctx = this.small.getContext('2d');
    this.img = this.sctx?.createImageData(LW, LH) ?? null;
  }

  hide(): void {
    this.host.hidden = true;
  }

  /**
   * Un cuadro: ubica cada lienzo sobre su cara y lo pinta según su contenido (D-053): lo de siempre
   * (la luz que gira), negro, la escena de las visuales (`visual`) o un arte del Estudio (`artFrame`).
   * Cada lienzo se recorta a la forma de su capa antes de deformarlo.
   */
  render(
    faces: readonly CalibrationFace[],
    quads: readonly Quad[],
    t: number,
    lv: Levels,
    solids: readonly CalibrationSolid[] = [],
    visual: CanvasImageSource | null = null,
    artFrame: (id: string) => CanvasImageSource | null = () => null,
  ): void {
    this.host.hidden = !faces.length;
    if (!faces.length) return;
    const l = lightDir(t);
    const live = solids.filter((s) => solidInUse(s, faces));
    this.renderShadows(live, l);
    // En la media vuelta del hueco, el frente de cada objeto se apaga y aparece el túnel.
    const r = live.length ? reliefStrength(t) : 0;
    const hollow = new Set(r > 0 ? live.map((s) => `${s.name} · Frente`) : []);
    this.renderRelief(live, t, r);
    while (this.canvases.length < faces.length) {
      const canvas = document.createElement('canvas');
      canvas.width = LW * UP;
      canvas.height = LH * UP;
      canvas.className = 'face-light';
      this.host.insertBefore(canvas, this.relief);
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.imageSmoothingEnabled = false;
      this.canvases.push({ canvas, ctx });
    }
    while (this.canvases.length > faces.length) this.canvases.pop()!.canvas.remove();
    const key = JSON.stringify([quads, faces.map((f) => [f.forma, f.contorno])]);
    const moved = key !== this.key;
    this.key = key;
    faces.forEach((f, i) => {
      const c = this.canvases[i]!;
      if (moved) {
        const m = cssMatrix3d(LW * UP, LH * UP, quads[i]!);
        if (m) c.canvas.style.transform = m;
        c.canvas.style.clipPath = shapeClipPath(f.forma, f.contorno);
      }
      if (!c.ctx || !this.sctx || !this.img) return;
      const content = f.contenido ?? 'auto';
      c.canvas.dataset.content = content;
      if (content !== 'auto') {
        c.ctx.clearRect(0, 0, LW * UP, LH * UP);
        const src = content === 'visuales' ? visual : content === 'arte' && f.arte ? artFrame(f.arte) : null;
        if (src) c.ctx.drawImage(src, 0, 0, LW * UP, LH * UP);
        return;
      }
      const shade = faceShade(solidFaceNormal(f, live) ?? faceNormal(f), l) * (hollow.has(f.name) ? 1 - r : 1);
      drawFace(this.img.data, shade, t, lv, i * 1.7);
      this.sctx.putImageData(this.img, 0, 0);
      c.ctx.clearRect(0, 0, LW * UP, LH * UP);
      c.ctx.drawImage(this.small, 0, 0, LW * UP, LH * UP);
    });
  }

  /** La sombra de cada objeto 3D en la pared, con la misma luz que ilumina sus caras. */
  private renderShadows(solids: readonly CalibrationSolid[], l: ReturnType<typeof lightDir>): void {
    const w = Math.max(1, Math.ceil(innerWidth / SHADOW_PX));
    const h = Math.max(1, Math.ceil(innerHeight / SHADOW_PX));
    if (this.shadow.width !== w || this.shadow.height !== h || !this.shimg) {
      this.shadow.width = w;
      this.shadow.height = h;
      this.shimg = this.shctx?.createImageData(w, h) ?? null;
    }
    if (!this.shctx || !this.shimg) return;
    const polys = solids.map((s) => boxShadow(s, l)).filter((p): p is Vec2[] => !!p);
    const n = drawShadows(this.shimg.data, w, h, polys, shadowStrength(l.z));
    this.shadow.dataset.cells = String(n);
    this.shctx.putImageData(this.shimg, 0, 0);
  }

  /** El túnel de cada objeto, con fundido de entrada y salida (`r`). */
  private renderRelief(solids: readonly CalibrationSolid[], t: number, r: number): void {
    const w = Math.max(1, Math.ceil(innerWidth / RELIEF_PX));
    const h = Math.max(1, Math.ceil(innerHeight / RELIEF_PX));
    if (this.relief.width !== w || this.relief.height !== h || !this.rimg) {
      this.relief.width = w;
      this.relief.height = h;
      this.rimg = this.rctx?.createImageData(w, h) ?? null;
    }
    if (!this.rctx || !this.rimg) return;
    this.rimg.data.fill(0);
    let n = 0;
    if (r > 0)
      for (const s of solids) {
        // El túnel se abre en el frente de una caja; los de forma propia no tienen ese frente.
        if (s.hull) continue;
        const tun = boxTunnel(s, t);
        if (tun) n += drawTunnel(this.rimg.data, w, h, tun, r);
      }
    this.relief.dataset.cells = String(n);
    this.rctx.putImageData(this.rimg, 0, 0);
  }
}
