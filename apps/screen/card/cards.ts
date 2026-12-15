// Las tarjetas de los jugadores en la pared (D-067, docs/PERFIL.md). Llegan del servidor ya
// validadas (`room:cards`), solo cuando cambian. Al entrar a la sala, cada jugador se anuncia con su
// tarjeta grande abajo a la izquierda, unos segundos, con la entrada que eligió (sin destellos).

import { DEFAULT_CARD, sameCard, type PlayerCard } from '@raster/shared';
import { drawPlayerCard } from '@raster/brand';

let cards: Record<string, PlayerCard> = {};
const listeners = new Set<() => void>();

export function setCards(next: Record<string, PlayerCard>): void {
  cards = next;
  for (const l of listeners) l();
}

export function cardOf(playerId: string): PlayerCard | undefined {
  return cards[playerId];
}

export function onCards(fn: () => void): void {
  listeners.add(fn);
}

/** Cuánto se ve el anuncio de cada jugador. */
export const ANNOUNCE_MS = 3600;
const ENTER_MS = 700;

interface Announce {
  id: string;
  name: string;
  color: string;
}

export class CardAnnouncer {
  private readonly el = document.createElement('div');
  private readonly canvas = document.createElement('canvas');
  private readonly queue: Announce[] = [];
  private readonly done = new Set<string>();
  private current: (Announce & { at: number }) | null = null;
  private raf = 0;
  private enabled = true;

  constructor(host: HTMLElement) {
    this.el.className = 'card-announce';
    this.el.hidden = true;
    this.el.dataset.testid = 'card-announce';
    this.el.setAttribute('role', 'status');
    this.el.setAttribute('aria-live', 'polite');
    this.canvas.className = 'card-announce-canvas';
    this.el.append(this.canvas);
    host.append(this.el);
  }

  /** Solo en la sala de espera; en partida no se tapa el juego. */
  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) {
      this.queue.length = 0;
      this.stop();
    }
  }

  /** Anuncia a un jugador una sola vez por sesión de la pantalla (si tiene tarjeta). */
  announce(id: string, name: string, color: string): void {
    const card = cardOf(id);
    // Solo quien armó su tarjeta: con la de fábrica no hay nada que mostrar (y en un bar lleno sería una fila sin fin).
    if (!this.enabled || this.done.has(id) || !card || sameCard(card, DEFAULT_CARD)) return;
    this.done.add(id);
    this.queue.push({ id, name, color });
    if (!this.current) this.next();
  }

  /** Quienes ya estaban cuando se abrió la pantalla no se anuncian (al recargar no sale la fila entera). */
  prime(ids: Iterable<string>): void {
    for (const id of ids) this.done.add(id);
  }

  /** Olvidar a quien se fue: si vuelve otro día, se anuncia otra vez. */
  forget(keep: Set<string>): void {
    for (const id of this.done) if (!keep.has(id)) this.done.delete(id);
  }

  private next(): void {
    const n = this.queue.shift();
    if (!n) {
      this.stop();
      return;
    }
    this.current = { ...n, at: performance.now() };
    this.el.hidden = false;
    this.el.classList.remove('is-out');
    this.el.setAttribute('aria-label', `Entró ${n.name}`);
    const W = Math.round(Math.min(window.innerWidth * 0.42, 760) * devicePixelRatio);
    this.canvas.width = W;
    this.canvas.height = Math.round(W / 3.2);
    cancelAnimationFrame(this.raf);
    let drawn = -1e9;
    const loop = (t: number) => {
      const c = this.current;
      if (!c) return;
      const card = cardOf(c.id);
      const age = t - c.at;
      if (!card || age > ANNOUNCE_MS) {
        this.current = null;
        this.next();
        return;
      }
      if (age > ANNOUNCE_MS - 400) this.el.classList.add('is-out');
      // Durante la entrada, cada cuadro; después basta con 10 por segundo (el fondo se mueve lento)
      // y así el anuncio no le quita procesador al juego ni a la latencia.
      if (age > ENTER_MS && t - drawn < 100) {
        this.raf = requestAnimationFrame(loop);
        return;
      }
      drawn = t;
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      drawPlayerCard(this.canvas, card, c.name, c.color, still ? 0 : t / 1000, still ? 1 : Math.min(1, age / ENTER_MS));
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  private stop(): void {
    cancelAnimationFrame(this.raf);
    this.current = null;
    this.el.hidden = true;
  }
}
