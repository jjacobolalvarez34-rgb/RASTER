// Mapear (D-053): el editor de mapping en el celular, como las apps de mapping (Lazy Lighting,
// Visomapper, HappyMapper): capas con forma, esquinas que se arrastran, recortes, deshacer y rehacer.
//
// Mientras se arrastra, la pared cambia en vivo con una vista previa que no se guarda; al soltar,
// se guarda el montaje entero de una vez. El servidor manda: el celular solo propone el dibujo y el
// servidor lo valida antes de guardarlo o mostrarlo.

import type { Socket } from 'socket.io-client';
import {
  applyHomography,
  clampCoarsePoint,
  coarseFromMesh,
  COARSE_N,
  defaultLayerCorners,
  exportLayout,
  fineMove,
  freeShape,
  homography,
  importLayout,
  isValidQuad,
  LAYER_CONTENT_NAME,
  LAYER_CONTENTS,
  LAYER_SHAPE_NAME,
  LAYER_SHAPES,
  MAX_CUTS,
  MAX_OUTLINE_POINTS,
  meshFromCoarse,
  shapePolygon,
  snapPoint,
  snapTargets,
  type CalibrationLayout,
  type CalibrationState,
  type ClientToServerEvents,
  type LayerContent,
  type LayerSel,
  type LayerShape,
  type NormPoint,
  type NormQuad,
  type ServerToClientEvents,
} from '@raster/shared';

type Sock = Socket<ServerToClientEvents, ClientToServerEvents>;
type Confirm = (title: string, text: string, ok: string, action: () => void) => void;

/** Capas que acepta el servidor (MAX_FACES). */
const MAX_LAYERS = 6;
/** Pasos de deshacer que se guardan. */
const MAX_HISTORY = 50;
/** Margen alrededor de la pantalla en el lienzo, para poder agarrar las esquinas del borde. */
const MARGIN = 26;
/** Radio (px de la pantalla del celular) para agarrar un punto. */
const GRAB = 30;
const UNIT: NormQuad = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const inRange = (p: NormPoint) => p.x >= -0.5 && p.x <= 1.5 && p.y >= -0.5 && p.y <= 1.5;
const sameSel = (a: LayerSel, b: LayerSel) => a.kind === b.kind && a.index === b.index;

/** ¿El punto está dentro del polígono? (cuenta de cruces) */
function inside(p: NormPoint, poly: readonly NormPoint[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!, b = poly[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

function layoutOf(c: CalibrationState): CalibrationLayout {
  return clone({
    corners: c.corners,
    faces: c.faces,
    masks: c.masks,
    objects: c.objects,
    mesh: c.mesh ?? null,
    escala: c.escala,
    solids: c.solids ?? [],
    cuts: c.cuts ?? [],
  });
}

type Drag =
  | { kind: 'corner'; index: number; start: NormQuad; finger0: NormPoint }
  | { kind: 'body'; start: NormQuad; finger0: NormPoint }
  | { kind: 'mesh'; index: number; start: NormPoint; finger0: NormPoint };

type DrawTarget = { kind: 'nueva-capa' } | { kind: 'nuevo-recorte' } | { kind: 'nuevo-objeto' } | { kind: 'existente'; sel: LayerSel };

/** Lo mismo que acepta el servidor (`server/calibration/store.ts`). */
const MAX_OBJECTS = 24;

export interface MapearPanel {
  setCalibration(state: CalibrationState): void;
}

export function setupMapear(socket: Sock, confirmSheet: Confirm): MapearPanel {
  const view = $('map-view');
  const stage = $('map-stage');
  const svg = $('map-svg') as unknown as SVGSVGElement;
  const hintEl = $('map-hint');

  let calib: CalibrationState | null = null;
  let arts: { id: string; name: string }[] = [];
  let isOpen = false;
  /** Lo que se ve y se manda (copia del montaje, cambiada en vivo). */
  let work: CalibrationLayout | null = null;
  let montaje = '';
  let sel: LayerSel = { kind: 'pared', index: 0 };
  let undo: string[] = [];
  let redo: string[] = [];
  let fine = false;
  let magnet = true;
  let curve = false;
  /** La malla de 4×4 que se mueve en el celular (se pasa a 8×8 para la pantalla). */
  let coarse: NormPoint[] | null = null;
  let drawing: { target: DrawTarget; forma: 'libre'; points: NormPoint[] } | null = null;
  /** Para "Agregar capa/recorte": qué se está por agregar (se elige la forma). */
  let adding: 'capa' | 'recorte' | null = null;
  let pendingImport: { from: string; layout: CalibrationLayout; nombre: string } | null = null;

  // Lienzo: tamaño de la pantalla en px del celular, y zoom (s) con corrimiento (tx, ty).
  let size = { w: 300, h: 169 };
  let zoom = { s: 1, tx: 0, ty: 0 };
  const pointers = new Map<number, { x: number; y: number }>();
  let drag: Drag | null = null;
  let dragBefore = '';
  let dragMoved = false;
  let pinch: { d0: number; mid0: { x: number; y: number }; zoom0: typeof zoom } | null = null;
  let tapStart: { x: number; y: number } | null = null;
  let activeHandle = -1;

  const aspect = () => calib?.aspecto ?? 16 / 9;

  // ─── Coordenadas ──────────────────────────────────────────────────────────
  const toPx = (p: NormPoint) => ({ x: MARGIN + zoom.tx + p.x * size.w * zoom.s, y: MARGIN + zoom.ty + p.y * size.h * zoom.s });
  const fromPx = (x: number, y: number): NormPoint => ({
    x: (x - MARGIN - zoom.tx) / (size.w * zoom.s),
    y: (y - MARGIN - zoom.ty) / (size.h * zoom.s),
  });
  const local = (e: PointerEvent) => {
    const r = stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  // ─── Lo que hay en el montaje ─────────────────────────────────────────────
  const wallQuad = (l: CalibrationLayout): NormQuad => l.corners ?? UNIT;
  function cornersOf(l: CalibrationLayout, s: LayerSel): NormQuad | null {
    if (s.kind === 'pared') return wallQuad(l);
    if (s.kind === 'capa') return l.faces[s.index]?.corners ?? null;
    return l.cuts?.[s.index]?.corners ?? null;
  }
  function setCorners(l: CalibrationLayout, s: LayerSel, q: NormQuad): void {
    if (s.kind === 'pared') l.corners = q;
    else if (s.kind === 'capa' && l.faces[s.index]) l.faces[s.index]!.corners = q;
    else if (s.kind === 'recorte' && l.cuts?.[s.index]) l.cuts[s.index]!.corners = q;
  }
  function polygonOf(l: CalibrationLayout, s: LayerSel): NormPoint[] {
    if (s.kind === 'pared') return [...wallQuad(l)];
    const it = s.kind === 'capa' ? l.faces[s.index] : l.cuts?.[s.index];
    return it ? shapePolygon(it.corners, it.forma, it.contorno) : [];
  }
  const layerLabel = (i: number) => `${String.fromCharCode(65 + i)} · ${work?.faces[i]?.name ?? ''}`;
  function nameOf(s: LayerSel): string {
    if (s.kind === 'pared') return 'Pared';
    if (s.kind === 'capa') return layerLabel(s.index);
    return `Recorte ${s.index + 1}`;
  }
  function validSel(s: LayerSel): LayerSel {
    if (!work) return { kind: 'pared', index: 0 };
    if (s.kind === 'capa' && !work.faces[s.index]) return { kind: 'pared', index: 0 };
    if (s.kind === 'recorte' && !work.cuts?.[s.index]) return { kind: 'pared', index: 0 };
    return s;
  }

  // ─── Mensajes al servidor ─────────────────────────────────────────────────
  function sendSel(): void {
    if (isOpen) socket.emit('calibration:mapping', { on: true, sel });
  }
  function select(s: LayerSel): void {
    if (sameSel(s, sel)) return;
    sel = s;
    activeHandle = -1;
    if (sel.kind !== 'pared') curve = false;
    sendSel();
    renderAll();
  }
  let previewQueued = false;
  function schedulePreview(): void {
    if (previewQueued) return;
    previewQueued = true;
    requestAnimationFrame(() => {
      previewQueued = false;
      if (drag && work) socket.emit('calibration:preview', work);
    });
  }
  /** Guarda el montaje entero; `before` es como estaba (para deshacer). */
  function commit(before: string): void {
    if (!work) return;
    const now = JSON.stringify(work);
    if (now === before) return;
    undo.push(before);
    if (undo.length > MAX_HISTORY) undo.shift();
    redo = [];
    socket.emit('calibration:layout', clone(work));
  }
  function change(fn: (l: CalibrationLayout) => void): void {
    if (!work) return;
    const before = JSON.stringify(work);
    fn(work);
    sel = validSel(sel);
    commit(before);
    sendSel();
    renderAll();
  }
  function restore(from: string[], to: string[]): void {
    const prev = from.pop();
    if (!prev || !work) return;
    to.push(JSON.stringify(work));
    work = JSON.parse(prev) as CalibrationLayout;
    coarse = curve ? coarseFromMesh(work.mesh) : null;
    sel = validSel(sel);
    socket.emit('calibration:layout', clone(work));
    sendSel();
    renderAll();
  }

  // ─── Dibujo del lienzo ────────────────────────────────────────────────────
  function fitStage(): void {
    const box = stage.parentElement!;
    const a = aspect();
    let w = Math.max(160, box.clientWidth - 2 * MARGIN);
    let h = w / a;
    const maxH = Math.max(140, window.innerHeight * 0.48 - 2 * MARGIN);
    if (h > maxH) {
      h = maxH;
      w = h * a;
    }
    size = { w, h };
    stage.style.width = `${w + 2 * MARGIN}px`;
    stage.style.height = `${h + 2 * MARGIN}px`;
    svg.setAttribute('width', String(w + 2 * MARGIN));
    svg.setAttribute('height', String(h + 2 * MARGIN));
  }

  /** Puntos que se pueden agarrar de lo elegido. */
  function handles(): { kind: 'corner' | 'mesh'; index: number; p: NormPoint }[] {
    if (!work || drawing) return [];
    if (sel.kind === 'pared' && curve) {
      const H = homography(UNIT, wallQuad(work));
      const pts = coarse ?? coarseFromMesh(work.mesh);
      return pts.map((g, index) => ({ kind: 'mesh' as const, index, p: H ? applyHomography(H, g) : g }));
    }
    const q = cornersOf(work, sel);
    return q ? q.map((p, index) => ({ kind: 'corner' as const, index, p })) : [];
  }

  let renderQueued = false;
  function scheduleRender(): void {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      renderStage();
    });
  }

  function renderStage(): void {
    if (!work) return;
    const pts = (ps: readonly NormPoint[]) =>
      ps
        .map((p) => toPx(p))
        .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
        .join(' ');
    const center = (ps: readonly NormPoint[]) => {
      const c = ps.reduce((a, p) => ({ x: a.x + p.x / ps.length, y: a.y + p.y / ps.length }), { x: 0, y: 0 });
      return toPx(c);
    };
    const out: string[] = [];
    const tl = toPx({ x: 0, y: 0 });
    out.push(`<rect class="m-screen" x="${tl.x}" y="${tl.y}" width="${size.w * zoom.s}" height="${size.h * zoom.s}"/>`);
    // Pared, y su malla si está curvada.
    const wallSel = sel.kind === 'pared';
    out.push(`<polygon class="m-wall${wallSel ? ' is-sel' : ''}" points="${pts(wallQuad(work))}"/>`);
    if (wallSel && curve) {
      const H = homography(UNIT, wallQuad(work));
      const g = (coarse ?? coarseFromMesh(work.mesh)).map((p) => (H ? applyHomography(H, p) : p));
      for (let j = 0; j < COARSE_N; j++) out.push(`<polyline class="m-mesh" points="${pts(g.slice(j * COARSE_N, j * COARSE_N + COARSE_N))}"/>`);
      for (let i = 0; i < COARSE_N; i++)
        out.push(`<polyline class="m-mesh" points="${pts(Array.from({ length: COARSE_N }, (_, j) => g[j * COARSE_N + i]!))}"/>`);
    }
    // Capas.
    work.faces.forEach((f, i) => {
      const s: LayerSel = { kind: 'capa', index: i };
      const poly = polygonOf(work!, s);
      const isSel = sameSel(s, sel);
      out.push(`<polygon class="m-layer is-${f.contenido ?? 'auto'}${isSel ? ' is-sel' : ''}" points="${pts(poly)}"/>`);
      if (isSel && (f.forma ?? 'rect') !== 'rect') out.push(`<polygon class="m-box" points="${pts(f.corners)}"/>`);
      const c = center(poly);
      out.push(`<text class="m-label${isSel ? ' is-sel' : ''}" x="${c.x.toFixed(1)}" y="${c.y.toFixed(1)}">${esc(String.fromCharCode(65 + i))}</text>`);
    });
    // Recortes.
    (work.cuts ?? []).forEach((c, i) => {
      const s: LayerSel = { kind: 'recorte', index: i };
      const poly = polygonOf(work!, s);
      const isSel = sameSel(s, sel);
      out.push(`<polygon class="m-cut${isSel ? ' is-sel' : ''}" points="${pts(poly)}"/>`);
      if (isSel && c.forma !== 'rect') out.push(`<polygon class="m-box" points="${pts(c.corners)}"/>`);
    });
    // Máscaras viejas: se ven, pero se cambian en la pantalla.
    for (const m of work.masks) out.push(`<polygon class="m-cut is-old" points="${pts(m)}"/>`);
    // Los objetos del montaje (repisas, cajas): se trazan aquí y su papel se elige en la lista del panel.
    for (const o of work.objects) out.push(`<polygon class="m-obj is-${o.role}" data-testid="op-map-obj" points="${pts(o.points)}"/>`);
    // Puntos de lo elegido.
    handles().forEach((h, k) => {
      const p = toPx(h.p);
      const r = h.kind === 'mesh' ? 9 : 14;
      out.push(`<circle class="m-dot${k === activeHandle ? ' is-active' : ''}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r}"/>`);
      if (h.kind === 'corner') out.push(`<text class="m-num" x="${p.x.toFixed(1)}" y="${p.y.toFixed(1)}">${h.index + 1}</text>`);
    });
    // Forma libre a toques.
    if (drawing) {
      if (drawing.points.length > 1) out.push(`<polyline class="m-draw" points="${pts(drawing.points)}"/>`);
      drawing.points.forEach((q) => {
        const p = toPx(q);
        out.push(`<circle class="m-draw-dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="6"/>`);
      });
    }
    svg.innerHTML = out.join('');
  }

  // ─── Panel de abajo ───────────────────────────────────────────────────────
  function hint(text: string, bad = false): void {
    hintEl.textContent = text;
    hintEl.classList.toggle('is-bad', bad);
  }
  function defaultHint(): void {
    if (drawing?.target.kind === 'nuevo-objeto')
      return hint(`Toca la pared siguiendo el borde del objeto real (${drawing.points.length} de ${MAX_OUTLINE_POINTS}). Con 3 o más, Cerrar forma. Los juegos lo usan: STICKBRAWL camina encima, Estela choca.`);
    if (drawing) return hint(`Toca la pared para poner los puntos de la forma (${drawing.points.length} de ${MAX_OUTLINE_POINTS}). Con 3 o más, Cerrar forma.`);
    if (adding) return hint(adding === 'capa' ? 'Elige la forma de la capa nueva.' : 'Elige la forma del recorte. Lo que cubra queda en negro.');
    if (sel.kind === 'pared' && curve) return hint('Arrastra los puntos de la cuadrícula hasta que las líneas sigan la pared.');
    if (sel.kind === 'pared') return hint('Arrastra cada número hasta la esquina real de la pared. Dos dedos: acercar.');
    hint('Arrastra los números a las esquinas reales; desde el centro se mueve entera.');
  }

  function btn(text: string, cls = 'btn btn-ghost'): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = text;
    return b;
  }

  function renderPanel(): void {
    if (!work || !calib) return;
    const name = calib.montajes.find((m) => m.id === calib!.montaje)?.name ?? 'Montaje';
    $('map-where').textContent = `${calib.venue} – ${name}`;
    $<HTMLButtonElement>('map-undo').disabled = undo.length === 0;
    $<HTMLButtonElement>('map-redo').disabled = redo.length === 0;
    $('map-fine').setAttribute('aria-pressed', String(fine));
    $('map-magnet').setAttribute('aria-pressed', String(magnet));

    // Qué se mueve: pared, capas y recortes.
    const items: LayerSel[] = [
      { kind: 'pared', index: 0 },
      ...work.faces.map((_, index) => ({ kind: 'capa' as const, index })),
      ...(work.cuts ?? []).map((_, index) => ({ kind: 'recorte' as const, index })),
    ];
    $('map-items').replaceChildren(
      ...items.map((s) => {
        const b = btn(nameOf(s), '');
        b.classList.toggle('is-cut', s.kind === 'recorte');
        b.setAttribute('aria-pressed', String(sameSel(s, sel)));
        b.addEventListener('click', () => {
          adding = null;
          select(s);
        });
        return b;
      }),
    );

    // Agregar.
    $<HTMLButtonElement>('map-add-layer').disabled = work.faces.length >= MAX_LAYERS || !!drawing;
    $<HTMLButtonElement>('map-add-cut').disabled = (work.cuts?.length ?? 0) >= MAX_CUTS || !!drawing;
    $('map-add-layer').setAttribute('aria-pressed', String(adding === 'capa'));
    $('map-add-cut').setAttribute('aria-pressed', String(adding === 'recorte'));
    $<HTMLButtonElement>('map-add-object').disabled = work.objects.length >= MAX_OBJECTS || !!drawing;
    $('map-add-object').setAttribute('aria-pressed', String(drawing?.target.kind === 'nuevo-objeto'));
    const shapes = $('map-shapes');
    shapes.hidden = !adding;
    if (adding) {
      shapes.replaceChildren(
        ...LAYER_SHAPES.map((forma) => {
          const b = btn(LAYER_SHAPE_NAME[forma], '');
          b.dataset.shape = forma;
          b.addEventListener('click', () => add(adding!, forma));
          return b;
        }),
      );
    }
    $('map-draw').hidden = !drawing;
    $<HTMLButtonElement>('map-draw-close').disabled = !drawing || drawing.points.length < 3;
    $<HTMLButtonElement>('map-draw-back').disabled = !drawing || drawing.points.length === 0;

    // Lo elegido.
    const busy = !!drawing || !!adding;
    $('map-props-wall').hidden = busy || sel.kind !== 'pared';
    $('map-props-item').hidden = busy || sel.kind === 'pared';
    $('map-curve').setAttribute('aria-pressed', String(curve));
    $('map-curve').textContent = curve ? 'Curvar: encendido' : 'Curvar';
    $('map-flatten').hidden = !work.mesh;
    if (sel.kind !== 'pared') {
      const isLayer = sel.kind === 'capa';
      const it = isLayer ? work.faces[sel.index] : work.cuts?.[sel.index];
      if (it) {
        $('map-name-field').hidden = !isLayer;
        $('map-content-field').hidden = !isLayer;
        const nameIn = $<HTMLInputElement>('map-name');
        if (isLayer && document.activeElement !== nameIn) nameIn.value = work.faces[sel.index]!.name;
        const shapeSel = $<HTMLSelectElement>('map-shape');
        shapeSel.replaceChildren(
          ...LAYER_SHAPES.map((f) => {
            const o = new Option(LAYER_SHAPE_NAME[f], f);
            o.selected = f === (it.forma ?? 'rect');
            return o;
          }),
        );
        const face = isLayer ? work.faces[sel.index]! : null;
        const content = face?.contenido ?? 'auto';
        const contentSel = $<HTMLSelectElement>('map-content');
        contentSel.replaceChildren(
          ...LAYER_CONTENTS.map((c) => {
            const o = new Option(LAYER_CONTENT_NAME[c], c);
            o.selected = c === content;
            return o;
          }),
        );
        $('map-art-field').hidden = content !== 'arte';
        $<HTMLSelectElement>('map-art').replaceChildren(
          ...arts.map((a) => {
            const o = new Option(a.name, a.id);
            o.selected = a.id === face?.arte;
            return o;
          }),
        );
        $('map-delete').textContent = isLayer ? 'Borrar capa' : 'Borrar recorte';
      }
    }
  }

  function renderAll(): void {
    if (!isOpen) return;
    renderStage();
    renderPanel();
    defaultHint();
  }

  // ─── Agregar, cambiar y borrar ────────────────────────────────────────────
  function freeName(): string {
    const used = new Set(work?.faces.map((f) => f.name));
    let k = (work?.faces.length ?? 0) + 1;
    while (used.has(`Capa ${k}`)) k++;
    return `Capa ${k}`;
  }

  function add(kind: 'capa' | 'recorte', forma: LayerShape): void {
    if (!work) return;
    adding = null;
    if (forma === 'libre') {
      drawing = { target: kind === 'capa' ? { kind: 'nueva-capa' } : { kind: 'nuevo-recorte' }, forma, points: [] };
      renderAll();
      return;
    }
    const n = work.faces.length + (work.cuts?.length ?? 0);
    const corners = defaultLayerCorners(n, aspect());
    change((l) => {
      if (kind === 'capa') {
        l.faces.push({ name: freeName(), corners, ...(forma !== 'rect' ? { forma } : {}) });
        sel = { kind: 'capa', index: l.faces.length - 1 };
      } else {
        l.cuts = [...(l.cuts ?? []), { forma, corners }];
        sel = { kind: 'recorte', index: l.cuts.length - 1 };
      }
    });
  }

  function finishDrawing(): void {
    if (!drawing || !work) return;
    const fs = freeShape(drawing.points);
    if (!fs) return hint('La forma quedó muy chica o plana. Pon los puntos más separados.', true);
    const target = drawing.target;
    const points = drawing.points;
    drawing = null;
    change((l) => {
      if (target.kind === 'nueva-capa') {
        l.faces.push({ name: freeName(), corners: fs.corners, forma: 'libre', contorno: fs.contorno });
        sel = { kind: 'capa', index: l.faces.length - 1 };
      } else if (target.kind === 'nuevo-recorte') {
        l.cuts = [...(l.cuts ?? []), { forma: 'libre', corners: fs.corners, contorno: fs.contorno }];
        sel = { kind: 'recorte', index: l.cuts.length - 1 };
      } else if (target.kind === 'nuevo-objeto') {
        // Como en la pantalla: "Objeto N", de plataforma; el papel se cambia en la lista del panel.
        const ids = new Set(l.objects.map((o) => o.id));
        let k = l.objects.length + 1;
        while (ids.has(`o${k}`)) k++;
        l.objects.push({ id: `o${k}`, name: `Objeto ${k}`, role: 'plataforma', shape: 'libre', points: points.map((p) => ({ ...p })) });
      } else {
        const it = target.sel.kind === 'capa' ? l.faces[target.sel.index] : l.cuts?.[target.sel.index];
        if (it) {
          it.corners = fs.corners;
          it.forma = 'libre';
          it.contorno = fs.contorno;
        }
      }
    });
  }

  function setShape(forma: LayerShape): void {
    if (!work || sel.kind === 'pared') return;
    if (forma === 'libre') {
      drawing = { target: { kind: 'existente', sel }, forma, points: [] };
      renderAll();
      return;
    }
    change((l) => {
      const it = sel.kind === 'capa' ? l.faces[sel.index] : l.cuts?.[sel.index];
      if (!it) return;
      if (sel.kind === 'capa' && forma === 'rect') delete it.forma;
      else it.forma = forma;
      delete it.contorno;
    });
  }

  // ─── Toques en el lienzo ──────────────────────────────────────────────────
  function startPinch(): void {
    const [a, b] = [...pointers.values()];
    if (!a || !b) return;
    // Lo que se estaba arrastrando vuelve a como estaba (dos dedos = acercar, no mover).
    if (drag && work && dragMoved) {
      work = JSON.parse(dragBefore) as CalibrationLayout;
      if (curve) coarse = coarseFromMesh(work.mesh);
      socket.emit('calibration:preview', null);
    }
    drag = null;
    tapStart = null;
    pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, mid0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, zoom0: { ...zoom } };
  }

  stage.addEventListener('pointerdown', (e) => {
    if (!work) return;
    e.preventDefault();
    stage.setPointerCapture(e.pointerId);
    const at = local(e);
    pointers.set(e.pointerId, at);
    if (pointers.size === 2) return startPinch();
    if (pointers.size > 2) return;
    if (drawing) {
      tapStart = at;
      return;
    }
    const finger0 = fromPx(at.x, at.y);
    // 1. Un punto de lo elegido.
    let best = -1;
    let bestD = GRAB;
    const hs = handles();
    hs.forEach((h, k) => {
      const p = toPx(h.p);
      const d = Math.hypot(p.x - at.x, p.y - at.y);
      if (d <= bestD) {
        best = k;
        bestD = d;
      }
    });
    if (best >= 0) {
      const h = hs[best]!;
      activeHandle = best;
      dragBefore = JSON.stringify(work);
      dragMoved = false;
      if (h.kind === 'mesh') {
        coarse = coarse ?? coarseFromMesh(work.mesh);
        drag = { kind: 'mesh', index: h.index, start: { ...coarse[h.index]! }, finger0 };
      } else {
        drag = { kind: 'corner', index: h.index, start: clone(cornersOf(work, sel)!), finger0 };
      }
      scheduleRender();
      return;
    }
    // 2. Dentro de lo elegido: se mueve entero (la pared curvada no).
    if (!(sel.kind === 'pared' && curve) && inside(finger0, polygonOf(work, sel))) {
      dragBefore = JSON.stringify(work);
      dragMoved = false;
      drag = { kind: 'body', start: clone(cornersOf(work, sel)!), finger0 };
      return;
    }
    // 3. Tocar otra cosa la elige (lo de arriba primero: recortes, capas, pared).
    tapStart = at;
  });

  stage.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId) || !work) return;
    const at = local(e);
    pointers.set(e.pointerId, at);
    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const mid = { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
      const s = Math.min(6, Math.max(1, (pinch.zoom0.s * d) / pinch.d0));
      // El punto que estaba bajo los dedos sigue bajo los dedos.
      const wx = (pinch.mid0.x - MARGIN - pinch.zoom0.tx) / pinch.zoom0.s;
      const wy = (pinch.mid0.y - MARGIN - pinch.zoom0.ty) / pinch.zoom0.s;
      zoom = { s, tx: mid.x - MARGIN - wx * s, ty: mid.y - MARGIN - wy * s };
      if (s === 1) zoom = { s: 1, tx: 0, ty: 0 };
      scheduleRender();
      return;
    }
    if (!drag) return;
    const finger = fromPx(at.x, at.y);
    const factor = fine ? 0.25 : 1;
    if (drag.kind === 'mesh') {
      const H = homography(wallQuad(work), UNIT);
      if (!H || !coarse) return;
      const f = applyHomography(H, finger);
      const f0 = applyHomography(H, drag.finger0);
      coarse[drag.index] = clampCoarsePoint(drag.index, fineMove(drag.start, f0, f, factor));
      work.mesh = meshFromCoarse(coarse);
    } else if (drag.kind === 'corner') {
      let p = fineMove(drag.start[drag.index]!, drag.finger0, finger, factor);
      if (magnet && !fine) p = snapPoint(p, snapTargets(work, sel), 0.025 / zoom.s, aspect()) ?? p;
      if (!inRange(p)) return;
      const q = clone(cornersOf(work, sel)!);
      q[drag.index] = p;
      if (!isValidQuad(q)) return;
      setCorners(work, sel, q);
    } else {
      const dx = (finger.x - drag.finger0.x) * factor;
      const dy = (finger.y - drag.finger0.y) * factor;
      const q = drag.start.map((p) => ({ x: p.x + dx, y: p.y + dy })) as unknown as NormQuad;
      if (!q.every(inRange)) return;
      setCorners(work, sel, q);
    }
    dragMoved = true;
    schedulePreview();
    scheduleRender();
  });

  function endPointer(e: PointerEvent): void {
    if (!pointers.has(e.pointerId)) return;
    const at = pointers.get(e.pointerId)!;
    pointers.delete(e.pointerId);
    if (pinch) {
      if (pointers.size < 2) pinch = null;
      return;
    }
    if (drag) {
      const was = drag;
      drag = null;
      if (dragMoved) {
        commit(dragBefore);
        renderPanel();
      } else if (was.kind === 'body') {
        tapStart = at; // tocar sin mover = elegir
      }
      scheduleRender();
      if (!tapStart) return;
    }
    if (!tapStart || !work || e.type === 'pointercancel') {
      tapStart = null;
      return;
    }
    const moved = Math.hypot(at.x - tapStart.x, at.y - tapStart.y);
    tapStart = null;
    if (moved > 12) return;
    const p = fromPx(at.x, at.y);
    if (drawing) {
      if (drawing.points.length >= MAX_OUTLINE_POINTS || !inRange(p)) return;
      drawing.points.push(p);
      renderAll();
      return;
    }
    const order: LayerSel[] = [
      ...(work.cuts ?? []).map((_, index) => ({ kind: 'recorte' as const, index })).reverse(),
      ...work.faces.map((_, index) => ({ kind: 'capa' as const, index })).reverse(),
      { kind: 'pared', index: 0 },
    ];
    const hit = order.find((s) => !sameSel(s, sel) && inside(p, polygonOf(work!, s)));
    if (hit) {
      adding = null;
      select(hit);
    }
  }
  stage.addEventListener('pointerup', endPointer);
  stage.addEventListener('pointercancel', endPointer);

  // ─── Botones ──────────────────────────────────────────────────────────────
  function open(): void {
    if (!calib) return;
    isOpen = true;
    view.hidden = false;
    document.body.classList.add('is-mapping');
    work = layoutOf(calib);
    montaje = calib.montaje;
    undo = [];
    redo = [];
    sel = { kind: 'pared', index: 0 };
    curve = false;
    coarse = null;
    drawing = null;
    adding = null;
    zoom = { s: 1, tx: 0, ty: 0 };
    fitStage();
    sendSel();
    renderAll();
    $<HTMLButtonElement>('map-done').focus();
  }
  function close(): void {
    if (!isOpen) return;
    isOpen = false;
    drag = null;
    pinch = null;
    pointers.clear();
    view.hidden = true;
    document.body.classList.remove('is-mapping');
    socket.emit('calibration:preview', null);
    socket.emit('calibration:mapping', { on: false });
    $<HTMLButtonElement>('map-open').focus();
  }

  $('map-open').addEventListener('click', open);
  $('map-done').addEventListener('click', close);
  $('map-undo').addEventListener('click', () => restore(undo, redo));
  $('map-redo').addEventListener('click', () => restore(redo, undo));
  $('map-fine').addEventListener('click', () => {
    fine = !fine;
    renderPanel();
  });
  $('map-magnet').addEventListener('click', () => {
    magnet = !magnet;
    renderPanel();
  });
  $('map-fit').addEventListener('click', () => {
    zoom = { s: 1, tx: 0, ty: 0 };
    renderStage();
  });
  const toggleAdd = (kind: 'capa' | 'recorte') => {
    adding = adding === kind ? null : kind;
    renderAll();
  };
  $('map-add-layer').addEventListener('click', () => toggleAdd('capa'));
  $('map-add-cut').addEventListener('click', () => toggleAdd('recorte'));
  $('map-add-object').addEventListener('click', () => {
    adding = null;
    drawing = { target: { kind: 'nuevo-objeto' }, forma: 'libre', points: [] };
    renderAll();
  });
  $('map-draw-close').addEventListener('click', finishDrawing);
  $('map-draw-back').addEventListener('click', () => {
    drawing?.points.pop();
    renderAll();
  });
  $('map-draw-cancel').addEventListener('click', () => {
    drawing = null;
    renderAll();
  });
  $('map-curve').addEventListener('click', () => {
    curve = !curve;
    coarse = curve && work ? coarseFromMesh(work.mesh) : null;
    activeHandle = -1;
    renderAll();
  });
  $('map-flatten').addEventListener('click', () =>
    confirmSheet('¿Enderezar la pared?', 'Se quita la curva y la imagen vuelve a ser plana entre sus 4 esquinas.', 'Enderezar', () => {
      coarse = curve ? coarseFromMesh(null) : null;
      change((l) => {
        l.mesh = null;
      });
    }),
  );
  $<HTMLInputElement>('map-name').addEventListener('change', (e) => {
    if (!work || sel.kind !== 'capa') return;
    const input = e.target as HTMLInputElement;
    const name = input.value.trim().slice(0, 24);
    const i = sel.index;
    if (!name || work.faces.some((f, j) => j !== i && f.name === name)) {
      input.value = work.faces[i]?.name ?? '';
      return hint(name ? 'Ya hay una capa con ese nombre.' : 'La capa necesita un nombre.', true);
    }
    change((l) => {
      if (l.faces[i]) l.faces[i]!.name = name;
    });
  });
  $<HTMLSelectElement>('map-shape').addEventListener('change', (e) => setShape((e.target as HTMLSelectElement).value as LayerShape));
  $<HTMLSelectElement>('map-content').addEventListener('change', (e) => {
    if (!work || sel.kind !== 'capa') return;
    const c = (e.target as HTMLSelectElement).value as LayerContent;
    const i = sel.index;
    if (c === 'arte' && !arts.length) {
      renderPanel();
      return hint('Todavía no hay artes. Crea uno en el Estudio (más abajo en el panel).', true);
    }
    change((l) => {
      const f = l.faces[i];
      if (!f) return;
      if (c === 'auto') delete f.contenido;
      else f.contenido = c;
      if (c === 'arte') f.arte = arts.some((a) => a.id === f.arte) ? f.arte : arts[0]!.id;
      else delete f.arte;
    });
  });
  $<HTMLSelectElement>('map-art').addEventListener('change', (e) => {
    if (!work || sel.kind !== 'capa') return;
    const id = (e.target as HTMLSelectElement).value;
    const i = sel.index;
    change((l) => {
      if (l.faces[i]) l.faces[i]!.arte = id;
    });
  });
  $('map-delete').addEventListener('click', () => {
    if (!work || sel.kind === 'pared') return;
    const s = sel;
    const what = nameOf(s);
    confirmSheet(`¿Borrar ${what}?`, 'Se puede recuperar con Deshacer mientras sigas en Mapear.', 'Borrar', () =>
      change((l) => {
        if (s.kind === 'capa') l.faces.splice(s.index, 1);
        else l.cuts?.splice(s.index, 1);
        sel = { kind: 'pared', index: 0 };
      }),
    );
  });

  // Exportar e importar (un JSON por montaje).
  $('map-export').addEventListener('click', () => {
    if (!work || !calib) return;
    const name = calib.montajes.find((m) => m.id === calib!.montaje)?.name ?? 'Montaje';
    const data = exportLayout(calib.venue, name, work);
    const slug = (s: string) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase() || 'montaje';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = `raster-${slug(calib.venue)}-${slug(name)}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    hint(`Exportado: ${a.download}`);
  });
  $<HTMLInputElement>('map-import').addEventListener('change', async (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !calib) return;
    if (file.size > 512 * 1024) return hint('Ese archivo es muy grande para ser un montaje.', true);
    const r = importLayout(await file.text());
    if (typeof r === 'string') return hint(r, true);
    if (calib.montajes.length >= 12) return hint('Ya hay 12 montajes en este lugar. Borra uno para importar.', true);
    pendingImport = { from: calib.montaje, layout: r.layout, nombre: r.nombre };
    socket.emit('calibration:montaje', { action: 'new', name: r.nombre });
    hint('Importando…');
  });

  window.addEventListener('resize', () => {
    if (!isOpen) return;
    fitStage();
    renderStage();
  });

  socket.on('studio:state', (s) => {
    arts = s.arts.map((a) => ({ id: a.id, name: a.name }));
    if (isOpen && !drag) renderPanel();
  });

  return {
    setCalibration(state) {
      const prevAspect = calib?.aspecto;
      calib = state;
      // Un montaje importado: el servidor ya creó el montaje nuevo; ahora va su dibujo.
      if (pendingImport && state.montaje !== pendingImport.from) {
        const { layout, nombre } = pendingImport;
        pendingImport = null;
        socket.emit('calibration:layout', layout);
        hint(`Importado como montaje "${nombre}". Si algo del archivo no servía, ese montaje queda vacío.`);
      }
      if (!isOpen || drag) return;
      if (state.montaje !== montaje) {
        // Otro montaje: su historial no sirve aquí.
        montaje = state.montaje;
        undo = [];
        redo = [];
        sel = { kind: 'pared', index: 0 };
        curve = false;
        coarse = null;
        drawing = null;
        sendSel();
      }
      work = layoutOf(state);
      sel = validSel(sel);
      if (state.aspecto !== prevAspect) fitStage();
      renderStage();
      renderPanel();
    },
  };
}
