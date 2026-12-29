// Menú de pausa (Start del mando, P del teclado o el botón en pantalla): seguir, volver a empezar,
// ajustar la proyección, catálogo o inicio. Se maneja con mando (cruz + A, B o Start sigue),
// teclado (flechas + Enter, Esc sigue) o mouse.

export interface PauseItem {
  id: string;
  label: string;
  hint?: string;
  /** Cuánto pesa: la que casi siempre se busca va grande; la que casi nunca, chica. */
  look?: 'main' | 'minor';
}

export class PauseMenu {
  private readonly el = document.createElement('div');
  private readonly list = document.createElement('ul');
  private items: PauseItem[] = [];
  private sel = 0;
  private readonly helpEl = document.createElement('p');
  private readonly controlsEl = document.createElement('p');
  private readonly defaultHelp: string;

  constructor(
    host: HTMLElement,
    private readonly onPick: (id: string) => void,
    look: { title?: string; help?: string; testid?: string } = {},
  ) {
    const title = look.title ?? 'Pausa';
    this.el.className = 'pause';
    this.el.hidden = true;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-modal', 'true');
    this.el.setAttribute('aria-label', title);
    this.el.dataset.testid = look.testid ?? 'pause';
    const box = document.createElement('div');
    box.className = 'pause-box';
    box.innerHTML = '<p class="pause-kicker">RASTER</p><h2 class="pause-title"></h2>';
    box.querySelector('.pause-title')!.textContent = title;
    this.list.className = 'pause-list';
    this.list.setAttribute('role', 'menu');
    const help = this.helpEl;
    help.className = 'pause-help';
    this.defaultHelp = look.help ?? 'Cruz o flechas: elegir · A o Enter: aceptar · Start, B o Esc: seguir';
    help.textContent = this.defaultHelp;
    // Cómo se juega lo que está en pantalla (cada juego da el suyo al abrir la pausa).
    this.controlsEl.className = 'pause-controls';
    this.controlsEl.dataset.testid = `${look.testid ?? 'pause'}-controls`;
    this.controlsEl.hidden = true;
    box.append(this.list, this.controlsEl, help);
    this.el.append(box);
    host.append(this.el);
    this.list.addEventListener('click', (e) => {
      const li = (e.target as HTMLElement).closest<HTMLElement>('[data-id]');
      if (li) this.onPick(li.dataset.id!);
    });
    this.list.addEventListener('pointermove', (e) => {
      const li = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
      if (li) this.select(Number(li.dataset.i));
    });
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  /** Cambia el título (un mismo menú sirve para dos pasos seguidos). */
  setTitle(title: string): void {
    this.el.setAttribute('aria-label', title);
    this.el.querySelector('.pause-title')!.textContent = title;
  }

  /** `controls`: cómo se juega lo que hay en pantalla (se muestra bajo el menú). */
  open(items: PauseItem[], first = 0, controls?: string): void {
    this.items = items;
    this.controlsEl.textContent = controls ?? '';
    this.controlsEl.hidden = !controls;
    this.list.innerHTML = items
      .map(
        (it, i) =>
          `<li role="menuitem"${it.look ? ` class="is-${it.look}"` : ''} data-id="${esc(it.id)}" data-i="${i}" data-testid="pause-${esc(it.id)}"><b>${esc(it.label)}</b>${it.hint ? `<small>${esc(it.hint)}</small>` : ''}</li>`,
      )
      .join('');
    this.el.hidden = false;
    this.select(Math.min(Math.max(first, 0), items.length - 1));
  }

  /** Cambia el texto de una opción sin cerrar el menú (ej. "Sonido: prendido" → "apagado"). */
  setLabel(id: string, label: string): void {
    const it = this.items.find((x) => x.id === id);
    if (!it) return;
    it.label = label;
    const b = this.list.querySelector<HTMLElement>(`[data-id="${esc(id)}"] b`);
    if (b) b.textContent = label;
  }

  close(): void {
    this.el.hidden = true;
  }

  move(delta: number): void {
    if (!this.items.length) return;
    this.select((this.sel + delta + this.items.length) % this.items.length);
  }

  accept(): void {
    const it = this.items[this.sel];
    if (it) this.onPick(it.id);
  }

  private select(i: number): void {
    this.sel = i;
    this.list.querySelectorAll('li').forEach((li, j) => li.classList.toggle('is-sel', j === i));
  }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
