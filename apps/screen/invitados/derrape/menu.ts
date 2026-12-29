// DAKART: con qué se arman los menús. Cada sección tiene su cara (D-186): tarjetas con foto para escoger cómo se corre, la
// foto del lugar para preparar una carrera, un televisor para lo que está en vivo, y el garaje para el carro.

import { photosOf } from './loading.ts';

export interface Row {
  name: string;
  /** Explicación corta, dentro del mismo botón. */
  about?: string;
  tip?: string | (() => string);
  value?: () => string;
  turn?: (d: 1 | -1) => void;
  go?: () => void;
  off?: () => boolean;
  type?: (key: string) => void;
  /** Qué tanto pesa. `corre`: lo que arranca la carrera. `foto`: tarjeta. `menor`: lo que casi nunca se toca. `atras`: volver. `fichas`: las pestañas. */
  as?: 'corre' | 'foto' | 'menor' | 'atras' | 'fichas';
  /** Los seguidos con el mismo grupo van juntos, con ese título. `note`, debajo del título. */
  group?: string;
  note?: string;
  /** La tierra que sale en la tarjeta, y cuál de sus fotos. */
  img?: string;
  shot?: number;
  /** Las pestañas, y cuál está abierta. */
  tabs?: readonly string[];
  tab?: number;
}
/** Lo que se ve detrás del menú. Sin escena, el garaje en 3D. */
export interface Scene { kind: 'lugar' | 'tele' | 'liso'; map?: string; name?: string; line?: string }

export interface Box { left: number; top: number; right: number; bottom: number }
export type Way = 'up' | 'down' | 'left' | 'right';
/** El botón que queda hacia ese lado: el más cercano, y mejor si está derecho. -1 si no hay. */
export function near(list: readonly (Box | null)[], from: number, way: Way): number {
  const a = list[from];
  if (!a) return -1;
  const flat = way === 'left' || way === 'right', sign = way === 'left' || way === 'up' ? -1 : 1;
  let best = -1, least = Infinity;
  list.forEach((b, i) => {
    if (!b || i === from) return;
    const gone = flat ? (sign > 0 ? b.left - a.right : a.left - b.right) : sign > 0 ? b.top - a.bottom : a.top - b.bottom;
    // Los bordes inclinados se montan un poco: no por eso dejan de estar al lado.
    if (gone < -14) return;
    const [lo, hi, lo2, hi2] = flat ? [a.top, a.bottom, b.top, b.bottom] : [a.left, a.right, b.left, b.right], apart = Math.max(0, lo2 - hi, lo - hi2);
    const cost = Math.max(0, gone) + apart * 3 + Math.abs(lo + hi - lo2 - hi2) * 0.05;
    if (cost < least) { least = cost; best = i; }
  });
  return best;
}

/** El fondo del menú. Va delante del dibujo en 3D y lo tapa del todo: mientras está, no hace falta dibujar. */
export class Backdrop {
  private key = '';
  private since = 0;
  constructor(private readonly box: HTMLElement) {}
  get on(): boolean { return this.key !== ''; }
  /** Ya tapa el dibujo por completo. */
  get full(): boolean { return this.key !== '' && performance.now() - this.since > 450; }
  show(s: Scene | null): void {
    const key = s ? `${s.kind} ${s.map ?? ''}` : '';
    const text = this.box.querySelector<HTMLElement>('.caption')!;
    text.hidden = !s?.name;
    if (s?.name) { text.querySelector('b')!.textContent = s.name; text.querySelector('span')!.textContent = s.line ?? ''; }
    if (key === this.key) return;
    // De una foto a otra se sigue tapando.
    if (!this.key) this.since = performance.now();
    this.key = key;
    this.box.classList.toggle('on', !!s);
    if (!s) return;
    this.box.dataset.kind = s.kind;
    const frame = this.box.querySelector('.photo')!, old = [...frame.children];
    const drop = (): void => { for (const o of old) o.remove(); };
    if (!s.map) return drop();
    const img = new Image();
    img.alt = '';
    img.onerror = () => img.remove();
    img.src = photosOf(s.map)[0]!;
    void img.decode().catch(() => {}).then(() => { if (this.key !== key) return; frame.append(img); setTimeout(drop, 420); });
  }
}
