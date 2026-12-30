// DAKART: cuando el carro queda inservible (D-188). En vez de cortar de golpe al resultado, llega el helicóptero, llegan el
// camión y una camioneta del equipo, lo enganchan y se lo llevan. La carrera sigue corriendo por detrás. Dura doce
// segundos y cualquier botón la pasa. A los demás de la sala les pasa por delante lo mismo, sin cambiarles la cámara (D-196).

import type { PropKind } from '../../../../packages/games/derrape/maps.ts';
import { setCar, type Car } from '../../../../packages/games/derrape/physics.ts';
import type { Race, Racer } from '../../../../packages/games/derrape/race.ts';
import { towable } from '../../../../packages/games/derrape/rescue.ts';
import { gridHeight, place, type Track } from '../../../../packages/games/derrape/track.ts';
import { clamp, lerp, smooth } from '../../../../packages/games/derrape/util.ts';
import { clear, type Tv } from './broadcast.ts';
import type { V3 } from './gl.ts';

/** Cuándo cambia la cámara, cuándo lo enganchan y cuándo se acaba, en segundos. */
export const CUTS = [0, 3.8, 7.6] as const, LONG = 12.4;
/** Quien lo ve de lejos lo ve irse: a los cuántos segundos ya no queda nada. */
export const GONE = 30;
/** Un aparato sobre el terreno: dónde va y hacia dónde apunta. */
export interface Ride { p: V3; f: V3; /** Va andando. */ on: boolean }
export interface Scene { truck: Ride; pickup: Ride; pilot: { p: V3; rot: number } | null; /** El cable, de la cola del camión a la trompa del carro. */ rope: [V3, V3] | null; heli: { p: V3; yaw: number; pitch: number } }

const ground = (t: Track, x: number, z: number): number => Math.max(gridHeight(t, x, z), t.waterY);
export const reachable = (r: Race): boolean => towable(r, r.racers[0]!);
/** Metros que lleva algo que arrancó hace `s` segundos: acelera y se queda en 11 m/s. */
const roll = (s: number): number => (s <= 0 ? 0 : s < 4.8 ? s * s * 1.15 : 26.5 + (s - 4.8) * 11);
/** Lo que tapa una cámara, a tamaño 1: alto, y ancho abajo y arriba. Lo demás es bajito o muy delgado. */
const COVER: Partial<Record<PropKind, [number, number, number]>> = {
  pino: [9.2, 3, 0.8], pinonevado: [9.2, 3, 0.8], roble: [8.2, 1.5, 5.1], dividivi: [3.2, 1, 5.9], cactus: [3.2, 0.8, 1.1], piedra: [1.1, 1.1, 0.8], pilar: [15.5, 4, 3.2], edificio: [36, 9, 9], aviso: [5.3, 1.5, 2.5],
  contenedor: [5.2, 3.4, 3.4], grua: [29, 1.5, 1.5], tanque: [11, 7.5, 7.5], chatarra: [4.2, 2.9, 1.8], hielo: [4, 1.4, 1.4], colmillo: [5.4, 1.8, 0.6], casa: [5.8, 6, 4.5], iglesia: [15.6, 9.4, 6.4], publico: [2, 2, 2],
};
interface Bulk { x: number; y: number; z: number; h: number; low: number; top: number }
/** ¿Algo se mete entre la cámara y lo que mira? */
export function hidden(bulks: readonly Bulk[], a: V3, b: V3): boolean {
  const dx = b[0] - a[0], dz = b[2] - a[2], l = dx * dx + dz * dz || 1;
  return bulks.some((p) => {
    const u = clamp(((p.x - a[0]) * dx + (p.z - a[2]) * dz) / l, 0, 1), y = lerp(a[1], b[1], u) - p.y;
    return y > -0.5 && y < p.h && Math.hypot(a[0] + dx * u - p.x, a[2] + dz * u - p.z) < lerp(p.low, p.top, clamp(y / p.h, 0, 1)) + 0.4;
  });
}
/** Desde dónde se puede hacer cada toma, en orden de gusto: de qué lado, qué tan lejos y cuánto más alto. */
const ANGLES: readonly [number, number, number][] = [[1, 1, 0], [-1, 1, 0], [1, 0.7, 0], [-1, 0.7, 0], [1, 1.35, 0], [-1, 1.35, 0], [1, 0.8, 4], [-1, 0.8, 4], [1, 0.6, 7], [-1, 0.6, 7]];
export class Recovery {
  tv: Tv;
  scene: Scene;
  done = false;
  private t = 0;
  private readonly at: { x: number; z: number; h: number; s: number; d: number };
  private hooked = false;
  /** El carro que se llevan. El de un amigo es una copia: la carrera no se toca, o la repetición saldría distinta. */
  readonly car: Car;
  readonly who: Racer;
  private readonly bulks: Bulk[] = [];
  private readonly angle: (typeof ANGLES)[number][] = [];

  constructor(private readonly r: Race, n = 0) {
    this.who = r.racers[n]!;
    const t = r.track, c = this.who.car, h = t.h[c.i] ?? 0;
    this.car = this.who.net ? { ...c, wheels: c.wheels.map((w) => ({ ...w })) as Car['wheels'] } : c;
    this.at = { x: c.x, z: c.z, h, s: c.s, d: c.d };
    this.scene = this.set(0);
    if (!this.who.net) for (const p of t.props) {
      const q = COVER[p.kind];
      if (q && Math.abs(p.x - c.x) < 60 && Math.abs(p.z - c.z) < 60 && !r.broken.has(p)) this.bulks.push({ x: p.x, y: p.y, z: p.z, h: q[0] * p.size, low: q[1] * p.size, top: q[2] * p.size });
    }
    this.tv = this.shoot(0);
  }
  /** Ya lo engancharon. */
  get towed(): boolean { return this.hooked; }
  /** Cómo va el rescate de un amigo a los `t` segundos, para adelante o para atrás. `false`: ya se fueron. */
  see(t: number): boolean {
    if (t < 0 || t >= GONE || (!this.r.track.world && this.at.s + 16 + roll(t - CUTS[2] - 0.9) > this.r.track.length - 4)) return false;
    this.hooked = t >= CUTS[2];
    this.scene = this.set(t);
    return true;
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
    const r = this.r, c = this.car, tow = CUTS[2] + 0.9, gone = roll(t - tow), left = Math.max(0, t - LONG);
    // El camión pasa por el lado y se para adelante; la camioneta llega detrás de él y se queda junto al carro.
    const k = smooth(0.4, 6.6, t), f = lerp(-88, 13, 1 - (1 - k) ** 1.6), side = smooth(13, 1, f) * 4.8;
    const j = smooth(1.2, 7, t), g = lerp(-96, -2, 1 - (1 - j) ** 1.6);
    const truck = this.ride(f + gone, side, 3, -0.02 * side), pickup = this.ride(g + roll(left - 0.6), -5, 1.5);
    truck.on = t < 6.2 || t > tow; pickup.on = t < 6.6 || left > 0.6;
    let rope: Scene['rope'] = null;
    if (this.hooked) {
      const me = this.ride(gone, 0, 1.3);
      setCar(c, me.p[0], me.p[1], me.p[2], Math.atan2(me.f[0], me.f[2]), Math.asin(clamp(me.f[1], -1, 1)), 0);
      // La sombra se acuesta donde va, no donde quedó.
      if (this.who.net) { c.s = this.at.s + gone; c.d = this.at.d * clamp(1 - gone / 40, 0.2, 1); }
      const size = c.spec.size[2] / 2;
      rope = [[truck.p[0] - truck.f[0] * 4.1, truck.p[1] + 1 - truck.f[1] * 4.1, truck.p[2] - truck.f[2] * 4.1], [c.x + me.f[0] * size, c.y + me.f[1] * size, c.z + me.f[2] * size]];
    }
    // El helicóptero baja, se queda encima mientras enganchan y se va siguiéndolos.
    const q = smooth(0, 5.2, t), a = this.at, high = lerp(46, 13, q) + smooth(8.4, LONG, t) * 14 + left * 3.5, back = lerp(-105, -13, q) + smooth(8.8, LONG, t) * 44 + roll(left) * 1.8, over = this.spot(back, lerp(34, 9, q));
    const heli = { p: [over[0], Math.max(over[1], ground(r.track, a.x, a.z)) + high + Math.sin(t * 1.7) * 0.35, over[2]] as V3, yaw: a.h + lerp(-0.25, -0.5, q) + smooth(8.4, 10, t) * 0.5, pitch: 0.24 * (1 - smooth(2.4, 5, t)) + smooth(8.8, 10.4, t) * 0.2 };
    const stand = this.spot(-0.4, -(c.spec.size[0] / 2 + 1.1));
    return { truck, pickup, pilot: this.hooked ? null : { p: stand, rot: a.h + (t < CUTS[1] ? Math.PI * 0.86 : Math.PI * 0.6) }, rope, heli };
  }
  /** Dónde va la cámara y qué mira en la toma `n`, cuando va por la parte `k` y desde el ángulo `a`. */
  private view(n: number, k: number, a: (typeof ANGLES)[number], car: V3, heli: V3): { eye: V3; look: V3; fov: number } {
    const me = this.spot(0, 0), up = (q: V3, y: number): V3 => [q[0], q[1] + y, q[2]], from = (f: number, d: number, y: number): V3 => up(this.spot(f * a[1], d * a[0] * a[1]), y + a[2]);
    let eye: V3, look: V3, fov = 0.95;
    if (!n) {
      // Desde el piso, por delante del carro: atrás se ve llegar el helicóptero.
      eye = from(7.6 - k * 1.2, -3.4, 1.1 + k * 0.3);
      const see = smooth(0.1, 0.75, k) * 0.42;
      look = [lerp(me[0], heli[0], see), lerp(me[1] + 1.1, heli[1], see * 0.75), lerp(me[2], heli[2], see)];
      fov = 1;
    } else if (n === 1) {
      eye = from(17 - k * 3, -10.5, 3.4 - k * 0.9);
      look = up(this.spot(-3 + k * 6, 0.6), 1.3);
    } else {
      // Se los llevan: la cámara se queda y sube.
      eye = from(-11, 6.5, 3.2 + k * 5);
      look = up(car, 1.2 + k);
      fov = 0.86;
    }
    const t0 = this.r.track;
    eye[1] = Math.max(eye[1], ground(t0, eye[0], eye[2]) + 0.8);
    for (let i = 0; i < 6 && !clear(t0, eye, look); i++) eye[1] += 1.6;
    return { eye, look, fov };
  }
  /** El primer ángulo desde donde el carro se ve toda la toma. Se escoge una vez por toma, para que la cámara no salte. */
  private pick(n: number): (typeof ANGLES)[number] {
    const from = CUTS[n]!, to = CUTS[n + 1] ?? LONG, wide = (f: number, d: number, low: number): Bulk => { const p = this.spot(f, d); return { x: p[0], y: p[1], z: p[2], h: 2.6, low, top: low }; };
    // Los carros que vinieron también tapan.
    const bulks = n === 2 ? [...this.bulks, wide(-2, -5, 2)] : n === 1 ? [...this.bulks, wide(13, 1.5, 2.4)] : this.bulks;
    let best = ANGLES[0]!, least = Infinity;
    for (const a of ANGLES) {
      let bad = 0;
      for (const k of [0, 0.3, 0.6, 1]) {
        const t = lerp(from, to, k), car = this.spot(n === 2 ? roll(t - CUTS[2] - 0.9) : 0, 0), v = this.view(n, k, a, car, this.scene.heli.p), body: V3 = [car[0], car[1] + 1, car[2]];
        if (hidden(bulks, v.eye, body)) bad += 2;
        if (hidden(this.bulks, v.eye, v.look)) bad++;
      }
      if (bad < least) { least = bad; best = a; }
      if (!bad) break;
    }
    return best;
  }
  private shoot(t: number): Tv {
    const n = t >= CUTS[2] ? 2 : t >= CUTS[1] ? 1 : 0, k = clamp((t - CUTS[n]!) / ((CUTS[n + 1] ?? LONG) - CUTS[n]!), 0, 1), c = this.car;
    return { cam: 'grua', who: 0, ...this.view(n, k, (this.angle[n] ??= this.pick(n)), [c.x, c.y, c.z], this.scene.heli.p) };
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
