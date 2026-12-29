// DAKART: los controles en la pantalla táctil (D-179). El pulgar izquierdo gira en una franja, con recorrido; el derecho
// pisa los pedales. Solo se dibuja lo que sirve en ese momento: manejando, los pedales; en la transmisión o la foto, lo de ellas.

/** Lo que pide un pedal. */
export type Foot = 'gas' | 'brake' | 'hand' | 'nitro';
/** Los botones de un toque. */
export type Tap = 'pause' | 'view' | 'rescue' | 'back' | 'next' | 'prev' | 'cam' | 'off' | 'skip' | 'shoot' | 'tone' | 'plate' | 'close';
export type Face = 'no' | 'race' | 'copi' | 'tv' | 'photo' | 'opening' | 'menu';
interface Spot { foot: Foot; x: number; y: number; w: number; h: number }

/** Cuánto gira el pulgar según dónde está en la franja: `x` de -1 (borde izquierdo) a 1. Positivo es a la izquierda, como en el juego. */
export function turnOf(x: number): number {
  const a = Math.min(1, Math.max(0, (Math.abs(x) - 0.08) / 0.62));
  return a ? -Math.sign(x) * a ** 1.25 : 0;
}
/** El pedal que está debajo del dedo, o el más cercano si cayó en el borde. Lejos de todos, ninguno. */
export function footAt(spots: readonly Spot[], x: number, y: number, slack = 16): Foot | null {
  let best: Foot | null = null, d = slack;
  for (const s of spots) {
    const out = Math.hypot(Math.max(s.x - x, 0, x - s.x - s.w), Math.max(s.y - y, 0, y - s.y - s.h));
    if (out < d) { d = out; best = s.foot; }
    if (!out) return s.foot;
  }
  return best;
}
/** Con un solo pulgar: quien viene pisando el acelerador lo sigue pisando al subir al nitro o al freno de mano. */
export function feetOf(first: Foot | null, now: Foot | null): Foot[] {
  if (!now) return first === 'gas' ? ['gas'] : [];
  return first === 'gas' && (now === 'nitro' || now === 'hand') ? ['gas', now] : [now];
}

const ICON: Record<'pause' | 'view' | 'back', string> = {
  pause: '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>',
  view: '<path fill-rule="evenodd" d="M3 7h11q2 0 2 2v1l5-3v10l-5-3v1q0 2-2 2H3q-2 0-2-2V9q0-2 2-2Z"/>',
  back: '<path d="M10 4L2 12l8 8v-5h12V9H10Z"/>',
};
const key = (tap: Tap, name: string, label = name): string => `<button type="button" tabindex="-1" data-tap="${tap}" aria-label="${label}">${name}</button>`;
const icon = (tap: 'pause' | 'view' | 'back', label: string): string => key(tap, `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[tap]}</svg>`, label);

export interface Host {
  tap(t: Tap): void;
  /** Cualquier toque: prende el sonido y pasa el juego a los controles táctiles. */
  woke(): void;
}
export class Thumbs {
  readonly el = document.createElement('div');
  /** Hacia dónde gira el pulgar, de -1 a 1; `null` si no está puesto. */
  steer: number | null = null;
  /** Los pedales pisados. */
  readonly feet = new Set<Foot>();
  private face: Face = 'no';
  private readonly fingers = new Map<number, { first: Foot | null; now: Foot | null }>();
  private wheel: number | null = null;
  private readonly strip: HTMLElement;
  private readonly pedals: HTMLElement;

  constructor(private readonly host: Host) {
    this.el.id = 'thumbs';
    this.el.dataset.testid = 'derrape-tactil';
    this.el.dataset.face = 'no';
    this.el.innerHTML = `
      <div class="th-top">${icon('back', 'Volver')}${icon('view', 'Cambiar la cámara')}${icon('pause', 'Pausa')}</div>
      <div class="th-wheel" data-testid="tactil-volante" aria-label="Volante"><i></i><b></b><i></i></div>
      <div class="th-feet" data-testid="tactil-pedales">
        <span data-foot="hand">Freno de mano<small>derrapa</small></span><span data-foot="nitro" id="th-nitro">Nitro</span>
        <span data-foot="brake">Freno<small>para</small></span><span data-foot="gas">Acelerar</span>
      </div>
      <div class="th-row" data-for="race">${key('rescue', 'Volver a la vía')}</div>
      <div class="th-row" data-for="tv">${key('prev', 'Anterior', 'Carro anterior')}${key('next', 'Siguiente', 'Carro siguiente')}${key('cam', 'Cámara')}${key('off', 'Quitar')}</div>
      <div class="th-row" data-for="photo">${key('shoot', 'Tomar')}${key('tone', 'Tono')}${key('plate', 'Placa')}${key('close', 'Volver')}</div>
      <div class="th-row" data-for="opening">${key('skip', 'Saltar')}</div>`;
    this.strip = this.el.querySelector('.th-wheel')!;
    this.pedals = this.el.querySelector('.th-feet')!;
    for (const b of this.el.querySelectorAll<HTMLElement>('[data-tap]')) {
      b.addEventListener('pointerdown', (e) => { e.stopPropagation(); b.classList.add('on'); });
      for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => b.classList.remove('on'));
      b.addEventListener('click', (e) => { e.stopPropagation(); host.woke(); host.tap(b.dataset.tap as Tap); });
    }
    const grab = (el: HTMLElement, e: PointerEvent): void => { e.preventDefault(); e.stopPropagation(); host.woke(); try { el.setPointerCapture(e.pointerId); } catch { /* ya se levantó */ } };
    this.strip.addEventListener('pointerdown', (e) => { grab(this.strip, e); if (this.wheel === null) { this.wheel = e.pointerId; this.turn(e); } });
    this.strip.addEventListener('pointermove', (e) => { if (e.pointerId === this.wheel) this.turn(e); });
    this.pedals.addEventListener('pointerdown', (e) => { grab(this.pedals, e); const f = this.at(e); this.fingers.set(e.pointerId, { first: f, now: f }); this.press(); });
    this.pedals.addEventListener('pointermove', (e) => {
      const f = this.fingers.get(e.pointerId);
      if (!f) return;
      const now = this.at(e);
      if (now === f.now) return;
      f.now = now;
      // Al llegar al freno se suelta el acelerador; de ahí en adelante manda el pedal nuevo.
      if (now === 'brake' || now === 'gas') f.first = now;
      this.press();
    });
    const lift = (e: PointerEvent): void => {
      if (e.pointerId === this.wheel) { this.wheel = null; this.steer = null; this.strip.style.setProperty('--x', '0'); this.strip.classList.remove('on'); }
      if (this.fingers.delete(e.pointerId)) this.press();
    };
    for (const el of [this.strip, this.pedals]) for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(n, lift);
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  /** Qué controles se ven. Al cambiar se sueltan todos: un dedo no puede quedar pisando lo que ya no está. */
  show(face: Face): void {
    if (face === this.face) return;
    this.face = face;
    this.el.dataset.face = face;
    this.release();
  }
  release(): void {
    this.fingers.clear();
    this.wheel = null; this.steer = null;
    this.strip.style.setProperty('--x', '0');
    this.strip.classList.remove('on');
    this.press();
  }
  private turn(e: PointerEvent): void {
    const r = this.strip.getBoundingClientRect(), x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    this.steer = turnOf(x);
    this.strip.style.setProperty('--x', x.toFixed(3));
    this.strip.classList.add('on');
  }
  private at(e: PointerEvent): Foot | null {
    return footAt([...this.pedals.children].map((c) => { const r = c.getBoundingClientRect(); return { foot: (c as HTMLElement).dataset.foot as Foot, x: r.left, y: r.top, w: r.width, h: r.height }; }), e.clientX, e.clientY);
  }
  private press(): void {
    const was = this.feet.size;
    this.feet.clear();
    for (const f of this.fingers.values()) for (const k of feetOf(f.first, f.now)) this.feet.add(k);
    for (const c of this.pedals.children) c.classList.toggle('on', this.feet.has((c as HTMLElement).dataset.foot as Foot));
    if (this.feet.size > was) navigator.vibrate?.(8);
  }
}
