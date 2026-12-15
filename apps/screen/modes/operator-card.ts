/**
 * Tarjeta del panel del operador en la pantalla (tecla O, en el Inicio o en el Modo Fiesta).
 *
 * Con un solo monitor (laptop o mini PC conectado al proyector) no hay dónde ver la clave del
 * panel: solo salía en la consola. Como el botón de menú de RASTER en Android, esto muestra el QR
 * al panel y la clave durante 20 segundos. El servidor solo la entrega a una pantalla que corre en
 * el mismo equipo (D-080), y la tarjeta avisa que se ve en la pared.
 */

export interface OperatorInfo {
  url: string;
  key: string;
}

export interface OperatorCardOptions {
  /** Pide la dirección y la clave al servidor (null si esta pantalla no es la del equipo). */
  info: () => Promise<OperatorInfo | null>;
  qr: (url: string) => string;
  /** Aviso corto cuando no se puede mostrar. */
  toast: (text: string) => void;
}

export const OPERATOR_CARD_SECONDS = 20;

export class OperatorCard {
  private readonly el: HTMLElement;
  private timer = 0;
  private left = 0;

  constructor(
    parent: HTMLElement,
    private readonly opts: OperatorCardOptions,
  ) {
    this.el = document.createElement('section');
    this.el.className = 'opcard';
    this.el.hidden = true;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', 'Panel del operador');
    this.el.dataset.testid = 'operator-card';
    this.el.innerHTML = `
      <div class="opcard-box">
        <h2 class="opcard-title">Panel del operador</h2>
        <div class="opcard-qr" data-testid="operator-card-qr"></div>
        <p class="opcard-line">Escanéalo con <b>tu</b> celular, en la misma red wifi, o abre</p>
        <p class="opcard-url" data-testid="operator-card-url"></p>
        <p class="opcard-line">Clave <b class="opcard-key" data-testid="operator-card-key"></b></p>
        <p class="opcard-warn">Se ve en la pared: ciérralo apenas lo abras. Se cierra solo en <span class="opcard-left"></span> s · Esc o O: cerrar</p>
      </div>`;
    parent.append(this.el);
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  async toggle(): Promise<void> {
    if (this.isOpen) return this.close();
    const info = await this.opts.info().catch(() => null);
    if (!info) {
      this.opts.toast('El panel del operador se abre desde el equipo que corre RASTER.');
      return;
    }
    this.el.querySelector('.opcard-qr')!.innerHTML = this.opts.qr(info.url);
    const u = new URL(info.url);
    this.el.querySelector('.opcard-url')!.textContent = `${u.host}${u.pathname.replace(/\/$/, '')}`;
    this.el.querySelector('.opcard-key')!.textContent = info.key;
    this.el.hidden = false;
    this.left = OPERATOR_CARD_SECONDS;
    this.tick();
    window.clearInterval(this.timer);
    this.timer = window.setInterval(() => {
      this.left--;
      if (this.left <= 0) this.close();
      else this.tick();
    }, 1000);
  }

  close(): void {
    window.clearInterval(this.timer);
    this.el.hidden = true;
    // Que la clave no quede en la página escondida.
    this.el.querySelector('.opcard-qr')!.innerHTML = '';
    this.el.querySelector('.opcard-key')!.textContent = '';
  }

  private tick(): void {
    this.el.querySelector('.opcard-left')!.textContent = String(this.left);
  }
}
