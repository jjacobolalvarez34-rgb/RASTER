// TRAZO: armas de fuego, lo que vuela y las explosiones (2026-12-14). Solo dibujo: la pantalla no
// decide nada (D-002). Calma (D-054): nada de destellos de pantalla entera ni blancos que encandilen;
// el fuego es ámbar, se apaga en menos de medio segundo y lo que queda es humo tenue.

import type { TrazoShotKind, TrazoWeapon } from '@raster/shared';

const AMBER = '#FFB020';
const RED = '#FF2D55';
const WHITE = '#F2F2F2';

type Ctx = CanvasRenderingContext2D;

/** ¿Es un arma de fuego (se dibuja con `drawGun`)? */
export function isGun(w: string): boolean {
  return w === 'pistola' || w === 'escopeta' || w === 'subfusil' || w === 'bazuca' || w === 'granada';
}

/** Dónde queda la boca del arma respecto de la mano: a lo largo del cañón y hacia arriba. */
export function muzzleOffset(w: TrazoWeapon): { along: number; up: number } {
  if (w === 'pistola') return { along: 30, up: 8 };
  if (w === 'subfusil') return { along: 42, up: 8 };
  if (w === 'escopeta') return { along: 68, up: 7 };
  if (w === 'bazuca') return { along: 54, up: 9 };
  return { along: 8, up: 4 };
}

// Colores del metal y la madera, sacados de la marca: el gris de los textos aclarado y
// oscurecido, y el ámbar oscurecido para la madera. Lo único de color es la franja del jugador.
const STEEL_HI = '#C9CBD0';
const STEEL = '#8E9198';
const STEEL_LO = '#3A3C42';
const DARK = '#05060A';
const WOOD_HI = '#B5782A';
const WOOD_LO = '#5E3A10';

type P = [number, number];

function poly(ctx: Ctx, pts: P[]): void {
  ctx.beginPath();
  ctx.moveTo(pts[0]![0], pts[0]![1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]![0], pts[i]![1]);
  ctx.closePath();
}

/** Rellena con degradado de arriba (claro) a abajo (oscuro), contorno oscuro y filo de luz arriba. */
function part(ctx: Ctx, pts: P[], top: number, bottom: number, hi: string, lo: string, rim = true): void {
  poly(ctx, pts);
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, hi);
  g.addColorStop(1, lo);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = DARK;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  if (rim) {
    // Filo de luz en el borde de arriba (la luz viene de arriba, como en el escenario).
    ctx.beginPath();
    const ys = pts.map((p) => p[1]);
    const minY = Math.min(...ys);
    const xs = pts.filter((p) => p[1] <= minY + 0.01).map((p) => p[0]);
    if (xs.length >= 2) {
      ctx.moveTo(Math.min(...xs) + 1, minY + 0.8);
      ctx.lineTo(Math.max(...xs) - 1, minY + 0.8);
      ctx.strokeStyle = 'rgba(242,242,242,0.75)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  }
}

function rect(x1: number, y1: number, x2: number, y2: number): P[] {
  return [
    [x1, y1],
    [x2, y1],
    [x2, y2],
    [x1, y2],
  ];
}

function line(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, w: number, c: string): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = c;
  ctx.lineWidth = w;
  ctx.stroke();
}

/**
 * Arma de fuego en la mano, vista de costado, con sus piezas reales (corredera, armazón, guardamonte,
 * empuñadura, cargador, culata, miras), luz y sombra. El origen es la mano; `a` es hacia dónde apunta
 * (0 = adelante, positivo = abajo) y `face` la da vuelta.
 */
export function drawGun(ctx: Ctx, weapon: TrazoWeapon, x: number, y: number, a: number, s: number, color: string, face: number): void {
  const f = face || 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(f * s, s);
  ctx.rotate(a);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (weapon === 'pistola') drawPistol(ctx, color);
  else if (weapon === 'subfusil') drawSmg(ctx, color);
  else if (weapon === 'escopeta') drawShotgun(ctx, color);
  else if (weapon === 'bazuca') drawBazooka(ctx, color);
  else if (weapon === 'granada') drawGrenade(ctx, color, true);
  ctx.restore();
}

function drawPistol(ctx: Ctx, color: string): void {
  ctx.translate(3, 0);
  // Empuñadura inclinada hacia atrás, con cachas del color del jugador.
  part(ctx, [[-7, -3], [2, -3], [-1, 12], [-11, 11]], -3, 12, STEEL_LO, DARK, false);
  part(ctx, [[-6, 0], [0, 0], [-2, 9], [-9, 8.5]], 0, 9, color, STEEL_LO, false);
  // Armazón con el guardamonte y el gatillo.
  part(ctx, [[-8, -5], [22, -5], [22, -2.5], [8, -2.5], [6, 0], [-6, 0]], -5, 0, STEEL, STEEL_LO, false);
  ctx.beginPath();
  ctx.moveTo(1.5, -2.5);
  ctx.quadraticCurveTo(2, 4, 9, 3);
  ctx.lineTo(9.5, -2.5);
  ctx.strokeStyle = STEEL_LO;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  line(ctx, 5, -2.5, 4.2, 1.2, 1.3, STEEL);
  // Corredera con estrías atrás y miras.
  part(ctx, [[-9, -12], [25, -12], [27, -10.5], [27, -5], [-9, -5]], -12, -5, STEEL_HI, STEEL);
  for (const sx of [-7, -5, -3]) line(ctx, sx, -11, sx, -6.5, 0.8, STEEL_LO);
  part(ctx, rect(23, -14, 25, -12), -14, -12, STEEL_HI, STEEL_LO, false);
  part(ctx, rect(-8.5, -14, -5.5, -12), -14, -12, STEEL_HI, STEEL_LO, false);
  // Boca del cañón.
  part(ctx, rect(27, -9.5, 28.5, -6.5), -9.5, -6.5, STEEL_LO, DARK, false);
}

function drawSmg(ctx: Ctx, color: string): void {
  ctx.translate(2, 1);
  // Culata plegable (un marco) y cargador curvo.
  ctx.beginPath();
  ctx.moveTo(-14, -9);
  ctx.lineTo(-30, -7.5);
  ctx.lineTo(-31, 2);
  ctx.lineTo(-14, -3);
  ctx.strokeStyle = STEEL_LO;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  part(ctx, [[-32.5, -9], [-29, -9], [-29, 4], [-32.5, 4]], -9, 4, STEEL, STEEL_LO, false);
  ctx.beginPath();
  ctx.moveTo(8, -3);
  ctx.lineTo(14, -3);
  ctx.quadraticCurveTo(15, 6, 20, 15);
  ctx.lineTo(13.5, 16.5);
  ctx.quadraticCurveTo(9, 7, 8, -3);
  ctx.closePath();
  const gm = ctx.createLinearGradient(8, 0, 20, 0);
  gm.addColorStop(0, STEEL_LO);
  gm.addColorStop(1, DARK);
  ctx.fillStyle = gm;
  ctx.fill();
  ctx.strokeStyle = DARK;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Empuñadura.
  part(ctx, [[-5, -3], [2, -3], [-1, 10], [-8, 9]], -3, 10, STEEL_LO, DARK, false);
  // Cajón de mecanismos, guardamanos y cañón.
  part(ctx, [[-15, -11], [24, -11], [26, -9], [26, -2.5], [-15, -2.5]], -11, -2.5, STEEL_HI, STEEL_LO);
  part(ctx, rect(26, -9.5, 36, -4.5), -9.5, -4.5, STEEL, STEEL_LO);
  part(ctx, rect(36, -8.5, 41, -5.5), -8.5, -5.5, STEEL_LO, DARK, false);
  // Franja del jugador, ventana de expulsión y mira de arriba.
  part(ctx, rect(-15, -4.5, 24, -2.5), -4.5, -2.5, color, color, false);
  part(ctx, rect(2, -9.5, 9, -7), -9.5, -7, DARK, DARK, false);
  part(ctx, [[-6, -11], [-4, -14], [10, -14], [12, -11]], -14, -11, STEEL, STEEL_LO, false);
}

function drawShotgun(ctx: Ctx, color: string): void {
  ctx.translate(12, 0);
  // Culata de madera con la empuñadura.
  part(ctx, [[-44, -7], [-14, -9], [-9, -3], [-12, 4], [-17, 3], [-21, -1], [-44, 7]], -9, 7, WOOD_HI, WOOD_LO);
  line(ctx, -43, -6.5, -43, 6.5, 2.4, DARK); // cantonera
  // Cajón.
  part(ctx, rect(-14, -10, 6, -2.5), -10, -2.5, STEEL_HI, STEEL_LO);
  ctx.beginPath();
  ctx.moveTo(-9, -2.5);
  ctx.quadraticCurveTo(-8, 3.5, -2, 2.5);
  ctx.lineTo(-1.5, -2.5);
  ctx.strokeStyle = STEEL_LO;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Cañón largo y el tubo de abajo.
  part(ctx, rect(6, -9.5, 58, -6.2), -9.5, -6.2, STEEL_HI, STEEL);
  part(ctx, rect(6, -6.2, 50, -3.2), -6.2, -3.2, STEEL, STEEL_LO, false);
  // Corredera (el "pump") de madera con estrías y la franja del jugador.
  part(ctx, [[20, -7], [38, -7], [39, -4.5], [38, -1], [20, -1], [19, -4.5]], -7, -1, WOOD_HI, WOOD_LO);
  for (const gx of [23, 26, 29, 32, 35]) line(ctx, gx, -6, gx, -2, 0.9, WOOD_LO);
  part(ctx, rect(-14, -4.5, 6, -2.5), -4.5, -2.5, color, color, false);
  // Mira de punto.
  ctx.beginPath();
  ctx.arc(56.5, -10.6, 1.3, 0, Math.PI * 2);
  ctx.fillStyle = STEEL_HI;
  ctx.fill();
}

function drawBazooka(ctx: Ctx, color: string): void {
  ctx.translate(8, 0);
  // Empuñaduras (atrás con gatillo, adelante) debajo del tubo.
  part(ctx, [[-10, -4], [-3, -4], [-5, 9], [-12, 8]], -4, 9, STEEL_LO, DARK, false);
  part(ctx, [[10, -4], [15, -4], [14, 7], [9, 7]], -4, 7, STEEL_LO, DARK, false);
  // Tubo con sus dos campanas.
  part(ctx, [[-44, -19], [-38, -16.5], [-38, -3.5], [-44, -1]], -19, -1, STEEL, STEEL_LO, false);
  part(ctx, rect(-38, -17, 40, -3), -17, -3, STEEL_HI, STEEL_LO);
  part(ctx, [[40, -17], [47, -19.5], [47, -0.5], [40, -3]], -19.5, -0.5, STEEL, STEEL_LO, false);
  // Boca oscura y bandas del jugador.
  part(ctx, rect(45.5, -17.5, 47, -2.5), -17.5, -2.5, DARK, DARK, false);
  part(ctx, rect(-30, -17, -26, -3), -17, -3, color, color, false);
  part(ctx, rect(30, -17, 34, -3), -17, -3, color, color, false);
  // Mira óptica arriba.
  part(ctx, [[-2, -17], [-1, -22], [10, -22], [11, -17]], -22, -17, STEEL, STEEL_LO);
  part(ctx, rect(10, -21.5, 12, -18), -21.5, -18, color, color, false);
}

/** Granada de fragmentación: cuerpo cuadriculado, espoleta, palanca y anilla (si está en la mano). */
export function drawGrenade(ctx: Ctx, color: string, inHand: boolean): void {
  if (inHand) ctx.translate(7, -3);
  const g = ctx.createRadialGradient(-2.5, -3, 1, 0, 0, 9);
  g.addColorStop(0, STEEL_HI);
  g.addColorStop(0.6, STEEL);
  g.addColorStop(1, STEEL_LO);
  ctx.beginPath();
  ctx.ellipse(0, 0, 7.5, 8.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = DARK;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Cuadriculado de la fragmentación.
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(5,6,10,0.55)';
  ctx.lineWidth = 0.9;
  for (const gx of [-4, 0, 4]) line(ctx, gx, -9, gx, 9, 0.9, 'rgba(5,6,10,0.55)');
  for (const gy of [-4.5, 0, 4.5]) line(ctx, -8, gy, 8, gy, 0.9, 'rgba(5,6,10,0.55)');
  ctx.restore();
  // Espoleta.
  part(ctx, rect(-2.5, -12, 2.5, -8), -12, -8, STEEL_HI, STEEL_LO, false);
  if (inHand) {
    // Palanca a lo largo del cuerpo y anilla del color del jugador.
    ctx.beginPath();
    ctx.moveTo(2.5, -11);
    ctx.quadraticCurveTo(9, -8, 7.5, 4);
    ctx.strokeStyle = STEEL_HI;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-5, -12.5, 3, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
}

/** Lo que vuela, según su tipo. `color`: el de quien lo disparó. `t`: segundos (para la mecha). */
export function drawShot(ctx: Ctx, kind: TrazoShotKind, x: number, y: number, vx: number, vy: number, color: string, t: number): void {
  const ang = Math.atan2(vy, vx);
  const ux = Math.cos(ang);
  const uy = Math.sin(ang);
  ctx.save();
  ctx.lineCap = 'round';
  if (kind === 'bala' || kind === 'perdigon') {
    const big = kind === 'bala';
    // Trazadora: una raya fina y larga que se apaga hacia atrás (aire caliente, ámbar tenue) con un
    // hilo del color del tirador para saber de quién es.
    const tail = big ? 90 : 34;
    const g = ctx.createLinearGradient(x - ux * tail, y - uy * tail, x, y);
    g.addColorStop(0, 'rgba(255,176,32,0)');
    g.addColorStop(1, 'rgba(255,176,32,0.5)');
    ctx.strokeStyle = g;
    ctx.lineWidth = big ? 3.2 : 2.2;
    ctx.beginPath();
    ctx.moveTo(x - ux * tail, y - uy * tail);
    ctx.lineTo(x - ux * 4, y - uy * 4);
    ctx.stroke();
    const c = ctx.createLinearGradient(x - ux * tail * 0.5, y - uy * tail * 0.5, x, y);
    c.addColorStop(0, 'rgba(0,0,0,0)');
    c.addColorStop(1, color);
    ctx.strokeStyle = c;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - ux * tail * 0.5, y - uy * tail * 0.5);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // La bala: latón con la punta redonda de plomo oscuro (el perdigón es una bolita).
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(1.6, 1.6);
    if (big) {
      ctx.fillStyle = WOOD_HI;
      ctx.fillRect(-7, -2, 6, 4);
      ctx.fillStyle = STEEL_HI;
      ctx.beginPath();
      ctx.moveTo(-1, -2);
      ctx.quadraticCurveTo(5, -2, 5, 0);
      ctx.quadraticCurveTo(5, 2, -1, 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = DARK;
      ctx.lineWidth = 0.8;
      ctx.strokeRect(-7, -2, 6, 4);
    } else {
      ctx.fillStyle = STEEL_HI;
      ctx.beginPath();
      ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = DARK;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  } else if (kind === 'cohete') {
    // Cohete de verdad: cuerpo de acero, ojiva, aletas, una banda del color del tirador y la
    // llama corta ámbar que tiembla atrás.
    ctx.translate(x, y);
    ctx.rotate(ang);
    const flick = 0.75 + 0.25 * Math.sin(t * 47) * Math.sin(t * 31);
    const fl = ctx.createLinearGradient(-16, 0, -16 - 22 * flick, 0);
    fl.addColorStop(0, 'rgba(255,176,32,0.95)');
    fl.addColorStop(1, 'rgba(255,45,85,0)');
    ctx.fillStyle = fl;
    ctx.beginPath();
    ctx.moveTo(-16, -3.5);
    ctx.lineTo(-16 - 22 * flick, 0);
    ctx.lineTo(-16, 3.5);
    ctx.closePath();
    ctx.fill();
    part(ctx, [[-16, -6.5], [-11, -3.5], [-11, 3.5], [-16, 6.5]], -6.5, 6.5, STEEL, STEEL_LO, false); // aletas
    part(ctx, rect(-12, -3.5, 6, 3.5), -3.5, 3.5, STEEL_HI, STEEL_LO);
    part(ctx, rect(-4, -3.5, -1, 3.5), -3.5, 3.5, color, color, false);
    ctx.beginPath();
    ctx.moveTo(6, -4.5);
    ctx.quadraticCurveTo(16, -3.5, 19, 0);
    ctx.quadraticCurveTo(16, 3.5, 6, 4.5);
    ctx.closePath();
    const og = ctx.createLinearGradient(0, -4.5, 0, 4.5);
    og.addColorStop(0, STEEL);
    og.addColorStop(1, DARK);
    ctx.fillStyle = og;
    ctx.fill();
    ctx.strokeStyle = DARK;
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (kind === 'granada') {
    ctx.translate(x, y);
    ctx.rotate(t * 9 * Math.sign(vx || 1));
    drawGrenade(ctx, color, false);
    // Mecha: un punto ámbar que late despacio (sin parpadeo rápido).
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 10);
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.arc(0, -13, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Flecha.
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - ux * 34, y - uy * 34);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x - ux * 70, y - uy * 70);
    ctx.lineTo(x - ux * 20, y - uy * 20);
    ctx.stroke();
  }
  ctx.restore();
}

// ─── Humo y explosiones ─────────────────────────────────────────────────────

export interface Puff {
  plane: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  grow: number;
  born: number;
  life: number;
  alpha: number;
  /** Humo oscuro (explosiones) en vez del claro de los disparos. */
  dark?: boolean;
}

/** Un bulto de fuego de la explosión: sale hacia `a`, crece y pasa de ámbar a rojo y a humo. */
interface Lump {
  a: number;
  d: number;
  size: number;
  delay: number;
}

export interface Blast {
  plane: number;
  x: number;
  y: number;
  r: number;
  born: number;
  lumps: Lump[];
  /** Esquirlas: ángulo, velocidad, largo. */
  shards: { a: number; v: number; len: number; c: string }[];
  /** Brasas: puntitos que suben despacio y se apagan. */
  embers: { a: number; v: number; life: number; size: number }[];
}

export const BLAST_LIFE = 1100;

/** Una explosión nueva (azar de la pantalla: es solo dibujo, el daño lo decide el servidor). */
export function makeBlast(plane: number, x: number, y: number, r: number, now: number, rand: () => number): Blast {
  const lumps: Lump[] = [];
  for (let i = 0; i < 11; i++) {
    // Más bultos hacia arriba: el fuego sube.
    const a = -Math.PI / 2 + (rand() - 0.5) * Math.PI * 1.9;
    // Lo que iría hacia abajo casi no baja: el piso lo frena y el fuego se abre a los lados.
    const down = Math.sin(a) > 0 ? 0.25 : 1;
    lumps.push({ a, d: r * (0.12 + rand() * 0.38) * down, size: r * (0.16 + rand() * 0.18), delay: rand() * 0.06 });
  }
  const shards: Blast['shards'] = [];
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI / 2 + (rand() - 0.5) * Math.PI * 1.7;
    shards.push({ a, v: r * (3.2 + rand() * 3.5), len: 5 + rand() * 9, c: rand() < 0.7 ? AMBER : RED });
  }
  const embers: Blast['embers'] = [];
  for (let i = 0; i < 16; i++) {
    embers.push({ a: -Math.PI / 2 + (rand() - 0.5) * Math.PI * 1.4, v: r * (0.8 + rand() * 1.8), life: 0.6 + rand() * 0.5, size: 1.4 + rand() * 1.6 });
  }
  return { plane, x, y, r, born: now, lumps, shards, embers };
}

/** Humo de la explosión: nubes oscuras que suben despacio, crecen y se disipan. */
export function blastSmoke(b: Blast, rand: () => number): Puff[] {
  const out: Puff[] = [];
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (rand() - 0.5) * Math.PI * 1.4;
    const d = rand() * b.r * 0.45;
    out.push({
      plane: b.plane,
      x: b.x + Math.cos(a) * d,
      y: b.y + Math.sin(a) * d * 0.7,
      vx: Math.cos(a) * 30,
      vy: -35 - rand() * 45,
      r: b.r * (0.2 + rand() * 0.14),
      grow: b.r * 0.35,
      born: b.born + 220 + rand() * 160,
      life: 1300 + rand() * 700,
      alpha: 0.5,
      dark: true,
    });
  }
  return out;
}

/** Mezcla dos colores #RRGGBB. */
function mix(c1: string, c2: string, k: number): string {
  const p = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  const ch = (i: number) => Math.round(p(c1, i) + (p(c2, i) - p(c1, i)) * k);
  return `rgb(${ch(0)},${ch(1)},${ch(2)})`;
}

const EMBER_RED = '#B32A2A';
const SMOKE = '#2A2430';

/**
 * Explosión: una bola de fuego hecha de bultos que se abren y suben, pasan de ámbar a rojo y
 * terminan en humo oscuro; un resplandor ámbar suave en el lugar (nunca un destello blanco ni de
 * pantalla entera, D-054), esquirlas que caen y brasas que flotan. Sin ningún círculo de alcance.
 */
export function drawBlast(ctx: Ctx, b: Blast, now: number): void {
  const t = (now - b.born) / 1000;
  if (t < 0 || t * 1000 > BLAST_LIFE) return;
  ctx.save();
  // Resplandor del lugar: ilumina lo que está cerca y se va en 0,35 s.
  if (t < 0.35) {
    const k = t / 0.35;
    const R = b.r * 1.5;
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, R);
    g.addColorStop(0, `rgba(255,176,32,${0.32 * (1 - k)})`);
    g.addColorStop(1, 'rgba(255,176,32,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, R, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bultos de fuego: del centro hacia afuera y hacia arriba.
  const FIRE = 0.75;
  for (const l of b.lumps) {
    const lt = t - l.delay;
    if (lt <= 0 || lt > FIRE) continue;
    const k = lt / FIRE;
    const out = 1 - (1 - Math.min(1, k * 2.2)) ** 3;
    const lx = b.x + Math.cos(l.a) * l.d * out;
    const ly = b.y + Math.sin(l.a) * l.d * out - b.r * 0.35 * k * k;
    const r = l.size * (0.45 + 0.9 * Math.sqrt(k));
    // Color: ámbar caliente → rojo → humo.
    const col = k < 0.25 ? AMBER : k < 0.55 ? mix(AMBER, EMBER_RED, (k - 0.25) / 0.3) : mix(EMBER_RED, SMOKE, (k - 0.55) / 0.45);
    const alpha = k < 0.55 ? 0.95 : 0.95 * (1 - (k - 0.55) / 0.45) * 0.8;
    const g = ctx.createRadialGradient(lx - r * 0.25, ly - r * 0.3, r * 0.1, lx, ly, r);
    g.addColorStop(0, col);
    g.addColorStop(1, k < 0.5 ? mix(EMBER_RED, SMOKE, k) : SMOKE);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Núcleo caliente al principio (ámbar, no blanco).
  if (t < 0.18) {
    const k = t / 0.18;
    const r = b.r * (0.22 + 0.2 * k);
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
    g.addColorStop(0, `rgba(255,214,140,${0.9 * (1 - k)})`);
    g.addColorStop(1, 'rgba(255,176,32,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Esquirlas que caen.
  ctx.lineCap = 'round';
  for (const s of b.shards) {
    if (t > 0.6) break;
    const px = b.x + Math.cos(s.a) * s.v * t;
    const py = b.y + Math.sin(s.a) * s.v * t + 900 * t * t;
    const vx = Math.cos(s.a) * s.v;
    const vy = Math.sin(s.a) * s.v + 1800 * t;
    const sp = Math.hypot(vx, vy) || 1;
    ctx.globalAlpha = Math.max(0, 1 - t / 0.6);
    ctx.strokeStyle = s.c;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - (vx / sp) * s.len, py - (vy / sp) * s.len);
    ctx.stroke();
  }
  // Brasas: salen, frenan y suben flotando, titilando despacio.
  for (const e of b.embers) {
    if (t > e.life) continue;
    const drag = (1 - Math.exp(-3 * t)) / 3;
    const px = b.x + Math.cos(e.a) * e.v * drag + Math.sin(t * 5 + e.a * 7) * 4;
    const py = b.y + Math.sin(e.a) * e.v * drag - 40 * t;
    ctx.globalAlpha = (1 - t / e.life) * (0.7 + 0.3 * Math.sin(t * 12 + e.a * 5));
    ctx.fillStyle = t < e.life * 0.5 ? AMBER : RED;
    ctx.beginPath();
    ctx.arc(px, py, e.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Mueve el humo; devuelve false cuando ya se apagó. */
export function stepPuff(p: Puff, now: number, dt: number): boolean {
  if (now < p.born) return true;
  if (now - p.born > p.life) return false;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.vx *= Math.exp(-2 * dt);
  p.vy *= Math.exp(-1.2 * dt);
  p.r += p.grow * dt;
  return true;
}

export function drawPuff(ctx: Ctx, p: Puff, now: number): void {
  if (now < p.born) return;
  const k = (now - p.born) / p.life;
  const a = p.alpha * (1 - k) * Math.min(1, k * 6);
  if (p.dark) {
    // Humo oscuro con el borde de arriba apenas iluminado.
    const g = ctx.createRadialGradient(p.x, p.y - p.r * 0.35, p.r * 0.1, p.x, p.y, p.r);
    g.addColorStop(0, `rgba(70,62,78,${a})`);
    g.addColorStop(0.7, `rgba(42,36,48,${a * 0.85})`);
    g.addColorStop(1, 'rgba(42,36,48,0)');
    ctx.fillStyle = g;
  } else {
    ctx.globalAlpha = a;
    ctx.fillStyle = WHITE;
  }
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** Humo chico en la boca del arma al disparar (y una chispa ámbar corta en la boca). */
export function muzzlePuffs(plane: number, x: number, y: number, dirX: number, dirY: number, big: boolean, now: number, rand: () => number): Puff[] {
  const out: Puff[] = [];
  const n = big ? 5 : 2;
  for (let i = 0; i < n; i++) {
    out.push({
      plane,
      x,
      y,
      vx: dirX * (60 + rand() * 90) + (rand() - 0.5) * 40,
      vy: dirY * (60 + rand() * 90) - 30 - rand() * 30,
      r: big ? 7 + rand() * 6 : 4 + rand() * 3,
      grow: big ? 26 : 16,
      born: now,
      life: big ? 650 : 380,
      alpha: big ? 0.12 : 0.1,
    });
  }
  return out;
}
