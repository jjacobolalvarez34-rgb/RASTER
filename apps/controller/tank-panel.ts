// "Tu tanque" en el celular (ORUGA): cada uno arma cómo se ve el suyo (casco, cañón, orugas,
// calcomanía). Solo se ve, no cambia el juego. Se guarda en el celular y se manda al entrar y al
// cambiar; el color es el de su mesa.

import { cycleTank, DEFAULT_TANK, sanitizeTank, TANK_PARTS, type TankStyle } from '@raster/shared';
import { drawTankPreview } from '@raster/brand';

const KEY = 'raster.tank';

export function savedTank(): TankStyle {
  try {
    return sanitizeTank(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return { ...DEFAULT_TANK };
  }
}

export class TankPanel {
  private readonly el = document.createElement('div');
  private readonly canvas = document.createElement('canvas');
  private style = savedTank();
  private color = '#F2F2F2';
  private raf = 0;

  constructor(
    host: HTMLElement,
    private readonly send: (style: TankStyle) => void,
  ) {
    this.el.className = 'tank-panel';
    this.el.hidden = true;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', 'Tu tanque');
    this.el.dataset.testid = 'tank-panel';
    host.append(this.el);
  }

  get current(): TankStyle {
    return this.style;
  }

  /** `color`: el de su mesa (valor CSS ya resuelto). */
  open(color: string): void {
    this.color = color;
    this.render();
    this.el.hidden = false;
    const loop = (t: number) => {
      drawTankPreview(this.canvas, this.style, this.color, t / 1000);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  close(): void {
    this.el.hidden = true;
    cancelAnimationFrame(this.raf);
  }

  private change(key: keyof TankStyle, delta: number): void {
    this.style = cycleTank(this.style, key, delta);
    try {
      localStorage.setItem(KEY, JSON.stringify(this.style));
    } catch {
      /* sin almacenamiento: vale para esta vez */
    }
    this.send(this.style);
    this.render();
  }

  private render(): void {
    const box = document.createElement('div');
    box.className = 'tank-box';
    const h = document.createElement('h2');
    h.textContent = 'Tu tanque';
    const note = document.createElement('p');
    note.className = 'tank-note';
    note.textContent = 'Para TANKS TANKS. Solo cambia cómo se ve; el color es el de tu mesa.';
    this.canvas.className = 'tank-preview';
    const rows = document.createElement('div');
    rows.className = 'tank-rows';
    for (const part of TANK_PARTS) {
      const row = document.createElement('div');
      row.className = 'tank-row';
      const prev = document.createElement('button');
      prev.type = 'button';
      prev.className = 'tank-arrow';
      prev.setAttribute('aria-label', `${part.label}: anterior`);
      prev.textContent = '<';
      prev.addEventListener('click', () => this.change(part.key, -1));
      const next = document.createElement('button');
      next.type = 'button';
      next.className = 'tank-arrow';
      next.setAttribute('aria-label', `${part.label}: siguiente`);
      next.textContent = '>';
      next.addEventListener('click', () => this.change(part.key, 1));
      next.dataset.testid = `tank-next-${part.key}`;
      const label = document.createElement('span');
      label.className = 'tank-label';
      const small = document.createElement('small');
      small.textContent = part.label;
      const b = document.createElement('b');
      b.textContent = part.options[this.style[part.key]]!;
      b.dataset.testid = `tank-value-${part.key}`;
      label.append(small, b);
      row.append(prev, label, next);
      rows.append(row);
    }
    const done = document.createElement('button');
    done.type = 'button';
    done.className = 'btn-primary';
    done.textContent = 'Listo';
    done.addEventListener('click', () => this.close());
    box.append(h, note, this.canvas, rows, done);
    this.el.replaceChildren(box);
  }
}
