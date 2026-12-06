// Escenas de RASTER VISUAL v0 (Etapa 4), en el lenguaje del muro de LED (el estilo aprobado del
// fondo, scenes/backdrop): un campo de 160×90 celdas con tramado Bayer en los colores de la marca,
// que el navegador agranda sin suavizar. Azul (VISUAL) de base; los agudos lo llevan al magenta y
// al rojo; el blanco solo para acentos.
//
//   latido      → anillos que salen del centro con cada golpe; el centro late con los graves.
//   ecualizador → columnas de LED que suben y bajan desde la línea del medio, con su marca de pico.
//   marea       → ondas cruzadas que se agitan con los graves; cada golpe baja un barrido de luz.
//
// Puro: cada escena escribe RGBA en un arreglo y no toca el DOM (se puede probar sin navegador).

import type { VisualScene } from '@raster/shared';
import type { Levels } from './audio.ts';

export const FW = 160;
export const FH = 90;

type Rgb = readonly [number, number, number];
// docs/marca/tokens.css
const BLUE: Rgb = [46, 107, 255];
const MAGENTA: Rgb = [255, 61, 203];
const RED: Rgb = [255, 45, 85];
const WHITE: Rgb = [242, 242, 242];
const RAMP: readonly Rgb[] = [BLUE, MAGENTA, RED];

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

export interface SceneState {
  rings: { t0: number; power: number }[];
  level: Float32Array;
  peak: Float32Array;
  phase: number;
  sweep: number;
}

export const newSceneState = (): SceneState => ({ rings: [], level: new Float32Array(32), peak: new Float32Array(32), phase: 0, sweep: -1 });

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ramp = (v: number): Rgb => RAMP[Math.min(RAMP.length - 1, Math.floor(clamp01(v) * RAMP.length))]!;

/** Una celda con tramado: brillante, tenue o apagada según el nivel. */
function plot(px: Uint8ClampedArray, x: number, y: number, level: number, c: Rgb): void {
  const i = (y * FW + x) * 4;
  const th = BAYER[((y & 3) << 2) | (x & 3)]!;
  if (level > th + 0.42) {
    px[i] = c[0];
    px[i + 1] = c[1];
    px[i + 2] = c[2];
    px[i + 3] = 235;
  } else if (level > th) {
    px[i] = c[0];
    px[i + 1] = c[1];
    px[i + 2] = c[2];
    px[i + 3] = 95;
  } else px[i + 3] = 0;
}

function latido(px: Uint8ClampedArray, t: number, _dt: number, lv: Levels, st: SceneState): void {
  if (lv.beat) st.rings.push({ t0: t, power: 0.55 + 0.45 * lv.bass });
  st.rings = st.rings.filter((r) => t - r.t0 < 2.6).slice(-10);
  const cx = FW / 2, cy = FH / 2;
  for (let y = 0; y < FH; y++)
    for (let x = 0; x < FW; x++) {
      const d = Math.hypot(x - cx, y - cy);
      let level = 0.06 + 0.05 * Math.sin(d * 0.3 - t * 1.5);
      let hot = 0;
      for (const r of st.rings) {
        const age = t - r.t0, rad = age * 48, w = 1.6 + age * 2.4;
        const g = r.power * Math.exp(-((d - rad) ** 2) / (2 * w * w)) * (1 - age / 2.6);
        level += g;
        hot = Math.max(hot, g * (1 - age / 1.6));
      }
      // El centro late con los graves.
      level += lv.bass * 1.1 * Math.exp(-d / (9 + lv.bass * 6));
      plot(px, x, y, level, ramp(hot * 0.9 + lv.treble * 0.45 + (d < 10 ? lv.bass * 0.5 : 0)));
    }
}

function ecualizador(px: Uint8ClampedArray, _t: number, dt: number, lv: Levels, st: SceneState): void {
  const n = st.level.length, colW = FW / n, mid = FH / 2, maxH = FH / 2 - 3;
  for (let i = 0; i < n; i++) {
    const v = lv.spectrum[Math.floor((i / n) * lv.spectrum.length)] ?? 0;
    // Sube al instante, baja despacio; la marca de pico baja todavía más despacio.
    st.level[i] = v > st.level[i]! ? v : Math.max(v, st.level[i]! - dt * 1.6);
    st.peak[i] = Math.max(st.level[i]!, st.peak[i]! - dt * 0.45);
  }
  px.fill(0);
  for (let i = 0; i < n; i++) {
    const h = st.level[i]! * maxH, ph = Math.round(st.peak[i]! * maxH);
    const x0 = Math.round(i * colW), x1 = Math.round((i + 1) * colW) - 1; // una columna de separación
    for (let x = x0; x < x1; x++) {
      for (let k = 0; k <= maxH; k++) {
        const fill = clamp01(h - k + 1); // la celda de arriba queda a medias (tenue)
        if (fill <= 0) break;
        const c = ramp(k / maxH + lv.treble * 0.25);
        const lvl = 0.35 + fill * 0.65 + (lv.beat && k < 3 ? 0.5 : 0);
        plot(px, x, Math.round(mid - 1 - k), lvl, c);
        plot(px, x, Math.round(mid + k), lvl * 0.55, c); // el reflejo de abajo, más tenue
      }
      // La marca de pico solo arriba: reflejada abajo quedaba como puntos sueltos (ruido).
      if (ph > 1) plot(px, x, Math.round(mid - 2 - ph), 1, WHITE);
    }
  }
}

function marea(px: Uint8ClampedArray, t: number, dt: number, lv: Levels, st: SceneState): void {
  st.phase += dt * (0.35 + lv.bass * 1.8);
  if (lv.beat) st.sweep = 0;
  if (st.sweep >= 0) st.sweep += dt * 110;
  if (st.sweep > FH + 30) st.sweep = -1;
  const p = st.phase;
  for (let y = 0; y < FH; y++) {
    const dy = st.sweep - y;
    const flash = st.sweep >= 0 && dy >= 0 && dy < 22 ? (1 - dy / 22) ** 2 * 0.8 : 0;
    for (let x = 0; x < FW; x++) {
      const cx = x - FW / 2, cy = (y - FH / 2) * 1.7;
      let v = Math.sin(x * 0.085 + p * 1.1) + Math.sin(y * 0.14 - p * 0.8) + Math.sin((x + y) * 0.045 + p * 0.5) + Math.sin(Math.hypot(cx, cy) * 0.16 - p * 2);
      v = (v + 4) / 8;
      const level = v * (0.35 + lv.bass * 0.55 + lv.mid * 0.15) + flash;
      // Zonas de color que se desplazan; con agudos ganan el magenta y el rojo.
      const h = Math.sin(x * 0.028 + y * 0.02 - t * 0.18) * 0.5 + 0.5;
      plot(px, x, y, level, ramp(h * 0.7 + lv.treble * 0.45));
    }
  }
}

export const SCENES: Record<VisualScene, (px: Uint8ClampedArray, t: number, dt: number, lv: Levels, st: SceneState) => void> = {
  latido,
  ecualizador,
  marea,
};

/** Cuántas celdas quedaron prendidas (para las pruebas). */
export function litCells(px: Uint8ClampedArray): number {
  let n = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i]) n++;
  return n;
}
