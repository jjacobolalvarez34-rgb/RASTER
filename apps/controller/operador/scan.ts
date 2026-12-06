// Escanear la pared desde el panel (Etapa 9, paso 1: la captura, D-051). "Mostrar marcas" pide a la
// pantalla las 4 marcas verdes; "Tomar foto" abre la cámara del celular; la foto se revisa aquí
// mismo (no viaja a ningún lado) y, si se encuentran las marcas, se muestra enderezada: la pared
// como la ve el proyector. Eso es lo que usan los pasos siguientes (encontrar repisas y cuadros).

import type { Socket } from 'socket.io-client';
import { findMarkers, rectify, type CalibrationState, type ClientToServerEvents, type ServerToClientEvents } from '@raster/shared';

/** La foto se achica a esto antes de buscar (sobra para marcas del 9 % del alto). */
const MAX_SIDE = 960;
/** La foto enderezada (ventana del proyector, 16:9). */
const RW = 320, RH = 180;

export interface ScanPanel {
  setCalibration(c: CalibrationState): void;
  /** La última foto enderezada (RGBA, 320 × 180), para los pasos siguientes. */
  readonly result: Uint8ClampedArray | null;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function setupScan(socket: Socket<ServerToClientEvents, ClientToServerEvents>): ScanPanel {
  const markersBtn = $<HTMLButtonElement>('scan-markers');
  const file = $<HTMLInputElement>('scan-photo');
  const msg = $('scan-msg');
  const canvas = $<HTMLCanvasElement>('scan-result');
  let showing = false;
  let result: Uint8ClampedArray | null = null;

  const say = (text: string, bad = false) => {
    msg.textContent = text;
    msg.classList.toggle('is-bad', bad);
  };

  markersBtn.addEventListener('click', () => socket.emit('calibration:scan', !showing));

  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    say('Buscando las marcas…');
    try {
      const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
      const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
      const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const cx = c.getContext('2d', { willReadFrequently: true });
      if (!cx) return say('Este navegador no puede leer la foto', true);
      cx.drawImage(bmp, 0, 0, w, h);
      bmp.close();
      const px = cx.getImageData(0, 0, w, h).data;
      const found = findMarkers(px, w, h);
      if (typeof found === 'string') {
        canvas.hidden = true;
        canvas.dataset.found = '0';
        return say(found, true);
      }
      result = rectify(px, w, h, found.toPhoto, RW, RH);
      canvas.width = RW;
      canvas.height = RH;
      canvas.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(result), RW, RH), 0, 0);
      canvas.hidden = false;
      canvas.dataset.found = '4';
      say('Listo: así ve tu pared el proyector (las marcas ya se apagaron).');
      // La pared queda como estaba (las marcas tapan todo).
      if (showing) socket.emit('calibration:scan', false);
    } catch {
      say('No se pudo leer la foto', true);
    }
  });

  return {
    setCalibration(c: CalibrationState) {
      showing = !!c.scan;
      markersBtn.setAttribute('aria-pressed', String(showing));
      markersBtn.textContent = showing ? 'Ocultar marcas' : 'Mostrar marcas';
    },
    get result() {
      return result;
    },
  };
}
