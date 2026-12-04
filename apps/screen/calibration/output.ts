// Capa de salida (Etapas 3a y 3b, D-004 y D-021): todo lo que se proyecta pasa por aquí.
// El contenido (sala, juegos) se dibuja en un escenario fijo de 1920×1080 y esta capa
// lo deforma para que calce en la pared: las 4 esquinas → homografía → matrix3d.
//
// Además de la pared puede haber caras (frente y costado de una caja, una barra…), cada una
// con sus 4 esquinas. El contenido normal no se dibuja en ellas (quedan en negro); los juegos
// de volumen (TRAZO) dibujan un lienzo por cara con `planeQuads()`.
//
// Sin calibrar, el escenario se ajusta a la ventana (con bandas negras si hace falta).
// En modo calibrar se ven las manijas de cada superficie para arrastrarlas, y el patrón de prueba.
// Para practicar sin proyector (D-006): soltar una foto de una pared sobre la ventana.

import {
  cssMatrix3d,
  isValidQuad,
  type CalibrationFace,
  type CalibrationState,
  type NormPoint,
  type NormQuad,
  type Quad,
} from '@raster/shared';

const W = 1920;
const H = 1080;
const CORNER_NAMES = ['arriba a la izquierda', 'arriba a la derecha', 'abajo a la derecha', 'abajo a la izquierda'];
/** Máximo de caras extra (igual que el servidor). */
const MAX_FACES = 6;
/** Distancia (px de la ventana) a la que una esquina se pega a la de otra superficie. */
const SNAP = 14;

export interface OutputCallbacks {
  /** Las esquinas de la pared cambiaron desde esta pantalla (mouse o teclado). */
  onCorners(corners: NormQuad): void;
  /** Las caras extra cambiaron desde esta pantalla (agregar, mover, quitar). */
  onFaces(faces: CalibrationFace[]): void;
  onEdit(on: boolean): void;
  onReset(): void;
  /** Las máscaras cambiaron desde esta pantalla. */
  onMasks(masks: NormPoint[][]): void;
  /** El escenario cambió de tamaño en la ventana (para dibujar a la resolución real). */
  onScale(scale: number): void;
}

export class OutputLayer {
  private state: CalibrationState = {
    venue: '',
    corners: null,
    pattern: false,
    editing: false,
    effects: true,
    masks: [],
    faces: [],
  };
  /** Máscara que se está dibujando (null = no se está dibujando). */
  private draft: NormPoint[] | null = null;
  private maskSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  /** Esquinas de todas las superficies mientras se editan (0 = pared), antes de que el servidor las confirme. */
  private live: NormQuad[] | null = null;
  /** Superficie elegida (0 = pared, 1… = caras) y su esquina elegida. */
  private plane = 0;
  private selected = 0;
  private dragging = -1;
  /** Al empezar a arrastrar: dónde estaba el mouse y la esquina (se mueve por diferencia). */
  private dragFrom = { mx: 0, my: 0, x: 0, y: 0 };
  private lastSent = 0;
  private overlay = document.createElement('div');
  /** Manijas: 4 por superficie, en orden. */
  private handles: HTMLButtonElement[] = [];
  private outline = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  private help = document.createElement('div');
  private pattern: SVGSVGElement;
  /** Patrones de prueba de las caras (cada uno deformado con su homografía). */
  private facesHost = document.createElement('div');
  private facePatterns: SVGSVGElement[] = [];
  private photoUrl: string | null = null;
  /** Cómo estaba todo al entrar a calibrar: Esc sale sin guardar y vuelve a esto. */
  private before: Pick<CalibrationState, 'corners' | 'faces' | 'masks'> | null = null;
  scale = 1;

  constructor(
    private stage: HTMLElement,
    private cb: OutputCallbacks,
  ) {
    this.overlay.className = 'calib-overlay';
    this.overlay.hidden = true;
    this.outline.setAttribute('class', 'calib-outline');
    this.outline.setAttribute('aria-hidden', 'true');
    this.overlay.append(this.outline);
    this.help.className = 'calib-help';
    this.help.innerHTML =
      '<b>Calibrar</b> · arrastra las esquinas hasta los bordes de cada superficie<br>' +
      'Tab: siguiente esquina · Flechas: ajuste fino (Shift: ×10) · R: volver a cero · <b>Enter</b>: guardar · <b>Esc</b>: salir sin guardar<br>' +
      '<b>N</b>: nueva cara (caja, barra…) · <b>P</b>: siguiente superficie · <b>Supr</b>: quitar la cara · las esquinas cercanas se pegan<br>' +
      '<b>M</b>: dibujar una máscara (clic en cada punto, Enter la cierra, Retroceso borra un punto, Esc la deja) · Retroceso: quitar la última máscara<br>' +
      'Sin proyector: suelta aquí una foto para practicar · F: quitar la foto';
    // Máscaras: negro por encima de lo proyectado (Etapa 3b). Clic para agregar puntos.
    this.maskSvg.setAttribute('class', 'calib-masks');
    this.maskSvg.setAttribute('aria-hidden', 'true');
    document.body.append(this.maskSvg);
    this.overlay.addEventListener('pointerdown', (e) => {
      if (!this.draft || (e.target as HTMLElement).closest('.calib-handle')) return;
      this.draft.push({ x: e.clientX / window.innerWidth, y: e.clientY / window.innerHeight });
      this.renderMasks();
    });
    this.overlay.append(this.help);
    document.body.append(this.overlay);

    this.facesHost.className = 'calib-faces';
    this.facesHost.setAttribute('aria-hidden', 'true');
    document.body.append(this.facesHost);

    this.pattern = buildPattern('RASTER · patrón de prueba · la cuadrícula debe verse derecha');
    this.pattern.style.display = 'none';
    stage.append(this.pattern);

    window.addEventListener('pointermove', (e) => this.moveDrag(e));
    window.addEventListener('pointerup', () => this.endDrag());
    window.addEventListener('pointercancel', () => this.endDrag());
    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('resize', () => {
      this.apply();
      this.renderMasks();
    });
    this.setupPhotoDrop();
    this.syncPlanes();
    this.apply();
  }

  get editing(): boolean {
    return this.state.editing;
  }

  /** Caras extra tal como están ahora (con lo que se está arrastrando). */
  get faces(): CalibrationFace[] {
    return this.state.faces.map((f, i) => ({ name: f.name, corners: this.live?.[i + 1] ?? f.corners }));
  }

  setState(state: CalibrationState): void {
    if (state.editing && !this.state.editing) {
      this.before = structuredClone({ corners: state.corners, faces: state.faces ?? [], masks: state.masks });
    }
    if (!state.editing) this.before = null;
    this.state = { ...state, faces: state.faces ?? [] };
    if (this.dragging < 0) this.live = null; // si no estoy arrastrando, manda el servidor
    if (this.plane > this.state.faces.length) this.plane = this.state.faces.length;
    this.overlay.hidden = !state.editing;
    document.body.classList.toggle('is-calibrating', state.editing);
    this.pattern.style.display = state.pattern ? '' : 'none';
    if (!state.editing) this.setDraft(null);
    this.syncPlanes();
    this.apply();
    this.renderMasks();
  }

  /** Esquinas de la pared en píxeles de la ventana (calibradas o, si no, el ajuste por defecto). */
  private wallPx(): Quad {
    const c = this.live?.[0] ?? this.state.corners;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (c) return c.map((p) => ({ x: p.x * vw, y: p.y * vh })) as Quad;
    const s = Math.min(vw / W, vh / H);
    const x = (vw - W * s) / 2;
    const y = (vh - H * s) / 2;
    return [
      { x, y },
      { x: x + W * s, y },
      { x: x + W * s, y: y + H * s },
      { x, y: y + H * s },
    ];
  }

  /** Todas las superficies en píxeles de la ventana: 0 = pared, luego cada cara. */
  planeQuads(): Quad[] {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const toPx = (q: NormQuad) => q.map((p) => ({ x: p.x * vw, y: p.y * vh })) as Quad;
    return [this.wallPx(), ...this.faces.map((f) => toPx(f.corners))];
  }

  private toNorm(q: Quad): NormQuad {
    return q.map((p) => ({ x: p.x / window.innerWidth, y: p.y / window.innerHeight })) as NormQuad;
  }

  /** Crea o quita manijas y patrones cuando cambia la cantidad de caras. */
  private syncPlanes(): void {
    const planes = 1 + this.state.faces.length;
    while (this.handles.length < planes * 4) {
      const i = this.handles.length;
      const plane = Math.floor(i / 4);
      const corner = i % 4;
      const h = document.createElement('button');
      h.type = 'button';
      h.className = 'calib-handle';
      h.dataset.plane = String(plane);
      h.dataset.corner = String(corner);
      h.addEventListener('pointerdown', (e) => this.startDrag(e, plane, corner));
      this.handles.push(h);
      this.overlay.append(h);
    }
    while (this.handles.length > planes * 4) this.handles.pop()!.remove();
    this.handles.forEach((h, i) => {
      const plane = Math.floor(i / 4);
      const corner = i % 4;
      const name = plane === 0 ? 'Pared' : (this.state.faces[plane - 1]?.name ?? `Cara ${plane}`);
      h.textContent = plane === 0 ? String(corner + 1) : `${letter(plane)}${corner + 1}`;
      h.setAttribute('aria-label', plane === 0 ? `Esquina ${corner + 1}, ${CORNER_NAMES[corner]}` : `${name}, esquina ${corner + 1}, ${CORNER_NAMES[corner]}`);
      h.classList.toggle('is-face', plane > 0);
    });
    while (this.facePatterns.length < this.state.faces.length) {
      const svg = buildPattern('');
      svg.setAttribute('class', 'calib-face-pattern');
      this.facePatterns.push(svg);
      this.facesHost.append(svg);
    }
    while (this.facePatterns.length > this.state.faces.length) this.facePatterns.pop()!.remove();
    this.state.faces.forEach((f, i) => {
      const label = this.facePatterns[i]!.querySelector('.label');
      if (label) label.textContent = `${letter(i + 1)} · ${f.name}`;
    });
  }

  /** Aplica la deformación al escenario y a los patrones de las caras, y ubica las manijas. */
  apply(): void {
    const quads = this.planeQuads();
    const q = quads[0]!;
    const m = cssMatrix3d(W, H, q);
    if (m) this.stage.style.transform = m;
    // Escala aproximada (lado más largo / tamaño original), para dibujar nítido.
    const len = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(b.x - a.x, b.y - a.y);
    const scale = Math.max(len(q[0], q[1]) / W, len(q[3], q[2]) / W, len(q[0], q[3]) / H, len(q[1], q[2]) / H);
    if (Math.abs(scale - this.scale) > 0.01) {
      this.scale = scale;
      this.cb.onScale(scale);
    }
    this.facesHost.hidden = !this.state.pattern;
    this.facePatterns.forEach((svg, i) => {
      const fm = cssMatrix3d(W, H, quads[i + 1]!);
      if (fm) svg.style.transform = fm;
    });
    // Las manijas siempre se ven enteras, aunque la esquina esté en el borde de la ventana.
    const R = 26;
    const clamp = (v: number, max: number) => Math.min(Math.max(v, R), max - R);
    this.handles.forEach((h, i) => {
      const plane = Math.floor(i / 4);
      const p = quads[plane]?.[i % 4];
      if (!p) return;
      h.style.transform = `translate(${clamp(p.x, window.innerWidth)}px, ${clamp(p.y, window.innerHeight)}px)`;
      h.classList.toggle('is-selected', plane === this.plane && i % 4 === this.selected);
      h.classList.toggle('is-current', plane === this.plane);
    });
    this.renderOutline(quads);
  }

  /** Contorno y nombre de cada superficie al calibrar (la elegida, en rojo). */
  private renderOutline(quads: Quad[]): void {
    if (this.overlay.hidden) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    this.outline.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    this.outline.innerHTML = quads
      .map((q, i) => {
        const pts = q.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
        const cx = q.reduce((s, p) => s + p.x, 0) / 4;
        const cy = q.reduce((s, p) => s + p.y, 0) / 4;
        const name = i === 0 ? 'Pared' : `${letter(i)} · ${escapeXml(this.state.faces[i - 1]?.name ?? '')}`;
        const cls = i === this.plane ? 'plane is-current' : 'plane';
        return `<polygon class="${cls}" points="${pts}"/><text class="plane-name${i === this.plane ? ' is-current' : ''}" x="${cx.toFixed(1)}" y="${cy.toFixed(1)}">${name}</text>`;
      })
      .join('');
  }

  private startDrag(e: PointerEvent, plane: number, corner: number): void {
    e.preventDefault();
    this.plane = plane;
    this.selected = corner;
    this.dragging = corner;
    const quads = this.planeQuads();
    const p = quads[plane]![corner]!;
    this.dragFrom = { mx: e.clientX, my: e.clientY, x: p.x, y: p.y };
    this.live = quads.map((q) => this.toNorm(q));
  }

  private moveDrag(e: PointerEvent): void {
    if (this.dragging < 0 || !this.live) return;
    const { mx, my, x, y } = this.dragFrom;
    const p = this.snap({ x: x + e.clientX - mx, y: y + e.clientY - my });
    this.live[this.plane]![this.dragging] = { x: p.x / window.innerWidth, y: p.y / window.innerHeight };
    this.apply();
    this.send(false);
  }

  /** Pega el punto (px) a la esquina más cercana de otra superficie, si está a menos de SNAP. */
  private snap(p: { x: number; y: number }): { x: number; y: number } {
    let best: { x: number; y: number } | null = null;
    let bestD = SNAP;
    this.planeQuads().forEach((q, i) => {
      if (i === this.plane) return;
      for (const c of q) {
        const d = Math.hypot(c.x - p.x, c.y - p.y);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
    });
    return best ?? p;
  }

  private endDrag(): void {
    if (this.dragging < 0) return;
    this.dragging = -1;
    this.send(true);
  }

  /** Manda la superficie elegida al servidor (como mucho 20 veces por segundo mientras se arrastra). */
  private send(final: boolean): void {
    const now = performance.now();
    if (!final && now - this.lastSent < 50) return;
    this.lastSent = now;
    if (!this.live) return;
    const q = this.live[this.plane];
    if (!q || !isValidQuad(q)) return; // cruzada a medio arrastrar: se espera a que vuelva a ser válida
    if (this.plane === 0) this.cb.onCorners(q.map((p) => ({ ...p })) as NormQuad);
    else this.cb.onFaces(this.faces.map((f) => ({ name: f.name, corners: f.corners.map((p) => ({ ...p })) as NormQuad })));
  }

  /** Cara nueva en el centro (corrida un poco por cada cara que ya haya). */
  private addFace(): void {
    const n = this.state.faces.length;
    if (n >= MAX_FACES) return;
    const corners = defaultFace(n);
    const names = new Set(this.state.faces.map((f) => f.name));
    let k = n + 1;
    while (names.has(`Cara ${k}`)) k++;
    this.plane = n + 1;
    this.selected = 0;
    this.cb.onFaces([...this.faces, { name: `Cara ${k}`, corners }]);
  }

  private removeFace(): void {
    if (this.plane === 0) return;
    const faces = this.faces.filter((_, i) => i !== this.plane - 1);
    this.plane = Math.min(this.plane, faces.length);
    this.live = null;
    this.cb.onFaces(faces);
  }

  private onKey(e: KeyboardEvent): void {
    if (e.code === 'KeyC' && !this.state.editing) {
      this.cb.onEdit(true);
      return;
    }
    if (!this.state.editing) return;
    // Dibujando una máscara: Enter la cierra, Retroceso borra el último punto, Esc cancela.
    if (this.draft) {
      if (e.code === 'Enter') {
        e.preventDefault();
        if (this.draft.length >= 3) this.cb.onMasks([...this.state.masks, this.draft]);
        this.setDraft(null);
      } else if (e.code === 'Backspace') {
        e.preventDefault();
        this.draft.pop();
        this.renderMasks();
      } else if (e.code === 'Escape') {
        this.setDraft(null);
      }
      return;
    }
    if (e.code === 'KeyM') {
      this.setDraft([]);
      return;
    }
    if (e.code === 'KeyN') {
      this.addFace();
      return;
    }
    if (e.code === 'KeyP') {
      this.plane = (this.plane + (e.shiftKey ? this.state.faces.length : 1)) % (this.state.faces.length + 1);
      this.selected = 0;
      this.apply();
      return;
    }
    if (e.code === 'Delete') {
      e.preventDefault();
      this.removeFace();
      return;
    }
    if (e.code === 'Backspace' && this.state.masks.length) {
      e.preventDefault();
      this.cb.onMasks(this.state.masks.slice(0, -1));
      return;
    }
    if (e.code === 'Tab') {
      e.preventDefault();
      this.selected = (this.selected + (e.shiftKey ? 3 : 1)) % 4;
      this.apply();
    } else if (e.code.startsWith('Digit') && +e.key >= 1 && +e.key <= 4) {
      this.selected = +e.key - 1;
      this.apply();
    } else if (e.code.startsWith('Arrow')) {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      const quads = this.planeQuads();
      const p = quads[this.plane]![this.selected]!;
      if (e.code === 'ArrowLeft') p.x -= step;
      if (e.code === 'ArrowRight') p.x += step;
      if (e.code === 'ArrowUp') p.y -= step;
      if (e.code === 'ArrowDown') p.y += step;
      this.live = quads.map((q) => this.toNorm(q));
      this.apply();
      this.lastSent = 0;
      this.send(true);
    } else if (e.code === 'KeyR') {
      this.live = null;
      if (this.plane === 0) this.cb.onReset();
      else {
        // En una cara, R la vuelve al centro (la pared y las demás quedan como están).
        const faces = this.faces;
        faces[this.plane - 1]!.corners = defaultFace(this.plane - 1);
        this.cb.onFaces(faces);
      }
    } else if (e.code === 'Escape') {
      e.preventDefault();
      this.discard();
    } else if (e.code === 'Enter' || e.code === 'KeyC') {
      e.preventDefault();
      this.cb.onEdit(false);
    } else if (e.code === 'KeyF') {
      this.setPhoto(null);
    }
  }

  /** Esc: deja la pared, las caras y las máscaras como estaban al entrar, y sale. */
  private discard(): void {
    const b = this.before;
    if (b) {
      this.live = null;
      if (b.corners) this.cb.onCorners(b.corners);
      else this.cb.onReset(); // el reinicio también quita las caras; se ponen abajo
      this.cb.onFaces(b.faces);
      this.cb.onMasks(b.masks);
    }
    this.cb.onEdit(false);
  }

  private setDraft(draft: NormPoint[] | null): void {
    this.draft = draft;
    this.overlay.classList.toggle('is-drawing', !!draft);
    this.renderMasks();
  }

  /**
   * Dibuja las máscaras guardadas (negras) y, al calibrar, su contorno y la que se está dibujando.
   * Las caras también van en negro mientras no haya un juego de volumen (D-021): así la pared no se
   * ve encima de la caja.
   */
  private renderMasks(): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    this.maskSvg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    const pts = (poly: NormPoint[]) => poly.map((p) => `${(p.x * vw).toFixed(1)},${(p.y * vh).toFixed(1)}`).join(' ');
    const parts: string[] = [];
    if (!this.state.pattern) for (const f of this.faces) parts.push(`<polygon class="face-fill" points="${pts(f.corners)}"/>`);
    for (const m of this.state.masks) parts.push(`<polygon class="mask${this.state.editing ? ' is-editing' : ''}" points="${pts(m)}"/>`);
    if (this.draft) {
      parts.push(`<polyline class="mask-draft" points="${pts(this.draft)}"/>`);
      for (const p of this.draft) parts.push(`<circle class="mask-dot" cx="${p.x * vw}" cy="${p.y * vh}" r="7"/>`);
    }
    this.maskSvg.innerHTML = parts.join('');
  }

  /** Modo foto: soltar una imagen sobre la ventana la pone de fondo; lo proyectado se suma como luz. */
  private setupPhotoDrop(): void {
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      const file = [...(e.dataTransfer?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (file) this.setPhoto(URL.createObjectURL(file));
    });
  }

  private setPhoto(url: string | null): void {
    if (this.photoUrl) URL.revokeObjectURL(this.photoUrl);
    this.photoUrl = url;
    document.body.classList.toggle('has-photo', !!url);
    document.body.style.backgroundImage = url ? `url("${url}")` : '';
  }
}

/** Dónde aparece una cara nueva: en el centro, corrida un poco por cada cara que ya haya. */
function defaultFace(n: number): NormQuad {
  const x0 = 0.35 + 0.04 * n;
  const y0 = 0.3 + 0.04 * n;
  return [
    { x: x0, y: y0 },
    { x: x0 + 0.3, y: y0 },
    { x: x0 + 0.3, y: y0 + 0.4 },
    { x: x0, y: y0 + 0.4 },
  ];
}

/** Letra de cada cara (A, B, C…): la pared no lleva. */
function letter(plane: number): string {
  return String.fromCharCode(64 + plane);
}

function escapeXml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

/** Patrón de prueba: cuadrícula, centro, colores, zona segura (5 %) y números de esquina. */
function buildPattern(title: string): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'calib-pattern');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const parts: string[] = [];
  for (let x = 0; x <= W; x += 120) parts.push(`<line x1="${x}" y1="0" x2="${x}" y2="${H}" class="g${x % 480 === 0 ? ' g-strong' : ''}"/>`);
  for (let y = 0; y <= H; y += 120) parts.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}" class="g${y % 480 === 0 ? ' g-strong' : ''}"/>`);
  parts.push(`<rect x="2" y="2" width="${W - 4}" height="${H - 4}" class="edge"/>`);
  parts.push(`<rect x="${W * 0.05}" y="${H * 0.05}" width="${W * 0.9}" height="${H * 0.9}" class="safe"/>`);
  parts.push(`<line x1="${W / 2}" y1="${H / 2 - 80}" x2="${W / 2}" y2="${H / 2 + 80}" class="cross"/>`);
  parts.push(`<line x1="${W / 2 - 80}" y1="${H / 2}" x2="${W / 2 + 80}" y2="${H / 2}" class="cross"/>`);
  parts.push(`<circle cx="${W / 2}" cy="${H / 2}" r="300" class="circle"/>`);
  parts.push(`<circle cx="${W / 2}" cy="${H / 2}" r="60" class="circle"/>`);
  const colors = ['--raster-red', '--raster-green', '--raster-blue', '--raster-white', '--raster-amber', '--raster-magenta'];
  colors.forEach((c, i) => parts.push(`<rect x="${W / 2 - 330 + i * 110}" y="${H - 220}" width="100" height="70" style="fill:var(${c})"/>`));
  parts.push(`<text x="${W / 2}" y="${H * 0.05 + 70}" class="label">${escapeXml(title)}</text>`);
  [
    [70, 90],
    [W - 70, 90],
    [W - 70, H - 50],
    [70, H - 50],
  ].forEach(([x, y], i) => parts.push(`<text x="${x}" y="${y}" class="corner">${i + 1}</text>`));
  svg.innerHTML = parts.join('');
  return svg;
}
