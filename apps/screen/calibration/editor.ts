// Editor de superficies (D-029): se ve sobre la pared mientras se calibra.
//
// Tres tipos de cosas en un montaje:
//   - Pantallas: la pared y las caras (4 esquinas cada una). Ahí se dibuja.
//   - Objetos: lo real que hay en la pared (repisas, cuadros…), como rectángulo, óvalo o forma
//     libre, con un papel para los juegos (plataforma, muro, peligro, rebote, decorativo, D-023)
//     y qué son (cuadro, repisa, globo…: el mapa del espacio, D-033).
//   - Tapar: zonas en negro (un televisor, una ventana).
//
// Como en los editores de hoy (Photoshop, Figma): barra de herramientas arriba, capas a la
// izquierda, una sola línea de ayuda abajo; modo "puntos" (cada punto por separado) o
// "transformar" (una caja con manijas para mover, escalar y girar la forma entera);
// deshacer y rehacer; Guardar o Salir sin guardar.
//
// Se maneja con mouse o dedo, con teclado y con mando (el mando mueve un cursor: A agarra,
// la cruz o el stick mueven; ver PAD_HELP). Todo pasa por las mismas funciones down/move/up.
//
// Lo que cambia se manda al servidor al momento (y se guarda): así se ve en la pared y en el
// panel. "Salir sin guardar" vuelve todo a como estaba al entrar.

import {
  applyHomography,
  clampMeshPoint,
  ellipsePoints,
  faceOrientation,
  flatMesh,
  homography,
  isValidQuad,
  MESH_N,
  meshForward,
  OBJECT_CLASS_NAME,
  OBJECT_CLASSES,
  objectClass,
  OBJECT_ROLE_NAME,
  rectQuad,
  OBJECT_ROLES,
  scaleFromPaper,
  MAX_SOLIDS,
  solidInUse,
  type CalibrationLayout,
  type CalibrationSolid,
  type CalibrationObject,
  type CalibrationState,
  type MontajeAction,
  type NormPoint,
  type NormQuad,
  type ObjectClass,
  type ObjectRole,
  type Orientation,
  type Point,
} from '@raster/shared';
import type { PadButton } from '../input/pads.ts';
import { Object3DTool } from './object3d.ts';
import { escapeXml, letter, type OutputLayer } from './output.ts';

const CORNER_NAMES = ['arriba a la izquierda', 'arriba a la derecha', 'abajo a la derecha', 'abajo a la izquierda'];
const MAX_FACES = 6;
const MAX_OBJECTS = 24;
const MAX_MASKS = 16;
const MAX_POINTS = 32;
/** Distancia (px) a la que un punto se pega al de otra superficie. */
const SNAP = 14;
/** Radio (px) para agarrar un punto. */
const GRAB = 24;
/** Zona muerta del stick (el stick mueve el cursor; la cruz, el punto de a 1 px). */
const STICK_DEAD = 0.25;
/** Cuánto se ve la mira después de soltar o de un ajuste fino (ms). */
const GUIDE_MS = 1500;

/** Íconos de la barra (trazo simple, se leen de lejos). */
const ICON: Record<string, string> = {
  mover: '<path d="M5 3l11 7-5 1.5L8.5 17z"/>',
  pantalla: '<path d="M3 5l13-2 1 13-14 1z"/>',
  'objeto-3d': '<path d="M3 7l7-4 7 4v7l-7 4-7-4z"/><path d="M3 7l7 4 7-4M10 11v7"/>',
  'objeto-rect': '<rect x="3" y="6" width="14" height="8" class="f"/>',
  'objeto-libre': '<path d="M4 15l2-9 7-3 4 7-5 6z" class="f"/>',
  'objeto-ovalo': '<ellipse cx="10" cy="10" rx="7" ry="5.5" class="f"/>',
  'tapar-rect': '<rect x="3" y="5" width="14" height="10"/><path d="M3 11l6-6M7 15l10-10M13 15l4-4"/>',
  'tapar-libre': '<path d="M4 15l2-9 7-3 4 7-5 6z" stroke-dasharray="3 2"/>',
};
const icon = (id: string) => `<svg viewBox="0 0 20 20" aria-hidden="true">${ICON[id] ?? ''}</svg>`;

type Kind = 'pared' | 'malla' | 'cara' | 'objeto' | 'tapar';
interface Ref {
  kind: Kind;
  i: number;
}

/** Una esquina de algo (para mover juntas las que comparten punto). */
interface Corner {
  ref: Ref;
  idx: number;
}

/** Dos esquinas a menos de esto (px) son la misma esquina de un objeto (las caras de una caja). */
const SAME_CORNER = 1.5;
type Tool = 'mover' | 'objeto-rect' | 'objeto-ovalo' | 'objeto-libre' | 'tapar-rect' | 'tapar-libre';
/** Lo que se elige en la barra: una herramienta, o una acción que abre algo (cara nueva, objeto 3D). */
type PickId = Tool | 'pantalla' | 'objeto-3d';
type BoxTool = 'objeto-rect' | 'objeto-ovalo' | 'tapar-rect';
type Mode = 'puntos' | 'transformar';

const TOOLS: { id: PickId; label: string; key: string; title: string }[] = [
  { id: 'mover', label: 'Mover', key: 'V', title: 'Elegir y mover puntos o formas' },
  { id: 'pantalla', label: '+ Pantalla', key: 'N', title: 'Nueva cara: el frente o el costado de una caja, una barra…' },
  { id: 'objeto-rect', label: '+ Objeto', key: 'O', title: 'Objeto real (repisa, cuadro…) como rectángulo: arrastra' },
  { id: 'objeto-ovalo', label: '+ Óvalo', key: 'E', title: 'Objeto redondo (globo, reloj, plato): arrastra la caja que lo rodea' },
  { id: 'objeto-libre', label: '+ Objeto libre', key: 'L', title: 'Objeto con forma libre: clic en cada punto, Enter lo cierra' },
  { id: 'tapar-rect', label: '+ Tapar', key: 'B', title: 'Zona en negro (televisor, ventana) como rectángulo: arrastra' },
  { id: 'tapar-libre', label: '+ Tapar libre', key: 'M', title: 'Zona en negro con forma libre: clic en cada punto, Enter la cierra' },
  { id: 'objeto-3d', label: '+ Objeto 3D', key: 'D', title: 'Caja real medida (cm): marca sus esquinas y se crean solas las caras que se ven' },
];

const ROLE_COLOR: Record<ObjectRole, string> = {
  plataforma: 'var(--raster-green)',
  muro: 'var(--raster-blue-text)',
  peligro: 'var(--raster-red)',
  rebote: 'var(--raster-amber)',
  decorativo: 'var(--raster-magenta)',
};

export interface EditorCallbacks {
  onEdit(on: boolean): void;
  /** Todo el montaje (se manda al servidor). */
  onLayout(layout: CalibrationLayout): void;
  onMontaje(req: MontajeAction): void;
  onPattern(on: boolean): void;
}

type Drag =
  | { type: 'point'; ref: Ref; idx: number; dx: number; dy: number; links: Corner[] }
  | { type: 'move'; ref: Ref; from: Point; orig: Point[] }
  | { type: 'scale'; ref: Ref; handle: number; box: Box; orig: Point[] }
  | { type: 'rotate'; ref: Ref; center: Point; start: number; orig: Point[] }
  | { type: 'rect'; tool: BoxTool; start: Point; now: Point };

interface Box {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const clone = <T>(v: T): T => structuredClone(v);
const sameRef = (a: Ref | null, b: Ref | null) => !!a && !!b && a.kind === b.kind && a.i === b.i;

export class CalibEditor {
  private L: CalibrationLayout = { corners: null, faces: [], masks: [], objects: [] };
  /** Lo último confirmado (para deshacer). */
  private committed: CalibrationLayout = clone(this.L);
  private undoStack: CalibrationLayout[] = [];
  private redoStack: CalibrationLayout[] = [];
  /** Cómo estaba todo al entrar a calibrar (Salir sin guardar). */
  private before: CalibrationLayout | null = null;
  private lastNudge = 0;
  private montajeAtStart = '';

  private sel: Ref = { kind: 'pared', i: 0 };
  private selPoint = 0;
  private tool: Tool = 'mover';
  private mode: Mode = 'puntos';
  private drag: Drag | null = null;
  /** Forma libre que se está dibujando (px de la ventana). */
  private draft: Point[] | null = null;
  private lastSent = 0;
  private panelsHidden = false;
  private renaming: Ref | null = null;
  private confirmDelete = false;

  private readonly overlay = document.createElement('div');
  private readonly svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  private readonly handlesHost = document.createElement('div');
  private readonly bar = document.createElement('div');
  private readonly layers = document.createElement('aside');
  private readonly hint = document.createElement('div');
  private readonly cursor = document.createElement('div');
  private handles: HTMLButtonElement[] = [];

  // Mando: cursor propio (el mouse del sistema no se puede mover desde la página).
  private padCursor: Point = { x: 0, y: 0 };
  private padOn = false;
  private padHeld = new Set<PadButton>();
  private padDown = false;
  private padRaf = 0;
  /** Repetición de la cruz mantenida (ajuste fino). */
  private dpadTimers = new Map<PadButton, number>();
  /** Menú circular de herramientas (Y del mando). */
  private radialOpen = false;
  private radialIdx = 0;
  private readonly radial = document.createElement('div');
  /** Asistente de la Etapa 7: caras de un objeto 3D medido. */
  private readonly obj3d = new Object3DTool({
    onCreate: (faces, solid) => this.addBoxFaces(faces, solid),
    onClose: () => this.editing && this.render(),
  });
  /** La mira (líneas por el punto elegido) se ve hasta este momento. */
  private guideUntil = 0;
  private guideTimer = 0;
  /** Superficie que parpadea en la pared al elegirla en la lista. */
  private blinkRef: Ref | null = null;
  private blinkTimer = 0;
  /** "¿Salir sin guardar?" ya se preguntó (la segunda vez sale). */
  private confirmDiscard = false;
  private confirmTimer = 0;

  constructor(
    private readonly output: OutputLayer,
    private readonly cb: EditorCallbacks,
  ) {
    this.overlay.className = 'calib-overlay';
    this.overlay.hidden = true;
    this.svg.setAttribute('class', 'calib-outline');
    this.svg.setAttribute('aria-hidden', 'true');
    this.handlesHost.className = 'ce-handles';
    this.bar.className = 'ce-bar';
    this.bar.setAttribute('role', 'toolbar');
    this.bar.setAttribute('aria-label', 'Herramientas de calibración');
    this.layers.className = 'ce-layers';
    this.layers.setAttribute('aria-label', 'Superficies');
    this.hint.className = 'ce-hint';
    this.hint.setAttribute('role', 'status');
    this.cursor.className = 'ce-cursor';
    this.cursor.hidden = true;
    this.radial.className = 'ce-radial';
    this.radial.hidden = true;
    this.radial.setAttribute('role', 'menu');
    this.radial.setAttribute('aria-label', 'Herramientas');
    this.overlay.append(this.svg, this.handlesHost, this.bar, this.layers, this.hint, this.radial, this.cursor);
    document.body.append(this.overlay);

    // Todo lo que se toca en la pared (no en las barras) pasa por down/move/up.
    this.overlay.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('.ce-bar, .ce-layers, .ce-radial')) return;
      e.preventDefault();
      this.overlay.setPointerCapture?.(e.pointerId);
      this.down({ x: e.clientX, y: e.clientY }, e.detail >= 2, e.altKey);
    });
    this.overlay.addEventListener('pointermove', (e) => {
      if (this.drag || this.draft) this.move({ x: e.clientX, y: e.clientY });
    });
    const up = (e: PointerEvent) => this.up({ x: e.clientX, y: e.clientY });
    this.overlay.addEventListener('pointerup', up);
    this.overlay.addEventListener('pointercancel', up);
    this.overlay.addEventListener('dblclick', (e) => {
      if ((e.target as HTMLElement).closest('.ce-bar, .ce-layers')) return;
      if (this.draft) this.closeDraft();
    });
    this.bar.addEventListener('click', (e) => this.onBarClick(e));
    this.radial.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
      if (!b) return;
      this.radialIdx = Number(b.dataset.i);
      this.closeRadial(true);
    });
    this.layers.addEventListener('click', (e) => this.onLayersClick(e));
    this.layers.addEventListener('dblclick', (e) => {
      const li = (e.target as HTMLElement).closest<HTMLElement>('[data-ref]');
      if (li) this.startRename(parseRef(li.dataset.ref!));
    });
    this.layers.addEventListener('change', (e) => this.onLayersChange(e));
    this.layers.addEventListener('keydown', (e) => this.onLayersKey(e));
    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('resize', () => this.render());
  }

  get editing(): boolean {
    return this.output.editing;
  }

  // ─── Estado del servidor ───

  /** Llega el estado guardado. Si no se está arrastrando ni dibujando, manda el servidor. */
  setState(state: CalibrationState): void {
    const wasEditing = !this.overlay.hidden;
    if (state.editing && !wasEditing) {
      this.before = { corners: clone(state.corners), faces: clone(state.faces), masks: clone(state.masks), objects: clone(state.objects ?? []), mesh: clone(state.mesh ?? null), escala: clone(state.escala ?? null), solids: clone(state.solids ?? []), cuts: clone(state.cuts ?? []) };
      this.montajeAtStart = state.montaje;
      this.undoStack = [];
      this.redoStack = [];
      this.tool = 'mover';
      this.mode = 'puntos';
      this.sel = { kind: 'pared', i: 0 };
      this.selPoint = 0;
      this.padCursor = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    }
    if (!state.editing) {
      this.obj3d.close();
      this.before = null;
      this.draft = null;
      this.drag = null;
      this.stopPadLoop();
      this.radialOpen = false;
      this.confirmDiscard = false;
      this.overlay.classList.remove('is-dragging');
      this.output.preview(null);
    }
    this.overlay.hidden = !state.editing;
    if (!this.drag) {
      const layout: CalibrationLayout = { corners: state.corners, faces: state.faces ?? [], masks: state.masks ?? [], objects: state.objects ?? [], mesh: state.mesh ?? null, escala: state.escala ?? null, solids: state.solids ?? [], cuts: state.cuts ?? [] };
      // Otro montaje elegido mientras se calibra: lo de antes ya no aplica a este.
      if (state.editing && wasEditing && state.montaje !== this.montajeAtStart) {
        this.montajeAtStart = state.montaje;
        this.before = clone(layout);
        this.undoStack = [];
        this.redoStack = [];
        this.sel = { kind: 'pared', i: 0 };
      }
      this.L = clone(layout);
      this.committed = clone(layout);
      if (!this.exists(this.sel)) this.sel = { kind: 'pared', i: 0 };
      // Lo que se ve es lo guardado (también si lo cambió el panel del operador).
      this.output.preview(null);
    }
    if (state.editing) this.render();
  }

  // ─── Datos ───

  private vw = () => window.innerWidth;
  private vh = () => window.innerHeight;
  private px = (p: NormPoint): Point => ({ x: p.x * this.vw(), y: p.y * this.vh() });
  private norm = (p: Point): NormPoint => ({ x: round(p.x / this.vw()), y: round(p.y / this.vh()) });

  private refs(): Ref[] {
    return [
      { kind: 'pared', i: 0 },
      ...(this.L.mesh ? [{ kind: 'malla' as const, i: 0 }] : []),
      ...this.L.faces.map((_, i) => ({ kind: 'cara' as const, i })),
      ...this.L.objects.map((_, i) => ({ kind: 'objeto' as const, i })),
      ...this.L.masks.map((_, i) => ({ kind: 'tapar' as const, i })),
    ];
  }

  private exists(r: Ref): boolean {
    if (r.kind === 'pared') return true;
    if (r.kind === 'malla') return !!this.L.mesh;
    if (r.kind === 'cara') return r.i < this.L.faces.length;
    if (r.kind === 'objeto') return r.i < this.L.objects.length;
    return r.i < this.L.masks.length;
  }

  /** Puntos de una cosa, en px de la ventana. */
  private points(r: Ref): Point[] {
    if (r.kind === 'pared') return this.output.wallPx(this.L.corners);
    if (r.kind === 'malla') {
      const h = this.wallMap();
      return h ? (this.L.mesh ?? []).map((p) => applyHomography(h, p)) : [];
    }
    if (r.kind === 'cara') return (this.L.faces[r.i]?.corners ?? []).map(this.px);
    if (r.kind === 'objeto') return (this.L.objects[r.i]?.points ?? []).map(this.px);
    return (this.L.masks[r.i] ?? []).map(this.px);
  }

  /** Escenario (0-1) -> ventana, con la pared como está ahora. */
  private wallMap() {
    return homography(rectQuad(1, 1), this.output.wallPx(this.L.corners));
  }

  private setPoints(r: Ref, pts: Point[]): void {
    if (r.kind === 'malla') {
      const back = homography(this.output.wallPx(this.L.corners), rectQuad(1, 1));
      if (!back || !this.L.mesh) return;
      this.L.mesh = pts.map((p, k) => {
        const q = clampMeshPoint(k, applyHomography(back, p));
        return { x: round(q.x), y: round(q.y) };
      });
      return;
    }
    const n = pts.map(this.norm);
    if (r.kind === 'pared') this.L.corners = n as NormQuad;
    else if (r.kind === 'cara' && this.L.faces[r.i]) this.L.faces[r.i]!.corners = n as NormQuad;
    else if (r.kind === 'objeto' && this.L.objects[r.i]) this.L.objects[r.i]!.points = n;
    else if (r.kind === 'tapar' && this.L.masks[r.i]) this.L.masks[r.i] = n;
  }

  private name(r: Ref): string {
    if (r.kind === 'pared') return 'Pared';
    if (r.kind === 'malla') return 'Malla curva';
    if (r.kind === 'cara') return `${letter(r.i + 1)} · ${this.L.faces[r.i]?.name ?? ''}`;
    if (r.kind === 'objeto') return this.L.objects[r.i]?.name ?? 'Objeto';
    return `Tapar ${r.i + 1}`;
  }

  private isQuad(r: Ref): boolean {
    return r.kind === 'pared' || r.kind === 'cara';
  }

  /** ¿Se puede mandar? Las pantallas no pueden quedar cruzadas (se espera a que vuelvan a ser válidas). */
  private valid(l: CalibrationLayout): boolean {
    if (l.corners && !isValidQuad(l.corners)) return false;
    return l.faces.every((f) => isValidQuad(f.corners));
  }

  /** Manda lo que va quedando (como mucho 20 veces por segundo mientras se arrastra). */
  private sendLive(): void {
    this.output.preview(this.L);
    const now = performance.now();
    if (now - this.lastSent < 50 || !this.valid(this.L)) return;
    this.lastSent = now;
    this.cb.onLayout(clone(this.L));
  }

  /** Confirma un cambio: queda en el historial y se manda. `merge`: se suma al último (flechas seguidas). */
  private commit(merge = false): void {
    // Un objeto 3D sin caras ya no se usa (se borraron o renombraron todas).
    if (this.L.solids?.length) this.L.solids = this.L.solids.filter((s) => solidInUse(s, this.L.faces));
    if (!this.valid(this.L)) {
      this.L = clone(this.committed); // cruzada al soltar: vuelve a como estaba
      this.output.preview(null);
      this.flash('Así una forma quedaba cruzada: volvió a como estaba');
      this.render();
      return;
    }
    if (JSON.stringify(this.L) === JSON.stringify(this.committed)) {
      this.output.preview(null);
      this.render();
      return;
    }
    if (!merge) this.undoStack.push(clone(this.committed));
    this.redoStack = [];
    this.committed = clone(this.L);
    this.lastSent = performance.now();
    this.cb.onLayout(clone(this.L));
    this.output.preview(this.L);
    this.render();
  }

  private undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return this.flash('No hay nada para deshacer');
    this.redoStack.push(clone(this.committed));
    this.restore(prev);
  }

  private redo(): void {
    const next = this.redoStack.pop();
    if (!next) return this.flash('No hay nada para rehacer');
    this.undoStack.push(clone(this.committed));
    this.restore(next);
  }

  private restore(l: CalibrationLayout): void {
    this.L = clone(l);
    this.committed = clone(l);
    if (!this.exists(this.sel)) this.sel = { kind: 'pared', i: 0 };
    this.cb.onLayout(clone(l));
    this.output.preview(this.L);
    this.render();
  }

  // ─── Guardar y salir ───

  private save(): void {
    this.confirmDiscard = false;
    this.cb.onEdit(false);
  }

  /** Cuántos cambios hay desde que se entró (0 si todo está como estaba). */
  private changes(): number {
    if (!this.before || JSON.stringify(this.before) === JSON.stringify(this.L)) return 0;
    return Math.max(1, this.undoStack.length);
  }

  /**
   * Vuelve la pared, las caras, los objetos y lo tapado a como estaban al entrar, y sale.
   * Si hay cambios, la primera vez pregunta; la segunda (dentro de 4 s) sale.
   */
  private discard(): void {
    const n = this.changes();
    if (n > 0 && !this.confirmDiscard) {
      this.confirmDiscard = true;
      clearTimeout(this.confirmTimer);
      this.confirmTimer = window.setTimeout(() => {
        this.confirmDiscard = false;
        if (this.editing) this.render();
      }, 4000);
      this.flash(`¿Salir sin guardar? ${n === 1 ? 'Hay 1 cambio' : `Hay ${n} cambios`} · otra vez para salir · Enter guarda`, 4000);
      this.render();
      return;
    }
    this.confirmDiscard = false;
    if (this.before) this.cb.onLayout(clone(this.before));
    this.cb.onEdit(false);
  }

  // ─── Crear y borrar ───

  private addFace(): void {
    if (this.L.faces.length >= MAX_FACES) return this.flash(`Máximo ${MAX_FACES} caras`);
    const n = this.L.faces.length;
    const names = new Set(this.L.faces.map((f) => f.name));
    let k = n + 1;
    while (names.has(`Cara ${k}`)) k++;
    this.L.faces.push({ name: `Cara ${k}`, corners: defaultFace(n) });
    this.sel = { kind: 'cara', i: n };
    this.selPoint = 0;
    this.commit();
  }

  /** Las caras que armó el asistente Objeto 3D. Si el nombre ya está, se numera ("Caja 2 · Frente"). */
  private addBoxFaces(faces: { name: string; corners: NormQuad; orientacion: Orientation; contorno?: { x: number; y: number }[] }[], solid: CalibrationSolid): void {
    if (!faces.length) return;
    const names = new Set(this.L.faces.map((f) => f.name));
    const base = faces[0]!.name.split(' · ')[0]!;
    let prefix = base;
    for (let k = 2; faces.some((f) => names.has(f.name.replace(base, prefix))); k++) prefix = `${base} ${k}`;
    const first = this.L.faces.length;
    for (const f of faces.slice(0, MAX_FACES - first))
      this.L.faces.push({
        name: f.name.replace(base, prefix),
        corners: clone(f.corners),
        orientacion: f.orientacion,
        // Caras de un modelo con forma propia (D-087): su contorno dentro de las esquinas.
        ...(f.contorno ? { forma: 'libre' as const, contorno: clone(f.contorno) } : {}),
      });
    // El objeto medido se guarda también (sombras en la pared); si ya hay 3, sale el más viejo.
    this.L.solids = [...(this.L.solids ?? []).filter((s) => s.name !== prefix), { ...clone(solid), name: prefix }].slice(-MAX_SOLIDS);
    this.sel = { kind: 'cara', i: first };
    this.selPoint = 0;
    this.commit();
    this.flash(`${prefix}: ${this.L.faces.length - first} ${this.L.faces.length - first === 1 ? 'cara creada' : 'caras creadas'}. Ajusta cada una si hace falta.`);
  }

  private addShape(kind: 'objeto' | 'tapar', shape: 'rect' | 'libre', pts: Point[], clase?: ObjectClass): void {
    const n = pts.map(this.norm);
    if (kind === 'tapar') {
      if (this.L.masks.length >= MAX_MASKS) return this.flash(`Máximo ${MAX_MASKS} zonas tapadas`);
      this.L.masks.push(n);
      this.sel = { kind: 'tapar', i: this.L.masks.length - 1 };
    } else {
      if (this.L.objects.length >= MAX_OBJECTS) return this.flash(`Máximo ${MAX_OBJECTS} objetos`);
      const ids = new Set(this.L.objects.map((o) => o.id));
      let k = this.L.objects.length + 1;
      while (ids.has(`o${k}`)) k++;
      const obj: CalibrationObject = { id: `o${k}`, name: clase ? `${OBJECT_CLASS_NAME[clase]} ${k}` : `Objeto ${k}`, role: 'plataforma', shape, points: n, ...(clase ? { clase } : {}) };
      this.L.objects.push(obj);
      this.sel = { kind: 'objeto', i: this.L.objects.length - 1 };
    }
    this.selPoint = 0;
    this.tool = 'mover';
    this.commit();
  }

  private remove(r: Ref = this.sel): void {
    if (r.kind === 'pared') return this.flash('La pared no se borra: R la vuelve a cero');
    if (r.kind === 'malla') this.L.mesh = null;
    else if (r.kind === 'cara') this.L.faces.splice(r.i, 1);
    else if (r.kind === 'objeto') this.L.objects.splice(r.i, 1);
    else this.L.masks.splice(r.i, 1);
    this.sel = { kind: 'pared', i: 0 };
    this.commit();
  }

  /** Malla curva (3c, K): la crea plana sobre la pared, o la elige si ya está. */
  private toggleMesh(): void {
    this.sel = { kind: 'malla', i: 0 };
    this.mode = 'puntos';
    if (!this.L.mesh) {
      this.L.mesh = flatMesh();
      this.selPoint = Math.floor(MESH_N / 2) * MESH_N + Math.floor(MESH_N / 2);
      this.render();
      this.flash('Malla curva: arrastra los puntos hasta que la cuadrícula siga la curva del objeto');
      return;
    }
    this.blink(this.sel);
    this.render();
  }

  /** R: la pared sin calibrar (toda la imagen); una cara, al centro; la malla, plana. */
  private resetSelected(): void {
    if (this.sel.kind === 'malla') this.L.mesh = flatMesh();
    else if (this.sel.kind === 'pared') this.L.corners = null;
    else if (this.sel.kind === 'cara' && this.L.faces[this.sel.i]) this.L.faces[this.sel.i]!.corners = defaultFace(this.sel.i);
    else return;
    this.commit();
  }

  // ─── Mouse, dedo y cursor del mando ───

  /** `alone` (Alt): mover solo esta esquina, aunque otra cara comparta el punto. */
  private down(p: Point, double = false, alone = false): void {
    if (this.draft) {
      const first = this.draft[0];
      if ((first && this.draft.length >= 3 && Math.hypot(first.x - p.x, first.y - p.y) < GRAB) || (double && this.draft.length >= 3)) return this.closeDraft();
      if (this.draft.length >= MAX_POINTS) return this.flash(`Máximo ${MAX_POINTS} puntos`);
      this.draft.push(p);
      this.render();
      return;
    }
    if (this.tool === 'objeto-libre' || this.tool === 'tapar-libre') {
      this.draft = [p];
      this.render();
      return;
    }
    if (this.tool === 'objeto-rect' || this.tool === 'objeto-ovalo' || this.tool === 'tapar-rect') {
      this.drag = { type: 'rect', tool: this.tool, start: p, now: p };
      return;
    }
    // Mover: manijas de transformar, puntos, y si no, la forma que esté debajo.
    if (this.mode === 'transformar' && !this.isQuad(this.sel)) {
      const h = this.hitTransform(p);
      if (h !== null) {
        const orig = this.points(this.sel);
        if (h === 8) {
          const box = bbox(orig);
          const center = { x: (box.x1 + box.x2) / 2, y: (box.y1 + box.y2) / 2 };
          this.drag = { type: 'rotate', ref: this.sel, center, start: Math.atan2(p.y - center.y, p.x - center.x), orig };
        } else this.drag = { type: 'scale', ref: this.sel, handle: h, box: bbox(orig), orig };
        return;
      }
    }
    const hit = this.hitPoint(p);
    if (hit) {
      this.sel = hit.ref;
      this.selPoint = hit.idx;
      const q = this.points(hit.ref)[hit.idx]!;
      this.drag = { type: 'point', ref: hit.ref, idx: hit.idx, dx: q.x - p.x, dy: q.y - p.y, links: alone ? [] : this.linkedCorners(hit.ref, hit.idx) };
      this.render();
      return;
    }
    const body = this.hitBody(p);
    if (body) {
      const changed = !sameRef(body, this.sel);
      this.sel = body;
      if (changed) this.selPoint = 0;
      // Las formas se mueven enteras arrastrando por dentro; las pantallas, por sus esquinas.
      if (!this.isQuad(body)) this.drag = { type: 'move', ref: body, from: p, orig: this.points(body) };
      this.render();
    }
  }

  private move(p: Point): void {
    if (this.draft) {
      this.renderDraft(p);
      return;
    }
    const d = this.drag;
    if (!d) return;
    // Mientras se arrastra, la barra y la lista casi desaparecen: se ve la pared completa.
    this.overlay.classList.add('is-dragging');
    if (d.type === 'rect') {
      d.now = p;
      this.renderDraft();
      return;
    }
    if (d.type === 'point') {
      const pts = this.points(d.ref);
      pts[d.idx] = this.snap({ x: p.x + d.dx, y: p.y + d.dy }, d.ref, d.links);
      this.setPoints(d.ref, pts);
      this.moveCorners(d.links, pts[d.idx]!);
    } else if (d.type === 'move') {
      this.setPoints(
        d.ref,
        d.orig.map((q) => ({ x: q.x + p.x - d.from.x, y: q.y + p.y - d.from.y })),
      );
    } else if (d.type === 'scale') {
      this.setPoints(d.ref, scaleBox(d.orig, d.box, d.handle, p));
    } else if (d.type === 'rotate') {
      const a = Math.atan2(p.y - d.center.y, p.x - d.center.x) - d.start;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      this.setPoints(
        d.ref,
        d.orig.map((q) => ({ x: d.center.x + (q.x - d.center.x) * c - (q.y - d.center.y) * s, y: d.center.y + (q.x - d.center.x) * s + (q.y - d.center.y) * c })),
      );
    }
    this.render();
    this.sendLive();
  }

  private up(p: Point): void {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    this.overlay.classList.remove('is-dragging');
    if (d.type === 'point') this.showGuide();
    if (d.type === 'rect') {
      d.now = p;
      const b = { x1: Math.min(d.start.x, p.x), y1: Math.min(d.start.y, p.y), x2: Math.max(d.start.x, p.x), y2: Math.max(d.start.y, p.y) };
      if (b.x2 - b.x1 < 12 || b.y2 - b.y1 < 12) {
        this.flash(d.tool === 'objeto-ovalo' ? 'Arrastra la caja que rodea el óvalo' : 'Arrastra para dibujar el rectángulo');
        this.render();
        return;
      }
      const pts = [
        { x: b.x1, y: b.y1 },
        { x: b.x2, y: b.y1 },
        { x: b.x2, y: b.y2 },
        { x: b.x1, y: b.y2 },
      ];
      // El óvalo se guarda como forma libre de 24 puntos: todos los juegos ya la entienden.
      if (d.tool === 'objeto-ovalo') this.addShape('objeto', 'libre', ellipsePoints(b), 'globo');
      else this.addShape(d.tool === 'objeto-rect' ? 'objeto' : 'tapar', 'rect', pts);
      return;
    }
    this.commit();
  }

  private closeDraft(): void {
    const pts = this.draft;
    this.draft = null;
    if (!pts || pts.length < 3) {
      this.flash('Una forma necesita al menos 3 puntos');
      this.render();
      return;
    }
    this.addShape(this.tool === 'objeto-libre' ? 'objeto' : 'tapar', 'libre', pts);
  }

  /** Pega el punto al de otra superficie si está a menos de SNAP px. */
  /**
   * Las esquinas de las otras caras que están en el mismo punto: en una caja del Objeto 3D cada
   * esquina real la comparten dos o tres caras, y si se mueve una sola la caja se desarma (y su
   * número se queda atrás). Solo entre caras: la pared y los objetos van aparte.
   */
  private linkedCorners(ref: Ref, idx: number): Corner[] {
    if (ref.kind !== 'cara') return [];
    const q = this.points(ref)[idx];
    if (!q) return [];
    const out: Corner[] = [];
    this.L.faces.forEach((_, i) => {
      if (i === ref.i) return;
      const r: Ref = { kind: 'cara', i };
      this.points(r).forEach((c, k) => {
        if (Math.hypot(c.x - q.x, c.y - q.y) < SAME_CORNER) out.push({ ref: r, idx: k });
      });
    });
    return out;
  }

  private moveCorners(corners: Corner[], to: Point): void {
    for (const c of corners) {
      const pts = this.points(c.ref);
      pts[c.idx] = { ...to };
      this.setPoints(c.ref, pts);
    }
  }

  /** Imán a las esquinas cercanas (`skip`: las que se mueven junto con esta, no cuentan). */
  private snap(p: Point, self: Ref, skip: Corner[] = []): Point {
    let best: Point | null = null;
    let bestD = SNAP;
    if (self.kind === 'malla') return p;
    for (const r of this.refs()) {
      if (sameRef(r, self) || r.kind === 'malla') continue;
      for (const [k, c] of this.points(r).entries()) {
        if (skip.some((s) => s.idx === k && sameRef(s.ref, r))) continue;
        const d = Math.hypot(c.x - p.x, c.y - p.y);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
    }
    return best ? { ...best } : p;
  }

  /** Punto que se puede agarrar: los de lo elegido primero, luego las esquinas de las pantallas. */
  private hitPoint(p: Point): { ref: Ref; idx: number } | null {
    const candidates: Ref[] = [this.sel, ...this.refs().filter((r) => this.isQuad(r) && !sameRef(r, this.sel)).reverse()];
    for (const r of candidates) {
      if (!this.isQuad(r) && this.mode === 'transformar') continue;
      const pts = this.handlePoints(r);
      let best = -1;
      let bestD = GRAB;
      pts.forEach((q, i) => {
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      if (best >= 0) return { ref: r, idx: best };
    }
    return null;
  }

  /** La forma de más arriba que tiene el punto adentro (lo tapado y los objetos van sobre las pantallas). */
  private hitBody(p: Point): Ref | null {
    const order = this.refs().reverse();
    for (const r of order) if (r.kind !== 'malla' && inside(this.points(r), p)) return r;
    return null;
  }

  /** Manija de transformar bajo el punto: 0-7 escalar (esquinas y lados), 8 girar. */
  private hitTransform(p: Point): number | null {
    const hs = transformHandles(bbox(this.points(this.sel)));
    for (let i = 0; i < hs.length; i++) if (Math.hypot(hs[i]!.x - p.x, hs[i]!.y - p.y) < GRAB) return i;
    return null;
  }

  /** Dónde se dibuja cada manija (se ve entera aunque la esquina esté en el borde). */
  private handlePoints(r: Ref): Point[] {
    const R = 26;
    const clamp = (v: number, max: number) => Math.min(Math.max(v, R), max - R);
    const pts = this.points(r);
    return this.isQuad(r) ? pts.map((q) => ({ x: clamp(q.x, this.vw()), y: clamp(q.y, this.vh()) })) : pts;
  }

  // ─── Teclado ───

  private onKey(e: KeyboardEvent): void {
    const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement;
    if (!this.editing) {
      if (e.code === 'KeyC' && !typing && !e.ctrlKey && !e.metaKey && !e.repeat) this.cb.onEdit(true);
      return;
    }
    if (this.obj3d.active) {
      this.obj3d.key(e);
      return;
    }
    if (typing) return;
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.code === 'KeyZ') {
      e.preventDefault();
      if (e.shiftKey) this.redo();
      else this.undo();
      return;
    }
    if (ctrl && e.code === 'KeyY') {
      e.preventDefault();
      this.redo();
      return;
    }
    if (ctrl && e.code === 'KeyT') {
      e.preventDefault();
      this.toggleMode();
      return;
    }
    if (ctrl) return;
    // Dibujando una forma libre: Enter la cierra, Retroceso borra el último punto, Esc la deja.
    if (this.draft) {
      if (e.code === 'Enter') {
        e.preventDefault();
        this.closeDraft();
      } else if (e.code === 'Backspace') {
        e.preventDefault();
        this.draft.pop();
        if (!this.draft.length) this.draft = null;
        this.render();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        this.draft = null;
        this.render();
      }
      return;
    }
    const key = e.code;
    const toolKey = TOOLS.find((t) => `Key${t.key}` === key);
    if (toolKey) {
      e.preventDefault();
      this.pickTool(toolKey.id);
      return;
    }
    if (key === 'Enter') {
      e.preventDefault();
      this.save();
    } else if (key === 'Escape') {
      e.preventDefault();
      if (this.tool !== 'mover') this.pickTool('mover');
      else this.discard();
    } else if (key === 'KeyC') {
      e.preventDefault();
      this.save();
    } else if (key === 'KeyQ') {
      this.toggleMode();
    } else if (key === 'KeyH') {
      this.panelsHidden = !this.panelsHidden;
      this.render();
    } else if (key === 'KeyG') {
      this.cb.onPattern(!this.output.current.pattern);
    } else if (key === 'KeyP') {
      this.cycleSelection(e.shiftKey ? -1 : 1);
    } else if (key === 'Tab') {
      e.preventDefault();
      const n = this.points(this.sel).length;
      this.selPoint = (this.selPoint + (e.shiftKey ? n - 1 : 1)) % n;
      this.render();
    } else if (key.startsWith('Digit') && +e.key >= 1 && +e.key <= 9) {
      const i = +e.key - 1;
      if (i < this.points(this.sel).length) {
        this.selPoint = i;
        this.render();
      }
    } else if (key.startsWith('Arrow')) {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      const dx = key === 'ArrowLeft' ? -step : key === 'ArrowRight' ? step : 0;
      const dy = key === 'ArrowUp' ? -step : key === 'ArrowDown' ? step : 0;
      this.nudge(dx, dy, e.altKey || this.mode === 'transformar');
    } else if (key === 'KeyK') {
      this.toggleMesh();
    } else if (key === 'KeyR') {
      this.resetSelected();
    } else if (key === 'Delete') {
      e.preventDefault();
      this.remove();
    } else if (key === 'Backspace') {
      e.preventDefault();
      // Lo elegido se borra; con la pared elegida, la última zona tapada (como antes).
      if (this.sel.kind !== 'pared') this.remove();
      else if (this.L.masks.length) this.remove({ kind: 'tapar', i: this.L.masks.length - 1 });
    } else if (key === 'KeyF') {
      this.output.setPhoto(null);
    }
  }

  /** Flechas: mueven el punto elegido (o la forma entera en "transformar" o con Alt). */
  private nudge(dx: number, dy: number, whole: boolean): void {
    const pts = this.points(this.sel);
    if (whole && !this.isQuad(this.sel) && this.sel.kind !== 'malla') this.setPoints(this.sel, pts.map((q) => ({ x: q.x + dx, y: q.y + dy })));
    else {
      const q = pts[this.selPoint];
      if (!q) return;
      const links = this.linkedCorners(this.sel, this.selPoint);
      pts[this.selPoint] = { x: q.x + dx, y: q.y + dy };
      this.setPoints(this.sel, pts);
      this.moveCorners(links, pts[this.selPoint]!);
    }
    const now = performance.now();
    this.showGuide();
    this.commit(now - this.lastNudge < 800 && this.undoStack.length > 0);
    this.lastNudge = now;
  }

  /** La mira se ve un rato después de mover un punto (y siempre mientras se arrastra). */
  private showGuide(): void {
    this.guideUntil = performance.now() + GUIDE_MS;
    clearTimeout(this.guideTimer);
    this.guideTimer = window.setTimeout(() => this.editing && this.render(), GUIDE_MS + 50);
  }

  /** Hace parpadear una superficie en la pared (para saber cuál es). */
  private blink(r: Ref): void {
    this.blinkRef = r;
    clearTimeout(this.blinkTimer);
    this.blinkTimer = window.setTimeout(() => {
      this.blinkRef = null;
      if (this.editing) this.render();
    }, 1300);
  }

  private cycleSelection(dir: number): void {
    const all = this.refs();
    const at = all.findIndex((r) => sameRef(r, this.sel));
    this.sel = all[(at + dir + all.length) % all.length]!;
    this.selPoint = 0;
    this.blink(this.sel);
    this.render();
  }

  private toggleMode(): void {
    if (this.isQuad(this.sel)) return this.flash('Las pantallas se ajustan por sus 4 esquinas');
    if (this.sel.kind === 'malla') return this.flash('La malla se ajusta punto por punto');
    this.mode = this.mode === 'puntos' ? 'transformar' : 'puntos';
    this.render();
  }

  private pickTool(id: PickId): void {
    this.draft = null;
    if (id === 'pantalla') {
      this.tool = 'mover';
      this.addFace();
      return;
    }
    if (id === 'objeto-3d') {
      this.tool = 'mover';
      if (this.L.faces.length >= MAX_FACES) return this.flash(`Máximo ${MAX_FACES} caras: borra alguna para sumar un objeto 3D`);
      this.obj3d.open(MAX_FACES - this.L.faces.length);
      this.render();
      return;
    }
    this.tool = id;
    this.render();
  }

  // ─── Barra y capas ───

  private onBarClick(e: MouseEvent): void {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!b) return;
    const act = b.dataset.act!;
    if (act.startsWith('tool:')) this.pickTool(act.slice(5) as PickId);
    else if (act === 'undo') this.undo();
    else if (act === 'redo') this.redo();
    else if (act === 'mode') this.toggleMode();
    else if (act === 'pattern') this.cb.onPattern(!this.output.current.pattern);
    else if (act === 'hide') {
      this.panelsHidden = !this.panelsHidden;
      this.render();
    } else if (act === 'save') this.save();
    else if (act === 'discard') this.discard();
  }

  private onLayersClick(e: MouseEvent): void {
    const t = e.target as HTMLElement;
    const act = t.closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'm-new') return this.cb.onMontaje({ action: 'new' });
    if (act === 'm-copy') return this.cb.onMontaje({ action: 'new', copy: true });
    if (act === 'm-del') {
      if (!this.confirmDelete) {
        this.confirmDelete = true;
        this.render();
        setTimeout(() => {
          this.confirmDelete = false;
          if (this.editing) this.render();
        }, 3000);
        return;
      }
      this.confirmDelete = false;
      return this.cb.onMontaje({ action: 'delete', id: this.output.current.montaje });
    }
    if (act === 'remove') return this.remove();
    if (act === 'rename') return this.startRename(this.sel);
    if (act === 'mode') return this.toggleMode();
    if (act === 'reset') return this.resetSelected();
    if (act === 'mesh') return this.toggleMesh();
    if (act === 'a4') return this.measureWithPaper();
    if (act === 'unmeasure') {
      this.L.escala = null;
      return this.commit();
    }
    if (t.closest('input, select')) return;
    const li = t.closest<HTMLElement>('[data-ref]');
    if (li) {
      this.sel = parseRef(li.dataset.ref!);
      this.selPoint = 0;
      this.blink(this.sel);
      this.render();
    }
  }

  private onLayersChange(e: Event): void {
    const t = e.target as HTMLInputElement | HTMLSelectElement;
    if (t.name === 'montaje') this.cb.onMontaje({ action: 'select', id: t.value });
    else if (t.name === 'montaje-name' && t.value.trim()) this.cb.onMontaje({ action: 'rename', id: this.output.current.montaje, name: t.value });
    else if (t.name === 'role' && this.sel.kind === 'objeto' && this.L.objects[this.sel.i]) {
      this.L.objects[this.sel.i]!.role = t.value as ObjectRole;
      this.commit();
    } else if (t.name === 'clase' && this.sel.kind === 'objeto' && this.L.objects[this.sel.i]) {
      this.L.objects[this.sel.i]!.clase = t.value as ObjectClass;
      this.commit();
    } else if (t.name === 'orientacion' && this.sel.kind === 'cara' && this.L.faces[this.sel.i]) {
      this.L.faces[this.sel.i]!.orientacion = t.value as Orientation;
      this.commit();
    } else if (t.name === 'ancho' || t.name === 'alto') {
      const box = t.closest('.ce-props');
      const read = (name: string) => Number((box?.querySelector<HTMLInputElement>(`[name="${name}"]`)?.value ?? '').replace(',', '.'));
      const anchoCm = Math.round(read('ancho')), altoCm = Math.round(read('alto'));
      if (anchoCm >= 10 && anchoCm <= 5000 && altoCm >= 10 && altoCm <= 5000) {
        this.L.escala = { anchoCm, altoCm, fuente: 'medida' };
        this.commit();
      } else if (anchoCm && altoCm) this.flash('Medidas entre 10 cm y 50 m');
    }
  }

  /** Medidas de la pared con una hoja A4 pegada en ella y trazada como objeto rectángulo. */
  private measureWithPaper(): void {
    const paper = this.L.objects.find((o) => o.shape === 'rect' && /\ba4\b|hoja|papel/i.test(o.name));
    if (!paper) return this.flash('Pega una hoja A4 en la pared, trázala con + Objeto (O) y llámala "Hoja A4"', 4500);
    const wall = this.L.corners ?? rectQuad(1, 1);
    const s = scaleFromPaper(wall, paper.points, this.vw() / this.vh());
    if (!s) return this.flash('No se pudo medir con esa hoja: revisa que esté bien trazada');
    this.L.escala = s;
    this.commit();
    this.flash(`La pared mide unos ${fmtCm(s.anchoCm)} × ${fmtCm(s.altoCm)}`, 3500);
  }

  private onLayersKey(e: KeyboardEvent): void {
    const t = e.target as HTMLInputElement;
    if (t.name !== 'item-name') return;
    e.stopPropagation();
    if (e.key === 'Enter') this.finishRename(t.value);
    else if (e.key === 'Escape') {
      this.renaming = null;
      this.render();
    }
  }

  private startRename(r: Ref): void {
    if (r.kind === 'pared' || r.kind === 'tapar') return;
    this.sel = r;
    this.renaming = r;
    this.render();
    const input = this.layers.querySelector<HTMLInputElement>('input[name="item-name"]');
    input?.focus();
    input?.select();
    input?.addEventListener('blur', () => this.finishRename(input.value), { once: true });
  }

  private finishRename(value: string): void {
    const r = this.renaming;
    this.renaming = null;
    const name = value.trim().slice(0, 24);
    if (r && name) {
      if (r.kind === 'cara' && this.L.faces[r.i]) this.L.faces[r.i]!.name = name;
      if (r.kind === 'objeto' && this.L.objects[r.i]) this.L.objects[r.i]!.name = name;
      this.commit();
    } else this.render();
  }

  // ─── Mando ───

  /** Un botón del mando mientras se calibra. Devuelve true (el mando es del editor). */
  onPad(button: PadButton, pressed: boolean): boolean {
    if (!this.editing) return false;
    if (pressed) this.padHeld.add(button);
    else this.padHeld.delete(button);
    if (!this.padOn) {
      this.padOn = true;
      this.render();
    }
    const dir = button === 'up' || button === 'down' || button === 'left' || button === 'right';
    if (dir) {
      clearTimeout(this.dpadTimers.get(button));
      this.dpadTimers.delete(button);
      if (!pressed) return true;
      if (this.radialOpen) {
        if (this.stick()) this.startPadLoop();
        else this.radialFromDir();
        return true;
      }
      // Stick inclinado: mueve el cursor. Si no, es la cruz: ajuste fino de a 1 px (RT: de a 10).
      if (this.stick()) this.startPadLoop();
      else {
        this.padStep(button);
        const repeat = () => {
          if (!this.padHeld.has(button) || !this.editing) return;
          this.padStep(button);
          this.dpadTimers.set(button, window.setTimeout(repeat, 60));
        };
        this.dpadTimers.set(button, window.setTimeout(repeat, 350));
      }
      return true;
    }
    if (this.radialOpen) {
      if (!pressed) return true;
      if (button === 'a' || button === 'y') this.closeRadial(true);
      else if (button === 'b') this.closeRadial(false);
      return true;
    }
    if (button === 'a') {
      if (pressed && !this.padDown) {
        this.padDown = true;
        this.down({ ...this.padCursor });
      } else if (!pressed && this.padDown) {
        this.padDown = false;
        this.up({ ...this.padCursor });
      }
      return true;
    }
    if (!pressed) return true;
    if (button === 'b') {
      if (this.draft) this.draft = null;
      else if (this.tool !== 'mover') this.tool = 'mover';
      this.render();
    } else if (button === 'x') {
      if (this.draft) this.closeDraft();
      else {
        const pts = this.points(this.sel);
        this.selPoint = (this.selPoint + 1) % pts.length;
        this.padCursor = { ...pts[this.selPoint]! };
        this.showGuide();
        this.render();
      }
    } else if (button === 'y') this.openRadial();
    else if (button === 'lb' || button === 'rb') {
      this.cycleSelection(button === 'rb' ? 1 : -1);
      const pts = this.points(this.sel);
      this.padCursor = this.isQuad(this.sel) ? { ...pts[0]! } : centroid(pts);
      this.render();
    } else if (button === 'start') this.save();
    else if (button === 'select') this.discard();
    return true;
  }

  /** Stick izquierdo del primer mando conectado, o null si está quieto. */
  private stick(): Point | null {
    const gp = [...(navigator.getGamepads?.() ?? [])].find((g) => g?.connected);
    if (!gp) return null;
    const x = gp.axes[0] ?? 0;
    const y = gp.axes[1] ?? 0;
    return Math.hypot(x, y) > STICK_DEAD ? { x, y } : null;
  }

  /** Un paso de la cruz: con A apretado mueve lo agarrado; si no, el punto elegido (como las flechas). */
  private padStep(button: PadButton): void {
    const step = this.padHeld.has('rt') ? 10 : 1;
    const dx = button === 'left' ? -step : button === 'right' ? step : 0;
    const dy = button === 'up' ? -step : button === 'down' ? step : 0;
    if (this.drag || this.draft) {
      this.padCursor = { x: this.padCursor.x + dx, y: this.padCursor.y + dy };
      this.move({ ...this.padCursor });
      this.placeCursor();
    } else this.nudge(dx, dy, this.mode === 'transformar');
  }

  private startPadLoop(): void {
    if (this.padRaf) return;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = this.stick();
      if (!s || !this.editing) {
        this.padRaf = 0;
        return;
      }
      if (this.radialOpen) {
        this.radialFromAngle(Math.atan2(s.y, s.x));
        this.padRaf = requestAnimationFrame(step);
        return;
      }
      // Más inclinado = más rápido (curva suave para poder ir lento). LT: preciso. RT: rápido.
      const mag = Math.min(1, Math.hypot(s.x, s.y));
      const max = this.padHeld.has('lt') ? 160 : this.padHeld.has('rt') ? 2400 : 1100;
      const k = max * mag;
      this.padCursor = {
        x: Math.min(Math.max(this.padCursor.x + s.x * k * dt, 0), this.vw()),
        y: Math.min(Math.max(this.padCursor.y + s.y * k * dt, 0), this.vh()),
      };
      this.move({ ...this.padCursor });
      this.placeCursor();
      this.padRaf = requestAnimationFrame(step);
    };
    this.padRaf = requestAnimationFrame(step);
  }

  private stopPadLoop(): void {
    cancelAnimationFrame(this.padRaf);
    this.padRaf = 0;
    this.padHeld.clear();
    this.padDown = false;
    for (const t of this.dpadTimers.values()) clearTimeout(t);
    this.dpadTimers.clear();
  }

  // ─── Menú circular (Y) ───

  private openRadial(): void {
    this.radialOpen = true;
    this.radialIdx = Math.max(0, TOOLS.findIndex((t) => t.id === this.tool));
    if (this.stick()) this.startPadLoop();
    this.renderRadial();
  }

  /** Cierra el menú; `accept`: usa la herramienta elegida. */
  private closeRadial(accept: boolean): void {
    this.radialOpen = false;
    this.radial.hidden = true;
    if (accept) this.pickTool(TOOLS[this.radialIdx]!.id);
    else this.render();
  }

  /** Las herramientas van en círculo desde arriba, en el sentido del reloj. */
  private radialFromAngle(a: number): void {
    const n = TOOLS.length;
    const turn = (a + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2);
    const i = Math.round(turn / ((Math.PI * 2) / n)) % n;
    if (i !== this.radialIdx) {
      this.radialIdx = i;
      this.renderRadial();
    }
  }

  private radialFromDir(): void {
    const h = this.padHeld;
    const dx = (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0);
    const dy = (h.has('down') ? 1 : 0) - (h.has('up') ? 1 : 0);
    if (dx || dy) this.radialFromAngle(Math.atan2(dy, dx));
  }

  private renderRadial(): void {
    this.radial.hidden = !this.radialOpen;
    if (!this.radialOpen) return;
    const R = 130;
    const c = this.padOn ? this.padCursor : { x: this.vw() / 2, y: this.vh() / 2 };
    const cx = Math.min(Math.max(c.x, R + 70), this.vw() - R - 70);
    const cy = Math.min(Math.max(c.y, R + 50), this.vh() - R - 50);
    this.radial.style.transform = `translate(${cx}px, ${cy}px)`;
    this.radial.innerHTML =
      TOOLS.map((t, i) => {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / TOOLS.length;
        const on = i === this.radialIdx;
        return `<button type="button" role="menuitem" data-i="${i}" class="ce-radial-item${on ? ' is-on' : ''}" style="transform: translate(${(Math.cos(a) * R).toFixed(1)}px, ${(Math.sin(a) * R).toFixed(1)}px)">${icon(t.id)}<span>${t.label.replace('+ ', '')}</span></button>`;
      }).join('') + '<p class="ce-radial-hint">Stick o cruz elige · A acepta · B cierra</p>';
  }

  private placeCursor(): void {
    this.cursor.hidden = !this.padOn;
    this.cursor.style.transform = `translate(${this.padCursor.x}px, ${this.padCursor.y}px)`;
  }

  // ─── Dibujo ───

  private flashTimer = 0;
  private flashText = '';
  private flash(text: string, ms = 2600): void {
    this.flashText = text;
    clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => {
      this.flashText = '';
      if (this.editing) this.renderHint();
    }, ms);
    this.renderHint();
  }

  render(): void {
    if (this.overlay.hidden) return;
    this.overlay.classList.toggle('is-drawing', this.tool !== 'mover' || !!this.draft);
    this.overlay.classList.toggle('panels-hidden', this.panelsHidden);
    this.renderRadial();
    this.renderOutline();
    this.renderHandles();
    this.dockLayers();
    this.renderBar();
    this.renderLayers();
    this.renderHint();
    this.placeCursor();
  }

  private renderOutline(extra = ''): void {
    const vw = this.vw();
    const vh = this.vh();
    this.svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    const pts = (ps: Point[]) => ps.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const parts: string[] = [];
    // Pantallas primero (pared y caras, en orden), después objetos y lo tapado.
    for (const r of this.refs()) {
      const ps = this.points(r);
      if (ps.length < 3) continue;
      const cur = sameRef(r, this.sel);
      if (r.kind === 'malla') {
        parts.push(this.meshLines(cur, this.blinkRef !== null && sameRef(r, this.blinkRef)));
        continue;
      }
      const c = centroid(ps);
      let style = '';
      let cls = 'plane';
      if (r.kind === 'objeto') {
        cls = 'obj';
        style = ` style="--c:${ROLE_COLOR[this.L.objects[r.i]!.role]}"`;
      } else if (r.kind === 'tapar') cls = 'cover';
      const blink = this.blinkRef && sameRef(r, this.blinkRef) ? ' is-blink' : '';
      parts.push(`<polygon class="${cls}${cur ? ' is-current' : ''}${blink}"${style} points="${pts(ps)}"/>`);
      parts.push(`<text class="plane-name${cur ? ' is-current' : ''}" x="${c.x.toFixed(1)}" y="${c.y.toFixed(1)}">${escapeXml(this.name(r))}</text>`);
    }
    // Caja de transformar.
    if (this.mode === 'transformar' && !this.isQuad(this.sel)) {
      const b = bbox(this.points(this.sel));
      parts.push(`<rect class="ce-box" x="${b.x1}" y="${b.y1}" width="${b.x2 - b.x1}" height="${b.y2 - b.y1}"/>`);
      const hs = transformHandles(b);
      parts.push(`<line class="ce-box" x1="${(b.x1 + b.x2) / 2}" y1="${b.y1}" x2="${hs[8]!.x}" y2="${hs[8]!.y}"/>`);
      hs.forEach((h, i) => parts.push(i === 8 ? `<circle class="ce-rot" cx="${h.x}" cy="${h.y}" r="10"/>` : `<rect class="ce-knob" x="${h.x - 8}" y="${h.y - 8}" width="16" height="16"/>`));
    }
    // Mira: dos líneas finas por el punto que se mueve, a lo largo de toda la pared, para ver
    // exacto dónde cae contra el borde real (en un proyector una lupa agrandaría la imagen, no la pared).
    const dragIdx = this.drag?.type === 'point' ? this.drag.idx : null;
    const moving = dragIdx !== null || performance.now() < this.guideUntil;
    const gp = moving && (this.isQuad(this.sel) || this.mode === 'puntos') ? this.points(this.sel)[dragIdx ?? this.selPoint] : undefined;
    if (gp) {
      parts.push(`<line class="ce-guide" x1="0" y1="${gp.y.toFixed(1)}" x2="${vw}" y2="${gp.y.toFixed(1)}"/>`);
      parts.push(`<line class="ce-guide" x1="${gp.x.toFixed(1)}" y1="0" x2="${gp.x.toFixed(1)}" y2="${vh}"/>`);
      parts.push(`<circle class="ce-guide-ring" cx="${gp.x.toFixed(1)}" cy="${gp.y.toFixed(1)}" r="18"/>`);
    }
    this.svg.innerHTML = parts.join('') + extra;
  }

  /** La malla curva como cuadrícula: cada línea sigue la curva real (no rectas entre puntos). */
  private meshLines(cur: boolean, blink: boolean): string {
    const mesh = this.L.mesh;
    const h = this.wallMap();
    if (!mesh || !h) return '';
    const n = MESH_N - 1;
    const steps = 6 * n;
    const lines: string[] = [];
    const at = (u: number, v: number) => applyHomography(h, meshForward(mesh, { x: u, y: v }));
    const line = (f: (t: number) => Point) => {
      const pts: string[] = [];
      for (let s = 0; s <= steps; s++) {
        const p = f(s / steps);
        pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
      }
      lines.push(`<polyline class="ce-mesh${cur ? ' is-current' : ''}${blink ? ' is-blink' : ''}" points="${pts.join(' ')}"/>`);
    };
    for (let k = 0; k <= n; k++) {
      line((t) => at(t, k / n));
      line((t) => at(k / n, t));
    }
    return lines.join('');
  }

  /** Forma o rectángulo que se está dibujando. */
  private renderDraft(hover?: Point): void {
    const d = this.drag;
    let extra = '';
    if (d?.type === 'rect') {
      const b = { x1: Math.min(d.start.x, d.now.x), y1: Math.min(d.start.y, d.now.y), x2: Math.max(d.start.x, d.now.x), y2: Math.max(d.start.y, d.now.y) };
      extra =
        d.tool === 'objeto-ovalo'
          ? `<ellipse class="ce-draft" cx="${(b.x1 + b.x2) / 2}" cy="${(b.y1 + b.y2) / 2}" rx="${(b.x2 - b.x1) / 2}" ry="${(b.y2 - b.y1) / 2}"/>`
          : `<rect class="ce-draft${d.tool === 'tapar-rect' ? ' is-cover' : ''}" x="${b.x1}" y="${b.y1}" width="${b.x2 - b.x1}" height="${b.y2 - b.y1}"/>`;
    } else if (this.draft) {
      const ps = hover ? [...this.draft, hover] : this.draft;
      extra = `<polyline class="ce-draft${this.tool === 'tapar-libre' ? ' is-cover' : ''}" points="${ps.map((p) => `${p.x},${p.y}`).join(' ')}"/>`;
      extra += this.draft.map((p, i) => `<circle class="ce-dot${i === 0 && this.draft!.length >= 3 ? ' is-first' : ''}" cx="${p.x}" cy="${p.y}" r="${i === 0 ? 10 : 7}"/>`).join('');
    }
    this.renderOutline(extra);
  }

  private renderHandles(): void {
    if (this.draft || this.drag?.type === 'rect') this.renderDraft();
    // Manijas: las esquinas de todas las pantallas y los puntos de lo elegido (en modo puntos).
    const list: { ref: Ref; idx: number; p: Point }[] = [];
    for (const r of this.refs()) {
      if (!this.isQuad(r) && !(sameRef(r, this.sel) && this.mode === 'puntos')) continue;
      this.handlePoints(r).forEach((p, idx) => list.push({ ref: r, idx, p }));
    }
    while (this.handles.length < list.length) {
      const h = document.createElement('button');
      h.type = 'button';
      h.className = 'calib-handle';
      h.tabIndex = -1;
      this.handles.push(h);
      this.handlesHost.append(h);
    }
    while (this.handles.length > list.length) this.handles.pop()!.remove();
    list.forEach(({ ref, idx, p }, k) => {
      const h = this.handles[k]!;
      const cur = sameRef(ref, this.sel);
      h.dataset.ref = `${ref.kind}:${ref.i}`;
      h.dataset.idx = String(idx);
      h.className = `calib-handle is-${ref.kind}${cur ? ' is-current' : ''}${cur && idx === this.selPoint ? ' is-selected' : ''}`;
      if (ref.kind === 'pared') {
        h.textContent = String(idx + 1);
        h.setAttribute('aria-label', `Esquina ${idx + 1}, ${CORNER_NAMES[idx]}`);
      } else if (ref.kind === 'cara') {
        const name = this.L.faces[ref.i]?.name ?? `Cara ${ref.i + 1}`;
        h.textContent = `${letter(ref.i + 1)}${idx + 1}`;
        h.setAttribute('aria-label', `${name}, esquina ${idx + 1}, ${CORNER_NAMES[idx]}`);
      } else {
        h.textContent = '';
        h.setAttribute(
          'aria-label',
          ref.kind === 'malla' ? `Malla curva, fila ${Math.floor(idx / MESH_N) + 1}, columna ${(idx % MESH_N) + 1}` : `${this.name(ref)}, punto ${idx + 1}`,
        );
      }
      h.style.transform = `translate(${p.x}px, ${p.y}px)`;
    });
    // Una esquina compartida por varias caras: una sola manija (la de la cara elegida, si es suya).
    // Encimadas, los números se mezclaban ("A2" + "B1" + "C3" se leía como "G3").
    const shown: Point[] = [];
    const order = list.map((it, k) => ({ ...it, k })).sort((a, b) => Number(sameRef(b.ref, this.sel)) - Number(sameRef(a.ref, this.sel)));
    for (const { ref, p, k } of order) {
      const dup = ref.kind === 'cara' && shown.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < SAME_CORNER);
      this.handles[k]!.hidden = dup;
      if (!dup) shown.push(p);
    }
  }

  /**
   * La lista de la izquierda se pasa a la derecha si tapa esquinas de lo elegido (y a la derecha
   * tapa menos). Mientras se arrastra no se mueve.
   */
  private dockLayers(): void {
    if (this.drag) return;
    const band = this.layers.offsetWidth + 30;
    const W = window.innerWidth;
    let left = 0;
    let right = 0;
    for (const p of this.points(this.sel)) {
      if (p.x < band) left++;
      if (p.x > W - band) right++;
    }
    this.layers.classList.toggle('is-right', left > right);
  }

  private renderBar(): void {
    const t = this.tool;
    const tools = TOOLS.map(
      (x) =>
        `<button type="button" data-act="tool:${x.id}" class="ce-btn${x.id === t ? ' is-on' : ''}" title="${x.title} (${x.key})" aria-label="${x.label}" aria-pressed="${x.id === t}">${icon(x.id)}<span class="ce-label">${x.label}</span><kbd>${x.key}</kbd></button>`,
    ).join('');
    const canMode = !this.isQuad(this.sel);
    this.bar.innerHTML = `
      <div class="ce-group ce-tools">${tools}</div>
      <div class="ce-group">
        <button type="button" data-act="undo" class="ce-btn" ${this.undoStack.length ? '' : 'disabled'} title="Deshacer (Ctrl+Z)">Deshacer</button>
        <button type="button" data-act="redo" class="ce-btn" ${this.redoStack.length ? '' : 'disabled'} title="Rehacer (Ctrl+Y)">Rehacer</button>
        <button type="button" data-act="mode" class="ce-btn${this.mode === 'transformar' ? ' is-on' : ''}" ${canMode ? '' : 'disabled'} title="Puntos o transformar (Q)">${this.mode === 'transformar' ? 'Transformar' : 'Puntos'}<kbd>Q</kbd></button>
        <button type="button" data-act="pattern" class="ce-btn${this.output.current.pattern ? ' is-on' : ''}" title="Patrón de prueba (G)">Patrón<kbd>G</kbd></button>
        <button type="button" data-act="hide" class="ce-btn" title="Esconder los paneles para ver la pared (H)">${this.panelsHidden ? 'Paneles' : 'Esconder'}<kbd>H</kbd></button>
      </div>
      <div class="ce-group">
        <button type="button" data-act="discard" class="ce-btn${this.confirmDiscard ? ' ce-danger is-ask' : ''}" data-testid="calib-discard" title="Deja todo como estaba al entrar (Esc)">${this.confirmDiscard ? (this.changes() === 1 ? '¿Salir? Se pierde 1 cambio' : `¿Salir? Se pierden ${this.changes()} cambios`) : 'Salir sin guardar'}<kbd>Esc</kbd></button>
        <button type="button" data-act="save" class="ce-btn ce-main" data-testid="calib-save" title="Guardar y salir (Enter)">Guardar<kbd>Enter</kbd></button>
      </div>`;
  }

  private renderLayers(): void {
    const st = this.output.current;
    const montajes = st.montajes.length ? st.montajes : [{ id: st.montaje, name: 'Montaje 1' }];
    const current = montajes.find((m) => m.id === st.montaje);
    const icon = (r: Ref) => {
      if (r.kind === 'objeto') return `<i class="ce-chip" style="--c:${ROLE_COLOR[this.L.objects[r.i]!.role]}"></i>`;
      if (r.kind === 'tapar') return '<i class="ce-chip is-cover"></i>';
      if (r.kind === 'malla') return '<i class="ce-chip is-mesh"></i>';
      return '<i class="ce-chip is-screen"></i>';
    };
    const kindName = (r: Ref) =>
      r.kind === 'objeto' ? OBJECT_ROLE_NAME[this.L.objects[r.i]!.role] : r.kind === 'tapar' ? 'Tapar' : r.kind === 'malla' ? 'Curva' : 'Pantalla';
    const rows = this.refs()
      .map((r) => {
        const cur = sameRef(r, this.sel);
        const label =
          this.renaming && sameRef(this.renaming, r)
            ? `<input name="item-name" maxlength="24" value="${escapeXml(r.kind === 'cara' ? (this.L.faces[r.i]?.name ?? '') : this.name(r))}" aria-label="Nombre">`
            : `<span>${escapeXml(this.name(r))}</span>`;
        return `<li data-ref="${r.kind}:${r.i}" class="${cur ? 'is-sel' : ''}">${icon(r)}${label}<small>${kindName(r)}</small></li>`;
      })
      .join('');
    const sel = this.sel;
    let props = '';
    if (sel.kind === 'objeto' && this.L.objects[sel.i]) {
      const o = this.L.objects[sel.i]!;
      const clase = objectClass(o);
      props = `<label class="ce-field">Es
        <select name="clase" data-testid="calib-clase">${OBJECT_CLASSES.map((c) => `<option value="${c}"${c === clase ? ' selected' : ''}>${OBJECT_CLASS_NAME[c]}</option>`).join('')}</select></label>
        <label class="ce-field">Para los juegos es
        <select name="role">${OBJECT_ROLES.map((r) => `<option value="${r}"${r === o.role ? ' selected' : ''}>${OBJECT_ROLE_NAME[r]}</option>`).join('')}</select></label>`;
    } else if (sel.kind === 'cara' && this.L.faces[sel.i]) {
      const or = faceOrientation(this.L.faces[sel.i]!);
      props = `<label class="ce-field">Esta superficie es
        <select name="orientacion" data-testid="calib-orientacion">
          <option value="vertical"${or === 'vertical' ? ' selected' : ''}>De pie (pared, frente)</option>
          <option value="horizontal"${or === 'horizontal' ? ' selected' : ''}>Acostada (mesa, tapa, piso)</option>
        </select></label>`;
    } else if (sel.kind === 'pared') {
      const e = this.L.escala;
      props = `<p class="ce-field">Medidas de la pared (cm)</p>
        <div class="ce-row ce-measure">
          <input name="ancho" inputmode="decimal" placeholder="Ancho" aria-label="Ancho en cm" data-testid="calib-ancho" value="${e ? e.anchoCm : ''}">
          <span>×</span>
          <input name="alto" inputmode="decimal" placeholder="Alto" aria-label="Alto en cm" data-testid="calib-alto" value="${e ? e.altoCm : ''}">
        </div>
        <div class="ce-row">
          <button type="button" data-act="a4" class="ce-btn" title="Pega una hoja A4 en la pared y trázala como objeto llamado Hoja A4">Medir con hoja A4</button>
          ${e ? '<button type="button" data-act="unmeasure" class="ce-btn">Quitar medidas</button>' : ''}
        </div>
        ${e ? `<p class="ce-note">${e.fuente === 'a4' ? 'Medida con la hoja A4' : 'Medida a mano'}: ${fmtCm(e.anchoCm)} × ${fmtCm(e.altoCm)}</p>` : ''}`;
    }
    const actions =
      sel.kind === 'pared'
        ? `<button type="button" data-act="reset" class="ce-btn">Volver a cero<kbd>R</kbd></button>
           <button type="button" data-act="mesh" class="ce-btn" data-testid="calib-mesh" title="Para superficies curvas: globo, carpa, columna">${this.L.mesh ? 'Malla curva' : 'Curvar'}<kbd>K</kbd></button>`
        : sel.kind === 'malla'
          ? `<button type="button" data-act="reset" class="ce-btn">Aplanar<kbd>R</kbd></button>
             <button type="button" data-act="remove" class="ce-btn ce-danger">Quitar malla<kbd>Supr</kbd></button>`
          : `${sel.kind !== 'tapar' ? '<button type="button" data-act="rename" class="ce-btn">Renombrar</button>' : ''}
           ${sel.kind === 'cara' ? '<button type="button" data-act="reset" class="ce-btn">Al centro<kbd>R</kbd></button>' : ''}
           <button type="button" data-act="remove" class="ce-btn ce-danger">Borrar<kbd>Supr</kbd></button>`;
    this.layers.innerHTML = `
      <div class="ce-montaje">
        <label class="ce-field">Montaje
          <select name="montaje" data-testid="calib-montaje">${montajes.map((m) => `<option value="${escapeXml(m.id)}"${m.id === st.montaje ? ' selected' : ''}>${escapeXml(m.name)}</option>`).join('')}</select>
        </label>
        <input name="montaje-name" maxlength="32" value="${escapeXml(current?.name ?? '')}" aria-label="Nombre del montaje">
        <div class="ce-row">
          <button type="button" data-act="m-new" class="ce-btn" title="Montaje vacío">Nuevo</button>
          <button type="button" data-act="m-copy" class="ce-btn" title="Copia de este montaje">Duplicar</button>
          <button type="button" data-act="m-del" class="ce-btn ce-danger" ${montajes.length > 1 ? '' : 'disabled'}>${this.confirmDelete ? '¿Seguro?' : 'Borrar'}</button>
        </div>
      </div>
      <p class="ce-title">Superficies</p>
      <ul class="ce-list">${rows}</ul>
      <div class="ce-props">${props}<div class="ce-row">${actions}</div></div>`;
  }

  private renderHint(): void {
    if (this.overlay.hidden) return;
    let text: string;
    if (this.flashText) text = this.flashText;
    else if (this.draft) text = 'Clic en cada punto · clic en el primero, doble clic o Enter para cerrar · Retroceso borra un punto · Esc la deja';
    else if (this.tool === 'objeto-rect' || this.tool === 'tapar-rect') text = 'Arrastra sobre la pared para dibujar el rectángulo · Esc: volver a Mover';
    else if (this.tool === 'objeto-libre' || this.tool === 'tapar-libre') text = 'Clic en el primer punto de la forma';
    else if (this.sel.kind === 'malla')
      text = 'Malla curva: arrastra cada punto hasta que la cuadrícula siga la curva del objeto · flechas: ajuste fino · Tab: otro punto · R: aplanar · Supr: quitar';
    else if (this.isQuad(this.sel)) text = `${this.name(this.sel)}: arrastra cada esquina hasta el borde real · flechas: ajuste fino (Shift ×10) · Tab: otra esquina · P: otra superficie`;
    else if (this.mode === 'transformar') text = 'Transformar: arrastra por dentro para mover, las manijas para escalar, el círculo para girar · Q: puntos';
    else text = 'Puntos: arrastra cada punto · por dentro mueve la forma · Q: transformar · Supr: borrar';
    if (this.padOn && !this.flashText) text += ' · Mando: stick mueve el cursor · cruz: ajuste de a 1 px · A agarra · X otro punto · Y herramientas · LB/RB superficie · Start guarda';
    this.hint.textContent = text;
  }
}

// ─── Geometría ───

const round = (n: number) => Math.round(n * 1e5) / 1e5;

function parseRef(s: string): Ref {
  const [kind, i] = s.split(':');
  return { kind: kind as Kind, i: Number(i) };
}

function bbox(pts: Point[]): Box {
  return {
    x1: Math.min(...pts.map((p) => p.x)),
    y1: Math.min(...pts.map((p) => p.y)),
    x2: Math.max(...pts.map((p) => p.x)),
    y2: Math.max(...pts.map((p) => p.y)),
  };
}

function centroid(pts: Point[]): Point {
  return { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length };
}

/** Manijas de la caja: 0-3 esquinas (horario desde arriba-izq), 4-7 lados (arriba, der, abajo, izq), 8 girar. */
function transformHandles(b: Box): Point[] {
  const mx = (b.x1 + b.x2) / 2;
  const my = (b.y1 + b.y2) / 2;
  return [
    { x: b.x1, y: b.y1 },
    { x: b.x2, y: b.y1 },
    { x: b.x2, y: b.y2 },
    { x: b.x1, y: b.y2 },
    { x: mx, y: b.y1 },
    { x: b.x2, y: my },
    { x: mx, y: b.y2 },
    { x: b.x1, y: my },
    { x: mx, y: b.y1 - 40 },
  ];
}

/** Escala los puntos llevando la manija `h` hasta `p` (el lado o la esquina opuesta queda quieta). */
function scaleBox(orig: Point[], b: Box, h: number, p: Point): Point[] {
  const moveX1 = h === 0 || h === 3 || h === 7;
  const moveX2 = h === 1 || h === 2 || h === 5;
  const moveY1 = h === 0 || h === 1 || h === 4;
  const moveY2 = h === 2 || h === 3 || h === 6;
  const nb = { ...b };
  if (moveX1) nb.x1 = Math.min(p.x, b.x2 - 8);
  if (moveX2) nb.x2 = Math.max(p.x, b.x1 + 8);
  if (moveY1) nb.y1 = Math.min(p.y, b.y2 - 8);
  if (moveY2) nb.y2 = Math.max(p.y, b.y1 + 8);
  const sx = (nb.x2 - nb.x1) / Math.max(1, b.x2 - b.x1);
  const sy = (nb.y2 - nb.y1) / Math.max(1, b.y2 - b.y1);
  return orig.map((q) => ({ x: nb.x1 + (q.x - b.x1) * sx, y: nb.y1 + (q.y - b.y1) * sy }));
}

/** ¿El punto está dentro del polígono? (regla par-impar) */
function inside(poly: Point[], p: Point): boolean {
  let ok = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) ok = !ok;
  }
  return ok;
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

/** 420 → "4,2 m"; 85 → "85 cm". */
function fmtCm(cm: number): string {
  return cm >= 100 ? `${(cm / 100).toFixed(cm % 100 ? 1 : 0).replace('.', ',')} m` : `${cm} cm`;
}
