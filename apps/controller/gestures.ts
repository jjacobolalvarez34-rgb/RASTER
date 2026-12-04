// Reconocedor de deslizamientos de la zona de gestos del control (PULSO y otros juegos con
// `gestures`). Puro, sin DOM, para poder probarlo.
//
// Antes (hasta 2026-12-04) un deslizamiento solo contaba si llegaba a la distancia en menos de
// 350 ms desde que se tocó la pantalla, y solo se revisaba mientras el dedo se movía. En el
// celular fallaba: si se dejaba el dedo un momento antes de deslizar, o se deslizaba despacio,
// no se reconocía; y un golpe rápido que el navegador entregaba en un solo evento se perdía al
// soltar. Ahora:
//  - No hay límite de tiempo: cuenta la distancia recorrida desde donde el dedo estaba quieto.
//  - Si el dedo se queda quieto un rato (DWELL) y después arranca suave, el origen pasa a ese
//    punto: así, mantener y luego deslizar funciona, y lo que el dedo se corrió mientras mantenía
//    no se suma.
//  - Al soltar se revisa una última vez con la posición final.

export type SwipeDir = 'left' | 'right' | 'up' | 'down';

export const GESTURE = {
  /** Cuánto se puede mover el dedo (px) y seguir contando como quieto. */
  slop: 10,
  /** Tiempo quieto (ms) tras el cual el deslizamiento empieza a contar desde ahí. */
  dwell: 180,
  /** Cuánto debe dominar un eje sobre el otro para tener dirección. */
  ratio: 1.2,
};

export interface Track {
  /** Origen del deslizamiento. */
  ox: number;
  oy: number;
  /** Último punto donde el dedo estaba "quieto" y cuándo llegó ahí. */
  ax: number;
  ay: number;
  at: number;
  done: boolean;
}

/** Distancia mínima de un deslizamiento según el tamaño de la pantalla del celular. */
export function swipeMin(w: number, h: number): number {
  return Math.min(56, Math.max(32, Math.min(w, h) * 0.12));
}

export function startTrack(x: number, y: number, t: number): Track {
  return { ox: x, oy: y, ax: x, ay: y, at: t, done: false };
}

/** Dirección de un desplazamiento si es lo bastante largo y recto; si no, null. */
export function swipeOf(dx: number, dy: number, min: number): SwipeDir | null {
  if (Math.hypot(dx, dy) < min) return null;
  if (Math.abs(dx) > Math.abs(dy) * GESTURE.ratio) return dx > 0 ? 'right' : 'left';
  if (Math.abs(dy) > Math.abs(dx) * GESTURE.ratio) return dy > 0 ? 'down' : 'up';
  return null;
}

/** El dedo se movió a (x, y) en el momento t. Devuelve la dirección la primera vez que hay deslizamiento. */
export function moveTrack(tr: Track, x: number, y: number, t: number, min: number): SwipeDir | null {
  if (tr.done) return null;
  const step = Math.hypot(x - tr.ax, y - tr.ay);
  if (step > GESTURE.slop) {
    // Salió de donde estaba quieto. Si estuvo quieto un buen rato y arranca suave, el
    // deslizamiento cuenta desde ahí (un salto grande en un solo evento es un deslizamiento rápido
    // que ya venía, no un arranque).
    if (t - tr.at > GESTURE.dwell && step < GESTURE.slop * 3) {
      tr.ox = tr.ax;
      tr.oy = tr.ay;
    }
    tr.ax = x;
    tr.ay = y;
    tr.at = t;
  }
  const dir = swipeOf(x - tr.ox, y - tr.oy, min);
  if (dir) tr.done = true;
  return dir;
}
