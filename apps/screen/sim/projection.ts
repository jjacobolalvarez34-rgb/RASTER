// Simulador de proyección (D-006): ver la pantalla como se vería proyectada en la pared de un bar,
// sin tener proyector. Sirve para revisar que los textos se lean y que los colores de las mesas se
// distingan con luz ambiente.
//
// Cómo se arma (lo que se ve en la pared = color de la pared × (luz del proyector + luz del lugar)):
//  1. Lo de la pantalla pierde contraste y color (un proyector no da negros ni colores de monitor).
//  2. Se multiplica por la textura de la pared (ladrillo o pintura, o una foto que se suelte encima).
//  3. Se suma la luz del lugar sobre la pared: los negros dejan de ser negros.
//  4. El centro queda más brillante que las esquinas (la lámpara del proyector).
//
// Teclas: V cambia la luz (apagado → bar oscuro → bar con luces → luz de día → apagado);
// Mayús+V lo muestra como desde el fondo del bar. Soltar una foto de una pared con el simulador
// prendido la usa de pared. Por dirección: ?simulador=oscuro|luces|dia y &pared=ladrillo|pintura.

export type SimLight = 'oscuro' | 'luces' | 'dia';
export type SimWall = 'pintura' | 'ladrillo';

export interface SimPreset {
  /** Nombre para mostrar. */
  name: string;
  /** Cuánta luz del lugar cae sobre la pared (0 a 1): sube los negros. */
  ambient: number;
  /** Contraste y saturación que le quedan a la imagen (1 = como en el monitor). */
  contrast: number;
  saturate: number;
  /** Corrimiento de color de la lámpara (grados). */
  hue: number;
  /** Tono cálido de la luz del lugar (0 = blanca, 1 = muy amarilla). */
  warm: number;
}

export const SIM_LIGHTS: SimLight[] = ['oscuro', 'luces', 'dia'];

export const SIM_PRESETS: Record<SimLight, SimPreset> = {
  oscuro: { name: 'Bar oscuro', ambient: 0.07, contrast: 0.92, saturate: 0.92, hue: 3, warm: 0.2 },
  luces: { name: 'Bar con luces', ambient: 0.2, contrast: 0.84, saturate: 0.82, hue: 5, warm: 0.55 },
  dia: { name: 'Con luz de día', ambient: 0.42, contrast: 0.74, saturate: 0.7, hue: 4, warm: 0.1 },
};

export const SIM_WALL_NAME: Record<SimWall, string> = { pintura: 'pared pintada', ladrillo: 'ladrillo' };

/** Siguiente luz con la tecla V (después de la última, se apaga). */
export function nextLight(current: SimLight | null): SimLight | null {
  if (current === null) return SIM_LIGHTS[0]!;
  const i = SIM_LIGHTS.indexOf(current);
  return SIM_LIGHTS[i + 1] ?? null;
}

/** Lee `?simulador=…&pared=…`. `?simulador` solo, o con un valor desconocido, es "bar con luces". */
export function simFromQuery(search: string): { light: SimLight | null; wall: SimWall } {
  const q = new URLSearchParams(search);
  const wall: SimWall = q.get('pared') === 'ladrillo' ? 'ladrillo' : 'pintura';
  if (!q.has('simulador')) return { light: null, wall };
  const v = q.get('simulador') as SimLight;
  return { light: SIM_LIGHTS.includes(v) ? v : 'luces', wall };
}

/** Filtro CSS de la imagen proyectada para una luz. */
export function imageFilter(p: SimPreset): string {
  return `contrast(${p.contrast}) saturate(${p.saturate}) hue-rotate(${p.hue}deg)`;
}

/** Textura de pared dibujada a mano (sin archivos): pintura con manchas, o ladrillo con junta. */
export function paintWall(wall: SimWall, w = 960, h = 540, seed = 7): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  let s = seed >>> 0;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
  if (wall === 'ladrillo') {
    ctx.fillStyle = 'rgb(170 160 148)'; // junta
    ctx.fillRect(0, 0, w, h);
    const bw = 62;
    const bh = 22;
    const gap = 4;
    for (let row = 0, y = 0; y < h; row++, y += bh + gap) {
      for (let x = row % 2 ? -bw / 2 : 0; x < w; x += bw + gap) {
        const k = 0.8 + rnd() * 0.35;
        ctx.fillStyle = `rgb(${Math.round(178 * k)} ${Math.round(104 * k)} ${Math.round(80 * k)})`;
        ctx.fillRect(x, y, bw, bh);
      }
    }
  } else {
    ctx.fillStyle = 'rgb(206 202 194)';
    ctx.fillRect(0, 0, w, h);
    // Manchas suaves (paredes de bar: retoques, humedad, marcas).
    for (let i = 0; i < 40; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = 40 + rnd() * 160;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const a = 0.04 + rnd() * 0.08;
      g.addColorStop(0, `rgb(120 112 100 / ${a})`);
      g.addColorStop(1, 'rgb(120 112 100 / 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  // Grano fino de la superficie.
  const img = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * 22;
    img.data[i] = img.data[i]! + n;
    img.data[i + 1] = img.data[i + 1]! + n;
    img.data[i + 2] = img.data[i + 2]! + n;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export interface ProjectionSimOptions {
  /** Aviso corto en pantalla. */
  toast: (text: string) => void;
  /** Las teclas son de otro (calibrando, juego invitado). */
  blocked: () => boolean;
}

export class ProjectionSim {
  light: SimLight | null = null;
  wall: SimWall;
  far = false;
  private photoUrl: string | null = null;
  private readonly layers: HTMLElement;
  private readonly tag: HTMLElement;

  constructor(private readonly opts: ProjectionSimOptions) {
    const fromQuery = simFromQuery(location.search);
    this.wall = fromQuery.wall;
    this.layers = document.createElement('div');
    this.layers.className = 'sim-layers';
    this.layers.setAttribute('aria-hidden', 'true');
    this.layers.innerHTML = '<div class="sim-wall"></div><div class="sim-ambient"></div><div class="sim-hotspot"></div>';
    this.tag = document.createElement('p');
    this.tag.className = 'sim-tag';
    this.tag.dataset.testid = 'sim-tag';
    document.body.append(this.layers, this.tag);
    this.paint();

    window.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyV' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || opts.blocked()) return;
      if (e.target instanceof HTMLInputElement) return;
      if (e.shiftKey) {
        if (!this.light) return;
        this.far = !this.far;
        this.apply();
        opts.toast(this.far ? 'Desde el fondo del bar (Mayús+V para volver)' : 'De cerca');
        return;
      }
      this.set(nextLight(this.light));
    });
    // Con el simulador prendido, una foto soltada es la pared (antes que la foto de la calibración).
    window.addEventListener(
      'drop',
      (e) => {
        if (!this.light) return;
        const file = [...(e.dataTransfer?.files ?? [])].find((f) => f.type.startsWith('image/'));
        if (!file) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (this.photoUrl) URL.revokeObjectURL(this.photoUrl);
        this.photoUrl = URL.createObjectURL(file);
        this.paint();
        opts.toast('Foto de la pared puesta');
      },
      true,
    );
    if (fromQuery.light) this.set(fromQuery.light, false);
  }

  /** Prende (con una luz) o apaga el simulador. */
  set(light: SimLight | null, announce = true): void {
    this.light = light;
    if (!light) this.far = false;
    this.apply();
    if (!announce) return;
    this.opts.toast(
      light
        ? `Simulador de proyección: ${SIM_PRESETS[light].name} · V: otra luz · Mayús+V: desde lejos · suelta una foto de pared`
        : 'Simulador de proyección apagado',
    );
  }

  private paint(): void {
    const url = this.photoUrl ?? paintWall(this.wall).toDataURL('image/png');
    this.layers.style.setProperty('--sim-wall', `url("${url}")`);
  }

  private apply(): void {
    const on = !!this.light;
    document.body.classList.toggle('sim-on', on);
    document.documentElement.classList.toggle('sim-far', on && this.far);
    if (!this.light) {
      this.tag.textContent = '';
      return;
    }
    const p = SIM_PRESETS[this.light];
    const root = document.body.style;
    root.setProperty('--sim-filter', imageFilter(p));
    root.setProperty('--sim-ambient', String(p.ambient));
    root.setProperty('--sim-warm', String(p.warm));
    const wall = this.photoUrl ? 'foto' : SIM_WALL_NAME[this.wall];
    this.tag.textContent = `Simulador · ${p.name} · ${wall}${this.far ? ' · desde lejos' : ''}`;
  }
}
