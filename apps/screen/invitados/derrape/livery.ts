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
  mula: { wear: 0.12, metal: 0.4, draw: (p) => {
    p.on(...LADOS)(() => {
      // Cuña del segundo color que sube hacia la cola, con sus filos.
      p.fill('dos', [2.4, 0.5], [0.9, 0.62], [-0.9, 1.0], [-2.4, 1.5], [-2.4, 0.5]); p.fill('blanco', [2.4, 0.72], [0.96, 0.76], [-0.86, 1.1], [-0.98, 1.1], [0.9, 0.7], [2.4, 0.66]);
      p.fill('negro', [2.4, 0.4], [-2.4, 0.4], [-2.4, 0.6], [2.4, 0.52]);
      p.seam([[0.88, 0.5], [0.92, 1.2], [0.22, 1.82], [-0.16, 1.82], [-0.2, 0.5]], true); p.seam([[-0.62, 0.5], [-0.66, 1.3]]); p.seam([[1.0, 1.04], [2.3, 0.9]]); p.seam([[-0.7, 1.24], [-2.3, 1.22]]);
      p.box4('negro', -0.12, 1.08, 0.06, 1.12); p.dots([-2.1, 1.28], [-0.72, 1.3], 10); p.dots([-0.56, 0.58], [0.8, 0.58], 9);
      p.plate('22', 0.42, 0.86, 0.42); p.text('LLANTAS EL PAISA', -1.52, 1.12, 0.08, 'blanco', { wide: 1 }); p.text('MULA', 1.52, 0.98, 0.1, 'negro', { wide: 0.5 });
    });
    p.on('techo')(() => {
      p.seam([[1.08, -0.78], [2.1, -0.7], [2.1, 0.7], [1.08, 0.78]], true); p.fill('dos', [1.0, -0.12], [2.4, -0.3], [2.4, 0.3], [1.0, 0.12]);
      for (const k of [-1, 1]) for (const z of [1.16, 2.02]) p.round('negro', z, k * 0.62, 0.028);
      p.plate('22', -0.3, 0, 0.5); p.text('RASTER', -2.1, 0, 0.2, 'blanco', { wide: 1.4 });
    });
    p.on('cola')(() => { p.box4('dos', -1.2, 0.5, 1.2, 1.5); p.text('MULA', 0, 1.24, 0.12, 'blanco', { wide: 0.9 }); });
    p.on('frente')(() => { p.box4('dos', -1.2, 0.4, 1.2, 0.76); });
  } },
  avispa: { wear: 0.04, metal: 0.6, draw: (p) => {
    p.on(...LADOS)(() => {
      // Tres franjas finas que arrancan en el faro y se abren en la cadera.
      for (let i = 0; i < 3; i++) p.fill(i === 1 ? 'negro' : 'dos', [1.8, 0.5 - i * 0.05], [0.4, 0.5 - i * 0.055], [-0.5, 0.52 - i * 0.07], [-2, 0.72 - i * 0.12], [-2, 0.63 - i * 0.12], [-0.5, 0.47 - i * 0.07], [0.4, 0.465 - i * 0.055], [1.8, 0.47 - i * 0.05]);
      p.box4('dos', -2, 0.1, 2, 0.27);
      p.seam([[0.62, 0.28], [0.66, 0.86], [0.1, 1.24], [-0.4, 1.24], [-0.38, 0.88], [-0.3, 0.3]], true); p.seam([[0.74, 0.76], [1.4, 0.7]]); p.seam([[-0.98, 0.92], [-1.86, 0.66]]); p.seam([[1.56, 0.42], [1.86, 0.5]]);
      p.box4('negro', -0.24, 0.79, -0.08, 0.815); p.round('negro', 0.92, 0.72, 0.05); p.round('base', 0.92, 0.72, 0.038);
      p.round('blanco', 0.16, 0.58, 0.215); p.text('13', 0.16, 0.58, 0.24, 'negro', { wide: 0.34, lean: false });
      p.text('OCHO BITS', -1.16, 0.86, 0.07, 'negro', { wide: 0.56 }); p.text('RASTER', 0.1, 0.19, 0.075, 'blanco');
    });
    p.on('techo')(() => {
      p.box4('dos', 0.8, -0.2, 2, 0.2); p.box4('dos', -0.42, -0.2, 0.16, 0.2); p.box4('dos', -2, -0.2, -1.3, 0.2); for (const k of [-1, 1]) { p.box4('negro', 0.8, k * 0.24 - 0.016, 2, k * 0.24 + 0.016); p.box4('negro', -0.42, k * 0.24 - 0.016, 0.16, k * 0.24 + 0.016); }
      p.seam([[0.86, -0.5], [1.84, -0.42], [1.84, 0.42], [0.86, 0.5]], true); p.seam([[-1.26, -0.56], [-1.8, -0.5], [-1.8, 0.5], [-1.26, 0.56]], true);
      p.round('blanco', 1.2, 0, 0.24); p.text('13', 1.2, 0, 0.26, 'negro', { wide: 0.36, lean: false }); p.text('OCHO BITS', -1.74, 0, 0.14, 'blanco', { wide: 1.1 });
    });
    p.on('cola')(() => { p.box4('dos', -1, 0.1, 1, 0.36); p.text('AVISPA', 0, 0.76, 0.07, 'negro', { wide: 0.6 }); });
    p.on('frente')(() => { p.box4('dos', -1, 0.1, 1, 0.26); });
  } },
  sapo: { wear: 0.42, metal: 0, draw: (p) => {
    p.on(...LADOS)(() => {
      p.box4('dos', -1.9, 0.3, 1.9, 0.46); p.seam([[-0.6, 0.36], [-0.6, 0.8]]); p.seam([[0.62, 0.36], [0.62, 0.78]]); p.dots([-0.52, 0.74], [0.54, 0.74], 10); p.dots([-0.52, 0.5], [0.54, 0.5], 10);
      p.text('SAPO', 0, 0.62, 0.16, 'negro', { wide: 0.86 }); p.text('88', 0.92, 0.6, 0.15, 'blanco', { wide: 0.34 });
    });
    p.on('techo')(() => { p.plate('88', -0.22, 0, 0.44); p.box4('dos', 0.9, -0.3, 1.1, 0.3); p.box4('dos', 1.2, -0.3, 1.26, 0.3); });
  } },
  buitre: { wear: 0.3, metal: 0.25, draw: (p) => {
    p.on(...LADOS)(() => {
      // Capó y zócalo del segundo color, como los de safari.
      p.fill('dos', [2.3, 0.2], [-2.3, 0.2], [-2.3, 0.42], [2.3, 0.42]); p.fill('dos', [2.3, 0.78], [0.5, 0.88], [0.46, 1.0], [2.3, 0.96]); p.box4('negro', -2.3, 0.425, 2.3, 0.445);
      p.seam([[0.36, 0.36], [0.4, 0.92], [-0.24, 1.36], [-0.7, 1.36], [-0.66, 0.94], [-0.62, 0.38]], true); p.seam([[0.5, 0.84], [2.0, 0.74]]); p.seam([[-0.8, 0.4], [-0.84, 0.94]]); p.seam([[-1.9, 0.86], [-1.5, 0.9]]);
      p.box4('negro', -0.56, 0.82, -0.4, 0.85); p.round('negro', -1.06, 0.86, 0.052); p.round('base', -1.06, 0.86, 0.04); p.dots([-0.6, 0.4], [0.3, 0.4], 7);
      p.plate('41', -0.14, 0.64, 0.38); p.text('MAMUT', 0.62, 0.56, 0.07, 'negro', { wide: 0.32 }); p.text('RUTA 41', -1.92, 0.7, 0.07, 'negro', { wide: 0.4 }); p.text('RASTER', -0.1, 0.31, 0.09, 'blanco');
    });
    p.on('techo')(() => {
      p.fill('dos', [0.44, -0.66], [2.2, -0.62], [2.2, 0.62], [0.44, 0.66]); p.seam([[0.5, -0.7], [2.1, -0.62], [2.1, 0.62], [0.5, 0.7]], true); p.seam([[-0.9, -0.62], [-2.0, -0.6], [-2.0, 0.6], [-0.9, 0.62]], true);
      p.plate('41', 1.72, 0, 0.32); p.text('RUTA 41', -1.92, 0, 0.13, 'negro', { wide: 1 });
    });
    p.on('cola')(() => { p.box4('dos', -1, 0.2, 1, 0.5); p.seam([[-0.6, 0.62], [0.6, 0.62], [0.6, 0.86], [-0.6, 0.86]], true); p.text('BUITRE', 0, 0.65, 0.08, 'negro', { wide: 0.5 }); });
    p.on('frente')(() => { p.box4('dos', -1, 0.76, 1, 1.0); });
  } },
  toro: { wear: 0.22, metal: 0.12, draw: (p) => {
    p.on(...LADOS)(() => {
      p.box4('dos', -3, 0.5, 3, 0.8); p.fill('dos', [3, 1.1], [1.3, 1.2], [0.9, 1.5], [3, 1.5]); p.box4('blanco', -3, 0.81, 3, 0.84); p.fill('blanco', [3, 1.05], [1.26, 1.15], [0.84, 1.5], [0.9, 1.5], [1.3, 1.2], [3, 1.1]);
      p.seam([[0.98, 0.6], [1.0, 1.4], [0.62, 2.3], [0.3, 2.3], [0.26, 0.6]], true, 0.016); p.seam([[-0.34, 0.6], [-0.34, 2.3]], false, 0.016); p.seam([[1.12, 0.96], [2.7, 0.9]], false, 0.014); p.box4('negro', 0.32, 1.16, 0.52, 1.2);
      p.dots([1.16, 1.42], [2.7, 1.36], 12, 0.015); p.slots(2.3, 0.98, 0.3, 0.16, 6, 0.04);
      p.plate('3', 0.64, 1.06, 0.4); p.text('MAMUT CARGA', -1.72, 1.235, 0.11, 'blanco', { wide: 1.5 }); p.text('TORO', 2.06, 1.24, 0.13, 'blanco', { wide: 0.5 });
    });
    p.on('techo')(() => { p.seam([[1.1, -0.86], [2.7, -0.8], [2.7, 0.8], [1.1, 0.86]], true, 0.016); for (const k of [-1, 1]) p.box4('dos', 1.1, k * 0.62 - 0.16, 2.8, k * 0.62 + 0.16); p.plate('3', 0.1, 0, 0.6); });
    p.on('cola')(() => { p.box4('dos', -1.4, 0.5, 1.4, 0.86); });
    p.on('frente')(() => { p.box4('dos', -1.4, 0.4, 1.4, 0.82); p.text('TORO', 0, 1.36, 0.1, 'blanco', { wide: 0.6 }); });
  } },
  cometa: { wear: 0.03, metal: 0.6, draw: (p) => {
    p.on(...LADOS)(() => {
      // Cola del cometa: rayos que salen de la rueda de adelante.
      for (const [y, h] of [[0.26, 0.1], [0.42, 0.075], [0.56, 0.05], [0.67, 0.032]] as const) p.fill('dos', [1.0, y + h * 0.5], [-2.4, y + h * 1.6], [-2.4, y]);
      p.box4('negro', -2.4, 0.06, 2.4, 0.2); p.fill('dos', [1.7, 0.2], [2.4, 0.2], [2.4, 0.6], [1.9, 0.62]);
      p.seam([[0.78, 0.22], [0.82, 0.82], [0.2, 1.24], [-0.36, 1.24], [-0.4, 0.84], [-0.38, 0.24]], true); p.seam([[0.92, 0.7], [1.9, 0.56]]); p.seam([[-0.6, 0.24], [-0.74, 0.88]]);
      p.plate('01', 0.24, 0.6, 0.36); p.text('RASTER', 0.2, 0.31, 0.08, 'blanco'); p.text('PULSO', -1.9, 0.82, 0.08, 'negro', { wide: 0.4 }); p.text('COMETA', 1.36, 0.72, 0.05, 'negro', { wide: 0.4 });
    });
    p.on('techo')(() => {
      p.fill('dos', [0.95, -0.1], [2.3, -0.5], [2.3, 0.5], [0.95, 0.1]); p.seam([[1.02, -0.72], [1.9, -0.6], [1.9, 0.6], [1.02, 0.72]], true); p.fill('dos', [-1.5, -0.62], [-2.3, -0.8], [-2.3, 0.8], [-1.5, 0.62]);
      for (const k of [-1, 1]) for (const z of [1.1, 1.8]) p.round('negro', z, k * 0.52, 0.028);
      p.plate('01', 1.2, 0, 0.34); p.text('RASTER', -2.02, 0, 0.18, 'blanco', { wide: 1.4 });
    });
    p.on('cola')(() => p.box4('negro', -1.2, 0, 1.2, 0.66)); p.on('frente')(() => { p.box4('dos', -1.2, 0.1, 1.2, 0.46); });
  } },
  grillo: { wear: 0.08, metal: 0.2, draw: (p) => {
    p.on(...LADOS)(() => {
      p.fill('dos', [1.7, 0.2], [-1.7, 0.2], [-1.7, 0.3], [1.7, 0.3]); p.box4('negro', -1.7, 0.305, 1.7, 0.317);
      p.seam([[0.54, 0.26], [0.56, 0.82], [0.24, 1.3], [-0.42, 1.3], [-0.42, 0.26]], true); p.seam([[-0.62, 0.3], [-0.6, 0.84]]); p.seam([[0.64, 0.8], [1.5, 0.72]]);
      p.box4('negro', -0.36, 0.72, -0.22, 0.742); p.round('negro', -1.18, 0.74, 0.045); p.round('base', -1.18, 0.74, 0.034);
      p.round('blanco', 0.08, 0.56, 0.205); p.text('7', 0.08, 0.56, 0.26, 'negro', { lean: false }); p.text('RASTER', -1.06, 0.62, 0.055, 'negro', { wide: 0.34 }); p.text('MAMÁ, YA LLEGO', 0, 0.25, 0.05, 'blanco', { wide: 0.8 });
    });
    p.on('techo')(() => { for (const k of [-1, 1]) p.box4('dos', 0.62, k * 0.24 - 0.08, 1.6, k * 0.24 + 0.08); p.seam([[0.66, -0.6], [1.5, -0.54], [1.5, 0.54], [0.66, 0.6]], true); p.round('blanco', 1.06, 0, 0.17); p.text('7', 1.06, 0, 0.2, 'negro', { lean: false }); });
    p.on('cola')(() => { p.seam([[-0.42, 0.44], [0.42, 0.44], [0.42, 0.76], [-0.42, 0.76]], true); p.text('GRILLO', 0.0, 0.7, 0.05, 'negro', { wide: 0.4 }); });
  } },
  lince: { wear: 0.08, metal: 0.55, draw: (p) => {
    p.on(...LADOS)(() => {
      // Zarpazo: cuatro rasgones inclinados sobre la puerta de atrás, y el bajo del segundo color.
      p.fill('dos', [2.2, 0.14], [-2.2, 0.14], [-2.2, 0.6], [-1.0, 0.44], [2.2, 0.36]); for (let i = 0; i < 4; i++) p.fill('dos', [-0.5 - i * 0.24, 0.42], [-0.62 - i * 0.24, 0.42], [-1.0 - i * 0.24, 1.44], [-0.86 - i * 0.24, 1.44]);
      p.seam([[0.7, 0.26], [0.74, 0.92], [0.14, 1.38], [-0.24, 1.38], [-0.26, 0.28]], true); p.seam([[-0.3, 0.28], [-0.3, 1.38], [-0.84, 1.38], [-1.02, 0.94], [-0.84, 0.4]]); p.seam([[0.86, 0.86], [2.1, 0.7]]); p.seam([[-1.7, 0.6], [-2.1, 0.62]]);
      for (const z of [-0.14, -0.72]) p.box4('negro', z, 0.83, z + 0.16, 0.86); p.round('negro', -1.32, 0.82, 0.05); p.round('base', -1.32, 0.82, 0.038);
      p.plate('55', 0.26, 0.62, 0.38); p.text('RASTER', 0.1, 0.27, 0.1, 'blanco'); p.text('PULSO', 1.62, 0.74, 0.06, 'negro', { wide: 0.34 }); p.text('LINCE', -1.86, 0.9, 0.07, 'negro', { wide: 0.4 });
    });
    p.on('techo')(() => {
      p.fill('dos', [0.9, -0.76], [2.2, -0.66], [2.2, -0.42], [0.9, -0.3]); p.fill('dos', [0.9, 0.76], [2.2, 0.66], [2.2, 0.42], [0.9, 0.3]); p.seam([[0.94, -0.74], [1.98, -0.64], [1.98, 0.64], [0.94, 0.74]], true); p.seam([[-1.5, -0.66], [-2.06, -0.62], [-2.06, 0.62], [-1.5, 0.66]], true);
      p.plate('55', -0.5, 0, 0.5); p.text('RASTER', -1.94, 0, 0.17, 'negro', { wide: 1.2 }); p.text('LINCE', 1.74, 0, 0.13, 'negro', { wide: 0.7 });
    });
    p.on('cola')(() => { p.box4('dos', -1, 0.1, 1, 0.5); p.seam([[-0.66, 0.6], [0.66, 0.6], [0.66, 0.96], [-0.66, 0.96]], true); p.text('LINCE', 0, 0.9, 0.07, 'negro', { wide: 0.5 }); });
    p.on('frente')(() => { p.box4('dos', -1, 0.1, 1, 0.4); });
  } },
  tapir: { wear: 0.3, metal: 0.1, draw: (p) => {
    p.on(...LADOS)(() => {
      p.box4('dos', -2.1, 0.44, 2.1, 0.66); p.fill('dos', [-1.96, 1.14], [-1.2, 1.14], [-0.94, 1.9], [-1.9, 1.9]); p.box4('negro', -2.1, 0.665, 2.1, 0.685); p.box4('blanco', -2.1, 0.7, 2.1, 0.72);
      p.seam([[0.7, 0.52], [0.72, 1.16], [0.48, 1.84], [-0.24, 1.84], [-0.24, 0.52]], true, 0.014); p.seam([[-0.42, 0.5], [-0.42, 1.84]], false, 0.014); p.seam([[0.8, 1.08], [1.96, 1.02]], false, 0.014);
      p.box4('negro', -0.18, 0.99, 0.0, 1.03); p.round('negro', -1.62, 1.0, 0.06); p.round('base', -1.62, 1.0, 0.046); p.dots([-0.2, 0.56], [0.64, 0.56], 6); p.dots([-0.46, 1.1], [-1.9, 1.1], 10);
      p.plate('19', 0.26, 0.86, 0.36); p.text('TAPIR', 1.22, 1.1, 0.08, 'negro', { wide: 0.4 }); p.text('LLANTAS EL PAISA', -1.2, 0.58, 0.07, 'blanco', { wide: 0.66 }); p.text('RASTER', 0.22, 0.58, 0.075, 'blanco', { wide: 0.7 });
    });
    p.on('techo')(() => { p.box4('dos', 0.8, -0.36, 2.1, 0.36); p.seam([[0.84, -0.78], [1.94, -0.76], [1.94, 0.76], [0.84, 0.78]], true); p.plate('19', 1.4, 0, 0.42); });
    p.on('cola')(() => { p.box4('dos', -1, 0.44, 1, 0.68); p.seam([[-0.64, 0.6], [0.72, 0.6], [0.72, 1.12], [-0.64, 1.12]], true, 0.014); });
  } },
  mamut: { wear: 0.24, metal: 0.2, draw: (p) => {
    p.on(...LADOS)(() => {
      // Cuñas que se meten unas en otras, como pelo largo, y el bajo del segundo color.
      p.box4('dos', -2.4, 0.8, 2.4, 1.02); for (let i = 0; i < 9; i++) p.fill('dos', [-2.4 + i * 0.27, 1.0], [-2.12 + i * 0.27, 1.0], [-2.34 + i * 0.27, 1.52 - i * 0.045]); p.box4('negro', -2.4, 0.985, 2.4, 1.0);
      p.seam([[0.76, 0.92], [0.78, 1.56], [0.24, 2.26], [-0.22, 2.26], [-0.24, 0.92]], true, 0.014); p.seam([[-0.88, 0.92], [-0.88, 1.56]], false, 0.014); p.seam([[0.86, 1.5], [2.2, 1.36]], false, 0.014);
      p.box4('negro', -0.18, 1.4, 0.02, 1.44); p.dots([-0.2, 0.96], [0.7, 0.96], 7); p.dots([-0.96, 1.5], [-2.16, 1.46], 9);
      p.plate('4', 0.3, 1.22, 0.42); p.text('MAMUT', -0.54, 1.33, 0.13, 'negro', { wide: 0.5 }); p.text('RASTER', 0.28, 0.9, 0.09, 'blanco', { wide: 0.7 });
    });
    p.on('techo')(() => { p.fill('dos', [0.8, -0.2], [2.4, -0.42], [2.4, 0.42], [0.8, 0.2]); p.seam([[0.9, -0.8], [2.16, -0.74], [2.16, 0.74], [0.9, 0.8]], true, 0.014); p.plate('4', -0.3, 0, 0.6); for (const k of [-1, 1]) for (const z of [1.0, 2.06]) p.round('negro', z, k * 0.66, 0.03); });
    p.on('cola')(() => { p.box4('dos', -1.2, 0.8, 1.2, 1.1); p.text('MAMUT', 0, 1.28, 0.16, 'negro', { wide: 1 }); });
    p.on('frente')(() => { p.box4('dos', -1.2, 0.8, 1.2, 1.06); p.text('MAMUT', 0, 1.42, 0.07, 'negro', { wide: 0.5 }); });
  } },
  condor: { wear: 0.08, metal: 0.5, draw: (p) => {
    p.on(...LADOS)(() => {
      // Ala abierta: plumas largas que nacen en la puerta y barren hacia atrás; collar claro detrás de la cabina.
      for (let i = 0; i < 6; i++) p.fill('dos', [0.72 - i * 0.05, 0.52 + i * 0.09], [-2.4, 0.4 + i * 0.17], [-2.4, 0.49 + i * 0.17], [0.7 - i * 0.05, 0.575 + i * 0.09]);
      p.box4('negro', -2.4, 0.3, 2.4, 0.5); p.fill('dos', [2.4, 0.5], [1.5, 0.5], [1.0, 1.2], [1.2, 1.2], [2.4, 0.86]); p.fill('blanco', [-0.94, 1.1], [-0.72, 1.1], [-0.5, 1.8], [-0.7, 1.8]);
      p.seam([[0.84, 0.5], [0.88, 1.1], [0.24, 1.68], [-0.2, 1.68], [0.06, 0.5]], true); p.seam([[1.0, 1.06], [2.1, 0.9]]); p.seam([[-0.92, 1.18], [-2.1, 1.14]]); p.box4('negro', 0.0, 1.03, 0.16, 1.06);
      p.plate('100', 0.46, 0.8, 0.36); p.text('CÓNDOR', -1.54, 1.23, 0.08, 'negro', { wide: 0.6 }); p.text('RASTER', 1.5, 1.07, 0.06, 'blanco', { wide: 0.4 });
    });
    p.on('techo')(() => {
      p.fill('dos', [0.9, -0.12], [2.4, -0.3], [2.4, 0.3], [0.9, 0.12]); p.fill('blanco', [-0.84, -0.8], [-0.62, -0.8], [-0.62, 0.8], [-0.84, 0.8]); for (const k of [-1, 1]) for (let i = 0; i < 4; i++) p.fill('dos', [-1.0, k * (0.3 + i * 0.16)], [-2.3, k * (0.36 + i * 0.18)], [-2.3, k * (0.45 + i * 0.18)], [-1.0, k * (0.38 + i * 0.16)]);
      p.seam([[1.12, -0.74], [2.0, -0.66], [2.0, 0.66], [1.12, 0.74]], true); p.plate('100', 1.52, 0, 0.36); p.text('RASTER', -2.08, 0, 0.16, 'negro', { wide: 1.2 });
    });
    p.on('cola')(() => p.box4('negro', -1.2, 0.5, 1.2, 0.78)); p.on('frente')(() => { p.box4('negro', -1.2, 0.4, 1.2, 0.68); p.fill('dos', [-0.9, 1.1], [-0.4, 0.76], [0.4, 0.76], [0.9, 1.1]); });
  } },
  zorro: { wear: 0.05, metal: 0.45, draw: (p) => {
    p.on(...LADOS)(() => {
      // Franja partida que sube con la cuña y se vuelve cola de zorro con la punta blanca.
      p.fill('dos', [2, 0.3], [0.6, 0.42], [-0.7, 0.62], [-1.6, 0.98], [-2, 0.98], [-2, 0.56], [-0.7, 0.42], [0.6, 0.3], [2, 0.22]); p.fill('blanco', [-1.62, 0.72], [-1.72, 0.98], [-2, 0.98], [-2, 0.6]); p.fill('negro', [2, 0.17], [-2, 0.17], [-2, 0.25], [2, 0.21]);
      p.seam([[0.72, 0.26], [0.78, 0.78], [0.0, 1.14], [-0.3, 1.14], [-0.24, 0.8], [-0.2, 0.28]], true); p.seam([[0.86, 0.72], [1.9, 0.46]]); p.seam([[-1.0, 0.92], [-1.86, 0.88]]); p.box4('negro', -0.16, 0.72, 0.0, 0.745); p.round('negro', -0.94, 0.86, 0.042); p.round('base', -0.94, 0.86, 0.032);
      p.round('blanco', 0.26, 0.52, 0.2); p.text('12', 0.26, 0.52, 0.22, 'negro', { wide: 0.32, lean: false }); p.text('RASTER', 1.3, 0.62, 0.05, 'negro', { wide: 0.36 });
    });
    p.on('techo')(() => {
      for (const k of [-1, 1]) p.fill('dos', [0.8, k * 0.1], [2, k * 0.04], [2, k * 0.36], [0.8, k * 0.42]); p.seam([[0.9, -0.62], [1.86, -0.56], [1.86, 0.56], [0.9, 0.62]], true); p.fill('dos', [-1.4, -0.8], [-1.6, -0.8], [-1.6, 0.8], [-1.4, 0.8]);
      p.round('blanco', 1.62, 0, 0.18); p.text('12', 1.62, 0, 0.2, 'negro', { wide: 0.28, lean: false }); p.text('ZORRO', -1.8, 0, 0.13, 'blanco', { wide: 1.0 });
    });
    p.on('cola')(() => { p.box4('dos', -1, 0.1, 1, 0.42); p.text('ZORRO', 0, 0.88, 0.05, 'negro', { wide: 0.5 }); }); p.on('frente')(() => p.box4('dos', -1, 0.1, 1, 0.26));
  } },
  iguana: { wear: 0.26, metal: 0, draw: (p) => {
    p.on(...LADOS)(() => {
      // Escamas en la puerta y nariz a dos tonos.
      for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const z = -0.66 + i * 0.14 + (r % 2) * 0.07, y = 0.54 + r * 0.075; if (i + r > 5) continue; p.fill('dos', [z - 0.06, y], [z, y - 0.055], [z + 0.06, y], [z, y + 0.055]); }
      p.fill('dos', [1.8, 0.4], [0.7, 0.4], [1.0, 0.68], [1.8, 0.6]); p.seam([[0.5, 0.46], [0.5, 0.92]]); p.dots([-0.6, 0.53], [0.4, 0.53], 8);
      p.plate('66', 0.2, 0.78, 0.24); p.text('IGUANA', -0.32, 0.84, 0.08, 'negro', { wide: 0.46 });
    });
    p.on('techo')(() => { for (const k of [-1, 1]) for (let i = 0; i < 6; i++) p.fill('dos', [0.2 - i * 0.17, k * 0.56], [0.12 - i * 0.17, k * 0.34], [0.04 - i * 0.17, k * 0.56]); p.plate('66', 1.1, 0, 0.3); });
    p.on('frente')(() => p.box4('dos', -1, 0.3, 1, 0.52));
  } },
  armadillo: { wear: 0.16, metal: 0.12, draw: (p) => {
    p.on(...LADOS)(() => {
      p.box4('dos', -2.3, 0.2, 2.3, 0.5); p.box4('blanco', -2.3, 0.51, 2.3, 0.535); p.fill('dos', [2.3, 0.72], [1.3, 0.92], [0.7, 1.16], [2.3, 1.16]);
      p.seam([[1.08, 0.42], [1.12, 1.12], [0.66, 1.9], [-0.1, 1.9], [-0.12, 0.42]], true, 0.013); p.seam([[-0.52, 0.4], [-0.52, 1.92]], false, 0.013); p.seam([[1.24, 1.0], [2.1, 0.8]]); p.box4('negro', -0.06, 0.98, 0.12, 1.015); p.round('negro', -0.72, 0.84, 0.05); p.round('base', -0.72, 0.84, 0.038); p.dots([-0.6, 1.08], [-2.06, 1.08], 12);
      p.plate('31', 0.48, 0.76, 0.38); p.text('REPARTOS', -1.36, 0.93, 0.1, 'negro', { wide: 0.86 }); p.text('EL ARMADILLO', -0.2, 0.36, 0.1, 'blanco', { wide: 1.0 }); p.text('RASTER', 1.66, 0.96, 0.06, 'blanco', { wide: 0.36 });
    });
    p.on('techo')(() => { p.fill('dos', [1.3, -0.26], [2.3, -0.4], [2.3, 0.4], [1.3, 0.26]); p.seam([[1.36, -0.78], [2.02, -0.7], [2.02, 0.7], [1.36, 0.78]], true); p.box4('dos', 0.1, -0.8, 0.6, 0.8); });
    p.on('cola')(() => { p.box4('dos', -1, 0.2, 1, 0.56); p.text('¿CÓMO MANEJO?', 0, 0.92, 0.07, 'negro', { wide: 1.1 }); p.text('SIN COMENTARIOS', 0, 0.8, 0.05, 'negro', { wide: 1.0 }); }); p.on('frente')(() => p.box4('dos', -1, 0.2, 1, 0.52));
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
