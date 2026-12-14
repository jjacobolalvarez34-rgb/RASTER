// Obstáculos de TRAZO (solo dibujo): el escombro que cae en la ciudad, el tronco que rueda en el
// bosque y el chorro de fuego de la fundición. Todos avisan antes de llegar, sin destellos (D-054):
// una sombra que crece en el piso, una flecha ámbar en el borde, una rejilla que se calienta.
// La lógica (cuándo salen, a quién pegan) está en packages/games/trazo/logic.ts.

import type { TrazoObstacleView } from '@raster/shared';

type Ctx = CanvasRenderingContext2D;

const DARK = '#05060A';
const AMBER = '255,176,32';

/** Dibuja un obstáculo. `floorY`: dónde va a caer el escombro (piso o repisa debajo). */
export function drawObstacle(ctx: Ctx, o: TrazoObstacleView, floorY: number, t: number): void {
  if (o.kind === 'escombro') drawDebris(ctx, o, floorY, t);
  else if (o.kind === 'tronco') drawLog(ctx, o, t);
  else drawFire(ctx, o, t);
  if (o.warn < 1) {
    // Señal de peligro durante todo el aviso (2 s): en el punto donde cae, por donde entra o encima
    // de la rejilla.
    const y = o.kind === 'escombro' ? floorY - o.r * 3.2 : o.y - 78;
    const x = o.kind === 'tronco' ? o.x + (o.vx >= 0 ? 1 : -1) * 40 : o.x;
    drawHazard(ctx, x, y, o.warn, t);
  }
}

/**
 * Triángulo ámbar con "!" que late lento (sin destellos, D-054) y una barrita debajo que se vacía:
 * se lee de lejos qué viene y cuánto falta.
 */
function drawHazard(ctx: Ctx, x: number, y: number, warn: number, t: number): void {
  const a = Math.min(1, warn * 4) * (0.7 + 0.3 * Math.sin(t * Math.PI * 2 * 1.1));
  const s = 26;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s * 1.05, s * 0.75);
  ctx.lineTo(-s * 1.05, s * 0.75);
  ctx.closePath();
  ctx.fillStyle = `rgba(5,6,10,${0.75 * a})`;
  ctx.fill();
  ctx.strokeStyle = `rgba(${AMBER},${a})`;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = `rgba(${AMBER},${a})`;
  ctx.fillRect(-3, -s * 0.45, 6, s * 0.7);
  ctx.fillRect(-3, s * 0.38, 6, 6);
  // Lo que falta.
  const w = s * 2;
  ctx.fillStyle = `rgba(5,6,10,${0.6 * a})`;
  ctx.fillRect(-w / 2, s * 0.75 + 9, w, 6);
  ctx.fillStyle = `rgba(${AMBER},${0.85 * a})`;
  ctx.fillRect(-w / 2, s * 0.75 + 9, w * (1 - warn), 6);
  ctx.restore();
}

// ─── Escombro ───────────────────────────────────────────────────────────────

/** Forma de un trozo de concreto (siempre la misma para el mismo id). */
function chunk(id: number, r: number): [number, number][] {
  const pts: [number, number][] = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 0.72 + 0.28 * Math.abs(Math.sin(id * 12.9898 + i * 78.233));
    pts.push([Math.cos(a) * r * k, Math.sin(a) * r * k * 0.85]);
  }
  return pts;
}

function drawDebris(ctx: Ctx, o: TrazoObstacleView, floorY: number, t: number): void {
  // Sombra en el piso: crece mientras avisa y se oscurece al acercarse.
  const near = o.warn < 1 ? o.warn * 0.6 : 0.6 + 0.4 * Math.max(0, Math.min(1, 1 - (floorY - o.y) / floorY));
  ctx.save();
  ctx.translate(o.x, floorY);
  ctx.scale(1, 0.2);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, o.r * 1.4);
  g.addColorStop(0, `rgba(5,6,10,${0.25 + 0.5 * near})`);
  g.addColorStop(1, 'rgba(5,6,10,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, o.r * (0.5 + 0.9 * near), 0, Math.PI * 2);
  ctx.fill();
  // Marca clara en el piso: el lugar exacto donde cae (se lee sobre el piso oscuro).
  ctx.strokeStyle = `rgba(242,242,242,${0.2 + 0.35 * near})`;
  ctx.lineWidth = 3 / 0.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, o.r * 1.3, o.r * 1.3, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  if (o.warn < 1) {
    // Polvo que cae desde arriba: avisa de dónde viene.
    for (let i = 0; i < 6; i++) {
      const k = (t * 0.9 + i / 6) % 1;
      const x = o.x + Math.sin(i * 7.1 + o.id) * o.r * 0.8;
      ctx.fillStyle = `rgba(154,154,154,${0.35 * o.warn * (1 - k)})`;
      ctx.fillRect(x - 1.5, k * floorY * 0.5, 3, 3);
    }
    return;
  }
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.rotate(o.age * 3.2);
  const pts = chunk(o.id, o.r);
  // Varillas de hierro que asoman.
  ctx.strokeStyle = '#8A4A22';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-o.r * 0.3, -o.r * 0.2);
  ctx.lineTo(-o.r * 1.15, -o.r * 0.55);
  ctx.moveTo(o.r * 0.2, o.r * 0.1);
  ctx.lineTo(o.r * 1.05, o.r * 0.5);
  ctx.stroke();
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  const fill = ctx.createLinearGradient(0, -o.r, 0, o.r);
  fill.addColorStop(0, '#7A7D84');
  fill.addColorStop(1, '#34363C');
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = DARK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Grietas.
  ctx.strokeStyle = 'rgba(5,6,10,0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-o.r * 0.4, -o.r * 0.1);
  ctx.lineTo(0, o.r * 0.15);
  ctx.lineTo(o.r * 0.35, -o.r * 0.3);
  ctx.stroke();
  ctx.restore();
}

// ─── Tronco ─────────────────────────────────────────────────────────────────

function drawLog(ctx: Ctx, o: TrazoObstacleView, t: number): void {
  if (o.warn < 1) {
    // Flechas ámbar en el borde por donde va a entrar, a la altura del piso.
    const dir = o.vx >= 0 ? 1 : -1;
    const x0 = o.x;
    const y = o.y;
    const a = 0.25 + 0.5 * o.warn * (0.75 + 0.25 * Math.sin(t * 6));
    ctx.strokeStyle = `rgba(${AMBER},${a})`;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const x = x0 + dir * (k * 22 + 6);
      ctx.beginPath();
      ctx.moveTo(x - dir * 10, y - 16);
      ctx.lineTo(x + dir * 4, y);
      ctx.lineTo(x - dir * 10, y + 16);
      ctx.stroke();
    }
    return;
  }
  const spin = (o.x / o.r) * (o.vx >= 0 ? 1 : -1);
  ctx.save();
  ctx.translate(o.x, o.y);
  // Corteza.
  const bark = ctx.createRadialGradient(-o.r * 0.3, -o.r * 0.3, o.r * 0.2, 0, 0, o.r);
  bark.addColorStop(0, '#6B4416');
  bark.addColorStop(1, '#2E1C08');
  ctx.fillStyle = bark;
  ctx.beginPath();
  ctx.arc(0, 0, o.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = DARK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Cara cortada: anillos claros y una grieta que gira con la vuelta.
  ctx.rotate(spin);
  ctx.fillStyle = '#B5782A';
  ctx.beginPath();
  ctx.arc(0, 0, o.r * 0.78, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(94,58,16,0.8)';
  ctx.lineWidth = 1.5;
  for (const k of [0.6, 0.42, 0.24]) {
    ctx.beginPath();
    ctx.arc(o.r * 0.04, 0, o.r * k, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(46,28,8,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(o.r * 0.75, o.r * 0.1);
  ctx.stroke();
  // Nudos en el borde.
  ctx.fillStyle = '#2E1C08';
  for (const a of [0.8, 2.6, 4.4]) {
    ctx.beginPath();
    ctx.arc(Math.cos(a) * o.r * 0.9, Math.sin(a) * o.r * 0.9, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ─── Chorro de fuego ────────────────────────────────────────────────────────

const FIRE_HEIGHT = 230;

function drawFire(ctx: Ctx, o: TrazoObstacleView, t: number): void {
  const burn = o.burn ?? 0.9;
  const w = o.r;
  // La rejilla del piso, que se calienta mientras avisa.
  const heat = o.warn < 1 ? o.warn : Math.max(0, 1 - Math.max(0, o.age - burn) / 0.4);
  const glow = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, w * 3);
  glow.addColorStop(0, `rgba(${AMBER},${0.4 * heat})`);
  glow.addColorStop(1, `rgba(${AMBER},0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(o.x - w * 3, o.y - w * 3, w * 6, w * 3);
  ctx.fillStyle = '#1A1C22';
  ctx.fillRect(o.x - w * 1.2, o.y - 7, w * 2.4, 7);
  ctx.fillStyle = `rgba(${AMBER},${0.2 + 0.7 * heat})`;
  for (let k = 0; k < 5; k++) ctx.fillRect(o.x - w * 1.05 + k * w * 0.48, o.y - 6, w * 0.26, 4);
  if (o.warn < 1) {
    // Chispas sueltas que suben de la rejilla.
    for (let i = 0; i < 4; i++) {
      const k = (t * 1.3 + i / 4) % 1;
      ctx.fillStyle = `rgba(${AMBER},${0.6 * o.warn * (1 - k)})`;
      ctx.fillRect(o.x + Math.sin(i * 3.3 + t * 2) * w * 0.7, o.y - 8 - k * 50 * o.warn, 2.5, 2.5);
    }
    return;
  }
  if (o.age > burn) {
    // Se apaga: humo que sube.
    const k = (o.age - burn) / 0.4;
    const g = ctx.createRadialGradient(o.x, o.y - FIRE_HEIGHT * 0.5 - k * 40, 0, o.x, o.y - FIRE_HEIGHT * 0.5 - k * 40, w * 2.4);
    g.addColorStop(0, `rgba(42,36,48,${0.5 * (1 - k)})`);
    g.addColorStop(1, 'rgba(42,36,48,0)');
    ctx.fillStyle = g;
    ctx.fillRect(o.x - w * 2.4, o.y - FIRE_HEIGHT, w * 4.8, FIRE_HEIGHT);
    return;
  }
  // Sube rápido, aguanta y baja al final.
  const rise = Math.min(1, o.age / 0.12) * Math.min(1, (burn - o.age) / 0.15 + 0.3);
  const H = FIRE_HEIGHT * Math.min(1, rise);
  // Resplandor alrededor del chorro (luz, no destello: D-054).
  const halo = ctx.createRadialGradient(o.x, o.y - H * 0.4, 0, o.x, o.y - H * 0.4, H * 0.7);
  halo.addColorStop(0, `rgba(${AMBER},0.22)`);
  halo.addColorStop(1, `rgba(${AMBER},0)`);
  ctx.fillStyle = halo;
  ctx.fillRect(o.x - H * 0.7, o.y - H * 1.1, H * 1.4, H * 1.1);
  const layers: [number, number, string][] = [
    [1.35, 1, 'rgba(179,42,42,0.85)'],
    [0.9, 0.82, 'rgba(255,176,32,0.92)'],
    [0.45, 0.52, 'rgba(242,242,242,0.78)'],
  ];
  // Cada capa: la lengua del centro y dos más bajas a los costados, que se mueven a destiempo.
  const tongue = (cx: number, wk: number, hh: number, sway: number) => {
    ctx.beginPath();
    ctx.moveTo(cx - w * wk, o.y);
    ctx.bezierCurveTo(cx - w * wk * 1.15, o.y - hh * 0.45, cx - w * wk * 0.45 + sway, o.y - hh * 0.8, cx + sway * 1.5, o.y - hh);
    ctx.bezierCurveTo(cx + w * wk * 0.45 + sway, o.y - hh * 0.8, cx + w * wk * 1.15, o.y - hh * 0.45, cx + w * wk, o.y);
    ctx.closePath();
    ctx.fill();
  };
  layers.forEach(([wk, hk, color], li) => {
    ctx.fillStyle = color;
    for (const [dx, hs, ph] of [
      [-0.55, 0.62, 2.1],
      [0.55, 0.55, 4.3],
      [0, 1, 0],
    ] as const) {
      const hh = H * hk * hs * (1 + 0.1 * Math.sin(t * 23 + li * 1.7 + ph));
      const sway = Math.sin(t * 9 + li + ph) * 6;
      tongue(o.x + dx * w * wk, wk * (dx ? 0.75 : 1), hh, sway);
    }
  });
  // Brasas que se escapan por arriba.
  for (let i = 0; i < 7; i++) {
    const k = (t * 1.6 + i / 7) % 1;
    ctx.fillStyle = `rgba(${AMBER},${0.8 * (1 - k)})`;
    ctx.fillRect(o.x + Math.sin(i * 5.1 + t * 3) * w * 1.2, o.y - H * (0.6 + k * 0.6), 3, 3);
  }
}
