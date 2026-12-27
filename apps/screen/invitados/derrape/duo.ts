// DAKART para dos, tres o cuatro en el mismo computador (D-147, D-169). Cada parte de la pantalla es el juego completo, en su propio marco, y todas
// corren conectadas a una sala que vive en esta página: no hace falta servidor ni internet. Aquí se reparte quién juega
// con qué, se monta la sala y se le pasa a cada mitad lo suyo.

import { Room, type Peer } from '../../../../packages/games/derrape/room.ts';
import type { Track } from '../../../../packages/games/derrape/track.ts';
import { dakartLogo } from './logo.ts';
import { padKind, type PadButton } from '../../input/pads.ts';

/** Lo que usa la conexión de una sala: un WebSocket, o este que no sale de la página. */
export type Wire = Pick<WebSocket, 'readyState' | 'bufferedAmount' | 'binaryType' | 'onopen' | 'onmessage' | 'onclose' | 'close'> & { send(d: string | ArrayBufferView<ArrayBuffer>): void };
/** Lo que cada mitad le pide a la página. */
export interface Half {
  /** De 0 a 3. */
  n: number;
  /** Cuántos juegan en esta pantalla. */
  count: number;
  /** Las tierras ya armadas: se arman una vez para todos. */
  tracks: Map<string, Track>;
  code: string;
  wire(code: string, create: boolean): Wire;
  /** El mando de esta mitad, o nada si juega con teclado o celular. */
  pads(): (Gamepad | null)[];
  racing(on: boolean): void;
  /** Dentro de RASTER: abre su menú. */
  raster: (() => void) | null;
  quit(): void;
}
type Source = { kind: 'mando'; pad: number } | { kind: 'teclado' } | { kind: 'celular' };
/** Cuántos caben en una pantalla. */
export const SEATS = 4;
const same = (a: Source, b: Source): boolean => a.kind === b.kind && (a.kind !== 'mando' || a.pad === (b as { pad: number }).pad);

/** La parte que es esta página, si está dentro de una partida en el mismo computador. */
export function myHalf(): Half | null {
  const n = new URLSearchParams(location.search).get('mitad');
  if (n === null || window.parent === window) return null;
  try { return (window.parent as unknown as { __duo?: Duo }).__duo?.half(Number(n)) ?? null; } catch { return null; }
}

/** Una punta de la conexión, sin red: lo que se manda llega en el siguiente respiro, y en orden. */
export function localWire(room: () => Room, create: boolean): Wire {
  let id: number | null = null;
  const later = (f: () => void): void => queueMicrotask(f);
  const w: Wire = {
    readyState: 0, bufferedAmount: 0, binaryType: 'arraybuffer', onopen: null, onmessage: null, onclose: null,
    send(d) {
      // Se copia: quien manda vuelve a usar el mismo pedazo de memoria.
      const v = typeof d === 'string' ? d : new Uint8Array(new Uint8Array(d.buffer, d.byteOffset, d.byteLength));
      later(() => {
        if (w.readyState !== 1) return;
        if (id !== null) room().message(id, v); else if (typeof v === 'string') id = room().enter(peer, v, create);
      });
    },
    close(why = 1000) { if ((w.readyState as number) === 3) return; (w as { readyState: number }).readyState = 3; if (id !== null) room().leave(id, peer, why === 4000); later(() => w.onclose?.call(w as WebSocket, new Event('close') as CloseEvent)); },
  };
  const peer: Peer = { send: (d) => { const v = typeof d === 'string' ? d : new Uint8Array(d); later(() => { if (w.readyState === 1) w.onmessage?.call(w as WebSocket, new MessageEvent('message', { data: v })); }); }, close: () => w.close() };
  later(() => { if (w.readyState === 0) { (w as { readyState: number }).readyState = 1; w.onopen?.call(w as WebSocket, new Event('open')); } });
  return w;
}

export class Duo {
  private readonly box = document.createElement('div');
  private readonly frames: HTMLIFrameElement[] = [];
  private readonly who: Source[] = [];
  private readonly run: boolean[] = [];
  private readonly tracks = new Map<string, Track>();
  private started = false;
  private readonly room: Room;
  private readonly timer: ReturnType<typeof setInterval>;
  private readonly down = new Set<string>();
  /** RASTER tiene su menú encima: nadie maneja. */
  hold = false;

  constructor(private readonly code: string, private readonly raster: (() => void) | null, private readonly end: () => void) {
    this.room = new Room(code);
    this.timer = setInterval(() => this.room.tick(), 1000);
    this.box.id = 'duo';
    this.box.dataset.testid = 'derrape-duo';
    document.body.append(this.box);
    document.body.classList.add('duo');
    (window as unknown as { __duo?: Duo }).__duo = this;
    this.paint();
  }
  half(n: number): Half | null {
    if (!Number.isInteger(n) || n < 0 || n >= this.who.length) return null;
    return {
      n, code: this.code, count: this.who.length, tracks: this.tracks,
      wire: (_, create) => {
        const w = localWire(() => this.room, create);
        // Entran de a uno, y la primera parte es la que abre la sala.
        if (n + 1 < this.who.length) setTimeout(() => this.open(n + 1), 50);
        return w;
      },
      pads: () => { const s = this.who[n]; return s?.kind === 'mando' && !this.hold ? [navigator.getGamepads()[s.pad] ?? null] : []; },
      raster: this.raster,
      racing: (on) => { this.run[n] = on; this.layout(); },
      quit: () => setTimeout(() => this.close(), 0),
    };
  }

  private name(s: Source): string { return s.kind === 'mando' ? `Control ${padKind(navigator.getGamepads()[s.pad]?.id ?? '')}`.replace('Control Mando', 'Control') : s.kind === 'teclado' ? 'Teclado' : 'Celular'; }
  private paint(): void {
    const got = this.who.length, how = 'Aprieta <kbd>A</kbd> en tu control (<kbd>Cruz</kbd> en PlayStation), o <kbd>Enter</kbd> en el teclado';
    const seats = Array.from({ length: SEATS }, (_, n) => { const s = this.who[n]; return `<section class="${s ? 'in' : ''}"><b>Jugador ${n + 1}</b><span>${s ? this.name(s) : got === n ? how : n < 2 ? 'Espera tu turno' : 'Libre'}</span></section>`; }).join('');
    const go = got > 1 ? `<p class="go">Jugador 1: <kbd>${this.who[0]!.kind === 'mando' ? 'A' : 'Enter'}</kbd> para empezar con ${got === 2 ? 'dos' : 'tres'}</p>` : '';
    this.box.innerHTML = `<h1>En este computador</h1><div class="seats">${seats}</div>${got < SEATS ? go : ''}<p><kbd>B</kbd> o <kbd>Círculo</kbd> para ${got ? 'quitar al último' : 'volver'}</p>`;
  }
  /** Alguien apretó un botón antes de empezar: entra, da la salida, o se quita. */
  private seat(s: Source, back: boolean): void {
    if (this.started) return;
    if (back) { if (this.who.length) { this.who.pop(); return this.paint(); } return this.close(); }
    const n = this.who.findIndex((q) => same(q, s));
    if (n === 0 && this.who.length > 1) return this.begin();
    if (n >= 0 || this.who.length >= SEATS) return;
    this.who.push(s);
    this.paint();
    // Con la pantalla llena no hay a quién esperar.
    if (this.who.length === SEATS) setTimeout(() => { if (this.who.length === SEATS) this.begin(); }, 700);
  }
  private begin(): void {
    if (this.started) return;
    this.started = true;
    this.box.replaceChildren();
    this.box.classList.add('on');
    this.box.classList.toggle('many', this.who.length > 2);
    // Con tres queda un cuadro libre: ahí va el logo.
    if (this.who.length === 3) this.box.insertAdjacentHTML('beforeend', `<div class="rest">${dakartLogo()}</div>`);
    this.open(0);
  }
  private open(n: number): void {
    if (this.frames[n]) return;
    const f = document.createElement('iframe');
    f.allow = 'autoplay; gamepad; fullscreen';
    f.title = `Jugador ${n + 1}`;
    f.tabIndex = -1;
    f.src = `${location.pathname}?mitad=${n}`;
    this.frames[n] = f;
    const rest = this.box.querySelector('.rest');
    if (rest) rest.before(f); else this.box.append(f);
    this.layout();
  }
  /** Dos: en el menú, uno al lado del otro; manejando, uno arriba y otro abajo, que es como más se ve el camino. Tres y cuatro: siempre un cuadro cada uno. */
  private layout(): void { this.box.classList.toggle('race', this.run.some(Boolean)); }
  private tell(n: number, type: 'button' | 'key', d: { button?: PadButton; code?: string; key?: string; on: boolean }): void {
    const w = this.frames[n]?.contentWindow as (Window & typeof globalThis) | null | undefined;
    if (!w) return;
    if (type === 'button') w.dispatchEvent(new w.CustomEvent('raster-pad', { detail: { button: d.button, pressed: d.on } }));
    else w.dispatchEvent(new w.KeyboardEvent(d.on ? 'keydown' : 'keyup', { code: d.code, key: d.key, cancelable: true }));
  }
  pad(pad: number, button: PadButton, on: boolean): void {
    const s: Source = { kind: 'mando', pad };
    if (!this.frames.length) { if (on && (button === 'a' || button === 'start' || button === 'b')) this.seat(s, button === 'b'); return; }
    const n = this.who.findIndex((q) => same(q, s));
    if (n >= 0 && (!on || !this.hold)) this.tell(n, 'button', { button, on });
  }
  key(e: KeyboardEvent, on: boolean): void {
    const phone = e.code.startsWith('Numpad'), s: Source = { kind: phone ? 'celular' : 'teclado' };
    if (!this.frames.length) { if (on && !e.repeat) { if (['Enter', 'Space', 'NumpadEnter', 'Numpad0', 'Numpad5'].includes(e.code)) this.seat(s, false); else if (['Escape', 'Backspace', 'KeyB', 'NumpadDecimal'].includes(e.code)) this.seat(s, true); } return; }
    const n = this.who.findIndex((q) => same(q, s));
    if (n < 0 || (on && this.hold)) return;
    // Mantener una tecla repite el aviso; en las partes solo cuenta el primero, salvo en los menús.
    if (on && e.repeat && this.run[n]) return;
    if (on) this.down.add(e.code); else this.down.delete(e.code);
    this.tell(n, 'key', { code: e.code, key: e.key, on });
  }
  /** Lo que RASTER le avisa al juego, para todas las partes. */
  relay(type: string, detail: unknown): void { for (const f of this.frames) { const w = f?.contentWindow as (Window & typeof globalThis) | null; w?.dispatchEvent(new w.CustomEvent(type, { detail })); } }
  blur(): void { for (const code of this.down) for (let n = 0; n < this.who.length; n++) if (this.who[n]!.kind !== 'mando') this.tell(n, 'key', { code, key: '', on: false }); this.down.clear(); }
  close(): void {
    clearInterval(this.timer);
    this.box.remove();
    document.body.classList.remove('duo');
    delete (window as unknown as { __duo?: Duo }).__duo;
    this.end();
  }
}
