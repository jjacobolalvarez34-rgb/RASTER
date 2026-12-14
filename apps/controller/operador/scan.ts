// Escanear la pared desde el panel (Etapa 9, D-051 y D-052). "Mostrar marcas" pide a la pantalla
// las 4 marcas verdes; "Tomar foto" abre la cámara del celular; la foto se revisa aquí mismo (no
// viaja a ningún lado): se encuentran las marcas, se endereza (la pared como la ve el proyector) y
// se buscan las cosas de la pared (repisas, cuadros, globos). El operador corrige qué es cada una
// o la quita, y "Agregar al montaje" las suma a los objetos trazados.
// "Usar la webcam": la foto la saca la webcam del equipo de la pantalla (apps/screen/calibration/
// webcam.ts) y llega ya enderezada; desde ahí es igual que con la foto del celular.

import type { Socket } from 'socket.io-client';
import {
  findMarkers,
  findWallObjects,
  OBJECT_CLASS_NAME,
  OBJECT_CLASSES,
  rectify,
  SCAN_OUT_H,
  SCAN_OUT_W,
  type CalibrationObject,
  type CalibrationState,
  type ClientToServerEvents,
  type ObjectClass,
  type ServerToClientEvents,
  type WallFinding,
} from '@raster/shared';

/** La foto se achica a esto antes de buscar (sobra para marcas del 9 % del alto). */
const MAX_SIDE = 960;
/** La foto enderezada (ventana del proyector, 16:9). */
const RW = SCAN_OUT_W, RH = SCAN_OUT_H;
/** Los mismos que acepta el servidor por montaje. */
const MAX_OBJECTS = 24;
/** Color de cada clase al dibujarla sobre la foto (docs/marca/tokens.css). */
const CLASS_COLOR: Partial<Record<ObjectClass, string>> = { repisa: '#00FF85', cuadro: '#2E6BFF', globo: '#FF3DCB' };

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
  let calib: CalibrationState | null = null;
  let findings: WallFinding[] = [];
  const foundBlock = $('scan-found-block');
  const foundList = $('scan-found');
  const addBtn = $<HTMLButtonElement>('scan-add');
  const webcamBtn = $<HTMLButtonElement>('scan-webcam');

  /** La foto enderezada con lo encontrado encima (numerado). */
  function drawResult(): void {
    const ctx = canvas.getContext('2d');
    if (!ctx || !result) return;
    canvas.width = RW * 2;
    canvas.height = RH * 2;
    const img = new ImageData(new Uint8ClampedArray(result), RW, RH);
    const tmp = document.createElement('canvas');
    tmp.width = RW;
    tmp.height = RH;
    tmp.getContext('2d')?.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(tmp, 0, 0, RW * 2, RH * 2);
    ctx.lineWidth = 3;
    ctx.font = '700 22px "IBM Plex Mono", monospace';
    findings.forEach((f, i) => {
      const color = CLASS_COLOR[f.clase] ?? '#F2F2F2';
      ctx.strokeStyle = color;
      ctx.beginPath();
      f.points.forEach((p, k) => (k ? ctx.lineTo(p.x * RW * 2, p.y * RH * 2) : ctx.moveTo(p.x * RW * 2, p.y * RH * 2)));
      ctx.closePath();
      ctx.stroke();
      const x = Math.min(...f.points.map((p) => p.x)) * RW * 2, y = Math.min(...f.points.map((p) => p.y)) * RH * 2;
      ctx.fillStyle = color;
      ctx.fillRect(x, y - 26, 26, 26);
      ctx.fillStyle = '#000000';
      ctx.fillText(String(i + 1), x + 6, y - 5);
    });
    canvas.dataset.objects = String(findings.length);
  }

  function renderFound(): void {
    foundBlock.hidden = !result;
    foundList.replaceChildren(
      ...(findings.length
        ? findings.map((f, i) => {
            const li = document.createElement('li');
            li.className = 'calib-object';
            const num = document.createElement('b');
            num.textContent = String(i + 1);
            const pick = document.createElement('select');
            pick.setAttribute('aria-label', `Qué es la cosa ${i + 1}`);
            for (const c of OBJECT_CLASSES) {
              const o = document.createElement('option');
              o.value = c;
              o.textContent = OBJECT_CLASS_NAME[c];
              o.selected = c === f.clase;
              pick.append(o);
            }
            pick.addEventListener('change', () => {
              findings = findings.map((x, j) => (j === i ? { ...x, clase: pick.value as ObjectClass } : x));
              drawResult();
            });
            const del = document.createElement('button');
            del.type = 'button';
            del.className = 'btn btn-ghost';
            del.textContent = 'Quitar';
            del.addEventListener('click', () => {
              findings = findings.filter((_, j) => j !== i);
              drawResult();
              renderFound();
            });
            const small = document.createElement('small');
            small.textContent = f.confianza >= 0.7 ? 'seguro' : 'revisar';
            li.append(num, pick, small, del);
            return li;
          })
        : [Object.assign(document.createElement('li'), { className: 'calib-empty', textContent: 'No encontré nada en la pared. Puedes trazar los objetos en la pantalla (Calibrar).' })]),
    );
    addBtn.hidden = !findings.length;
    addBtn.textContent = `Agregar al montaje (${findings.length})`;
  }

  addBtn.addEventListener('click', () => {
    if (!calib || !findings.length) return;
    const room = MAX_OBJECTS - calib.objects.length;
    if (room <= 0) return say(`El montaje ya tiene ${MAX_OBJECTS} objetos: quita alguno antes.`, true);
    const ids = new Set(calib.objects.map((o) => o.id));
    const count = new Map<ObjectClass, number>();
    for (const o of calib.objects) if (o.clase) count.set(o.clase, (count.get(o.clase) ?? 0) + 1);
    const added: CalibrationObject[] = findings.slice(0, room).map((f) => {
      let k = 1;
      while (ids.has(`e${k}`)) k++;
      ids.add(`e${k}`);
      const n = (count.get(f.clase) ?? 0) + 1;
      count.set(f.clase, n);
      return { id: `e${k}`, name: `${OBJECT_CLASS_NAME[f.clase]} ${n}`, role: f.role, shape: f.shape, points: f.points.map((p) => ({ x: Math.round(p.x * 10000) / 10000, y: Math.round(p.y * 10000) / 10000 })), clase: f.clase };
    });
    socket.emit('calibration:objects', [...calib.objects, ...added]);
    say(added.length < findings.length ? `Agregué ${added.length}: el montaje llegó a ${MAX_OBJECTS} objetos.` : `Agregué ${added.length} al montaje. Los ves y ajustas en Calibrar, y RISCO (en Juegos invitados) ya arma su subida con ellos.`);
    findings = [];
    drawResult();
    renderFound();
  });

  const say = (text: string, bad = false) => {
    msg.textContent = text;
    msg.classList.toggle('is-bad', bad);
  };

  markersBtn.addEventListener('click', () => socket.emit('calibration:scan', !showing));

  /** La foto ya enderezada (del celular o de la webcam): buscar lo que hay y mostrarlo. */
  function useResult(px: Uint8ClampedArray, from: string): void {
    result = px;
    findings = findWallObjects(result, RW, RH);
    drawResult();
    renderFound();
    canvas.hidden = false;
    canvas.dataset.found = '4';
    say(`Listo${from}: así ve tu pared el proyector (las marcas ya se apagaron). Encontré ${findings.length === 1 ? '1 cosa' : `${findings.length} cosas`}.`);
  }

  webcamBtn.addEventListener('click', () => {
    webcamBtn.disabled = true;
    say('Mostrando las marcas y mirando con la webcam de la pantalla…');
    socket.emit('scan:webcam');
  });
  socket.on('scan:webcam-result', (res) => {
    webcamBtn.disabled = false;
    if (!res.ok) return say(res.reason, true);
    if (res.pixels.byteLength !== RW * RH * 4) return say('La webcam mandó una foto rara: prueba de nuevo', true);
    useResult(new Uint8ClampedArray(res.pixels), ' con la webcam');
  });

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
      useResult(rectify(px, w, h, found.toPhoto, RW, RH), '');
      // La pared queda como estaba (las marcas tapan todo).
      if (showing) socket.emit('calibration:scan', false);
    } catch {
      say('No se pudo leer la foto', true);
    }
  });

  return {
    setCalibration(c: CalibrationState) {
      calib = c;
      showing = !!c.scan;
      markersBtn.setAttribute('aria-pressed', String(showing));
      markersBtn.textContent = showing ? 'Ocultar marcas' : 'Mostrar marcas';
    },
    get result() {
      return result;
    },
  };
}
