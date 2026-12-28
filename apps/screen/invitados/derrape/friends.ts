// DAKART con amigos: los nombres sobre los carros y lo que hace falta para invitar.

import type { Race } from '../../../../packages/games/derrape/race.ts';
import { cleanCode, CODE_SIZE } from '../../../../packages/games/derrape/wire.ts';
import type { Shot } from './renderer.ts';

export const NICKS = ['Relámpago', 'Guayabo', 'Ceniza', 'Pantera', 'Zurdo', 'Centella', 'Mapache', 'Tornillo', 'Bocina', 'Canela'];

/** Lo que alguien pegó o el enlace que abrió: el código de la sala, o vacío si no hay. */
export function codeIn(text: string): string {
  const t = text.trim(), link = /[?&](?:sala|ver)=([a-z]+)/i.exec(t), code = cleanCode(link ? link[1]! : t.length <= CODE_SIZE + 3 ? t : '');
  return code.length === CODE_SIZE ? code : '';
}

/** El enlace es para mirar la carrera, no para correr. */
export const toWatch = (text: string): boolean => /[?&]ver=[a-z]/i.test(text);

/** Copia un texto. En la red local no hay https y el navegador no presta el portapapeles nuevo: se usa el de antes. */
export async function copyText(text: string): Promise<boolean> {
  try { if (isSecureContext && navigator.clipboard) { await navigator.clipboard.writeText(text); return true; } } catch { /* se intenta del otro modo */ }
  const t = document.createElement('textarea');
  t.value = text;
  t.style.cssText = 'position:fixed;opacity:0';
  document.body.append(t);
  t.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* no se pudo */ }
  t.remove();
  return ok;
}

/** Dónde cae un punto del mundo en la pantalla, de 0 a 1. null si queda detrás. */
export function project(shot: Pick<Shot, 'eye' | 'to' | 'up' | 'fov'>, aspect: number, p: readonly [number, number, number]): { x: number; y: number; far: number } | null {
  const unit = (a: number[]): number[] => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  const cross = (a: number[], b: number[]): number[] => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
  const dot = (a: number[], b: number[]): number => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
  const f = unit(shot.to.map((v, i) => v - shot.eye[i]!)), s = unit(cross(f, [...shot.up])), u = cross(s, f), d = p.map((v, i) => v - shot.eye[i]!), far = dot(d, f);
  if (far < 1) return null;
  const k = 1 / (Math.tan(shot.fov / 2) * far);
  return { x: 0.5 + (dot(d, s) * k) / aspect / 2, y: 0.5 - (dot(d, u) * k) / 2, far };
}

const NAMES = 7;
/** Nombre y distancia sobre el carro de cada amigo. */
export class Tags {
  private tags: { el: HTMLElement; name: HTMLElement; far: HTMLElement; text: string }[] = [];
  constructor(private box: HTMLElement) {}

  build(r: Race | null): void {
    this.box.replaceChildren();
    this.tags = (r?.net || r?.tale ? r.racers.slice(1) : []).map((a) => {
      const el = document.createElement('div'), name = document.createElement('b'), far = document.createElement('span');
      name.textContent = a.name;
      el.append(name, far);
      el.hidden = true;
      this.box.append(el);
      return { el, name, far, text: '' };
    });
  }
  draw(r: Race, shot: Shot, w: number, h: number): void {
    const me = r.racers[0]!.car, gap = (c: { x: number; z: number }): number => Math.hypot(c.x - me.x, c.z - me.z);
    // Con la carrera llena solo llevan nombre los más cercanos: todos a la vez taparían la vía.
    const reach = this.tags.length <= NAMES ? 700 : Math.min(700, r.racers.slice(1).map((a) => gap(a.car)).sort((a, b) => a - b)[NAMES - 1]!);
    this.tags.forEach((t, i) => {
      const a = r.racers[i + 1]!, c = a.car, at = a.out ? null : project(shot, w / h, [c.x, c.y + c.spec.size[1] * 0.5 + 0.9, c.z]), far = gap(c);
      t.el.hidden = !at || far > reach || at.x < -0.05 || at.x > 1.05 || at.y < 0 || at.y > 1;
      if (t.el.hidden) return;
      t.el.style.transform = `translate(${(at!.x * w).toFixed(1)}px, ${(at!.y * h).toFixed(1)}px) translate(-50%, -100%)`;
      t.el.style.opacity = String(Math.round((far < 60 ? 1 : Math.max(0.45, 1 - (far - 60) / 700)) * 20) / 20);
      const text = `${a.sos ? 'necesita ayuda ' : ''}${far > 25 ? `${Math.round(far / 5) * 5} m` : ''}`;
      if (text !== t.text) { t.text = text; t.far.textContent = text; }
    });
  }
}
