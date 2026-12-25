// DERRAPE: el mapa. Una carta de papel del recorrido, como las de rally: relieve sombreado, curvas de
// nivel cada 5 m, agua, monte, kilómetros y la vía con sus curvas. Se dibuja una vez por pista y
// después solo gira debajo del carro.

import type { Race } from '../../../../packages/games/derrape/race.ts';
import { CELL, STEP, type Track } from '../../../../packages/games/derrape/track.ts';
import { clamp } from '../../../../packages/games/derrape/util.ts';

/** Puntos de la carta por metro, y metros que se ven del centro al borde. */
const SCALE = 1.25, VIEW = 150;
const PAPER = [236, 228, 206], WOODS = [196, 211, 164], WATER = [150, 190, 212], INK = '#3b332a', CONTOUR = [168, 128, 84];
const TREES = new Set(['pino', 'pinonevado', 'roble', 'palma']);
const PAVED = new Set(['asfalto', 'metal']);

export class RouteMap {
  private readonly g: CanvasRenderingContext2D;
  private sheet: HTMLCanvasElement | null = null;
  private x1 = 0;
  private z1 = 0;
  constructor(private readonly canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d')!;
  }

  /** Punto de la carta (norte arriba, así que la izquierda del mundo va al revés). */
  private at(x: number, z: number): [number, number] {
    return [(this.x1 - x) * SCALE, (this.z1 - z) * SCALE];
  }

  build(t: Track): void {
    const { grid: q } = t, W = q.w, D = q.d;
    this.x1 = q.x0 + (W - 1) * CELL; this.z1 = q.z0 + (D - 1) * CELL;
    // Relieve: una celda del terreno por punto, y se agranda suave.
    const small = document.createElement('canvas');
    small.width = W; small.height = D;
    const sg = small.getContext('2d')!, img = sg.createImageData(W, D), wet = !!t.map.water;
    const woods = new Float32Array(W * D);
    for (const p of t.props) if (TREES.has(p.kind)) { const gx = Math.round((p.x - q.x0) / CELL), gz = Math.round((p.z - q.z0) / CELL); for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const c = (gz + b) * W + gx + a; if (gx + a >= 0 && gx + a < W && gz + b >= 0 && gz + b < D) woods[c] = Math.min(1, woods[c]! + 0.3 / (1 + a * a + b * b)); } }
    for (let gz = 0; gz < D; gz++) for (let gx = 0; gx < W; gx++) {
      const c = gz * W + gx, h = q.height[c]!, dx = q.height[gz * W + Math.min(W - 1, gx + 1)]! - q.height[gz * W + Math.max(0, gx - 1)]!, dz = q.height[Math.min(D - 1, gz + 1) * W + gx]! - q.height[Math.max(0, gz - 1) * W + gx]!;
      // Luz desde el noroeste, como en toda carta impresa.
      const shade = clamp(1 - (dx * 0.05 - -dz * -0.05) * 0.9 - Math.hypot(dx, dz) * 0.012, 0.62, 1.1), water = wet && h < t.waterY, k = woods[c]!, o = ((D - 1 - gz) * W + (W - 1 - gx)) * 4;
      const high = Math.max(h, q.height[gz * W + Math.min(W - 1, gx + 1)]!, q.height[Math.min(D - 1, gz + 1) * W + gx]!), low = Math.min(h, q.height[gz * W + Math.min(W - 1, gx + 1)]!, q.height[Math.min(D - 1, gz + 1) * W + gx]!);
      const line = water ? 0 : Math.floor(high / 25) !== Math.floor(low / 25) ? 0.8 : Math.floor(high / 5) !== Math.floor(low / 5) ? 0.38 : 0;
      for (let i = 0; i < 3; i++) { let v = water ? WATER[i]! * (0.94 + 0.06 * shade) : (PAPER[i]! + (WOODS[i]! - PAPER[i]!) * k) * shade; v += (CONTOUR[i]! - v) * line; img.data[o + i] = v; }
      img.data[o + 3] = 255;
    }
    sg.putImageData(img, 0, 0);
    const sheet = document.createElement('canvas');
    sheet.width = Math.ceil((W - 1) * CELL * SCALE); sheet.height = Math.ceil((D - 1) * CELL * SCALE);
    const g = sheet.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(small, 0, 0, sheet.width, sheet.height);
    // Cuadrícula de 200 m.
    g.strokeStyle = 'rgba(60,90,120,.22)'; g.lineWidth = 1;
    g.beginPath();
    for (let x = Math.ceil(q.x0 / 200) * 200; x < this.x1; x += 200) { const [a] = this.at(x, 0); g.moveTo(a, 0); g.lineTo(a, sheet.height); }
    for (let z = Math.ceil(q.z0 / 200) * 200; z < this.z1; z += 200) { const [, b] = this.at(0, z); g.moveTo(0, b); g.lineTo(sheet.width, b); }
    g.stroke();
    // Construcciones.
    g.fillStyle = '#6d5f52';
    for (const p of t.props) if (p.kind === 'casa' || p.kind === 'edificio' || p.kind === 'contenedor' || p.kind === 'tanque') {
      const [a, b] = this.at(p.x, p.z), s = Math.max(3, p.r * SCALE);
      g.save(); g.translate(a, b); g.rotate(-p.rot); if (p.kind === 'tanque') { g.beginPath(); g.arc(0, 0, s * 0.8, 0, 7); g.fill(); } else g.fillRect(-s * 0.7, -s, s * 1.4, s * 2); g.restore();
    }
    // La vía: borde oscuro, relleno según el piso; lo que es vacío queda punteado.
    const wide = t.map.half * 2 * SCALE, path = (from: number, to: number): void => { g.beginPath(); for (let i = from; i <= to; i++) { const [a, b] = this.at(t.x[i]!, t.z[i]!); if (i === from) g.moveTo(a, b); else g.lineTo(a, b); } };
    g.lineJoin = 'round'; g.lineCap = 'butt';
    path(0, t.n - 1); g.strokeStyle = INK; g.lineWidth = wide + 4.5; g.stroke();
    for (let i = 0; i < t.n - 1;) {
      let to = i + 1;
      while (to < t.n - 1 && t.surface[to] === t.surface[i] && t.hole[to] === t.hole[i] && t.ford[to] === t.ford[i]) to++;
      path(i, to);
      g.strokeStyle = t.hole[i] ? '#3b332a' : t.ford[i] ? '#8fc0dc' : PAVED.has(t.surface[i]!) ? '#e2503c' : '#f3b24a';
      g.lineWidth = wide; g.stroke();
      if (t.hole[i]) { g.setLineDash([4, 4]); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.setLineDash([]); }
      i = to;
    }
    path(0, t.n - 1); g.setLineDash([9, 9]); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.2; g.stroke(); g.setLineDash([]);
    // Saltos, kilómetros, salida y meta.
    const tick = (s: number, draw: () => void): void => { const i = clamp(Math.round(s / STEP), 0, t.n - 1), [a, b] = this.at(t.x[i]!, t.z[i]!); g.save(); g.translate(a, b); g.rotate(-t.h[i]!); draw(); g.restore(); };
    for (const j of t.jumps) tick(j.at, () => { g.fillStyle = INK; g.beginPath(); g.moveTo(0, -9); g.lineTo(8, 5); g.lineTo(-8, 5); g.fill(); });
    for (const s of [78, t.length - 100]) tick(s, () => { const n = Math.ceil(wide / 5); for (let a = 0; a < n; a++) for (let b = 0; b < 2; b++) { g.fillStyle = (a + b) % 2 ? '#fff' : '#111'; g.fillRect(-wide / 2 + a * 5, b * 5 - 5, 5, 5); } });
    g.font = "700 15px 'IBM Plex Mono', monospace"; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let s = 500; s < t.length - 150; s += 500) { const i = Math.round(s / STEP), k = t.map.half + 15, [a, b] = this.at(t.x[i]! + Math.cos(t.h[i]!) * k, t.z[i]! - Math.sin(t.h[i]!) * k); g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.arc(a, b, 13, 0, 7); g.fill(); g.stroke(); g.fillStyle = INK; g.fillText((s / 1000).toFixed(1).replace('.0', '').replace('.', ','), a, b + 1); }
    this.sheet = sheet;
  }

  /** El carro va siempre al medio mirando hacia arriba; la carta gira debajo. */
  draw(r: Race): void {
    if (!this.sheet) return;
    const { g, canvas } = this, S = canvas.width, c = r.racers[0]!.car, z = S / 2 / VIEW, h = r.track.h[c.i]!, [mx, my] = this.at(c.x, c.z), cy = S * 0.66;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = `rgb(${PAPER.join()})`;
    g.fillRect(0, 0, S, S);
    g.translate(S / 2, cy);
    g.rotate(h);
    g.scale(z / SCALE, z / SCALE);
    g.drawImage(this.sheet, -mx, -my);
    // Rivales, los que quedaron botados y quien persigue.
    const spot = (x: number, zz: number, draw: () => void): void => { const [a, b] = this.at(x, zz); g.save(); g.translate(a - mx, b - my); g.scale(SCALE / z, SCALE / z); draw(); g.restore(); };
    if (r.chaser?.on) { const i = clamp(Math.round(r.chaser.s / STEP), 0, r.track.n - 1); spot(r.track.x[i]!, r.track.z[i]!, () => { g.fillStyle = 'rgba(255,45,85,.35)'; g.beginPath(); g.arc(0, 0, 26, 0, 7); g.fill(); g.fillStyle = '#ff2d55'; g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fill(); }); }
    r.racers.forEach((a, n) => {
      if (!n) return;
      spot(a.car.x, a.car.z, () => {
        if (a.out) { g.strokeStyle = '#111'; g.lineWidth = 4; g.beginPath(); g.moveTo(-7, -7); g.lineTo(7, 7); g.moveTo(7, -7); g.lineTo(-7, 7); g.stroke(); return; }
        g.fillStyle = '#2e6bff'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 7.5, 0, 7); g.fill(); g.stroke();
      });
    });
    g.setTransform(1, 0, 0, 1, S / 2, cy);
    const yaw = Math.atan2(c.vx, c.vz) - h;
    if (Math.hypot(c.vx, c.vz) > 3 && c.speed > 0) g.rotate(-yaw);
    g.fillStyle = '#ff2d55'; g.strokeStyle = '#fff'; g.lineWidth = 3.5; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(0, -17); g.lineTo(12, 13); g.lineTo(0, 7); g.lineTo(-12, 13); g.closePath(); g.stroke(); g.fill();
    // Rosa de los vientos y escala.
    g.setTransform(1, 0, 0, 1, S - 34, 34);
    g.fillStyle = 'rgba(244,238,222,.9)'; g.beginPath(); g.arc(0, 0, 23, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
    g.rotate(h);
    g.fillStyle = '#c8281e'; g.beginPath(); g.moveTo(0, -19); g.lineTo(6, 0); g.lineTo(-6, 0); g.fill();
    g.fillStyle = INK; g.beginPath(); g.moveTo(0, 19); g.lineTo(6, 0); g.lineTo(-6, 0); g.fill();
    g.setTransform(1, 0, 0, 1, 14, S - 14);
    const bar = 50 * z;
    g.fillStyle = 'rgba(244,238,222,.85)'; g.fillRect(-6, -22, bar + 12, 30);
    g.fillStyle = INK; g.fillRect(0, -2, bar, 4); g.fillStyle = '#fff'; g.fillRect(bar / 2, -1, bar / 2 - 1, 2);
    g.fillStyle = INK; g.font = "600 13px 'IBM Plex Mono', monospace"; g.textAlign = 'center'; g.fillText('50 m', bar / 2, -7);
  }
}
