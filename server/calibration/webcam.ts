// Escaneo con la webcam de la pantalla (Etapa 9). El panel lo pide, el servidor prende las marcas y
// le pide la foto a la pantalla; la pantalla la endereza (scan.ts) y la devuelve, y el servidor se
// la pasa al panel que la pidió. Aquí solo se revisa lo que llega de la pantalla: nunca se reenvía
// algo de otro tamaño ni un texto sin límite.

import { SCAN_OUT_H, SCAN_OUT_W, type WebcamScan } from '@raster/shared';

/** Lo que tarda como mucho: marcas, abrir la cámara, que ajuste la luz y probar hasta 4 cámaras. */
export const WEBCAM_TIMEOUT_MS = 30_000;
const BYTES = SCAN_OUT_W * SCAN_OUT_H * 4;

/** Deja pasar solo una foto enderezada del tamaño justo, o un motivo corto. */
export function cleanWebcamScan(res: unknown): WebcamScan | null {
  if (!res || typeof res !== 'object') return null;
  const r = res as { ok?: unknown; pixels?: unknown; reason?: unknown };
  if (r.ok === true) {
    const p = r.pixels;
    if (p instanceof ArrayBuffer && p.byteLength === BYTES) return { ok: true, pixels: p };
    if (ArrayBuffer.isView(p) && p.byteLength === BYTES) {
      // socket.io entrega un Buffer de Node: se copia a un ArrayBuffer propio, del tamaño justo.
      const copy = new Uint8Array(BYTES);
      copy.set(new Uint8Array(p.buffer, p.byteOffset, BYTES));
      return { ok: true, pixels: copy.buffer };
    }
    return null;
  }
  if (r.ok === false && typeof r.reason === 'string') return { ok: false, reason: r.reason.slice(0, 200) || 'La webcam no funcionó' };
  return null;
}
