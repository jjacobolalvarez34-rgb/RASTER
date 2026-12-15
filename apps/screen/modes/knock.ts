/**
 * Pantalla de otra red que pide entrar a esta sala (D-085). Sale encima de todo en la pantalla
 * del anfitrión: A o Enter la deja entrar, B o Esc no. Si llegan varias, de a una.
 * Sin esto, cualquiera en el wifi del bar podía abrir la pantalla y empezar o pausar juegos.
 */
import type { ScreenKnock } from '@raster/shared';

export interface KnockOptions {
  answer: (id: string, ok: boolean) => void;
}

export class KnockPrompt {
  private readonly el: HTMLElement;
  private readonly fromEl: HTMLElement;
  private queue: ScreenKnock[] = [];

  constructor(
    parent: HTMLElement,
    private readonly opts: KnockOptions,
  ) {
    this.el = document.createElement('section');
    this.el.className = 'knock';
    this.el.hidden = true;
    this.el.setAttribute('role', 'alertdialog');
    this.el.setAttribute('aria-label', 'Otra pantalla pide entrar');
    this.el.dataset.testid = 'knock';
    this.el.innerHTML = `
      <div class="knock-box">
        <p class="knock-kicker">RASTER</p>
        <h2 class="knock-title">Otra pantalla pide entrar</h2>
        <p class="knock-line">Desde <b class="knock-from" data-testid="knock-from"></b>. Si es tu amigo, déjala entrar: verá esta sala y podrá jugar.</p>
        <div class="knock-actions">
          <button type="button" class="knock-btn is-yes" data-testid="knock-yes">A o Enter: dejarla</button>
          <button type="button" class="knock-btn" data-testid="knock-no">B o Esc: no</button>
        </div>
      </div>`;
    this.fromEl = this.el.querySelector('.knock-from')!;
    this.el.querySelector('.is-yes')!.addEventListener('click', () => this.reply(true));
    this.el.querySelector('[data-testid="knock-no"]')!.addEventListener('click', () => this.reply(false));
    parent.append(this.el);
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  add(knock: ScreenKnock): void {
    if (this.queue.some((k) => k.id === knock.id)) return;
    this.queue.push(knock);
    this.show();
  }

  /** Ya lo respondieron en otro lado (el panel) o se fue. */
  remove(id: string): void {
    this.queue = this.queue.filter((k) => k.id !== id);
    this.show();
  }

  reply(ok: boolean): void {
    const knock = this.queue.shift();
    if (knock) this.opts.answer(knock.id, ok);
    this.show();
  }

  private show(): void {
    const knock = this.queue[0];
    this.el.hidden = !knock;
    if (knock) this.fromEl.textContent = knock.from || 'otra red';
  }
}
