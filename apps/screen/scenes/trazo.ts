// TRAZO en la pantalla (docs/juegos/TRAZO.md, D-021): un lienzo por superficie, deformado con su
// homografía para que calce en la pared o en la cara de la caja. Solo dibuja: el servidor manda.
//
// Estilo: trazo vectorial limpio (nada de sprites), stickmen animados por código, brillo suave.
// Héroes: trazo lleno del color de su mesa, con bufanda. Sombras: trazo hueco ámbar, con cuernos.

import {
  applyHomography,
  cssMatrix3d,
  homography,
  TEAM_COLOR_VAR,
  type Mat3,
  type Point,
  type Quad,
  type TrazoEventView,
  type TrazoFrame,
  type TrazoHeroView,
  type TrazoFoeView,
  type TrazoPlaneView,
  type TrazoWeapon,
} from '@raster/shared';

const BH = 96; // alto del cuerpo (como en la lógica)
const FOE_COLOR = '#FFB020'; // --raster-amber
const WEAPON_NAME: Record<TrazoWeapon, string> = { espada: 'Espada', lanza: 'Lanza', arco: 'Arco', maza: 'Maza' };
const ATTACK: Record<TrazoWeapon, { hitTo: number; cooldown: number }> = {
  espada: { hitTo: 0.16, cooldown: 0.3 },
  lanza: { hitTo: 0.22, cooldown: 0.5 },
  arco: { hitTo: 0.12, cooldown: 0.65 },
  maza: { hitTo: 0.32, cooldown: 0.8 },
};

interface PlaneView {
  def: TrazoPlaneView;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** Fondo fijo (rejilla, contorno, piso, plataformas) ya dibujado. */
  deco: HTMLCanvasElement;
  toProj: Mat3;
  fromProj: Mat3;
  quad: Quad;
  /** Píxeles del lienzo por unidad del juego. */
  res: number;
}

interface Piece {
  plane: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  va: number;
  len: number;
  head: boolean;
  color: string;
  hollow: boolean;
  born: number;
}

interface Spark {
  plane: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  born: number;
}

/** Lo que la pantalla recuerda de cada cuerpo entre fotos (para animarlo suave). */
interface BodyAnim {
  phase: number;
  lastX: number;
  lastPlane: number;
  /** Momento en que una sombra soltó el golpe (para dibujar el corte). */
  strikeAt: number;
  lastWindup: number;
}

export class TrazoScene {
  private root = document.createElement('div');
  private overlay = document.createElement('canvas');
  private octx = this.overlay.getContext('2d')!;
  private planes: PlaneView[] = [];
  private planesKey = '';
  private frame: TrazoFrame | null = null;
  private frameAt = 0;
  private anims = new Map<string, BodyAnim>();
  private pieces: Piece[] = [];
  private sparks: Spark[] = [];
  private rings: { at: Point; color: string; born: number }[] = [];
  private banner: { text: string; sub: string; born: number } | null = null;
  private colors = new Map<string, string>();
  private visible = false;
  private raf = 0;
  /** Para pruebas: cuántas fotos llegaron y en qué superficie está cada héroe. */
  readonly debug = { frames: 0, planes: 0, heroes: [] as { id: string; plane: number; x: number }[], foes: 0, phase: '', wave: 0 };

  constructor() {
    this.root.className = 'trazo';
    this.root.hidden = true;
    this.overlay.className = 'trazo-overlay';
    this.root.append(this.overlay);
    document.body.append(this.root);
    window.addEventListener('resize', () => {
      this.planesKey = '';
      if (this.frame) this.syncPlanes(this.frame);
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
      this.pieces = [];
      this.sparks = [];
      this.rings = [];
      this.anims.clear();
    }
  }

  update(frame: TrazoFrame): void {
    this.frame = frame;
    this.frameAt = performance.now();
    this.debug.frames++;
    this.debug.planes = frame.planes.length;
    this.debug.heroes = frame.heroes.map((h) => ({ id: h.id, plane: h.plane, x: h.x }));
    this.debug.foes = frame.foes.length;
    this.debug.phase = frame.phase;
    this.debug.wave = frame.wave;
    for (const h of frame.heroes) this.colors.set(h.id, teamColor(h.look.color));
    this.syncPlanes(frame);
    for (const e of frame.events) this.onEvent(e, frame);
  }

  // ─── Superficies ───────────────────────────────────────────────────────────

  private syncPlanes(frame: TrazoFrame): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const key = JSON.stringify([frame.planes, vw, vh]);
    if (key === this.planesKey) return;
    this.planesKey = key;
    for (const p of this.planes) p.canvas.remove();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.planes = frame.planes.map((def, i) => {
      const quadPx = [0, 1, 2, 3].map((k) => ({ x: def.quad[k * 2]! * vw, y: def.quad[k * 2 + 1]! * vh })) as Quad;
      const quadProj = [0, 1, 2, 3].map((k) => ({ x: def.quad[k * 2]! * frame.proj.w, y: def.quad[k * 2 + 1]! * frame.proj.h })) as Quad;
      const rect: Quad = [
        { x: 0, y: 0 },
        { x: def.w, y: 0 },
        { x: def.w, y: def.h },
        { x: 0, y: def.h },
      ];
      // Resolución: lo que mide la superficie en la ventana (nítido, sin pasarse).
      const len = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
      const scale = Math.max(len(quadPx[0], quadPx[1]) / def.w, len(quadPx[0], quadPx[3]) / def.h);
      const res = Math.min(scale * dpr, 4096 / Math.max(def.w, def.h));
      const canvas = document.createElement('canvas');
      canvas.className = 'trazo-plane';
      canvas.dataset.plane = String(i);
      canvas.width = Math.max(1, Math.round(def.w * res));
      canvas.height = Math.max(1, Math.round(def.h * res));
      canvas.style.width = `${def.w}px`;
      canvas.style.height = `${def.h}px`;
      canvas.style.transform = cssMatrix3d(def.w, def.h, quadPx) ?? '';
      canvas.style.zIndex = String(i + 1);
      this.root.insertBefore(canvas, this.overlay);
      const view: PlaneView = {
        def,
        canvas,
        ctx: canvas.getContext('2d')!,
        deco: document.createElement('canvas'),
        toProj: homography(rect, quadProj)!,
        fromProj: homography(quadProj, rect)!,
        quad: quadProj,
        res,
      };
      drawDeco(view, i === 0);
      return view;
    });
    this.overlay.width = Math.round(vw * dpr);
    this.overlay.height = Math.round(vh * dpr);
  }

  // ─── Eventos: piezas que salen volando, chispas, destellos ────────────────

  private onEvent(e: TrazoEventView, frame: TrazoFrame): void {
    const now = performance.now();
    if (e.type === 'kill') {
      const foe = this.lastFoes.get(e.id);
      this.burst(e.plane, e.x, e.y, e.vx, e.face, FOE_COLOR, true, foe?.scale ?? (e.kind === 'bruto' ? 1.6 : 1));
    } else if (e.type === 'heroDown') {
      this.burst(e.plane, e.x, e.y, e.vx, e.face, this.colors.get(e.id) ?? '#F2F2F2', false, 1);
    } else if (e.type === 'hit') {
      const color = e.foe ? '#F2F2F2' : '#FF2D55';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + Math.random() * 0.4;
        const v = 260 + Math.random() * 380;
        this.sparks.push({ plane: e.plane, x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, color, born: now });
      }
    } else if (e.type === 'transfer') {
      const color = this.colors.get(e.id) ?? FOE_COLOR;
      this.rings.push({ at: e.at, color, born: now });
    } else if (e.type === 'wave') {
      this.banner = { text: `OLEADA ${e.n}`, sub: e.n === frame.waves ? 'la última' : `de ${frame.waves}`, born: now };
    } else if (e.type === 'life') {
      this.banner = { text: '+1 VIDA', sub: 'por aguantar 3 oleadas', born: now };
    }
  }

  private lastFoes = new Map<string, TrazoFoeView>();

  /** El cuerpo se desarma: cada línea sale volando con gravedad y se apaga. */
  private burst(plane: number, x: number, y: number, vx: number, face: 1 | -1, color: string, hollow: boolean, s: number): void {
    const now = performance.now();
    const parts: [number, number, number, boolean][] = [
      // dx, dy (centro de la pieza respecto a los pies), largo, ¿cabeza?
      [0, -BH * 0.6, BH * 0.3, false], // torso
      [0, -BH * 0.9, 10, true], // cabeza
      [-6, -BH * 0.25, BH * 0.45, false], // piernas
      [6, -BH * 0.25, BH * 0.45, false],
      [-10, -BH * 0.62, BH * 0.36, false], // brazos
      [10, -BH * 0.62, BH * 0.36, false],
    ];
    for (const [dx, dy, len, head] of parts) {
      this.pieces.push({
        plane,
        x: x + dx * s,
        y: y + dy * s,
        vx: vx * 0.6 + (Math.random() - 0.5) * 420 + face * 60,
        vy: -380 - Math.random() * 420,
        a: Math.random() * Math.PI,
        va: (Math.random() - 0.5) * 18,
        len: len * s,
        head,
        color,
        hollow,
        born: now,
      });
    }
  }

  // ─── Dibujo ────────────────────────────────────────────────────────────────

  private loop = (): void => {
    if (!this.visible) return;
    this.raf = requestAnimationFrame(this.loop);
    this.draw();
  };

  private draw(): void {
    const frame = this.frame;
    if (!frame || !this.planes.length) return;
    const now = performance.now();
    // Se adelanta un poco lo que pasó desde la última foto (como mucho 1/30 s).
    const ahead = frame.paused ? 0 : Math.min((now - this.frameAt) / 1000, 1 / 30);
    const t = now / 1000;
    for (const f of frame.foes) this.lastFoes.set(f.id, f);
    if (this.lastFoes.size > 64) for (const id of [...this.lastFoes.keys()].slice(0, 32)) this.lastFoes.delete(id);
    this.stepParticles(now);

    this.planes.forEach((p, i) => {
      const ctx = p.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(p.deco, 0, 0);
      ctx.setTransform(p.res, 0, 0, p.res, 0, 0);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      this.drawDrops(p, i, frame, t);
      this.drawArrows(p, i, frame, ahead);
      for (const f of frame.foes) this.drawBodyOn(p, i, f, ahead, (pt, at) => this.drawFoe(ctx, f, pt, t, at));
      for (const h of frame.heroes) {
        if (!h.alive) continue;
        this.drawBodyOn(p, i, h, ahead, (pt, at) => this.drawHero(ctx, h, pt, t, at));
      }
      this.drawParticles(p, i, now);
      if (i === 0) this.drawHud(p, frame, now);
    });
    this.drawOverlay(now);
  }

  /**
   * Dibuja un cuerpo en esta superficie: en la suya siempre; si está en una cara, también en las
   * superficies vecinas cuando está cerca del borde (así no se corta al cruzar).
   * La pared nunca presta su gente a las caras: lo que pasa detrás de la caja queda tapado.
   */
  private drawBodyOn(
    p: PlaneView,
    i: number,
    b: { id: string; plane: number; x: number; y: number; vx: number; vy: number },
    ahead: number,
    draw: (pt: Point, anim: BodyAnim) => void,
  ): void {
    const home = this.planes[b.plane];
    if (!home) return;
    const x = b.x + b.vx * ahead;
    const y = Math.min(b.y + b.vy * ahead, home.def.h);
    const anim = this.anim(b.id, x, b.plane);
    if (i === b.plane) {
      draw({ x, y }, anim);
      return;
    }
    if (b.plane === 0) return;
    const feet = applyHomography(home.toProj, { x, y });
    const head = applyHomography(home.toProj, { x, y: y - BH });
    if (!nearQuad(p.quad, feet, 90) && !nearQuad(p.quad, head, 90)) return;
    const pt = applyHomography(p.fromProj, feet);
    draw(pt, anim);
  }

  private anim(id: string, x: number, plane: number): BodyAnim {
    let a = this.anims.get(id);
    if (!a) {
      a = { phase: 0, lastX: x, lastPlane: plane, strikeAt: -1, lastWindup: -1 };
      this.anims.set(id, a);
    }
    if (a.lastPlane === plane) a.phase += Math.abs(x - a.lastX) / 26;
    a.lastX = x;
    a.lastPlane = plane;
    return a;
  }

  private drawHero(ctx: CanvasRenderingContext2D, h: TrazoHeroView, pt: Point, t: number, anim: BodyAnim): void {
    if (h.inv && Math.floor(t * 12) % 2 === 0) return; // parpadea al volver
    const color = this.colors.get(h.id) ?? '#F2F2F2';
    drawStick(ctx, {
      x: pt.x,
      y: pt.y,
      s: 1,
      face: h.face,
      phase: anim.phase,
      speed: Math.min(1, Math.abs(h.vx) / 380),
      ground: h.ground,
      vy: h.vy,
      color,
      hollow: false,
      horns: false,
      scarf: true,
      weapon: h.weapon,
      atk: h.atk,
      combo: h.combo,
      windup: -1,
      t,
    });
    // Nombre corto encima, para saber quién es quién.
    ctx.font = '600 15px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.85;
    ctx.fillText(h.name.slice(0, 12), pt.x, pt.y - BH - 22);
    ctx.globalAlpha = 1;
  }

  private drawFoe(ctx: CanvasRenderingContext2D, f: TrazoFoeView, pt: Point, t: number, anim: BodyAnim): void {
    // Soltó el golpe: la preparación pasa de casi completa a nada.
    if (anim.lastWindup > 0.6 && f.windup < 0) anim.strikeAt = t;
    anim.lastWindup = f.windup;
    const striking = anim.strikeAt >= 0 && t - anim.strikeAt < 0.25;
    const weapon: TrazoWeapon = f.kind === 'arquera' ? 'arco' : f.kind === 'bruto' ? 'maza' : 'espada';
    ctx.globalAlpha = 0.25 + 0.75 * f.spawn;
    drawStick(ctx, {
      x: pt.x,
      y: pt.y,
      s: f.scale,
      face: f.face,
      phase: anim.phase,
      speed: Math.min(1, Math.abs(f.vx) / 200),
      ground: f.ground,
      vy: f.vy,
      color: FOE_COLOR,
      hollow: true,
      horns: true,
      scarf: false,
      weapon,
      atk: striking ? (t - anim.strikeAt) * (ATTACK[weapon].hitTo / 0.12) : -1,
      combo: 0,
      windup: f.windup,
      t,
    });
    ctx.globalAlpha = 1;
    // Aparece "trazándose": una línea que barre el cuerpo de arriba abajo.
    if (f.spawn < 1) {
      const yy = pt.y - BH * f.scale * (1 - f.spawn);
      ctx.strokeStyle = '#F2F2F2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pt.x - 30 * f.scale, yy);
      ctx.lineTo(pt.x + 30 * f.scale, yy);
      ctx.stroke();
    }
    // Vida del bruto.
    if (f.kind === 'bruto' && f.spawn >= 1) {
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i < f.hp ? FOE_COLOR : 'rgba(255,176,32,0.2)';
        ctx.fillRect(pt.x - 26 + i * 14, pt.y - BH * f.scale - 26, 10, 5);
      }
    }
  }

  private drawArrows(p: PlaneView, i: number, frame: TrazoFrame, ahead: number): void {
    const ctx = p.ctx;
    for (const a of frame.arrows) {
      if (a.plane !== i) continue;
      const x = a.x + a.vx * ahead;
      const y = a.y + a.vy * ahead;
      const ang = Math.atan2(a.vy, a.vx);
      const color = a.foe ? FOE_COLOR : (this.colors.get(frame.heroes[0]?.id ?? '') ?? '#F2F2F2');
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(ang) * 34, y - Math.sin(ang) * 34);
      ctx.lineTo(x, y);
      ctx.stroke();
      // Estela corta detrás de la flecha.
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(ang) * 70, y - Math.sin(ang) * 70);
      ctx.lineTo(x - Math.cos(ang) * 20, y - Math.sin(ang) * 20);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  private drawDrops(p: PlaneView, i: number, frame: TrazoFrame, t: number): void {
    const ctx = p.ctx;
    for (const d of frame.drops) {
      if (d.plane !== i) continue;
      const bob = Math.sin(t * 3 + d.id) * 4;
      ctx.save();
      ctx.translate(d.x, d.y - 26 + bob);
      ctx.rotate(-0.6);
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 4 + d.id);
      ctx.fillStyle = '#F2F2F2';
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      drawWeapon(ctx, d.weapon, 0, 0, -Math.PI / 2, 1, '#F2F2F2', false, 0);
      ctx.restore();
      ctx.font = '600 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#F2F2F2';
      ctx.fillText(WEAPON_NAME[d.weapon], d.x, d.y + 2 + 14);
    }
  }

  private stepParticles(now: number): void {
    const dt = 1 / 60;
    this.pieces = this.pieces.filter((pc) => {
      const plane = this.planes[pc.plane];
      if (!plane || now - pc.born > 1800) return false;
      pc.vy += 2000 * dt;
      pc.x += pc.vx * dt;
      pc.y += pc.vy * dt;
      pc.a += pc.va * dt;
      if (pc.y > plane.def.h - 3) {
        pc.y = plane.def.h - 3;
        pc.vy *= -0.35;
        pc.vx *= 0.7;
        pc.va *= 0.6;
      }
      return true;
    });
    this.sparks = this.sparks.filter((s) => {
      if (now - s.born > 320) return false;
      s.vy += 900 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      return true;
    });
    this.rings = this.rings.filter((r) => now - r.born < 320);
  }

  private drawParticles(p: PlaneView, i: number, now: number): void {
    const ctx = p.ctx;
    for (const pc of this.pieces) {
      if (pc.plane !== i) continue;
      const life = 1 - (now - pc.born) / 1800;
      ctx.globalAlpha = Math.max(0, Math.min(1, life * 1.6));
      if (pc.head) {
        ctx.beginPath();
        ctx.arc(pc.x, pc.y, pc.len, 0, Math.PI * 2);
        strokeBody(ctx, pc.color, pc.hollow, 1);
        if (!pc.hollow) {
          ctx.fillStyle = pc.color;
          ctx.fill();
        }
      } else {
        const dx = (Math.cos(pc.a) * pc.len) / 2;
        const dy = (Math.sin(pc.a) * pc.len) / 2;
        ctx.beginPath();
        ctx.moveTo(pc.x - dx, pc.y - dy);
        ctx.lineTo(pc.x + dx, pc.y + dy);
        strokeBody(ctx, pc.color, pc.hollow, 1);
      }
    }
    for (const s of this.sparks) {
      if (s.plane !== i) continue;
      ctx.globalAlpha = 1 - (now - s.born) / 320;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /** Marcador y carteles: en la pared, deformados con ella. */
  private drawHud(p: PlaneView, frame: TrazoFrame, now: number): void {
    const ctx = p.ctx;
    const W = p.def.w;
    const H = p.def.h;
    const k = Math.min(W / 1920, H / 1080) || 1;
    ctx.save();
    ctx.scale(k, k);
    const w = W / k;
    const h = H / k;
    // Héroes arriba a la izquierda: nombre, vidas, arma y puntos.
    frame.heroes.forEach((hero, i) => {
      const color = this.colors.get(hero.id) ?? '#F2F2F2';
      const x = 70 + i * 330;
      const y = 70;
      ctx.globalAlpha = hero.alive || hero.lives > 0 ? 1 : 0.4;
      ctx.fillStyle = color;
      ctx.font = '700 26px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(hero.name.slice(0, 12), x, y);
      for (let l = 0; l < hero.lives; l++) {
        ctx.beginPath();
        const cx = x + 10 + l * 24;
        const cy = y + 26;
        ctx.moveTo(cx, cy - 8);
        ctx.lineTo(cx + 8, cy);
        ctx.lineTo(cx, cy + 8);
        ctx.lineTo(cx - 8, cy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.font = '500 20px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#F2F2F2';
      ctx.fillText(`${WEAPON_NAME[hero.weapon]} · ${hero.score}`, x, y + 68);
      ctx.globalAlpha = 1;
    });
    // Oleada arriba a la derecha.
    if (frame.wave > 0) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#F2F2F2';
      ctx.font = '700 26px "IBM Plex Mono", monospace';
      ctx.fillText(`OLEADA ${frame.wave}/${frame.waves}`, w - 70, 70);
      ctx.fillStyle = FOE_COLOR;
      ctx.font = '500 20px "IBM Plex Mono", monospace';
      ctx.fillText(`${frame.foes.length} ${frame.foes.length === 1 ? 'sombra' : 'sombras'}`, w - 70, 100);
    }
    // Carteles grandes.
    ctx.textAlign = 'center';
    if (frame.phase === 'intro') {
      title(ctx, 'TRAZO', w / 2, h * 0.24, 150, '#F2F2F2');
      line(ctx, 'Camina por las paredes. Que no te toquen las sombras.', w / 2, h * 0.24 + 80, 32);
      line(ctx, '← →  caminar    ↑  saltar    ↓  bajar    A  atacar', w / 2, h * 0.24 + 140, 30, '#F2F2F2');
    } else if (frame.phase === 'rest') {
      const left = Math.max(0, Math.ceil(4 - frame.phaseTime));
      title(ctx, `OLEADA ${frame.wave + 1}`, w / 2, h * 0.26, 110, '#F2F2F2');
      line(ctx, `en ${left}`, w / 2, h * 0.26 + 70, 34);
    } else if (frame.phase === 'won' || frame.phase === 'lost') {
      title(ctx, frame.phase === 'won' ? '¡GANARON!' : 'CAYERON', w / 2, h * 0.2, 120, frame.phase === 'won' ? '#00FF85' : '#FF2D55');
      line(ctx, frame.phase === 'won' ? `Aguantaron las ${frame.waves} oleadas` : `Llegaron a la oleada ${frame.wave}`, w / 2, h * 0.2 + 70, 32);
      [...frame.heroes]
        .sort((a, b) => b.score - a.score)
        .forEach((hero, i) => {
          ctx.fillStyle = this.colors.get(hero.id) ?? '#F2F2F2';
          ctx.font = '700 34px "IBM Plex Mono", monospace';
          ctx.fillText(`${i + 1}. ${hero.name.slice(0, 14)}   ${hero.score} pts · ${hero.kills} sombras`, w / 2, h * 0.2 + 150 + i * 52);
        });
    }
    if (this.banner && frame.phase === 'wave') {
      const age = (now - this.banner.born) / 1000;
      if (age < 1.6) {
        ctx.globalAlpha = Math.min(1, 1.6 - age, age * 6);
        title(ctx, this.banner.text, w / 2, h * 0.26, 110, '#F2F2F2');
        line(ctx, this.banner.sub, w / 2, h * 0.26 + 70, 32);
        ctx.globalAlpha = 1;
      }
    }
    if (frame.paused) title(ctx, 'PAUSA', w / 2, h * 0.5, 120, '#F2F2F2');
    ctx.restore();
  }

  /** Destellos de paso entre superficies, en la imagen del proyector (sin deformar). */
  private drawOverlay(now: number): void {
    const ctx = this.octx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.overlay.width, this.overlay.height);
    if (!this.rings.length) return;
    const proj = this.frame?.proj ?? { w: 1920, h: 1080 };
    const sx = this.overlay.width / proj.w;
    const sy = this.overlay.height / proj.h;
    for (const r of this.rings) {
      const k = (now - r.born) / 320;
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 4 * sx;
      ctx.beginPath();
      ctx.ellipse(r.at.x * sx, (r.at.y - BH * 0.5) * sy, (12 + 50 * k) * sx, (20 + 70 * k) * sy, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

// ─── Ayudas de dibujo ────────────────────────────────────────────────────────

function teamColor(color: keyof typeof TEAM_COLOR_VAR): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(TEAM_COLOR_VAR[color]).trim();
  return v || '#F2F2F2';
}

function nearQuad(q: Quad, p: Point, margin: number): boolean {
  for (let i = 0; i < 4; i++) {
    const a = q[i]!;
    const b = q[(i + 1) % 4]!;
    const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    if (cross / len < -margin) return false;
  }
  return true;
}

/** Fondo fijo de una superficie: negro, rejilla de puntos tenue, contorno, piso y plataformas. */
function drawDeco(p: PlaneView, wall: boolean): void {
  const { def, res } = p;
  const c = p.deco;
  c.width = p.canvas.width;
  c.height = p.canvas.height;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.setTransform(res, 0, 0, res, 0, 0);
  ctx.fillStyle = 'rgba(242,242,242,0.13)';
  const step = 48;
  for (let x = step / 2; x < def.w; x += step) {
    for (let y = step / 2; y < def.h; y += step) {
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.lineCap = 'round';
  ctx.strokeStyle = wall ? 'rgba(242,242,242,0.18)' : 'rgba(242,242,242,0.45)';
  ctx.lineWidth = wall ? 2 : 3;
  ctx.strokeRect(1.5, 1.5, def.w - 3, def.h - 3);
  // Piso: una línea firme con brillo.
  for (const [width, alpha] of [
    [12, 0.12],
    [4, 0.85],
  ] as const) {
    ctx.strokeStyle = `rgba(242,242,242,${alpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(0, def.h - 2);
    ctx.lineTo(def.w, def.h - 2);
    ctx.stroke();
  }
  for (let i = 0; i + 3 < def.ledges.length; i += 4) {
    const [x1, y1, x2, y2] = def.ledges.slice(i, i + 4) as [number, number, number, number];
    for (const [width, alpha] of [
      [12, 0.12],
      [4, 0.8],
    ] as const) {
      ctx.strokeStyle = `rgba(242,242,242,${alpha})`;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }
}

function strokeBody(ctx: CanvasRenderingContext2D, color: string, hollow: boolean, s: number): void {
  // Brillo suave detrás, trazo encima; las sombras son huecas (núcleo negro).
  ctx.strokeStyle = color;
  ctx.globalCompositeOperation = 'source-over';
  const a = ctx.globalAlpha;
  ctx.globalAlpha = a * 0.22;
  ctx.lineWidth = 15 * s;
  ctx.stroke();
  ctx.globalAlpha = a;
  ctx.lineWidth = (hollow ? 8 : 6.5) * s;
  ctx.stroke();
  if (hollow) {
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3 * s;
    ctx.stroke();
  }
}

interface StickOpts {
  x: number;
  y: number;
  s: number;
  face: 1 | -1;
  phase: number;
  speed: number;
  ground: boolean;
  vy: number;
  color: string;
  hollow: boolean;
  horns: boolean;
  scarf: boolean;
  weapon: TrazoWeapon;
  /** Segundos desde el ataque (-1 = no ataca). */
  atk: number;
  combo: number;
  /** Preparando el golpe (0–1), o -1. */
  windup: number;
  t: number;
}

/** Punto a `len` desde `p` en el ángulo `a` (0 = adelante, π/2 = abajo), mirando a `face`. */
function limb(p: Point, a: number, len: number, face: number): Point {
  return { x: p.x + Math.cos(a) * len * face, y: p.y + Math.sin(a) * len };
}

const ease = (k: number) => 1 - (1 - Math.max(0, Math.min(1, k))) ** 3;

/** Stickman animado por código: caminar, correr, saltar, atacar con su arma. */
function drawStick(ctx: CanvasRenderingContext2D, o: StickOpts): void {
  const { s, face } = o;
  const air = !o.ground;
  const sp = air ? 0 : o.speed;
  const bob = -Math.abs(Math.sin(o.phase)) * 4 * sp + (sp < 0.05 ? Math.sin(o.t * 2.4) * 1.2 : 0);
  const lean = 0.18 * sp + (air ? 0.06 : 0);
  const hip = { x: o.x, y: o.y - 44 * s + bob };
  const neck = limb(hip, -Math.PI / 2 + lean, 30 * s, face);
  const head = limb(neck, -Math.PI / 2 + lean * 1.2, 15 * s, face);

  // Piernas.
  const legs: [number, number][] = [];
  if (air) {
    const up = o.vy < 0;
    legs.push([Math.PI / 2 - (up ? 0.9 : 0.5), up ? 1.5 : 0.7], [Math.PI / 2 + 0.35, up ? 0.9 : 0.4]);
  } else {
    for (const off of [0, Math.PI]) {
      const A = 0.62 * Math.sin(o.phase + off) * sp;
      const k = 0.1 + 0.85 * Math.max(0, Math.sin(o.phase + off + Math.PI / 2)) * sp;
      legs.push([Math.PI / 2 - A, k]);
    }
  }
  const legPts = legs.map(([a, k]) => {
    const knee = limb(hip, a, 22 * s, face);
    const foot = limb(knee, a + k, 22 * s, face);
    return [knee, foot] as const;
  });

  // Brazo de atrás: se balancea al caminar.
  const backA = Math.PI / 2 + 0.7 * Math.sin(o.phase) * sp + (air ? -1.6 : 0.15);
  const backElbow = limb(neck, backA, 17 * s, face);
  const backHand = limb(backElbow, backA - 0.5, 16 * s, face);

  // Brazo del arma.
  const w = weaponPose(o);
  const elbow = limb(neck, w.upper, 17 * s, face);
  const hand = limb(elbow, w.fore, 16 * s * w.reach, face);

  ctx.beginPath();
  // Atrás primero: pierna y brazo de atrás algo más tenues.
  const a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * 0.8;
  ctx.moveTo(hip.x, hip.y);
  ctx.lineTo(legPts[1]![0].x, legPts[1]![0].y);
  ctx.lineTo(legPts[1]![1].x, legPts[1]![1].y);
  ctx.moveTo(neck.x, neck.y);
  ctx.lineTo(backElbow.x, backElbow.y);
  ctx.lineTo(backHand.x, backHand.y);
  strokeBody(ctx, o.color, o.hollow, s);
  ctx.globalAlpha = a0;

  // Bufanda (héroes): ondea hacia atrás.
  if (o.scarf) {
    const wave = Math.sin(o.t * 9 + o.phase) * 4;
    const tail1 = { x: neck.x - face * (14 + 10 * sp) * s, y: neck.y + 4 * s + wave };
    const tail2 = { x: tail1.x - face * (12 + 12 * sp) * s, y: tail1.y + 6 * s - wave };
    ctx.beginPath();
    ctx.moveTo(neck.x, neck.y + 2 * s);
    ctx.quadraticCurveTo(tail1.x, tail1.y, tail2.x, tail2.y);
    ctx.strokeStyle = o.color;
    ctx.lineWidth = 4 * s;
    ctx.globalAlpha = a0 * 0.9;
    ctx.stroke();
    ctx.globalAlpha = a0;
  }

  ctx.beginPath();
  ctx.moveTo(legPts[0]![1].x, legPts[0]![1].y);
  ctx.lineTo(legPts[0]![0].x, legPts[0]![0].y);
  ctx.lineTo(hip.x, hip.y);
  ctx.lineTo(neck.x, neck.y);
  ctx.lineTo(elbow.x, elbow.y);
  ctx.lineTo(hand.x, hand.y);
  strokeBody(ctx, o.color, o.hollow, s);

  // Cabeza.
  ctx.beginPath();
  ctx.arc(head.x, head.y, 10.5 * s, 0, Math.PI * 2);
  strokeBody(ctx, o.color, o.hollow, s * 0.8);
  if (!o.hollow) {
    ctx.fillStyle = o.color;
    ctx.fill();
  }
  if (o.horns) {
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(head.x + side * 6 * s, head.y - 8 * s);
      ctx.lineTo(head.x + side * 11 * s, head.y - 19 * s);
    }
    ctx.strokeStyle = o.color;
    ctx.lineWidth = 4 * s;
    ctx.stroke();
  }

  // Arma en la mano.
  drawWeapon(ctx, o.weapon, hand.x, hand.y, w.weaponAngle, s, o.color, o.hollow, face);
  // Corte de luz que deja el golpe.
  if (w.trail) {
    const r = (17 + 16 * w.reach + w.trail.len) * s;
    ctx.beginPath();
    const from = w.trail.from;
    const to = w.trail.to;
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const a = from + ((to - from) * i) / steps;
      const pt = limb(neck, a, r, face);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.globalAlpha = a0 * w.trail.alpha;
    ctx.strokeStyle = o.hollow ? o.color : '#F2F2F2';
    ctx.lineWidth = 6 * s;
    ctx.stroke();
    ctx.globalAlpha = a0 * w.trail.alpha * 0.3;
    ctx.lineWidth = 16 * s;
    ctx.strokeStyle = o.color;
    ctx.stroke();
    ctx.globalAlpha = a0;
  }
}

interface Pose {
  upper: number;
  fore: number;
  reach: number;
  weaponAngle: number;
  trail: { from: number; to: number; len: number; alpha: number } | null;
}

/** Postura del brazo del arma según el arma, el momento del golpe y la preparación (sombras). */
function weaponPose(o: StickOpts): Pose {
  const idleUpper = Math.PI / 2 - 0.55 + Math.sin(o.phase) * 0.25 * o.speed;
  const idle: Pose = { upper: idleUpper, fore: idleUpper - 0.9, reach: 1, weaponAngle: -1.0, trail: null };
  const spec = ATTACK[o.weapon];
  // Preparando (sombras): el arma sube despacio, se ve venir.
  if (o.windup >= 0) {
    const k = ease(o.windup);
    if (o.weapon === 'arco') return { upper: 0, fore: 0, reach: 1, weaponAngle: 0, trail: null };
    const up = -2.1 * k + idleUpper * (1 - k);
    return { upper: up, fore: up - 0.3, reach: 1, weaponAngle: up - 0.4, trail: null };
  }
  if (o.atk < 0 || o.atk > spec.cooldown + 0.2) return idle;
  const t = o.atk;
  if (o.weapon === 'espada' || o.weapon === 'maza') {
    const slow = o.weapon === 'maza';
    const [from, to] = o.combo === 1 ? [1.0, -1.7] : o.combo === 2 ? [-2.7, 1.3] : [-2.0, 1.0];
    const windEnd = slow ? 0.2 : 0.02;
    const hitEnd = spec.hitTo;
    let a: number;
    if (t < windEnd) a = idleUpper + (from - idleUpper) * ease(t / windEnd);
    else if (t < hitEnd) a = from + (to - from) * ease((t - windEnd) / (hitEnd - windEnd));
    else a = to + (idleUpper - to) * ease((t - hitEnd) / 0.25);
    const trailOn = t >= windEnd && t < hitEnd + 0.18;
    // Solo la última parte del recorrido (un corte, no una rueda entera).
    const end = t < hitEnd ? a : to;
    const span = Math.sign(to - from) * Math.min(Math.abs(end - from), 1.5);
    const trail = trailOn
      ? { from: end - span, to: end, len: slow ? 24 : 34, alpha: t < hitEnd ? 0.85 : 0.85 * (1 - (t - hitEnd) / 0.18) }
      : null;
    return { upper: a, fore: a - 0.15, reach: 1, weaponAngle: a, trail };
  }
  if (o.weapon === 'lanza') {
    const k = t < 0.06 ? -0.4 * ease(t / 0.06) : t < spec.hitTo ? ease((t - 0.06) / (spec.hitTo - 0.06)) : 1 - ease((t - spec.hitTo) / 0.25);
    return { upper: 0.15, fore: 0.05, reach: 1 + 0.9 * k, weaponAngle: 0.02, trail: null };
  }
  // Arco: brazo adelante; el de atrás tensa (no se dibuja aparte).
  return { upper: 0, fore: 0, reach: 1, weaponAngle: 0, trail: null };
}

/** Arma dibujada con trazo, desde la mano, apuntando en `a` (mismo ángulo que las extremidades). */
function drawWeapon(ctx: CanvasRenderingContext2D, weapon: TrazoWeapon, x: number, y: number, a: number, s: number, color: string, hollow: boolean, face: number): void {
  const f = face || 1;
  const dir = { x: Math.cos(a) * f, y: Math.sin(a) };
  const at = (len: number) => ({ x: x + dir.x * len * s, y: y + dir.y * len * s });
  ctx.save();
  ctx.lineCap = 'round';
  const steel = hollow ? color : '#F2F2F2';
  if (weapon === 'espada') {
    const tip = at(46);
    const guardA = { x: x - dir.y * 8 * s, y: y + dir.x * 8 * s };
    const guardB = { x: x + dir.y * 8 * s, y: y - dir.x * 8 * s };
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(tip.x, tip.y);
    ctx.strokeStyle = steel;
    ctx.lineWidth = 4 * s;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(guardA.x, guardA.y);
    ctx.lineTo(guardB.x, guardB.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 4 * s;
    ctx.stroke();
  } else if (weapon === 'lanza') {
    const back = at(-30);
    const tip = at(70);
    ctx.beginPath();
    ctx.moveTo(back.x, back.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5 * s;
    ctx.stroke();
    const p1 = at(58);
    ctx.beginPath();
    ctx.moveTo(tip.x + dir.x * 10 * s, tip.y + dir.y * 10 * s);
    ctx.lineTo(p1.x - dir.y * 6 * s, p1.y + dir.x * 6 * s);
    ctx.lineTo(p1.x + dir.y * 6 * s, p1.y - dir.x * 6 * s);
    ctx.closePath();
    ctx.fillStyle = steel;
    ctx.fill();
  } else if (weapon === 'arco') {
    // Arco: media luna vertical abierta hacia quien lo usa, con su cuerda.
    const r = 26 * s;
    const cx = x - dir.x * 8 * s;
    const cy = y;
    const k = Math.PI / 2.4;
    ctx.beginPath();
    if (f > 0) ctx.arc(cx, cy, r, -k, k);
    else ctx.arc(cx, cy, r, Math.PI - k, Math.PI + k);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5 * s;
    ctx.stroke();
    const top = { x: cx + Math.cos(-Math.PI / 2.4) * r * f, y: cy + Math.sin(-Math.PI / 2.4) * r };
    const bot = { x: cx + Math.cos(Math.PI / 2.4) * r * f, y: cy + Math.sin(Math.PI / 2.4) * r };
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(bot.x, bot.y);
    ctx.strokeStyle = 'rgba(242,242,242,0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else {
    const head = at(34);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(head.x, head.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 4 * s;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(head.x, head.y, 9 * s, 0, Math.PI * 2);
    ctx.fillStyle = steel;
    ctx.fill();
    for (let i = 0; i < 6; i++) {
      const sa = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(head.x + Math.cos(sa) * 9 * s, head.y + Math.sin(sa) * 9 * s);
      ctx.lineTo(head.x + Math.cos(sa) * 14 * s, head.y + Math.sin(sa) * 14 * s);
      ctx.strokeStyle = steel;
      ctx.lineWidth = 3 * s;
      ctx.stroke();
    }
  }
  ctx.restore();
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

function line(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color = '#9A9A9A'): void {
  ctx.font = `500 ${size}px "IBM Plex Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
