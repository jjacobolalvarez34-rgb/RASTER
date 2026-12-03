// Capa de salida (Etapa 3a, D-004): todo lo que se proyecta pasa por aquí.
// El contenido (sala, juegos) se dibuja en un escenario fijo de 1920×1080 y esta capa
// lo deforma para que calce en la pared: las 4 esquinas → homografía → matrix3d.
//
// Sin calibrar, el escenario se ajusta a la ventana (con bandas negras si hace falta).
// En modo calibrar se ven 4 manijas para arrastrar con el mouse, y el patrón de prueba.
// Para practicar sin proyector (D-006): soltar una foto de una pared sobre la ventana.

import { cssMatrix3d, type CalibrationState, type NormPoint, type NormQuad, type Quad } from '@raster/shared';

const W = 1920;
const H = 1080;
const LABELS = ['1', '2', '3', '4'];
const CORNER_NAMES = ['arriba a la izquierda', 'arriba a la derecha', 'abajo a la derecha', 'abajo a la izquierda'];

export interface OutputCallbacks {
  /** Las esquinas cambiaron desde esta pantalla (mouse o teclado). */
  onCorners(corners: NormQuad): void;
  onEdit(on: boolean): void;
  onReset(): void;
  /** Las máscaras cambiaron desde esta pantalla. */
  onMasks(masks: NormPoint[][]): void;
  /** El escenario cambió de tamaño en la ventana (para dibujar a la resolución real). */
  onScale(scale: number): void;
}

export class OutputLayer {
  private state: CalibrationState = { venue: '', corners: null, pattern: false, editing: false, effects: true, masks: [] };
  /** Máscara que se está dibujando (null = no se está dibujando). */
  private draft: NormPoint[] | null = null;
  private maskSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  /** Esquinas mientras se arrastran (antes de que el servidor las confirme). */
  private live: NormQuad | null = null;
  private selected = 0;
  private dragging = -1;
  /** Al empezar a arrastrar: dónde estaba el mouse y la esquina (se mueve por diferencia). */
  private dragFrom = { mx: 0, my: 0, x: 0, y: 0 };
  private lastSent = 0;
  private overlay = document.createElement('div');
  private handles: HTMLElement[] = [];
  private help = document.createElement('div');
  private pattern: SVGSVGElement;
  private photoUrl: string | null = null;
  scale = 1;

  constructor(
    private stage: HTMLElement,
    private cb: OutputCallbacks,
  ) {
    this.overlay.className = 'calib-overlay';
    this.overlay.hidden = true;
    for (let i = 0; i < 4; i++) {
      const h = document.createElement('button');
      h.type = 'button';
      h.className = 'calib-handle';
      h.textContent = LABELS[i]!;
      h.setAttribute('aria-label', `Esquina ${i + 1}, ${CORNER_NAMES[i]}`);
      h.addEventListener('pointerdown', (e) => this.startDrag(e, i));
      this.handles.push(h);
      this.overlay.append(h);
    }
    this.help.className = 'calib-help';
    this.help.innerHTML =
      '<b>Calibrar</b> · arrastra las 4 esquinas hasta los bordes de la pared<br>' +
      'Tab: siguiente esquina · Flechas: ajuste fino (Shift: ×10) · R: volver a cero · Enter: listo<br>' +
      '<b>M</b>: dibujar una máscara (clic en cada punto, Enter la cierra, Retroceso borra, Esc cancela)<br>' +
      'Sin proyector: suelta aquí una foto de una pared para practicar · F: quitar la foto';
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

    this.pattern = buildPattern();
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
    this.apply();
  }

  get editing(): boolean {
    return this.state.editing;
  }

  setState(state: CalibrationState): void {
    this.state = state;
    if (this.dragging < 0) this.live = null; // si no estoy arrastrando, manda el servidor
    this.overlay.hidden = !state.editing;
    document.body.classList.toggle('is-calibrating', state.editing);
    this.pattern.style.display = state.pattern ? '' : 'none';
    if (!state.editing) this.setDraft(null);
    this.apply();
    this.renderMasks();
  }

  /** Esquinas actuales en píxeles de la ventana (calibradas o, si no, el ajuste por defecto). */
  private cornersPx(): Quad {
    const c = this.live ?? this.state.corners;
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

  private toNorm(q: Quad): NormQuad {
    return q.map((p) => ({ x: p.x / window.innerWidth, y: p.y / window.innerHeight })) as NormQuad;
  }

  /** Aplica la deformación al escenario y ubica las manijas. */
  apply(): void {
    const q = this.cornersPx();
    const m = cssMatrix3d(W, H, q);
    if (m) this.stage.style.transform = m;
    // Escala aproximada (lado más largo / tamaño original), para dibujar nítido.
    const len = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(b.x - a.x, b.y - a.y);
    const scale = Math.max(len(q[0], q[1]) / W, len(q[3], q[2]) / W, len(q[0], q[3]) / H, len(q[1], q[2]) / H);
    if (Math.abs(scale - this.scale) > 0.01) {
      this.scale = scale;
      this.cb.onScale(scale);
    }
    // Las manijas siempre se ven enteras, aunque la esquina esté en el borde de la ventana.
    const R = 26;
    const clamp = (v: number, max: number) => Math.min(Math.max(v, R), max - R);
    q.forEach((p, i) => {
      const h = this.handles[i]!;
      h.style.transform = `translate(${clamp(p.x, window.innerWidth)}px, ${clamp(p.y, window.innerHeight)}px)`;
      h.classList.toggle('is-selected', i === this.selected);
    });
  }

  private startDrag(e: PointerEvent, i: number): void {
    e.preventDefault();
    this.selected = i;
    this.dragging = i;
    const q = this.cornersPx();
    this.dragFrom = { mx: e.clientX, my: e.clientY, x: q[i]!.x, y: q[i]!.y };
    this.live = this.toNorm(q);
  }

  private moveDrag(e: PointerEvent): void {
    if (this.dragging < 0 || !this.live) return;
    const { mx, my, x, y } = this.dragFrom;
    this.live[this.dragging] = {
      x: (x + e.clientX - mx) / window.innerWidth,
      y: (y + e.clientY - my) / window.innerHeight,
    };
    this.apply();
    this.send(false);
  }

  private endDrag(): void {
    if (this.dragging < 0) return;
    this.dragging = -1;
    this.send(true);
  }

  /** Manda las esquinas al servidor (como mucho 20 veces por segundo mientras se arrastra). */
  private send(final: boolean): void {
    const now = performance.now();
    if (!final && now - this.lastSent < 50) return;
    this.lastSent = now;
    if (this.live) this.cb.onCorners(this.live.map((p) => ({ ...p })) as NormQuad);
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
      const q = this.cornersPx();
      const p = q[this.selected]!;
      if (e.code === 'ArrowLeft') p.x -= step;
      if (e.code === 'ArrowRight') p.x += step;
      if (e.code === 'ArrowUp') p.y -= step;
      if (e.code === 'ArrowDown') p.y += step;
      this.live = this.toNorm(q);
      this.apply();
      this.lastSent = 0;
      this.send(true);
    } else if (e.code === 'KeyR') {
      this.live = null;
      this.cb.onReset();
    } else if (e.code === 'Enter' || e.code === 'Escape' || e.code === 'KeyC') {
      e.preventDefault();
      this.cb.onEdit(false);
    } else if (e.code === 'KeyF') {
      this.setPhoto(null);
    }
  }

  private setDraft(draft: NormPoint[] | null): void {
    this.draft = draft;
    this.overlay.classList.toggle('is-drawing', !!draft);
    this.renderMasks();
  }

  /** Dibuja las máscaras guardadas (negras) y, al calibrar, su contorno y la que se está dibujando. */
  private renderMasks(): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    this.maskSvg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    const pts = (poly: NormPoint[]) => poly.map((p) => `${(p.x * vw).toFixed(1)},${(p.y * vh).toFixed(1)}`).join(' ');
    const parts = this.state.masks.map((m) => `<polygon class="mask${this.state.editing ? ' is-editing' : ''}" points="${pts(m)}"/>`);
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

/** Patrón de prueba: cuadrícula, centro, colores, zona segura (5 %) y números de esquina. */
function buildPattern(): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'calib-pattern');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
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
  parts.push(`<text x="${W / 2}" y="${H * 0.05 + 70}" class="label">RASTER · patrón de prueba · la cuadrícula debe verse derecha</text>`);
  [
    [70, 90],
    [W - 70, 90],
    [W - 70, H - 50],
    [70, H - 50],
  ].forEach(([x, y], i) => parts.push(`<text x="${x}" y="${y}" class="corner">${i + 1}</text>`));
  svg.innerHTML = parts.join('');
  return svg;
}
