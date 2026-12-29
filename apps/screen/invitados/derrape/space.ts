// DAKART: de dónde viene cada sonido (D-171). El navegador trae medido cómo le llega un sonido a cada oído según su
// dirección (HRTF); encima se exagera un poco lo de atrás y lo de abajo, que es lo que menos se distingue.

/** Lo último que se le pidió a cada perilla. Pedirle otra vez lo mismo en cada cuadro la deja calculando sin parar. */
const asked = new WeakMap<AudioParam, number>();
const same = (p: AudioParam, v: number, slack: number): boolean => { const was = asked.get(p); if (was !== undefined && (v === was || (v !== 0 && Math.abs(v - was) <= slack))) return true; asked.set(p, v); return false; };
/** Lleva una perilla hasta `v` de a poco, si de verdad cambió. */
export function glide(p: AudioParam, v: number, at: number, t: number): void { if (!same(p, v, Math.abs(v) * 0.001)) p.setTargetAtTime(v, at, t); }
/** Estas perillas se leen cada 3 milésimas y no en cada muestra: en un filtro, eso es casi todo lo que cuesta. */
export function slow(...params: AudioParam[]): void { for (const p of params) try { p.automationRate = 'k-rate'; } catch { /* este navegador no deja: suena igual, solo cuesta más */ } }

/** Dónde están los oídos y hacia dónde miran. */
export interface Ears { p: readonly number[]; f: readonly number[]; u: readonly number[]; r: readonly number[] }
export function seen(p: readonly number[], f: readonly number[], up: readonly number[]): Ears {
  const n = Math.hypot(f[0]!, f[1]!, f[2]!) || 1, a = [f[0]! / n, f[1]! / n, f[2]! / n];
  const r = [a[1]! * up[2]! - a[2]! * up[1]!, a[2]! * up[0]! - a[0]! * up[2]!, a[0]! * up[1]! - a[1]! * up[0]!], m = Math.hypot(r[0]!, r[1]!, r[2]!) || 1;
  for (let i = 0; i < 3; i++) r[i]! /= m;
  return { p, f: a, r, u: [r[1]! * a[2]! - r[2]! * a[1]!, r[2]! * a[0]! - r[0]! * a[2]!, r[0]! * a[1]! - r[1]! * a[0]!] };
}
/** Dirección de un punto vista desde los oídos: derecha, arriba y adelante, de largo 1. Muy cerca se va al frente, para que no salte de un oído al otro. */
export function toward(e: Ears, x: number, y: number, z: number): { right: number; up: number; front: number } {
  const d = [x - e.p[0]!, y - e.p[1]!, z - e.p[2]!], dot = (a: readonly number[]): number => a[0]! * d[0]! + a[1]! * d[1]! + a[2]! * d[2]!;
  const far = Math.hypot(d[0]!, d[1]!, d[2]!), k = Math.min(1, far / 1.6), q = k / (far || 1);
  const right = dot(e.r) * q, up = dot(e.u) * q, front = dot(e.f) * q + 1 - k, n = Math.hypot(right, up, front) || 1;
  return { right: right / n, up: up / n, front: front / n };
}
/** Cuánto se apagan los agudos, en decibeles: atrás y abajo suena más opaco; arriba, un poco más claro. */
export const shade = (up: number, front: number): number => -9 * Math.max(0, -front) ** 0.8 - 4 * Math.max(0, -up) + 3 * Math.max(0, up);

/** Lo que se come el aire: de lejos llegan menos agudos, y por eso se nota que está lejos. */
export const haze = (far: number): number => -Math.min(12, Math.max(0, far - 12) / 9);
/** Qué tanto zumba algo quieto al pasarle por el lado: solo muy cerca y rápido. `side` y `ahead`, en metros desde los oídos. */
export const brush = (side: number, ahead: number, speed: number, size: number): number =>
  Math.min(1, Math.max(0, (speed - 11) / 30)) ** 1.4 * Math.min(1.3, 0.35 + size * 0.6) * Math.exp(-((ahead / 2.6) ** 2) - (Math.max(0, Math.abs(side) - 1.4) / 2.6) ** 2);

/** Un lugar del que sale sonido. La distancia no la maneja él: cada sonido ya sabe qué tan fuerte llega. */
export class Place {
  readonly in: BiquadFilterNode;
  private readonly out: PannerNode;
  private plain = false;
  constructor(ctx: BaseAudioContext, to: readonly AudioNode[]) {
    this.in = ctx.createBiquadFilter();
    this.in.type = 'highshelf'; this.in.frequency.value = 2600; this.in.gain.value = 0; slow(this.in.gain, this.in.frequency);
    this.out = ctx.createPanner();
    this.out.panningModel = 'HRTF'; this.out.distanceModel = 'linear'; this.out.rolloffFactor = 0;
    this.out.positionZ.value = -1;
    this.in.connect(this.out);
    for (const n of to) this.out.connect(n);
  }
  /** Solo a los lados: para parlantes, o cuando varios oyen la misma pantalla. */
  flat(on: boolean): void { this.plain = on; this.out.panningModel = on ? 'equalpower' : 'HRTF'; }
  aim(e: Ears, x: number, y: number, z: number, at: number): void {
    const t = toward(e, x, y, z), o = this.out, side = Math.max(-0.8, Math.min(0.8, t.right));
    for (const [p, v] of [[o.positionX, this.plain ? side : t.right], [o.positionY, this.plain ? 0 : t.up], [o.positionZ, this.plain ? -Math.sqrt(1 - side * side) : -t.front]] as const) if (!same(p, v, 0.004)) p.setValueAtTime(v, at);
    glide(this.in.gain, this.plain ? 0 : shade(t.up, t.front) + haze(Math.hypot(x - e.p[0]!, y - e.p[1]!, z - e.p[2]!)), at, 0.05);
  }
  close(): void { this.in.disconnect(); this.out.disconnect(); }
}
