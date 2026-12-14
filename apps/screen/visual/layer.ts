// Capa de RASTER VISUAL en la pantalla (Etapa 4). Va dentro del escenario, así la deforma la misma
// calibración que todo lo demás (pared, malla, máscaras: Etapa 3).
//
// Se ve cuando el servidor dice que está prendida y no hay nada más importante: una partida, un
// juego invitado, el editor de calibración o el menú de inicio. El micrófono se pide al mostrarse
// y se suelta al esconderse.

import {
  artCells,
  artText,
  renderArtCells,
  VISUAL_SCENE_NAME,
  type CalibrationFace,
  type CalibrationSolid,
  type ArtCells,
  type Quad,
  type StudioArt,
  type StudioState,
  type VisualState,
} from '@raster/shared';
import { StudioSource } from '@raster/brand';
import { Listener } from './audio.ts';
import { FaceLights } from './facelight.ts';
import { FH, FW, newSceneState, SCENES, type SceneState } from './scenes.ts';

const FRAME_MS = 33;

export class VisualLayer {
  readonly el: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly img: ImageData | null;
  private readonly label: HTMLElement;
  private readonly note: HTMLElement;
  private readonly listener = new Listener();
  private state: VisualState | null = null;
  private blocked = true;
  private st: SceneState = newSceneState();
  private sceneNow = '';
  private raf = 0;
  private last = 0;
  /** Cada cuánto se dibuja (ms): ~30 por segundo, ~20 en el modo liviano. */
  private frameMs = FRAME_MS;
  private lastT = 0;
  /** Etapa 7: las caras del objeto se iluminan con una luz que gira (en vez de quedar en negro). */
  private readonly faceLights = new FaceLights();
  /** Estudio (Etapa 8): artes e imágenes del lugar, y de dónde bajar las imágenes. */
  private studio: StudioState = { assets: [], arts: [] };
  private studioBase = '';
  /** Imágenes, GIF y videos del Estudio, por id (se bajan una vez; los videos se pausan si no se ven). */
  private readonly sources = new Map<string, StudioSource>();
  private logo: { key: string; cells: ArtCells } | null = null;
  /** Artes que muestran las capas del mapping (D-053): cada uno en su lienzo chico. */
  private readonly faceArts = new Map<string, { canvas: HTMLCanvasElement; img: ImageData | null; cells: { key: string; cells: ArtCells } | null; t: number }>();
  private labelKey = '';
  private facesOf: (() => { faces: readonly CalibrationFace[]; quads: readonly Quad[]; solids?: readonly CalibrationSolid[] }) | null = null;

  constructor(stage: HTMLElement) {
    this.el = document.createElement('section');
    this.el.className = 'visual';
    this.el.dataset.testid = 'visual';
    this.el.setAttribute('aria-label', 'RASTER VISUAL');
    this.el.hidden = true;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'visual-canvas';
    this.canvas.width = FW;
    this.canvas.height = FH;
    this.ctx = this.canvas.getContext('2d');
    this.img = this.ctx?.createImageData(FW, FH) ?? null;
    const leds = document.createElement('div');
    leds.className = 'fx-leds';
    const vignette = document.createElement('div');
    vignette.className = 'fx-vignette';
    this.label = document.createElement('p');
    this.label.className = 'visual-label';
    this.note = document.createElement('p');
    this.note.className = 'visual-note';
    this.note.hidden = true;
    this.el.append(this.canvas, leds, vignette, this.label, this.note);
    stage.append(this.el);
  }

  /** De dónde sacar las caras calibradas y dónde caen (en píxeles de la ventana). */
  setFaces(get: () => { faces: readonly CalibrationFace[]; quads: readonly Quad[]; solids?: readonly CalibrationSolid[] }): void {
    this.facesOf = get;
  }

  /** Artes del Estudio y la dirección del servidor (para bajar las imágenes). */
  setStudio(state: StudioState, base: string): void {
    this.studio = state;
    this.studioBase = base;
    for (const [id, src] of this.sources)
      if (!state.assets.some((a) => a.id === id)) {
        src.dispose();
        this.sources.delete(id);
      }
    this.sync();
  }

  /** El arte que hay que mostrar ahora (si el pedido de visuales trae uno que existe). */
  private art(): StudioArt | null {
    const id = this.state?.art;
    return (id && this.studio.arts.find((a) => a.id === id)) || null;
  }

  /** La fuente de una imagen o video (se crea la primera vez que hace falta). */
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
      src = new StudioSource(`${this.studioBase}/estudio/${id}`, asset.mime);
      this.sources.set(id, src);
    }
    return src;
  }

  /** La imagen y el texto del arte hechos celdas (se rehace si cambia el cuadro, el texto o el tamaño). */
  private logoFor(art: StudioArt): ArtCells | null {
    const text = artText(art, new Date());
    const frame = art.asset ? this.source(art.asset)?.frame(FW, FH) : null;
    if (art.asset && !frame) return null;
    if (frame) this.el.dataset.frame = String(frame.version);
    const key = JSON.stringify([art.asset, frame?.version, text, art.size]);
    if (this.logo?.key === key) return this.logo.cells;
    this.logo = { key, cells: artCells(frame ?? null, text, FW, FH, art.size) };
    return this.logo.cells;
  }

  /** Un arte del Estudio dibujado para una capa (una vez por cuadro aunque lo usen varias). */
  private faceArt(id: string, t: number, lv: ReturnType<Listener['read']>): HTMLCanvasElement | null {
    const art = this.studio.arts.find((a) => a.id === id);
    if (!art) return null;
    let fa = this.faceArts.get(id);
    if (!fa) {
      const canvas = document.createElement('canvas');
      canvas.width = FW;
      canvas.height = FH;
      fa = { canvas, img: canvas.getContext('2d')?.createImageData(FW, FH) ?? null, cells: null, t: -1 };
      this.faceArts.set(id, fa);
    }
    if (fa.t === t || !fa.img) return fa.canvas;
    fa.t = t;
    const text = artText(art, new Date());
    const src = art.asset ? this.source(art.asset) : null;
    src?.setActive(true);
    const frame = src ? src.frame(FW, FH) : null;
    if (art.asset && !frame) return fa.canvas;
    const key = JSON.stringify([art.asset, frame?.version, text, art.size]);
    if (fa.cells?.key !== key) fa.cells = { key, cells: artCells(frame ?? null, text, FW, FH, art.size) };
    const px = fa.img.data;
    px.fill(0);
    renderArtCells(px, FW, FH, fa.cells.cells, art, t, lv);
    fa.canvas.getContext('2d')?.putImageData(fa.img, 0, 0);
    return fa.canvas;
  }

  /** Se está viendo (el fondo de la sala se detiene mientras tanto). */
  get showing(): boolean {
    return !this.el.hidden;
  }

  setState(state: VisualState): void {
    this.state = state;
    this.sync();
  }

  /** Hay algo más importante en pantalla (partida, juego invitado, calibración, inicio). */
  /** Modo liviano: menos cuadros por segundo (el movimiento sigue igual de rápido). */
  setLite(on: boolean): void {
    this.frameMs = on ? 50 : FRAME_MS;
  }

  setBlocked(blocked: boolean): void {
    if (blocked === this.blocked) return;
    this.blocked = blocked;
    this.sync();
  }

  private sync(): void {
    const show = !!this.state?.on && !this.blocked;
    const art = this.art();
    const scene = art ? (art.fondo === 'negro' ? 'latido' : art.fondo) : (this.state?.scene ?? 'latido');
    if (scene !== this.sceneNow) {
      this.sceneNow = scene;
      this.st = newSceneState();
      this.el.dataset.scene = scene;
    }
    if (art) {
      this.el.dataset.art = art.id;
      if (art.asset) this.source(art.asset);
    } else delete this.el.dataset.art;
    // Solo corre el video que se está mostrando.
    for (const [id, src] of this.sources) src.setActive(show && art?.asset === id);
    const name = art ? art.name : VISUAL_SCENE_NAME[scene];
    if (name !== this.labelKey) {
      this.labelKey = name;
      this.label.innerHTML = '<b>RASTER</b> VISUAL <span></span>';
      this.label.querySelector('span')!.textContent = `· ${name}`;
    }
    if (show === this.showing) return;
    this.el.hidden = !show;
    if (show) {
      void this.listener.start().then((live) => {
        this.el.dataset.live = String(live);
        this.note.hidden = live;
        this.note.textContent = 'Sin micrófono: ritmo de muestra';
      });
      this.last = 0;
      this.raf = requestAnimationFrame(this.frame);
    } else {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.faceLights.hide();
      this.listener.stop();
    }
  }

  private readonly frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    if (now - this.last < this.frameMs || !this.ctx || !this.img || !this.state) return;
    this.last = now;
    const t = now / 1000;
    const dt = this.lastT ? Math.min(0.1, t - this.lastT) : this.frameMs / 1000;
    this.lastT = t;
    const lv = this.listener.read(t);
    const art = this.art();
    if (!art) SCENES[this.state.scene](this.img.data, t, dt, lv, this.st);
    else {
      // Arte del Estudio: el fondo (negro o una escena más tenue) y el logo encima.
      const px = this.img.data;
      if (art.fondo === 'negro') px.fill(0);
      else {
        SCENES[art.fondo](px, t, dt, lv, this.st);
        for (let i = 3; i < px.length; i += 4) px[i] = px[i]! * 0.35;
      }
      const logo = this.logoFor(art);
      if (logo) this.el.dataset.cells = String(renderArtCells(px, FW, FH, logo, art, t, lv));
    }
    this.ctx.putImageData(this.img, 0, 0);
    const fq = this.facesOf?.();
    if (fq) this.faceLights.render(fq.faces, fq.quads, t, lv, fq.solids, this.canvas, (id) => this.faceArt(id, t, lv));
    // El rótulo late con los graves (se nota de lejos que escucha).
    this.label.style.setProperty('--beat', lv.bass.toFixed(2));
  };
}
