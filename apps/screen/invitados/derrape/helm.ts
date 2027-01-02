// DAKART: el volante de la cabina. La física dobla las llantas en un instante; aquí el aro pesa: llega con un pelo de
// demora, se devuelve solo, recibe los golpes del terreno, y las manos sueltan y vuelven a agarrar si gira mucho.
// Al meter un cambio, la derecha va a la palanca, la empuja y vuelve. Solo es imagen: no cambia el manejo.

import { type Car } from '../../../../packages/games/derrape/physics.ts';
import { clamp, smooth } from '../../../../packages/games/derrape/util.ts';
import { ROUGH } from './rumble.ts';

/** Cuánto gira el aro con las llantas a tope, hacia cada lado (unos 195 grados). */
export const LOCK = 3.4;
/** Hasta dónde llega cada mano sin soltar, hacia arriba y hacia abajo. Cada una se queda en su lado: si cruzara por encima,
 *  el brazo taparía los relojes. Más allá del tope, el aro le resbala. */
const OVER = 0.95, UNDER = 0.95, SLACK = 0.15;
/** Lo que tarda una mano en soltar, moverse y agarrar. */
const MOVE = 0.19;
/** Lo más rápido que alguien le da vueltas a un volante (radianes por segundo). */
const FAST = 13;

/** Lo que tarda la derecha en llegar a la palanca, en moverla y en volver al aro. */
const GO = 0.12, THROW = 0.1, BACK = 0.2;
/** Cuánto se inclina la palanca (radianes). */
const LEAN = 0.085;

/** Una mano: su ángulo alrededor del aro desde las nueve o las tres, y qué tan levantada va (0 agarrada, 1 en el aire). */
export interface Hand { at: number; lift: number }
interface Grip extends Hand { side: 1 | -1; off: number; t: number; from: number; to: number; home: boolean }
const grip = (side: 1 | -1): Grip => ({ side, at: 0, lift: 0, off: 0, t: -1, from: 0, to: 0, home: false });

export class Helm {
  /** Ángulo del aro. Positivo es hacia la izquierda. */
  angle = 0;
  /** La izquierda y la derecha. */
  readonly hands: readonly [Grip, Grip] = [grip(1), grip(-1)];
  /** Dónde va la derecha: 0 en el aro, 1 en la palanca. Y la palanca: positivo es hacia atrás, que es subir un cambio. */
  away = 0;
  lever = 0;
  private gear = 1;
  private work = 0;
  private way = 0;
  private push = 0;
  private turn = 0;
  private vel = 0;
  private phase = 0;
  private calm = 0;
  private comp = [0, 0];

  /** Derecho y con las manos en su lugar: al empezar, al volver a la vía y al cambiar de cámara. */
  reset(c: Car): void {
    this.angle = this.turn = clamp(c.steer / c.spec.steer, -1, 1) * LOCK;
    this.vel = this.calm = this.away = this.lever = this.work = this.push = 0;
    this.gear = c.gear;
    this.comp = [c.wheels[0].comp, c.wheels[1].comp];
    for (const h of this.hands) { h.t = -1; h.lift = 0; h.off = clamp(this.angle, h.side > 0 ? -OVER : -UNDER, h.side > 0 ? UNDER : OVER) - this.angle; h.at = h.off + this.angle; }
  }
  step(c: Car, dt: number): void {
    if (dt <= 0) return;
    const want = clamp(c.steer / c.spec.steer, -1, 1) * LOCK, [l, r] = c.wheels, v = Math.abs(c.speed);
    // Una sola llanta que pisa una piedra jala el volante hacia su lado.
    const kick = (l.comp - this.comp[0]! - (r.comp - this.comp[1]!)) * smooth(2, 14, v);
    this.comp = [l.comp, r.comp];
    this.vel += clamp(kick * 30, -2.1, 2.1);
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240), back = Math.abs(want) < Math.abs(this.turn) && want * this.turn >= 0;
      // Las manos lo llevan con firmeza; la vuelta la hace casi solo, y se pasa un poquito.
      const w = back ? 15 : 21, damp = back ? 0.62 : 0.8;
      this.vel = clamp(this.vel + ((want - this.turn) * w * w - 2 * damp * w * this.vel) * h, -FAST, FAST);
      this.turn = clamp(this.turn + this.vel * h, -LOCK * 1.04, LOCK * 1.04);
    }
    // El piso se siente en el aro. En el aire, no.
    const rough = ((l.on ? ROUGH[l.surface] : 0) + (r.on ? ROUGH[r.surface] : 0)) / 2;
    this.phase += dt * (16 + v * 0.9);
    this.angle = this.turn + (Math.sin(this.phase) * 0.6 + Math.sin(this.phase * 1.73 + 1) * 0.4) * (rough * smooth(1, 24, v) * 0.045 + 0.0012);
    this.change(c, dt);
    this.reach(dt);
  }
  /** La caja cambia en una décima; la mano llega un pelo después. Con varios cambios seguidos se queda en la palanca. */
  private change(c: Car, dt: number): void {
    if (c.gear !== this.gear) {
      if (c.shift > 0) { this.way = Math.sign(c.gear - this.gear); this.work = THROW; }
      this.gear = c.gear;
    }
    const [left, right] = this.hands;
    if (this.work > 0) {
      // Con la izquierda en el aire la derecha espera: nunca se suelta el volante del todo.
      if (left.t >= 0 && this.away === 0) { if (right.t < 0) return; }
      else { right.t = -1; this.away = Math.min(1, this.away + dt / GO); }
      if (this.away === 1) { this.push = this.way; this.work -= dt; }
    } else { this.push = 0; this.away = Math.max(0, this.away - dt / BACK); }
    this.lever += (this.push * LEAN - this.lever) * (1 - Math.exp(-dt * 38));
    if (!this.away) return;
    // Mientras tanto el aro gira sin ella: cae donde le quede cómodo.
    const to = clamp(this.angle, -UNDER, OVER);
    right.at += (to - right.at) * (1 - Math.exp(-dt * 18));
    right.off = right.at - this.angle;
    right.lift = 0;
  }
  private reach(dt: number): void {
    const [a, b] = this.hands, past = (h: Grip): number => { const up = -h.side * (h.off + this.angle); return Math.max(up - OVER, -up - UNDER); };
    this.calm = Math.abs(this.turn) < 0.55 && Math.abs(this.vel) < 1.2 ? this.calm + dt : 0;
    // Nunca las dos en el aire.
    if (a.t < 0 && b.t < 0 && !this.away) {
      const h = past(a) > past(b) ? a : b, far = Math.abs(a.off) > Math.abs(b.off) ? a : b;
      if (past(h) > 0) this.let(h, -Math.sign(h.off + this.angle) * 0.5, false);
      else if (this.calm > 0.18 && Math.abs(far.off) > 0.3) this.let(far, this.angle, true);
    }
    for (const h of this.hands) {
      if (h === b && this.away) continue;
      if (h.t < 0) {
        const at = h.off + this.angle, held = clamp(at, h.side > 0 ? -OVER - SLACK : -UNDER - SLACK, h.side > 0 ? UNDER + SLACK : OVER + SLACK);
        h.off += held - at; h.at = held; h.lift = 0;
        continue;
      }
      h.t = Math.min(1, h.t + dt / MOVE);
      if (h.home) h.to = this.angle;
      h.at = h.from + (h.to - h.from) * smooth(0.1, 0.9, h.t);
      h.lift = Math.sin(Math.PI * h.t) ** 0.8;
      if (h.t >= 1) { h.off = h.at - this.angle; h.t = -1; h.lift = 0; }
    }
  }
  private let(h: Grip, to: number, home: boolean): void { h.t = 0; h.from = h.at; h.to = to; h.home = home; }
}
