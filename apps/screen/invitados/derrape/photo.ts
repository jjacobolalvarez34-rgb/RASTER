// DAKART: la cámara de fotos (D-170). La carrera se congela y se da vueltas alrededor del carro; al disparar sale un PNG
// grande, limpio o con la placa del rally abajo. Nada sale de este equipo: la foto se guarda en Descargas.

import type { V3 } from './gl.ts';
import { dakartLogo } from './logo.ts';
import type { Tv } from './broadcast.ts';

/** Los tonos: el mismo filtro se ve en vivo y queda en la foto. */
export const TONES: readonly [name: string, css: string][] = [
  ['Natural', 'none'], ['Cálida', 'sepia(0.28) saturate(1.35) contrast(1.06)'], ['Fuerte', 'contrast(1.22) saturate(1.3)'], ['Blanco y negro', 'grayscale(1) contrast(1.2)'], ['Vieja', 'sepia(0.75) contrast(0.94) brightness(1.06)'],
];
/** Hacia dónde se mueve: girar, subir, acercar, abrir el lente y mover lo que se mira. De -1 a 1. */
export interface Nudge { turn: number; lift: number; zoom: number; lens: number; aim: number }
const KEYS: Record<string, [keyof Nudge, 1 | -1]> = {
  ArrowLeft: ['turn', -1], KeyA: ['turn', -1], ArrowRight: ['turn', 1], KeyD: ['turn', 1], ArrowUp: ['lift', 1], KeyW: ['lift', 1], ArrowDown: ['lift', -1], KeyS: ['lift', -1],
  KeyE: ['zoom', 1], KeyQ: ['zoom', -1], KeyX: ['lens', 1], KeyZ: ['lens', -1], KeyR: ['aim', 1], KeyF: ['aim', -1],
};
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const NEAR = 2.6, FAR = 45;

export class Photo {
  tone = 0;
  plate = true;
  far = 7.5;
  pitch = 0.22;
  fov = 0.85;
  /** Cuánto más arriba del carro se mira. */
  up = 0.6;
  private readonly held = new Set<string>();
  /** `at`: el centro del carro. `yaw`: desde dónde se empieza. `floor`: la altura del piso en un punto. */
  constructor(private readonly at: V3, public yaw: number, private readonly floor: (x: number, z: number) => number) {}
  key(code: string, on: boolean): boolean { if (!KEYS[code]) return false; if (on) this.held.add(code); else this.held.delete(code); return true; }
  release(): void { this.held.clear(); }
  step(dt: number, pads: readonly (Gamepad | null)[]): void {
    const n: Nudge = { turn: 0, lift: 0, zoom: 0, lens: 0, aim: 0 }, dead = (v = 0): number => (Math.abs(v) < 0.14 ? 0 : v);
    for (const c of this.held) { const [k, d] = KEYS[c]!; n[k] += d; }
    for (const p of pads) {
      if (!p || p.mapping !== 'standard') continue;
      n.turn += dead(p.axes[0]); n.lift -= dead(p.axes[1]); n.lens += dead(p.axes[2]); n.aim -= dead(p.axes[3]);
      n.zoom += (p.buttons[7]?.value ?? 0) - (p.buttons[6]?.value ?? 0);
    }
    this.move(n, dt);
  }
  move(n: Nudge, dt: number): void {
    this.yaw += n.turn * dt * 1.5;
    this.pitch = clamp(this.pitch + n.lift * dt * 0.9, -0.25, 1.45);
    this.far = clamp(this.far * Math.exp(-n.zoom * dt * 1.4), NEAR, FAR);
    this.fov = clamp(this.fov * Math.exp(-n.lens * dt * 0.9), 0.25, 1.5);
    this.up = clamp(this.up + n.aim * dt * 1.6, -0.5, 6);
  }
  /** Con el dedo: arrastrar da la vuelta y sube o baja; abrir dos dedos acerca. Las medidas van en alturas de pantalla. */
  drag(dx: number, dy: number): void { this.yaw -= dx * 2.6; this.pitch = clamp(this.pitch + dy * 1.8, -0.25, 1.45); }
  pinch(by: number): void { this.far = clamp(this.far / clamp(by, 0.5, 2), NEAR, FAR); }
  /** La cámara, siempre por encima del piso. */
  tv(): Tv {
    const look: V3 = [this.at[0], this.at[1] + this.up, this.at[2]], c = Math.cos(this.pitch) * this.far;
    const eye: V3 = [look[0] + Math.sin(this.yaw) * c, look[1] + Math.sin(this.pitch) * this.far, look[2] + Math.cos(this.yaw) * c];
    eye[1] = Math.max(eye[1], this.floor(eye[0], eye[2]) + 0.3);
    return { cam: 'dron', who: 0, eye, look, fov: this.fov };
  }
}

type Ink = 'oscuro' | 'claro';
const logos = new Map<Ink, Promise<HTMLImageElement>>();
/** El logo como imagen, con las letras oscuras para la placa o claras para ponerlo sobre un video. */
export function logoOf(ink: Ink = 'oscuro'): Promise<HTMLImageElement> {
  let l = logos.get(ink);
  if (!l) logos.set(ink, (l = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `data:image/svg+xml,${encodeURIComponent(dakartLogo('todo', '', ink === 'claro' ? undefined : '#1a1210').replace('<svg ', '<svg width="1144" height="346" '))}`; })));
  return l;
}
export interface Caption { title: string; detail: string }
/** El nombre del archivo, con la fecha y la hora de aquí. */
export function fileName(d = new Date()): string {
  const p = (v: number): string => String(v).padStart(2, '0');
  return `dakart-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.png`;
}
/** Revela: le pone el tono y, si va con placa, la franja de abajo. Lo que se dibujó hay que pasarlo ya copiado. */
export async function develop(src: HTMLCanvasElement, tone: number, plate: Caption | null): Promise<HTMLCanvasElement> {
  const out = document.createElement('canvas'), w = (out.width = src.width), h = src.height, bar = plate ? Math.round(h * 0.115) : 0, line = Math.max(2, Math.round(h * 0.006));
  out.height = h + bar;
  const g = out.getContext('2d')!;
  g.filter = TONES[tone]![1];
  g.drawImage(src, 0, 0);
  g.filter = 'none';
  if (!plate) return out;
  const css = getComputedStyle(document.documentElement), big = css.getPropertyValue('--raster-font-display') || 'sans-serif', mono = css.getPropertyValue('--raster-font-mono') || 'monospace';
  await Promise.all([document.fonts.load(`900 40px ${big}`), document.fonts.load(`500 20px ${mono}`)]).catch(() => {});
  g.fillStyle = '#f3ead9'; g.fillRect(0, h, w, bar);
  g.fillStyle = '#1a1210'; g.fillRect(0, h, w, line);
  // El logo a la izquierda, y una banda arcilla cortada en diagonal que lo separa.
  const tall = bar * 0.62, wide = tall * (1144 / 346), x = bar * 0.35;
  await logoOf().then((i) => g.drawImage(i, x, h + line + (bar - line - tall) / 2, wide, tall)).catch(() => {});
  const cut = x + wide + bar * 0.35, lean = bar * 0.3;
  for (const [c, k] of [['#e4572e', 0], ['#f5a623', 0.3]] as const) { const q = cut + k * bar; g.fillStyle = c; g.beginPath(); g.moveTo(q + lean, h + line); g.lineTo(q + lean + bar * 0.2, h + line); g.lineTo(q + bar * 0.2, h + bar); g.lineTo(q, h + bar); g.fill(); }
  const from = cut + bar * 1.05, room = w - from - bar * 0.35;
  g.fillStyle = '#1a1210'; g.textBaseline = 'alphabetic';
  g.font = `900 ${Math.round(bar * 0.34)}px ${big}`; g.fillText(plate.title, from, h + bar * 0.5, room);
  g.font = `500 ${Math.round(bar * 0.22)}px ${mono}`; g.fillText(plate.detail, from, h + bar * 0.81, room);
  return out;
}
/** La app de Android no sabe guardar lo que baja una página. */
export const canSave = (): boolean => !('RasterApp' in window);
export async function keep(c: HTMLCanvasElement, name = fileName()): Promise<boolean> {
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'));
  if (!blob) return false;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  return true;
}
