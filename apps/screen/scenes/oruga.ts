// ORUGA en la pantalla (docs/juegos/ORUGA.md, D-072): un lienzo para la pared, deformado con su
// homografía como en TRAZO. Solo dibuja: el servidor manda (D-002).
//
// Estilo: el escenario pintado de TRAZO (oscuro), la tierra como una franja oscura con el borde de
// luz, tanques en trazo vectorial del color de cada jugador, y las explosiones de TRAZO.

import { applyHomography, cssMatrix3d, homography, TEAM_COLOR_VAR, type Mat3, type OrugaEventView, type OrugaFrame, type OrugaTankView, type OrugaPower, type OrugaWeapon, type Quad, type TrazoPlaneView, DEFAULT_TANK } from '@raster/shared';
import { drawCardBadge, drawTankBody, drawTankCannon, drawTankWreck, Shake, SHAKE, shakeTransform } from '@raster/brand';
import { cardOf } from '../card/cards.ts';
import { gameBox } from '../input/touch-pad.ts';
import { paintLight, paintSlab, paintStage, paintSweep, seeded, type StageBiome } from './trazo-look';
import { BLAST_LIFE, blastSmoke, drawBlast, drawPuff, makeBlast, muzzlePuffs, stepPuff, type Blast, type Puff } from './trazo-fx';
import { gameTitle } from './game-title';

const WHITE = '#F2F2F2';
const GRAY = '#9A9A9A';
const AMBER = '#FFB020';
const GRAVITY = 1400; // como en la lógica (para la guía de tiro)
const SHOT_MIN = 320;
const SHOT_MAX = 1400;
const HALF = 22;
const HEIGHT = 18;
const BARREL = 26;
const MORTAR_AIM = (62 * Math.PI) / 180; // como en la lógica (ARMS.mortarAim)
const BLUE = '#2E6BFF';
const POWER_NAME: Record<OrugaPower, string> = { escudo: 'Escudo', turbo: 'Turbo', reparar: 'Reparar', doble: 'Doble', ancla: 'Ancla' };
const WEAPON_NAME: Record<OrugaWeapon, string> = { canon: 'Cañón', racimo: 'Racimo', rebote: 'Rebote', taladro: 'Taladro', mortero: 'Mortero', mina: 'Mina', rayo: 'Rayo' };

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
  /** La tierra ya pintada: solo se rehace cuando un cráter la cambia (pintarla en cada cuadro bajaba a 40 fps sin tarjeta de video). */
  private land = document.createElement('canvas');
  private landOf: { ground: number[] | null; biome: StageBiome | null } = { ground: null, biome: null };
  private res = 1;
  /** De la ventana a la pared (para apuntar con el mouse). */
  private fromScreen: Mat3 | null = null;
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
  private beamFx: { x: number; y: number; x2: number; y2: number; color: string; born: number }[] = [];
  private fxRand = seeded(23);
  /** Sacudida de cámara (D-095): explosiones, tanques que revientan y rayos. */
  private cam = new Shake();
  private banner: { text: string; born: number } | null = null;
  private winAvatar: { id: string; canvas: HTMLCanvasElement | null } | null = null;

  /** El avatar de un tanque (se arma una vez por ganador; los bots y quien no armó tarjeta no tienen). */
  private avatarOf(id: string): HTMLCanvasElement | null {
    if (this.winAvatar?.id !== id) this.winAvatar = { id, canvas: avatarCanvas(id, this.colors.get(id) ?? WHITE) };
    return this.winAvatar.canvas;
  }
  private lastDraw = 0;
  private visible = false;
  private raf = 0;
  /** Para pruebas: lo que llegó. */
  readonly debug = { frames: 0, phase: '', round: 0, tanks: [] as { id: string; x: number; y: number; hp: number; alive: boolean; face: number; aim: number; hull: number }[], craters: 0, shots: 0, groundVersion: 0 };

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
      this.cam.reset();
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
    this.debug.tanks = frame.tanks.map((t) => ({ id: t.id, x: t.x, y: t.y, hp: t.hp, alive: t.alive, face: t.face, aim: t.aim, hull: t.style?.hull ?? 0 }));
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
    const def = frame.plane;
    const box = gameBox(def.w / def.h);
    const key = JSON.stringify([def, box]);
    if (key === this.planeKey) return;
    this.planeKey = key;
    this.def = def;
    this.canvas?.remove();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const quadPx = [0, 1, 2, 3].map((k) => ({ x: box.x + def.quad[k * 2]! * box.w, y: box.y + def.quad[k * 2 + 1]! * box.h })) as Quad;
    this.fromScreen = homography(quadPx, [
      { x: 0, y: 0 },
      { x: def.w, y: 0 },
      { x: def.w, y: def.h },
      { x: 0, y: def.h },
    ]);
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
    this.landOf.ground = null; // otro tamaño: la tierra se pinta de nuevo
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

  /** ORUGA con mouse: el ángulo desde el cañón del tanque de ese jugador hasta el puntero (0 a la derecha, π/2 arriba). */
  aimFromScreen(clientX: number, clientY: number, playerId: string): number | null {
    const t = this.frame?.tanks.find((k) => k.id === playerId);
    if (!t || !t.alive || !this.fromScreen || !this.visible) return null;
    const p = applyHomography(this.fromScreen, { x: clientX, y: clientY });
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    this.pointer = p;
    this.pointerAt = performance.now();
    return Math.atan2(t.y - HEIGHT - p.y, p.x - t.x);
  }
  /** Dónde está el mouse en la pared (se dibuja una mira chica). */
  private pointer: { x: number; y: number } | null = null;
  private pointerAt = 0;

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
      this.cam.add(Math.min(SHAKE.big, SHAKE.tap + e.r / 300), 0, 0.5);
    } else if (e.type === 'hit') {
      const t = frame.tanks.find((k) => k.id === e.id);
      if (t) this.floaters.push({ x: t.x, y: t.y - 52, text: `-${e.damage}`, color: AMBER, born: now });
      this.cam.add(SHAKE.tap);
    } else if (e.type === 'destroyed') {
      const b = makeBlast(0, e.x, e.y - HEIGHT / 2, 70, now, this.fxRand);
      this.blasts.push(b);
      this.puffs.push(...blastSmoke(b, this.fxRand));
      this.cam.add(SHAKE.huge, 0, 0.6);
    } else if (e.type === 'beam') {
      this.beamFx.push({ x: e.x, y: e.y, x2: e.x2, y2: e.y2, color: this.colors.get(e.by) ?? WHITE, born: now });
      this.cam.add(SHAKE.hit);
    } else if (e.type === 'pickup') {
      const t = frame.tanks.find((k) => k.id === e.id);
      const text = e.weapon ? WEAPON_NAME[e.weapon] : e.power ? POWER_NAME[e.power] : '';
      if (t && text) this.floaters.push({ x: t.x, y: t.y - 52, text: text.toUpperCase(), color: this.colors.get(e.id) ?? WHITE, born: now });
    } else if (e.type === 'power') {
      const t = frame.tanks.find((k) => k.id === e.id);
      if (t) this.floaters.push({ x: t.x, y: t.y - 52, text: `¡${POWER_NAME[e.power].toUpperCase()}!`, color: BLUE, born: now });
    } else if (e.type === 'shield') {
      const t = frame.tanks.find((k) => k.id === e.id);
      if (t) this.floaters.push({ x: t.x, y: t.y - 52, text: 'ESCUDO ROTO', color: WHITE, born: now });
    } else if (e.type === 'swap') {
      const t = frame.tanks.find((k) => k.id === e.id);
      if (t) this.floaters.push({ x: t.x, y: t.y - 52, text: WEAPON_NAME[e.weapon].toUpperCase(), color: this.colors.get(e.id) ?? WHITE, born: now });
    } else if (e.type === 'drill' || e.type === 'bounce' || e.type === 'split') {
      this.puffs.push(...muzzlePuffs(0, e.x, e.y, 0, -1, e.type !== 'split', now, this.fxRand));
    } else if (e.type === 'sudden') {
      this.banner = { text: '¡SUBE EL AGUA!', born: now };
    } else if (e.type === 'round') {
      this.banner = { text: `RONDA ${e.n}`, born: now };
      this.blasts = [];
      this.puffs = [];
      this.floaters = [];
      this.beamFx = [];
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
    this.cam.step(frame.paused ? 0 : dt);
    this.puffs = this.puffs.filter((p) => stepPuff(p, now, dt));
    this.blasts = this.blasts.filter((b) => now - b.born < BLAST_LIFE);
    this.floaters = this.floaters.filter((f) => now - f.born < 900);
    this.beamFx = this.beamFx.filter((b) => now - b.born < 350);

    const off = this.cam.offset(t);
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (off.zoom !== 1 || off.x !== 0 || off.y !== 0) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, cw, ch);
    }
    ctx.setTransform(...shakeTransform(off, cw, ch, 1, this.res));
    ctx.drawImage(this.deco, 0, 0);
    ctx.setTransform(...shakeTransform(off, cw, ch, this.res, this.res));
    paintSweep(ctx, def.w, def.h, t);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const k of frame.tanks) if (k.alive) paintLight(ctx, k.x, k.y - 20, this.colors.get(k.id) ?? WHITE, 160);
    this.drawGround(ctx, def);
    for (const k of frame.tanks) this.drawTank(ctx, k, ahead, dt, frame);
    for (const m of frame.mines) this.drawMine(ctx, m, t);
    for (const c of frame.crates) this.drawCrate(ctx, c, t);
    for (const s of frame.shells) this.drawShell(ctx, s, ahead, t);
    if (frame.water !== undefined) drawWater(ctx, def.w, def.h, frame.water, t);
    this.drawBeams(ctx, frame, now);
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
    // La mira del mouse (se apaga sola si el mouse queda quieto).
    if (this.pointer && now - this.pointerAt < 2500) {
      const { x, y } = this.pointer;
      ctx.globalAlpha = 0.7 * (1 - Math.max(0, (now - this.pointerAt - 1500) / 1000));
      ctx.strokeStyle = WHITE;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        ctx.moveTo(x + dx * 6, y + dy * 6);
        ctx.lineTo(x + dx * 16, y + dy * 16);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    this.drawHud(ctx, def, frame, now);
  }

  /** La tierra, desde su lienzo guardado (solo la franja donde hay tierra). */
  private drawGround(ctx: CanvasRenderingContext2D, def: TrazoPlaneView): void {
    const g = this.ground;
    if (g.length < 2) return;
    const c = this.land;
    if (this.landOf.ground !== g || this.landOf.biome !== this.biome) {
      this.landOf = { ground: g, biome: this.biome };
      c.width = this.canvas!.width; // también lo borra
      c.height = this.canvas!.height;
      const land = c.getContext('2d')!;
      land.setTransform(this.res, 0, 0, this.res, 0, 0);
      land.lineCap = 'round';
      land.lineJoin = 'round';
      this.paintGround(land, def);
    }
    const top = Math.max(0, Math.floor((Math.min(...g) - 8) * this.res));
    const high = c.height - top;
    if (high > 0) ctx.drawImage(c, 0, top, c.width, high, 0, top / this.res, c.width / this.res, high / this.res);
  }

  /** Una masa oscura con vetas y el borde de luz del color del lugar. */
  private paintGround(ctx: CanvasRenderingContext2D, def: TrazoPlaneView): void {
    const g = this.ground;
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
    // Cómo se ve: lo que eligió el jugador (casco, cañón, orugas, calcomanía).
    const style = k.style ?? DEFAULT_TANK;
    ctx.rotate(tilt);
    if (!k.alive) {
      // Restos: el casco gris, apagado, sin cañón.
      drawTankWreck(ctx, style, k.face);
      ctx.restore();
      return;
    }
    drawTankBody(ctx, style, color, k.face, x);
    ctx.restore();

    // Turbo: rayas de velocidad detrás.
    if (k.turbo) {
      const back = k.vx >= 0 ? -1 : 1;
      ctx.strokeStyle = BLUE;
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const yy = y - 4 - i * 6;
        const len = 14 + ((performance.now() / 40 + i * 7) % 12);
        ctx.globalAlpha = 0.7 - i * 0.15;
        ctx.beginPath();
        ctx.moveTo(x + back * (HALF + 4), yy);
        ctx.lineTo(x + back * (HALF + 4 + len), yy);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // Escudo: una burbuja que respira; ancla: dos garras clavadas en la tierra.
    if (k.shield) {
      const pulse = 1 + 0.04 * Math.sin(performance.now() / 180);
      ctx.strokeStyle = WHITE;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y - 14, 38 * pulse, 32 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = BLUE;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (k.anchor) {
      ctx.strokeStyle = BLUE;
      ctx.lineWidth = 3;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x + side * (HALF - 4), y - 2);
        ctx.lineTo(x + side * (HALF + 2), y + 9);
        ctx.lineTo(x + side * (HALF - 6), y + 9);
        ctx.stroke();
      }
    }
    // Cañón: recto desde la torreta (la lógica no lo inclina con la loma).
    const px = x;
    const py = y - HEIGHT;
    const dx = Math.cos(k.aim) * k.face;
    const dy = -Math.sin(k.aim);
    drawTankCannon(ctx, style, color, px, py, dx, dy);

    // Guía de tiro mientras carga: los primeros puntos del arco con la fuerza de ahora.
    if (k.power >= 0 && frame.phase === 'play') {
      // El mortero sale empinado; el rayo va derecho y a toda velocidad (sin arco).
      const ray = k.weapon === 'rayo';
      const a = k.weapon === 'mortero' ? Math.max(k.aim, MORTAR_AIM) : k.aim;
      const gx = Math.cos(a) * k.face;
      const gy = -Math.sin(a);
      const v = ray ? 1600 : SHOT_MIN + (SHOT_MAX - SHOT_MIN) * k.power;
      const g = ray ? 0 : GRAVITY;
      const mx = px + gx * BARREL;
      const my = py + gy * BARREL;
      ctx.fillStyle = color;
      for (let i = 1; i <= 7; i++) {
        const s = i * 0.045;
        ctx.globalAlpha = 1 - i / 9;
        ctx.beginPath();
        ctx.arc(mx + gx * v * s, my + gy * v * s + 0.5 * g * s * s, 3, 0, Math.PI * 2);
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
    // Los textos no se salen de la pared aunque el tanque esté en el borde.
    const lx = Math.max(60, Math.min((this.def?.w ?? 1e4) - 60, x));
    ctx.fillText(k.name, lx, y - 58);
    // El arma de caja que tiene, con los disparos que le quedan.
    ctx.font = '600 14px "IBM Plex Mono", monospace';
    let ly = y + 32;
    if (k.weapon !== 'canon') {
      ctx.fillStyle = AMBER;
      ctx.fillText(`${WEAPON_NAME[k.weapon].toUpperCase()} ×${k.ammo}`, lx, ly);
      ly += 17;
    }
    // El poder guardado (se usa con B), o el doble que está esperando el próximo disparo.
    if (k.perk || k.double) {
      ctx.fillStyle = BLUE;
      ctx.fillText(k.perk ? `B: ${POWER_NAME[k.perk].toUpperCase()}` : 'DOBLE LISTO', lx, ly);
    } else if (k.stash) {
      // Sin poder, B vuelve a sacar el arma de caja guardada.
      ctx.fillStyle = GRAY;
      ctx.fillText(`B: ${WEAPON_NAME[k.stash.weapon].toUpperCase()} ×${k.stash.ammo}`, lx, ly);
    }
  }

  /** Cada bala con su forma: la estela del color de quien disparó y el cuerpo claro. */
  private drawShell(ctx: CanvasRenderingContext2D, s: OrugaFrame['shells'][number], ahead: number, t: number): void {
    const color = this.colors.get(s.by) ?? WHITE;
    const fall = s.drill ? 0 : GRAVITY;
    const x = s.x + s.vx * ahead;
    const y = s.y + s.vy * ahead + 0.5 * fall * ahead * ahead;
    const vx = s.vx;
    const vy = s.vy + fall * ahead;
    const sp = Math.hypot(vx, vy) || 1;
    const ux = vx / sp;
    const uy = vy / sp;
    if (!s.drill) {
      ctx.strokeStyle = color;
      ctx.lineWidth = s.kind === 'bolita' ? 3 : 5;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.moveTo(x - ux * (s.kind === 'bolita' ? 14 : 26), y - uy * (s.kind === 'bolita' ? 14 : 26));
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = WHITE;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (s.kind === 'bolita') ctx.arc(x, y, 3, 0, Math.PI * 2);
    else if (s.kind === 'racimo') {
      // Una bola con cuatro bolitas pegadas que giran.
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = t * 6 + (k * Math.PI) / 2;
        ctx.moveTo(x + Math.cos(a) * 8 + 2.5, y + Math.sin(a) * 8);
        ctx.arc(x + Math.cos(a) * 8, y + Math.sin(a) * 8, 2.5, 0, Math.PI * 2);
      }
      ctx.fillStyle = color;
    } else if (s.kind === 'rebote') {
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.stroke();
      return;
    } else if (s.kind === 'taladro') {
      // Punta hacia donde va (bajo tierra se ve apagada).
      ctx.globalAlpha = s.drill ? 0.55 : 1;
      ctx.moveTo(x + ux * 9, y + uy * 9);
      ctx.lineTo(x - ux * 7 - uy * 5, y - uy * 7 + ux * 5);
      ctx.lineTo(x - ux * 7 + uy * 5, y - uy * 7 - ux * 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = 1;
      return;
    } else if (s.kind === 'mortero') ctx.arc(x, y, 7.5, 0, Math.PI * 2);
    else if (s.kind === 'mina') ctx.rect(x - 5, y - 4, 10, 8);
    else ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Caja con paracaídas mientras cae; en el suelo, el nombre del arma arriba. */
  private drawCrate(ctx: CanvasRenderingContext2D, c: OrugaFrame['crates'][number], t: number): void {
    const S = 13;
    const sway = c.landed ? 0 : Math.sin(t * 2 + c.id) * 0.12;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(sway);
    if (!c.landed) {
      ctx.strokeStyle = 'rgba(242,242,242,0.6)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-S, -S * 2);
      ctx.lineTo(-24, -62);
      ctx.moveTo(S, -S * 2);
      ctx.lineTo(24, -62);
      ctx.stroke();
      ctx.fillStyle = 'rgba(242,242,242,0.12)';
      ctx.strokeStyle = WHITE;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -58, 30, Math.PI * 1.08, Math.PI * 1.92);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Ámbar si trae un arma, azul si trae un poder.
    const tone = c.power ? BLUE : AMBER;
    ctx.fillStyle = '#141416';
    ctx.strokeStyle = tone;
    ctx.lineWidth = 2.5;
    ctx.fillRect(-S, -S * 2, S * 2, S * 2);
    ctx.strokeRect(-S, -S * 2, S * 2, S * 2);
    ctx.beginPath();
    ctx.moveTo(-S, -S * 2);
    ctx.lineTo(S, 0);
    ctx.moveTo(S, -S * 2);
    ctx.lineTo(-S, 0);
    ctx.globalAlpha = 0.5;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.restore();
    if (c.landed) {
      ctx.font = '600 14px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = tone;
      const name = c.weapon ? WEAPON_NAME[c.weapon] : c.power ? POWER_NAME[c.power] : '';
      ctx.fillText(name.toUpperCase(), c.x, c.y - S * 2 - 8);
    }
  }

  /** Mina: una cúpula baja; armada, titila lento en ámbar. */
  private drawMine(ctx: CanvasRenderingContext2D, m: OrugaFrame['mines'][number], t: number): void {
    const color = this.colors.get(m.by) ?? WHITE;
    ctx.fillStyle = '#141416';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(m.x, m.y, 8, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const on = m.armed ? 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 4 + m.id)) : 0.25;
    ctx.globalAlpha = on;
    ctx.fillStyle = m.armed ? AMBER : GRAY;
    ctx.beginPath();
    ctx.arc(m.x, m.y - 4, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  /** Rayo avisando (línea fina que se afirma) y rayos que acaban de pegar (se apagan solos). */
  private drawBeams(ctx: CanvasRenderingContext2D, frame: OrugaFrame, now: number): void {
    const far = 3000;
    ctx.setLineDash([10, 10]);
    for (const r of frame.beams) {
      ctx.strokeStyle = this.colors.get(r.by) ?? WHITE;
      ctx.globalAlpha = 0.25 + 0.5 * r.warn;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x + r.dx * far, r.y + r.dy * far);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const b of this.beamFx) {
      const k = (now - b.born) / 350;
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 14 * (1 - k * 0.5);
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.strokeStyle = WHITE;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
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
    // Por equipos se nombra al equipo, no al tanque: "USTEDES" o "LOS BOTS".
    const team = (id: string | null) => (frame.tanks.find((k) => k.id === id)?.bot ? 'LOS BOTS' : 'USTEDES');
    const name = (id: string | null) => (frame.teams ? team(id) : (frame.tanks.find((k) => k.id === id)?.name ?? ''));
    const mid = def.h * 0.36;
    if (frame.phase === 'intro') {
      gameTitle(ctx, 'oruga', 'TANKS TANKS', cx, mid, 96);
      line(ctx, 'Andar: ← →  ·  Apuntar: stick derecho, mouse o ↑ ↓  ·  Disparar: mantén A y suelta  ·  B: poder o cambiar de arma', cx, mid + 54, 20);
    } else if (frame.phase === 'play' && this.banner && now - this.banner.born < 1300) {
      ctx.globalAlpha = 1 - Math.max(0, (now - this.banner.born - 800) / 500);
      title(ctx, this.banner.text, cx, mid, 72, WHITE);
      ctx.globalAlpha = 1;
    } else if (frame.phase === 'rest') {
      title(ctx, frame.roundWinner ? `${frame.teams ? 'GANAN' : 'GANA'} ${name(frame.roundWinner)}` : 'EMPATE', cx, mid, 64, frame.roundWinner ? (this.colors.get(frame.roundWinner) ?? WHITE) : WHITE);
      const left = Math.max(0, Math.ceil(3 - frame.phaseTime));
      line(ctx, `la ronda ${frame.round + 1} empieza en ${left}`, cx, mid + 48, 22);
    } else if (frame.phase === 'over' && frame.winner) {
      const winText = `¡${frame.teams ? 'GANAN' : 'GANA'} ${name(frame.winner)}!`;
      title(ctx, winText, cx, mid, 80, this.colors.get(frame.winner) ?? WHITE);
      // Perfil (paso 3): el avatar de quien ganó, al lado de su nombre (si armó su tarjeta).
      const avatar = frame.teams ? null : this.avatarOf(frame.winner);
      if (avatar) ctx.drawImage(avatar, cx - ctx.measureText(winText).width / 2 - 120, mid - 88, 104, 104);
      const rows = [...frame.tanks].sort((a, b) => b.wins - a.wins || b.kills - a.kills);
      rows.forEach((k, i) => line(ctx, `${k.name}  ·  ${k.wins} rondas  ·  ${k.kills} tanques`, cx, mid + 56 + i * 30, 20, this.colors.get(k.id) ?? GRAY));
    }
    if (frame.paused) title(ctx, 'PAUSA', cx, def.h * 0.5, 72, WHITE);
  }
}

// ─── Ayudas de dibujo ────────────────────────────────────────────────────────

/** Muerte súbita: agua azul que sube desde el piso, con una ola suave arriba (sin destellos, D-054). */
function drawWater(ctx: CanvasRenderingContext2D, w: number, h: number, top: number, t: number): void {
  if (top >= h) return;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 16) ctx.lineTo(x, top + Math.sin(x * 0.02 + t * 2.2) * 4);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = 'rgba(46,107,255,0.38)';
  ctx.fill();
  ctx.beginPath();
  for (let x = 0; x <= w; x += 16) ctx[x ? 'lineTo' : 'moveTo'](x, top + Math.sin(x * 0.02 + t * 2.2) * 4);
  ctx.strokeStyle = 'rgba(92,139,255,0.9)';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function teamColor(color: keyof typeof TEAM_COLOR_VAR): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(TEAM_COLOR_VAR[color]).trim();
  return v || WHITE;
}

/** El avatar con su marco en un canvas chico, para el cartel de fin de partida. */
function avatarCanvas(id: string, color: string): HTMLCanvasElement | null {
  const card = cardOf(id);
  if (!card) return null;
  const c = document.createElement('canvas');
  c.width = c.height = 104;
  drawCardBadge(c, card, color);
  return c;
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
