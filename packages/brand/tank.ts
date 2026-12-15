// Dibujo del tanque de ORUGA según su estilo (packages/shared/tank.ts): lo usan la pantalla (en la
// partida) y el celular (para elegir). Solo cambia cómo se ve; el tamaño en el juego es el mismo.
// Trazo de luz del color del jugador sobre relleno oscuro, como los stickmen de TRAZO.

import type { TankStyle } from '@raster/shared';

export const TANK_HALF = 22;
export const TANK_HEIGHT = 18;
export const TANK_BARREL = 26;
const DARK = '#0B0B0C';
const WHITE = '#F2F2F2';

/** El casco según su forma (la base en y = -8; mira a la derecha). */
function hullPath(ctx: CanvasRenderingContext2D, hull: number): void {
  const H = TANK_HALF;
  ctx.beginPath();
  if (hull === 1) {
    // Cuña: atrás alta, adelante baja y en punta.
    ctx.moveTo(-H + 2, -8);
    ctx.lineTo(-H + 3, -17);
    ctx.lineTo(H - 12, -15);
    ctx.lineTo(H, -8);
  } else if (hull === 2) {
    // Cúpula: media elipse.
    ctx.moveTo(-H + 2, -8);
    ctx.ellipse(0, -8, H - 2, 9, 0, Math.PI, 0);
  } else if (hull === 3) {
    // Caja: un rectángulo alto.
    ctx.rect(-H + 3, -17, (H - 3) * 2, 9);
  } else {
    // Clásico: trapecio bajo.
    ctx.moveTo(-H + 2, -8);
    ctx.lineTo(-H + 6, -15);
    ctx.lineTo(H - 6, -15);
    ctx.lineTo(H - 2, -8);
  }
  ctx.closePath();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Orugas (de y = -9 a 0). `roll`: cuánto anduvo, para que las ruedas y los dientes giren. */
function tracks(ctx: CanvasRenderingContext2D, kind: number, color: string, roll: number): void {
  const H = TANK_HALF;
  ctx.lineWidth = 3;
  ctx.strokeStyle = color;
  ctx.fillStyle = DARK;
  roundRect(ctx, -H, -9, H * 2, 9, 4.5);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 1.5;
  if (kind === 1) {
    // Dientes: rayitas que corren con el avance.
    const step = 5;
    const off = ((roll % step) + step) % step;
    ctx.beginPath();
    for (let x = -H + 3 + off; x < H - 2; x += step) {
      ctx.moveTo(x, -9);
      ctx.lineTo(x, -6.5);
      ctx.moveTo(x, -2.5);
      ctx.lineTo(x, 0);
    }
    ctx.stroke();
  } else if (kind === 2) {
    // Lisas: dos ruedas grandes y una banda.
    for (const wx of [-H + 7, H - 7]) {
      ctx.beginPath();
      ctx.arc(wx, -4.5, 3.4, 0, Math.PI * 2);
      ctx.moveTo(wx, -4.5);
      ctx.lineTo(wx + Math.cos(roll / 5) * 3.4, -4.5 + Math.sin(roll / 5) * 3.4);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-H + 11, -4.5);
    ctx.lineTo(H - 11, -4.5);
    ctx.stroke();
  } else {
    // Ruedas: cuatro, con su rayo girando.
    for (let i = 0; i < 4; i++) {
      const wx = -H + 6 + i * ((H * 2 - 12) / 3);
      ctx.beginPath();
      ctx.arc(wx, -4.5, 3, 0, Math.PI * 2);
      ctx.moveTo(wx, -4.5);
      ctx.lineTo(wx + Math.cos(roll / 5) * 3, -4.5 + Math.sin(roll / 5) * 3);
      ctx.stroke();
    }
  }
}

/** Calcomanía en el costado del casco, oscura sobre el color. */
function decal(ctx: CanvasRenderingContext2D, kind: number): void {
  if (!kind) return;
  const cx = -2;
  const cy = -11.5;
  ctx.save();
  ctx.fillStyle = DARK;
  ctx.strokeStyle = DARK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (kind === 1) {
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 1.7 : 4;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  } else if (kind === 2) {
    ctx.moveTo(cx + 1.5, cy - 4);
    ctx.lineTo(cx - 2, cy + 0.5);
    ctx.lineTo(cx + 1, cy + 0.5);
    ctx.lineTo(cx - 1.5, cy + 4);
    ctx.stroke();
  } else if (kind === 3) {
    ctx.ellipse(cx, cy, 4.5, 2.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 0.8, cy, 1.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 4) {
    for (const dx of [-5, 0, 5]) {
      ctx.moveTo(cx + dx - 1.5, cy + 3);
      ctx.lineTo(cx + dx + 1.5, cy - 3);
    }
    ctx.stroke();
  } else {
    ctx.arc(cx, cy, 3.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Orugas, casco y calcomanía, con el origen en el medio de la base (el ctx ya trasladado e
 * inclinado). `face`: hacia dónde mira (la cuña apunta para allá).
 */
export function drawTankBody(ctx: CanvasRenderingContext2D, style: TankStyle, color: string, face: 1 | -1, roll: number): void {
  tracks(ctx, style.tracks, color, roll);
  ctx.save();
  ctx.scale(face, 1);
  ctx.lineWidth = 2.5;
  ctx.fillStyle = color;
  ctx.globalAlpha *= 0.85;
  hullPath(ctx, style.hull);
  ctx.fill();
  ctx.globalAlpha /= 0.85;
  ctx.strokeStyle = WHITE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  decal(ctx, style.decal);
  ctx.restore();
}

/** Restos: el casco gris y apagado, sin cañón. */
export function drawTankWreck(ctx: CanvasRenderingContext2D, style: TankStyle, face: 1 | -1): void {
  ctx.save();
  ctx.scale(face, 1);
  ctx.globalAlpha *= 0.55;
  ctx.strokeStyle = '#9A9A9A';
  ctx.fillStyle = '#141416';
  ctx.lineWidth = 2.5;
  hullPath(ctx, style.hull);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Cañón y cúpula de la torreta: desde (px, py) hacia (dx, dy). */
export function drawTankCannon(ctx: CanvasRenderingContext2D, style: TankStyle, color: string, px: number, py: number, dx: number, dy: number): void {
  const B = TANK_BARREL;
  const line = (w: number, c: string, from: number, to: number, off = 0) => {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(px + dx * from - dy * off, py + dy * from + dx * off);
    ctx.lineTo(px + dx * to - dy * off, py + dy * to + dx * off);
    ctx.stroke();
  };
  if (style.cannon === 1) {
    // Largo y fino, con freno en la boca.
    line(5, color, 0, B * 1.3);
    line(1.2, WHITE, 8, B * 1.3);
    line(8, color, B * 1.2, B * 1.32);
  } else if (style.cannon === 2) {
    // Doble: dos tubos parejos.
    for (const off of [-2.6, 2.6]) {
      line(3.6, color, 0, B);
      line(3.6, color, 0, B, off);
      line(1, WHITE, 8, B, off);
    }
  } else if (style.cannon === 3) {
    // Mortero: corto y grueso.
    line(10, color, 0, B * 0.72);
    line(2, DARK, B * 0.5, B * 0.72);
  } else {
    line(6, color, 0, B);
    line(1.5, WHITE, 8, B);
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(px, py + 1, 9, Math.PI, 0);
  ctx.fill();
}

/** Vista previa para elegir (celular o "¿Quién juega?"): el tanque entero, centrado en el lienzo. */
export function drawTankPreview(canvas: HTMLCanvasElement, style: TankStyle, color: string, t = 0): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || canvas.width;
  const h = canvas.clientHeight || canvas.height;
  if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
  if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const k = Math.min(w / 80, h / 50);
  ctx.translate(w / 2, h * 0.78);
  ctx.scale(k, k);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  drawTankBody(ctx, style, color, 1, t * 20);
  const a = 0.45;
  drawTankCannon(ctx, style, color, 0, -TANK_HEIGHT, Math.cos(a), -Math.sin(a));
}
