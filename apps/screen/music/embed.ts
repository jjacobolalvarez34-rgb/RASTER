// Sonora web en un marco de la pantalla (D-108). El marco queda escondido (suena igual) y se le habla
// con mensajes; "Ver Sonora completa" lo muestra entero para usar su biblioteca, las colas y las letras.
// La guía de los mensajes está en el repo de Sonora: web/README.md.

import type { MusicOrder, MusicState } from '@raster/shared';

export interface Song {
  title: string;
  artists: string;
  cover: string | null;
  durationMs: number | null;
}

/** Lo que cuenta el marco, ya revisado. */
export type EmbedMessage = { kind: 'listo' } | { kind: 'estado'; state: MusicState } | { kind: 'resultados'; q: string; songs: Song[] } | { kind: 'error'; order: string };

const text = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : null);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
const https = (v: unknown) => {
  const s = text(v, 600);
  return s && /^https:\/\//.test(s) ? s : null;
};

/** Lee un mensaje del marco; null si no se entiende (nada se usa sin revisar). */
export function readMessage(raw: unknown): EmbedMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  if (m.sonora === 'listo') return { kind: 'listo' };
  if (m.sonora === 'error') return { kind: 'error', order: text(m.orden, 20) ?? '' };
  if (m.sonora === 'resultados' && Array.isArray(m.canciones)) {
    const songs = m.canciones.slice(0, 20).flatMap((c): Song[] => {
      const o = (c ?? {}) as Record<string, unknown>;
      const title = text(o.title);
      return title ? [{ title, artists: text(o.artists) ?? '', cover: https(o.cover), durationMs: num(o.durationMs) || null }] : [];
    });
    return { kind: 'resultados', q: text(m.q) ?? '', songs };
  }
  if (m.sonora === 'estado' && m.estado && typeof m.estado === 'object') {
    const e = m.estado as Record<string, unknown>;
    return {
      kind: 'estado',
      state: {
        available: true,
        title: text(e.title),
        artists: text(e.artists),
        cover: https(e.cover),
        playing: e.playing === true,
        positionMs: Math.round(num(e.positionMs)),
        durationMs: Math.round(num(e.durationMs)),
        volume: Math.min(1, num(e.volume)),
        muted: e.muted === true,
        hasNext: e.hasNext === true,
        hasPrevious: e.hasPrevious === true,
      },
    };
  }
  return null;
}

/** Lo que espera a que Sonora arranque la primera vez. */
const START_MS = 20_000;

export class SonoraEmbed {
  private frame: HTMLIFrameElement | null = null;
  private origin = '';
  private starting: Promise<boolean> | null = null;
  private ready: (() => void) | null = null;
  state: MusicState | null = null;
  onState: (s: MusicState) => void = () => undefined;
  onSongs: (songs: Song[], q: string) => void = () => undefined;
  onError: (order: string) => void = () => undefined;

  constructor(
    private readonly host: HTMLElement,
    private readonly address: () => Promise<string | null>,
  ) {
    window.addEventListener('message', (e) => {
      if (!this.frame || e.source !== this.frame.contentWindow || e.origin !== this.origin) return;
      const m = readMessage(e.data);
      if (!m) return;
      if (m.kind === 'listo') this.ready?.();
      else if (m.kind === 'estado') {
        this.state = m.state;
        this.ready?.();
        this.onState(m.state);
      } else if (m.kind === 'resultados') this.onSongs(m.songs, m.q);
      else this.onError(m.order);
    });
  }

  /** Arranca Sonora la primera vez (no antes: sin música no gasta nada). */
  start(): Promise<boolean> {
    if (this.starting) return this.starting;
    const run = this.launch();
    this.starting = run;
    void run.then((ok) => {
      if (ok) return;
      this.starting = null; // se puede intentar otra vez
      this.frame?.remove();
      this.frame = null;
    });
    return run;
  }

  private async launch(): Promise<boolean> {
    const url = await this.address();
    if (!url) return false;
    this.origin = new URL(url).origin;
    const f = document.createElement('iframe');
    f.className = 'music-frame';
    f.title = 'Sonora';
    f.allow = 'autoplay; encrypted-media';
    f.tabIndex = -1;
    f.dataset.testid = 'music-frame';
    const ok = new Promise<boolean>((done) => {
      const late = setTimeout(() => done(false), START_MS);
      this.ready = () => {
        clearTimeout(late);
        this.ready = null;
        done(true);
      };
    });
    f.src = url;
    this.frame = f;
    this.host.append(f);
    if (!(await ok)) return false;
    this.send({ sonora: 'estado?' });
    return true;
  }

  private send(msg: object): void {
    this.frame?.contentWindow?.postMessage(msg, this.origin);
  }

  order(order: MusicOrder, value?: number): void {
    if (order === 'pausa' || order === 'siguiente' || order === 'anterior') this.send({ sonora: 'orden', orden: order });
    else if (order === 'volumen' && value !== undefined) this.send({ sonora: 'orden', orden: 'volumen', v: value });
  }
  /** Busca y devuelve la lista (llega por `onSongs`). */
  find(q: string): void {
    this.send({ sonora: 'orden', orden: 'lista', q });
  }
  /** Toca la canción `i` de la última lista; las demás quedan en cola. */
  play(i: number): void {
    this.send({ sonora: 'orden', orden: 'tocar', i });
  }
  /** Busca y toca lo primero. */
  playFirst(q: string): void {
    this.send({ sonora: 'orden', orden: 'reproducir', q });
  }

  get full(): boolean {
    return !!this.frame?.classList.contains('is-full');
  }
  /** Muestra Sonora entera, o la vuelve a esconder (sigue sonando). */
  setFull(on: boolean): void {
    this.frame?.classList.toggle('is-full', on);
    if (this.frame) this.frame.tabIndex = on ? 0 : -1;
    if (on) this.frame?.focus();
  }
}
