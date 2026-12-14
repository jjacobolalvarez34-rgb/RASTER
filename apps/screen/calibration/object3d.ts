// Etapa 7: asistente "Objeto 3D" del editor de calibración (tecla D). El operador pone las
// medidas de una caja real (ancho × alto × fondo en cm) y lleva 6 u 8 marcas a sus esquinas
// en la pared. Con eso RASTER calcula dónde está el proyector (projector3d.ts) y crea solas
// las caras que se ven, como caras de calibración normales (el mismo sistema de la Etapa 3).
// La cuenta está en @raster/shared (solveBox); aquí solo la pantalla.
// Etapa 8: si el objeto está hecho en Blender (u otro programa 3D), se carga su modelo glTF: toma
// las medidas de su caja y dibuja la forma real encima de la pared para alinear las marcas a ojo.

import {
  BOX_CORNERS,
  BOX_EDGES,
  BOX_NAME_MAX,
  defaultBoxMarks,
  featureEdges,
  MIN_POINTS,
  modelToBox,
  parseGltf,
  projectEdges,
  solveBox,
  type BoxFace,
  type BoxSolve,
  type CalibrationSolid,
  type Vec2,
  type Vec3,
} from '@raster/shared';
import { escapeXml } from './output.ts';

const SVG = 'http://www.w3.org/2000/svg';
/** Radio (px) para agarrar una marca. */
const GRAB = 26;
/** Archivos de modelo más grandes no hacen falta para alinear (y en un PC sin gráfica pesan). */
const MODEL_MAX_BYTES = 30 * 1024 * 1024;
/** Aristas del modelo que se dibujan como mucho. */
const MODEL_MAX_EDGES = 3000;
const clampDim = (v: number) => Math.min(2000, Math.max(1, Math.round(v)));

/** Un modelo cargado: su forma en 0–1 de su caja, así se estira con las medidas que se escriban. */
interface LoadedModel {
  file: string;
  /** Solo los vértices de las aristas que se dibujan. */
  unit: Vec3[];
  edges: [number, number][];
}

export interface Object3DCallbacks {
  /** Caras listas para sumar al montaje, y el objeto medido (para sombras y relieve). */
  onCreate(faces: BoxFace[], solid: CalibrationSolid): void;
  onClose(): void;
}

export class Object3DTool {
  readonly root = document.createElement('div');
  private readonly svg = document.createElementNS(SVG, 'svg');
  private readonly panel = document.createElement('div');
  private name = 'Caja';
  private dims = { w: 60, h: 40, d: 30 };
  /** Las 8 marcas (0–1). Se recuerdan entre una apertura y otra. */
  private marks: Vec2[] = defaultBoxMarks(60, 40, 30, innerWidth / innerHeight);
  private used = [true, true, true, true, true, true, true, true];
  private sel = 0;
  private drag: { i: number; dx: number; dy: number } | null = null;
  /** H o "Plegar": el panel queda en una tira (nombre, estado y botones) para ver las marcas. */
  private folded = false;
  private slots = 6;
  private last: BoxSolve = { ok: false, reason: '' };
  private model: LoadedModel | null = null;

  constructor(private readonly cb: Object3DCallbacks) {
    this.root.className = 'o3d';
    this.root.hidden = true;
    this.root.dataset.testid = 'o3d';
    this.svg.setAttribute('class', 'o3d-wire');
    this.svg.setAttribute('aria-hidden', 'true');
    this.panel.className = 'o3d-panel';
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-label', 'Objeto 3D');
    this.root.append(this.svg, this.panel);
    document.body.append(this.root);

    this.root.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('.o3d-panel')) return;
      e.preventDefault();
      const i = this.nearest({ x: e.clientX, y: e.clientY });
      if (i < 0) return;
      this.root.setPointerCapture?.(e.pointerId);
      const m = this.px(this.marks[i]!);
      this.sel = i;
      this.used[i] = true;
      this.drag = { i, dx: m.x - e.clientX, dy: m.y - e.clientY };
      this.render();
    });
    this.root.addEventListener('pointermove', (e) => {
      if (!this.drag) return;
      this.marks[this.drag.i] = this.norm({ x: e.clientX + this.drag.dx, y: e.clientY + this.drag.dy });
      this.render(false);
    });
    const up = () => {
      if (!this.drag) return;
      this.drag = null;
      this.render();
    };
    this.root.addEventListener('pointerup', up);
    this.root.addEventListener('pointercancel', up);
    this.panel.addEventListener('input', (e) => this.onInput(e));
    this.panel.addEventListener('click', (e) => this.onClick(e));
    window.addEventListener('resize', () => this.active && this.render());
  }

  get active(): boolean {
    return !this.root.hidden;
  }

  /** `slots`: cuántas caras caben todavía en el montaje. */
  open(slots: number): void {
    this.slots = slots;
    this.root.hidden = false;
    // El editor de abajo no se usa mientras tanto: su barra y su lista no tapan la caja.
    document.body.classList.add('o3d-on');
    this.render();
    this.panel.querySelector<HTMLInputElement>('[name="w"]')?.focus();
  }

  close(): void {
    if (!this.active) return;
    this.root.hidden = true;
    document.body.classList.remove('o3d-on');
    this.drag = null;
    this.cb.onClose();
  }

  /** Teclas mientras está abierto. Devuelve true si la usó. */
  key(e: KeyboardEvent): boolean {
    const typing = e.target instanceof HTMLInputElement;
    if (e.code === 'Escape') {
      e.preventDefault();
      this.close();
      return true;
    }
    if (e.code === 'Enter') {
      e.preventDefault();
      this.create();
      return true;
    }
    if (typing) return false;
    if (e.code === 'KeyH') {
      this.folded = !this.folded;
      this.render();
      return true;
    }
    if (e.code === 'Tab') {
      e.preventDefault();
      this.sel = (this.sel + (e.shiftKey ? 7 : 1)) % 8;
      this.render();
      return true;
    }
    if (e.code.startsWith('Digit') && +e.key >= 1 && +e.key <= 8) {
      this.sel = +e.key - 1;
      this.render();
      return true;
    }
    if (e.code === 'KeyX' || e.code === 'Delete') {
      this.toggle(this.sel);
      return true;
    }
    if (e.code.startsWith('Arrow')) {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      const p = this.px(this.marks[this.sel]!);
      if (e.code === 'ArrowLeft') p.x -= step;
      if (e.code === 'ArrowRight') p.x += step;
      if (e.code === 'ArrowUp') p.y -= step;
      if (e.code === 'ArrowDown') p.y += step;
      this.marks[this.sel] = this.norm(p);
      this.used[this.sel] = true;
      this.render(false);
      return true;
    }
    return true; // el resto de las teclas del editor no aplican aquí
  }

  // ─── Acciones ───

  private create(): void {
    const r = this.last;
    if (!r.ok) return this.say(r.reason);
    if (r.faces.length > this.slots) return this.say(this.slots ? `Solo caben ${this.slots} caras más: borra alguna antes` : 'Ya hay 6 caras: borra alguna antes');
    this.cb.onCreate(r.faces, { name: r.name, ...this.dims, P: r.P });
    this.close();
  }

  private toggle(i: number): void {
    this.used[i] = !this.used[i];
    this.render();
  }

  /** Vuelve a poner las marcas de partida con las medidas actuales. */
  private reset(): void {
    this.marks = defaultBoxMarks(this.dims.w, this.dims.h, this.dims.d, innerWidth / innerHeight);
    this.used = this.used.map(() => true);
    this.render();
  }

  /** Carga un modelo glTF (.glb, o .gltf con todo dentro): medidas, nombre y forma. */
  async loadModel(file: File): Promise<void> {
    if (file.size > MODEL_MAX_BYTES) return this.say('El modelo pesa más de 30 MB: simplifícalo o expórtalo sin texturas');
    const r = parseGltf(await file.arrayBuffer());
    if (!r.ok) return this.say(r.reason);
    const box = modelToBox(r.mesh);
    const all = featureEdges(box.vertices, r.mesh.indices, 35, MODEL_MAX_EDGES);
    // Quedarse solo con los vértices que usan las aristas, en 0–1 de la caja.
    const remap = new Map<number, number>();
    const unit: Vec3[] = [];
    const at = (i: number) => {
      let j = remap.get(i);
      if (j === undefined) {
        const v = box.vertices[i]!;
        j = unit.push({ x: box.w ? v.x / box.w : 0, y: box.h ? v.y / box.h : 0, z: box.d ? v.z / box.d : 0 }) - 1;
        remap.set(i, j);
      }
      return j;
    };
    const edges = all.map(([a, b]) => [at(a), at(b)] as [number, number]);
    this.model = { file: file.name, unit, edges };
    this.dims = { w: clampDim(box.w), h: clampDim(box.h), d: clampDim(box.d) };
    this.name = file.name.replace(/\.(glb|gltf)$/i, '').slice(0, BOX_NAME_MAX).trim() || 'Modelo';
    this.reset();
    const big = Math.max(box.w, box.h, box.d) > 2000;
    this.say(big ? 'El modelo mide más de 20 m: revisa la escala al exportar (glTF va en metros)' : `Modelo cargado: ${this.dims.w} × ${this.dims.h} × ${this.dims.d} cm. Revisa que sean las medidas reales`);
  }

  private onInput(e: Event): void {
    const t = e.target as HTMLInputElement;
    if (t.name === 'model') {
      const f = t.files?.[0];
      t.value = '';
      if (f) void this.loadModel(f);
      return;
    }
    if (t.name === 'name') this.name = t.value.trim() || 'Caja';
    else if (t.name === 'w' || t.name === 'h' || t.name === 'd') this.dims[t.name] = Number(t.value);
    else if (t.name === 'use') return this.toggle(Number(t.value));
    this.render(false);
  }

  private onClick(e: MouseEvent): void {
    const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'create') this.create();
    else if (act === 'cancel') this.close();
    else if (act === 'reset') this.reset();
    else if (act === 'fold') {
      this.folded = !this.folded;
      this.render();
    }
    else if (act === 'unmodel') {
      this.model = null;
      this.render();
    }
    else if (act?.startsWith('sel:')) {
      this.sel = Number(act.slice(4));
      this.render();
    }
  }

  // ─── Cuenta y dibujo ───

  private vw = () => innerWidth;
  private vh = () => innerHeight;
  private px = (p: Vec2): Vec2 => ({ x: p.x * this.vw(), y: p.y * this.vh() });
  private norm = (p: Vec2): Vec2 => ({ x: Math.round((p.x / this.vw()) * 1e5) / 1e5, y: Math.round((p.y / this.vh()) * 1e5) / 1e5 });

  private nearest(p: Vec2): number {
    let best = -1, dist = GRAB;
    this.marks.forEach((m, i) => {
      const q = this.px(m);
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < dist) {
        dist = d;
        best = i;
      }
    });
    return best;
  }

  private sayText = '';
  private sayTimer = 0;
  private say(text: string): void {
    this.sayText = text;
    clearTimeout(this.sayTimer);
    this.sayTimer = window.setTimeout(() => {
      this.sayText = '';
      if (this.active) this.render(false);
    }, 3000);
    this.render(false);
  }

  /** `full`: rehacer también el panel (no mientras se escribe ni se arrastra, para no perder el foco). */
  private render(full = true): void {
    const { w, h, d } = this.dims;
    this.last = solveBox(this.name, w, h, d, this.marks.map((m, i) => (this.used[i] ? m : null)));
    this.drawWire();
    if (full || !this.panel.childElementCount) this.drawPanel();
    else this.drawStatus();
    this.dock();
  }

  /**
   * El panel va del lado donde tapa menos marcas (a la derecha si empatan): así las esquinas de
   * atrás no quedan debajo (captura del dueño a 1366 × 768: tapaba la 2, la 3, la 6 y la 7).
   */
  private dock(): void {
    const W = this.vw();
    const band = this.panel.offsetWidth + 30;
    let right = 0;
    let left = 0;
    this.marks.forEach((m, i) => {
      if (!this.used[i] && i !== this.sel) return;
      const x = this.px(m).x;
      if (x > W - band) right++;
      if (x < band) left++;
    });
    // Mientras se arrastra no cambia de lado (saltaría bajo el dedo).
    if (!this.drag) this.panel.classList.toggle('is-left', right > left);
    this.panel.classList.toggle('is-folded', this.folded);
  }

  private drawWire(): void {
    const W = this.vw(), H = this.vh();
    this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const r = this.last;
    const P = (p: Vec2) => `${(p.x * W).toFixed(1)},${(p.y * H).toFixed(1)}`;
    let out = '';
    if (r.ok) {
      // Caras que se van a crear, rellenas; el alambre entero, encima.
      for (const f of r.faces) out += `<polygon class="o3d-face${f.orientacion === 'horizontal' ? ' is-top' : ''}" points="${f.corners.map(P).join(' ')}"/>`;
      // La forma del modelo cargado, en un solo trazo (miles de líneas sueltas pesan).
      if (this.model) {
        const { w, h, d } = this.dims;
        const verts = this.model.unit.map((v) => ({ x: v.x * w, y: v.y * h, z: v.z * d }));
        let path = '';
        for (const [a, b] of projectEdges(r.P, verts, this.model.edges)) path += `M${(a.x * W).toFixed(1)} ${(a.y * H).toFixed(1)}L${(b.x * W).toFixed(1)} ${(b.y * H).toFixed(1)}`;
        if (path) out += `<path class="o3d-model" d="${path}"/>`;
      }
      for (const [a, b] of r.edges) out += `<line class="o3d-edge" x1="${(a.x * W).toFixed(1)}" y1="${(a.y * H).toFixed(1)}" x2="${(b.x * W).toFixed(1)}" y2="${(b.y * H).toFixed(1)}"/>`;
    } else {
      // Sin cuenta todavía: las marcas unidas como caja, en punteado.
      for (const [a, b] of BOX_EDGES) {
        const p = this.px(this.marks[a]!), q = this.px(this.marks[b]!);
        out += `<line class="o3d-edge is-draft" x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${q.x.toFixed(1)}" y2="${q.y.toFixed(1)}"/>`;
      }
    }
    this.marks.forEach((m, i) => {
      const p = this.px(m);
      const cls = ['o3d-mark', i < 4 ? 'is-front' : 'is-back', this.used[i] ? '' : 'is-off', i === this.sel ? 'is-sel' : ''].filter(Boolean).join(' ');
      out += `<g class="${cls}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><circle r="13"/><text dy="5">${i + 1}</text></g>`;
    });
    this.svg.innerHTML = out;
  }

  private status(): { text: string; ok: boolean } {
    if (this.sayText) return { text: this.sayText, ok: false };
    const r = this.last;
    if (!r.ok) return { text: r.reason, ok: false };
    const px = Math.round(r.error * Math.hypot(this.vw(), this.vh()) / Math.SQRT2);
    const fit = px <= 3 ? 'calza muy bien' : px <= 10 ? 'calza bien' : 'calza mal: revisa las marcas o las medidas';
    return { text: `Error ${px} px (${fit}) · ${r.faces.length} ${r.faces.length === 1 ? 'cara' : 'caras'}: ${r.faces.map((f) => f.name.split(' · ')[1]).join(', ')}`, ok: px <= 10 };
  }

  private drawStatus(): void {
    const el = this.panel.querySelector<HTMLElement>('.o3d-status');
    const s = this.status();
    if (el) {
      el.textContent = s.text;
      el.classList.toggle('is-ok', s.ok);
    }
    this.panel.querySelectorAll<HTMLElement>('[data-act^="sel:"]').forEach((b, i) => b.classList.toggle('is-sel', i === this.sel));
  }

  private drawPanel(): void {
    const { w, h, d } = this.dims;
    const s = this.status();
    const n = this.used.filter(Boolean).length;
    const corners = BOX_CORNERS.map(
      (label, i) => `<li class="${i === this.sel ? 'is-sel' : ''}">
        <input type="checkbox" name="use" value="${i}" ${this.used[i] ? 'checked' : ''} aria-label="Usar esquina ${i + 1}" />
        <button type="button" class="o3d-corner" data-act="sel:${i}"><b>${i + 1}</b> ${label}</button></li>`,
    ).join('');
    this.panel.innerHTML = `
      <div class="o3d-head"><h2>Objeto 3D</h2><button type="button" class="ce-btn" data-act="fold" aria-expanded="${!this.folded}">${this.folded ? 'Abrir' : 'Plegar'}<kbd>H</kbd></button></div>
      <p class="o3d-help">Mide la caja real y lleva cada marca a su esquina en la pared. Hacen falta ${MIN_POINTS} de 8 (van ${n}); quita la que no se vea.</p>
      <label class="ce-field">Nombre<input name="name" value="${escapeXml(this.name)}" maxlength="${BOX_NAME_MAX}" /></label>
      <div class="o3d-dims">
        <label class="ce-field">Ancho cm<input name="w" type="number" min="1" max="2000" value="${w}" /></label>
        <label class="ce-field">Alto cm<input name="h" type="number" min="1" max="2000" value="${h}" /></label>
        <label class="ce-field">Fondo cm<input name="d" type="number" min="1" max="2000" value="${d}" /></label>
      </div>
      <div class="o3d-modelrow">
        <label class="ce-btn o3d-load">Cargar modelo (.glb)<input type="file" name="model" accept=".glb,.gltf" data-testid="o3d-model" hidden /></label>
        ${this.model ? `<span class="o3d-modelname">${escapeXml(this.model.file)}</span><button type="button" class="ce-btn" data-act="unmodel">Quitar</button>` : '<span class="o3d-modelname">Si el objeto está en Blender, carga su glTF: toma las medidas y dibuja su forma</span>'}
      </div>
      <ol class="o3d-corners">${corners}</ol>
      <p class="o3d-status${s.ok ? ' is-ok' : ''}" role="status">${escapeXml(s.text)}</p>
      <p class="o3d-keys">Arrastra · Tab o 1–8 elige · flechas mueven (Mayús ×10) · X quita · H pliega el panel</p>
      <div class="o3d-actions">
        <button type="button" class="ce-btn" data-act="reset">Volver a ubicar</button>
        <button type="button" class="ce-btn" data-act="cancel">Cancelar<kbd>Esc</kbd></button>
        <button type="button" class="ce-btn ce-main" data-act="create" data-testid="o3d-create">Crear caras<kbd>Enter</kbd></button>
      </div>`;
  }
}
