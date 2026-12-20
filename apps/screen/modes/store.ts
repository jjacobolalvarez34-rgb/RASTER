// Tienda de juegos (D-032) en la pantalla: la lista del catálogo con lo que ya está bajado.
// Se maneja con mando (cruz + A; Y quita; B vuelve), teclado (flechas + Enter; Supr quita; Esc
// vuelve) o mouse. Bajar necesita internet; jugar lo bajado, no.

import type { StoreApp, StoreItem, StoreList, StoreProgress } from '@raster/shared';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const mb = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`);

export interface StoreViewOptions {
  /** Pide la lista al servidor. */
  list: (refresh: boolean) => Promise<StoreList | null>;
  install: (id: string) => void;
  remove: (id: string) => void;
  /** Jugar un juego ya bajado (cierra la tienda). */
  play: (id: string) => void;
  /** Abrir una app que viene con RASTER, como Sonora (D-097). */
  openApp?: (id: string) => void;
}

type Row =
  | { kind: 'game'; item: StoreItem }
  /** Bajado pero ya no está en el catálogo (o sin internet). */
  | { kind: 'local'; id: string; name: string; version: string }
  /** App que viene con RASTER (D-097): se abre, no se baja ni se quita. */
  | { kind: 'app'; app: StoreApp };

const rowId = (r: Row) => (r.kind === 'game' ? r.item.id : r.kind === 'app' ? r.app.id : r.id);

export class StoreView {
  private readonly el = document.createElement('section');
  private readonly listEl = document.createElement('ul');
  private readonly status = document.createElement('p');
  private rows: Row[] = [];
  private sel = 0;
  private data: StoreList | null = null;
  private progress = new Map<string, StoreProgress>();
  private confirmRemove: string | null = null;
  private confirmTimer = 0;

  constructor(
    host: HTMLElement,
    private readonly opts: StoreViewOptions,
  ) {
    this.el.className = 'store';
    this.el.hidden = true;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-modal', 'true');
    this.el.setAttribute('aria-label', 'Tienda de juegos');
    this.el.dataset.testid = 'store';
    const head = document.createElement('header');
    head.className = 'store-head';
    head.innerHTML = '<p class="store-kicker">RASTER</p><h2 class="store-title">Tienda</h2>';
    this.status.className = 'store-status';
    this.status.setAttribute('role', 'status');
    this.listEl.className = 'store-list';
    this.listEl.setAttribute('role', 'listbox');
    this.listEl.dataset.testid = 'store-list';
    const help = document.createElement('p');
    help.className = 'store-help';
    help.textContent = 'Cruz o flechas: elegir · A o Enter: bajar o jugar · Y o Supr: quitar · B o Esc: volver';
    this.el.append(head, this.status, this.listEl, help);
    host.append(this.el);
    this.listEl.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      const li = t.closest<HTMLElement>('[data-i]');
      if (!li) return;
      this.select(Number(li.dataset.i));
      if (t.closest('[data-act="remove"]')) this.removeSelected();
      else if (t.closest('[data-act="main"]')) this.accept();
    });
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  async open(): Promise<void> {
    this.el.hidden = false;
    this.sel = 0;
    this.status.textContent = 'Buscando juegos…';
    this.render();
    await this.reload(true);
  }

  close(): void {
    this.el.hidden = true;
    this.confirmRemove = null;
  }

  private async reload(refresh = false): Promise<void> {
    const data = await this.opts.list(refresh);
    if (!this.isOpen) return;
    this.data = data;
    if (!data) this.status.textContent = 'Reconectando con el servidor…';
    else if (data.error) this.status.textContent = `${data.error}. Los juegos que ya bajaste funcionan igual.`;
    else this.status.textContent = data.games.length ? 'Los juegos que bajes se juegan sin internet.' : 'Todavía no hay juegos en la tienda.';
    this.render();
  }

  /** Llega el avance de una descarga. */
  onProgress(p: StoreProgress): void {
    this.progress.set(p.id, p);
    if (p.state === 'listo' || p.state === 'quitado') {
      this.progress.delete(p.id);
      void this.reload();
      return;
    }
    if (p.state === 'error') this.status.textContent = `No se pudo: ${p.error ?? 'error'}`;
    this.render();
  }

  move(delta: number): void {
    if (!this.rows.length) return;
    this.select((this.sel + delta + this.rows.length) % this.rows.length);
  }

  /** A o Enter: bajar, actualizar o jugar. */
  accept(): void {
    const row = this.rows[this.sel];
    if (!row) return;
    if (row.kind === 'app') {
      if (row.app.ready) this.opts.openApp?.(row.app.id);
      return;
    }
    const id = rowId(row);
    const busy = this.progress.get(id);
    if (busy && (busy.state === 'bajando' || busy.state === 'instalando')) return;
    if (row.kind === 'local' || (row.item.installed && row.item.installed === row.item.version)) {
      this.opts.play(id);
      return;
    }
    this.progress.set(id, { id, state: 'bajando', pct: 0 });
    this.render();
    this.opts.install(id);
  }

  /** Y o Supr: quitar (pregunta una vez). */
  removeSelected(): void {
    const row = this.rows[this.sel];
    if (!row || row.kind === 'app') return;
    const id = rowId(row);
    const installed = row.kind === 'local' || !!row.item.installed;
    if (!installed) return;
    if (this.confirmRemove !== id) {
      this.confirmRemove = id;
      clearTimeout(this.confirmTimer);
      this.confirmTimer = window.setTimeout(() => {
        this.confirmRemove = null;
        if (this.isOpen) this.render();
      }, 3000);
      this.render();
      return;
    }
    this.confirmRemove = null;
    this.opts.remove(id);
  }

  private select(i: number): void {
    this.sel = i;
    this.listEl.querySelectorAll('li').forEach((li, j) => li.classList.toggle('is-sel', j === i));
    this.listEl.querySelector('li.is-sel')?.scrollIntoView({ block: 'nearest' });
  }

  private render(): void {
    const data = this.data;
    const rows: Row[] = (data?.games ?? []).map((item) => ({ kind: 'game' as const, item }));
    for (const g of data?.installed ?? []) if (!rows.some((r) => r.kind === 'game' && r.item.id === g.id)) rows.push({ kind: 'local', ...g });
    for (const app of data?.apps ?? []) rows.push({ kind: 'app', app });
    this.rows = rows;
    this.sel = Math.min(this.sel, Math.max(0, rows.length - 1));
    this.listEl.innerHTML = rows
      .map((r, i) => {
        if (r.kind === 'app') return this.appRow(r.app, i);
        const id = rowId(r);
        const name = r.kind === 'game' ? r.item.name : r.name;
        const p = this.progress.get(id);
        const installed = r.kind === 'local' ? r.version : r.item.installed;
        const newer = r.kind === 'game' && !!installed && installed !== r.item.version;
        let main: string;
        let state: string;
        if (p && (p.state === 'bajando' || p.state === 'instalando')) {
          main = p.state === 'bajando' ? `Bajando ${p.pct} %` : 'Instalando…';
          state = 'is-busy';
        } else if (!installed) {
          main = r.kind === 'game' ? `Descargar · ${mb(r.item.size)}` : 'Descargar';
          state = 'is-new';
        } else if (newer) {
          main = `Actualizar a ${r.kind === 'game' ? r.item.version : ''}`;
          state = 'is-update';
        } else {
          main = 'Jugar';
          state = 'is-installed';
        }
        const meta =
          r.kind === 'game'
            ? [r.item.author ? `de ${r.item.author}` : '', r.item.players, `versión ${r.item.version}`].filter(Boolean).join(' · ')
            : `Bajado · versión ${r.version}`;
        const desc = r.kind === 'game' ? r.item.description : 'Ya no está en la tienda (o no hay internet).';
        const bar = p && p.state === 'bajando' ? `<i class="store-bar" style="--p:${p.pct}%"></i>` : '';
        const remove = installed
          ? `<button type="button" class="store-btn store-remove" data-act="remove" data-testid="store-remove-${esc(id)}">${this.confirmRemove === id ? '¿Quitar? otra vez' : 'Quitar'}</button>`
          : '';
        return `<li role="option" class="store-item ${state}${i === this.sel ? ' is-sel' : ''}" data-i="${i}" data-id="${esc(id)}" data-testid="store-item-${esc(id)}">
          <div class="store-info"><b class="store-name">${esc(name)}</b><small class="store-meta">${esc(meta)}</small><span class="store-desc">${esc(desc)}</span></div>
          <div class="store-actions"><button type="button" class="store-btn store-main" data-act="main" data-testid="store-main-${esc(id)}">${esc(main)}</button>${remove}</div>${bar}
        </li>`;
      })
      .join('');
  }

  private appRow(app: StoreApp, i: number): string {
    const meta = ['App', app.author ? `de ${app.author}` : '', 'viene con RASTER'].filter(Boolean).join(' · ');
    const main = app.ready ? 'Abrir' : 'No está en este equipo';
    return `<li role="option" class="store-item is-app ${app.ready ? 'is-installed' : 'is-missing'}${i === this.sel ? ' is-sel' : ''}" data-i="${i}" data-id="${esc(app.id)}" data-testid="store-item-${esc(app.id)}">
          <div class="store-info"><b class="store-name">${esc(app.name)}</b><small class="store-meta">${esc(meta)}</small><span class="store-desc">${esc(app.description)}</span></div>
          <div class="store-actions"><button type="button" class="store-btn store-main" data-act="main" data-testid="store-main-${esc(app.id)}"${app.ready ? '' : ' disabled'}>${esc(main)}</button></div>
        </li>`;
  }
}
