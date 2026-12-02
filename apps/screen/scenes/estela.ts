// Escena de Estela: estelas, cabezas y choques. Solo dibuja lo que manda el servidor (D-002).
//
// Cada línea dibuja su estela en su propia textura, que NO se borra entre cuadros:
// cada foto solo agrega los segmentos nuevos (barato aunque la ronda sea larga).
// La estela se dibuja en blanco y se tiñe con el color de la mesa; al chocar, a gris.

import { Application, Container, Graphics, RenderTexture, Sprite, Text } from 'pixi.js';
import type { EstelaFrame } from '@raster/shared';
import { cssColor } from './lobby.ts';

const HEAD_RADIUS = 10;
const MAX_PREDICT_S = 0.05;
const BURST_S = 0.4;

interface LineSprites {
  id: string;
  trail: RenderTexture;
  sprite: Sprite;
  head: Graphics;
  label: Text;
  color: string;
  /** La cabeza está dibujada como anillo (en hueco). */
  ring: boolean;
}

/** Cabeza llena, o anillo hueco mientras la línea está en un hueco de la estela. */
function drawHead(g: Graphics, color: string, ring: boolean): void {
  g.clear().circle(0, 0, HEAD_RADIUS);
  if (ring) g.stroke({ width: 4, color });
  else g.fill(color);
}

interface Burst {
  g: Container;
  born: number;
}

export class EstelaScene {
  private root = new Container();
  private world = new Container();
  private fx = new Container();
  private pen = new Graphics();
  private blank = new Container();
  private lines: LineSprites[] = [];
  private bursts: Burst[] = [];
  private last: EstelaFrame | null = null;
  private receivedAt = 0;
  private gray = '#9A9A9A';

  constructor(private app: Application) {
    this.root.visible = false;
    this.root.addChild(this.world);
    this.world.addChild(this.fx);
    app.stage.addChild(this.root);
    this.gray = getComputedStyle(document.documentElement).getPropertyValue('--raster-gray').trim() || this.gray;
    app.ticker.add(() => this.frame());
  }

  setVisible(visible: boolean): void {
    this.root.visible = visible;
  }

  layout(width: number, height: number): void {
    const s = Math.min(width / 1600, height / 900);
    this.world.scale.set(s);
    this.world.position.set((width - 1600 * s) / 2, (height - 900 * s) / 2);
    for (const l of this.lines) l.label.scale.set(1 / s);
  }

  update(frame: EstelaFrame): void {
    if (this.lines.map((l) => l.id).join() !== frame.lines.map((l) => l.id).join()) this.rebuild(frame);
    if (frame.segmentStart === 0) for (const l of this.lines) this.clear(l.trail);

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
      if (!line) continue;
      this.pen.clear();
      for (let i = 0; i < segs.length; i += 4) this.pen.moveTo(segs[i]!, segs[i + 1]!).lineTo(segs[i + 2]!, segs[i + 3]!);
      this.pen.stroke({ width: frame.trailWidth, color: 0xffffff, cap: 'round' });
      this.app.renderer.render({ container: this.pen, target: line.trail, clear: false });
    }

    frame.lines.forEach((view, i) => {
      const line = this.lines[i]!;
      line.sprite.tint = view.alive ? line.color : this.gray;
      line.head.visible = view.alive;
      if (view.inGap !== line.ring) {
        line.ring = view.inGap;
        drawHead(line.head, line.color, line.ring);
      }
    });

    for (const e of frame.events) {
      if (e.type === 'crash') this.burst(e.x, e.y);
    }

    this.last = frame;
    this.receivedAt = performance.now();
  }

  private rebuild(frame: EstelaFrame): void {
    for (const l of this.lines) {
      l.trail.destroy(true);
      l.sprite.destroy();
      l.head.destroy();
      l.label.destroy();
    }
    const resolution = Math.max(1, this.world.scale.x * this.app.renderer.resolution);
    this.lines = frame.lines.map((view) => {
      const color = cssColor(view.look.color);
      const trail = RenderTexture.create({ width: frame.width, height: frame.height, resolution });
      const sprite = new Sprite(trail);
      sprite.tint = color;
      const head = new Graphics();
      drawHead(head, color, false);
      const label = new Text({
        text: view.name,
        style: { fontFamily: 'IBM Plex Mono', fontWeight: '700', fontSize: 48, fill: color },
      });
      label.anchor.set(0.5, 1.3);
      label.scale.set(1 / this.world.scale.x);
      this.world.addChildAt(sprite, 0);
      this.world.addChild(head, label);
      return { id: view.id, trail, sprite, head, label, color, ring: false };
    });
    this.world.addChild(this.fx); // los choques, encima de todo
  }

  private clear(target: RenderTexture): void {
    this.app.renderer.render({ container: this.blank, target, clear: true });
  }

  /** Choque: estallido RGB corto (tres anillos desplazados, como el logo), menos de 0,5 s. */
  private burst(x: number, y: number): void {
    const g = new Container();
    const colors = ['--raster-red', '--raster-green', '--raster-blue'].map(
      (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim(),
    );
    colors.forEach((c, i) => {
      const ring = new Graphics().circle((i - 1) * 6, 0, 22).stroke({ width: 6, color: c });
      ring.blendMode = 'add';
      g.addChild(ring);
    });
    g.position.set(x, y);
    this.fx.addChild(g);
    this.bursts.push({ g, born: performance.now() });
  }

  /** Cada cuadro: cabezas anticipadas con su rumbo, nombres al inicio, estallidos. */
  private frame(): void {
    const f = this.last;
    if (!f || !this.root.visible) return;
    const dt = f.phase === 'playing' && !f.paused ? Math.min((performance.now() - this.receivedAt) / 1000, MAX_PREDICT_S) : 0;
    const showNames = f.phase === 'countdown' || (f.phase === 'playing' && f.time < 1.5);
    f.lines.forEach((view, i) => {
      const line = this.lines[i];
      if (!line) return;
      const x = view.x + (view.alive ? Math.cos(view.angle) * f.speed * dt : 0);
      const y = view.y + (view.alive ? Math.sin(view.angle) * f.speed * dt : 0);
      line.head.position.set(x, y);
      line.label.position.set(x, y);
      line.label.visible = showNames && view.alive;
    });
    const now = performance.now();
    this.bursts = this.bursts.filter((b) => {
      const t = (now - b.born) / 1000 / BURST_S;
      if (t >= 1) {
        b.g.destroy({ children: true });
        return false;
      }
      b.g.scale.set(1 + t * 2.5);
      b.g.alpha = 1 - t;
      return true;
    });
  }
}
