// DAKART: polvo, humo, chispas, astillas, clima y huellas de llanta. Un solo dibujo por cuadro.

import { clamp, noise } from '../../../../packages/games/derrape/util.ts';
import { MAX_CREW } from '../../../../packages/games/derrape/wire.ts';
import type { GL, Program, V3 } from './gl.ts';
import { POUR } from './moods.ts';

export const KIND = { humo: 0, raya: 1, brillo: 2, astilla: 3, faro: 4, haz: 5 } as const;
export interface Grain { x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; grow: number; life: number; age: number; r: number; g: number; b: number; a: number; kind: number; fall: number; drag: number; seed: number }

const MAX = 3600, GRAINS = 1900;
export class Particles {
  readonly list: Grain[] = [];
  private readonly data = new Float32Array(MAX * 12);
  private readonly buffer: WebGLBuffer;
  private readonly vao: WebGLVertexArrayObject;
  /** Resplandores y haces de este cuadro (lamps.ts): van encima del humo. */
  shine: Grain[] = [];
  /** De 0 a 1: cuánto se dibuja (calidad). */
  amount = 1;

  constructor(private readonly gl: GL) {
    this.vao = gl.createVertexArray();
    this.buffer = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);
  }
  add(kind: number, p: V3, v: V3, c: V3, a: number, size: number, life: number, o: { grow?: number; fall?: number; drag?: number } = {}): void {
    if (this.list.length >= GRAINS || Math.random() > this.amount) return;
    this.list.push({ x: p[0], y: p[1], z: p[2], vx: v[0], vy: v[1], vz: v[2], size, grow: o.grow ?? 0, life, age: 0, r: c[0], g: c[1], b: c[2], a, kind, fall: o.fall ?? 0, drag: o.drag ?? 0, seed: Math.random() * 6.28 });
  }
  burst(kind: number, p: V3, n: number, speed: number, c: V3, a: number, size: number, life: number, o: { grow?: number; fall?: number; drag?: number; up?: number; push?: V3 } = {}): void {
    for (let i = 0; i < n; i++) {
      const t = Math.random() * 6.283, q = Math.random() * 2 - 1, r = Math.sqrt(1 - q * q), k = speed * (0.35 + Math.random() * 0.65), w = o.push ?? [0, 0, 0];
      this.add(kind, [p[0] + Math.cos(t) * r * 0.3, p[1] + q * 0.2, p[2] + Math.sin(t) * r * 0.3], [Math.cos(t) * r * k + w[0], Math.abs(q) * k * (o.up ?? 1) + w[1], Math.sin(t) * r * k + w[2]], c, a, size * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.7), o);
    }
  }
  step(dt: number): void {
    const l = this.list;
    for (let i = l.length - 1; i >= 0; i--) {
      const p = l[i]!;
      p.age += dt;
      if (p.age >= p.life) { l[i] = l[l.length - 1]!; l.pop(); continue; }
      const k = Math.max(0, 1 - p.drag * dt);
      p.vx *= k; p.vy = p.vy * k - p.fall * dt; p.vz *= k;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.size += p.grow * dt;
    }
  }
  clear(): void {
    this.list.length = 0;
  }
  /** Lluvia, nieve, ceniza o polvo alrededor de la cámara: siempre los mismos granos, dando la vuelta. */
  private weather(what: string | undefined, eye: V3, vel: V3, time: number, from: number, light: V3, pour: number): number {
    if (!what) return from;
    if (what === 'lluvia') return this.rain(eye, vel, time, from, light, pour);
    const d = this.data, n = Math.floor({ nieve: 560, ceniza: 260, polvo: 150, polen: 130 }[what]! * this.amount), box = 30;
    const wrap = (v: number, c: number): number => c + ((((v - c) % box) + box * 1.5) % box) - box / 2;
    for (let i = 0; i < n && from < MAX; i++) {
      const a = (i * 0.618034) % 1, b = (i * 0.754877) % 1, c = (i * 0.56984) % 1, o = from * 12;
      const fall = what === 'nieve' ? 2.4 : what === 'ceniza' ? 0.9 : 0.15;
      const x = wrap(a * box + Math.sin(time * 0.7 + i) * 0.9 + time * (what === 'polvo' ? 5 : 1), eye[0]), y = wrap(b * box - time * fall * (0.8 + c * 0.4), eye[1]), z = wrap(c * box + Math.cos(time * 0.6 + i * 2) * 0.9, eye[2]);
      const near = Math.hypot(x - eye[0], y - eye[1], z - eye[2]), fade = clamp((near - 0.8) / 2.5, 0, 1) * clamp((box / 2 - near) / 4 + 0.4, 0, 1);
      if (what === 'nieve') d.set([x, y, z, 0.022 + c * 0.022, 0.9, 0.95, 1, 0.85 * fade, -vel[0] * 0.012, 0, -vel[2] * 0.012, 2], o);
      else if (what === 'ceniza') { const hot = i % 3 === 0; d.set([x, y, z, hot ? 0.02 : 0.03, hot ? 5 : 0.24, hot ? 1.3 : 0.22, hot ? 0.2 : 0.22, (hot ? 0.8 : 0.5) * fade, i, time, 0, hot ? 2 : 3], o); }
      else d.set([x, y, z, what === 'polen' ? 0.018 : 0.024, 1, 0.92, what === 'polen' ? 0.55 : 0.75, 0.3 * fade, 0, 0, 0, 2], o);
      from++;
    }
    return from;
  }
  /** Gotas cerca, finas y cortas, y detrás una cortina de gotas lejanas que apenas se ve. La raya de cada una es lo que
   *  se corre mientras dura una foto: quieto cae casi derecha, y rápido viene de frente. */
  private rain(eye: V3, vel: V3, time: number, from: number, light: V3, pour: number): number {
    const d = this.data, all = Math.floor(2200 * this.amount * (0.35 + 0.65 * pour)), open = 0.026, windX = 3.2 + Math.sin(time * 0.6) * 1.4, windZ = 1.6;
    // Con velocidad, las que importan son las de adelante.
    const cx = eye[0] + vel[0] * 0.12, cz = eye[2] + vel[2] * 0.12;
    for (let i = 0; i < all && from < MAX; i++) {
      const a = (i * 0.618034) % 1, b = (i * 0.754877) % 1, c = (i * 0.56984) % 1, e = (i * 0.381966 + 0.3) % 1, far = i % 5 < 2, box = far ? 62 : 24, o = from * 12, fall = 12 + e * 5;
      const wrap = (v: number, m: number): number => m + ((((v - m) % box) + box * 1.5) % box) - box / 2;
      const x = wrap(a * box + time * windX * 0.5, cx), y = wrap(b * box - time * fall, eye[1] + box * 0.12), z = wrap(c * box + time * windZ * 0.5, cz);
      const near = Math.hypot(x - eye[0], y - eye[1], z - eye[2]), fade = clamp((near - 0.7) / 2, 0, 1) * clamp((box * 0.56 - near) / (box * 0.2), 0, 1);
      const g = far ? 0.9 : 1.15 + e * 0.5, bend = far ? 1.7 : 1;
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = far ? 0.02 : 0.006 + e * 0.005;
      d[o + 4] = light[0] * g + 0.05; d[o + 5] = light[1] * g + 0.06; d[o + 6] = light[2] * g + 0.07; d[o + 7] = (far ? 0.34 : 0.3 + a * 0.4) * fade;
      d[o + 8] = (windX - vel[0]) * open * bend; d[o + 9] = (-fall - vel[1] * 0.5) * open * bend; d[o + 10] = (windZ - vel[2]) * open * bend; d[o + 11] = KIND.raya;
      from++;
    }
    return from;
  }
  draw(prog: Program, what: string | undefined, eye: V3, vel: V3, time: number, light: V3 = [0.6, 0.7, 0.8], pour = POUR): void {
    const { gl, data: d } = this;
    let n = 0;
    for (const p of this.list) {
      const t = p.age / p.life, o = n * 12, fade = p.kind === KIND.humo ? Math.min(1, t * 8) * (1 - t) : 1 - t * t;
      d[o] = p.x; d[o + 1] = p.y; d[o + 2] = p.z; d[o + 3] = p.size;
      d[o + 4] = p.r; d[o + 5] = p.g; d[o + 6] = p.b; d[o + 7] = p.a * fade;
      if (p.kind === KIND.raya) { d[o + 8] = p.vx * 0.045; d[o + 9] = p.vy * 0.045; d[o + 10] = p.vz * 0.045; } else { d[o + 8] = p.seed; d[o + 9] = p.age * (p.kind === KIND.astilla ? 9 : 0.5); d[o + 10] = 0; }
      d[o + 11] = p.kind;
      n++;
    }
    for (const p of this.shine) if (n < MAX) d.set([p.x, p.y, p.z, p.size, p.r, p.g, p.b, p.a, p.vx, p.vy, p.vz, p.kind], n++ * 12);
    n = this.weather(what, eye, vel, time, n, light, pour);
    if (!n) return;
    prog.use();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * 12);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  }
}

const MARKS = 1800, BLOBS = MAX_CREW;
/** Huellas de las llantas (se borran las más viejas) y sombra redonda bajo los carros. */
export class Marks {
  private readonly data = new Float32Array((MARKS + BLOBS) * 4 * 6);
  private readonly buffer: WebGLBuffer;
  private readonly vao: WebGLVertexArrayObject;
  private next = 0;
  private readonly last = new Map<string, { x: number; y: number; z: number; ax: number; az: number; a: number }>();
  constructor(private readonly gl: GL) {
    this.vao = gl.createVertexArray();
    this.buffer = gl.createBuffer();
    const index = new Uint32Array((MARKS + BLOBS) * 6);
    for (let i = 0; i < MARKS + BLOBS; i++) index.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }
  clear(): void {
    this.data.fill(0);
    this.last.clear();
  }
  /** Sigue la huella de una rueda; con `a` en cero la corta. */
  trail(id: string, x: number, y: number, z: number, wide: number, a: number): void {
    const was = this.last.get(id);
    if (a < 0.03) { this.last.delete(id); return; }
    if (was && Math.hypot(x - was.x, z - was.z) < 0.55) return;
    const dx = was ? x - was.x : 0, dz = was ? z - was.z : 1, l = Math.hypot(dx, dz) || 1, ax = (dz / l) * wide, az = (-dx / l) * wide;
    if (was && l < 6) {
      const o = this.next * 24;
      this.data.set([was.x + was.ax, was.y, was.z + was.az, was.a, 1, 0, was.x - was.ax, was.y, was.z - was.az, was.a, -1, 0, x + ax, y, z + az, a, 1, 0, x - ax, y, z - az, a, -1, 0], o);
      this.next = (this.next + 1) % MARKS;
    }
    this.last.set(id, { x, y, z, ax, az, a });
  }
  blob(i: number, c: V3, left: V3, ahead: V3, a: number): void {
    const o = (MARKS + i) * 24, q = (u: number, v: number): number[] => [c[0] + left[0] * u + ahead[0] * v, c[1] + left[1] * u + ahead[1] * v, c[2] + left[2] * u + ahead[2] * v, a, u, 2 + v];
    this.data.set([...q(1, -1), ...q(-1, -1), ...q(1, 1), ...q(-1, 1)], o);
  }
  draw(): void {
    const { gl } = this;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data);
    gl.drawElements(gl.TRIANGLES, (MARKS + BLOBS) * 6, gl.UNSIGNED_INT, 0);
  }
}
/** Sacudida de cámara suave: ruido, no saltos al azar. */
export const shaky = (t: number, k: number): number => noise(t * 13, k * 7.7, 3);
