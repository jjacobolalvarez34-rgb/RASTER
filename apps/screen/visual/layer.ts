// Capa de RASTER VISUAL en la pantalla (Etapa 4). Va dentro del escenario, así la deforma la misma
// calibración que todo lo demás (pared, malla, máscaras: Etapa 3).
//
// Se ve cuando el servidor dice que está prendida y no hay nada más importante: una partida, un
// juego invitado, el editor de calibración o el menú de inicio. El micrófono se pide al mostrarse
// y se suelta al esconderse.

import { VISUAL_SCENE_NAME, type CalibrationFace, type CalibrationSolid, type Quad, type VisualState } from '@raster/shared';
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
  private lastT = 0;
  /** Etapa 7: las caras del objeto se iluminan con una luz que gira (en vez de quedar en negro). */
  private readonly faceLights = new FaceLights();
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

  /** Se está viendo (el fondo de la sala se detiene mientras tanto). */
  get showing(): boolean {
    return !this.el.hidden;
  }

  setState(state: VisualState): void {
    this.state = state;
    this.sync();
  }

  /** Hay algo más importante en pantalla (partida, juego invitado, calibración, inicio). */
  setBlocked(blocked: boolean): void {
    if (blocked === this.blocked) return;
    this.blocked = blocked;
    this.sync();
  }

  private sync(): void {
    const show = !!this.state?.on && !this.blocked;
    const scene = this.state?.scene ?? 'latido';
    if (scene !== this.sceneNow) {
      this.sceneNow = scene;
      this.st = newSceneState();
      this.el.dataset.scene = scene;
      this.label.innerHTML = `<b>RASTER</b> VISUAL <span>· ${VISUAL_SCENE_NAME[scene]}</span>`;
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
    if (now - this.last < FRAME_MS || !this.ctx || !this.img || !this.state) return;
    this.last = now;
    const t = now / 1000;
    const dt = this.lastT ? Math.min(0.1, t - this.lastT) : FRAME_MS / 1000;
    this.lastT = t;
    const lv = this.listener.read(t);
    SCENES[this.state.scene](this.img.data, t, dt, lv, this.st);
    this.ctx.putImageData(this.img, 0, 0);
    const fq = this.facesOf?.();
    if (fq) this.faceLights.render(fq.faces, fq.quads, t, lv, fq.solids);
    // El rótulo late con los graves (se nota de lejos que escucha).
    this.label.style.setProperty('--beat', lv.bass.toFixed(2));
  };
}
