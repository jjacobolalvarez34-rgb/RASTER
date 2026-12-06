// Vista previa del arte sobre la pared calibrada (Etapa 8): el panel muestra lo que se vería en la
// pared, no solo el arte. Lo que dibuja la pantalla va dentro del escenario, que la calibración pone
// en las 4 esquinas de la pared (Etapa 3); las zonas tapadas quedan en negro encima de todo.
//
// La tabla (`wallLookup`) se arma una vez por calibración: para cada punto de la ventana del
// proyector, qué celda del arte cae ahí (o si está fuera de la pared o tapado). Después cada cuadro
// es solo leer la tabla (`renderWallPreview`). La malla curva (Etapa 3c) no se dibuja: se usa la
// pared plana de sus 4 esquinas.

import { applyHomography, homography, rectQuad, type Point, type Quad } from './geometry/homography.ts';
import { insidePolygon } from './spacemap.ts';

/** Fuera de la pared: ahí el proyector no dibuja nada. */
export const WALL_OUT = -1;
/** Zona tapada (máscara): negro encima de todo. */
export const WALL_MASK = -2;

/**
 * Para cada pixel de la ventana (W × H), el índice de la celda del arte (sw × sh) que cae ahí, o
 * WALL_OUT / WALL_MASK. `corners` en coordenadas de la ventana (0–1); null = sin calibrar (el
 * escenario ocupa la ventana). `masks` también en coordenadas de la ventana.
 */
export function wallLookup(corners: readonly Point[] | null, masks: readonly (readonly Point[])[], W: number, H: number, sw: number, sh: number): Int32Array {
  const lut = new Int32Array(W * H).fill(WALL_OUT);
  const wall = (corners ?? rectQuad(1, 1)) as Quad;
  const toStage = homography(wall, rectQuad(1, 1));
  if (!toStage) return lut;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const p = { x: (x + 0.5) / W, y: (y + 0.5) / H };
      const o = y * W + x;
      if (masks.some((m) => m.length >= 3 && insidePolygon(p, m))) {
        lut[o] = WALL_MASK;
        continue;
      }
      const s = applyHomography(toStage, p);
      if (s.x >= 0 && s.x < 1 && s.y >= 0 && s.y < 1) lut[o] = Math.floor(s.y * sh) * sw + Math.floor(s.x * sw);
    }
  return lut;
}

/** Color de una pared clara bajo la luz del lugar (simulación, como el simulador de proyección D-006). */
const WALL_RGB = [150, 144, 136] as const;

/**
 * Dibuja en `out` (RGBA, W de ancho, del tamaño de la tabla) la pared con la luz del lugar
 * (`ambient`, 0–1) y lo que el proyector pone encima (`src`, RGBA de sw × sh). Para que se entienda
 * de un vistazo: fuera de la pared calibrada va más oscuro y lo tapado, con rayas. Devuelve cuántos
 * pixeles reciben luz del proyector.
 */
export function renderWallPreview(out: Uint8ClampedArray, lut: Int32Array, W: number, src: Uint8ClampedArray, ambient = 0.18): number {
  let lit = 0;
  const base = WALL_RGB.map((c) => c * ambient);
  for (let i = 0; i < lut.length; i++) {
    const j = lut[i]!;
    let k = 1;
    if (j === WALL_OUT) k = 0.5;
    else if (j === WALL_MASK) k = (((i % W) + Math.floor(i / W)) & 3) === 0 ? 0.35 : 0.8;
    let r = base[0]! * k, g = base[1]! * k, b = base[2]! * k;
    if (j >= 0) {
      const a = src[j * 4 + 3]! / 255;
      if (a > 0) {
        // La luz del proyector se suma a la del lugar y toma el color de la pared (que no es blanca pura).
        r += src[j * 4]! * a * (WALL_RGB[0] / 160);
        g += src[j * 4 + 1]! * a * (WALL_RGB[1] / 160);
        b += src[j * 4 + 2]! * a * (WALL_RGB[2] / 160);
        lit++;
      }
    }
    out[i * 4] = r;
    out[i * 4 + 1] = g;
    out[i * 4 + 2] = b;
    out[i * 4 + 3] = 255;
  }
  return lit;
}
