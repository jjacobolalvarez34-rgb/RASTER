// "Mi tarjeta" en el celular (D-067, docs/PERFIL.md): cómo te ve la pared. Avatar de píxeles hecho
// con el dedo (o uno de muestra), marco, letra del nombre, fondo y entrada. Se guarda en el celular
// (funciona sin cuenta y sin internet) y se manda al entrar y al cambiar; el servidor la valida.

import {
  AVATAR_INKS,
  AVATAR_SIZE,
  cardOptions,
  choosePiece,
  DEFAULT_CARD,
  INK_HEX,
  isAvatar,
  SAMPLE_AVATARS,
  validateCard,
  cleanBadges,
  isBadgeKey,
  type CardSection,
  type PlayerCard,
} from '@raster/shared';
import { drawCardBadge, drawPlayerCard } from '@raster/brand';

const KEY = 'raster.card';
const OWNED_KEY = 'raster.badges';
const BADGE_KEY = 'raster.badgeKey';

/**
 * Insignias que este celular ganó (D-099), juntando las de cada RASTER donde jugó. Cada RASTER
 * igual revisa con su propia lista antes de mostrarlas en la pared.
 */
export function savedOwned(): string[] {
  try {
    return cleanBadges(JSON.parse(localStorage.getItem(OWNED_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

/** Suma las que manda el servidor; devuelve la lista completa. */
export function addOwned(list: readonly string[]): string[] {
  const all = cleanBadges([...savedOwned(), ...list]);
  try {
    localStorage.setItem(OWNED_KEY, JSON.stringify(all));
  } catch {
    /* sin almacenamiento: vale para esta vez */
  }
  return all;
}

/** La llave de insignias de este celular (se crea la primera vez y no sale de aquí salvo al unirse). */
export function badgeKey(): string | undefined {
  try {
    const old = localStorage.getItem(BADGE_KEY);
    if (isBadgeKey(old)) return old;
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    const key = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(BADGE_KEY, key);
    return key;
  } catch {
    return undefined;
  }
}

export function savedCard(): PlayerCard {
  try {
    return validateCard(JSON.parse(localStorage.getItem(KEY) ?? 'null'), savedOwned());
  } catch {
    return { ...DEFAULT_CARD };
  }
}

type Tab = 'avatar' | 'estilo' | 'insignias';
const TABS: { id: Tab; label: string }[] = [
  { id: 'avatar', label: 'Avatar' },
  { id: 'estilo', label: 'Estilo' },
  { id: 'insignias', label: 'Insignias' },
];

export class CardPanel {
  private readonly el = document.createElement('div');
  private readonly preview = document.createElement('canvas');
  private readonly grid = document.createElement('canvas');
  private card = savedCard();
  /** Lo que se está pintando (puede quedar vacío un momento; solo se guarda si tiene algo). */
  private avatar = this.card.avatar;
  private ink = 1;
  private tab: Tab = 'avatar';
  private color = '#F2F2F2';
  private name = '';
  private raf = 0;
  private enterAt = 0;
  private sendTimer = 0;

  constructor(
    host: HTMLElement,
    private readonly send: (card: PlayerCard) => void,
  ) {
    this.el.className = 'tank-panel card-panel';
    this.el.hidden = true;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', 'Mi tarjeta');
    this.el.dataset.testid = 'card-panel';
    host.append(this.el);
    this.grid.addEventListener('pointerdown', (e) => this.stroke(e));
  }

  get current(): PlayerCard {
    return this.card;
  }

  /** `color`: el de su mesa (valor CSS ya resuelto); `name`: como sale en la pared. */
  open(color: string, name: string): void {
    this.color = color;
    this.name = name || 'Tu nombre';
    if (!isAvatar(this.avatar)) this.avatar = this.card.avatar;
    this.render();
    this.el.hidden = false;
    this.enterAt = performance.now();
    const loop = (t: number) => {
      const w = this.preview.clientWidth;
      if (w && this.preview.width !== Math.round(w * devicePixelRatio)) {
        this.preview.width = Math.round(w * devicePixelRatio);
        this.preview.height = Math.round(this.preview.clientHeight * devicePixelRatio);
      }
      drawPlayerCard(this.preview, { ...this.card, avatar: isAvatar(this.avatar) ? this.avatar : this.card.avatar }, this.name, this.color, t / 1000, Math.min(1, (t - this.enterAt) / 700));
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  /** Si está abierto, se vuelve a dibujar (llegaron insignias nuevas). */
  refresh(): void {
    if (!this.el.hidden) this.render();
  }

  close(): void {
    if (this.el.hidden) return;
    this.el.hidden = true;
    cancelAnimationFrame(this.raf);
    this.flush();
  }

  private save(next: PlayerCard, now = false): void {
    this.card = next;
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* sin almacenamiento: vale para esta vez */
    }
    clearTimeout(this.sendTimer);
    if (now) this.send(next);
    else this.sendTimer = window.setTimeout(() => this.send(this.card), 400);
  }

  private flush(): void {
    if (!this.sendTimer) return;
    clearTimeout(this.sendTimer);
    this.sendTimer = 0;
    this.send(this.card);
  }

  private setAvatar(a: string): void {
    this.avatar = a;
    if (isAvatar(a)) this.save({ ...this.card, avatar: a });
    this.drawGrid();
  }

  /** Pintar con el dedo: tocar una celda del mismo color la borra; arrastrar sigue igual. */
  private stroke(e: PointerEvent): void {
    e.preventDefault();
    const cellAt = (ev: PointerEvent) => {
      const r = this.grid.getBoundingClientRect();
      return { x: Math.floor(((ev.clientX - r.left) / r.width) * AVATAR_SIZE), y: Math.floor(((ev.clientY - r.top) / r.height) * AVATAR_SIZE) };
    };
    const first = cellAt(e);
    const ink = Number(this.avatar[first.y * AVATAR_SIZE + first.x]) === this.ink ? 0 : this.ink;
    const paint = (c: { x: number; y: number }) => {
      if (c.x < 0 || c.y < 0 || c.x >= AVATAR_SIZE || c.y >= AVATAR_SIZE) return;
      const i = c.y * AVATAR_SIZE + c.x;
      if (Number(this.avatar[i]) !== ink) this.setAvatar(this.avatar.slice(0, i) + ink + this.avatar.slice(i + 1));
    };
    paint(first);
    this.grid.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => paint(cellAt(ev));
    const up = () => {
      this.grid.removeEventListener('pointermove', move);
      this.grid.removeEventListener('pointerup', up);
      this.grid.removeEventListener('pointercancel', up);
    };
    this.grid.addEventListener('pointermove', move);
    this.grid.addEventListener('pointerup', up);
    this.grid.addEventListener('pointercancel', up);
  }

  private drawGrid(): void {
    const ctx = this.grid.getContext('2d');
    if (!ctx) return;
    const S = this.grid.width;
    const c = S / AVATAR_SIZE;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < this.avatar.length; i++) {
      const v = Number(this.avatar[i]);
      const x = (i % AVATAR_SIZE) * c;
      const y = Math.floor(i / AVATAR_SIZE) * c;
      if (v) {
        ctx.fillStyle = v === 1 ? this.color : INK_HEX[v]!;
        ctx.fillRect(x, y, c, c);
      }
    }
    // Líneas de la grilla, tenues.
    ctx.strokeStyle = '#1F1F22';
    ctx.lineWidth = 1;
    for (let k = 1; k < AVATAR_SIZE; k++) {
      ctx.beginPath();
      ctx.moveTo(Math.round(k * c) + 0.5, 0);
      ctx.lineTo(Math.round(k * c) + 0.5, S);
      ctx.moveTo(0, Math.round(k * c) + 0.5);
      ctx.lineTo(S, Math.round(k * c) + 0.5);
      ctx.stroke();
    }
  }

  private button(label: string, onClick: () => void, cls = 'card-chip'): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }

  private render(): void {
    const box = document.createElement('div');
    box.className = 'tank-box card-box';
    const h = document.createElement('h2');
    h.textContent = 'Mi tarjeta';
    const note = document.createElement('p');
    note.className = 'tank-note';
    note.textContent = 'Así te ve la pared al entrar. El color es el de tu mesa.';
    this.preview.className = 'card-preview';
    this.preview.dataset.testid = 'card-preview';
    const tabs = document.createElement('div');
    tabs.className = 'card-tabs';
    tabs.setAttribute('role', 'tablist');
    for (const t of TABS) {
      const b = this.button(t.label, () => {
        this.tab = t.id;
        this.render();
      }, 'card-tab');
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(this.tab === t.id));
      b.dataset.testid = `card-tab-${t.id}`;
      tabs.append(b);
    }
    const body = document.createElement('div');
    body.className = 'card-body';
    if (this.tab === 'avatar') body.append(...this.avatarTab());
    else if (this.tab === 'estilo') body.append(...cardOptions(this.card, savedOwned()).filter((s) => s.key !== 'badges').map((s) => this.section(s)));
    else body.append(this.badgesTab());
    const done = this.button('Listo', () => this.close(), 'btn-primary');
    done.dataset.testid = 'card-done';
    const side = document.createElement('div');
    side.className = 'card-side';
    side.append(tabs, body);
    box.append(h, note, this.preview, side, done);
    this.el.replaceChildren(box);
    if (this.tab === 'avatar') this.drawGrid();
  }

  private avatarTab(): HTMLElement[] {
    const samples = document.createElement('div');
    samples.className = 'card-samples';
    for (const s of SAMPLE_AVATARS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'card-sample';
      b.setAttribute('aria-label', `Avatar: ${s.label}`);
      b.dataset.testid = `card-sample-${s.id}`;
      const c = document.createElement('canvas');
      c.width = c.height = 68;
      drawCardBadge(c, { ...this.card, avatar: s.avatar, frame: 'liso' }, this.color);
      b.append(c);
      b.addEventListener('click', () => this.setAvatar(s.avatar));
      samples.append(b);
    }
    this.grid.className = 'card-grid';
    this.grid.width = this.grid.height = AVATAR_SIZE * 24;
    this.grid.dataset.testid = 'card-grid';
    this.grid.setAttribute('aria-label', 'Grilla del avatar: toca para pintar');
    const inks = document.createElement('div');
    inks.className = 'card-inks';
    inks.setAttribute('role', 'radiogroup');
    inks.setAttribute('aria-label', 'Tinta');
    AVATAR_INKS.forEach((label, i) => {
      if (i === 0) return;
      const b = this.button('', () => {
        this.ink = i;
        inks.querySelectorAll('button').forEach((x, k) => x.setAttribute('aria-checked', String(k + 1 === i)));
      }, 'card-ink');
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(this.ink === i));
      b.setAttribute('aria-label', `Tinta: ${label}`);
      b.style.setProperty('--ink', i === 1 ? this.color : INK_HEX[i]!);
      inks.append(b);
    });
    const clear = this.button('Borrar todo', () => this.setAvatar('0'.repeat(AVATAR_SIZE * AVATAR_SIZE)), 'card-chip');
    const hint = document.createElement('p');
    hint.className = 'tank-note';
    hint.textContent = 'Toca para pintar; tocar el mismo color lo borra.';
    const tools = document.createElement('div');
    tools.className = 'card-tools';
    tools.append(inks, clear);
    return [samples, this.grid, tools, hint];
  }

  private section(s: CardSection): HTMLElement {
    const wrap = document.createElement('fieldset');
    wrap.className = 'card-section';
    const legend = document.createElement('legend');
    legend.textContent = s.label;
    wrap.append(legend);
    for (const o of s.options) {
      const b = this.button(o.label, () => {
        this.save(choosePiece(this.card, s.key, o.id, savedOwned()), true);
        if (s.key === 'entrance') this.enterAt = performance.now();
        this.render();
      });
      b.setAttribute('aria-pressed', String(o.selected));
      b.dataset.testid = `card-${s.key}-${o.id}`;
      wrap.append(b);
    }
    return wrap;
  }

  private badgesTab(): HTMLElement {
    const list = document.createElement('ul');
    list.className = 'card-badges';
    const owned = savedOwned();
    const sec = cardOptions(this.card, owned).find((s) => s.key === 'badges')!;
    for (const o of sec.options) {
      const li = document.createElement('li');
      li.className = o.owned ? 'is-owned' : 'is-locked';
      li.dataset.testid = `card-badge-${o.id}`;
      const b = document.createElement('b');
      b.textContent = o.label;
      const p = document.createElement('span');
      p.textContent = o.owned ? (o.selected ? 'A la vista' : 'La tienes: toca para mostrarla') : o.how ?? '';
      li.append(b, p);
      if (o.owned) {
        // D-099: las ganadas se prenden y apagan (hasta 3 a la vista).
        li.setAttribute('role', 'button');
        li.setAttribute('aria-pressed', String(o.selected));
        li.tabIndex = 0;
        li.addEventListener('click', () => {
          this.save(choosePiece(this.card, 'badges', o.id, owned), true);
          this.render();
        });
      }
      list.append(li);
    }
    const note = document.createElement('li');
    note.className = 'card-badges-note';
    note.textContent = 'Se ganan jugando SLATER.IO, STICKBRAWL y TANKS TANKS. Se muestran hasta 3 en la tarjeta.';
    list.append(note);
    return list;
  }
}
