// DAKART: cuando el carro queda inservible (D-188). En vez de cortar de golpe al resultado, llega el helicóptero, llegan el
// camión y una camioneta del equipo, lo enganchan y se lo llevan. La carrera sigue corriendo por detrás. Dura doce
// segundos y cualquier botón la pasa.

import { setCar } from '../../../../packages/games/derrape/physics.ts';
import type { Race } from '../../../../packages/games/derrape/race.ts';
import { gridHeight, place, type Track } from '../../../../packages/games/derrape/track.ts';
import { clamp, lerp, smooth } from '../../../../packages/games/derrape/util.ts';
import { clear, type Tv } from './broadcast.ts';
import type { V3 } from './gl.ts';

/** Cuándo cambia la cámara, cuándo lo enganchan y cuándo se acaba, en segundos. */
export const CUTS = [0, 3.8, 7.6] as const, LONG = 12.4;
/** Un aparato sobre el terreno: dónde va y hacia dónde apunta. */
export interface Ride { p: V3; f: V3; /** Va andando. */ on: boolean }
export interface Scene { truck: Ride; pickup: Ride; pilot: { p: V3; rot: number } | null; /** El cable, de la cola del camión a la trompa del carro. */ rope: [V3, V3] | null; heli: { p: V3; yaw: number; pitch: number } }

const ground = (t: Track, x: number, z: number): number => Math.max(gridHeight(t, x, z), t.waterY);
/** ¿Se puede ir a buscar? En el agua, en el aire o de cabeza en un hueco, no. */
export function reachable(r: Race): boolean {
  const c = r.racers[0]!.car;
  return Math.abs(c.y - gridHeight(r.track, c.x, c.z)) < 2.5 && c.y > r.track.waterY - 0.2 && Math.hypot(c.vx, c.vz) < 4;
}
export class Recovery {
  tv: Tv;
  scene: Scene;
  done = false;
  private t = 0;
  private readonly at: { x: number; z: number; h: number; s: number; d: number };
  private hooked = false;

  constructor(private readonly r: Race) {
    const t = r.track, c = r.racers[0]!.car, h = t.h[c.i] ?? 0;
    this.at = { x: c.x, z: c.z, h, s: c.s, d: c.d };
    this.scene = this.set(0);
    this.tv = this.shoot(0);
  }
  /** Un punto a `f` metros por delante del carro y `d` a la izquierda: por la vía si hay vía, derecho si es campo abierto. */
  private spot(f: number, d: number): V3 {
    const t = this.r.track, a = this.at;
    if (!t.world) { const p = place(t, clamp(a.s + f, 1, t.length - 1), a.d * clamp(1 - Math.abs(f) / 40, 0.2, 1) + d); return [p.x, p.y, p.z]; }
    const x = a.x + Math.sin(a.h) * f + Math.cos(a.h) * d, z = a.z + Math.cos(a.h) * f - Math.sin(a.h) * d;
    return [x, ground(t, x, z), z];
  }
  /** Algo con ruedas en `f`, `d`: apoyado adelante y atrás, para que suba y baje con el terreno. */
  private ride(f: number, d: number, half: number, ahead = 0): Ride {
    const p = this.spot(f + half, d + ahead), q = this.spot(f - half, d - ahead), l = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) || 1;
    return { p: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], f: [(p[0] - q[0]) / l, (p[1] - q[1]) / l, (p[2] - q[2]) / l], on: true };
  }
  private set(t: number): Scene {
    const r = this.r, c = r.racers[0]!.car, tow = CUTS[2] + 0.9, pull = Math.max(0, t - tow), gone = pull * pull * 1.15;
    // El camión pasa por el lado y se para adelante; la camioneta llega detrás de él y se queda junto al carro.
    const k = smooth(0.4, 6.6, t), f = lerp(-88, 13, 1 - (1 - k) ** 1.6), side = smooth(13, 1, f) * 4.8;
    const j = smooth(1.2, 7, t), g = lerp(-96, -2, 1 - (1 - j) ** 1.6);
    const truck = this.ride(f + gone, side, 3, -0.02 * side), pickup = this.ride(g, -5, 1.5);
    truck.on = t < 6.2 || t > tow; pickup.on = t < 6.6;
    let rope: Scene['rope'] = null;
    if (this.hooked) {
      const me = this.ride(gone, 0, 1.3);
      setCar(c, me.p[0], me.p[1], me.p[2], Math.atan2(me.f[0], me.f[2]), Math.asin(clamp(me.f[1], -1, 1)), 0);
      const size = c.spec.size[2] / 2;
      rope = [[truck.p[0] - truck.f[0] * 4.1, truck.p[1] + 1 - truck.f[1] * 4.1, truck.p[2] - truck.f[2] * 4.1], [c.x + me.f[0] * size, c.y + me.f[1] * size, c.z + me.f[2] * size]];
    }
    // El helicóptero baja, se queda encima mientras enganchan y se va siguiéndolos.
    const q = smooth(0, 5.2, t), a = this.at, high = lerp(46, 13, q) + smooth(8.4, LONG, t) * 14, back = lerp(-105, -13, q) + smooth(8.8, LONG, t) * 44, over = this.spot(back, lerp(34, 9, q));
    const heli = { p: [over[0], Math.max(over[1], ground(r.track, a.x, a.z)) + high + Math.sin(t * 1.7) * 0.35, over[2]] as V3, yaw: a.h + lerp(-0.25, -0.5, q) + smooth(8.4, 10, t) * 0.5, pitch: 0.24 * (1 - smooth(2.4, 5, t)) + smooth(8.8, 10.4, t) * 0.2 };
    const stand = this.spot(-0.4, -(c.spec.size[0] / 2 + 1.1));
    return { truck, pickup, pilot: this.hooked ? null : { p: stand, rot: a.h + (t < CUTS[1] ? Math.PI * 0.86 : Math.PI * 0.6) }, rope, heli };
  }
  private shoot(t: number): Tv {
    const n = t >= CUTS[2] ? 2 : t >= CUTS[1] ? 1 : 0, k = clamp((t - CUTS[n]!) / ((CUTS[n + 1] ?? LONG) - CUTS[n]!), 0, 1), h = this.scene.heli.p, me = this.spot(0, 0);
    const up = (q: V3, y: number): V3 => [q[0], q[1] + y, q[2]];
    let eye: V3, look: V3, fov = 0.95;
    if (!n) {
      // Desde el piso, por delante del carro: atrás se ve llegar el helicóptero.
      eye = up(this.spot(7.6 - k * 1.2, -3.4), 1.1 + k * 0.3);
      const see = smooth(0.1, 0.75, k) * 0.42;
      look = [lerp(me[0], h[0], see), lerp(me[1] + 1.1, h[1], see * 0.75), lerp(me[2], h[2], see)];
      fov = 1;
    } else if (n === 1) {
      eye = up(this.spot(17 - k * 3, -10.5), 3.4 - k * 0.9);
      look = up(this.spot(-3 + k * 6, 0.6), 1.3);
    } else {
      // Se los llevan: la cámara se queda y sube.
      eye = up(this.spot(-11, 6.5), 3.2 + k * 5);
      const c = this.r.racers[0]!.car;
      look = [c.x, c.y + 1.2 + k, c.z];
      fov = 0.86;
    }
    const t0 = this.r.track;
    eye[1] = Math.max(eye[1], ground(t0, eye[0], eye[2]) + 0.8);
    for (let i = 0; i < 6 && !clear(t0, eye, look); i++) eye[1] += 1.6;
    return { cam: 'grua', who: 0, eye, look, fov };
  }
  step(dt: number): void {
    if (this.done) return;
    this.t += dt;
    if (this.t >= LONG) { this.done = true; return; }
    if (this.t >= CUTS[2]) this.hooked = true;
    this.scene = this.set(this.t);
    this.tv = this.shoot(this.t);
  }
  /** Lo pasan. */
  skip(): void { this.done = true; }
}
