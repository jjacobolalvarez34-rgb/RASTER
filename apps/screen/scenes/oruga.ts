// ORUGA en la pantalla (docs/juegos/ORUGA.md, D-072): un lienzo para la pared, deformado con su
// homografía como en TRAZO. Solo dibuja: el servidor manda (D-002).
//
// Estilo: el escenario pintado de TRAZO (oscuro), la tierra como una franja oscura con el borde de
// luz, tanques en trazo vectorial del color de cada jugador, y las explosiones de TRAZO.

import { cssMatrix3d, TEAM_COLOR_VAR, type OrugaEventView, type OrugaFrame, type OrugaTankView, type Quad, type TrazoPlaneView } from '@raster/shared';
import { paintLight, paintSlab, paintStage, paintSweep, seeded, type StageBiome } from './trazo-look';
import { BLAST_LIFE, blastSmoke, drawBlast, drawPuff, makeBlast, muzzlePuffs, stepPuff, type Blast, type Puff } from './trazo-fx';

const WHITE = '#F2F2F2';
const GRAY = '#9A9A9A';
const AMBER = '#FFB020';
const GRAVITY = 1400; // como en la lógica (para la guía de tiro)
const SHOT_MIN = 320;
const SHOT_MAX = 1400;
const HALF = 22;
const HEIGHT = 18;
const BARREL = 26;

/** Un lugar por ronda, en orden (el fondo de TRAZO). */
const BIOMES: StageBiome[] = ['ciudad', 'bosque', 'fundicion'];
/** Borde de la tierra: un solo acento por lugar (D-054). */
const EDGE: Record<StageBiome, string> = { ciudad: WHITE, bosque: '#00FF85', fundicion: AMBER };

interface Floater {
  x: number;
  y: number;
  text: string;
  color: string;
  born: number;
}

export class OrugaScene {
  private root = document.createElement('div');
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private deco = document.createElement('canvas');
  private res = 1;
  private def: TrazoPlaneView | null = null;
  private planeKey = '';
  private frame: OrugaFrame | null = null;
  private frameAt = 0;
  private ground: number[] = [];
  private col = 4;
  private biome: StageBiome = 'ciudad';
  private colors = new Map<string, string>();
  /** Inclinación suave de cada tanque (sigue la loma). */
  private tilt = new Map<string, number>();
  private blasts: Blast[] = [];
  private puffs: Puff[] = [];
  private floaters: Floater[] = [];
  private fxRand = seeded(23);
  private shakeAmp = 0;
  private banner: { text: string; born: number } | null = null;
  private lastDraw = 0;
  private visible = false;
  private raf = 0;
  /** Para pruebas: lo que llegó. */
  readonly debug = { frames: 0, phase: '', round: 0, tanks: [] as { id: string; x: number; hp: number; alive: boolean }[], craters: 0, shots: 0, groundVersion: 0 };

  constructor() {
    this.root.className = 'oruga';
    this.root.hidden = true;
    document.body.append(this.root);
    window.addEventListener('resize', () => {
      this.planeKey = '';
      if (this.frame) this.syncPlane(this.frame);
    });
  }

  setVisible(on: boolean): void {
    if (on === this.visible) return;
    this.visible = on;
    this.root.hidden = !on;
    document.body.classList.toggle('is-volume', on);
    if (on) this.loop();
    else {
      cancelAnimationFrame(this.raf);
      this.frame = null;
      this.blasts = [];
      this.puffs = [];
      this.floaters = [];
      this.tilt.clear();
      this.shakeAmp = 0;
      this.lastDraw = 0;
      this.banner = null;
    }
  }

  update(frame: OrugaFrame): void {
    const prev = this.frame;
    this.frame = frame;
    this.frameAt = performance.now();
    this.debug.frames++;
    this.debug.phase = frame.phase;
    this.debug.round = frame.round;
    this.debug.groundVersion = frame.groundVersion;
    this.debug.tanks = frame.tanks.map((t) => ({ id: t.id, x: t.x, hp: t.hp, alive: t.alive }));
    for (const t of frame.tanks) this.colors.set(t.id, teamColor(t.look.color));
    if (frame.ground) {
      this.ground = frame.ground;
      this.col = frame.col;
    }
    const biome = BIOMES[Math.max(0, frame.round - 1) % BIOMES.length]!;
    const newBiome = biome !== this.biome;
    this.biome = biome;
    this.syncPlane(frame);
    if (newBiome && prev) this.paintDeco();
    for (const e of frame.events) this.onEvent(e, frame);
  }

  // ─── La pared ──────────────────────────────────────────────────────────────

  private syncPlane(frame: OrugaFrame): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const def = frame.plane;
    const key = JSON.stringify([def, vw, vh]);
    if (key === this.planeKey) return;
    this.planeKey = key;
    this.def = def;
    this.canvas?.remove();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const quadPx = [0, 1, 2, 3].map((k) => ({ x: def.quad[k * 2]! * vw, y: def.quad[k * 2 + 1]! * vh })) as Quad;
    const len = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(b.x - a.x, b.y - a.y);
    const scale = Math.max(len(quadPx[0], quadPx[1]) / def.w, len(quadPx[0], quadPx[3]) / def.h);
    this.res = Math.min(scale * dpr, 4096 / Math.max(def.w, def.h));
    const canvas = document.createElement('canvas');
    canvas.className = 'trazo-plane';
    canvas.dataset.plane = '0';
    canvas.width = Math.max(1, Math.round(def.w * this.res));
    canvas.height = Math.max(1, Math.round(def.h * this.res));
    canvas.style.width = `${def.w}px`;
    canvas.style.height = `${def.h}px`;
    canvas.style.transform = cssMatrix3d(def.w, def.h, quadPx) ?? '';
    canvas.style.zIndex = '1';
    this.root.append(canvas);
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.paintDeco();
  }

  /** Lo que no se mueve: el escenario del lugar, el marco y las plataformas. */
  private paintDeco(): void {
    const def = this.def;
    if (!def || !this.canvas) return;
    const c = this.deco;
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    const ctx = c.getContext('2d')!;
    ctx.setTransform(this.res, 0, 0, this.res, 0, 0);
    paintStage(ctx, def.w, def.h, 11, this.biome);
    ctx.strokeStyle = 'rgba(242,242,242,0.18)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1.5, 1.5, def.w - 3, def.h - 3);
    for (let i = 0; i + 3 < def.ledges.length; i += 4) {
      const [x1, y1, x2, y2] = def.ledges.slice(i, i + 4) as [number, number, number, number];
      paintSlab(ctx, x1, y1, x2, y2, this.biome);
    }
  }

  // ─── Eventos ───────────────────────────────────────────────────────────────

  private onEvent(e: OrugaEventView, frame: OrugaFrame): void {
    const now = performance.now();
    if (e.type === 'fire') {
      this.debug.shots++;
      const t = frame.tanks.find((k) => k.id === e.id);
      const dx = t ? Math.cos(t.aim) * t.face : 0;
      const dy = t ? -Math.sin(t.aim) : -1;
      this.puffs.push(...muzzlePuffs(0, e.x, e.y, dx, dy, true, now, this.fxRand));
    } else if (e.type === 'crater') {
      this.debug.craters++;
      const b = makeBlast(0, e.x, e.y, e.r, now, this.fxRand);
      this.blasts.push(b);
      this.puffs.push(...blastSmoke(b, this.fxRand));
      this.shakeAmp = Math.min(7, this.shakeAmp + e.r / 10);
    } else if (e.type === 'hit') {
      const t = frame.tanks.find((k) => k.id === e.id);
      if (t) this.floaters.push({ x: t.x, y: t.y - 52, text: `-${e.damage}`, color: AMBER, born: now });
    } else if (e.type === 'destroyed') {
      const b = makeBlast(0, e.x, e.y - HEIGHT / 2, 70, now, this.fxRand);
      this.blasts.push(b);
      this.puffs.push(...blastSmoke(b, this.fxRand));
      this.shakeAmp = Math.min(10, this.shakeAmp + 6);
    } else if (e.type === 'round') {
      this.banner = { text: `RONDA ${e.n}`, born: now };
      this.blasts = [];
      this.puffs = [];
      this.floaters = [];
    }
  }

  // ─── Dibujo ────────────────────────────────────────────────────────────────

  private loop = (): void => {
    this.raf = requestAnimationFrame(this.loop);
    try {
      this.draw();
    } catch (err) {
      console.error('ORUGA: no se pudo dibujar', err);
    }
  };

  private draw(): void {
    const frame = this.frame;
    const ctx = this.ctx;
    const def = this.def;
    if (!frame || !ctx || !def || !this.canvas) return;
    const now = performance.now();
    const ahead = frame.paused ? 0 : Math.min((now - this.frameAt) / 1000, 1 / 30);
    const dt = this.lastDraw ? Math.min((now - this.lastDraw) / 1000, 1 / 20) : 0;
    this.lastDraw = now;
    const t = now / 1000;
    this.shakeAmp *= Math.exp(-6 * dt);
    if (this.shakeAmp < 0.2) this.shakeAmp = 0;
    this.puffs = this.puffs.filter((p) => stepPuff(p, now, dt));
    this.blasts = this.blasts.filter((b) => now - b.born < BLAST_LIFE);
    this.floaters = this.floaters.filter((f) => now - f.born < 900);

    const ox = this.shakeAmp ? (Math.random() - 0.5) * 2 * this.shakeAmp : 0;
    const oy = this.shakeAmp ? (Math.random() - 0.5) * 2 * this.shakeAmp : 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (ox || oy) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    ctx.drawImage(this.deco, ox * this.res, oy * this.res);
    ctx.setTransform(this.res, 0, 0, this.res, ox * this.res, oy * this.res);
    paintSweep(ctx, def.w, def.h, t);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const k of frame.tanks) if (k.alive) paintLight(ctx, k.x, k.y - 20, this.colors.get(k.id) ?? WHITE, 160);
    this.drawGround(ctx, def);
    for (const k of frame.tanks) this.drawTank(ctx, k, ahead, dt, frame);
    for (const s of frame.shells) this.drawShell(ctx, s.x + s.vx * ahead, s.y + s.vy * ahead + 0.5 * GRAVITY * ahead * ahead, s.vx, s.vy + GRAVITY * ahead, this.colors.get(s.by) ?? WHITE);
    for (const b of this.blasts) drawBlast(ctx, b, now);
    for (const p of this.puffs) drawPuff(ctx, p, now);
    for (const f of this.floaters) {
      const k = (now - f.born) / 900;
      ctx.globalAlpha = 1 - k * k;
      ctx.font = '700 22px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y - 30 * k);
    }
    ctx.globalAlpha = 1;
    this.drawHud(ctx, def, frame, now);
  }

  /** La tierra: una masa oscura con vetas y el borde de luz del color del lugar. */
  private drawGround(ctx: CanvasRenderingContext2D, def: TrazoPlaneView): void {
    const g = this.ground;
    if (g.length < 2) return;
    const col = this.col;
    const top = Math.min(...g);
    const path = new Path2D();
    path.moveTo(0, def.h);
    for (let i = 0; i < g.length; i++) path.lineTo(Math.min(def.w, i * col), g[i]!);
    path.lineTo(def.w, def.h);
    path.closePath();
    const fill = ctx.createLinearGradient(0, top, 0, def.h);
    fill.addColorStop(0, '#1C1712');
    fill.addColorStop(1, '#0B0B0C');
    ctx.fillStyle = fill;
    ctx.fill(path);
    // Vetas: la misma loma corrida hacia abajo, cada vez más tenue (se ve que es tierra con capas).
    ctx.save();
    ctx.clip(path);
    ctx.lineWidth = 2;
    for (const [off, a] of [
      [14, 0.09],
      [32, 0.06],
      [56, 0.04],
    ] as const) {
      ctx.strokeStyle = `rgba(242,242,242,${a})`;
      ctx.beginPath();
      for (let i = 0; i < g.length; i++) {
        const y = g[i]! + off;
        if (i) ctx.lineTo(i * col, y);
        else ctx.moveTo(0, y);
      }
      ctx.stroke();
    }
    ctx.restore();
    // Borde de luz: un halo ancho y tenue, y la línea fina encima.
    const edge = EDGE[this.biome];
    const line = new Path2D();
    for (let i = 0; i < g.length; i++) {
      if (i) line.lineTo(Math.min(def.w, i * col), g[i]!);
      else line.moveTo(0, g[0]!);
    }
    ctx.strokeStyle = edge;
    ctx.globalAlpha = 0.14;
    ctx.lineWidth = 12;
    ctx.stroke(line);
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 3;
    ctx.stroke(line);
    ctx.globalAlpha = 1;
  }

  private groundAt(x: number): number {
    const g = this.ground;
    if (!g.length) return this.def?.h ?? 0;
    const f = Math.max(0, Math.min(g.length - 1.001, x / this.col));
    const i = Math.floor(f);
    return g[i]! + (g[i + 1]! - g[i]!) * (f - i);
  }

  /**
   * Tanque: orugas con ruedas que giran al andar, casco y torreta del color del jugador (inclinados
   * con la loma) y el cañón recto, que es lo que manda la lógica. Encima, su vida.
   */
  private drawTank(ctx: CanvasRenderingContext2D, k: OrugaTankView, ahead: number, dt: number, frame: OrugaFrame): void {
    const color = this.colors.get(k.id) ?? WHITE;
    const x = k.x + (k.alive ? k.vx * ahead : 0);
    const y = k.y;
    // Inclinación: la de la loma bajo las orugas, con suavidad (en el aire se queda como estaba).
    const want = k.ground ? Math.atan2(this.groundAt(x + HALF) - this.groundAt(x - HALF), HALF * 2) : (this.tilt.get(k.id) ?? 0);
    const prev = this.tilt.get(k.id) ?? want;
    const tilt = prev + (Math.max(-0.6, Math.min(0.6, want)) - prev) * Math.min(1, dt * 12);
    this.tilt.set(k.id, tilt);

    ctx.save();
    ctx.translate(x, y);
    if (!k.alive) {
      // Restos: el casco gris, apagado, sin cañón.
      ctx.rotate(tilt);
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = GRAY;
      ctx.fillStyle = '#141416';
      ctx.lineWidth = 2.5;
      hull(ctx);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }
    ctx.rotate(tilt);
    // Orugas.
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.fillStyle = '#0B0B0C';
    roundRect(ctx, -HALF, -9, HALF * 2, 9, 4.5);
    ctx.fill();
    ctx.stroke();
    const spin = x / 5;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const wx = -HALF + 6 + i * ((HALF * 2 - 12) / 3);
      ctx.beginPath();
      ctx.arc(wx, -4.5, 3, 0, Math.PI * 2);
      ctx.moveTo(wx, -4.5);
      ctx.lineTo(wx + Math.cos(spin) * 3, -4.5 + Math.sin(spin) * 3);
      ctx.stroke();
    }
    // Casco y torreta.
    ctx.lineWidth = 2.5;
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.85;
    hull(ctx);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Cañón: recto desde la torreta (la lógica no lo inclina con la loma).
    const px = x;
    const py = y - HEIGHT;
    const dx = Math.cos(k.aim) * k.face;
    const dy = -Math.sin(k.aim);
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + dx * BARREL, py + dy * BARREL);
    ctx.stroke();
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px + dx * 8, py + dy * 8);
    ctx.lineTo(px + dx * BARREL, py + dy * BARREL);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px, py + 1, 9, Math.PI, 0);
    ctx.fill();

    // Guía de tiro mientras carga: los primeros puntos del arco con la fuerza de ahora.
    if (k.power >= 0 && frame.phase === 'play') {
      const v = SHOT_MIN + (SHOT_MAX - SHOT_MIN) * k.power;
      const mx = px + dx * BARREL;
      const my = py + dy * BARREL;
      ctx.fillStyle = color;
      for (let i = 1; i <= 7; i++) {
        const s = i * 0.045;
        ctx.globalAlpha = 1 - i / 9;
        ctx.beginPath();
        ctx.arc(mx + dx * v * s, my + dy * v * s + 0.5 * GRAVITY * s * s, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Barra de fuerza: debajo del tanque.
      const bw = 48;
      ctx.fillStyle = 'rgba(242,242,242,0.15)';
      ctx.fillRect(x - bw / 2, y + 8, bw, 6);
      ctx.fillStyle = k.power > 0.85 ? AMBER : color;
      ctx.fillRect(x - bw / 2, y + 8, bw * k.power, 6);
    }

    // Vida y nombre.
    const bw = 44;
    const hp = Math.max(0, Math.min(1, k.hp / frame.hp));
    ctx.fillStyle = 'rgba(242,242,242,0.15)';
    ctx.fillRect(x - bw / 2, y - 50, bw, 5);
    ctx.fillStyle = hp < 0.3 ? AMBER : color;
    ctx.fillRect(x - bw / 2, y - 50, bw * hp, 5);
    ctx.font = '500 15px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.fillText(k.name, x, y - 58);
  }

  private drawShell(ctx: CanvasRenderingContext2D, x: number, y: number, vx: number, vy: number, color: string): void {
    const sp = Math.hypot(vx, vy) || 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(x - (vx / sp) * 26, y - (vy / sp) * 26);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = WHITE;
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Marcador arriba (rondas ganadas de cada uno) y los carteles de la ronda. */
  private drawHud(ctx: CanvasRenderingContext2D, def: TrazoPlaneView, frame: OrugaFrame, now: number): void {
    const cx = def.w / 2;
    // Marcador: nombre y rombos (rondas ganadas de las necesarias).
    const n = frame.tanks.length;
    const slot = Math.min(260, (def.w - 80) / Math.max(1, n));
    frame.tanks.forEach((k, i) => {
      const x = cx + (i - (n - 1) / 2) * slot;
      const color = this.colors.get(k.id) ?? WHITE;
      ctx.globalAlpha = k.alive || frame.phase !== 'play' ? 1 : 0.4;
      ctx.font = '600 17px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = color;
      ctx.fillText(k.name, x, 34);
      for (let w = 0; w < frame.target; w++) {
        const wx = x + (w - (frame.target - 1) / 2) * 18;
        ctx.beginPath();
        ctx.moveTo(wx, 44);
        ctx.lineTo(wx + 6, 50);
        ctx.lineTo(wx, 56);
        ctx.lineTo(wx - 6, 50);
        ctx.closePath();
        if (w < k.wins) {
          ctx.fillStyle = color;
          ctx.fill();
        } else {
          ctx.strokeStyle = 'rgba(242,242,242,0.35)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
    });
    ctx.globalAlpha = 1;
    const name = (id: string | null) => frame.tanks.find((k) => k.id === id)?.name ?? '';
    const mid = def.h * 0.36;
    if (frame.phase === 'intro') {
      title(ctx, 'ORUGA', cx, mid, 96, WHITE);
      line(ctx, 'Flechas: mover y apuntar · Mantén A y suelta para disparar · B salta', cx, mid + 54, 22);
    } else if (frame.phase === 'play' && this.banner && now - this.banner.born < 1300) {
      ctx.globalAlpha = 1 - Math.max(0, (now - this.banner.born - 800) / 500);
      title(ctx, this.banner.text, cx, mid, 72, WHITE);
      ctx.globalAlpha = 1;
    } else if (frame.phase === 'rest') {
      title(ctx, frame.roundWinner ? `GANA ${name(frame.roundWinner)}` : 'EMPATE', cx, mid, 64, frame.roundWinner ? (this.colors.get(frame.roundWinner) ?? WHITE) : WHITE);
      const left = Math.max(0, Math.ceil(3 - frame.phaseTime));
      line(ctx, `la ronda ${frame.round + 1} empieza en ${left}`, cx, mid + 48, 22);
    } else if (frame.phase === 'over' && frame.winner) {
      title(ctx, `¡GANA ${name(frame.winner)}!`, cx, mid, 80, this.colors.get(frame.winner) ?? WHITE);
      const rows = [...frame.tanks].sort((a, b) => b.wins - a.wins || b.kills - a.kills);
      rows.forEach((k, i) => line(ctx, `${k.name}  ·  ${k.wins} rondas  ·  ${k.kills} tanques`, cx, mid + 56 + i * 30, 20, this.colors.get(k.id) ?? GRAY));
    }
    if (frame.paused) title(ctx, 'PAUSA', cx, def.h * 0.5, 72, WHITE);
  }
}

// ─── Ayudas de dibujo ────────────────────────────────────────────────────────

function teamColor(color: keyof typeof TEAM_COLOR_VAR): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(TEAM_COLOR_VAR[color]).trim();
  return v || WHITE;
}

/** Casco con la torreta: un trapecio bajo y la cúpula encima (la base en y = -8). */
function hull(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.moveTo(-HALF + 2, -8);
  ctx.lineTo(-HALF + 6, -15);
  ctx.lineTo(HALF - 6, -15);
  ctx.lineTo(HALF - 2, -8);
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

function title(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string): void {
  ctx.font = `900 ${size}px "Unbounded", sans-serif`;
  ctx.textAlign = 'center';
  // Separación RGB de la marca: rojo y azul corridos, blanco encima.
  ctx.globalCompositeOperation = 'lighter';
  const a = ctx.globalAlpha;
  ctx.globalAlpha = a * 0.75;
  ctx.fillStyle = '#FF2D55';
  ctx.fillText(text, x - 5, y);
  ctx.fillStyle = '#2E6BFF';
  ctx.fillText(text, x + 5, y);
  ctx.globalAlpha = a;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function line(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color = GRAY): void {
  ctx.font = `500 ${size}px "IBM Plex Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
