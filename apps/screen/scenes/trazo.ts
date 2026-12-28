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
  type TrazoBiome,
  type TrazoEventView,
  type TrazoFrame,
  type TrazoHeroView,
  type TrazoFoeView,
  type TrazoPlaneView,
  type TrazoWeapon,
} from '@raster/shared';
import { gameBox } from '../input/touch-pad.ts';
import { gameTitle } from './game-title';
import { Shake, SHAKE, shakeTransform } from '@raster/brand';
import {
  createRig,
  ELBOW_B,
  ELBOW_F,
  FOOT_B,
  FOOT_F,
  HAND_B,
  HAND_F,
  HEAD,
  HIP,
  kickRig,
  KNEE_B,
  KNEE_F,
  makeCorpse,
  NECK,
  stepCorpse,
  stepRig,
  type Corpse,
  type Pt,
  type Rig,
} from './trazo-rig';
import { paintFace, paintFloor, paintLight, paintSlab, paintSplat, paintStage, paintSweep, paintTower, seeded } from './trazo-look';
import { drawObstacle } from './trazo-world';
import { BLAST_LIFE, blastSmoke, drawBlast, drawGun, drawPuff, drawShot, isGun, makeBlast, muzzleOffset, muzzlePuffs, stepPuff, type Blast, type Puff } from './trazo-fx';

const BH = 96; // alto del cuerpo (como en la lógica)
const FOE_COLOR = '#FFB020'; // --raster-amber
const WEAPON_NAME: Record<TrazoWeapon, string> = {
  espada: 'Espada',
  arco: 'Arco',
  pistola: 'Pistola',
  escopeta: 'Escopeta',
  subfusil: 'Subfusil',
  bazuca: 'Bazuca',
  granada: 'Granadas',
};
/** Lo que se dibuja en la mano: las armas de los héroes y la maza del bruto (que no se recoge). */
type Held = TrazoWeapon | 'maza';
const ATTACK: Record<Held, { hitTo: number; cooldown: number }> = {
  espada: { hitTo: 0.16, cooldown: 0.3 },
  arco: { hitTo: 0.12, cooldown: 0.65 },
  pistola: { hitTo: 0.04, cooldown: 0.26 },
  escopeta: { hitTo: 0.06, cooldown: 0.85 },
  subfusil: { hitTo: 0.03, cooldown: 0.09 },
  bazuca: { hitTo: 0.08, cooldown: 1.2 },
  granada: { hitTo: 0.16, cooldown: 0.7 },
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

/** Gota de tinta: vuela con gravedad y deja mancha donde cae. */
interface Ink {
  plane: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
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
  /** Muñeco de trapo que persigue la postura (trazo-rig.ts). */
  rig: Rig;
  /** Dónde estaban los pies al mover el muñeco (para dibujarlo en otra superficie). */
  at: Pt;
  /** Postura pedida en este cuadro y cómo se ve. */
  pose: Pt[];
  look: StickOpts | null;
  weapon: Pose | null;
  wasGround: boolean;
  lastVy: number;
}

/** Un cuerpo que cayó: muñeco sin músculos que se apaga. */
interface Fallen {
  c: Corpse;
  look: StickLook;
}

const FALLEN_LIFE = 1.7;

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
  private fallen: Fallen[] = [];
  private inks: Ink[] = [];
  private inkRand = seeded(7);
  /** Temblor de cámara (unidades del juego), se apaga solo. */
  /** Sacudida de cámara (D-095): golpes, muertes y explosiones. */
  private cam = new Shake();
  private lastPhase = '';
  /** Bioma que está pintado en la pared, y cuándo cambió (para anunciarlo en el respiro). */
  private biome: TrazoBiome = 'ciudad';
  private biomeAt = -Infinity;
  private lastDraw = 0;
  /** Quienes mueren en la foto actual (el golpe que los mata no sacude a otro). */
  private dying = new Set<string>();
  private sparks: Spark[] = [];
  /** Armas sin balas que el héroe tira: giran, caen y se apagan. */
  private tossed: { plane: number; x: number; y: number; vx: number; vy: number; a: number; va: number; weapon: TrazoWeapon; face: 1 | -1; born: number }[] = [];
  /** Textos cortos que suben sobre un héroe ("SIN BALAS", "+ ESCOPETA"). */
  private pops: { plane: number; x: number; y: number; text: string; color: string; born: number }[] = [];
  private puffs: Puff[] = [];
  private blasts: Blast[] = [];
  private fxRand = seeded(11);
  /** Cuándo soltó humo cada cohete por última vez. */
  private rocketSmoke = new Map<number, number>();
  /** Balas de la foto anterior: si una desaparece, pegó en algo y suelta chispas ahí. */
  private lastBullets = new Map<number, { plane: number; x: number; y: number; vx: number; vy: number }>();
  private rings: { at: Point; color: string; born: number }[] = [];
  private banner: { text: string; sub: string; born: number } | null = null;
  private colors = new Map<string, string>();
  private visible = false;
  private raf = 0;
  /** Para pruebas: cuántas fotos llegaron y en qué superficie está cada héroe. */
  readonly debug = { frames: 0, planes: 0, heroes: [] as { id: string; plane: number; x: number }[], foes: 0, phase: '', wave: 0, mode: '' };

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
      this.fallen = [];
      this.inks = [];
      this.cam.reset();
      this.lastPhase = '';
      this.lastDraw = 0;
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
    this.debug.mode = frame.mode ?? 'coop';
    for (const h of frame.heroes) this.colors.set(h.id, teamColor(h.look.color));
    const biome = frame.biome ?? 'ciudad';
    const newBiome = biome !== this.biome;
    if (newBiome && this.lastPhase !== '' && frame.phase === 'rest') this.biomeAt = performance.now();
    this.biome = biome;
    this.syncPlanes(frame);
    if (frame.phase === 'intro' && this.lastPhase !== 'intro' && this.lastPhase !== '') this.planes.forEach((p, i) => drawDeco(p, i === 0, biome));
    else if (newBiome && this.planes[0]) drawDeco(this.planes[0], true, biome);
    this.lastPhase = frame.phase;
    this.dying.clear();
    for (const e of frame.events) if (e.type === 'kill' || e.type === 'heroDown') this.dying.add(e.id);
    for (const e of frame.events) this.onEvent(e, frame);
    this.bulletImpacts(frame);
  }

  /** Chispas cortas ámbar donde una bala o un perdigón dejó de existir (pegó en un muro, el piso o alguien). */
  private bulletImpacts(frame: TrazoFrame): void {
    const now = performance.now();
    const seen = new Set<number>();
    for (const a of frame.arrows) {
      if (a.kind !== 'bala' && a.kind !== 'perdigon') continue;
      seen.add(a.id);
      this.lastBullets.set(a.id, { plane: a.plane, x: a.x, y: a.y, vx: a.vx, vy: a.vy });
    }
    for (const [id, b] of this.lastBullets) {
      if (seen.has(id)) continue;
      this.lastBullets.delete(id);
      if (frame.phase === 'intro') continue;
      // Rebota hacia atrás de por donde venía, abierto.
      const back = Math.atan2(-b.vy, -b.vx);
      for (let k = 0; k < 5; k++) {
        const a = back + (Math.random() - 0.5) * 1.8;
        const v = 180 + Math.random() * 260;
        this.sparks.push({ plane: b.plane, x: b.x + b.vx / 120, y: b.y + b.vy / 120, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, color: '#FFB020', born: now });
      }
      this.puffs.push({ plane: b.plane, x: b.x + b.vx / 120, y: b.y + b.vy / 120, vx: Math.cos(back) * 30, vy: -18, r: 3, grow: 16, born: now, life: 450, alpha: 0.14, dark: true });
    }
  }

  // ─── Superficies ───────────────────────────────────────────────────────────

  private syncPlanes(frame: TrazoFrame): void {
    const box = gameBox(frame.proj.w / frame.proj.h);
    // Si solo cambiaron las repisas (una explosión rompió una pintada), se redibuja esa superficie
    // y nada más: rearmar los lienzos es caro y la pared parpadearía.
    const key = JSON.stringify([frame.planes.map((p) => ({ ...p, ledges: null })), box]);
    if (key === this.planesKey && this.planes.length === frame.planes.length) {
      frame.planes.forEach((def, i) => {
        const view = this.planes[i]!;
        if (view.def.ledges.length === def.ledges.length && view.def.ledges.every((v, k) => v === def.ledges[k])) return;
        view.def = def;
        drawDeco(view, i === 0, this.biome);
      });
      return;
    }
    this.planesKey = key;
    for (const p of this.planes) p.canvas.remove();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.planes = frame.planes.map((def, i) => {
      const quadPx = [0, 1, 2, 3].map((k) => ({ x: box.x + def.quad[k * 2]! * box.w, y: box.y + def.quad[k * 2 + 1]! * box.h })) as Quad;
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
      drawDeco(view, i === 0, this.biome);
      return view;
    });
    this.overlay.width = Math.round(box.w * dpr);
    this.overlay.height = Math.round(box.h * dpr);
    Object.assign(this.overlay.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
  }

  // ─── Eventos: piezas que salen volando, chispas, destellos ────────────────

  private onEvent(e: TrazoEventView, frame: TrazoFrame): void {
    const now = performance.now();
    if (e.type === 'kill') {
      const foe = this.lastFoes.get(e.id);
      this.fall(e, () => this.burst(e.plane, e.x, e.y, e.vx, e.face, FOE_COLOR, true, foe?.scale ?? (e.kind === 'bruto' ? 1.6 : 1)));
      const big = e.kind === 'bruto';
      this.splash(e.plane, e.x, e.y - BH * 0.5, FOE_COLOR, big ? 22 : 12, big ? 1.6 : 1.1);
      this.cam.add(big ? SHAKE.huge : SHAKE.tap, Math.sign(e.vx) * 0.5, 0);
    } else if (e.type === 'heroDown') {
      this.fall(e, () => this.burst(e.plane, e.x, e.y, e.vx, e.face, this.colors.get(e.id) ?? '#F2F2F2', false, 1));
      this.splash(e.plane, e.x, e.y - BH * 0.5, this.colors.get(e.id) ?? '#F2F2F2', 16, 1.3);
      this.cam.add(SHAKE.big, Math.sign(e.vx) * 0.6, 0.3);
    } else if (e.type === 'hit') {
      this.shake(e, frame);
      this.splash(e.plane, e.x, e.y, e.foe ? FOE_COLOR : this.heroColorNear(e, frame), 9, 1);
      this.cam.add(e.foe ? SHAKE.tap * 0.7 : SHAKE.hit);
      const color = e.foe ? '#F2F2F2' : '#FF2D55';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + Math.random() * 0.4;
        const v = 260 + Math.random() * 380;
        this.sparks.push({ plane: e.plane, x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, color, born: now });
      }
    } else if (e.type === 'blast') {
      const b = makeBlast(e.plane, e.x, e.y, e.r, now, this.fxRand);
      this.blasts.push(b);
      this.puffs.push(...blastSmoke(b, this.fxRand));
      this.cam.add(SHAKE.big, 0, 0.6);
      this.scorch(e.plane, e.x, e.y, e.r);
    } else if (e.type === 'break') {
      // Un pedazo de repisa pintada se rompe: pedazos que caen (D-076).
      const n = Math.max(4, Math.min(14, Math.round((e.x2 - e.x1) / 8)));
      for (let i = 0; i < n; i++) {
        const x = e.x1 + ((i + Math.random()) / n) * (e.x2 - e.x1);
        this.sparks.push({ plane: e.plane, x, y: e.y, vx: (Math.random() - 0.5) * 160, vy: -60 - Math.random() * 140, color: '#F2F2F2', born: now });
      }
    } else if (e.type === 'crash') {
      // El escombro se parte contra el piso, o el tronco contra un muro: polvo y pedazos.
      const r = this.fxRand;
      const color = e.kind === 'tronco' ? '#7A4A1A' : '#6B6E75';
      for (let k = 0; k < 7; k++) {
        this.puffs.push({ plane: e.plane, x: e.x + (r() - 0.5) * 50, y: e.y - 8, vx: (r() - 0.5) * 160, vy: -40 - r() * 70, r: 12 + r() * 10, grow: 30, born: now, life: 700 + r() * 400, alpha: 0.35, dark: true });
      }
      for (let k = 0; k < 6; k++) {
        this.pieces.push({ plane: e.plane, x: e.x, y: e.y - 10, vx: (r() - 0.5) * 520, vy: -260 - r() * 360, a: r() * 6, va: (r() - 0.5) * 20, len: 6 + r() * 8, head: false, color, hollow: false, born: now });
      }
      this.cam.add(SHAKE.tap, 0, 0.5);
    } else if (e.type === 'swing' && isGun(e.weapon)) {
      this.gunFx(e.id, e.weapon, frame, now);
    } else if (e.type === 'transfer') {
      const color = this.colors.get(e.id) ?? FOE_COLOR;
      this.rings.push({ at: e.at, color, born: now });
    } else if (e.type === 'wave' && frame.mode === 'vs') {
      this.banner = { text: `RONDA ${e.n}`, sub: `gana el primero en ganar ${frame.vs?.target ?? 3}`, born: now };
    } else if (e.type === 'wave') {
      this.banner = { text: `OLEADA ${e.n}`, sub: e.n === frame.waves ? 'la última' : `de ${frame.waves}`, born: now };
    } else if (e.type === 'life') {
      this.banner = { text: '+1 VIDA', sub: 'por aguantar 3 oleadas', born: now };
    } else if (e.type === 'empty') {
      // Se le acabaron las balas: tira el arma (gira y se cae) y avisa encima de la cabeza.
      const h = frame.heroes.find((x) => x.id === e.id);
      if (h) {
        const hand = this.anims.get(h.id)?.rig.pts[HAND_F] ?? { x: h.x + h.face * 30, y: h.y - BH * 0.62 };
        this.tossed.push({ plane: h.plane, x: hand.x, y: hand.y, vx: -h.face * 140, vy: -420, a: h.aim ?? 0, va: -h.face * 9, weapon: e.weapon, face: h.face, born: now });
        this.pops.push({ plane: h.plane, x: h.x, y: h.y - BH - 40, text: 'SIN BALAS', color: '#FF2D55', born: now });
      }
    } else if (e.type === 'pickup') {
      const h = frame.heroes.find((x) => x.id === e.id);
      if (h) this.pops.push({ plane: h.plane, x: h.x, y: h.y - BH - 40, text: `+ ${WEAPON_NAME[e.weapon].toUpperCase()}`, color: this.colors.get(h.id) ?? '#F2F2F2', born: now });
    }
  }

  private lastFoes = new Map<string, TrazoFoeView>();

  /** La explosión deja el piso quemado (como la tinta, queda hasta la próxima partida). */
  private scorch(plane: number, x: number, y: number, r: number): void {
    const p = this.planes[plane];
    if (!p) return;
    const fy = floorAt(p.def, x, y - 4);
    if (fy - y > r * 0.6) return; // explotó en el aire: no hay piso cerca
    const ctx = p.deco.getContext('2d')!;
    ctx.save();
    ctx.setTransform(p.res, 0, 0, p.res, 0, 0);
    ctx.translate(x, fy);
    ctx.scale(1, 0.16);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.75);
    g.addColorStop(0, 'rgba(5,6,10,0.75)');
    g.addColorStop(0.6, 'rgba(5,6,10,0.4)');
    g.addColorStop(1, 'rgba(5,6,10,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** Al disparar: humo en la boca del arma y, si es pistola o subfusil, la vaina que sale volando. */
  private gunFx(id: string, weapon: TrazoWeapon, frame: TrazoFrame, now: number): void {
    const h = frame.heroes.find((x) => x.id === id);
    const anim = this.anims.get(id);
    if (!h) return;
    const hand = anim?.rig.pts[HAND_F] ?? { x: h.x + h.face * 30, y: h.y - BH * 0.62 };
    const a = h.aim ?? 0;
    const dx = Math.cos(a) * h.face;
    const dy = Math.sin(a);
    const m = muzzleOffset(weapon);
    // A lo largo del cañón y un poco hacia arriba (el cañón va por encima de la mano).
    const mx = hand.x + dx * m.along + Math.sin(a) * h.face * m.up;
    const my = hand.y + dy * m.along - Math.cos(a) * m.up;
    if (weapon !== 'granada') this.puffs.push(...muzzlePuffs(h.plane, mx, my, dx, dy, weapon === 'escopeta' || weapon === 'bazuca', now, this.fxRand));
    if (weapon === 'pistola' || weapon === 'subfusil' || weapon === 'escopeta') {
      const r = this.fxRand;
      this.pieces.push({
        plane: h.plane,
        x: hand.x + dx * 8,
        y: hand.y + dy * 8 - 4,
        vx: -h.face * (90 + r() * 120),
        vy: -260 - r() * 160,
        a: r() * 6,
        va: (r() - 0.5) * 30,
        len: weapon === 'escopeta' ? 8 : 5,
        head: false,
        color: weapon === 'escopeta' ? '#FF2D55' : '#FFB020',
        hollow: false,
        born: now,
      });
    }
  }

  /** Color del héroe más cercano a un golpe (la tinta es de quien lo recibe). */
  private heroColorNear(e: { plane: number; x: number }, frame: TrazoFrame): string {
    let best = '#F2F2F2';
    let near = Infinity;
    for (const h of frame.heroes) {
      if (h.plane !== e.plane) continue;
      const d = Math.abs(h.x - e.x);
      if (d < near) {
        near = d;
        best = this.colors.get(h.id) ?? best;
      }
    }
    return best;
  }

  /** Salpicadura: gotas de tinta que salen del golpe y se pegan donde caen. */
  private splash(plane: number, x: number, y: number, color: string, n: number, power: number): void {
    const now = performance.now();
    const r = this.inkRand;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (r() - 0.5) * 2.6;
      const v = (180 + r() * 420) * power;
      this.inks.push({ plane, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color, size: (5 + r() * 9) * Math.min(power, 1.4), born: now });
    }
    if (this.inks.length > 240) this.inks.splice(0, this.inks.length - 240);
  }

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
    const dt = this.lastDraw ? Math.min((now - this.lastDraw) / 1000, 1 / 20) : 0;
    this.lastDraw = now;
    for (const f of frame.foes) this.lastFoes.set(f.id, f);
    if (this.lastFoes.size > 64) for (const id of [...this.lastFoes.keys()].slice(0, 32)) this.lastFoes.delete(id);
    this.stepParticles(now);
    this.stepBodies(frame, ahead, t, frame.paused ? 0 : dt);

    const off = this.cam.offset(t);
    const moving = off.zoom !== 1 || off.x !== 0 || off.y !== 0;
    this.planes.forEach((p, i) => {
      const ctx = p.ctx;
      const cw = p.canvas.width;
      const ch = p.canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (moving) {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, cw, ch);
      }
      ctx.setTransform(...shakeTransform(off, cw, ch, 1, p.res));
      ctx.drawImage(p.deco, 0, 0);
      ctx.setTransform(...shakeTransform(off, cw, ch, p.res, p.res));
      if (i === 0) paintSweep(ctx, p.def.w, p.def.h, t);
      for (const h of frame.heroes) {
        const a = this.anims.get(h.id);
        if (!h.alive || h.plane !== i || !a?.look) continue;
        paintLight(ctx, a.at.x, a.at.y - BH * 0.5, a.look.color, 200);
      }
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      this.drawDrops(p, i, frame, t);
      for (const o of frame.obstacles ?? []) {
        if (o.plane !== i) continue;
        const x = o.x + o.vx * (o.warn >= 1 ? ahead : 0);
        drawObstacle(ctx, { ...o, x }, floorAt(p.def, o.x, o.warn < 1 ? 0 : o.y + o.r), t);
      }
      this.drawArrows(p, i, frame, ahead);
      this.drawFallen(ctx, i);
      for (const f of frame.foes) this.drawBodyOn(p, i, f, (pt, at) => this.drawFoe(ctx, f, pt, at));
      for (const h of frame.heroes) {
        if (!h.alive) continue;
        this.drawBodyOn(p, i, h, (pt, at) => this.drawHero(ctx, h, pt, t, at));
      }
      this.drawParticles(p, i, now);
      if (i === 0) this.drawHud(p, frame, now);
    });
    this.drawOverlay(now);
  }

  // ─── Muñecos de trapo ──────────────────────────────────────────────────────

  /** Una vez por cuadro: cada cuerpo calcula su postura y su muñeco la persigue. */
  private stepBodies(frame: TrazoFrame, ahead: number, t: number, dt: number): void {
    const seen = new Set<string>();
    for (const f of frame.foes) {
      seen.add(f.id);
      const anim = this.prepare(f, ahead);
      if (!anim) continue;
      this.stepBody(f, anim, this.foeLook(f, anim, t), dt);
    }
    for (const h of frame.heroes) {
      if (!h.alive) continue;
      seen.add(h.id);
      const anim = this.prepare(h, ahead);
      if (!anim) continue;
      this.stepBody(h, anim, this.heroLook(h, anim, t), dt);
    }
    for (const id of this.anims.keys()) if (!seen.has(id)) this.anims.delete(id);
    this.fallen = this.fallen.filter((fl) => {
      const plane = this.planes[fl.c.plane];
      if (!plane || fl.c.age > FALLEN_LIFE) return false;
      stepCorpse(fl.c, dt, (x, y) => floorAt(plane.def, x, y));
      return true;
    });
  }

  /** Posición (adelantada) del cuerpo y su ciclo de pasos. */
  private prepare(b: TrazoHeroView | TrazoFoeView, ahead: number): BodyAnim | null {
    const home = this.planes[b.plane];
    if (!home) return null;
    const x = b.x + b.vx * ahead;
    const y = Math.min(b.y + b.vy * ahead, home.def.h);
    const anim = this.anim(b.id, x, b.plane);
    anim.at = { x, y };
    return anim;
  }

  private heroLook(h: TrazoHeroView, anim: BodyAnim, t: number): StickOpts {
    return {
      x: anim.at.x,
      y: anim.at.y,
      s: 1,
      face: h.face,
      phase: anim.phase,
      speed: Math.min(1, Math.abs(h.vx) / 380),
      ground: h.ground,
      vx: h.vx,
      vy: h.vy,
      color: this.colors.get(h.id) ?? '#F2F2F2',
      hollow: false,
      horns: false,
      scarf: true,
      weapon: h.weapon,
      atk: h.atk,
      combo: h.combo,
      windup: -1,
      aim: h.aim ?? 0,
      t,
    };
  }

  private foeLook(f: TrazoFoeView, anim: BodyAnim, t: number): StickOpts {
    // Soltó el golpe: la preparación pasa de casi completa a nada.
    if (anim.lastWindup > 0.6 && f.windup < 0) anim.strikeAt = t;
    anim.lastWindup = f.windup;
    const striking = anim.strikeAt >= 0 && t - anim.strikeAt < 0.25;
    const weapon: Held = f.kind === 'arquera' ? 'arco' : f.kind === 'bruto' ? 'maza' : 'espada';
    const extra = f.kind === 'saltarina' ? 'claws' : f.kind === 'voladora' ? 'wings' : null;
    return {
      ...(extra ? { extra } : {}),
      x: anim.at.x,
      y: anim.at.y,
      s: f.scale,
      face: f.face,
      phase: anim.phase,
      speed: Math.min(1, Math.abs(f.vx) / 200),
      ground: f.ground,
      vx: f.vx,
      vy: f.vy,
      color: FOE_COLOR,
      hollow: true,
      horns: true,
      scarf: false,
      weapon,
      atk: striking ? (t - anim.strikeAt) * (ATTACK[weapon].hitTo / 0.12) : -1,
      combo: 0,
      windup: f.windup,
      aim: 0,
      t,
    };
  }

  private stepBody(b: TrazoHeroView | TrazoFoeView, anim: BodyAnim, look: StickOpts, dt: number): void {
    const { pts, w } = stickPose(look);
    anim.pose = pts;
    anim.look = look;
    anim.weapon = w;
    const striking = look.windup >= 0 || (look.atk >= 0 && look.atk < ATTACK[look.weapon].cooldown);
    // Al caer, la cabeza y los brazos siguen bajando un instante: el cuerpo amortigua.
    if (b.ground && !anim.wasGround && anim.lastVy > 300) {
      const k = Math.min(anim.lastVy, 1400) * 0.32;
      kickRig(anim.rig, [HEAD, NECK], 0, k);
      kickRig(anim.rig, [ELBOW_B, HAND_B, ELBOW_F, HAND_F], 0, k * 0.8);
    }
    anim.wasGround = b.ground;
    anim.lastVy = b.vy;
    stepRig(anim.rig, pts, b.plane, dt, { striking, floor: b.ground ? anim.at.y : null });
  }

  /**
   * Un golpe sacude al que lo recibe: la cabeza y los brazos salen para atrás y el cuerpo se
   * tambalea hasta recuperar la postura.
   */
  private shake(e: Extract<TrazoEventView, { type: 'hit' }>, frame: TrazoFrame): void {
    const victims: (TrazoHeroView | TrazoFoeView)[] = e.foe ? frame.foes : frame.heroes;
    let best: BodyAnim | null = null;
    let bestD = 140;
    for (const v of victims) {
      const a = this.anims.get(v.id);
      if (!a || this.dying.has(v.id) || a.rig.plane !== e.plane) continue;
      const d = Math.hypot(a.at.x - e.x, a.at.y - BH * 0.55 - e.y);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    // Para un enemigo, el golpe viene del héroe más cercano; si no se sabe, de donde mira.
    let dir: number = best?.look?.face ? -best.look.face : 1;
    if (best && e.foe) {
      let near = Infinity;
      for (const h of frame.heroes) {
        if (!h.alive || h.plane !== e.plane) continue;
        const d = Math.abs(h.x - best.at.x);
        if (d < near) {
          near = d;
          dir = best.at.x >= h.x ? 1 : -1;
        }
      }
    }
    if (!best) return;
    kickRig(best.rig, [HEAD], dir * 620, -260);
    kickRig(best.rig, [NECK], dir * 420, -120);
    kickRig(best.rig, [ELBOW_B, HAND_B, ELBOW_F, HAND_F], dir * 300, -420);
    kickRig(best.rig, [KNEE_B, KNEE_F], -dir * 160, 0);
  }

  /** Al morir: el muñeco pierde los músculos y sale despedido. Si no había muñeco, se desarma. */
  private fall(e: Extract<TrazoEventView, { type: 'kill' | 'heroDown' }>, fallback: () => void): void {
    const anim = this.anims.get(e.id);
    if (!anim?.rig.ready || !anim.look) {
      fallback();
      return;
    }
    const dir = e.vx !== 0 ? Math.sign(e.vx) : -e.face;
    const heavy = e.type === 'kill' && e.kind === 'bruto';
    const c = makeCorpse(anim.rig, dir * (heavy ? 260 : 420) + e.vx * 0.3, heavy ? -380 : -560, 0.9);
    const { look } = anim;
    this.fallen.push({
      c,
      look: { s: look.s, face: look.face, phase: 0, speed: 0, color: look.color, hollow: look.hollow, horns: look.horns, scarf: look.scarf, weapon: look.weapon, t: look.t, ...(look.extra ? { extra: look.extra } : {}) },
    });
    if (this.fallen.length > 24) this.fallen.shift();
    this.anims.delete(e.id);
  }

  private drawFallen(ctx: CanvasRenderingContext2D, i: number): void {
    const a0 = ctx.globalAlpha;
    for (const fl of this.fallen) {
      if (fl.c.plane !== i) continue;
      // Se apaga al final, titilando como un trazo que se corta.
      const left = FALLEN_LIFE - fl.c.age;
      let alpha = Math.min(1, left / 0.6);
      if (left < 0.6 && Math.floor(fl.c.age * 20) % 3 === 0) alpha *= 0.4;
      ctx.globalAlpha = a0 * Math.max(0, alpha);
      renderStick(ctx, fl.c.pts, { ...fl.look, t: fl.look.t + fl.c.age }, { angle: limpWeaponAngle(fl.c.pts, fl.look.face), trail: null, reach: 1 });
    }
    ctx.globalAlpha = a0;
  }

  /**
   * Dibuja un cuerpo en esta superficie: en la suya siempre; si está en una cara, también en las
   * superficies vecinas cuando está cerca del borde (así no se corta al cruzar).
   * La pared nunca presta su gente a las caras: lo que pasa detrás de la caja queda tapado.
   */
  private drawBodyOn(p: PlaneView, i: number, b: { id: string; plane: number }, draw: (pt: Point, anim: BodyAnim) => void): void {
    const home = this.planes[b.plane];
    const anim = this.anims.get(b.id);
    if (!home || !anim?.look) return;
    const { x, y } = anim.at;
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
      a = {
        phase: 0,
        lastX: x,
        lastPlane: plane,
        strikeAt: -1,
        lastWindup: -1,
        rig: createRig(),
        at: { x, y: 0 },
        pose: [],
        look: null,
        weapon: null,
        wasGround: true,
        lastVy: 0,
      };
      this.anims.set(id, a);
    }
    if (a.lastPlane === plane) a.phase += Math.abs(x - a.lastX) / 26;
    a.lastX = x;
    a.lastPlane = plane;
    return a;
  }

  /** El muñeco, corrido a donde toca dibujarlo en esta superficie. */
  private drawRig(ctx: CanvasRenderingContext2D, pt: Point, anim: BodyAnim): void {
    const look = anim.look!;
    const w = anim.weapon!;
    const dx = pt.x - anim.at.x;
    const dy = pt.y - anim.at.y;
    const P = dx || dy ? anim.rig.pts.map((q) => ({ x: q.x + dx, y: q.y + dy })) : anim.rig.pts;
    const angle = weaponAngleFor(anim.rig.pts, anim.pose, w.weaponAngle, look.face);
    renderStick(ctx, P, look, { angle, trail: w.trail, reach: w.reach });
  }

  private drawHero(ctx: CanvasRenderingContext2D, h: TrazoHeroView, pt: Point, t: number, anim: BodyAnim): void {
    if (h.inv && Math.floor(t * 12) % 2 === 0) return; // parpadea al volver
    const color = anim.look!.color;
    this.drawRig(ctx, pt, anim);
    // Nombre corto encima, para saber quién es quién.
    ctx.font = '600 15px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.85;
    ctx.fillText(h.name.slice(0, 12), pt.x, pt.y - BH - 22);
    ctx.globalAlpha = 1;
    if (h.ammo > 0) drawAmmo(ctx, pt.x, pt.y - BH - 44, h.ammo, h.ammoMax ?? h.ammo, t, false);
  }

  private drawFoe(ctx: CanvasRenderingContext2D, f: TrazoFoeView, pt: Point, anim: BodyAnim): void {
    ctx.globalAlpha = 0.25 + 0.75 * f.spawn;
    this.drawRig(ctx, pt, anim);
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
    // Vida de los que aguantan más de un golpe: el bruto y, desde la fundición, todos (D-098).
    const max = f.maxHp ?? (f.kind === 'bruto' ? 4 : 1);
    if (max > 1 && f.spawn >= 1) {
      const left = pt.x - (max * 14 - 4) / 2;
      for (let i = 0; i < max; i++) {
        ctx.fillStyle = i < f.hp ? FOE_COLOR : 'rgba(255,176,32,0.2)';
        ctx.fillRect(left + i * 14, pt.y - BH * f.scale - 26, 10, 5);
      }
    }
  }

  private drawArrows(p: PlaneView, i: number, frame: TrazoFrame, ahead: number): void {
    const ctx = p.ctx;
    const now = performance.now();
    for (const a of frame.arrows) {
      if (a.plane !== i) continue;
      const x = a.x + a.vx * ahead;
      const y = a.y + a.vy * ahead;
      const color = a.foe ? FOE_COLOR : (this.colors.get(a.by) ?? '#F2F2F2');
      drawShot(ctx, a.kind ?? 'flecha', x, y, a.vx, a.vy, color, now / 1000 + a.id);
      // El cohete deja un rastro de humo.
      if (a.kind === 'cohete' && now - (this.rocketSmoke.get(a.id) ?? 0) > 35) {
        this.rocketSmoke.set(a.id, now);
        const sp = Math.hypot(a.vx, a.vy) || 1;
        this.puffs.push({ plane: i, x: x - (a.vx / sp) * 18, y: y - (a.vy / sp) * 18, vx: (Math.random() - 0.5) * 30, vy: -20, r: 5, grow: 22, born: now, life: 700, alpha: 0.09 });
      }
    }
    if (this.rocketSmoke.size > 40) for (const id of [...this.rocketSmoke.keys()].slice(0, 20)) this.rocketSmoke.delete(id);
  }

  private drawDrops(p: PlaneView, i: number, frame: TrazoFrame, t: number): void {
    const ctx = p.ctx;
    for (const d of frame.drops) {
      if (d.plane !== i) continue;
      const bob = Math.sin(t * 3 + d.id) * 4;
      ctx.save();
      ctx.translate(d.x, d.y - 26 + bob);
      const gun = isGun(d.weapon);
      if (!gun) ctx.rotate(-0.6);
      // Los últimos segundos parpadea (suave) antes de desaparecer; el anillo dice cuánto le queda.
      const left = d.left ?? 10;
      const fading = left < 3;
      const blink = fading ? 0.45 + 0.55 * (0.5 + 0.5 * Math.cos(t * (5 + (3 - left) * 2))) : 1;
      ctx.globalAlpha = ((gun ? 0.12 : 0.25) + 0.1 * Math.sin(t * 4 + d.id)) * blink;
      ctx.fillStyle = '#F2F2F2';
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.6 * blink;
      ctx.strokeStyle = fading ? '#FF2D55' : '#F2F2F2';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 31, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, left / 10));
      ctx.stroke();
      ctx.globalAlpha = blink;
      if (gun) {
        // Las armas de fuego quedan acostadas, centradas en el brillo (la bazuca, más chica).
        const big = d.weapon === 'bazuca' || d.weapon === 'escopeta';
        const k = big ? 0.62 : 0.9;
        drawGun(ctx, d.weapon, -muzzleOffset(d.weapon).along * 0.4 * k, 6 * k, 0, k, '#F2F2F2', 1);
      } else drawWeapon(ctx, d.weapon, 0, 0, -Math.PI / 2, 1, '#F2F2F2', false, 0);
      ctx.restore();
      ctx.globalAlpha = blink;
      ctx.font = '600 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#F2F2F2';
      ctx.fillText(WEAPON_NAME[d.weapon], d.x, d.y + 2 + 14);
      ctx.globalAlpha = 1;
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
    this.tossed = this.tossed.filter((g) => {
      const plane = this.planes[g.plane];
      if (!plane || now - g.born > 1400) return false;
      g.vy += 1800 * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.a += g.va * dt;
      const floor = floorAt(plane.def, g.x, g.y - 6);
      if (g.y > floor - 4) {
        g.y = floor - 4;
        g.vy *= -0.3;
        g.vx *= 0.6;
        g.va *= 0.5;
      }
      return true;
    });
    this.pops = this.pops.filter((pp) => now - pp.born < 1400);
    this.sparks = this.sparks.filter((s) => {
      if (now - s.born > 320) return false;
      s.vy += 900 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      return true;
    });
    this.rings = this.rings.filter((r) => now - r.born < 320);
    this.puffs = this.puffs.filter((pf) => stepPuff(pf, now, dt));
    if (this.puffs.length > 160) this.puffs.splice(0, this.puffs.length - 160);
    this.blasts = this.blasts.filter((b) => now - b.born < BLAST_LIFE);
    this.inks = this.inks.filter((d) => {
      const plane = this.planes[d.plane];
      if (!plane || now - d.born > 2500 || d.x < -40 || d.x > plane.def.w + 40) return false;
      const floor = floorAt(plane.def, d.x, d.y);
      d.vy += 1700 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y < floor) return true;
      const ctx = plane.deco.getContext('2d')!;
      ctx.setTransform(plane.res, 0, 0, plane.res, 0, 0);
      paintSplat(ctx, d.x, floor, d.color, d.size, this.inkRand, floor < plane.def.h - 10);
      return false;
    });
    this.cam.step(dt);
  }

  private drawParticles(p: PlaneView, i: number, now: number): void {
    const ctx = p.ctx;
    for (const g of this.tossed) {
      if (g.plane !== i) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, (1400 - (now - g.born)) / 500));
      drawGun(ctx, g.weapon, g.x, g.y, g.a, 1, '#9A9A9A', g.face);
    }
    ctx.globalAlpha = 1;
    for (const pp of this.pops) {
      if (pp.plane !== i) continue;
      const k = (now - pp.born) / 1400;
      ctx.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3;
      ctx.font = '700 24px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(5,6,10,0.85)';
      ctx.strokeText(pp.text, pp.x, pp.y - 46 * Math.min(1, k * 2));
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y - 46 * Math.min(1, k * 2));
    }
    ctx.globalAlpha = 1;
    for (const pf of this.puffs) if (pf.plane === i) drawPuff(ctx, pf, now);
    for (const b of this.blasts) if (b.plane === i) drawBlast(ctx, b, now);
    for (const d of this.inks) {
      if (d.plane !== i) continue;
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      // Gota estirada en la dirección en que vuela.
      const sp = Math.hypot(d.vx, d.vy) || 1;
      const k = Math.min(2.4, 1 + sp / 500);
      ctx.ellipse(d.x, d.y, (d.size * 0.42 * k), d.size * 0.42, Math.atan2(d.vy, d.vx), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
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
      // Coop: vidas. VS: rondas ganadas (llenas) de las que hacen falta (vacías).
      const vs = frame.mode === 'vs';
      const marks = vs ? (frame.vs?.target ?? 3) : hero.lives;
      for (let l = 0; l < marks; l++) {
        ctx.beginPath();
        const cx = x + 10 + l * 24;
        const cy = y + 26;
        ctx.moveTo(cx, cy - 8);
        ctx.lineTo(cx + 8, cy);
        ctx.lineTo(cx, cy + 8);
        ctx.lineTo(cx - 8, cy);
        ctx.closePath();
        if (!vs || l < (hero.wins ?? 0)) ctx.fill();
        else {
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }
      ctx.font = '500 20px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#F2F2F2';
      ctx.fillText(`${WEAPON_NAME[hero.weapon]} · ${hero.score}`, x, y + 68);
      // Balas grandes, bien a la vista: número y barra (en rojo cuando quedan pocas).
      if (hero.ammo > 0) drawAmmo(ctx, x, y + 104, hero.ammo, hero.ammoMax ?? hero.ammo, now / 1000, true);
      ctx.globalAlpha = 1;
    });
    const vs = frame.mode === 'vs';
    const nameOf = (id: string | null | undefined) => frame.heroes.find((x) => x.id === id);
    // Ronda arriba a la derecha (VS).
    if (vs && frame.wave > 0) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#F2F2F2';
      ctx.font = '700 26px "IBM Plex Mono", monospace';
      ctx.fillText(`RONDA ${frame.wave}`, w - 70, 70);
      ctx.fillStyle = '#9A9A9A';
      ctx.font = '500 20px "IBM Plex Mono", monospace';
      ctx.fillText(`gana el primero en ganar ${frame.vs?.target ?? 3}`, w - 70, 100);
    }
    // Oleada arriba a la derecha.
    if (!vs && frame.wave > 0) {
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
      gameTitle(ctx, 'trazo', 'STICKBRAWL', w / 2, h * 0.24, 150);
      line(ctx, vs ? 'Todos contra todos. El último en pie gana la ronda.' : 'Camina por las paredes. Que no te toquen las sombras.', w / 2, h * 0.24 + 80, 32);
      line(ctx, '← →  caminar    ↑ ↓  apuntar    B  saltar    A  atacar', w / 2, h * 0.24 + 140, 30, '#F2F2F2');
      line(ctx, 'Teclado: flechas + Z salta, X ataca  ·  WASD + Espacio salta, J ataca  ·  ↓ + saltar: bajar', w / 2, h * 0.24 + 186, 22);
    } else if (frame.phase === 'rest' && vs) {
      const left = Math.max(0, Math.ceil((frame.vs?.rest ?? 3.5) - frame.phaseTime));
      const who = nameOf(frame.vs?.roundWinner);
      if (who) title(ctx, `GANA ${who.name.slice(0, 12).toUpperCase()}`, w / 2, h * 0.26, 100, this.colors.get(who.id) ?? '#F2F2F2');
      else title(ctx, 'EMPATE', w / 2, h * 0.26, 100, '#F2F2F2');
      line(ctx, `la ronda ${frame.wave + 1} empieza en ${left}`, w / 2, h * 0.26 + 70, 34);
      if (now - this.biomeAt < 6000) line(ctx, BIOME_TEXT[frame.biome ?? 'ciudad'], w / 2, h * 0.26 + 124, 30, '#F2F2F2');
    } else if (frame.phase === 'won' && vs) {
      const who = nameOf(frame.vs?.winner);
      title(ctx, `¡GANA ${(who?.name ?? '').slice(0, 12).toUpperCase()}!`, w / 2, h * 0.2, 110, (who && this.colors.get(who.id)) ?? '#00FF85');
      line(ctx, `Primero en ganar ${frame.vs?.target ?? 3} rondas`, w / 2, h * 0.2 + 70, 32);
      [...frame.heroes]
        .sort((a, b) => (b.wins ?? 0) - (a.wins ?? 0) || b.kills - a.kills)
        .forEach((hero, i) => {
          ctx.fillStyle = this.colors.get(hero.id) ?? '#F2F2F2';
          ctx.font = '700 34px "IBM Plex Mono", monospace';
          const r = hero.wins ?? 0;
          ctx.fillText(`${i + 1}. ${hero.name.slice(0, 14)}   ${r} ${r === 1 ? 'ronda' : 'rondas'} · ${hero.kills} ${hero.kills === 1 ? 'derribo' : 'derribos'}`, w / 2, h * 0.2 + 150 + i * 52);
        });
    } else if (frame.phase === 'rest') {
      const left = Math.max(0, Math.ceil(4 - frame.phaseTime));
      title(ctx, `OLEADA ${frame.wave + 1}`, w / 2, h * 0.26, 110, '#F2F2F2');
      line(ctx, `en ${left}`, w / 2, h * 0.26 + 70, 34);
      // Lugar nuevo: se anuncia con lo que hay que esquivar.
      if (now - this.biomeAt < 6000) line(ctx, BIOME_TEXT[frame.biome ?? 'ciudad'], w / 2, h * 0.26 + 124, 30, '#F2F2F2');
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

/** Cartel del respiro cuando cambia el lugar (docs/juegos/TRAZO.md, biomas). */
const BIOME_TEXT: Record<TrazoBiome, string> = {
  ciudad: 'La ciudad · cuidado con lo que cae',
  bosque: 'El bosque · salten los troncos',
  fundicion: 'La fundición · ojo con el fuego del piso',
};

/** Suelo bajo un punto de la superficie: el piso o la plataforma más alta que tenga debajo. */
function floorAt(def: TrazoPlaneView, x: number, y: number): number {
  let floor = def.h - 3;
  for (let i = 0; i + 3 < def.ledges.length; i += 4) {
    const [x1, y1, x2, y2] = def.ledges.slice(i, i + 4) as [number, number, number, number];
    if (x < Math.min(x1, x2) || x > Math.max(x1, x2)) continue;
    const ly = x2 === x1 ? Math.min(y1, y2) : y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
    if (ly >= y - 2 && ly < floor) floor = ly;
  }
  return floor;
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

/**
 * Fondo fijo de una superficie: en la pared el escenario pintado, en las cajas una cara lisa;
 * contorno, piso y plataformas sólidas. Las manchas de tinta se pintan después encima de esto.
 */
function drawDeco(p: PlaneView, wall: boolean, biome: TrazoBiome): void {
  const { def, res } = p;
  const c = p.deco;
  c.width = p.canvas.width;
  c.height = p.canvas.height;
  const ctx = c.getContext('2d')!;
  ctx.setTransform(res, 0, 0, res, 0, 0);
  if (wall) paintStage(ctx, def.w, def.h, 11, biome);
  else paintFace(ctx, def.w, def.h);
  ctx.lineCap = 'round';
  ctx.strokeStyle = wall ? 'rgba(242,242,242,0.18)' : 'rgba(242,242,242,0.45)';
  ctx.lineWidth = wall ? 2 : 3;
  ctx.strokeRect(1.5, 1.5, def.w - 3, def.h - 3);
  paintFloor(ctx, def.w, def.h);
  for (const s of def.shapes ?? []) paintObject(ctx, s.role, s.pts);
  const towers: [number, number, number, number][] = [];
  const blocks = def.blocks ?? [];
  for (let i = 0; i + 3 < blocks.length; i += 4) towers.push(blocks.slice(i, i + 4) as [number, number, number, number]);
  for (const [x1, top, x2, bottom] of towers) paintTower(ctx, x1, top, x2, bottom, biome);
  const springs = def.springs ?? [];
  const isSpring = (x1: number, y1: number) => {
    for (let i = 0; i + 3 < springs.length; i += 4) if (Math.abs(springs[i]! - x1) < 0.5 && Math.abs(springs[i + 1]! - y1) < 0.5) return true;
    return false;
  };
  for (let i = 0; i + 3 < def.ledges.length; i += 4) {
    const [x1, y1, x2, y2] = def.ledges.slice(i, i + 4) as [number, number, number, number];
    // El techo de una torre ya está dibujado con ella.
    if (towers.some(([tx1, top, tx2]) => Math.abs(top - y1) < 1 && x1 < tx2 && x2 > tx1)) continue;
    if (isSpring(x1, y1)) paintSpring(ctx, x1, y1, x2);
    else paintSlab(ctx, x1, y1, x2, y2, biome);
  }
  const hazards = def.hazards ?? [];
  for (let i = 0; i + 3 < hazards.length; i += 4) paintHazard(ctx, hazards[i]!, hazards[i + 1]!, hazards[i + 2]!, hazards[i + 3]!);
}

/**
 * Un objeto real del montaje (globo, cuadro, repisa trazada): su silueta, oscura y con el borde
 * claro, para que se vea en la pared (y sobre el objeto real, lo recorta como un mapping). La
 * repisa de arriba, la torre o el peligro se dibujan encima con lo suyo.
 */
function paintObject(ctx: CanvasRenderingContext2D, role: string, pts: number[]): void {
  if (pts.length < 6) return;
  const edge = role === 'peligro' ? 'rgba(255,45,85,0.7)' : role === 'rebote' ? 'rgba(255,176,32,0.7)' : 'rgba(242,242,242,0.55)';
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0]!, pts[1]!);
  for (let i = 2; i + 1 < pts.length; i += 2) ctx.lineTo(pts[i]!, pts[i + 1]!);
  ctx.closePath();
  ctx.fillStyle = 'rgba(8,8,10,0.82)';
  ctx.fill();
  // Un brillo suave arriba, como luz que cae de frente.
  const top = Math.min(...pts.filter((_, k) => k % 2 === 1));
  const bottom = Math.max(...pts.filter((_, k) => k % 2 === 1));
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, 'rgba(242,242,242,0.10)');
  g.addColorStop(1, 'rgba(242,242,242,0)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = edge;
  ctx.stroke();
  ctx.restore();
}

/** Resorte (objeto "rebote"): una barra ámbar con zigzag debajo. */
function paintSpring(ctx: CanvasRenderingContext2D, x1: number, y: number, x2: number): void {
  const amber = '#FFB020';
  ctx.save();
  ctx.strokeStyle = amber;
  ctx.shadowColor = amber;
  ctx.shadowBlur = 14;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  const n = Math.max(3, Math.round((x2 - x1) / 18));
  for (let k = 0; k <= n; k++) {
    const x = x1 + ((x2 - x1) * k) / n;
    if (k === 0) ctx.moveTo(x, y + 4);
    else ctx.lineTo(x, y + (k % 2 ? 22 : 4));
  }
  ctx.stroke();
  ctx.restore();
}

/** Peligro: caja roja con pinchos arriba (tocarla quita una vida). */
function paintHazard(ctx: CanvasRenderingContext2D, x1: number, top: number, x2: number, bottom: number): void {
  const red = '#FF2D55';
  ctx.save();
  ctx.fillStyle = 'rgba(255,45,85,0.16)';
  ctx.fillRect(x1, top, x2 - x1, bottom - top);
  ctx.strokeStyle = red;
  ctx.shadowColor = red;
  ctx.shadowBlur = 16;
  ctx.lineWidth = 3;
  ctx.strokeRect(x1, top, x2 - x1, bottom - top);
  ctx.beginPath();
  const n = Math.max(2, Math.round((x2 - x1) / 22));
  for (let k = 0; k < n; k++) {
    const a = x1 + ((x2 - x1) * k) / n;
    const b = x1 + ((x2 - x1) * (k + 1)) / n;
    ctx.moveTo(a, top);
    ctx.lineTo((a + b) / 2, top - 18);
    ctx.lineTo(b, top);
  }
  ctx.stroke();
  ctx.restore();
}

function strokeBody(ctx: CanvasRenderingContext2D, color: string, hollow: boolean, s: number): void {
  // Brillo suave detrás, trazo encima; las sombras son huecas (núcleo negro).
  ctx.strokeStyle = color;
  ctx.globalCompositeOperation = 'source-over';
  const a = ctx.globalAlpha;
  ctx.globalAlpha = a * 0.18;
  ctx.lineWidth = 18 * s;
  ctx.stroke();
  ctx.globalAlpha = a;
  ctx.lineWidth = (hollow ? 10 : 8.5) * s;
  ctx.stroke();
  if (hollow) {
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3 * s;
    ctx.stroke();
  }
}

/** Cómo se ve un stickman (vivo o caído). */
interface StickLook {
  s: number;
  face: 1 | -1;
  phase: number;
  speed: number;
  color: string;
  hollow: boolean;
  horns: boolean;
  scarf: boolean;
  weapon: Held;
  t: number;
  /** Sombras nuevas (2026-12-14): la saltarina tiene garras y la voladora alas; ninguna lleva arma. */
  extra?: 'claws' | 'wings';
}

interface StickOpts extends StickLook {
  x: number;
  y: number;
  ground: boolean;
  vx: number;
  vy: number;
  /** Segundos desde el ataque (-1 = no ataca). */
  atk: number;
  combo: number;
  /** Preparando el golpe (0–1), o -1. */
  windup: number;
  /** Hacia dónde apunta el arma de fuego (radianes, negativo = arriba), con su vaivén. */
  aim: number;
}

/** Punto a `len` desde `p` en el ángulo `a` (0 = adelante, π/2 = abajo), mirando a `face`. */
function limb(p: Point, a: number, len: number, face: number): Point {
  return { x: p.x + Math.cos(a) * len * face, y: p.y + Math.sin(a) * len };
}

const ease = (k: number) => 1 - (1 - Math.max(0, Math.min(1, k))) ** 3;

/**
 * Postura que "quiere" el stickman (caminar, correr, saltar, atacar con su arma), en el orden de
 * articulaciones del muñeco (trazo-rig.ts). El muñeco la persigue con inercia; esto no se dibuja tal cual.
 */
function stickPose(o: StickOpts): { pts: Pt[]; w: Pose } {
  const { s, face } = o;
  const air = !o.ground;
  const sp = air ? 0 : o.speed;
  const bob = -Math.abs(Math.sin(o.phase)) * 4 * sp + (sp < 0.05 ? Math.sin(o.t * 2.4) * 1.2 : 0);
  // Se inclina hacia donde va (más corriendo; en el aire, según el impulso que lleva).
  const forward = Math.max(-1, Math.min(1, (o.vx * face) / 460));
  const lean = 0.26 * sp + (air ? 0.06 + 0.3 * forward : 0);
  // Parado se ve de frente: piernas abiertas en "A" (la cadera baja un poco para que los pies pisen).
  const spread = 0.34 * (1 - 0.7 * sp);
  const stand = 1 - sp;
  const hipDrop = air ? 0 : (44 - 22 * (Math.cos(spread) + Math.cos(spread + 0.1))) * s * stand;
  const hip = { x: o.x, y: o.y - 44 * s + bob + hipDrop };
  const neck = limb(hip, -Math.PI / 2 + lean, 30 * s, face);
  const head = limb(neck, -Math.PI / 2 + lean * 1.2, 15 * s, face);

  // Piernas: [adelante, atrás].
  const legs: [number, number][] = [];
  if (air) {
    const up = o.vy < 0;
    legs.push([Math.PI / 2 - (up ? 0.9 : 0.5), up ? 1.5 : 0.7], [Math.PI / 2 + 0.35, up ? 0.9 : 0.4]);
  } else {
    for (const [off, side] of [
      [0, 1],
      [Math.PI, -1],
    ] as const) {
      const A = 0.62 * Math.sin(o.phase + off) * sp;
      const k = -side * 0.1 * stand + (0.1 + 0.85 * Math.max(0, Math.sin(o.phase + off + Math.PI / 2))) * sp;
      legs.push([Math.PI / 2 - side * spread - A, k]);
    }
  }
  const legPts = legs.map(([a, k]) => {
    const knee = limb(hip, a, 22 * s, face);
    const foot = limb(knee, a + k, 22 * s, face);
    return [knee, foot] as const;
  });

  // Brazo libre: parado cuelga hacia atrás (del otro lado del arma); al caminar se balancea.
  const backA = Math.PI / 2 + 0.7 * Math.sin(o.phase) * sp + (air ? -1.6 : 0.15 + 0.45 * stand);
  const backElbow = limb(neck, backA, 17 * s, face);
  const backHand = limb(backElbow, backA + (air ? -0.5 : 0.2 * stand - 0.5 * sp), 16 * s, face);

  // Brazo del arma.
  const w = weaponPose(o);
  const elbow = limb(neck, w.upper, 17 * s, face);
  const hand = limb(elbow, w.fore, 16 * s * w.reach, face);

  const pts: Pt[] = [];
  pts[HIP] = hip;
  pts[NECK] = neck;
  pts[HEAD] = head;
  pts[KNEE_F] = legPts[0]![0];
  pts[FOOT_F] = legPts[0]![1];
  pts[KNEE_B] = legPts[1]![0];
  pts[FOOT_B] = legPts[1]![1];
  pts[ELBOW_B] = backElbow;
  pts[HAND_B] = backHand;
  pts[ELBOW_F] = elbow;
  pts[HAND_F] = hand;
  return { pts, w };
}

/** Ángulo en pantalla de a→b. */
const screenAngle = (a: Pt, b: Pt) => Math.atan2(b.y - a.y, b.x - a.x);

/**
 * Dibuja el stickman en las articulaciones del muñeco `P` (ya puestas en esta superficie).
 * El arma sigue al antebrazo de verdad: si el brazo quedó colgando, el arma también.
 */
function renderStick(ctx: CanvasRenderingContext2D, P: readonly Pt[], o: StickLook, weapon: { angle: number; trail: Pose['trail']; reach: number } | null): void {
  const { s, face } = o;
  const neck = P[NECK]!;
  const head = P[HEAD]!;
  const hip = P[HIP]!;
  const sp = o.speed;

  const a0 = ctx.globalAlpha;
  if (o.extra === 'wings') drawWings(ctx, neck, face, s, o.color, o.t, a0);
  ctx.beginPath();
  // Atrás primero: pierna y brazo de atrás algo más tenues.
  ctx.globalAlpha = a0 * 0.8;
  ctx.moveTo(hip.x, hip.y);
  ctx.lineTo(P[KNEE_B]!.x, P[KNEE_B]!.y);
  ctx.lineTo(P[FOOT_B]!.x, P[FOOT_B]!.y);
  ctx.moveTo(neck.x, neck.y);
  ctx.lineTo(P[ELBOW_B]!.x, P[ELBOW_B]!.y);
  ctx.lineTo(P[HAND_B]!.x, P[HAND_B]!.y);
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
  ctx.moveTo(P[FOOT_F]!.x, P[FOOT_F]!.y);
  ctx.lineTo(P[KNEE_F]!.x, P[KNEE_F]!.y);
  ctx.lineTo(hip.x, hip.y);
  ctx.lineTo(neck.x, neck.y);
  ctx.lineTo(P[ELBOW_F]!.x, P[ELBOW_F]!.y);
  ctx.lineTo(P[HAND_F]!.x, P[HAND_F]!.y);
  strokeBody(ctx, o.color, o.hollow, s);

  // Cabeza.
  ctx.beginPath();
  ctx.arc(head.x, head.y, 12.5 * s, 0, Math.PI * 2);
  strokeBody(ctx, o.color, o.hollow, s * 0.8);
  if (!o.hollow) {
    ctx.fillStyle = o.color;
    ctx.fill();
  }
  if (o.horns) {
    // Los cuernos siguen la inclinación de la cabeza.
    const tilt = screenAngle(neck, head) + Math.PI / 2;
    const c = Math.cos(tilt);
    const sn = Math.sin(tilt);
    const at = (dx: number, dy: number) => ({ x: head.x + (dx * c - dy * sn) * s, y: head.y + (dx * sn + dy * c) * s });
    ctx.beginPath();
    for (const side of [-1, 1]) {
      const a = at(side * 6, -8);
      const b = at(side * 11, -19);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.strokeStyle = o.color;
    ctx.lineWidth = 4 * s;
    ctx.stroke();
  }

  if (o.extra === 'claws') {
    // Garras: tres rayas cortas abiertas en cada mano.
    ctx.beginPath();
    for (const hd of [P[HAND_F]!, P[HAND_B]!]) {
      for (const a of [-0.55, 0, 0.55]) {
        const tip = limb(hd, a, 9, face);
        ctx.moveTo(hd.x, hd.y);
        ctx.lineTo(hd.x + (tip.x - hd.x) * s, hd.y + (tip.y - hd.y) * s);
      }
    }
    ctx.strokeStyle = o.color;
    ctx.lineWidth = 3 * s;
    ctx.stroke();
  }
  if (!weapon || o.extra) return;
  const hand = P[HAND_F]!;
  drawWeapon(ctx, o.weapon, hand.x, hand.y, weapon.angle, s, o.color, o.hollow, face);
  // Corte de luz que deja el golpe.
  const tr = weapon.trail;
  if (tr) {
    const r = (17 + 16 * weapon.reach + tr.len) * s;
    ctx.beginPath();
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const a = tr.from + ((tr.to - tr.from) * i) / steps;
      const pt = limb(neck, a, r, face);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.globalAlpha = a0 * tr.alpha;
    ctx.strokeStyle = o.hollow ? o.color : '#F2F2F2';
    ctx.lineWidth = 6 * s;
    ctx.stroke();
    ctx.globalAlpha = a0 * tr.alpha * 0.3;
    ctx.lineWidth = 16 * s;
    ctx.strokeStyle = o.color;
    ctx.stroke();
    ctx.globalAlpha = a0;
  }
}

/** Alas de la voladora: dos alas de murciélago que salen de los hombros y aletean despacio. */
function drawWings(ctx: CanvasRenderingContext2D, neck: Point, face: number, s: number, color: string, t: number, a0: number): void {
  const flap = Math.sin(t * 7);
  // Abiertas a los dos lados (como un murciélago de frente); la de atrás algo más tenue.
  for (const [side, alpha] of [
    [-face, 0.6],
    [face, 1],
  ] as const) {
    const at = (bx: number, uy: number) => ({ x: neck.x + bx * side * s, y: neck.y + 6 * s + uy * s });
    // Hombro, codo del ala, punta, y el borde de abajo festoneado de vuelta al cuerpo.
    const pts = [at(0, 0), at(30, -30 + flap * 16), at(66, -22 + flap * 30), at(54, -4 + flap * 18), at(42, 0 + flap * 10), at(28, 4 + flap * 5), at(14, 10)];
    ctx.beginPath();
    ctx.moveTo(pts[0]!.x, pts[0]!.y);
    for (const q of pts.slice(1)) ctx.lineTo(q.x, q.y);
    ctx.closePath();
    ctx.globalAlpha = a0 * alpha * 0.22;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha = a0 * alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3 * s;
    ctx.stroke();
  }
  ctx.globalAlpha = a0;
}

/**
 * Ángulo del arma (en el mismo sistema que `limb`) corregido por cuánto se desvió el antebrazo
 * del muñeco respecto a la postura pedida.
 */
function weaponAngleFor(P: readonly Pt[], target: readonly Pt[], wanted: number, face: number): number {
  let d = screenAngle(P[ELBOW_F]!, P[HAND_F]!) - screenAngle(target[ELBOW_F]!, target[HAND_F]!);
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return wanted + d * face;
}

/** Ángulo del arma de un cuerpo caído: sigue el antebrazo. */
function limpWeaponAngle(P: readonly Pt[], face: number): number {
  const a = screenAngle(P[ELBOW_F]!, P[HAND_F]!);
  return face > 0 ? a : Math.PI - a;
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
  // Armas de fuego: el brazo apunta donde dice el servidor (vaivén y retroceso incluidos), siempre
  // al frente; al disparar retrocede un poco y vuelve. La granada se lanza de arriba.
  if (o.weapon !== 'maza' && isGun(o.weapon)) {
    if (o.weapon === 'granada' && o.atk >= 0 && o.atk < 0.35) {
      const k = o.atk / 0.35;
      const a = k < 0.3 ? -2.4 * ease(k / 0.3) : -2.4 + (2.4 + o.aim - 0.4) * ease((k - 0.3) / 0.7);
      return { upper: a, fore: a - 0.2, reach: 1, weaponAngle: a, trail: null };
    }
    const kick = o.atk >= 0 && o.atk < 0.12 ? 1 - o.atk / 0.12 : 0;
    const a = o.aim - kick * (o.weapon === 'bazuca' || o.weapon === 'escopeta' ? 0.25 : 0.12);
    return { upper: a + 0.25, fore: a, reach: 1 - kick * 0.25, weaponAngle: a, trail: null };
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
  // Arco: brazo adelante; el de atrás tensa (no se dibuja aparte).
  return { upper: 0, fore: 0, reach: 1, weaponAngle: 0, trail: null };
}

/** Arma dibujada con trazo, desde la mano, apuntando en `a` (mismo ángulo que las extremidades). */
function drawWeapon(ctx: CanvasRenderingContext2D, weapon: Held, x: number, y: number, a: number, s: number, color: string, hollow: boolean, face: number): void {
  if (weapon !== 'maza' && isGun(weapon)) {
    drawGun(ctx, weapon, x, y, a, s, color, face);
    return;
  }
  const f = face || 1;
  const dir = { x: Math.cos(a) * f, y: Math.sin(a) };
  const at = (len: number) => ({ x: x + dir.x * len * s, y: y + dir.y * len * s });
  ctx.save();
  ctx.lineCap = 'round';
  const steel = hollow ? color : '#F2F2F2';
  if (weapon === 'espada') {
    drawSword(ctx, x, y, dir, s, color, hollow);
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

/**
 * Espada: pomo y empuñadura detrás de la mano, guarda curva del color de quien la lleva y una hoja
 * ancha que se afina hasta la punta, con su canal al medio y el filo con un brillo.
 */
function drawSword(ctx: CanvasRenderingContext2D, x: number, y: number, dir: { x: number; y: number }, s: number, color: string, hollow: boolean): void {
  const n = { x: -dir.y, y: dir.x };
  const at = (along: number, side = 0) => ({ x: x + (dir.x * along + n.x * side) * s, y: y + (dir.y * along + n.y * side) * s });
  // Empuñadura y pomo.
  const pommel = at(-11);
  ctx.beginPath();
  ctx.moveTo(pommel.x, pommel.y);
  ctx.lineTo(at(2).x, at(2).y);
  ctx.strokeStyle = hollow ? color : '#3A2A1A';
  ctx.lineWidth = 5 * s;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pommel.x, pommel.y, 3.6 * s, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  // Hoja: de 8 de ancho junto a la guarda a la punta.
  const blade = [at(5, -4), at(40, -3.2), at(54, 0), at(40, 3.2), at(5, 4)];
  ctx.beginPath();
  ctx.moveTo(blade[0]!.x, blade[0]!.y);
  for (const q of blade.slice(1)) ctx.lineTo(q.x, q.y);
  ctx.closePath();
  if (hollow) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5 * s;
    ctx.stroke();
  } else {
    ctx.fillStyle = '#D9DDE6';
    ctx.fill();
    ctx.strokeStyle = '#F2F2F2';
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();
    // Canal al medio y un filo más claro.
    ctx.beginPath();
    ctx.moveTo(at(8).x, at(8).y);
    ctx.lineTo(at(38).x, at(38).y);
    ctx.strokeStyle = 'rgba(90,96,110,0.8)';
    ctx.lineWidth = 1.6 * s;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(at(10, -3.4).x, at(10, -3.4).y);
    ctx.lineTo(at(40, -2.6).x, at(40, -2.6).y);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1 * s;
    ctx.stroke();
  }
  // Guarda: una barra curva con las puntas hacia la hoja, del color del jugador.
  const gA = at(6, -11);
  const gB = at(6, 11);
  const gC = at(1, 0);
  ctx.beginPath();
  ctx.moveTo(gA.x, gA.y);
  ctx.quadraticCurveTo(gC.x, gC.y, gB.x, gB.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4.2 * s;
  ctx.stroke();
}

/**
 * Contador de balas: hasta 14 se ven como balas sueltas (llenas las que quedan); más, como barra con
 * el número. Con pocas (una cuarta parte o 2) se pone rojo y late despacio. `big`: el del marcador.
 */
function drawAmmo(ctx: CanvasRenderingContext2D, x: number, y: number, ammo: number, max: number, t: number, big: boolean): void {
  const total = Math.max(ammo, max);
  const low = ammo <= Math.max(2, Math.ceil(total / 4));
  const color = low ? '#FF2D55' : '#FFB020';
  const k = big ? 1.5 : 1;
  ctx.save();
  if (low) ctx.globalAlpha *= 0.7 + 0.3 * (0.5 + 0.5 * Math.cos(t * 5));
  ctx.textAlign = big ? 'left' : 'center';
  if (total <= 14) {
    const w = 5 * k;
    const gap = 3 * k;
    const h = 12 * k;
    const width = total * w + (total - 1) * gap;
    const x0 = big ? x : x - width / 2;
    for (let i = 0; i < total; i++) {
      const bx = x0 + i * (w + gap);
      ctx.beginPath();
      // Bala: cuerpo con la punta redondeada.
      ctx.moveTo(bx, y);
      ctx.lineTo(bx, y - h + w / 2);
      ctx.arc(bx + w / 2, y - h + w / 2, w / 2, Math.PI, 0);
      ctx.lineTo(bx + w, y);
      ctx.closePath();
      if (i < ammo) {
        ctx.fillStyle = color;
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(242,242,242,0.3)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    if (big) {
      ctx.font = '700 30px "IBM Plex Mono", monospace';
      ctx.fillStyle = color;
      ctx.fillText(String(ammo), x0 + width + 12, y + 2);
    }
  } else {
    const width = big ? 150 : 64;
    const h = big ? 12 : 7;
    const x0 = big ? x : x - width / 2 - 14;
    ctx.fillStyle = 'rgba(242,242,242,0.18)';
    ctx.fillRect(x0, y - h, width, h);
    ctx.fillStyle = color;
    ctx.fillRect(x0, y - h, width * Math.min(1, ammo / total), h);
    ctx.font = big ? '700 30px "IBM Plex Mono", monospace' : '700 16px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(String(ammo), x0 + width + (big ? 12 : 6), y + (big ? 2 : 0));
  }
  ctx.restore();
}
