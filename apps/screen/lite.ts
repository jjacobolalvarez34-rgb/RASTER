// Modo liviano (pedido del dueño para aparatos débiles: el proyector Android, un PC sin tarjeta de
// video). Apaga lo que solo adorna (fondo de muro LED, barrido CRT, cintas, animaciones de CSS),
// dibuja el campo de los juegos a menor resolución, baja los cuadros por segundo de las visuales y
// le avisa a los juegos invitados (evento `raster-lite`) para que aligeren lo suyo.
//
// Se elige en la pausa ("Modo liviano") o con `?liviano` en la dirección. Si nadie lo eligió, se
// prende solo cuando el equipo es chico (2 núcleos o 2 GB) o cuando los primeros segundos van a
// menos de 30 cuadros por segundo. Se guarda en este equipo (no en el lugar): otro aparato del
// mismo bar puede ir completo.

export const LITE_KEY = 'raster-liviano';
/** Por debajo de esto, el equipo no da: se prende solo (si nadie eligió). */
const MIN_FPS = 30;
/** Cuánto se mide al arrancar. */
const WATCH_MS = 8000;

type Choice = 'si' | 'no' | null;

interface Storage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

/** ¿Es un equipo chico? (Si el navegador no lo dice, se supone que no.) */
export function weakDevice(nav: { hardwareConcurrency?: number; deviceMemory?: number }): boolean {
  return (!!nav.hardwareConcurrency && nav.hardwareConcurrency <= 2) || (!!nav.deviceMemory && nav.deviceMemory <= 2);
}

/** La mediana de los cuadros por segundo a partir de los tiempos entre cuadros (ms). */
export function medianFps(gaps: readonly number[]): number {
  const ok = gaps.filter((g) => g > 0 && g < 1000).sort((a, b) => a - b);
  if (!ok.length) return 0;
  return 1000 / ok[Math.floor(ok.length / 2)]!;
}

export class Lite {
  private onValue = false;
  private readonly listeners: ((on: boolean) => void)[] = [];
  /** Si se prendió solo (para avisarlo una vez). */
  auto = false;

  constructor(
    private readonly store: Storage = localStorage,
    force = new URLSearchParams(location.search).has('liviano'),
    nav: { hardwareConcurrency?: number; deviceMemory?: number } = navigator as never,
  ) {
    const choice = this.choice;
    this.onValue = force || choice === 'si' || (choice === null && weakDevice(nav));
    this.auto = !force && choice === null && this.onValue;
  }

  get on(): boolean {
    return this.onValue;
  }

  private get choice(): Choice {
    const v = this.store.getItem(LITE_KEY);
    return v === 'si' || v === 'no' ? v : null;
  }

  /** Cuando lo elige la persona: queda guardado en este equipo. */
  set(on: boolean): void {
    this.store.setItem(LITE_KEY, on ? 'si' : 'no');
    this.auto = false;
    this.apply(on);
  }

  onChange(fn: (on: boolean) => void): void {
    this.listeners.push(fn);
  }

  private apply(on: boolean): void {
    if (on === this.onValue) return;
    this.onValue = on;
    for (const fn of this.listeners) fn(on);
  }

  /**
   * Mide los primeros segundos; si va lento y nadie eligió, prende el modo liviano. `frame` es
   * requestAnimationFrame (se pasa para probarlo). Devuelve los cuadros por segundo medidos.
   */
  watch(frame: (cb: (t: number) => void) => void = requestAnimationFrame, ms = WATCH_MS): Promise<number> {
    return new Promise((done) => {
      const gaps: number[] = [];
      let start = 0, last = 0;
      const tick = (t: number) => {
        if (!start) start = t;
        else gaps.push(t - last);
        last = t;
        if (t - start < ms) return frame(tick);
        const fps = medianFps(gaps);
        if (fps && fps < MIN_FPS && this.choice === null && !this.onValue) {
          this.auto = true;
          this.apply(true);
        }
        done(fps);
      };
      frame(tick);
    });
  }
}
