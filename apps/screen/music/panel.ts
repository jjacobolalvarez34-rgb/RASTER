// Música (D-096): el panel de Sonora encima de todo, como el de Steam. Se abre con F2 o con LB + RB
// juntos en el mando, sin salir del juego. Muestra lo que suena y tiene anterior, pausa, siguiente,
// volumen y "Abrir Sonora" (la ventana completa, para buscar y elegir canciones con el mando).
// Cuando cambia la canción con el panel cerrado, sale un aviso chico abajo, unos segundos.
// Regla de calma (D-054): nada parpadea; la barra de avance se mueve sola entre preguntas.

import type { MusicOrder, MusicState } from '@raster/shared';
import { moveFocusIn, type PadDir } from '../input/pad-focus.ts';

export interface MusicLink {
  open: (ack: (s: MusicState) => void) => void;
  close: () => void;
  order: (order: MusicOrder, value: number | undefined, ack: (s: MusicState) => void) => void;
}

const FOCUSABLE = 'button:not([disabled])';
/** Cada toque de volumen. */
const STEP = 0.1;
/** LB y RB cuentan como juntos si el segundo llega antes de esto. */
const CHORD_MS = 350;
const TOAST_MS = 4500;

/** "3:07" */
export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** ¿Cambió la canción? (Para el aviso; la posición y el volumen no cuentan.) */
export function songChanged(before: MusicState | null, now: MusicState): boolean {
  return !!now.available && !!now.title && (before?.title !== now.title || before?.artists !== now.artists);
}

export class MusicPanel {
  private readonly el = document.createElement('div');
  private readonly toastEl = document.createElement('div');
  private state: MusicState | null = null;
  private stateAt = 0;
  private raf = 0;
  private toastTimer = 0;
  private shoulder: { btn: 'lb' | 'rb'; at: number } | null = null;
  private waiting = false;

  constructor(
    host: HTMLElement,
    private readonly link: () => MusicLink | null,
  ) {
    this.el.className = 'music';
    this.el.hidden = true;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', 'Música');
    this.el.dataset.testid = 'music-panel';
    this.toastEl.className = 'music-toast';
    this.toastEl.hidden = true;
    this.toastEl.setAttribute('role', 'status');
    this.toastEl.dataset.testid = 'music-toast';
    host.append(this.el, this.toastEl);
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.code === 'F2') {
          e.preventDefault();
          e.stopPropagation();
          this.toggle();
          return;
        }
        if (!this.isOpen) return;
        if (e.code === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          this.close();
        } else if (e.code.startsWith('Arrow')) {
          e.preventDefault();
          e.stopPropagation();
          moveFocusIn(this.el, e.code.slice(5).toLowerCase() as PadDir, FOCUSABLE);
        }
      },
      true,
    );
    this.el.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
      if (act) this.act(act);
    });
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  open(): void {
    const link = this.link();
    this.el.hidden = false;
    this.toastEl.hidden = true;
    this.waiting = true;
    this.render();
    this.el.querySelector<HTMLElement>('[data-act="pausa"]')?.focus();
    if (!link) {
      this.waiting = false;
      this.render();
      return;
    }
    link.open((s) => {
      this.waiting = false;
      this.update(s);
      this.el.querySelector<HTMLElement>('[data-act="pausa"]')?.focus();
    });
    this.tick();
  }

  close(): void {
    if (!this.isOpen) return;
    this.el.hidden = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.link()?.close();
  }

  /** Lo que manda el servidor (cada segundo con el panel abierto; al cambiar, con él cerrado). */
  update(s: MusicState): void {
    const changed = songChanged(this.state, s);
    this.state = s;
    this.stateAt = performance.now();
    if (this.isOpen) this.render();
    else if (changed) this.toast(s);
  }

  /**
   * Mando. Con el panel cerrado solo mira LB + RB juntos (lo abre y se queda con el segundo).
   * Abierto: la cruz mueve, A elige, B o Select cierran, LB y RB bajan y suben el volumen.
   */
  onPad(button: string, pressed: boolean): boolean {
    if (!this.isOpen) {
      if (!pressed || (button !== 'lb' && button !== 'rb')) return false;
      const now = performance.now();
      const other = button === 'lb' ? 'rb' : 'lb';
      if (this.shoulder?.btn === other && now - this.shoulder.at < CHORD_MS) {
        this.shoulder = null;
        this.open();
        return true;
      }
      this.shoulder = { btn: button, at: now };
      return false;
    }
    if (!pressed) return true;
    if (button === 'b' || button === 'select') this.close();
    else if (button === 'a') (document.activeElement as HTMLElement | null)?.click();
    else if (button === 'lb') this.act('bajar');
    else if (button === 'rb') this.act('subir');
    else if (button === 'up' || button === 'down' || button === 'left' || button === 'right') moveFocusIn(this.el, button as PadDir, FOCUSABLE);
    return true;
  }

  private act(act: string): void {
    if (act === 'cerrar') return this.close();
    const link = this.link();
    if (!link || !this.state?.available) return;
    const done = (s: MusicState) => this.update(s);
    if (act === 'subir' || act === 'bajar') {
      const v = Math.round(Math.min(1, Math.max(0, this.state.volume + (act === 'subir' ? STEP : -STEP))) * 10) / 10;
      this.state = { ...this.state, volume: v };
      this.render();
      link.order('volumen', v, done);
    } else if (act === 'mostrar') {
      link.order('mostrar', undefined, done);
      this.close();
    } else if (act === 'pausa' || act === 'siguiente' || act === 'anterior') {
      if (act === 'pausa') {
        this.state = { ...this.state, playing: !this.state.playing };
        this.stateAt = performance.now();
        this.render();
      }
      link.order(act, undefined, done);
    }
  }

  /** La barra avanza sola entre una pregunta y la siguiente. */
  private tick = (): void => {
    if (!this.isOpen) return;
    this.paintProgress();
    this.raf = requestAnimationFrame(this.tick);
  };

  private position(): number {
    const s = this.state;
    if (!s) return 0;
    const run = s.playing ? performance.now() - this.stateAt : 0;
    return Math.min(s.durationMs || Infinity, s.positionMs + run);
  }

  private paintProgress(): void {
    const s = this.state;
    const bar = this.el.querySelector<HTMLElement>('.music-bar i');
    const time = this.el.querySelector<HTMLElement>('.music-time');
    if (!s || !bar || !time) return;
    const pos = this.position();
    bar.style.transform = `scaleX(${s.durationMs ? Math.min(1, pos / s.durationMs) : 0})`;
    time.textContent = s.durationMs ? `${clock(pos)} / ${clock(s.durationMs)}` : '';
  }

  private render(): void {
    const focused = (document.activeElement as HTMLElement | null)?.dataset.act;
    const s = this.state;
    const box = document.createElement('div');
    box.className = 'music-box';
    const head = `<header class="music-head"><p class="music-kicker">Música · Sonora</p><button type="button" class="music-x" data-act="cerrar" aria-label="Cerrar">F2</button></header>`;
    if (!this.link() || s?.missing) {
      box.innerHTML = `${head}<p class="music-note" data-testid="music-none">La música (Sonora) viene con RASTER para Windows. En este aparato no está.</p>`;
    } else if (this.waiting && !s?.available) {
      box.innerHTML = `${head}<p class="music-note" data-testid="music-wait">Abriendo Sonora…</p>`;
    } else if (!s?.available) {
      box.innerHTML = `${head}<p class="music-note" data-testid="music-none">No se pudo abrir Sonora en este computador. Prueba otra vez en un rato.</p>`;
    } else {
      box.innerHTML = `${head}
        <div class="music-now">
          <div class="music-cover"></div>
          <div class="music-text">
            <p class="music-title" data-testid="music-title"></p>
            <p class="music-artist"></p>
          </div>
        </div>
        <div class="music-bar" aria-hidden="true"><i></i></div>
        <p class="music-time"></p>
        <div class="music-ctrl">
          <button type="button" data-act="anterior"${s.hasPrevious ? '' : ' disabled'}>Anterior</button>
          <button type="button" class="music-play" data-act="pausa" data-testid="music-play">${s.playing ? 'Pausa' : 'Seguir'}</button>
          <button type="button" data-act="siguiente"${s.hasNext ? '' : ' disabled'}>Siguiente</button>
        </div>
        <div class="music-vol">
          <button type="button" data-act="bajar" aria-label="Bajar volumen">−</button>
          <span class="music-vol-bar" aria-label="Volumen"><i></i></span>
          <button type="button" data-act="subir" aria-label="Subir volumen">+</button>
        </div>
        <button type="button" class="music-open" data-act="mostrar" data-testid="music-show">Abrir Sonora para buscar</button>
        <p class="music-hint">Cruz y A · LB y RB: volumen · B: cerrar</p>`;
      box.querySelector('.music-title')!.textContent = s.title ?? 'Nada sonando';
      box.querySelector('.music-artist')!.textContent = s.artists ?? (s.title ? '' : 'Abre Sonora y elige algo');
      const cover = box.querySelector<HTMLElement>('.music-cover')!;
      if (s.cover) {
        const img = document.createElement('img');
        img.src = s.cover;
        img.alt = '';
        img.referrerPolicy = 'no-referrer';
        img.addEventListener('error', () => img.remove());
        cover.append(img);
      }
      box.querySelector<HTMLElement>('.music-vol-bar i')!.style.transform = `scaleX(${s.muted ? 0 : s.volume})`;
    }
    this.el.replaceChildren(box);
    this.paintProgress();
    const again = focused ? this.el.querySelector<HTMLElement>(`[data-act="${focused}"]:not([disabled])`) : null;
    (again ?? this.el.querySelector<HTMLElement>(FOCUSABLE))?.focus();
  }

  private toast(s: MusicState): void {
    this.toastEl.replaceChildren();
    const k = document.createElement('span');
    k.className = 'music-toast-k';
    k.textContent = 'Suena';
    const t = document.createElement('b');
    t.textContent = s.title ?? '';
    const a = document.createElement('span');
    a.textContent = s.artists ?? '';
    this.toastEl.append(k, t, a);
    this.toastEl.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (this.toastEl.hidden = true), TOAST_MS);
  }
}
