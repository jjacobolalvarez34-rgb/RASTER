// Escaneo con la webcam de la pantalla (Etapa 9, paso 1 sin celular). Cuando el panel lo pide, el
// servidor prende las 4 marcas y manda `scan:capture`; aquí se abre la webcam (la USB apuntando a
// la pared, o la que tenga el equipo), se espera a que ajuste la luz, se saca un cuadro, se buscan
// las marcas y se endereza: lo mismo que hace el panel con la foto del celular (scan.ts), pero en
// el PC de la pantalla. Si hay varias cámaras se prueban hasta encontrar las marcas.
// Solo se devuelve la foto enderezada (320 × 180); la cámara se apaga apenas termina.

import { findMarkers, rectify, SCAN_OUT_H, SCAN_OUT_W, type WebcamScan } from '@raster/shared';

/** La foto se achica a esto antes de buscar (igual que en el panel). */
const MAX_SIDE = 960;
/** Lo que tarda una webcam en ajustar la luz y el foco después de prenderse. */
const WARM_MS = 1500;
/** Cámaras que se prueban como mucho. */
const MAX_CAMERAS = 4;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Un cuadro de la cámara, achicado, en RGBA. */
async function grab(stream: MediaStream): Promise<{ px: Uint8ClampedArray; w: number; h: number } | null> {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  try {
    await video.play();
    await wait(WARM_MS);
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw || !vh) return null;
    const k = Math.min(1, MAX_SIDE / Math.max(vw, vh));
    const w = Math.max(1, Math.round(vw * k)), h = Math.max(1, Math.round(vh * k));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const cx = c.getContext('2d', { willReadFrequently: true });
    if (!cx) return null;
    cx.drawImage(video, 0, 0, w, h);
    return { px: cx.getImageData(0, 0, w, h).data, w, h };
  } finally {
    video.pause();
    video.srcObject = null;
  }
}

function why(e: unknown): string {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'La pantalla no tiene permiso para usar la webcam';
  if (name === 'NotReadableError') return 'La webcam está ocupada por otro programa: ciérralo y prueba de nuevo';
  return 'No hay ninguna webcam conectada a la pantalla';
}

/** Saca la foto de la pared con la webcam y la endereza. Nunca lanza: los problemas vuelven como texto. */
export async function webcamScan(): Promise<WebcamScan> {
  const md = navigator.mediaDevices;
  if (!md?.getUserMedia) return { ok: false, reason: 'Esta pantalla no puede usar cámaras' };
  const video = { width: { ideal: 1920 }, height: { ideal: 1080 } };
  const ids: (string | undefined)[] = [undefined];
  let reason = 'No hay ninguna webcam conectada a la pantalla';
  let tried = 0;
  for (let i = 0; i < ids.length && tried < MAX_CAMERAS; i++) {
    let stream: MediaStream;
    try {
      stream = await md.getUserMedia({ audio: false, video: ids[i] ? { ...video, deviceId: { exact: ids[i] } } : video });
    } catch (e) {
      if (i === 0) return { ok: false, reason: why(e) };
      continue;
    }
    tried++;
    try {
      if (i === 0) {
        // Con el permiso ya dado se ven las demás cámaras (la USB puede no ser la primera).
        const used = stream.getVideoTracks()[0]?.getSettings().deviceId;
        for (const d of await md.enumerateDevices()) if (d.kind === 'videoinput' && d.deviceId && d.deviceId !== used) ids.push(d.deviceId);
      }
      const frame = await grab(stream);
      if (!frame) {
        reason = 'La webcam no mandó imagen';
        continue;
      }
      const found = findMarkers(frame.px, frame.w, frame.h);
      if (typeof found !== 'string') {
        const out = rectify(frame.px, frame.w, frame.h, found.toPhoto, SCAN_OUT_W, SCAN_OUT_H);
        return { ok: true, pixels: out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer };
      }
      reason = found.replace('en la foto', 'en la webcam').replace('que se vea toda la imagen del proyector en la foto', 'apunta la webcam a toda la imagen del proyector');
    } catch {
      reason = 'La webcam no funcionó';
    } finally {
      for (const t of stream.getTracks()) t.stop();
    }
  }
  return { ok: false, reason: tried > 1 ? `${reason} (probé ${tried} cámaras)` : reason };
}
