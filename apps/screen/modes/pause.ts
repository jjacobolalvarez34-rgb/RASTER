// Menú de pausa (Start del mando, P del teclado o el botón en pantalla): seguir, volver a empezar,
// ajustar la proyección, catálogo o inicio. Se maneja con mando (cruz + A, B o Start sigue),
// teclado (flechas + Enter, Esc sigue) o mouse.

export interface PauseItem {
  id: string;
  label: string;
  hint?: string;
}

export class PauseMenu {
  private readonly el = document.createElement('div');
  private readonly list = document.createElement('ul');
  private items: PauseItem[] = [];
  private sel = 0;

  constructor(
    host: HTMLElement,
    private readonly onPick: (id: string) => void,
  ) {
    this.el.className = 'pause';
    this.el.hidden = true;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-modal', 'true');
    this.el.setAttribute('aria-label', 'Pausa');
    this.el.dataset.testid = 'pause';
    const box = document.createElement('div');
    box.className = 'pause-box';
    box.innerHTML = '<p class="pause-kicker">RASTER</p><h2 class="pause-title">Pausa</h2>';
    this.list.className = 'pause-list';
    this.list.setAttribute('role', 'menu');
    const help = document.createElement('p');
    help.className = 'pause-help';
    help.textContent = 'Cruz o flechas: elegir · A o Enter: aceptar · Start, B o Esc: seguir';
    box.append(this.list, help);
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

  open(items: PauseItem[]): void {
    this.items = items;
    this.list.innerHTML = items
      .map(
        (it, i) =>
          `<li role="menuitem" data-id="${it.id}" data-i="${i}" data-testid="pause-${it.id}"><b>${it.label}</b>${it.hint ? `<small>${it.hint}</small>` : ''}</li>`,
      )
      .join('');
    this.el.hidden = false;
    this.select(0);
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
