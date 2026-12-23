// Dibujo de las fichas de decoración de RISCO (D-041). Dónde va cada una lo decide
// packages/games/risco/decor.ts; aquí, la parte quieta se pinta una vez sobre la sala y la parte
// viva (llamas, luces que respiran, chispas, la luz que corre por los bordes) en cada cuadro.
// Colores de la marca y del bioma. Nada parpadea (D-054): las luces respiran lento.

import { cellAt, TILE } from '../../../../packages/games/risco/physics.ts';
import { COLS, ROWS } from '../../../../packages/games/risco/levels.ts';
import type { RoomData } from '../../../../packages/games/risco/game.ts';
import type { EdgeStyle, Piece } from '../../../../packages/games/risco/decor.ts';

const K = {
  white: '#F2F2F2',
  amber: '#FFB020',
  amberDim: '#8C6112',
  amberDeep: '#593E0B',
  green: '#00FF85',
  greenMid: '#008C49',
  greenDim: '#00592F',
  blue: '#5C8BFF',
  blueDim: '#193B8C',
  gray: '#858585',
  grayDim: '#5A5A5A',
  dark: '#262626',
};

export interface DecorPal {
  edge: string;
  edgeDim: string;
}

/** Ruido fijo por posición (la misma celda se ve igual cada vez). */
const hash = (x: number, y: number, k = 0) => {
  let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** La parte quieta: el estilo de los bordes y el cuerpo de cada ficha. Va dentro del dibujo de la sala. */
export function paintDecor(g: CanvasRenderingContext2D, data: RoomData, pieces: readonly Piece[], edge: EdgeStyle, pal: DecorPal): void {
  const room = data.room;
  const solid = (x: number, y: number) => y >= 0 && y < ROWS && cellAt(room, x, y) === '#';
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      if (!solid(x, y)) continue;
      const X = x * TILE, Y = y * TILE;
      const topOpen = y > 0 && !solid(x, y - 1) && cellAt(room, x, y - 1) !== '~';
      const leftOpen = x > 0 && !solid(x - 1, y);
      const rightOpen = x < COLS - 1 && !solid(x + 1, y);
      const bottomOpen = y < ROWS - 1 && !solid(x, y + 1);
      if (edge === 'musgo') {
        // Musgo: se sale un poco por arriba y chorrea por los costados.
        if (topOpen)
          for (let i = 0; i < TILE; i++) {
            const h = hash(X + i, Y);
            g.fillStyle = h < 0.5 ? K.greenMid : K.greenDim;
            g.fillRect(X + i, Y, 1, 2);
            if (h > 0.82) g.fillRect(X + i, Y + 2, 1, 1 + Math.floor(h * 3));
          }
        for (const [open, sx] of [[leftOpen, X], [rightOpen, X + TILE - 1]] as const)
          if (open && topOpen)
            for (let k = 0; k < 3 + Math.floor(hash(sx, Y, 1) * 6); k++) {
              g.fillStyle = k % 3 === 0 ? K.greenMid : K.greenDim;
              g.fillRect(sx, Y + 2 + k, 1, 1);
            }
      } else if (edge === 'brasas') {
        // Roca quemada: filo oscuro y grietas ámbar apagadas (la luz la ponen las brasas vivas).
        if (topOpen) {
          g.fillStyle = K.amberDeep;
          g.fillRect(X, Y + 1, TILE, 1);
          for (let i = 0; i < TILE; i++) if (hash(X + i, Y, 2) > 0.85) {
            g.fillStyle = K.amberDim;
            g.fillRect(X + i, Y + 2, 1, 2);
          }
        }
      } else if (edge === 'luz') {
        // Futurista: una línea de luz arriba y un filo azul a los lados.
        if (topOpen) {
          g.fillStyle = K.blue;
          g.fillRect(X, Y, TILE, 1);
          g.fillStyle = K.blueDim;
          g.fillRect(X, Y + 2, TILE, 1);
        }
        g.fillStyle = K.blueDim;
        if (leftOpen) g.fillRect(X, Y, 1, TILE);
        if (rightOpen) g.fillRect(X + TILE - 1, Y, 1, TILE);
        if (bottomOpen) g.fillRect(X, Y + TILE - 1, TILE, 1);
      } else if (edge === 'hielo') {
        if (topOpen) {
          g.fillStyle = K.white;
          g.fillRect(X, Y, TILE, 1);
        }
        if (bottomOpen)
          for (let i = 1; i < TILE; i += 3) {
            const h = 1 + Math.floor(hash(X + i, Y, 3) * 4);
            g.fillStyle = K.blue;
            g.fillRect(X + i, Y + TILE, 1, h);
          }
      } else if (edge === 'metal') {
        g.fillStyle = K.grayDim;
        if (topOpen) g.fillRect(X, Y, TILE, 1);
        g.fillStyle = K.gray;
        if (topOpen || bottomOpen) {
          g.fillRect(X + 3, Y + 3, 1, 1);
          g.fillRect(X + 12, Y + 3, 1, 1);
        }
      }
    }

  for (const p of pieces) {
    const X = p.cx * TILE, Y = p.cy * TILE;
    switch (p.kind) {
      case 'cristal': {
        // Dos o tres puntas de roca brillante, chicas: decoran, no se confunden con el cristal que se usa.
        const n = 2 + Math.floor(p.shape * 2);
        for (let k = 0; k < n; k++) {
          const cx = X + 3 + Math.floor(hash(X, Y, k) * 10);
          const h = 3 + Math.floor(hash(X, Y, k + 9) * 5);
          for (let j = 0; j < h; j++) {
            const w = j < h - 1 ? 2 : 1;
            g.fillStyle = pal.edgeDim;
            g.fillRect(cx, Y - 1 - j, w, 1);
            g.fillStyle = pal.edge;
            g.fillRect(cx, Y - 1 - j, 1, 1);
          }
          g.fillStyle = K.white;
          g.fillRect(cx, Y - h, 1, 1);
        }
        break;
      }
      case 'hongoLuz': {
        for (let k = 0; k < 1 + Math.floor(p.shape * 3); k++) {
          const cx = X + 2 + Math.floor(hash(X, Y, k) * 11);
          const h = 2 + Math.floor(hash(X, Y, k + 4) * 3);
          g.fillStyle = K.grayDim;
          g.fillRect(cx, Y - h, 1, h);
          g.fillStyle = K.greenMid;
          g.fillRect(cx - 1, Y - h - 1, 3, 1);
        }
        break;
      }
      case 'estalactita': {
        const len = 5 + Math.floor(p.shape * 10);
        const w = 3 + Math.floor(hash(X, Y, 5) * 3);
        const x0 = X + 2 + Math.floor(hash(X, Y, 6) * (TILE - w - 3));
        for (let j = 0; j < len; j++) {
          const ww = Math.max(1, Math.round(w * (1 - j / len)));
          g.fillStyle = pal.edgeDim;
          g.fillRect(x0 + Math.floor((w - ww) / 2), Y + TILE + j, ww, 1);
          if (ww > 1) {
            g.fillStyle = pal.edge;
            g.fillRect(x0 + Math.floor((w - ww) / 2), Y + TILE + j, 1, 1);
          }
        }
        break;
      }
      case 'farol': {
        // Poste y caja del farol (el vidrio se prende en el dibujo vivo).
        g.fillStyle = K.dark;
        g.fillRect(X + 4, Y - 2, 8, 2);
        g.fillRect(X + 6, Y - 4, 4, 2);
        g.fillStyle = K.grayDim;
        g.fillRect(X + 7, Y - 17, 2, 13);
        g.fillStyle = K.gray;
        g.fillRect(X + 7, Y - 17, 1, 13);
        g.fillRect(X + 5, Y - 11, 6, 1);
        g.fillStyle = K.dark;
        g.fillRect(X + 2, Y - 28, 12, 11);
        g.fillStyle = K.grayDim;
        g.fillRect(X + 1, Y - 29, 14, 2);
        g.fillRect(X + 4, Y - 31, 8, 2);
        g.fillRect(X + 7, Y - 33, 2, 2);
        g.fillRect(X + 2, Y - 18, 12, 1);
        g.fillStyle = K.gray;
        g.fillRect(X + 1, Y - 29, 14, 1);
        break;
      }
      case 'fogata': {
        // Brasero: cuenco oscuro con borde ámbar y patas.
        g.fillStyle = K.dark;
        g.fillRect(X + 4, Y - 3, 1, 3);
        g.fillRect(X + 11, Y - 3, 1, 3);
        g.fillRect(X + 2, Y - 7, 12, 4);
        g.fillStyle = K.amberDim;
        g.fillRect(X + 2, Y - 7, 12, 1);
        break;
      }
      case 'letrero': {
        // Dos alambres y la caja; el tubo de luz va en el dibujo vivo.
        g.fillStyle = K.grayDim;
        g.fillRect(X + 6, Y + TILE, 1, 6);
        g.fillRect(X + TILE * 2 - 7, Y + TILE, 1, 6);
        g.fillStyle = K.dark;
        g.fillRect(X + 2, Y + TILE + 6, TILE * 2 - 4, 13);
        g.fillStyle = '#111111';
        g.fillRect(X + 3, Y + TILE + 7, TILE * 2 - 6, 11);
        break;
      }
      case 'cable': {
        g.fillStyle = K.grayDim;
        for (const [px, py] of cablePoints(p)) g.fillRect(px, py, 1, 1);
        break;
      }
    }
  }
}

/** Puntos del cable que cuelga entre su primera y su última celda. */
const cableCache = new WeakMap<Piece, [number, number][]>();
function cablePoints(p: Piece): [number, number][] {
  let pts = cableCache.get(p);
  if (pts) return pts;
  const x0 = p.cx * TILE + 8, x1 = (p.cx + p.span - 1) * TILE + 8, y = (p.cy + 1) * TILE;
  const sag = 8 + p.shape * 14;
  pts = [];
  for (let x = x0; x <= x1; x++) {
    const u = (x - x0) / (x1 - x0);
    pts.push([x, Math.round(y + sag * 4 * u * (1 - u))]);
  }
  cableCache.set(p, pts);
  return pts;
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a: number): void {
  const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, color);
  gr.addColorStop(1, 'transparent');
  ctx.globalAlpha = a;
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = gr;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

/** Los glifos del letrero (tubos de 1 píxel en una caja de 26 × 11). */
function signGlyph(ctx: CanvasRenderingContext2D, x: number, y: number, shape: number): void {
  const k = Math.floor(shape * 3);
  if (k === 0) {
    // Rayo.
    for (let i = 0; i < 9; i++) ctx.fillRect(x + 9 + i, y + 1 + (i < 5 ? i : 9 - i) , 1, 1);
    ctx.fillRect(x + 4, y + 5, 18, 1);
  } else if (k === 1) {
    // Flecha hacia arriba: "por aquí se sube".
    ctx.fillRect(x + 12, y + 1, 1, 9);
    for (let i = 1; i < 5; i++) {
      ctx.fillRect(x + 12 - i, y + 1 + i, 1, 1);
      ctx.fillRect(x + 12 + i, y + 1 + i, 1, 1);
    }
  } else {
    // Tres barras.
    for (let i = 0; i < 3; i++) ctx.fillRect(x + 4 + i * 2, y + 2 + i * 3, 18 - i * 4, 1);
  }
}

/** La parte viva, en cada cuadro. `t` en segundos; `runs` son los tramos de piso con aire arriba. */
export function drawDecor(ctx: CanvasRenderingContext2D, pieces: readonly Piece[], edge: EdgeStyle, runs: readonly { x: number; y: number; w: number }[], t: number): void {
  if (edge === 'luz') {
    // Una luz corta recorre cada tramo largo, lenta.
    ctx.fillStyle = K.white;
    for (const r of runs) {
      if (r.w < TILE * 3) continue;
      const u = ((t * 40 + r.x * 0.7 + r.y) % (r.w + 40)) - 20;
      const x0 = Math.max(0, u), x1 = Math.min(r.w, u + 10);
      if (x1 > x0) ctx.fillRect(r.x + Math.round(x0), r.y, Math.round(x1 - x0), 1);
    }
  } else if (edge === 'brasas') {
    // Brasas que respiran en el filo del piso.
    for (const r of runs)
      for (let i = 3; i < r.w; i += 11) {
        const a = 0.35 + 0.35 * Math.sin(t * 1.3 + (r.x + i) * 0.37);
        if (a < 0.4) continue;
        ctx.globalAlpha = a;
        ctx.fillStyle = K.amber;
        ctx.fillRect(r.x + i, r.y + 1, 2, 1);
      }
    ctx.globalAlpha = 1;
  }
  for (const p of pieces) {
    const X = p.cx * TILE, Y = p.cy * TILE;
    const breathe = 0.5 + 0.5 * Math.sin(t * 1.1 + p.shape * 6.28);
    switch (p.kind) {
      case 'farol': {
        ctx.fillStyle = K.white;
        ctx.globalAlpha = 0.75 + breathe * 0.25;
        ctx.fillRect(X + 4, Y - 26, 8, 7);
        ctx.globalAlpha = 1;
        ctx.fillStyle = K.dark;
        ctx.fillRect(X + 7, Y - 26, 1, 7);
        glow(ctx, X + 8, Y - 22, 38, K.blue, 0.22 + breathe * 0.07);
        break;
      }
      case 'fogata': {
        // Llama de píxeles que se mece (seno, no azar: nada de destellos): naranja, ámbar y un centro claro.
        for (let i = 0; i < 10; i++) {
          const mid = 1 - Math.abs(i - 4.5) / 5.5;
          const h = Math.round(mid * (11 + 2.5 * Math.sin(t * 6 + i * 0.9 + p.shape * 9) + 1.5 * Math.sin(t * 9.5 + i * 1.7)));
          if (h <= 0) continue;
          ctx.fillStyle = '#FF7A3A';
          ctx.fillRect(X + 3 + i, Y - 7 - h, 1, h);
          ctx.fillStyle = K.amber;
          ctx.fillRect(X + 3 + i, Y - 7 - Math.round(h * 0.7), 1, Math.round(h * 0.7));
          if (mid > 0.55) {
            ctx.fillStyle = K.white;
            ctx.fillRect(X + 3 + i, Y - 7 - Math.round(h * 0.3), 1, Math.round(h * 0.3));
          }
        }
        glow(ctx, X + 8, Y - 12, 38, K.amber, 0.12 + breathe * 0.06);
        break;
      }
      case 'letrero': {
        const a = 0.8 + 0.2 * breathe;
        ctx.globalAlpha = a;
        ctx.fillStyle = K.blue;
        signGlyph(ctx, X + 3, Y + TILE + 7, p.shape);
        ctx.globalAlpha = 1;
        glow(ctx, X + TILE, Y + TILE + 12, 30, K.blue, 0.12 + breathe * 0.06);
        break;
      }
      case 'hongoLuz':
        glow(ctx, X + 8, Y - 3, 12, K.green, 0.06 + breathe * 0.08);
        break;
      case 'cable': {
        // Una chispa corre por el cable cada tanto.
        const pts = cablePoints(p);
        const period = 3 + p.shape * 3;
        const u = ((t + p.shape * 10) % period) / 1.2;
        if (u < 1) {
          const [sx, sy] = pts[Math.floor(u * (pts.length - 1))]!;
          ctx.fillStyle = K.blue;
          ctx.fillRect(sx - 1, sy, 3, 1);
          ctx.fillRect(sx, sy - 1, 1, 3);
          ctx.fillStyle = K.white;
          ctx.fillRect(sx, sy, 1, 1);
          glow(ctx, sx, sy, 8, K.blue, 0.3);
        }
        break;
      }
    }
  }
}
