// Mando en la pantalla táctil (pedido del dueño, 2026-12-14): en "Jugar" de la web, en el celular,
// no había cómo jugar sin teclado ni mando. Esto dibuja una cruz y los botones A y B (más Pausa y
// Salir) encima de la pantalla y los entrega como un mando más: el resto de RASTER no nota la
// diferencia (entra en "¿Quién juega?", juega Estela, TRAZO, ORUGA y los invitados).
//
// La cruz es una sola zona: el dedo se puede arrastrar de una dirección a otra sin levantarlo, y
// en diagonal aprieta dos. Varios dedos a la vez (cruz y A, por ejemplo) funcionan.

import type { PadButton } from './pads.ts';

/** Índice del mando táctil (los mandos de verdad son 0..3). */
export const TOUCH_PAD = 8;

type Dir = 'up' | 'down' | 'left' | 'right';

/** Qué direcciones aprieta un dedo en la cruz. `dx`, `dy` desde el centro, `r` el radio de la cruz. */
export function dpadDirections(dx: number, dy: number, r: number): Set<Dir> {
  const out = new Set<Dir>();
  const len = Math.hypot(dx, dy);
  if (len < r * 0.22) return out; // el centro no aprieta nada
  const a = Math.atan2(-dy, dx); // 0 derecha, π/2 arriba
  const deg = ((a * 180) / Math.PI + 360) % 360;
  // Ocho sectores de 45°: los de las diagonales aprietan dos direcciones.
  if (deg < 67.5 || deg >= 292.5) out.add('right');
  if (deg >= 22.5 && deg < 157.5) out.add('up');
  if (deg >= 112.5 && deg < 247.5) out.add('left');
  if (deg >= 202.5 && deg < 337.5) out.add('down');
  return out;
}

/** Lo que dicen los botones en cada juego (los mismos que en el mando). El tercero, RB, solo sale donde sirve. */
const HINTS: Record<string, [a: string, b: string, rb?: string]> = {
  estela: ['impulso', ''],
  trazo: ['saltar', 'atacar'],
  oruga: ['disparar', 'poder'],
  risco: ['saltar', 'dash', 'agarrar'],
};

/** ¿Se muestra el mando táctil? En la web, en un aparato táctil (o con ?tactil=1 para probar). */
export function wantsTouchPad(): boolean {
  if (new URLSearchParams(location.search).has('tactil')) return true;
  const web = !!(window as unknown as { __RASTER_WEB__?: boolean }).__RASTER_WEB__;
  return web && matchMedia('(pointer: coarse)').matches;
}

export interface Box { x: number; y: number; w: number; h: number }
/** Cuánto pueden montarse los botones en el juego: poco a la izquierda, algo más a la derecha, donde B solo toca la esquina. */
const LAP = { left: 14, right: 30 };
/**
 * Dónde cabe el juego sin que los pulgares lo tapen (D-179): entre la cruz y los botones, con su misma forma.
 * `left` y `right`: hasta dónde llega el mando a cada lado.
 */
export function roomFor(vw: number, vh: number, aspect: number, left: number, right: number): Box {
  const free = right - left;
  if (free < vw * 0.4) return { x: 0, y: 0, w: vw, h: vh }; // de pie no hay lados: se ve entero y el mando va encima
  const w = Math.min(free, vh * aspect), h = w / aspect;
  return { x: left + (free - w) / 2, y: Math.min(10, (vh - h) / 2), w, h };
}
/** El lugar del juego en esta pantalla: toda, o lo que dejan los pulgares si el mando está dibujado. */
export function gameBox(aspect: number): Box {
  const vw = window.innerWidth, vh = window.innerHeight;
  const pad = document.querySelector('.touch-dpad')?.getBoundingClientRect(), face = document.querySelector('.touch-face')?.getBoundingClientRect();
  if (!pad?.width || !face?.width) return { x: 0, y: 0, w: vw, h: vh };
  return roomFor(vw, vh, aspect, pad.right - LAP.left, face.left + LAP.right);
}

/** El dedo sigue siendo de este botón aunque se salga (si el sistema lo deja). */
function capture(el: HTMLElement, pointerId: number): void {
  try {
    el.setPointerCapture(pointerId);
  } catch {
    /* toque sintético o ya soltado: sin captura, igual funciona */
  }
}

export class TouchPad {
  readonly el: HTMLElement;
  private readonly dpad: HTMLElement;
  private readonly held = new Set<PadButton>();
  /** Qué dedo está en la cruz (uno solo a la vez). */
  private dpadPointer: number | null = null;
  private readonly hintA: HTMLElement;
  private readonly hintB: HTMLElement;
  private readonly extra: HTMLElement;

  constructor(private readonly onButton: (button: PadButton, pressed: boolean) => void) {
    const el = (this.el = document.createElement('div'));
    el.className = 'touch-pad';
    el.dataset.testid = 'touch-pad';
    el.hidden = true;
    el.innerHTML = `
      <div class="touch-top">
        <button type="button" class="touch-small" data-btn="select" aria-label="Salir al catálogo">Salir</button>
        <button type="button" class="touch-small" data-btn="start" aria-label="Pausa">Pausa</button>
        <button type="button" class="touch-small is-back" data-btn="b" data-testid="touch-back">Volver</button>
      </div>
      <div class="touch-dpad" data-testid="touch-dpad" aria-label="Cruz">
        <span class="touch-arm arm-up" data-dir="up"></span>
        <span class="touch-arm arm-down" data-dir="down"></span>
        <span class="touch-arm arm-left" data-dir="left"></span>
        <span class="touch-arm arm-right" data-dir="right"></span>
      </div>
      <div class="touch-face">
        <button type="button" class="touch-btn is-b" data-btn="b" data-testid="touch-b" aria-label="Botón B">B<small></small></button>
        <button type="button" class="touch-btn is-c" data-btn="rb" aria-label="Botón RB" hidden><small></small></button>
        <button type="button" class="touch-btn is-a" data-btn="a" data-testid="touch-a" aria-label="Botón A">A<small></small></button>
      </div>`;
    this.dpad = el.querySelector('.touch-dpad')!;
    this.hintA = el.querySelector('.is-a small')!;
    this.hintB = el.querySelector('.is-b small')!;
    this.extra = el.querySelector('.is-c')!;

    // Botones: apretar y soltar (también si el dedo se sale o el sistema cancela el toque).
    for (const btn of el.querySelectorAll<HTMLElement>('[data-btn]')) {
      const name = btn.dataset.btn as PadButton;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        capture(btn, e.pointerId);
        btn.classList.add('is-down');
        this.set(name, true);
      });
      const up = () => {
        btn.classList.remove('is-down');
        this.set(name, false);
      };
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('lostpointercapture', up);
    }

    // Cruz.
    this.dpad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.dpadPointer !== null) return;
      this.dpadPointer = e.pointerId;
      capture(this.dpad, e.pointerId);
      this.aimDpad(e);
    });
    this.dpad.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.dpadPointer) this.aimDpad(e);
    });
    const release = (e: PointerEvent) => {
      if (e.pointerId !== this.dpadPointer) return;
      this.dpadPointer = null;
      this.applyDirs(new Set());
    };
    this.dpad.addEventListener('pointerup', release);
    this.dpad.addEventListener('pointercancel', release);
    this.dpad.addEventListener('lostpointercapture', release);

    // Sin menú de "mantener apretado" ni selección de texto encima de los botones.
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    document.body.append(el, this.turnCard());
  }

  /**
   * En vertical, RASTER se ve como una tira chica (está hecho para la pared, 16:9). Se pide girar el
   * celular; en Android el botón pone pantalla completa y gira solo. "Seguir así" lo deja ir.
   */
  private turnCard(): HTMLElement {
    const card = document.createElement('div');
    card.className = 'touch-turn';
    card.dataset.testid = 'touch-turn';
    card.innerHTML = `
      <div class="touch-turn-box">
        <div class="touch-turn-phone" aria-hidden="true"><i></i></div>
        <h2>Gira el celular</h2>
        <p>RASTER se juega en horizontal, como en la pared.</p>
        <button type="button" class="touch-turn-go" data-testid="touch-turn-go">Girar y pantalla completa</button>
        <button type="button" class="touch-turn-skip" data-testid="touch-turn-skip">Seguir así</button>
      </div>`;
    // El iPhone no deja girar ni llenar la pantalla desde una página: ahí se gira a mano y el botón sobra.
    const go = card.querySelector<HTMLElement>('.touch-turn-go')!;
    go.hidden = !document.documentElement.requestFullscreen;
    const done = () => document.body.classList.add('turn-skipped');
    card.querySelector('.touch-turn-skip')!.addEventListener('click', done);
    go.addEventListener('click', async () => {
      try {
        await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
        await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
      } catch {
        /* iPhone y algunos navegadores no dejan girar solos: queda el aviso para girarlo a mano */
        return;
      }
    });
    return card;
  }

  /** Mostrar u ocultar; al ocultar se suelta todo (si no, un dedo quedaría "apretado"). */
  show(on: boolean): void {
    if (this.el.hidden === !on) return;
    this.el.hidden = !on;
    if (!on) this.releaseAll();
  }

  /** El juego en pantalla, para los textos de A y B. `own`: dibuja sus propios controles táctiles. */
  setGame(game: string, own = false): void {
    const [a, b, c = ''] = HINTS[game] ?? ['', ''];
    this.hintA.textContent = a;
    this.hintB.textContent = b;
    this.extra.hidden = !c;
    // Un botón que en este juego no hace nada solo estorba (en los menús B sí devuelve).
    this.el.classList.toggle('no-b', !!a && !b);
    this.extra.querySelector('small')!.textContent = c;
    if (game !== this.el.dataset.game) this.releaseAll();
    this.el.dataset.game = game;
    // El juego trae sus controles táctiles: los de aquí se quitan del todo.
    this.el.classList.toggle('is-own', own);
  }

  /** ¿El toque fue sobre el mando? (ORUGA apunta con los toques que caen fuera.) */
  contains(target: EventTarget | null): boolean {
    return target instanceof Node && this.el.contains(target);
  }

  private aimDpad(e: PointerEvent): void {
    const r = this.dpad.getBoundingClientRect();
    const dirs = dpadDirections(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2), r.width / 2);
    this.applyDirs(dirs);
  }

  private applyDirs(dirs: Set<Dir>): void {
    for (const d of ['up', 'down', 'left', 'right'] as const) {
      this.set(d, dirs.has(d));
      this.dpad.querySelector(`[data-dir="${d}"]`)?.classList.toggle('is-down', dirs.has(d));
    }
  }

  private set(button: PadButton, pressed: boolean): void {
    if (pressed === this.held.has(button)) return;
    if (pressed) {
      this.held.add(button);
      navigator.vibrate?.(8); // un toque corto, como un botón de verdad (donde se pueda)
    } else this.held.delete(button);
    this.onButton(button, pressed);
  }

  private releaseAll(): void {
    for (const b of [...this.held]) this.set(b, false);
    this.dpadPointer = null;
    for (const n of this.el.querySelectorAll('.is-down')) n.classList.remove('is-down');
  }
}
