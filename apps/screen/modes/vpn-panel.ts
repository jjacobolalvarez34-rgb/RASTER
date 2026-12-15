// "Con un amigo (VPN)" (D-074): jugar con alguien de otra casa sin servidor en internet. Los dos
// computadores están en la misma VPN (Tailscale, ZeroTier, Radmin…); uno es el anfitrión y la
// pantalla del otro entra a su sala por la dirección de la VPN. Esta ventana muestra las dos cosas:
// la dirección y la sala de este equipo (para que el amigo entre), y el formulario para entrar a la
// sala de otro. Se maneja con mando (cruz, A, B), teclado o mouse; los campos abren el teclado en
// pantalla con A.

import { moveFocusIn, type PadDir } from '../input/pad-focus.ts';

export interface VpnInfo {
  roomCode: string;
  vpn: { address: string; kind: string }[];
  /** Puerto del servidor de este equipo (el que el amigo pone después de la dirección). */
  serverPort: number;
  /** Puerto de esta página (para el enlace de navegador). */
  pagePort: string;
}

/** Enlace para entrar desde un navegador, sin instalar nada. */
export function browserLink(address: string, info: VpnInfo): string {
  return `http://${address}${info.pagePort ? `:${info.pagePort}` : ''}/?sala=${info.roomCode}&remota=1`;
}

/** Dirección para abrir la pantalla remota desde el RASTER del amigo (lo que pide el formulario). */
export function joinSearch(server: string, room: string): string | null {
  const s = server.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  const r = room.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^[a-z0-9.-]+(:\d{1,5})?$/i.test(s) || r.length < 4) return null;
  const p = new URLSearchParams({ modo: 'consola', servidor: s, sala: r });
  return `?${p.toString()}`;
}

const FOCUSABLE = 'button:not([disabled]), input:not([type="hidden"])';

export class VpnPanel {
  private readonly el = document.createElement('div');

  constructor(
    host: HTMLElement,
    private readonly info: () => VpnInfo | null,
    private readonly go: (search: string) => void = (search) => location.assign(search),
  ) {
    this.el.className = 'account vpn';
    this.el.hidden = true;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-modal', 'true');
    this.el.setAttribute('aria-label', 'Con un amigo');
    this.el.dataset.testid = 'vpn-panel';
    host.append(this.el);
    this.el.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        this.close();
      }
    });
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.close();
    });
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  open(): void {
    this.render();
    this.el.hidden = false;
    this.el.querySelector<HTMLElement>('[data-act="join"]')?.focus();
  }

  close(): void {
    this.el.hidden = true;
  }

  /** Mando: la cruz mueve el foco, A elige (en un campo abre el teclado en pantalla), B cierra. */
  onPad(button: string, pressed: boolean): boolean {
    if (!this.isOpen) return false;
    if (!pressed) return true;
    if (button === 'b') this.close();
    else if (button === 'a') (document.activeElement as HTMLElement | null)?.click();
    else if (button === 'up' || button === 'down' || button === 'left' || button === 'right') moveFocusIn(this.el, button as PadDir, FOCUSABLE);
    return true;
  }

  private render(): void {
    const info = this.info();
    const box = document.createElement('div');
    box.className = 'account-box';
    box.innerHTML = `<header class="account-head"><p class="account-kicker">RASTER · Con un amigo</p><button type="button" class="account-x" aria-label="Cerrar" data-act="close">Esc</button></header>
      <h2>Jugar con alguien de otra casa</h2>
      <p class="account-text">Los dos computadores en la misma VPN (Tailscale es gratis). Uno es el anfitrión: el otro ve la partida en su pared y juega con sus mandos.</p>
      <section class="vpn-host" data-testid="vpn-host"></section>
      <form class="account-form vpn-join" data-testid="vpn-join">
        <p class="account-kicker">Entrar a la sala de tu amigo</p>
        <label>Dirección de tu amigo <input name="server" autocomplete="off" spellcheck="false" placeholder="100.101.5.9" data-testid="vpn-server"></label>
        <label>Sala <input name="room" autocomplete="off" spellcheck="false" maxlength="6" placeholder="ABCD" data-testid="vpn-room"></label>
        <p class="account-note" data-testid="vpn-error" hidden></p>
        <div class="account-actions"><button type="submit" class="account-btn account-btn-main" data-act="join">Entrar</button></div>
      </form>`;
    const hostEl = box.querySelector<HTMLElement>('.vpn-host')!;
    if (!info) {
      hostEl.innerHTML = '<p class="account-note">Conectando con el servidor…</p>';
    } else if (!info.vpn.length) {
      hostEl.innerHTML = `<p class="account-kicker">Que tu amigo entre aquí</p>
        <p class="account-text">No hay una VPN en este equipo. Instala Tailscale en los dos computadores, entra con la misma cuenta y vuelve a abrir esto: aquí sale la dirección.</p>`;
    } else {
      const kicker = document.createElement('p');
      kicker.className = 'account-kicker';
      kicker.textContent = 'Que tu amigo entre aquí';
      hostEl.append(kicker);
      for (const v of info.vpn) {
        const row = document.createElement('p');
        row.className = 'vpn-address';
        row.dataset.testid = 'vpn-address';
        const b = document.createElement('b');
        b.textContent = `${v.address}${info.serverPort ? `:${info.serverPort}` : ''}`;
        const small = document.createElement('small');
        small.textContent = ` ${v.kind} · sala ${info.roomCode}`;
        row.append(b, small);
        hostEl.append(row);
      }
      const how = document.createElement('p');
      how.className = 'account-text';
      how.textContent = `En su RASTER: Catálogo > Con un amigo, y escribe esta dirección y la sala. Sin RASTER, en su navegador: ${browserLink(info.vpn[0]!.address, info)}`;
      hostEl.append(how);
    }
    const form = box.querySelector<HTMLFormElement>('form')!;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(form);
      const search = joinSearch(String(data.get('server') ?? ''), String(data.get('room') ?? ''));
      const err = box.querySelector<HTMLElement>('[data-testid="vpn-error"]')!;
      if (!search) {
        err.textContent = 'Escribe la dirección de tu amigo (por ejemplo 100.101.5.9) y el código de su sala.';
        err.hidden = false;
        return;
      }
      this.go(search);
    });
    box.querySelector('[data-act="close"]')!.addEventListener('click', () => this.close());
    this.el.replaceChildren(box);
  }
}
