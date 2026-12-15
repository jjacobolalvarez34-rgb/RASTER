// Dibujo de la tarjeta del jugador (D-067, docs/PERFIL.md), compartido por el celular ("Mi tarjeta")
// y la pared (al entrar a la sala, "¿Quién juega?"). Solo canvas 2D: anda en un PC sin gráfica.
// Regla de calma (D-054): fondo oscuro, un acento (el color del jugador), nada que destelle; las
// entradas son movimientos de menos de un segundo.

import { AVATAR_SIZE, avatarCells, BADGES, INK_HEX, textMask, type BannerId, type FontId, type FrameId, type PlayerCard } from '@raster/shared';

/** El avatar: `cell` px por píxel, con la esquina arriba a la izquierda en (x, y). `shown`: cuántas celdas se ven (0 a 1, para "se arma por píxeles"). */
export function drawAvatar(ctx: CanvasRenderingContext2D, avatar: string, x: number, y: number, cell: number, color: string, shown = 1): void {
  const cells = avatarCells(avatar);
  const c = Math.max(1, Math.round(cell));
  for (let i = 0; i < cells.length; i++) {
    const ink = cells[i]!;
    if (!ink) continue;
    // Orden fijo y mezclado para armarse: cada celda tiene su turno.
    if (shown < 1 && ((i * 37) % cells.length) / cells.length >= shown) continue;
    ctx.fillStyle = ink === 1 ? color : INK_HEX[ink]!;
    ctx.fillRect(Math.round(x) + (i % AVATAR_SIZE) * c, Math.round(y) + Math.floor(i / AVATAR_SIZE) * c, c, c);
  }
}

/** El marco alrededor de un cuadro de `size` px; `u` es el grosor de un "píxel" del marco. */
export function drawFrame(ctx: CanvasRenderingContext2D, frame: FrameId, x: number, y: number, size: number, color: string, u: number): void {
  const k = Math.max(1, Math.round(u));
  const X = Math.round(x) - 2 * k;
  const Y = Math.round(y) - 2 * k;
  const S = Math.round(size) + 4 * k;
  ctx.fillStyle = color;
  const box = (bx: number, by: number, w: number, h: number) => ctx.fillRect(bx, by, w, h);
  switch (frame) {
    case 'liso':
      box(X, Y, S, k);
      box(X, Y + S - k, S, k);
      box(X, Y, k, S);
      box(X + S - k, Y, k, S);
      break;
    case 'doble':
      for (const d of [0, 2 * k]) {
        const w = S - 2 * d;
        box(X + d, Y + d, w, Math.max(1, Math.round(k / 2)));
        box(X + d, Y + d + w - Math.max(1, Math.round(k / 2)), w, Math.max(1, Math.round(k / 2)));
        box(X + d, Y + d, Math.max(1, Math.round(k / 2)), w);
        box(X + d + w - Math.max(1, Math.round(k / 2)), Y + d, Math.max(1, Math.round(k / 2)), w);
      }
      break;
    case 'esquinas': {
      const L = Math.round(S / 4);
      for (const [cx, cy, sx, sy] of [
        [X, Y, 1, 1],
        [X + S, Y, -1, 1],
        [X, Y + S, 1, -1],
        [X + S, Y + S, -1, -1],
      ] as const) {
        box(sx > 0 ? cx : cx - L, sy > 0 ? cy : cy - k, L, k);
        box(sx > 0 ? cx : cx - k, sy > 0 ? cy : cy - L, k, L);
      }
      break;
    }
    case 'punteado':
      for (let p = 0; p < S; p += 2 * k) {
        box(X + p, Y, k, k);
        box(X + p, Y + S - k, k, k);
        box(X, Y + p, k, k);
        box(X + S - k, Y + p, k, k);
      }
      break;
    case 'escalera': {
      // Borde liso con las esquinas recortadas en escalones.
      box(X + 2 * k, Y, S - 4 * k, k);
      box(X + 2 * k, Y + S - k, S - 4 * k, k);
      box(X, Y + 2 * k, k, S - 4 * k);
      box(X + S - k, Y + 2 * k, k, S - 4 * k);
      for (const [cx, cy] of [
        [X + k, Y + k],
        [X + S - 2 * k, Y + k],
        [X + k, Y + S - 2 * k],
        [X + S - 2 * k, Y + S - 2 * k],
      ] as const)
        box(cx, cy, k, k);
      break;
    }
  }
}

const ledPatterns = new Map<number, CanvasPattern | null>();
function ledPattern(ctx: CanvasRenderingContext2D, step: number): CanvasPattern | null {
  if (ledPatterns.has(step)) return ledPatterns.get(step)!;
  const tile = document.createElement('canvas');
  tile.width = tile.height = step;
  const t = tile.getContext('2d');
  let pat: CanvasPattern | null = null;
  if (t) {
    t.fillStyle = '#17171B';
    t.fillRect(0, 0, Math.max(1, Math.round(step / 3)), Math.max(1, Math.round(step / 3)));
    pat = ctx.createPattern(tile, 'repeat');
  }
  ledPatterns.set(step, pat);
  return pat;
}

/** El fondo de la tarjeta grande: siempre oscuro, el color del jugador apenas asoma. */
export function drawBanner(ctx: CanvasRenderingContext2D, banner: BannerId, x: number, y: number, w: number, h: number, color: string, t: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = '#0B0B0C';
  ctx.fillRect(x, y, w, h);
  const step = Math.max(4, Math.round(h / 18));
  // Muro de LED: puntos apagados en todos los fondos (un patrón hecho una vez, no mil rectángulos).
  const pat = ledPattern(ctx, step);
  if (pat) {
    ctx.save();
    ctx.translate(x + step / 2, y + step / 2);
    ctx.fillStyle = pat;
    ctx.fillRect(-step / 2, -step / 2, w, h);
    ctx.restore();
  }
  if (banner === 'tramado') {
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = color;
    let row = 0;
    for (let py = y + step / 2; py < y + h; py += step, row++) {
      const fade = 1 - (py - y) / h;
      let col = 0;
      for (let px = x + step / 2; px < x + w; px += step, col++) {
        // Tramado ordenado: más denso arriba, se apaga hacia abajo.
        const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(row % 4) * 4 + (col % 4)]! / 16;
        if (bayer < fade * 0.8) ctx.fillRect(Math.round(px), Math.round(py), Math.max(1, step / 3), Math.max(1, step / 3));
      }
    }
  } else if (banner === 'barrido') {
    // Una franja que baja despacio (8 s por vuelta), muy tenue.
    const band = h * 0.35;
    const by = y - band + (((t / 8) % 1) * (h + band));
    const g = ctx.createLinearGradient(0, by, 0, by + band);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = g;
    ctx.fillRect(x, by, w, band);
  }
  ctx.restore();
}

/** El nombre con su letra. `h` es la altura de la letra en px. Devuelve el ancho dibujado. */
export function drawCardName(ctx: CanvasRenderingContext2D, name: string, font: FontId, x: number, y: number, h: number, color: string, maxW = Infinity): number {
  ctx.fillStyle = color;
  if (font === 'pixel') {
    const text = name.toUpperCase();
    const m = textMask(text, 1);
    const s = Math.max(1, Math.min(Math.floor(h / 7), Math.floor(maxW / Math.max(1, m.w))));
    for (let i = 0; i < m.mask.length; i++) if (m.mask[i]) ctx.fillRect(Math.round(x) + (i % m.w) * s, Math.round(y) + Math.floor(i / m.w) * s, s, s);
    return m.w * s;
  }
  const family = font === 'unbounded' ? `900 ${h}px Unbounded, sans-serif` : `700 ${h}px "IBM Plex Mono", monospace`;
  ctx.font = family;
  let size = h;
  while (size > 8 && ctx.measureText(name).width > maxW) {
    size -= 1;
    ctx.font = family.replace(`${h}px`, `${size}px`);
  }
  ctx.textBaseline = 'top';
  ctx.fillText(name, x, y + (h - size) / 2);
  return ctx.measureText(name).width;
}

const ease = (p: number) => 1 - (1 - Math.min(1, Math.max(0, p))) ** 3;

/**
 * La tarjeta grande en un canvas (lo llena): fondo, avatar con marco, nombre e insignias.
 * `enter`: 0 a 1, cuánto lleva la entrada (1 = quieta). `t`: segundos, para el fondo.
 */
export function drawPlayerCard(canvas: HTMLCanvasElement, card: PlayerCard, name: string, color: string, t: number, enter = 1): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = false;
  const p = ease(enter);
  ctx.save();
  if (card.entrance === 'barrido' && p < 1) {
    ctx.beginPath();
    ctx.rect(0, 0, W * p, H);
    ctx.clip();
  } else if (card.entrance === 'caida' && p < 1) {
    ctx.translate(0, -(1 - p) * H * 0.6);
    ctx.globalAlpha = Math.min(1, p * 1.5);
  }
  drawBanner(ctx, card.banner, 0, 0, W, H, color, t);
  // Borde de la tarjeta en el color del jugador, fino.
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, Math.max(2, H / 60));
  const pad = Math.round(H * 0.12);
  const cell = Math.max(2, Math.floor((H - 2 * pad) / (AVATAR_SIZE + 4)));
  const size = cell * AVATAR_SIZE;
  const ax = pad + 2 * cell;
  const ay = Math.round((H - size) / 2);
  drawAvatar(ctx, card.avatar, ax, ay, cell, color, card.entrance === 'pixeles' ? p : 1);
  drawFrame(ctx, card.frame, ax, ay, size, color, cell);
  const tx = ax + size + 2 * cell + pad;
  const maxW = W - tx - pad;
  const nameH = Math.round(H * 0.2);
  const hasBadges = card.badges.length > 0;
  const ny = hasBadges ? Math.round(H * 0.24) : Math.round((H - nameH) / 2);
  drawCardName(ctx, name, card.font, tx, ny, nameH, color, maxW);
  if (hasBadges) {
    ctx.font = `700 ${Math.round(H * 0.085)}px "IBM Plex Mono", monospace`;
    ctx.textBaseline = 'top';
    let bx = tx;
    const by = ny + nameH + Math.round(H * 0.12);
    for (const id of card.badges) {
      const b = BADGES.find((x) => x.id === id);
      if (!b) continue;
      const label = b.label.toUpperCase();
      const w = ctx.measureText(label).width + H * 0.08;
      if (bx + w > W - pad) break;
      ctx.fillStyle = '#1F1F22';
      ctx.fillRect(bx, by, w, H * 0.13);
      ctx.fillStyle = color;
      ctx.fillRect(bx, by, Math.max(2, H / 50), H * 0.13);
      ctx.fillStyle = '#F2F2F2';
      ctx.fillText(label, bx + H * 0.05, by + H * 0.02);
      bx += w + H * 0.04;
    }
  }
  ctx.restore();
}

/** Solo el avatar con su marco, centrado en un canvas cuadrado (filas, listas, "¿Quién juega?"). */
export function drawCardBadge(canvas: HTMLCanvasElement, card: PlayerCard, color: string): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  const cell = Math.max(1, Math.floor(Math.min(canvas.width, canvas.height) / (AVATAR_SIZE + 5)));
  const size = cell * AVATAR_SIZE;
  const x = Math.round((canvas.width - size) / 2);
  const y = Math.round((canvas.height - size) / 2);
  drawAvatar(ctx, card.avatar, x, y, cell, color);
  drawFrame(ctx, card.frame, x, y, size, color, cell);
}
