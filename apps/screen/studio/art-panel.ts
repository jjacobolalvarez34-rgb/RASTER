// Ventana "Arte" del inicio (D-065): el Estudio en la pantalla misma, sin el celular del operador.
// Subir una imagen, un video o una animación (o escribir un cartel), elegir cómo se mueve con la
// música, verlo como muro de LED y proyectarlo. Trae también arte de muestra hecho por RASTER
// (`public/muestras/`, generado con `scripts/arte-muestra.mjs`) para probar sin tener nada propio.
// Se maneja con mouse y teclado, o con el mando (la cruz mueve, A elige, B vuelve). Esc cierra.

import { moveFocusIn, type PadDir } from '../input/pad-focus.ts';
import {
  ART_BACKGROUNDS,
  ART_COLOR_NAME,
  ART_COLORS,
  ART_EFFECT_NAME,
  ART_EFFECTS,
  ART_TEMPLATES,
  ART_TEXT_MAX,
  artCells,
  artFromTemplate,
  artText,
  isLottieMime,
  isVideo,
  newArt,
  renderArtCells,
  VISUAL_SCENE_NAME,
  type ArtCells,
  type StudioArt,
  type StudioState,
  type VisualState,
} from '@raster/shared';
import { StudioSource } from '@raster/brand';

/** Lo que la ventana necesita de la pantalla. */
export interface ArtBridge {
  serverBase: string;
  /** Ficha de la pantalla para subir archivos (llega al conectarse). */
  packToken(): string | null;
  saveArt(art: StudioArt): void;
  deleteArt(id: string, asset: string | null): void;
  /** Prende el arte en la pared y lleva a la sala (las visuales se ven ahí). */
  project(id: string): void;
  /** Abre la comunidad para publicar este arte. */
  publish(id: string): void;
}

interface Sample {
  id: string;
  name: string;
  effect: StudioArt['effect'];
  color: StudioArt['color'];
  file?: string;
  texto?: string;
}

type PadButton = 'up' | 'down' | 'left' | 'right' | 'a' | 'b' | string;

const PW = 160, PH = 90;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function randomId(): string {
  const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
  return [...crypto.getRandomValues(new Uint8Array(8))].map((b) => abc[b % abc.length]).join('');
}

export class ArtPanel {
  private readonly el = document.createElement('div');
  private studio: StudioState = { assets: [], arts: [] };
  private visual: VisualState | null = null;
  private editing: StudioArt | null = null;
  /** Arte recién creado que el servidor todavía no ha devuelto: que falte en la lista no significa que lo borraron. */
  private fresh = '';
  private saveTimer = 0;
  private noteTimer = 0;
  private sureDelete = false;
  /** Mostrando las plantillas en lugar del editor. */
  private picking = false;
  private readonly sources = new Map<string, StudioSource>();
  private cells: { key: string; cells: ArtCells } | null = null;
  private raf = 0;
  private last = 0;
  private img: ImageData | null = null;

  constructor(
    host: HTMLElement,
    private readonly bridge: ArtBridge,
  ) {
    this.el.className = 'cm ar';
    this.el.hidden = true;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-modal', 'true');
    this.el.setAttribute('aria-label', 'Arte');
    this.el.dataset.testid = 'arte';
    this.el.innerHTML = `<div class="cm-box ar-box">
      <header class="cm-head">
        <div>
          <p class="cm-kicker">RASTER · Arte</p>
          <h2>Tu arte en la pared</h2>
          <p class="cm-lead">Sube una imagen, un video o una animación (o escribe un cartel), elige cómo se mueve con la música y proyéctalo.</p>
        </div>
        <button type="button" class="cm-x" data-act="close" aria-label="Cerrar">Esc</button>
      </header>
      <div class="ar-body">
        <aside class="ar-side">
          <div class="ar-new">
            <label class="cm-btn cm-btn-main ar-upload" tabindex="0" role="button">Subir imagen o video<input type="file" accept="image/png,image/jpeg,image/gif,image/webp,video/mp4,video/webm,application/json,.json" hidden data-testid="arte-file" /></label>
            <button type="button" class="cm-btn" data-act="plantillas" data-testid="arte-plantillas">Plantillas</button>
            <button type="button" class="cm-btn" data-act="cartel" data-testid="arte-cartel">Cartel de texto</button>
            <button type="button" class="cm-btn" data-act="muestras" data-testid="arte-muestras">Arte de muestra</button>
          </div>
          <p class="cm-label ar-count"></p>
          <ul class="ar-list" data-testid="arte-list"></ul>
        </aside>
        <section class="ar-editor" data-testid="arte-editor"></section>
      </div>
      <p class="cm-note" data-testid="arte-note" role="status" aria-live="polite"></p>
    </div>`;
    host.append(this.el);
    this.el.querySelector('[data-act="close"]')!.addEventListener('click', () => this.close());
    this.el.addEventListener('click', (e) => this.onClick(e));
    this.el.addEventListener('input', (e) => this.onInput(e));
    this.el.addEventListener('change', (e) => this.onChange(e));
    this.el.querySelector<HTMLElement>('.ar-upload')!.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.el.querySelector<HTMLInputElement>('[data-testid="arte-file"]')!.click();
      }
    });
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Escape' || !this.isOpen || e.defaultPrevented) return;
      e.preventDefault();
      this.close();
    });
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  open(): void {
    this.el.hidden = false;
    this.sureDelete = false;
    if (!this.editing && this.studio.arts.length) this.editing = structuredClone(this.studio.arts[this.studio.arts.length - 1]!);
    this.render();
    this.el.querySelector<HTMLElement>('.ar-upload')?.focus();
  }

  close(): void {
    this.flush();
    this.el.hidden = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    for (const s of this.sources.values()) s.setActive(false);
  }

  setStudio(s: StudioState): void {
    this.studio = s;
    for (const [id, src] of this.sources)
      if (!s.assets.some((a) => a.id === id)) {
        src.dispose();
        this.sources.delete(id);
      }
    if (s.arts.some((a) => a.id === this.fresh)) this.fresh = '';
    if (this.editing && this.editing.id !== this.fresh && !s.arts.some((a) => a.id === this.editing!.id) && !this.saveTimer) this.editing = null;
    if (this.isOpen) this.render(false);
  }

  setVisual(v: VisualState): void {
    this.visual = v;
    if (this.isOpen) this.render(false);
  }

  // ─── Mando: la cruz mueve el foco al vecino más cercano, A elige, B cierra ───

  onPad(button: PadButton, pressed: boolean): boolean {
    if (!this.isOpen) return false;
    if (!pressed) return true;
    const cur = document.activeElement as HTMLElement | null;
    if (button === 'b') this.close();
    else if (button === 'a') {
      if (cur?.matches('input[type="range"]')) return true;
      if (cur?.classList.contains('ar-upload')) this.el.querySelector<HTMLInputElement>('[data-testid="arte-file"]')!.click();
      else cur?.click();
    } else if ((button === 'left' || button === 'right') && cur?.matches('input[type="range"]')) {
      const r = cur as HTMLInputElement;
      r.value = String(Number(r.value) + (button === 'right' ? 1 : -1) * Number(r.step || 1));
      r.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (button === 'up' || button === 'down' || button === 'left' || button === 'right') this.moveFocus(button);
    return true;
  }

  private moveFocus(dir: PadDir): void {
    moveFocusIn(this.el, dir, 'button:not([disabled]), .ar-upload, input:not([type="file"]), select');
  }

  // ─── Acciones ───

  private say(text: string, bad = false): void {
    const n = this.el.querySelector<HTMLElement>('.cm-note')!;
    n.textContent = text;
    n.dataset.kind = bad ? 'error' : '';
    clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => (n.textContent = ''), 6000);
  }

  private onClick(e: Event): void {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    const act = t?.dataset.act;
    if (!act || act === 'close') return;
    if (act === 'cartel') {
      this.create(newArt(randomId(), null, 'Cartel', 'BIENVENIDOS'));
      this.say('Escribe tu texto y aprieta Proyectar.');
      this.el.querySelector<HTMLInputElement>('[name="texto"]')?.select();
    } else if (act === 'muestras') void this.samples();
    else if (act === 'plantillas') {
      this.flush();
      this.picking = true;
      this.editing = null;
      this.render();
      this.el.querySelector<HTMLElement>('[data-act^="tpl:"]')?.focus();
    } else if (act.startsWith('tpl:')) {
      const tpl = ART_TEMPLATES.find((x) => x.id === act.slice(4));
      if (!tpl) return;
      this.create(artFromTemplate(randomId(), tpl));
      this.say(`${tpl.how} Después aprieta Proyectar.`);
      this.el.querySelector<HTMLInputElement>('[name="texto"]')?.select();
    }
    else if (act.startsWith('edit:')) {
      this.flush();
      const a = this.studio.arts.find((x) => x.id === act.slice(5));
      this.editing = a ? structuredClone(a) : null;
      this.sureDelete = false;
      this.picking = false;
      this.render();
    } else if (act.startsWith('effect:') && this.editing) this.change({ effect: act.slice(7) as StudioArt['effect'] }, true);
    else if (act.startsWith('color:') && this.editing) this.change({ color: act.slice(6) as StudioArt['color'] }, true);
    else if (act === 'project' && this.editing) {
      this.flush();
      this.bridge.project(this.editing.id);
      this.close();
    } else if (act === 'publish' && this.editing) {
      this.flush();
      const id = this.editing.id;
      this.close();
      this.bridge.publish(id);
    } else if (act === 'delete' && this.editing) {
      if (!this.sureDelete) {
        this.sureDelete = true;
        this.render(false);
        return;
      }
      const { id, asset } = this.editing;
      const shared = asset ? this.studio.arts.some((a) => a.asset === asset && a.id !== id) : true;
      this.bridge.deleteArt(id, shared ? null : asset);
      this.editing = null;
      this.sureDelete = false;
      this.say('Borrado.');
      this.render();
    }
  }

  private onInput(e: Event): void {
    const t = e.target as HTMLInputElement;
    if (!this.editing) return;
    if (t.name === 'nombre') this.change({ name: t.value });
    else if (t.name === 'texto') this.change({ texto: t.value });
    else if (t.name === 'size') this.change({ size: Number(t.value) });
    else if (t.name === 'intensity') this.change({ intensity: Number(t.value) });
  }

  private onChange(e: Event): void {
    const t = e.target as HTMLInputElement;
    if (t.type === 'file') {
      const f = t.files?.[0];
      t.value = '';
      if (f) void this.upload(f, f.name.replace(/\.[a-z0-9]+$/i, ''));
      return;
    }
    if (!this.editing) return;
    if (t.name === 'fondo') this.change({ fondo: t.value as StudioArt['fondo'] }, true);
    else if (t.name === 'desde') this.change({ desde: t.value || null }, true);
    else if (t.name === 'hasta') this.change({ hasta: t.value || null }, true);
    else if (t.name === 'cuenta') this.change({ cuenta: t.value || null }, true);
  }

  private change(patch: Partial<StudioArt>, now = false): void {
    if (!this.editing) return;
    this.editing = { ...this.editing, ...patch };
    clearTimeout(this.saveTimer);
    if (now) this.flush();
    else this.saveTimer = window.setTimeout(() => this.flush(), 250);
    this.render(false);
  }

  /** Guarda ya lo que se está editando (si quedó algo pendiente). */
  private flush(): void {
    clearTimeout(this.saveTimer);
    this.saveTimer = 0;
    if (this.editing) this.bridge.saveArt(this.editing);
  }

  private create(art: StudioArt): void {
    this.flush();
    this.editing = art;
    this.fresh = art.id;
    this.sureDelete = false;
    this.picking = false;
    this.bridge.saveArt(art);
    this.render();
  }

  /** Sube un archivo al Estudio del servidor; devuelve el id de la imagen o null. */
  private async send(body: Blob, name: string): Promise<{ id: string; name: string } | null> {
    const token = this.bridge.packToken();
    if (!token) {
      this.say('Conectando con RASTER… intenta otra vez en un momento', true);
      return null;
    }
    try {
      const res = await fetch(`${this.bridge.serverBase}/estudio/subir`, {
        method: 'POST',
        headers: { 'x-raster-pantalla': token, 'x-nombre': encodeURIComponent(name) },
        body,
      });
      const r = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; asset?: { id: string; name: string } };
      if (!r.ok || !r.asset) {
        this.say(r.error ?? 'No se pudo subir el archivo', true);
        return null;
      }
      return r.asset;
    } catch {
      this.say('Sin conexión con RASTER', true);
      return null;
    }
  }

  private async upload(f: File, name: string): Promise<void> {
    this.say(`Subiendo ${f.name}…`);
    const asset = await this.send(f, name);
    if (!asset) return;
    this.create(newArt(randomId(), asset.id, asset.name));
    this.say('Lista. Elige cómo se mueve y aprieta Proyectar.');
  }

  /** Arte de muestra hecho por RASTER: las que todavía no están en el Estudio. */
  private async samples(): Promise<void> {
    this.say('Trayendo el arte de muestra…');
    let list: { imagenes: Sample[]; carteles: Sample[] };
    try {
      list = (await (await fetch('muestras/indice.json')).json()) as typeof list;
    } catch {
      return this.say('No se encontró el arte de muestra', true);
    }
    const have = new Set(this.studio.arts.map((a) => a.name));
    let added = 0;
    for (const s of list.imagenes) {
      if (have.has(s.name) || !s.file) continue;
      const blob = await fetch(`muestras/${s.file}`).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
      if (!blob) continue;
      const asset = await this.send(blob, s.name);
      if (!asset) return;
      this.bridge.saveArt({ ...newArt(randomId(), asset.id, s.name), effect: s.effect, color: s.color });
      added++;
    }
    for (const s of list.carteles) {
      if (have.has(s.name)) continue;
      this.bridge.saveArt({ ...newArt(randomId(), null, s.name, s.texto ?? s.name), effect: s.effect, color: s.color });
      added++;
    }
    this.say(added ? `Listo: ${added} ${added === 1 ? 'pieza' : 'piezas'} de muestra en tu lista.` : 'El arte de muestra ya está en tu lista.');
  }

  // ─── Dibujo ───

  private render(full = true): void {
    const arts = this.studio.arts;
    this.el.querySelector<HTMLElement>('.ar-count')!.textContent = arts.length ? `Tus artes (${arts.length})` : 'Todavía no tienes artes';
    const wallArt = this.visual?.on ? this.visual.art : null;
    this.el.querySelector<HTMLElement>('.ar-list')!.innerHTML = arts
      .map((a) => {
        const asset = a.asset ? this.studio.assets.find((x) => x.id === a.asset) : null;
        const kind = !asset ? 'Cartel' : isVideo(asset.mime) ? 'Video' : isLottieMime(asset.mime) || asset.mime === 'image/gif' ? 'Animación' : 'Imagen';
        const on = a.id === wallArt;
        return `<li><button type="button" class="ar-item${a.id === this.editing?.id ? ' is-sel' : ''}" data-act="edit:${esc(a.id)}" data-testid="arte-item"><b>${esc(a.name)}</b><small>${kind}${on ? ' · en la pared' : ''}</small></button></li>`;
      })
      .join('');
    const ed = this.el.querySelector<HTMLElement>('.ar-editor')!;
    const e = this.editing;
    if (this.picking && !e) {
      this.renderTemplates(ed);
      return;
    }
    if (!e) {
      ed.innerHTML = `<div class="ar-empty"><p>Elige un arte de la lista, sube uno nuevo o trae el <b>arte de muestra</b> para probar.</p><p class="cm-fine">Imágenes PNG, JPG, GIF o WebP (hasta 3 MB), videos MP4 o WebM (hasta 40 MB) o animaciones Lottie.</p></div>`;
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      return;
    }
    const onWall = e.id === wallArt;
    if (full || !ed.querySelector('.ar-preview')) {
      ed.innerHTML = `<div class="ar-stage"><canvas class="ar-preview" width="${PW}" height="${PH}" data-testid="arte-preview" aria-label="Vista previa como en la pared"></canvas><p class="cm-fine">Vista previa como muro de LED, con un ritmo de muestra.</p></div>
        <div class="ar-fields">
          <label class="cm-label">Nombre<input name="nombre" maxlength="40" autocomplete="off" /></label>
          <label class="cm-label">Texto (si no cabe, corre)<input name="texto" maxlength="${ART_TEXT_MAX}" autocomplete="off" placeholder="2X1 HASTA LAS 12" data-testid="arte-texto" /></label>
          <div class="ar-row"><span class="cm-label">Se mueve con la música</span><div class="cm-chips ar-effects"></div></div>
          <div class="ar-row"><span class="cm-label">Color</span><div class="cm-chips ar-colors"></div></div>
          <div class="ar-pair">
            <label class="cm-label">Tamaño<input type="range" name="size" min="20" max="95" step="5" /></label>
            <label class="cm-label">Cuánto sigue la música<input type="range" name="intensity" min="0" max="100" step="5" /></label>
          </div>
          <div class="ar-pair">
            <label class="cm-label">Fondo<select name="fondo">${ART_BACKGROUNDS.map((f) => `<option value="${f}">${f === 'negro' ? 'Negro' : `Escena ${esc(VISUAL_SCENE_NAME[f])}`}</option>`).join('')}</select></label>
            <label class="cm-label">Cuenta regresiva hasta<input type="time" name="cuenta" /></label>
          </div>
          <div class="ar-pair">
            <label class="cm-label">Sale a las<input type="time" name="desde" /></label>
            <label class="cm-label">Se va a las<input type="time" name="hasta" /></label>
          </div>
        </div>
        <div class="ar-actions">
          <button type="button" class="cm-btn" data-act="delete" data-testid="arte-borrar"></button>
          <button type="button" class="cm-btn" data-act="publish" data-testid="arte-publicar">Publicar en la comunidad</button>
          <button type="button" class="cm-btn cm-btn-main" data-act="project" data-testid="arte-proyectar"></button>
        </div>`;
    }
    const set = (name: string, v: string) => {
      const i = ed.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`);
      if (i && document.activeElement !== i) i.value = v;
    };
    set('nombre', e.name);
    set('texto', e.texto);
    set('size', String(e.size));
    set('intensity', String(e.intensity));
    set('fondo', e.fondo);
    set('cuenta', e.cuenta ?? '');
    set('desde', e.desde ?? '');
    set('hasta', e.hasta ?? '');
    const chips = (sel: string, values: readonly string[], names: Record<string, string>, cur: string, act: string) => {
      const box = ed.querySelector<HTMLElement>(sel)!;
      const html = values.map((v) => `<button type="button" class="cm-chip" data-act="${act}:${v}" aria-pressed="${v === cur}">${esc(names[v]!)}</button>`).join('');
      if (box.innerHTML !== html) {
        const focused = (document.activeElement as HTMLElement | null)?.dataset.act;
        box.innerHTML = html;
        if (focused?.startsWith(`${act}:`)) box.querySelector<HTMLElement>(`[data-act="${focused}"]`)?.focus();
      }
    };
    chips('.ar-effects', ART_EFFECTS, ART_EFFECT_NAME, e.effect, 'effect');
    chips('.ar-colors', ART_COLORS, ART_COLOR_NAME, e.color, 'color');
    const del = ed.querySelector<HTMLElement>('[data-act="delete"]')!;
    del.textContent = this.sureDelete ? '¿Borrar? otra vez' : 'Borrar';
    del.classList.toggle('is-sure', this.sureDelete);
    ed.querySelector<HTMLElement>('[data-act="project"]')!.textContent = onWall ? 'En la pared · ver' : 'Proyectar';
    if (!this.raf) this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  /** Las plantillas, cada una con su vista previa quieta (un cuadro del muro de LED). */
  private renderTemplates(ed: HTMLElement): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (ed.querySelector('.ar-templates')) return;
    ed.innerHTML = `<div class="ar-tpl-head"><h3>Plantillas</h3><p class="cm-fine">Elige una y cambia el texto o la hora. Después le puedes poner tu logo subiendo una imagen.</p></div>
      <div class="ar-templates">${ART_TEMPLATES.map(
        (t) => `<button type="button" class="ar-tpl" data-act="tpl:${esc(t.id)}" data-testid="arte-plantilla"><canvas width="${PW}" height="${PH}" aria-hidden="true"></canvas><b>${esc(t.name)}</b><small>${esc(t.how)}</small></button>`,
      ).join('')}</div>`;
    const now = new Date();
    ed.querySelectorAll<HTMLCanvasElement>('.ar-tpl canvas').forEach((c, i) => {
      const tpl = ART_TEMPLATES[i]!;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      const img = ctx.createImageData(PW, PH);
      const cells = artCells(null, artText(tpl.art, now), PW, PH, tpl.art.size);
      // En calma: así se lee el texto (en pleno golpe las partículas están desarmadas).
      renderArtCells(img.data, PW, PH, cells, tpl.art, 1.2, { bass: 0.15, treble: 0.3, beatAge: 2 });
      ctx.putImageData(img, 0, 0);
    });
  }

  /** La imagen o el video (se baja la primera vez); solo corre el que se está editando. */
  private source(id: string): StudioSource | null {
    let src = this.sources.get(id);
    if (src?.failed) {
      src.dispose();
      this.sources.delete(id);
      src = undefined;
    }
    if (!src) {
      const asset = this.studio.assets.find((a) => a.id === id);
      if (!asset) return null;
      src = new StudioSource(`${this.bridge.serverBase}/estudio/${id}`, asset.mime);
      this.sources.set(id, src);
    }
    for (const [other, s] of this.sources) s.setActive(other === id);
    return src;
  }

  /** La misma cuenta que la pared, con un ritmo de muestra (un golpe cada medio segundo). */
  private frame(now: number): void {
    this.raf = 0;
    const e = this.editing;
    const canvas = this.el.querySelector<HTMLCanvasElement>('.ar-preview');
    if (!this.isOpen || !e || !canvas) return;
    this.raf = requestAnimationFrame((t) => this.frame(t));
    if (now - this.last < 33) return;
    this.last = now;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    this.img ??= ctx.createImageData(PW, PH);
    const t = now / 1000;
    const src = e.asset ? (this.source(e.asset)?.frame(PW, PH) ?? null) : null;
    if (e.asset && !src) return;
    const text = artText(e, new Date());
    const key = JSON.stringify([e.asset, src?.version, text, e.size]);
    if (this.cells?.key !== key) this.cells = { key, cells: artCells(src, text, PW, PH, e.size) };
    const beatAge = t % 0.5;
    const lv = { bass: Math.max(0, 1 - beatAge * 2.5), treble: 0.3 + 0.2 * Math.sin(t * 3), beatAge };
    this.img.data.fill(0);
    canvas.dataset.cells = String(renderArtCells(this.img.data, PW, PH, this.cells.cells, e, t, lv));
    ctx.putImageData(this.img, 0, 0);
  }
}
