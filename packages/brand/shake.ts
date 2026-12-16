/**
 * Sacudida de cámara de los juegos (D-095).
 *
 * Funciona por "trauma": cada golpe suma trauma (de 0 a 1) y el trauma baja solo con el tiempo.
 * La sacudida crece con el cuadrado del trauma, así un golpe chico apenas se nota y uno grande
 * se siente. El movimiento sale de ondas suaves (no de números al azar en cada cuadro), por eso
 * se ve como una cámara que se mueve y no como una imagen que salta.
 *
 * Regla de calma (D-054): solo mueve, nunca cambia el brillo. Con "reducir movimiento" del
 * sistema, la sacudida baja a un tercio.
 */

export interface ShakeOffset {
  /** Corrimiento en unidades del juego. */
  x: number;
  y: number;
  /** Giro en radianes. */
  rot: number;
  /** Acercamiento: 1 es quieto, un poco más de 1 es más cerca. */
  zoom: number;
}

/** Cuánto trauma suma cada tipo de cosa (los juegos eligen con esto, no con números sueltos). */
export const SHAKE = {
  /** Un toque: un golpe a un enemigo, un dash. */
  tap: 0.22,
  /** Un golpe que duele: te pegan, un choque, una explosión chica. */
  hit: 0.38,
  /** Algo grande: alguien muere, una explosión grande. */
  big: 0.55,
  /** Lo más fuerte: el enemigo grande cae, un tanque revienta. */
  huge: 0.72,
} as const;

const STILL: ShakeOffset = { x: 0, y: 0, rot: 0, zoom: 1 };

export interface ShakeOptions {
  /** Corrimiento máximo con trauma 1, en unidades del juego. */
  maxPx?: number;
  /** Giro máximo con trauma 1, en radianes. */
  maxRot?: number;
  /** Acercamiento máximo con trauma 1 (0,03 es un 3 % más cerca). */
  maxZoom?: number;
  /** Cuánto trauma se pierde por segundo. */
  decay?: number;
  /** Multiplica todo (para "reducir movimiento"). */
  amount?: number;
}

export class Shake {
  private trauma = 0;
  private kickX = 0;
  private kickY = 0;
  private readonly maxPx: number;
  private readonly maxRot: number;
  private readonly maxZoom: number;
  private readonly decay: number;
  amount: number;

  constructor(opt: ShakeOptions = {}) {
    this.maxPx = opt.maxPx ?? 22;
    this.maxRot = opt.maxRot ?? 0.012;
    this.maxZoom = opt.maxZoom ?? 0.025;
    this.decay = opt.decay ?? 1.5;
    this.amount = opt.amount ?? (prefersReducedMotion() ? 0.35 : 1);
  }

  /** Cuánto trauma hay ahora (0 a 1). */
  get level(): number {
    return this.trauma;
  }

  /**
   * Suma un golpe. `dirX` y `dirY` (opcionales, largo 1 o menos) empujan la cámara hacia
   * donde fue el golpe, para que se sienta de qué lado vino.
   */
  add(trauma: number, dirX = 0, dirY = 0): void {
    if (!(trauma > 0)) return;
    this.trauma = Math.min(1, this.trauma + trauma);
    const push = trauma * this.maxPx * 0.6;
    this.kickX = clamp(this.kickX + dirX * push, -this.maxPx, this.maxPx);
    this.kickY = clamp(this.kickY + dirY * push, -this.maxPx, this.maxPx);
  }

  /** Avanza el tiempo: el trauma baja y el empujón vuelve al centro. */
  step(dt: number): void {
    if (!(dt > 0)) return;
    this.trauma = Math.max(0, this.trauma - this.decay * dt);
    const back = Math.exp(-12 * dt);
    this.kickX *= back;
    this.kickY *= back;
    if (Math.abs(this.kickX) < 0.05) this.kickX = 0;
    if (Math.abs(this.kickY) < 0.05) this.kickY = 0;
  }

  /** Quieta del todo (al cambiar de partida). */
  reset(): void {
    this.trauma = 0;
    this.kickX = 0;
    this.kickY = 0;
  }

  /** Dónde está la cámara en el segundo `t`. */
  offset(t: number): ShakeOffset {
    const k = this.trauma * this.trauma * this.amount;
    if (k === 0 && this.kickX === 0 && this.kickY === 0) return STILL;
    return {
      x: this.maxPx * k * wave(t, 38, 0.3) + this.kickX * this.amount,
      y: this.maxPx * k * wave(t, 45, 1.9) + this.kickY * this.amount,
      rot: this.maxRot * k * wave(t, 29, 3.7),
      zoom: 1 + this.maxZoom * k,
    };
  }
}

/** Una onda suave entre -1 y 1 hecha de dos senos que no se repiten juntos. */
function wave(t: number, freq: number, phase: number): number {
  return (Math.sin(t * freq + phase) + 0.6 * Math.sin(t * freq * 1.618 + phase * 2.3)) / 1.6;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function prefersReducedMotion(): boolean {
  try {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/**
 * La transformación de un canvas 2D con la cámara sacudida, girando y acercando desde el centro.
 * `unit`: cuántos píxeles del canvas mide una unidad de lo que se va a dibujar (1 para una imagen
 * ya hecha a tamaño del canvas; la escala del juego para el mundo). `offUnit`: lo mismo para el
 * corrimiento (casi siempre la escala del juego). Se usa con `ctx.setTransform(...m)`.
 */
export function shakeTransform(off: ShakeOffset, cw: number, ch: number, unit: number, offUnit: number): [number, number, number, number, number, number] {
  const cos = Math.cos(off.rot) * off.zoom;
  const sin = Math.sin(off.rot) * off.zoom;
  const cx = cw / 2;
  const cy = ch / 2;
  return [cos * unit, sin * unit, -sin * unit, cos * unit, cx - (cos * cx - sin * cy) + off.x * offUnit, cy - (sin * cx + cos * cy) + off.y * offUnit];
}
