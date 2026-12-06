// Etapa 7, primer efecto 3D: con RASTER VISUAL prendido, las caras de un objeto (las del
// asistente Objeto 3D o las trazadas a mano) dejan de estar en negro y se iluminan con una luz
// virtual que gira alrededor. Cada cara se aclara o se oscurece según hacia dónde mira: es la
// ilusión de volumen clásica del mapping, con el muro de LED de las escenas (tramado Bayer).
//
// Hacia dónde mira cada cara sale de su nombre (Frente, Derecha, Izquierda, Arriba, Atrás) o de
// su orientación (vertical = de frente; horizontal = hacia arriba). La parte de cuentas es pura.

import { cssMatrix3d, type CalibrationFace, type Quad } from '@raster/shared';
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

/** Los lienzos de las caras, encima del negro de las caras (calib-masks). */
export class FaceLights {
  private readonly host = document.createElement('div');
  private canvases: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null }[] = [];
  /** Lienzo chico donde se pinta cada cara antes de agrandarla. */
  private readonly small = document.createElement('canvas');
  private readonly sctx: CanvasRenderingContext2D | null;
  private readonly img: ImageData | null;
  private key = '';

  constructor() {
    this.host.className = 'face-lights';
    this.host.dataset.testid = 'face-lights';
    this.host.setAttribute('aria-hidden', 'true');
    this.host.hidden = true;
    document.body.append(this.host);
    this.small.width = LW;
    this.small.height = LH;
    this.sctx = this.small.getContext('2d');
    this.img = this.sctx?.createImageData(LW, LH) ?? null;
  }

  hide(): void {
    this.host.hidden = true;
  }

  /** Un cuadro: ubica cada lienzo sobre su cara y lo pinta. */
  render(faces: readonly CalibrationFace[], quads: readonly Quad[], t: number, lv: Levels): void {
    this.host.hidden = !faces.length;
    if (!faces.length) return;
    while (this.canvases.length < faces.length) {
      const canvas = document.createElement('canvas');
      canvas.width = LW * UP;
      canvas.height = LH * UP;
      canvas.className = 'face-light';
      this.host.append(canvas);
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.imageSmoothingEnabled = false;
      this.canvases.push({ canvas, ctx });
    }
    while (this.canvases.length > faces.length) this.canvases.pop()!.canvas.remove();
    const key = JSON.stringify(quads);
    const moved = key !== this.key;
    this.key = key;
    const l = lightDir(t);
    faces.forEach((f, i) => {
      const c = this.canvases[i]!;
      if (moved) {
        const m = cssMatrix3d(LW * UP, LH * UP, quads[i]!);
        if (m) c.canvas.style.transform = m;
      }
      if (!c.ctx || !this.sctx || !this.img) return;
      drawFace(this.img.data, faceShade(faceNormal(f), l), t, lv, i * 1.7);
      this.sctx.putImageData(this.img, 0, 0);
      c.ctx.clearRect(0, 0, LW * UP, LH * UP);
      c.ctx.drawImage(this.small, 0, 0, LW * UP, LH * UP);
    });
  }
}
