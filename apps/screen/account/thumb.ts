// Vista previa de un arte para la comunidad (D-063): un cuadro del arte dibujado como muro de LED
// (el mismo dibujo que la pared), en JPEG de 640 × 360. Así todas las tarjetas se ven parejas y como
// se van a ver proyectadas.

import { artCells, artText, renderArtCells, type StudioArt, type StudioAsset } from '@raster/shared';
import { StudioSource } from '@raster/brand';

const W = 160, H = 90, CELL = 4;
/** Un momento con música (graves y agudos a media altura, un golpe reciente). */
const LEVELS = { bass: 0.55, treble: 0.45, beatAge: 0.15 };

/** Espera el primer cuadro de la imagen, video o animación (hasta `ms`). */
async function firstFrame(src: StudioSource, ms: number): Promise<ReturnType<StudioSource['frame']>> {
  src.setActive(true);
  const until = performance.now() + ms;
  for (;;) {
    const f = src.frame(W, H);
    if (f || src.failed || performance.now() > until) return f;
    await new Promise((r) => setTimeout(r, 120));
  }
}

/** Dibuja las celdas como LED redondos, con los apagados apenas visibles. */
export function ledCanvas(px: Uint8ClampedArray, w = W, h = H, cell = CELL): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w * cell;
  c.height = h * cell;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, c.width, c.height);
  const r = cell * 0.42;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const on = px[i + 3]! > 0 && px[i]! + px[i + 1]! + px[i + 2]! > 24;
      ctx.fillStyle = on ? `rgb(${px[i]},${px[i + 1]},${px[i + 2]})` : '#0d0d0f';
      ctx.beginPath();
      ctx.arc(x * cell + cell / 2, y * cell + cell / 2, on ? r : r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  return c;
}

/** La vista previa en JPEG, o null si no se pudo dibujar (la publicación sale igual, sin imagen). */
export async function artThumb(art: StudioArt, asset: StudioAsset | null, serverBase: string): Promise<Blob | null> {
  const src = asset ? new StudioSource(`${serverBase}/estudio/${asset.id}`, asset.mime) : null;
  try {
    const frame = src ? await firstFrame(src, 6000) : null;
    if (src && !frame) return null;
    const cells = artCells(frame ?? null, artText(art, new Date()), W, H, art.size);
    // El momento con más luz (si el texto corre de lado a lado, cuando está más a la vista).
    let best: Uint8ClampedArray | null = null, bestLit = -1;
    for (const t of [0.4, 1.1, 2, 3.2, 4.6, 6.3]) {
      const px = new Uint8ClampedArray(W * H * 4);
      const lit = renderArtCells(px, W, H, cells, art, t, LEVELS);
      if (lit > bestLit) [best, bestLit] = [px, lit];
    }
    if (!best || bestLit <= 0) return null;
    const canvas = ledCanvas(best);
    return await new Promise<Blob | null>((ok) => canvas.toBlob((b) => ok(b), 'image/jpeg', 0.86));
  } catch {
    return null;
  } finally {
    src?.dispose();
  }
}
