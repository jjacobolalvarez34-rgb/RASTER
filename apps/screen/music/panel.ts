// Música (D-096, D-108): el panel de Sonora encima de todo, como el de Steam. Se abre con F2 o con
// LB + RB juntos en el mando (menos cuando corre un juego invitado: esos botones son suyos), sin salir del
// juego. Muestra lo que suena, lo maneja y busca canciones aquí mismo. Cuando cambia la canción con el panel cerrado, sale un aviso chico abajo, unos segundos.
// Se arma una sola vez y después solo cambian los textos: rehacerlo cada segundo lo trababa (la
// portada parpadeaba y el foco se perdía).
// Regla de calma (D-054): nada parpadea; la barra de avance se mueve sola entre preguntas.

import type { MusicOrder, MusicState } from '@raster/shared';
import { moveFocusIn, type PadDir } from '../input/pad-focus.ts';
import type { Song } from './embed.ts';

export interface MusicLink {
  open: (ack: (s: MusicState) => void) => void;
  close: () => void;
  order: (order: MusicOrder, value: number | undefined, ack: (s: MusicState) => void) => void;
  /** Sonora web (D-108): buscar, tocar de la lista y verla entera. La app no los tiene. */
  find?: (q: string) => void;
  play?: (i: number) => void;
  full?: (on: boolean) => void;
  /** Pasar a la otra forma de tener música (la app de Sonora, con cuenta, o volver a la de aquí). */
  swap?: { label: string; go: () => void };
}

const FOCUSABLE = 'button:not([disabled]):not([hidden]), input';
/** Cada toque de volumen. */
const STEP = 0.1;
/** LB y RB cuentan como juntos si el segundo llega antes de esto. */
const CHORD_MS = 350;
const TOAST_MS = 4500;
/** Para poner música sin escribir (con el mando). */
const QUICK = ['Reggaetón', 'Salsa', 'Rock en español', 'Electrónica', 'Vallenato', 'Lofi'];

const icon = (d: string) => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="${d}" fill="currentColor"/></svg>`;
const ICON = {
  prev: icon('M5 4h3v16H5zM20 4v16L9 12z'),
  next: icon('M16 4h3v16h-3zM4 4l11 8L4 20z'),
  play: icon('M6 3l15 9L6 21z'),
  pause: icon('M5 4h5v16H5zM14 4h5v16h-5z'),
};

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
  private readonly fullBar = document.createElement('div');
  private readonly $: (sel: string) => HTMLElement;
  private readonly input: HTMLInputElement;
  private state: MusicState | null = null;
  private stateAt = 0;
  private raf = 0;
  private toastTimer = 0;
  private shoulder: { btn: 'lb' | 'rb'; at: number } | null = null;
  private waiting = false;
  /** Lo buscado: la lista, y el aviso de la búsqueda ("Buscando…"). */
  private songs: Song[] = [];
  private searchNote = '';
  private before: Element | null = null;

  constructor(
    host: HTMLElement,
    private readonly link: () => MusicLink | null,
  ) {
    this.el.className = 'music';
    this.el.hidden = true;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', 'Música');
    this.el.dataset.testid = 'music-panel';
    this.el.innerHTML = `<div class="music-box">
      <header class="music-head"><p class="music-kicker">Música · Sonora</p><button type="button" class="music-x" data-act="cerrar" aria-label="Cerrar la música">Cerrar <small>F2</small></button></header>
      <p class="music-note" role="status"></p>
      <div class="music-player">
        <div class="music-now">
          <div class="music-cover"><i class="music-eq" aria-hidden="true"><b></b><b></b><b></b><b></b></i><img alt="" referrerpolicy="no-referrer" hidden /></div>
          <div class="music-text">
            <p class="music-title" data-testid="music-title"></p>
            <p class="music-artist"></p>
            <div class="music-bar" aria-hidden="true"><i></i></div>
            <p class="music-time"></p>
          </div>
        </div>
        <div class="music-ctrl">
          <button type="button" data-act="anterior" aria-label="Anterior">${ICON.prev}</button>
          <button type="button" class="music-play" data-act="pausa" data-testid="music-play" aria-label="Seguir">${ICON.play}</button>
          <button type="button" data-act="siguiente" aria-label="Siguiente">${ICON.next}</button>
          <div class="music-vol">
            <button type="button" data-act="bajar" aria-label="Bajar volumen">−</button>
            <span class="music-vol-bar" role="img" aria-label="Volumen"><i></i></span>
            <button type="button" data-act="subir" aria-label="Subir volumen">+</button>
          </div>
        </div>
        <form class="music-find" role="search">
          <input type="search" name="q" maxlength="100" autocomplete="off" placeholder="Canción o artista" aria-label="Buscar canción o artista" data-testid="music-q" />
          <button type="submit" data-testid="music-go">Buscar</button>
        </form>
        <div class="music-quick">${QUICK.map((q) => `<button type="button" data-q="${q}">${q}</button>`).join('')}</div>
        <p class="music-search-note" role="status"></p>
        <ul class="music-songs" data-testid="music-songs"></ul>
      </div>
      <footer class="music-foot">
        <button type="button" data-act="mostrar" data-testid="music-show"></button>
        <button type="button" data-act="cambiar" data-testid="music-swap"></button>
      </footer>
      <p class="music-hint">Cruz y A · LB y RB: volumen · B: cerrar</p>
    </div>`;
    this.$ = (sel) => this.el.querySelector<HTMLElement>(sel)!;
    this.input = this.el.querySelector('input')!;
    this.toastEl.className = 'music-toast';
    this.toastEl.hidden = true;
    this.toastEl.setAttribute('role', 'status');
    this.toastEl.dataset.testid = 'music-toast';
    this.fullBar.className = 'music-full-bar';
    this.fullBar.hidden = true;
    this.fullBar.innerHTML = '<button type="button" data-testid="music-back">Volver a RASTER</button><span>o Select en el mando · la música sigue sonando</span>';
    this.fullBar.querySelector('button')!.addEventListener('click', () => this.setFull(false));
    host.append(this.el, this.toastEl, this.fullBar);
    const img = this.el.querySelector('img')!;
    img.addEventListener('load', () => (img.hidden = false));
    img.addEventListener('error', () => (img.hidden = true));
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.code === 'F2') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.toggle();
          return;
        }
        if (!this.isOpen) return;
        // Lo que se escribe aquí no le llega al catálogo ni al juego (T abría la Tienda, por ejemplo).
        e.stopImmediatePropagation();
        if (e.code === 'Escape') {
          e.preventDefault();
          this.close();
        } else if (e.code.startsWith('Arrow')) {
          const side = e.code === 'ArrowLeft' || e.code === 'ArrowRight';
          if (side && document.activeElement === this.input && this.input.value) return; // mover el cursor
          e.preventDefault();
          moveFocusIn(this.el, e.code.slice(5).toLowerCase() as PadDir, FOCUSABLE);
        }
      },
      true,
    );
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act], [data-q], [data-song]');
      if (!b) return;
      if (b.dataset.q) this.find(b.dataset.q);
      else if (b.dataset.song) this.pick(Number(b.dataset.song));
      else this.act(b.dataset.act!);
    });
    this.el.querySelector('form')!.addEventListener('submit', (e) => {
      e.preventDefault();
      this.find(this.input.value);
    });
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }
  /** Sonora ocupa toda la pantalla. */
  get isFull(): boolean {
    return !this.fullBar.hidden;
  }

  toggle(): void {
    if (this.isFull) this.setFull(false);
    else if (this.isOpen) this.close();
    else this.open();
  }

  open(): void {
    if (this.isFull) return;
    const link = this.link();
    if (!this.isOpen) this.before = document.activeElement;
    this.el.hidden = false;
    this.toastEl.hidden = true;
    this.waiting = !!link && !this.state?.available;
    this.render();
    this.focusFirst();
    if (!link) return;
    link.open((s) => {
      const first = this.waiting;
      this.waiting = false;
      this.update(s);
      if (first && this.isOpen) this.focusFirst();
    });
    cancelAnimationFrame(this.raf);
    this.tick();
  }

  /** Con música: a la pausa. Sin nada sonando: a buscar. */
  private focusFirst(): void {
    const s = this.state;
    const to = !s?.available ? '[data-act="cerrar"]' : s.title || !this.link()?.find ? '[data-act="pausa"]' : '[data-q]';
    this.el.querySelector<HTMLElement>(to)?.focus();
  }

  close(): void {
    if (!this.isOpen) return;
    this.el.hidden = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.link()?.close();
    // El foco vuelve a donde estaba: si no, un juego invitado se quedaba sin teclado.
    const back = this.before;
    this.before = null;
    if (back instanceof HTMLElement && back !== document.body && back.isConnected) back.focus();
  }

  /** Sonora entera, encima de RASTER, y de vuelta. */
  private setFull(on: boolean): void {
    if (on === this.isFull) return;
    if (on) this.close();
    this.fullBar.hidden = !on;
    this.link()?.full?.(on);
    if (!on) this.open();
  }

  /** Lo que suena (de la app cada segundo con el panel abierto; de la web, al cambiar). */
  update(s: MusicState): void {
    const changed = songChanged(this.state, s);
    this.state = s;
    this.stateAt = performance.now();
    if (this.isOpen) this.render();
    else if (changed && !this.isFull) this.toast(s);
  }

  /** Llegó lo buscado. */
  found(songs: Song[]): void {
    this.songs = songs;
    this.searchNote = songs.length ? '' : 'No se encontró nada. Prueba con otras palabras.';
    this.renderSongs();
    if (this.isOpen && songs.length) this.el.querySelector<HTMLElement>('[data-song]')?.focus();
  }

  /** Una orden falló (casi siempre: sin internet). */
  failed(): void {
    this.searchNote = 'No se pudo. Revisa que haya internet y prueba otra vez.';
    this.renderSongs();
  }

  private find(raw: string): void {
    const q = raw.trim();
    const link = this.link();
    if (!q || !link?.find) return;
    this.input.value = q;
    this.songs = [];
    this.searchNote = `Buscando ${q}…`;
    this.renderSongs();
    link.find(q);
  }

  private pick(i: number): void {
    const song = this.songs[i];
    if (!song) return;
    this.link()?.play?.(i);
    this.searchNote = `Poniendo ${song.title}…`;
    this.el.querySelector('.music-search-note')!.textContent = this.searchNote;
    this.el.querySelectorAll('[data-song]').forEach((b, k) => b.classList.toggle('is-on', k === i));
  }

  /**
   * Mando. Con el panel cerrado solo mira LB + RB juntos (lo abre y se queda con el segundo).
   * Abierto: la cruz mueve, A elige, B o Select cierran, LB y RB bajan y suben el volumen.
   * `playing`: hay un juego corriendo, y esos botones son suyos (en DAKART son los cambios): no se mira la pareja.
   */
  onPad(button: string, pressed: boolean, playing = false): boolean {
    if (playing && !this.isOpen && !this.isFull) {
      this.shoulder = null;
      return false;
    }
    if (this.isFull) {
      // Sonora se maneja sola con el mando (tiene el foco); Select vuelve a RASTER.
      if (pressed && button === 'select') this.setFull(false);
      return true;
    }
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
    if (act === 'cambiar') {
      link?.swap?.go();
      this.state = null;
      this.songs = [];
      this.searchNote = '';
      this.open();
      return;
    }
    if (!link || !this.state?.available) return;
    const done = (s: MusicState) => this.update(s);
    if (act === 'subir' || act === 'bajar') {
      const v = Math.round(Math.min(1, Math.max(0, this.state.volume + (act === 'subir' ? STEP : -STEP))) * 10) / 10;
      this.state = { ...this.state, volume: v };
      this.render();
      link.order('volumen', v, done);
    } else if (act === 'mostrar') {
      if (link.full) return this.setFull(true);
      link.order('mostrar', undefined, done);
      this.close();
    } else if (act === 'pausa' || act === 'siguiente' || act === 'anterior') {
      if (act === 'pausa') {
        this.state = { ...this.state, positionMs: this.position(), playing: !this.state.playing };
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
    const pos = this.position();
    this.$('.music-bar i').style.transform = `scaleX(${s?.durationMs ? Math.min(1, pos / s.durationMs) : 0})`;
    const time = s?.durationMs ? `${clock(pos)} / ${clock(s.durationMs)}` : '';
    if (this.$('.music-time').textContent !== time) this.$('.music-time').textContent = time;
  }

  private render(): void {
    const s = this.state;
    const link = this.link();
    const ready = !!link && !!s?.available;
    const note = this.$('.music-note');
    note.hidden = ready;
    this.$('.music-player').hidden = !ready;
    if (!link || s?.missing) note.textContent = 'En este aparato todavía no hay música. Viene con la app de RASTER para computador y Android.';
    else if (this.waiting) note.textContent = 'Abriendo la música…';
    else if (!ready) note.textContent = 'No se pudo abrir la música. Necesita internet: revísalo y vuelve a abrir este panel.';
    note.dataset.testid = this.waiting && link ? 'music-wait' : 'music-none';

    const swap = this.$('[data-act="cambiar"]') as HTMLButtonElement;
    swap.hidden = !link?.swap || this.waiting;
    swap.textContent = link?.swap?.label ?? '';
    const show = this.$('[data-act="mostrar"]') as HTMLButtonElement;
    show.hidden = !ready;
    show.textContent = link?.full ? 'Ver Sonora completa' : 'Abrir Sonora para buscar';
    for (const sel of ['.music-find', '.music-quick', '.music-search-note', '.music-songs']) this.$(sel).hidden = !link?.find;
    if (!ready || !s) return;

    this.$('.music-title').textContent = s.title ?? 'Nada sonando';
    this.$('.music-artist').textContent = s.artists ?? (s.title ? '' : link.find ? 'Busca una canción o elige un género' : 'Abre Sonora y elige algo');
    this.el.classList.toggle('is-playing', s.playing);
    const img = this.el.querySelector<HTMLImageElement>('.music-cover img')!;
    if ((img.getAttribute('src') ?? '') !== (s.cover ?? '')) {
      img.hidden = true;
      if (s.cover) img.src = s.cover;
      else img.removeAttribute('src');
    }
    const play = this.$('[data-act="pausa"]') as HTMLButtonElement;
    const label = s.playing ? 'Pausa' : 'Seguir';
    if (play.getAttribute('aria-label') !== label) {
      play.setAttribute('aria-label', label);
      play.innerHTML = s.playing ? ICON.pause : ICON.play;
    }
    this.can('anterior', s.hasPrevious);
    this.can('siguiente', s.hasNext);
    this.$('.music-vol-bar i').style.transform = `scaleX(${s.muted ? 0 : s.volume})`;
    if (s.title && this.searchNote.startsWith('Poniendo')) {
      this.searchNote = '';
      this.$('.music-search-note').textContent = '';
    }
    this.paintProgress();
  }

  /** Un botón que se apaga no se lleva el foco: pasa a la pausa. */
  private can(act: string, on: boolean): void {
    const b = this.$(`[data-act="${act}"]`) as HTMLButtonElement;
    if (!on && document.activeElement === b) this.$('[data-act="pausa"]').focus();
    b.disabled = !on;
  }

  private renderSongs(): void {
    this.$('.music-search-note').textContent = this.searchNote;
    this.$('.music-songs').replaceChildren(
      ...this.songs.map((song, i) => {
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.song = String(i);
        const t = document.createElement('b');
        t.textContent = song.title;
        const a = document.createElement('span');
        a.textContent = song.artists;
        const d = document.createElement('small');
        d.textContent = song.durationMs ? clock(song.durationMs) : '';
        b.append(t, d, a);
        li.append(b);
        return li;
      }),
    );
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
