// DAKART: la "piel" de cada carro. Se pinta con código en un lienzo por cada cara (izquierda, derecha,
// techo, frente y cola), en metros del carro: uniones de lata, puertas, remaches, rejillas, números y
// patrocinios inventados. No guarda colores sino recetas, así cada carro cambia de pintura sin repintar:
//   rojo = cuánto del segundo color · verde = sombra (1 limpio, 0 negro) · azul = calcomanía blanca.

import type { CarSpec } from '../../../../packages/games/derrape/cars.ts';
import { rng } from '../../../../packages/games/derrape/util.ts';
import type { GL } from './gl.ts';

const W = 1024, H = 384;
export interface Skin {
  tex: WebGLTexture;
  /** De metros a la piel: 1/largo, 1/alto, 1/ancho. */
  box: [number, number, number];
  /** Óxido y golpes viejos, y cuánto brilla como metal la pintura. */
  wear: number;
  metal: number;
}
type Ink = 'base' | 'dos' | 'blanco' | 'negro';
const INK: Record<Ink, string> = { base: '#00ff00', dos: '#ffff00', blanco: '#00ffff', negro: '#001000' };
type P2 = [number, number];
type Face = 'izq' | 'der' | 'techo' | 'frente' | 'cola';
const FONT = '"Unbounded", "Arial Black", sans-serif';

/** Lápiz en metros. En los lados: (z, y). En el techo: (z, x). Al frente y atrás: (x, y). */
class Pen {
  readonly box: [number, number, number];
  private face: Face = 'izq';
  constructor(readonly g: CanvasRenderingContext2D, readonly spec: CarSpec) {
    this.box = [1 / (spec.size[2] + 0.24), 1 / (spec.size[1] + 0.22), 1 / (spec.size[0] + 0.34)];
  }
  on(...faces: Face[]): (draw: () => void) => void {
    return (draw) => {
      for (const f of faces) {
        const { g } = this, [l, h, w] = this.box, row = { izq: 0, der: 1, techo: 2, frente: 3, cola: 3 }[f];
        this.face = f;
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.beginPath();
        g.rect(f === 'cola' ? W / 2 : 0, row * H, f === 'frente' || f === 'cola' ? W / 2 : W, H);
        g.clip();
        if (f === 'izq') g.setTransform(-W * l, 0, 0, -H * h, W / 2, H);
        else if (f === 'der') g.setTransform(W * l, 0, 0, -H * h, W / 2, 2 * H);
        else if (f === 'techo') g.setTransform(-W * l, 0, 0, H * w, W / 2, 2.5 * H);
        else if (f === 'frente') g.setTransform((W / 2) * w, 0, 0, -H * h, W / 4, 4 * H);
        else g.setTransform((-W / 2) * w, 0, 0, -H * h, W * 0.75, 4 * H);
        draw();
        g.restore();
      }
    };
  }
  fill(ink: Ink, ...pts: P2[]): void {
    const { g } = this;
    g.fillStyle = INK[ink];
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
    g.fill();
  }
  box4(ink: Ink, x0: number, y0: number, x1: number, y1: number): void {
    this.fill(ink, [x0, y0], [x1, y0], [x1, y1], [x0, y1]);
  }
  /** Unión de latas: ranura oscura con un filo apenas más claro al lado. */
  seam(pts: P2[], close = false, w = 0.011, k = 0.8): void {
    const { g } = this;
    const path = (): void => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); if (close) g.closePath(); };
    g.lineJoin = 'round';
    path(); g.strokeStyle = `rgba(0,0,0,${k * 0.25})`; g.lineWidth = w * 3.4; g.stroke();
    path(); g.strokeStyle = `rgba(0,0,0,${k})`; g.lineWidth = w; g.stroke();
  }
  dots(a: P2, b: P2, n: number, r = 0.011): void {
    const { g } = this;
    for (let i = 0; i < n; i++) {
      const t = n < 2 ? 0 : i / (n - 1), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
      g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  }
  round(ink: Ink, x: number, y: number, r: number): void {
    const { g } = this;
    g.fillStyle = INK[ink]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  /** Rejilla: ranuras negras paralelas. */
  slots(x: number, y: number, w: number, h: number, n: number, lean = 0): void {
    for (let i = 0; i < n; i++) { const u = x + (w * (i + 0.5)) / n, q = (w / n) * 0.3; this.fill('negro', [u - q, y], [u + q, y], [u + q + lean, y + h], [u - q + lean, y + h]); }
  }
  /** Texto siempre al derecho para quien mira esa cara; en el techo se lee desde atrás. `size`: alto en metros. */
  text(s: string, x: number, y: number, size: number, ink: Ink, o: { wide?: number; lean?: boolean; turn?: number } = {}): void {
    const { g } = this, m = g.getTransform(), px = m.a * x + m.e, py = m.d * y + m.f;
    g.save();
    // Se quita el espejo y se deja la escala de cada eje.
    if (this.face === 'techo') g.setTransform(0, -Math.abs(m.d), Math.abs(m.a), 0, px, py);
    else g.setTransform(Math.abs(m.a), 0, 0, Math.abs(m.d), px, py);
    if (o.turn) g.rotate(o.turn);
    g.font = `${o.lean === false ? '' : 'italic '}900 100px ${FONT}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const k = size / 72, w = g.measureText(s).width * k;
    g.scale(o.wide && w > o.wide ? (k * o.wide) / w : k, k);
    g.fillStyle = INK[ink];
    g.fillText(s, 0, 4);
    g.restore();
  }
  /** Placa de carrera: recuadro negro con el número en blanco y una tira del segundo color. */
  plate(n: string, x: number, y: number, s: number): void {
    const a = s * 0.62;
    this.box4('negro', x - a, y - s / 2, x + a, y + s / 2);
    if (this.face === 'techo') this.box4('negro', x - s / 2, y - a, x + s / 2, y + a);
    this.text(n, x, y, s * 0.6, 'blanco', { wide: a * 1.7 });
  }
}
const LADOS = ['izq', 'der'] as const;

interface Look { wear: number; metal: number; draw: (p: Pen) => void }
const LOOKS: Record<string, Look> = {
  colibri: { wear: 0.07, metal: 0.35, draw: (p) => {
    p.on(...LADOS)(() => {
      // Bandas inclinadas en la cola y zócalo del segundo color.
      for (const [z, w] of [[-1.98, 0.62], [-1.24, 0.2], [-0.94, 0.09]] as const) p.fill('dos', [z, 0.1], [z + w, 0.1], [z + w + 0.5, 1.5], [z + 0.5, 1.5]);
      p.fill('dos', [-0.9, 0.18], [2, 0.18], [2, 0.36], [-0.8, 0.36]);
      p.box4('negro', -0.84, 0.375, 2, 0.392);
      // Puerta, guardabarros, tapa de gasolina, manija y remaches del ensanche.
      p.seam([[0.62, 0.27], [0.66, 0.86], [0.1, 1.36], [-0.42, 1.36], [-0.46, 0.9], [-0.42, 0.3]], true);
      p.seam([[0.62, 0.62], [0.95, 0.76], [1.9, 0.62]]); p.seam([[-0.6, 0.24], [-0.6, 0.88]]); p.seam([[-1.9, 0.62], [-1.66, 0.7]]);
      p.box4('negro', -0.38, 0.79, -0.2, 0.825); p.round('negro', -0.86, 0.8, 0.055); p.round('base', -0.86, 0.8, 0.042);
      for (const c of [1.25, -1.25]) for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; p.dots([c + Math.cos(a) * 0.56, 0.33 + Math.sin(a) * 0.54], [0, 0], 1, 0.012); }
      p.slots(0.7, 0.44, 0.18, 0.2, 4, 0.05);
      p.plate('07', 0.16, 0.6, 0.4);
      p.text('RASTER', -0.02, 0.27, 0.1, 'blanco'); p.text('PULSO', 1.42, 0.67, 0.075, 'negro', { wide: 0.4 }); p.text('MAMUT', -1.6, 0.79, 0.09, 'blanco', { wide: 0.44 });
    });
    p.on('techo')(() => {
      p.fill('dos', [0.8, -0.32], [2, -0.2], [2, 0.2], [0.8, 0.32]);
      p.seam([[0.92, -0.74], [1.78, -0.62], [1.78, 0.62], [0.92, 0.74]], true); p.seam([[-1.34, -0.55], [0.08, -0.55]]); p.seam([[-1.34, 0.55], [0.08, 0.55]]);
      for (const k of [-1, 1]) { p.box4('negro', 1.12, k * 0.5 - 0.13, 1.32, k * 0.5 + 0.13); for (let i = 0; i < 3; i++) p.box4('base', 1.15 + i * 0.06, k * 0.5 - 0.12, 1.17 + i * 0.06, k * 0.5 + 0.12); p.round('negro', 1.66, k * 0.5, 0.03); }
      p.plate('07', -0.82, 0, 0.52); p.text('RASTER', -1.79, 0, 0.17, 'blanco', { wide: 1.3 }); p.text('RASTER', 0.2, 0, 0.1, 'blanco', { wide: 0.9, turn: Math.PI });
    });
    p.on('cola')(() => { p.box4('dos', -1, 0, 1, 0.5); p.seam([[-0.66, 0.5], [0.66, 0.5], [0.6, 0.88], [-0.6, 0.88]], true); p.text('COLIBRÍ', 0, 0.62, 0.09, 'negro', { wide: 0.8 }); });
    p.on('frente')(() => { p.box4('dos', -1, 0, 1, 0.4); });
  } },
  mula: { wear: 0.24, metal: 0.15, draw: (p) => {
    p.on(...LADOS)(() => {
      p.box4('dos', -2.6, 0.4, 2.6, 0.74); p.box4('blanco', -2.6, 0.745, 2.6, 0.775);
      p.seam([[1.02, 0.5], [1.04, 1.1], [0.48, 1.8], [0.06, 1.8], [0.02, 0.5]], true); p.seam([[-0.5, 0.45], [-0.5, 1.8]]); p.seam([[-2.4, 1.06], [-0.6, 1.06]]); p.seam([[1.1, 0.96], [2.4, 0.9]]);
      p.box4('negro', 0.08, 0.98, 0.26, 1.02); p.round('negro', -0.72, 0.98, 0.06); p.round('base', -0.72, 0.98, 0.046);
      p.dots([-2.36, 1.1], [-0.6, 1.1], 14); p.dots([-0.44, 0.48], [0.9, 0.48], 9);
      p.plate('22', 0.56, 0.87, 0.36);
      p.text('MULA 4x4', -1.5, 0.96, 0.11, 'negro', { wide: 0.7 }); p.text('LLANTAS EL PAISA', 0.2, 0.575, 0.075, 'blanco', { wide: 1 });
    });
    p.on('techo')(() => {
      p.seam([[1.16, -0.8], [2.3, -0.7], [2.3, 0.7], [1.16, 0.8]], true); p.seam([[1.2, 0], [2.3, 0]], false, 0.008, 0.4);
      for (const k of [-1, 1]) { p.box4('dos', 1.2, k * 0.32 - 0.13, 2.36, k * 0.32 + 0.13); p.box4('negro', 1.24, k * 0.6 - 0.08, 1.46, k * 0.6 + 0.08); }
      p.plate('22', 0, 0, 0.6);
    });
    p.on('cola')(() => { p.box4('dos', -1.2, 0.4, 1.2, 0.74); p.seam([[-0.74, 0.62], [0.74, 0.62], [0.74, 1.28], [-0.74, 1.28]], true); p.text('MULA', 0, 1.0, 0.2, 'negro', { wide: 1.1 }); });
    p.on('frente')(() => { p.box4('dos', -1.2, 0.4, 1.2, 0.68); });
  } },
  avispa: { wear: 0.04, metal: 0.6, draw: (p) => {
    p.on(...LADOS)(() => {
      p.fill('dos', [-2, 0.44], [-0.5, 0.36], [2, 0.3], [2, 0.42], [-0.4, 0.62], [-2, 0.98]);
      p.fill('negro', [-2, 0.4], [-0.5, 0.33], [2, 0.275], [2, 0.3], [-0.5, 0.36], [-2, 0.44]);
      p.seam([[0.7, 0.24], [0.74, 0.76], [0, 1.14], [-0.36, 1.14], [-0.3, 0.78], [-0.22, 0.26]], true); p.seam([[0.82, 0.6], [1.9, 0.46]]); p.seam([[-0.62, 0.2], [-0.72, 0.86]]);
      p.box4('negro', -0.18, 0.7, -0.02, 0.73); p.slots(-1.86, 0.62, 0.24, 0.16, 5, 0.04);
      p.plate('13', 0.24, 0.55, 0.32);
      p.text('AVISPA', -1.28, 0.8, 0.085, 'blanco', { wide: 0.5 }); p.text('OCHO BITS', 1.3, 0.58, 0.05, 'negro', { wide: 0.42 }); p.text('RASTER', 0.2, 0.3, 0.06, 'blanco');
    });
    p.on('techo')(() => {
      p.fill('dos', [0.96, -0.1], [2, -0.34], [2, 0.34], [0.96, 0.1]); p.fill('dos', [-0.42, -0.5], [0.02, -0.5], [0.02, -0.34], [-0.42, -0.34]); p.fill('dos', [-0.42, 0.5], [0.02, 0.5], [0.02, 0.34], [-0.42, 0.34]);
      p.seam([[1.0, -0.74], [1.8, -0.7], [1.8, 0.7], [1.0, 0.74]], true); p.seam([[-0.5, -0.62], [-1.86, -0.7], [-1.86, 0.7], [-0.5, 0.62]], true);
      p.box4('negro', 1.36, -0.34, 1.6, 0.34); for (let i = 0; i < 4; i++) p.box4('base', 1.39 + i * 0.055, -0.33, 1.405 + i * 0.055, 0.33);
      for (const k of [-1, 1]) for (const z of [1.72, -1.78]) p.round('negro', z, k * 0.56, 0.03);
      p.text('13', -0.2, 0, 0.34, 'negro', { wide: 0.6 }); p.text('OCHO BITS', -1.85, 0, 0.17, 'blanco', { wide: 1.5 }); p.text('OCHO BITS', 0.16, 0, 0.08, 'blanco', { wide: 0.84, turn: Math.PI });
    });
    p.on('cola')(() => { p.box4('dos', -1, 0.3, 1, 0.46); p.text('AVISPA', 0, 0.86, 0.07, 'negro', { wide: 0.7 }); });
  } },
  sapo: { wear: 0.42, metal: 0, draw: (p) => {
    p.on(...LADOS)(() => {
      p.box4('dos', -1.9, 0.3, 1.9, 0.46); p.seam([[-0.6, 0.36], [-0.6, 0.8]]); p.seam([[0.62, 0.36], [0.62, 0.78]]); p.dots([-0.52, 0.74], [0.54, 0.74], 10); p.dots([-0.52, 0.5], [0.54, 0.5], 10);
      p.text('SAPO', 0, 0.62, 0.16, 'negro', { wide: 0.86 }); p.text('88', 0.92, 0.6, 0.15, 'blanco', { wide: 0.34 });
    });
    p.on('techo')(() => { p.plate('88', -0.22, 0, 0.44); p.box4('dos', 0.9, -0.3, 1.1, 0.3); p.box4('dos', 1.2, -0.3, 1.26, 0.3); });
  } },
  buitre: { wear: 0.78, metal: 0.1, draw: (p) => {
    p.on(...LADOS)(() => {
      p.fill('negro', [-2.5, 0.2], [2.5, 0.2], [2.5, 0.36], [0.2, 0.42], [-2.5, 0.54]);
      // Puerta de otro carro: por eso es del segundo color.
      p.fill('dos', [0.28, 0.34], [0.32, 0.9], [-0.6, 0.9], [-0.66, 0.34]); p.seam([[0.28, 0.34], [0.32, 0.9], [-0.36, 1.36], [-0.7, 1.36], [-0.6, 0.9], [-0.66, 0.34]], true, 0.018, 0.95);
      p.box4('negro', -0.54, 0.78, -0.36, 0.815); p.seam([[0.4, 0.8], [2.3, 0.72]], false, 0.014); p.seam([[-0.78, 0.3], [-0.84, 0.92]], false, 0.014);
      // Parche remachado y soldadura.
      p.box4('negro', -1.02, 0.56, -0.84, 0.8); p.dots([-1.0, 0.58], [-0.86, 0.58], 3, 0.014); p.dots([-1.0, 0.78], [-0.86, 0.78], 3, 0.014); p.dots([0.24, 0.4], [0.28, 0.86], 7, 0.014);
      p.fill('dos', [1.98, 0.62], [2.3, 0.7], [2.05, 0.74], [2.3, 0.8], [1.9, 0.82]);
      p.text('XIII', -0.16, 0.6, 0.22, 'negro', { wide: 0.6, lean: false });
    });
    p.on('techo')(() => {
      p.box4('negro', 0.36, -0.42, 2.2, 0.42); p.seam([[0.4, -0.84], [2.2, -0.8], [2.2, 0.8], [0.4, 0.84]], true, 0.018); p.seam([[-1.74, -0.8], [-2.3, -0.76], [-2.3, 0.76], [-1.74, 0.8]], true, 0.018);
      p.dots([-0.82, -0.5], [-0.4, -0.5], 5, 0.016); p.dots([-0.82, 0.5], [-0.4, 0.5], 5, 0.016); p.text('XIII', -0.62, -0.02, 0.3, 'blanco', { wide: 0.7, lean: false });
    });
    p.on('cola')(() => { p.box4('negro', -1, 0.2, 1, 0.5); p.seam([[-0.7, 0.55], [0.7, 0.55], [0.7, 0.92], [-0.7, 0.92]], true, 0.018); });
  } },
  toro: { wear: 0.7, metal: 0.05, draw: (p) => {
    p.on(...LADOS)(() => {
      p.box4('dos', -3, 0.5, 3, 0.86); p.box4('blanco', -0.4, 1.34, 3, 1.37); p.box4('blanco', -0.4, 1.27, 3, 1.285);
      p.seam([[0.98, 0.6], [1.0, 1.4], [0.62, 2.3], [0.3, 2.3], [0.26, 0.6]], true, 0.018); p.seam([[-0.34, 0.6], [-0.34, 2.3]], false, 0.018); p.seam([[1.12, 0.92], [2.7, 0.86]], false, 0.016); p.box4('negro', 0.32, 1.16, 0.52, 1.2);
      p.dots([-0.3, 0.92], [0.2, 0.92], 5, 0.018); p.dots([1.16, 1.42], [2.7, 1.36], 12, 0.018); p.slots(1.7, 0.98, 0.66, 0.24, 9, 0.05);
      p.text('TORO', 0.62, 1.03, 0.2, 'blanco', { wide: 0.6, lean: false }); p.text('CARGA PELIGROSA', 0.3, 0.7, 0.08, 'negro', { wide: 1.1 });
    });
    p.on('techo')(() => { p.seam([[1.1, -0.86], [2.7, -0.8], [2.7, 0.8], [1.1, 0.86]], true, 0.018); p.seam([[1.1, 0], [2.7, 0]], false, 0.016); p.plate('3', 0.1, 0, 0.7); for (const k of [-1, 1]) p.box4('dos', 1.1, k * 0.5 - 0.1, 2.8, k * 0.5 + 0.1); });
    p.on('frente')(() => { p.box4('dos', -1.4, 0.4, 1.4, 0.86); });
  } },
  cometa: { wear: 0.02, metal: 0.8, draw: (p) => {
    p.on(...LADOS)(() => {
      p.fill('negro', [-2.4, 0.06], [2.4, 0.06], [2.4, 0.16], [0.6, 0.24], [-0.4, 0.3], [-2.4, 0.34]);
      p.fill('dos', [-2.3, 0.4], [-0.5, 0.34], [0.7, 0.28], [2.3, 0.18], [2.3, 0.23], [0.7, 0.35], [-0.4, 0.44], [-2.3, 0.62]);
      p.seam([[0.42, 0.14], [0.4, 0.56]]); p.seam([[-0.5, 0.14], [-0.62, 0.7]]); p.seam([[-2.1, 0.7], [-0.7, 0.72]]); p.slots(0.52, 0.36, 0.2, 0.12, 4, 0.04);
      p.text('01', -0.96, 0.6, 0.17, 'negro', { wide: 0.36 }); p.text('RASTER', -0.02, 0.4, 0.075, 'negro'); p.text('COMETA', -1.86, 0.52, 0.05, 'blanco', { wide: 0.36 });
    });
    p.on('techo')(() => {
      p.fill('dos', [0.9, -0.06], [2.3, -0.24], [2.3, 0.24], [0.9, 0.06]); for (const k of [-1, 1]) { p.fill('negro', [0.6, k * 0.44], [1.9, k * 0.36], [1.9, k * 0.44], [0.6, k * 0.62]); p.slots(1.02, k * 0.76 - 0.1, 0.36, 0.2, 6); p.seam([[-0.7, k * 0.42], [-2.1, k * 0.42]]); p.slots(-1.6, k * 0.7 - 0.12, 0.4, 0.24, 6); }
      p.text('01', 1.72, 0, 0.26, 'blanco', { wide: 0.4 }); p.text('RASTER', -2.0, 0, 0.15, 'blanco', { wide: 1.3 }); p.seam([[0.84, -0.8], [0.84, 0.8]]); p.seam([[-0.72, -0.8], [-0.72, 0.8]]);
    });
    p.on('cola')(() => p.box4('negro', -1.2, 0, 1.2, 0.56));
  } },
};

/** Pinta la piel. Pesa unos 8 MB en la tarjeta: solo se hace la de los carros que corren. */
export function skin(gl: GL, spec: CarSpec): Skin {
  const c = document.createElement('canvas'), look = LOOKS[spec.id]!;
  c.width = W; c.height = H * 4;
  const g = c.getContext('2d')!, pen = new Pen(g, spec), r = rng(spec.id.length * 97 + spec.mass);
  g.fillStyle = INK.base; g.fillRect(0, 0, W, H * 4);
  look.draw(pen);
  // Mugre en las uniones y rayones finos.
  for (let i = 0; i < 60 + look.wear * 500; i++) {
    const x = r() * W, y = r() * H * 4, l = 6 + r() * 50 * (0.4 + look.wear), a = (r() - 0.5) * 0.5;
    g.strokeStyle = `rgba(0,0,0,${0.06 + r() * 0.22 * (0.4 + look.wear)})`; g.lineWidth = 0.6 + r() * 0.8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const an = gl.getExtension('EXT_texture_filter_anisotropic');
  if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  return { tex, box: pen.box, wear: look.wear, metal: look.metal };
}
