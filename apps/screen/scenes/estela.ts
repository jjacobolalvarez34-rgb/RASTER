// Escena de Estela: estelas, cabezas, orbes y choques. Solo dibuja lo que manda el servidor (D-002).
//
// Cada línea dibuja su estela en su propia textura, que NO se borra entre cuadros:
// cada foto solo agrega los segmentos nuevos (barato aunque la ronda sea larga).
// La estela se dibuja en blanco (núcleo + dos capas de brillo, mezcladas con "max" para
// que no se acumulen donde se tocan) y se tiñe con el color de la mesa; al chocar, a gris.
// Las texturas se suman a la pared ("add"): donde se cruzan dos estelas, la luz se mezcla.

import { Application, Container, Graphics, RenderTexture, Sprite, Text } from 'pixi.js';
import type { EstelaFrame, EstelaLineView, EstelaObstacle, OrbKind, OrbView } from '@raster/shared';
import { cssColor } from './lobby.ts';
import { Shake, SHAKE } from '@raster/brand';

const W = 1600;
const H = 900;
const HEAD_RADIUS = 10;
const MAX_PREDICT_S = 0.05;
const BURST_S = 0.45;
const SPARK_S = 0.7;
const PICKUP_S = 0.9;
const WIPE_S = 0.45;
const ORB_R = 18;

const css = (name: string, fallback: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

interface LineSprites {
  id: string;
  trail: RenderTexture;
  sprite: Sprite;
  /** Halo (se suma a la pared), cabeza y estelas de turbo. */
  halo: Graphics;
  head: Graphics;
  streaks: Graphics;
  label: Text;
  color: string;
  /** Cómo está dibujada la cabeza: llena, anillo (hueco) o fantasma. */
  look: 'solid' | 'ring' | 'ghost';
}

interface Fx {
  g: Container;
  born: number;
  life: number;
  step: (t: number) => void;
}

interface OrbSprite {
  g: Container;
  kind: OrbKind;
  born: number;
}

const ORB_LABEL: Record<OrbKind, string> = { turbo: 'TURBO', fantasma: 'FANTASMA', borron: 'BORRÓN' };

/** Cabeza llena, anillo hueco mientras la línea está en un hueco, o anillo cortado en fantasma. */
function drawHead(g: Graphics, color: string, look: LineSprites['look']): void {
  g.clear();
  if (look === 'solid') {
    g.circle(0, 0, HEAD_RADIUS).fill(color);
    g.circle(0, 0, HEAD_RADIUS * 0.42).fill({ color: 0xffffff, alpha: 0.9 }); // centro caliente
  } else if (look === 'ring') {
    g.circle(0, 0, HEAD_RADIUS).stroke({ width: 4, color });
  } else {
    // Fantasma: anillo punteado (8 trazos).
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.arc(0, 0, HEAD_RADIUS + 2, a, a + Math.PI / 8).stroke({ width: 3.5, color });
    }
    g.circle(0, 0, 3).fill(color);
  }
}

/** Glifo del orbe: turbo (doble flecha), fantasma (anillo punteado), borrón (barrido). */
function drawOrb(kind: OrbKind, color: string): Container {
  const g = new Container();
  const halo = new Graphics().circle(0, 0, ORB_R * 2.2).fill({ color, alpha: 0.3 });
  halo.blendMode = 'add';
  const ring = new Graphics().circle(0, 0, ORB_R + 2).fill({ color: 0x000000, alpha: 0.8 }).stroke({ width: 4, color });
  const glyph = new Graphics();
  if (kind === 'turbo') {
    for (const dx of [-5, 4]) glyph.moveTo(dx - 4, -7).lineTo(dx + 3, 0).lineTo(dx - 4, 7);
    glyph.stroke({ width: 3.5, color, cap: 'round', join: 'round' });
  } else if (kind === 'fantasma') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      glyph.arc(0, 0, 8, a, a + Math.PI / 6).stroke({ width: 3, color });
    }
  } else {
    glyph.moveTo(-9, -4).lineTo(9, -4).moveTo(-9, 2).lineTo(9, 2).stroke({ width: 3, color, cap: 'round' });
    glyph.moveTo(-6, 8).lineTo(6, 8).stroke({ width: 3, color, cap: 'round', alpha: 0.5 });
  }
  g.addChild(halo, ring, glyph);
  return g;
}

export class EstelaScene {
  private root = new Container();
  private world = new Container();
  private arena = new Graphics();
  /** Objetos reales de la pared (D-023): se dibujan encima del objeto de verdad. */
  private obstacleLayer = new Graphics();
  private trails = new Container();
  private orbLayer = new Container();
  private heads = new Container();
  private fx = new Container();
  /** Tres pinceles con el mismo trazo: brillo ancho, brillo medio y núcleo. */
  private pens = [new Graphics(), new Graphics(), new Graphics()] as const;
  private penBox = new Container();
  private blank = new Container();
  private lines: LineSprites[] = [];
  private orbs = new Map<number, OrbSprite>();
  private effects: Fx[] = [];
  private last: EstelaFrame | null = null;
  private receivedAt = 0;
  /** Sacudida de cámara (D-095): cada choque mueve la pared. */
  private cam = new Shake({ maxPx: 26 });
  private camAt = 0;
  private gray = '#9A9A9A';
  private palette: Record<OrbKind, string>;
  private rgb: string[];

  constructor(private app: Application) {
    this.root.visible = false;
    this.root.addChild(this.world);
    this.world.addChild(this.arena, this.obstacleLayer, this.trails, this.orbLayer, this.heads, this.fx);
    app.stage.addChild(this.root);
    this.gray = css('--raster-gray', this.gray);
    this.rgb = [css('--raster-red', '#FF2D55'), css('--raster-green', '#00FF85'), css('--raster-blue', '#5C8BFF')];
    this.palette = { turbo: this.rgb[0]!, fantasma: this.rgb[1]!, borron: css('--raster-blue-text', this.rgb[2]!) };
    for (const p of this.pens) {
      p.blendMode = 'max'; // donde se tocan dos trazos, el brillo no se acumula
      this.penBox.addChild(p);
    }
    this.drawArena();
    app.ticker.add(() => this.frame());
  }

  setVisible(visible: boolean): void {
    this.root.visible = visible;
  }

  layout(width: number, height: number): void {
    const s = Math.min(width / W, height / H);
    this.world.scale.set(s);
    this.world.position.set((width - W * s) / 2, (height - H * s) / 2);
    this.base = { x: this.world.position.x, y: this.world.position.y };
    for (const l of this.lines) l.label.scale.set(1 / s);
  }
  private base = { x: 0, y: 0 };

  /** Dónde queda el campo dentro del lienzo (px del lienzo) y cuánto mide una unidad del juego. */
  fieldBox(): { x: number; y: number; scale: number } {
    return { x: this.base.x, y: this.base.y, scale: this.world.scale.x };
  }

  /** Dibuja los objetos reales: los sólidos con un borde blanco, los de rebote en ámbar. */
  setObstacles(list: EstelaObstacle[]): void {
    const g = this.obstacleLayer.clear();
    const white = css('--raster-white', '#F2F2F2');
    const amber = css('--raster-amber', '#FFB020');
    for (const o of list) {
      const flat = o.points.flatMap((p) => [p.x, p.y]);
      if (o.role === 'rebote') g.poly(flat).fill({ color: amber, alpha: 0.12 }).stroke({ width: 5, color: amber, alpha: 0.9 });
      else g.poly(flat).fill({ color: white, alpha: 0.08 }).stroke({ width: 3, color: white, alpha: 0.55 });
    }
  }

  /** Marco de la pared: borde tenue y una rejilla de puntos casi invisible (las esquinas de HUD ya las pone la pantalla). */
  private drawArena(): void {
    const g = this.arena;
    const white = css('--raster-white', '#F2F2F2');
    for (let x = 50; x < W; x += 50) for (let y = 50; y < H; y += 50) g.rect(x - 1, y - 1, 2, 2);
    g.fill({ color: white, alpha: 0.07 });
    g.rect(1, 1, W - 2, H - 2).stroke({ width: 2, color: white, alpha: 0.14 });
  }

  update(frame: EstelaFrame): void {
    if (this.lines.map((l) => l.id).join() !== frame.lines.map((l) => l.id).join()) this.rebuild(frame);
    if (frame.segmentStart === 0) {
      for (const l of this.lines) this.clear(l.trail);
    }

    // Segmentos nuevos, agrupados por línea: un solo render por línea y por foto.
    const byLine = new Map<number, number[]>();
    for (let i = 0; i < frame.segments.length; i += 5) {
      const idx = frame.segments[i + 4]!;
      let list = byLine.get(idx);
      if (!list) byLine.set(idx, (list = []));
      list.push(frame.segments[i]!, frame.segments[i + 1]!, frame.segments[i + 2]!, frame.segments[i + 3]!);
    }
    for (const [idx, segs] of byLine) {
      const line = this.lines[idx];
      if (line) this.drawTrail(line, segs, frame.trailWidth);
    }

    frame.lines.forEach((view, i) => {
      const line = this.lines[i]!;
      line.sprite.tint = view.alive ? line.color : this.gray;
      line.sprite.alpha = view.alive ? 1 : 0.55;
      line.head.visible = line.halo.visible = view.alive;
      const look = view.ghost ? 'ghost' : view.inGap ? 'ring' : 'solid';
      if (look !== line.look) {
        line.look = look;
        drawHead(line.head, line.color, look);
      }
    });

    this.syncOrbs(frame.orbs ?? []);

    for (const e of frame.events) {
      if (e.type === 'crash') this.crash(e.x, e.y, this.colorOf(frame, e.id));
      else if (e.type === 'orb') this.pickup(e.kind, e.x, e.y);
      else if (e.type === 'drop') this.drop(e.x, e.y, this.colorOf(frame, e.id));
    }

    this.last = frame;
    this.receivedAt = performance.now();
  }

  private colorOf(frame: EstelaFrame, id: string): string {
    const i = frame.lines.findIndex((l) => l.id === id);
    return this.lines[i]?.color ?? '#FFFFFF';
  }

  /**
   * Estela nueva de una línea: los segmentos seguidos forman un solo trazo (así las
   * uniones no se ven), con brillo ancho y tenue, brillo medio y núcleo.
   */
  private drawTrail(line: LineSprites, segs: number[], width: number): void {
    const styles = [
      { width: width * 3.4, alpha: 0.1 },
      { width: width * 1.9, alpha: 0.28 },
      { width, alpha: 1 },
    ];
    this.pens.forEach((pen, k) => {
      pen.clear();
      let lastX = NaN;
      let lastY = NaN;
      for (let i = 0; i < segs.length; i += 4) {
        const [x1, y1, x2, y2] = [segs[i]!, segs[i + 1]!, segs[i + 2]!, segs[i + 3]!];
        // Trazo nuevo al empezar la foto y después de cada hueco.
        if (!(Math.abs(x1 - lastX) <= 0.2 && Math.abs(y1 - lastY) <= 0.2)) pen.moveTo(x1, y1);
        pen.lineTo(x2, y2);
        lastX = x2;
        lastY = y2;
      }
      pen.stroke({ ...styles[k]!, color: 0xffffff, cap: 'round', join: 'round' });
    });
    this.app.renderer.render({ container: this.penBox, target: line.trail, clear: false });
  }

  private rebuild(frame: EstelaFrame): void {
    for (const l of this.lines) {
      l.trail.destroy(true);
      l.sprite.destroy();
      l.halo.destroy();
      l.head.destroy();
      l.streaks.destroy();
      l.label.destroy();
    }
    const resolution = Math.max(1, this.world.scale.x * this.app.renderer.resolution);
    this.lines = frame.lines.map((view) => this.makeLine(view, frame, resolution));
  }

  private makeLine(view: EstelaLineView, frame: EstelaFrame, resolution: number): LineSprites {
    const color = cssColor(view.look.color);
    const trail = RenderTexture.create({ width: frame.width, height: frame.height, resolution });
    const sprite = new Sprite(trail);
    sprite.tint = color;
    sprite.blendMode = 'add';
    const halo = new Graphics().circle(0, 0, HEAD_RADIUS * 2.6).fill({ color, alpha: 0.22 });
    halo.blendMode = 'add';
    const head = new Graphics();
    drawHead(head, color, 'solid');
    const streaks = new Graphics();
    streaks.blendMode = 'add';
    const label = new Text({
      text: view.bot ? `${view.name} · bot` : view.name,
      style: { fontFamily: 'IBM Plex Mono', fontWeight: '700', fontSize: 48, fill: color },
    });
    label.anchor.set(0.5, 1.3);
    label.scale.set(1 / this.world.scale.x);
    this.trails.addChild(sprite);
    this.heads.addChild(halo, streaks, head, label);
    return { id: view.id, trail, sprite, halo, head, streaks, label, color, look: 'solid' };
  }

  private clear(target: RenderTexture): void {
    this.app.renderer.render({ container: this.blank, target, clear: true });
  }

  // ─── Orbes ───

  private syncOrbs(list: OrbView[]): void {
    const seen = new Set<number>();
    for (const o of list) {
      seen.add(o.id);
      if (this.orbs.has(o.id)) continue;
      const g = drawOrb(o.kind, this.palette[o.kind]);
      g.position.set(o.x, o.y);
      g.scale.set(0);
      this.orbLayer.addChild(g);
      this.orbs.set(o.id, { g, kind: o.kind, born: performance.now() });
    }
    for (const [id, orb] of this.orbs) {
      if (seen.has(id)) continue;
      orb.g.destroy({ children: true });
      this.orbs.delete(id);
    }
  }

  // ─── Efectos ───

  private addFx(g: Container, life: number, step: (t: number) => void): void {
    this.fx.addChild(g);
    this.effects.push({ g, born: performance.now(), life, step });
  }

  /** Choque: estallido RGB (tres anillos desplazados, como el logo), chispas del color de la mesa y un temblor. */
  private crash(x: number, y: number, color: string): void {
    const rings = new Container();
    this.rgb.forEach((c, i) => {
      const ring = new Graphics().circle((i - 1) * 6, 0, 22).stroke({ width: 6, color: c });
      ring.blendMode = 'add';
      rings.addChild(ring);
    });
    rings.position.set(x, y);
    this.addFx(rings, BURST_S, (t) => {
      rings.scale.set(1 + t * 2.5);
      rings.alpha = 1 - t;
    });

    const sparks = new Graphics();
    sparks.blendMode = 'add';
    sparks.position.set(x, y);
    const dirs = Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2 + Math.sin(i * 12.9898 + x) * 0.3;
      return { a, v: 160 + ((i * 7919) % 11) * 32 };
    });
    this.addFx(sparks, SPARK_S, (t) => {
      const ease = 1 - (1 - t) ** 3;
      sparks.clear();
      for (const d of dirs) {
        const r = d.v * ease * SPARK_S;
        const tail = Math.max(4, 22 * (1 - t));
        sparks.moveTo(Math.cos(d.a) * r, Math.sin(d.a) * r).lineTo(Math.cos(d.a) * (r - tail), Math.sin(d.a) * (r - tail));
      }
      sparks.stroke({ width: 3, color, alpha: 1 - t, cap: 'round' });
    });
    this.cam.add(SHAKE.big);
  }

  /** Orbe tomado: onda del color del orbe y su nombre flotando. El Borrón barre la pared. */
  /** Fantasmas: un orbe soltado por una mesa fuera cae con un anillo de su color que se cierra. */
  private drop(x: number, y: number, color: string): void {
    const ring = new Graphics().circle(0, 0, ORB_R).stroke({ width: 4, color });
    ring.blendMode = 'add';
    ring.position.set(x, y);
    this.addFx(ring, PICKUP_S * 0.6, (t) => {
      ring.scale.set(6 - t * 5);
      ring.alpha = t < 0.8 ? 1 : 1 - (t - 0.8) / 0.2;
    });
  }

  private pickup(kind: OrbKind, x: number, y: number): void {
    const color = this.palette[kind];
    const wave = new Graphics().circle(0, 0, ORB_R).stroke({ width: 5, color });
    wave.blendMode = 'add';
    wave.position.set(x, y);
    this.addFx(wave, PICKUP_S * 0.6, (t) => {
      wave.scale.set(1 + t * 5);
      wave.alpha = 1 - t;
    });
    const label = new Text({
      text: ORB_LABEL[kind],
      style: { fontFamily: 'Unbounded', fontWeight: '800', fontSize: 34, fill: color, letterSpacing: 3 },
    });
    label.anchor.set(0.5);
    label.position.set(x, y - 30);
    this.addFx(label, PICKUP_S, (t) => {
      label.y = y - 30 - t * 50;
      label.alpha = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
    });
    if (kind === 'borron') {
      const beam = new Graphics()
        .rect(0, -40, W, 80).fill({ color, alpha: 0.12 })
        .rect(0, -6, W, 12).fill({ color, alpha: 0.85 });
      beam.blendMode = 'add';
      this.addFx(beam, WIPE_S, (t) => {
        beam.y = t * (H + 80) - 40;
        beam.alpha = 1 - t * 0.4;
      });
    }
  }

  /** Cada cuadro: cabezas anticipadas con su rumbo, nombres al inicio, orbes que laten, efectos. */
  private frame(): void {
    const f = this.last;
    if (!f || !this.root.visible) return;
    const now = performance.now();
    const dt = f.phase === 'playing' && !f.paused ? Math.min((now - this.receivedAt) / 1000, MAX_PREDICT_S) : 0;
    const showNames = f.phase === 'countdown' || (f.phase === 'playing' && f.time < 1.5);
    const pulse = (Math.sin(now / 160) + 1) / 2;
    f.lines.forEach((view, i) => {
      const line = this.lines[i];
      if (!line) return;
      const speed = f.speed * (view.turbo ? 1.6 : 1);
      const x = view.x + (view.alive ? Math.cos(view.angle) * speed * dt : 0);
      const y = view.y + (view.alive ? Math.sin(view.angle) * speed * dt : 0);
      line.head.position.set(x, y);
      line.halo.position.set(x, y);
      line.halo.scale.set(view.turbo ? 1.3 + pulse * 0.4 : 1 + pulse * 0.12);
      line.head.alpha = view.ghost ? 0.45 + pulse * 0.5 : 1;
      line.label.position.set(x, y);
      line.label.visible = showNames && view.alive;
      // Turbo: tres rayas de velocidad detrás de la cabeza.
      line.streaks.clear();
      if (view.turbo && view.alive) {
        const back = view.angle + Math.PI;
        for (const off of [-0.35, 0, 0.35]) {
          const a = back + off;
          const r0 = HEAD_RADIUS + 6;
          const r1 = r0 + 26 + pulse * 14;
          line.streaks.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0).lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
        }
        line.streaks.stroke({ width: 3, color: line.color, alpha: 0.8, cap: 'round' });
      }
    });

    for (const orb of this.orbs.values()) {
      const age = (now - orb.born) / 1000;
      // Aparece con un rebote corto y luego late.
      const grow = age < 0.35 ? 1 + Math.sin((age / 0.35) * Math.PI) * 0.35 * (age / 0.35) : 1;
      const s = Math.min(1, age / 0.25) * grow * (1 + Math.sin(now / 220 + orb.g.x) * 0.06);
      orb.g.scale.set(s);
      orb.g.rotation = orb.kind === 'fantasma' ? now / 900 : 0;
    }

    this.effects = this.effects.filter((e) => {
      const t = (now - e.born) / 1000 / e.life;
      if (t >= 1) {
        e.g.destroy({ children: true });
        return false;
      }
      e.step(t);
      return true;
    });

    // Sacudida de la pared al chocar (D-095): suave, se calma sola en menos de un segundo.
    this.cam.step(this.camAt ? Math.min((now - this.camAt) / 1000, 0.05) : 0);
    this.camAt = now;
    const off = this.cam.offset(now / 1000);
    const k = this.world.scale.x;
    this.world.position.set(this.base.x + off.x * k, this.base.y + off.y * k);
  }
}
