// Ventana "Cuenta" del inicio (D-027): entrar, crear cuenta, ver el plan y cerrar sesión.
// Con Pro, además, el lugar en la nube (D-060): guardar la calibración de este equipo y traerla.
// Se maneja con teclado y mouse, o con el mando y el teclado en pantalla. Esc cierra.

import { moveFocusIn } from '../input/pad-focus.ts';
import { ACCOUNT_TYPE_NAME, Auth, AuthError, isEmail, PLAN_NAME } from './auth.ts';
import { ResultsCloud } from './results.ts';
import { VenueCloud } from './venues.ts';

/** Cómo llega el panel al lugar de este equipo (lo guarda el servidor de RASTER). */
export interface VenueBridge {
  exportVenue(): Promise<{ venue: string; data: unknown } | null>;
  importVenue(data: unknown): Promise<boolean>;
}

const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export class AccountPanel {
  readonly auth = new Auth(import.meta.env.VITE_SUPABASE_URL ?? '', import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '');
  private readonly el: HTMLElement;
  private busy = false;
  private readonly cloud = new VenueCloud(this.auth);
  /** Resultados en la nube (D-061): la pantalla le pasa cada partida que termina. */
  readonly results = new ResultsCloud(this.auth);

  constructor(
    host: HTMLElement,
    private readonly onStatus: (text: string) => void,
    private readonly venue: VenueBridge | null = null,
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

  /**
   * Mando (el teclado en pantalla va antes: si está abierto, B borra y Select lo cierra). La cruz
   * mueve el foco al control más cercano, A elige (sobre un campo, abre el teclado en pantalla) y
   * B cierra la ventana.
   */
  onPad(button: string, pressed: boolean): boolean {
    if (!this.isOpen) return false;
    if (!pressed) return true;
    if (button === 'b') this.close();
    else if (button === 'a') (document.activeElement as HTMLElement | null)?.click();
    else if (button === 'up' || button === 'down' || button === 'left' || button === 'right') moveFocusIn(this.el, button, 'button:not([disabled]), input:not([type="hidden"]), select, a[href]');
    return true;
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
          : 'Con Gratis tienes todo RASTER en tu red, sin internet. Con Pro guardas la calibración del lugar en la nube (y pronto: jugar desde cualquier red y récords en la nube).'
      }</p>
      ${
        p.plan === 'pro' && this.venue
          ? `<section class="account-cloud" data-testid="account-cloud">
        <h3>Lugar en la nube</h3>
        <p class="account-text">Guarda la calibración de este equipo (todos sus montajes) y tráela en otro.</p>
        <div class="account-actions"><button type="button" class="account-btn" data-act="cloud-save">Guardar este lugar</button><button type="button" class="account-btn" data-act="cloud-list">Traer de la nube</button></div>
        <ul class="account-venues" data-testid="account-venues"></ul>
        <p class="account-note" data-testid="account-cloud-note" role="status" aria-live="polite"></p>
        <h3>Récords en la nube</h3>
        <p class="account-text">Cada partida de esta pantalla se anota en tu cuenta (sin internet, se sube después).</p>
        <div class="account-actions"><button type="button" class="account-btn" data-act="cloud-best">Ver récords</button></div>
        <ol class="account-venues account-best" data-testid="account-best"></ol>
      </section>`
          : ''
      }
      ${note ? `<p class="account-note">${esc(note)}</p>` : ''}
      <div class="account-actions"><button type="button" class="account-btn" data-act="out">Cerrar sesión</button><button type="button" class="account-btn account-btn-main" data-act="close2">Listo</button></div>`);
    this.el.querySelector<HTMLElement>('[data-act="out"]')?.addEventListener('click', async () => {
      await this.auth.signOut();
      void this.render('Sesión cerrada.');
      void this.refreshStatus();
    });
    const done = this.el.querySelector<HTMLElement>('[data-act="close2"]');
    done?.addEventListener('click', () => this.close());
    this.wireCloud();
    done?.focus();
  }

  /** Botones del lugar en la nube (solo con Pro). */
  private wireCloud(): void {
    const box = this.el.querySelector<HTMLElement>('.account-cloud');
    const venue = this.venue;
    if (!box || !venue) return;
    const note = box.querySelector<HTMLElement>('.account-note')!;
    const list = box.querySelector<HTMLElement>('.account-venues')!;
    const work = async (text: string, job: () => Promise<string>) => {
      if (this.busy) return;
      this.busy = true;
      note.textContent = text;
      try {
        note.textContent = await job();
      } catch (e) {
        note.textContent = e instanceof AuthError ? e.message : 'Algo salió mal. Prueba otra vez.';
      } finally {
        this.busy = false;
      }
    };
    box.querySelector('[data-act="cloud-save"]')?.addEventListener('click', () =>
      void work('Guardando en la nube…', async () => {
        const v = await venue.exportVenue();
        if (!v) return 'No se pudo leer el lugar de este equipo: ¿está conectada la pantalla?';
        await this.cloud.save(v.venue, v.data);
        return `Guardado en la nube como «${v.venue}».`;
      }),
    );
    box.querySelector('[data-act="cloud-best"]')?.addEventListener('click', () =>
      void work('Buscando tus récords…', async () => {
        await this.results.flush();
        const best = await this.results.best(5);
        const ol = box.querySelector<HTMLElement>('.account-best')!;
        ol.replaceChildren(
          ...best.map((b) => {
            const li = document.createElement('li');
            const name = document.createElement('span');
            name.textContent = `${b.name} · ${b.game === 'trazo' ? 'STICKBRAWL' : 'SLATER.IO'}`;
            const pts = document.createElement('b');
            pts.textContent = String(b.points);
            const where = document.createElement('small');
            where.textContent = `${b.venue} · ${when(b.at)}`;
            li.append(name, pts, where);
            return li;
          }),
        );
        const waiting = this.results.pending;
        return (best.length ? 'Los mejores puntajes de tus lugares.' : 'Todavía no hay partidas en la nube.') + (waiting ? ` ${waiting} por subir cuando haya internet.` : '');
      }),
    );
    box.querySelector('[data-act="cloud-list"]')?.addEventListener('click', () =>
      void work('Buscando tus lugares…', async () => {
        const rows = await this.cloud.list();
        list.replaceChildren(
          ...rows.map((r) => {
            const li = document.createElement('li');
            const name = document.createElement('span');
            name.textContent = r.name;
            const date = document.createElement('small');
            date.textContent = when(r.updatedAt);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'account-btn';
            btn.textContent = 'Traer';
            btn.addEventListener('click', () => {
              // Primero confirma: lo de este equipo se reemplaza.
              if (btn.dataset.sure !== '1') {
                btn.dataset.sure = '1';
                btn.classList.add('is-sure');
                btn.textContent = '¿Reemplazar lo de este equipo?';
                return;
              }
              void work(`Trayendo «${r.name}»…`, async () => {
                const data = await this.cloud.load(r.name);
                if (!data) return 'Ese lugar ya no está en la nube.';
                return (await venue.importVenue(data)) ? `Listo: «${r.name}» quedó en este equipo.` : 'Lo guardado no sirve para este RASTER: no se cambió nada.';
              });
            });
            li.append(name, date, btn);
            return li;
          }),
        );
        return rows.length ? 'Elige cuál traer.' : 'Todavía no guardaste ningún lugar en la nube.';
      }),
    );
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
