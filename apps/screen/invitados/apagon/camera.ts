// APAGÓN: la cámara. Gira, se acerca y se corre sobre la ciudad; siempre llega suave a donde se le pide.
import { cross, mul, type Mat, type V3 } from '../derrape/gl.ts';
export const NEAR = 1.5, FAR = 15000, CLOSE = 620;
export interface View { x: number; y: number; z: number; dist: number; yaw: number; pitch: number; fov: number; ap: number }
export interface Shot { VP: Mat; eye: V3; F: V3; R: V3; U: V3; t: number; as: number }
const KEYS = ['x', 'y', 'z', 'dist', 'yaw', 'pitch', 'fov', 'ap'] as const;
/** El juego se mira con un lente largo: las torres no se abren hacia arriba y todo mide parecido, esté cerca o lejos. La portada usa el suyo. */
export const LENS = 0.24;
/** Cuántas veces más lejos hay que pararse con ese lente para ver el mismo pedazo de ciudad que con el de siempre. */
const away = (fov: number): number => (fov < 0.5 ? Math.tan(0.25) / Math.tan(fov / 2) : 1);
export class Camera {
  now: View = { x: 0, y: 6, z: 0, dist: 150, yaw: 0.72, pitch: 0.5, fov: 0.5, ap: 0.25 };
  goal: View = { ...this.now };
  /** Distancia a la que se enfoca. */
  focus = 150;
  /** Hasta dónde se puede ir. */
  span = 350;
  speed = 1;
  /** Hasta dónde se puede alejar: jugando, hasta ver la región entera. */
  most = CLOSE;
  /** En un viaje de una ciudad a otra no hay borde. */
  free = false;
  /** Desenfocar lo que queda lejos del centro, como en una foto. */
  soft = false;
  private tilt = 0.62;
  /** Lo más cercano que se dibuja. Desde muy lejos se corre, para que los pisos no titilen. */
  get near(): number { return this.now.fov < 0.4 ? Math.max(NEAR, (this.reach - 900) * 0.35) : NEAR; }
  jump(v: Partial<View>): void { Object.assign(this.goal, v); Object.assign(this.now, this.goal); this.focus = this.reach; }
  /** A qué distancia de verdad está el ojo. `dist` es cuánta ciudad se ve. */
  get reach(): number { return this.now.dist * away(this.now.fov); }
  go(v: Partial<View>): void { Object.assign(this.goal, v); this.clamp(); }
  clamp(): void {
    const g = this.goal, s = this.free ? 4000 : this.span + Math.max(0, Math.min(1, (g.dist - CLOSE) / 80)) * 1000;
    g.x = Math.max(-s, Math.min(s, g.x)); g.z = Math.max(-s, Math.min(s, g.z));
    g.dist = Math.max(42, Math.min(this.most, g.dist)); g.pitch = Math.max(0.12, Math.min(1.36, g.pitch));
    // Jugando todo está enfocado, salvo que se pida el desenfoque en Ajustes. La portada siempre lo lleva.
    g.ap = g.fov < 0.4 ? (this.soft ? this.reach * 0.0011 : 0) : g.dist * 0.0013; g.y = Math.max(2, Math.min(60, g.y));
  }
  /** Corre la vista en la pantalla: `dx`, `dy` en pixeles. */
  pan(dx: number, dy: number, height: number): void {
    const g = this.goal, k = (2 * Math.tan(g.fov / 2) * g.dist * away(g.fov)) / height, c = Math.cos(this.now.yaw), s = Math.sin(this.now.yaw), f = 1 / Math.max(0.35, Math.sin(this.now.pitch));
    g.x -= dx * k * c + dy * k * f * s; g.z -= -dx * k * s + dy * k * f * c; this.clamp();
  }
  /** Al pasar del borde de la ciudad la vista se va levantando, hasta mirar la región casi como un mapa; al volver, baja a donde estaba. */
  zoom(f: number): void {
    const g = this.goal, was = g.dist; if (was <= CLOSE) this.tilt = g.pitch; g.dist = Math.max(42, Math.min(this.most, was * f));
    if (g.dist > CLOSE) g.pitch = Math.max(this.tilt, this.tilt + (0.84 - this.tilt) * Math.min(1, (g.dist - CLOSE) / 1200)); else if (was > CLOSE) g.pitch = this.tilt; this.clamp();
  }
  turn(a: number, b = 0): void { this.goal.yaw += a; this.goal.pitch += b; this.clamp(); }
  /** Avanza `dt` segundos. Devuelve si se movió. */
  step(dt: number): boolean {
    const k = 1 - Math.exp(-dt * 9 * this.speed); let moved = false;
    for (const q of KEYS) {
      const d = this.goal[q] - this.now[q];
      if (Math.abs(d) > (q === 'yaw' || q === 'pitch' || q === 'fov' ? 4e-4 : 0.012 * Math.max(1, this.now.dist / 120))) { this.now[q] += d * k; if (q !== 'ap') moved = true; } else this.now[q] = this.goal[q];
    }
    const r = this.reach; this.focus += (r - this.focus) * Math.min(1, k * 1.5);
    if (Math.abs(this.focus - r) < 0.05) this.focus = r;
    return moved;
  }
  shot(W: number, H: number, lx = 0, ly = 0, jx = 0, jy = 0): Shot {
    const { x, y, z, yaw, pitch, fov } = this.now, dist = this.reach, ca = Math.cos(yaw), sa = Math.sin(yaw), as = W / H, fo = this.focus, n = this.near;
    const F: V3 = [-sa * Math.cos(pitch), -Math.sin(pitch), -ca * Math.cos(pitch)], R: V3 = [ca, 0, -sa], U = cross(R, F);
    const t = 1 / Math.tan((as < 1 ? fov * 1.45 : fov) / 2);
    const eye = [x, y, z].map((p, i) => p - F[i]! * dist + R[i]! * lx + U[i]! * ly) as V3;
    const d = (a: V3): number => a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2];
    const P = new Float32Array([t / as, 0, 0, 0, 0, t, 0, 0, -((t / as) * lx) / fo - jx / W, -(t * ly) / fo - jy / H, (FAR + n) / (n - FAR), -1, 0, 0, (2 * FAR * n) / (n - FAR), 0]);
    const V = new Float32Array([R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, -d(R), -d(U), d(F), 1]);
    return { VP: mul(P, V), eye, F, R, U, t, as };
  }
  /** Hacia dónde apunta un punto de la pantalla (0 a 1). */
  ray(u: number, v: number, W: number, H: number): { eye: V3; dir: V3 } {
    const s = this.shot(W, H), a = ((u * 2 - 1) * s.as) / s.t, b = (1 - v * 2) / s.t;
    const d = s.F.map((f, i) => f + s.R[i]! * a + s.U[i]! * b) as V3, l = Math.hypot(...d);
    return { eye: s.eye, dir: d.map((q) => q / l) as V3 };
  }
}
