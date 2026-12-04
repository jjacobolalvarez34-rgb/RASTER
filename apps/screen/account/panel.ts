// Ventana "Cuenta" del inicio (D-027): entrar, crear cuenta, ver el plan y cerrar sesión.
// Se maneja con teclado y mouse (escribir un correo con un mando no tiene sentido). Esc cierra.

import { ACCOUNT_TYPE_NAME, Auth, AuthError, isEmail, PLAN_NAME } from './auth.ts';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export class AccountPanel {
  readonly auth = new Auth(import.meta.env.VITE_SUPABASE_URL ?? '', import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '');
  private readonly el: HTMLElement;
  private busy = false;

  constructor(
    host: HTMLElement,
    private readonly onStatus: (text: string) => void,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'account';
    this.el.hidden = true;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-modal', 'true');
    this.el.setAttribute('aria-label', 'Cuenta');
    this.el.dataset.testid = 'account';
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
    void this.refreshStatus();
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  open(): void {
    this.el.hidden = false;
    void this.render();
  }

  close(): void {
    this.el.hidden = true;
    void this.refreshStatus();
  }

  /** Texto corto para el menú del inicio ("Gratis · ana@correo.com"). */
  private async refreshStatus(): Promise<void> {
    const s = this.auth.session;
    if (!this.auth.configured) return this.onStatus('Sin configurar en esta versión');
    if (!s) return this.onStatus('Inicia sesión o crea tu cuenta');
    const p = await this.auth.profile();
    this.onStatus(`${PLAN_NAME[p.plan]} · ${s.email}`);
  }

  private frame(inner: string): void {
    this.el.innerHTML = `<div class="account-box">
      <header class="account-head"><p class="account-kicker">RASTER · Cuenta</p><button type="button" class="account-x" aria-label="Cerrar" data-act="close">Esc</button></header>
      ${inner}
    </div>`;
    this.el.querySelector<HTMLElement>('[data-act="close"]')?.addEventListener('click', () => this.close());
  }

  private async render(note = ''): Promise<void> {
    if (!this.auth.configured) {
      this.frame(`<h2>Cuenta</h2><p class="account-text">Esta versión de RASTER no tiene cuentas configuradas. Todo lo demás funciona igual, sin internet.</p>`);
      return;
    }
    const s = this.auth.session;
    if (!s) return this.renderForm(note);
    this.frame(`<h2>Tu cuenta</h2><p class="account-text">Cargando…</p>`);
    const p = await this.auth.profile();
    if (!this.isOpen) return;
    this.frame(`
      <h2>Tu cuenta</h2>
      <dl class="account-data">
        <dt>Correo</dt><dd>${esc(s.email)}</dd>
        <dt>Plan</dt><dd><span class="account-plan account-plan-${p.plan}">${PLAN_NAME[p.plan]}</span></dd>
        <dt>Tipo de cuenta</dt><dd>${esc(ACCOUNT_TYPE_NAME[p.accountType] ?? p.accountType)}</dd>
      </dl>
      <p class="account-text">${
        p.plan === 'pro'
          ? 'Tienes la versión Pro.'
          : 'Con Gratis tienes todo RASTER en tu red, sin internet. Pro (próximamente): jugar desde cualquier red, récords y calibraciones en la nube.'
      }</p>
      ${note ? `<p class="account-note">${esc(note)}</p>` : ''}
      <div class="account-actions"><button type="button" class="account-btn" data-act="out">Cerrar sesión</button><button type="button" class="account-btn account-btn-main" data-act="close2">Listo</button></div>`);
    this.el.querySelector<HTMLElement>('[data-act="out"]')?.addEventListener('click', async () => {
      await this.auth.signOut();
      void this.render('Sesión cerrada.');
      void this.refreshStatus();
    });
    const done = this.el.querySelector<HTMLElement>('[data-act="close2"]');
    done?.addEventListener('click', () => this.close());
    done?.focus();
  }

  private renderForm(note: string): void {
    this.frame(`
      <h2>Entra a tu cuenta</h2>
      <p class="account-text">La cuenta es opcional: RASTER funciona igual sin ella.</p>
      <form class="account-form" novalidate>
        <label>Correo<input name="email" type="email" autocomplete="email" required></label>
        <label>Contraseña<input name="password" type="password" autocomplete="current-password" minlength="6" required></label>
        <p class="account-note" role="status" aria-live="polite">${esc(note)}</p>
        <div class="account-actions">
          <button type="button" class="account-btn" data-act="signup">Crear cuenta</button>
          <button type="submit" class="account-btn account-btn-main">Entrar</button>
        </div>
      </form>`);
    const form = this.el.querySelector('form')!;
    const email = form.querySelector<HTMLInputElement>('[name=email]')!;
    const password = form.querySelector<HTMLInputElement>('[name=password]')!;
    const status = form.querySelector<HTMLElement>('.account-note')!;
    const run = async (kind: 'in' | 'up') => {
      if (this.busy) return;
      if (!isEmail(email.value)) {
        status.textContent = 'Escribe un correo válido.';
        email.focus();
        return;
      }
      if (password.value.length < 6) {
        status.textContent = 'La contraseña debe tener al menos 6 caracteres.';
        password.focus();
        return;
      }
      this.busy = true;
      status.textContent = kind === 'in' ? 'Entrando…' : 'Creando la cuenta…';
      try {
        if (kind === 'in') {
          await this.auth.signIn(email.value, password.value);
          await this.render();
        } else {
          const { session } = await this.auth.signUp(email.value, password.value);
          if (session) await this.render('¡Cuenta creada!');
          else status.textContent = 'Cuenta creada. Te llegó un correo para confirmarla: toca el enlace y después entra aquí.';
        }
        void this.refreshStatus();
      } catch (e) {
        status.textContent = e instanceof AuthError ? e.message : 'Algo salió mal. Prueba otra vez.';
      } finally {
        this.busy = false;
      }
    };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      void run('in');
    });
    form.querySelector<HTMLElement>('[data-act="signup"]')?.addEventListener('click', () => void run('up'));
    email.focus();
  }
}
