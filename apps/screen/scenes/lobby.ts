// Escena de la Etapa 0: el campo con un punto por jugador.
// La pantalla solo dibuja (D-002): todo lo que sabe viene en RoomSnapshot.

import { Application, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { drawCardBadge } from '@raster/brand';
import {
  DOT_RADIUS,
  TEAM_COLOR_VAR,
  WORLD,
  type PlayerCard,
  type PlayerView,
  type RoomSnapshot,
  type Shape,
  type TeamColor,
} from '@raster/shared';

/** Cuánto se anticipa como máximo el movimiento entre fotos (el temporizador de Windows puede atrasarse, D-008). */
const MAX_PREDICT_S = 0.1;

export function cssColor(color: TeamColor): string {
  return getComputedStyle(document.documentElement).getPropertyValue(TEAM_COLOR_VAR[color]).trim() || '#F2F2F2';
}

function drawShape(g: Graphics, shape: Shape, r: number, color: string): void {
  g.clear();
  switch (shape) {
    case 'circle':
      g.circle(0, 0, r);
      break;
    case 'square':
      g.rect(-r * 0.88, -r * 0.88, r * 1.76, r * 1.76);
      break;
    case 'triangle':
      g.poly([0, -r * 1.1, r * 1.05, r * 0.75, -r * 1.05, r * 0.75]);
      break;
    case 'diamond':
      g.poly([0, -r * 1.15, r * 1.15, 0, 0, r * 1.15, -r * 1.15, 0]);
      break;
  }
  g.fill(color);
}

interface DotSprite {
  root: Container;
  shape: Graphics;
  label: Text;
  key: string;
  /** Su avatar con marco (D-067), al lado del punto. */
  avatar: Sprite | null;
  avatarKey: string;
}

/** Lado del avatar en unidades del mundo. */
const AVATAR_W = DOT_RADIUS * 2.6;

export class LobbyScene {
  readonly app = new Application();
  private world = new Container();

  /** Mostrar u ocultar los puntos (en partida se ven las estelas). */
  setVisible(visible: boolean): void {
    this.world.visible = visible;
  }
  private dots = new Map<string, DotSprite>();
  private cards: Record<string, PlayerCard> = {};
  private last: RoomSnapshot | null = null;
  private receivedAt = 0;

  async init(host: HTMLElement, width: number, height: number, resolution: number): Promise<void> {
    // Fondo transparente: detrás se ve el fondo retro de la pantalla (D-015).
    await this.app.init({ width, height, backgroundAlpha: 0, antialias: true, resolution, autoDensity: true });
    host.appendChild(this.app.canvas);
    this.app.stage.addChild(this.world);
    this.layout(width, height);
    this.app.ticker.add(() => this.frame());
  }

  resize(width: number, height: number, resolution: number): void {
    this.app.renderer.resolution = resolution;
    this.app.renderer.resize(width, height);
    this.layout(width, height);
  }

  private layout(width: number, height: number): void {
    const s = Math.min(width / WORLD.width, height / WORLD.height);
    this.world.scale.set(s);
    this.world.position.set((width - WORLD.width * s) / 2, (height - WORLD.height * s) / 2);
    // Los nombres deben verse de 48 px en la pared (DISENO.md), sin importar la escala del mundo.
    for (const dot of this.dots.values()) dot.label.scale.set(1 / s);
  }

  /** Las tarjetas validadas de la sala (llegan aparte de la foto, solo al cambiar). */
  setCards(cards: Record<string, PlayerCard>): void {
    this.cards = cards;
    if (this.last) for (const p of this.last.players) this.upsert(p);
  }

  update(snapshot: RoomSnapshot): void {
    this.last = snapshot;
    this.receivedAt = performance.now();
    const seen = new Set<string>();
    for (const p of snapshot.players) {
      seen.add(p.id);
      this.upsert(p);
    }
    for (const [id, dot] of this.dots) {
      if (!seen.has(id)) {
        dot.avatar?.texture.destroy(true);
        dot.root.destroy({ children: true });
        this.dots.delete(id);
      }
    }
  }

  private upsert(p: PlayerView): void {
    const key = `${p.look.color}|${p.look.shape}|${p.name}`;
    let dot = this.dots.get(p.id);
    if (!dot) {
      const root = new Container();
      const shape = new Graphics();
      const label = new Text({
        text: '',
        style: { fontFamily: 'IBM Plex Mono', fontWeight: '700', fontSize: 48, fill: '#F2F2F2' },
      });
      label.anchor.set(0.5, 0);
      label.scale.set(1 / this.world.scale.x);
      root.addChild(shape, label);
      this.world.addChild(root);
      dot = { root, shape, label, key: '', avatar: null, avatarKey: '' };
      this.dots.set(p.id, dot);
    }
    if (dot.key !== key) {
      const color = cssColor(p.look.color);
      drawShape(dot.shape, p.look.shape, DOT_RADIUS, color);
      dot.label.text = p.name;
      dot.label.style.fill = color;
      dot.key = key;
    }
    const card = this.cards[p.id];
    const avatarKey = card ? `${p.look.color}|${card.avatar}|${card.frame}` : '';
    if (dot.avatarKey !== avatarKey) {
      dot.avatar?.texture.destroy(true);
      dot.avatar?.destroy();
      dot.avatar = null;
      if (card) {
        const c = document.createElement('canvas');
        c.width = c.height = 96;
        drawCardBadge(c, card, cssColor(p.look.color));
        const tex = Texture.from(c);
        tex.source.scaleMode = 'nearest';
        dot.avatar = new Sprite(tex);
        dot.avatar.anchor.set(0.5);
        dot.avatar.width = dot.avatar.height = AVATAR_W;
        dot.root.addChild(dot.avatar);
      }
      dot.avatarKey = avatarKey;
    }
    dot.root.alpha = p.connected ? 1 : 0.3;
  }

  /** Cada cuadro: posición de la foto + anticipación con la velocidad (sin esperar al próximo tick). */
  private frame(): void {
    if (!this.last) return;
    const dt = Math.min((performance.now() - this.receivedAt) / 1000, MAX_PREDICT_S);
    for (const p of this.last.players) {
      const dot = this.dots.get(p.id);
      if (!dot) continue;
      const x = clamp(p.x + p.vx * dt, DOT_RADIUS, WORLD.width - DOT_RADIUS);
      const y = clamp(p.y + p.vy * dt, DOT_RADIUS, WORLD.height - DOT_RADIUS);
      dot.root.position.set(x, y);
      placeLabel(dot.label, x, y);
      // El avatar a la izquierda del punto; pegado al borde izquierdo, a la derecha.
      if (dot.avatar) dot.avatar.x = x - DOT_RADIUS * 1.4 - AVATAR_W / 2 < 0 ? DOT_RADIUS * 1.4 + AVATAR_W / 2 : -(DOT_RADIUS * 1.4 + AVATAR_W / 2);
    }
  }
}

/** El nombre nunca se sale del campo: se corre a los lados y, abajo del todo, pasa arriba del punto. */
function placeLabel(label: Text, x: number, y: number): void {
  const half = label.width / 2;
  label.x = clamp(x, half, WORLD.width - half) - x;
  const below = DOT_RADIUS * 1.35;
  const fitsBelow = y + below + label.height <= WORLD.height;
  label.y = fitsBelow ? below : -below - label.height;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}
