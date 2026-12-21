// Ventana "Comunidad" del inicio (D-063). Siete partes:
//   Explorar     lo publicado, con vista previa como muro de LED; "Traer a mi RASTER" lo suma al Estudio.
//   Paredes y Preguntas (D-102)  las entradas de la web, para leerlas en la pared; se publica desde
//                el celular con el QR (o en la web).
//   Publicar     elegir un arte del Estudio, ponerle nombre, firma y licencia; queda en revisión.
//   Lo mío       lo publicado por esta cuenta y en qué estado está.
//   Por revisar  solo para moderadores: aprobar o rechazar artes, paredes y preguntas (D-103).
//   Archivo      abrir un .raster o guardar un arte o el lugar en un .raster (sin internet).
// Se maneja con mouse y teclado, o con el mando (la cruz mueve, A elige, B vuelve). Esc cierra.

import { decodePack, PACK_EXT, PACK_KIND_NAME, isLottieMime, isVideo, type StudioArt, type StudioAsset, type StudioState } from '@raster/shared';
import { moveFocusIn, type PadDir } from '../input/pad-focus.ts';
import { AuthError, type Auth } from './auth.ts';
import {
  AUTHOR_MAX,
  CommunityCloud,
  DESCRIPTION_MAX,
  LICENSE_NAME,
  MEDIA_NAME,
  packMedia,
  STATUS_NAME,
  TITLE_MAX,
  type CommunityItem,
  type CommunityLicense,
  type CommunityMedia,
  type CommunityPost,
  type PostKind,
} from './community.ts';
import { artThumb } from './thumb.ts';

/** Lo que la ventana necesita de la pantalla: el servidor local y el Estudio. */
export interface CommunityBridge {
  serverBase: string;
  studio(): StudioState | null;
  /** Ficha para abrir archivos en el servidor (llega al conectarse). */
  packToken(): string | null;
  openAccount(): void;
  /** Dirección de la web de RASTER (VITE_SITE_URL); sin ella, Paredes y Preguntas no muestran QR. */
  siteUrl?: string;
  /** Dibuja un QR (SVG) para una dirección. */
  qr?: (url: string) => string;
}

type Tab = 'explorar' | 'paredes' | 'preguntas' | 'publicar' | 'mio' | 'revisar' | 'archivo';
type PadButton = 'up' | 'down' | 'left' | 'right' | 'a' | 'b' | string;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const AUTHOR_KEY = 'raster.comunidad.firma';

const size = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
};

/**
 * De qué tipo es un arte, para la etiqueta de la tarjeta: por lo que se ve en la pared, no por el
 * archivo. Una imagen quieta con su efecto prendido (pulso, glitch…) se mueve, así que es una
 * animación; solo es "Imagen" con el efecto en cero (2026-12-14: "Ondas" y "Rayo" salían como imagen).
 */
export function artMedia(art: StudioArt, asset: StudioAsset | null): CommunityMedia {
  if (!asset) return 'cartel';
  if (isVideo(asset.mime)) return 'video';
  if (isLottieMime(asset.mime) || asset.mime === 'image/gif') return 'animacion';
  return art.intensity > 0 ? 'animacion' : 'imagen';
}

export class CommunityPanel {
  private readonly el: HTMLElement;
  private readonly cloud: CommunityCloud;
  private tab: Tab = 'explorar';
  private media: CommunityMedia | null = null;
  private query = '';
  private items: CommunityItem[] = [];
  private previews = new Map<string, string>();
  private detail: CommunityItem | null = null;
  /** Paredes y Preguntas (D-102): la lista que se ve y la entrada abierta. */
  private posts: CommunityPost[] = [];
  private postDetail: CommunityPost | null = null;
  private photoUrls = new Map<string, string>();
  private moderator = false;
  private busy = false;
  private pick: string | null = null;
  private thumbs = new Map<string, string>();
  private searchTimer = 0;

  constructor(
    host: HTMLElement,
    private readonly auth: Auth,
    private readonly bridge: CommunityBridge,
  ) {
    this.cloud = new CommunityCloud(auth);
    this.el = document.createElement('div');
    this.el.className = 'cm';
    this.el.hidden = true;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-modal', 'true');
    this.el.setAttribute('aria-label', 'Comunidad');
    this.el.dataset.testid = 'community';
    host.append(this.el);
    // En toda la página (no solo dentro del panel): al cambiar de pestaña el botón con el foco se
    // redibuja, el foco vuelve al cuerpo de la página y Esc no llegaba.
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Escape' || !this.isOpen || e.defaultPrevented) return;
      e.preventDefault();
      if (this.viewer) this.closeViewer();
      else if (this.detail || this.postDetail) this.back();
      else this.close();
    });
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.close();
    });
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  open(tab: Tab = 'explorar'): void {
    this.el.hidden = false;
    this.detail = null;
    void this.cloud.isModerator().then((m) => {
      if (m === this.moderator) return;
      this.moderator = m;
      if (this.isOpen) this.renderTabs();
    });
    this.show(tab);
  }

  /** Abre "Publicar" con ese arte elegido (desde Arte). */
  openPublish(artId: string): void {
    this.pick = artId;
    this.open('publicar');
  }

  close(): void {
    this.closeViewer();
    this.el.hidden = true;
    this.detail = null;
    for (const url of this.thumbs.values()) URL.revokeObjectURL(url);
    this.thumbs.clear();
  }

  // ─── Mando: la cruz mueve el foco al vecino más cercano, A elige, B vuelve ───

  onPad(button: PadButton, pressed: boolean): boolean {
    if (!this.isOpen) return false;
    if (!pressed) return true;
    if (button === 'b') {
      if (this.viewer) this.closeViewer();
      else if (this.detail || this.postDetail) this.back();
      else this.close();
    } else if (button === 'a') (document.activeElement as HTMLElement | null)?.click();
    else if (button === 'up' || button === 'down' || button === 'left' || button === 'right') this.moveFocus(button);
    return true;
  }

  private moveFocus(dir: PadDir): void {
    moveFocusIn(this.el, dir, 'button:not([disabled]), input:not([type="file"]), textarea, a[href]');
  }

  // ─── Marco ───

  private frameHtml(): string {
    return `<div class="cm-box">
      <header class="cm-head">
        <div>
          <p class="cm-kicker">RASTER · Comunidad</p>
          <h2>Hecho por la gente que proyecta</h2>
          <p class="cm-lead">Logos, carteles y animaciones de bares, artistas y VJs. Tráelos a tu pared o comparte los tuyos.</p>
        </div>
        <div class="cm-head-acts">
          <button type="button" class="cm-btn cm-btn-main cm-publish-btn" data-act="publish" data-testid="community-publish">+ Publicar</button>
          <button type="button" class="cm-x" data-act="close" aria-label="Cerrar">Esc</button>
        </div>
      </header>
      <nav class="cm-tabs" role="tablist" aria-label="Partes de la comunidad"></nav>
      <div class="cm-body" data-testid="community-body"></div>
      <p class="cm-note" data-testid="community-note" role="status" aria-live="polite"></p>
    </div>`;
  }

  private show(tab: Tab): void {
    this.tab = tab;
    this.detail = null;
    this.postDetail = null;
    if (!this.el.querySelector('.cm-box')) {
      this.el.innerHTML = this.frameHtml();
      this.el.querySelector<HTMLElement>('[data-act="close"]')!.addEventListener('click', () => this.close());
      this.el.querySelector<HTMLElement>('[data-act="publish"]')!.addEventListener('click', () => this.show('publicar'));
    }
    this.note('');
    this.renderTabs();
    void this.renderBody();
  }

  private renderTabs(): void {
    const nav = this.el.querySelector<HTMLElement>('.cm-tabs');
    if (!nav) return;
    // Publicar no es una pestaña: es el botón de arriba (lo único que sube algo a la comunidad).
    // "Sin internet" es aparte: pasar por archivo a otro RASTER, sin publicar nada.
    const tabs: [Tab, string][] = [
      ['explorar', 'Explorar'],
      ['paredes', 'Paredes'],
      ['preguntas', 'Preguntas'],
      ['mio', 'Lo que publiqué'],
      ...(this.moderator ? ([['revisar', 'Por revisar']] as [Tab, string][]) : []),
      ['archivo', 'Sin internet'],
    ];
    this.el.querySelector('.cm-publish-btn')?.classList.toggle('is-on', this.tab === 'publicar');
    nav.innerHTML = tabs
      .map(([id, name]) => `<button type="button" role="tab" class="cm-tab${id === this.tab ? ' is-on' : ''}" aria-selected="${id === this.tab}" data-tab="${id}" data-testid="community-tab-${id}">${name}</button>`)
      .join('');
    for (const b of nav.querySelectorAll<HTMLElement>('[data-tab]')) b.addEventListener('click', () => this.show(b.dataset.tab as Tab));
  }

  private body(): HTMLElement {
    return this.el.querySelector<HTMLElement>('.cm-body')!;
  }

  private note(text: string, kind: 'ok' | 'error' | '' = ''): void {
    const n = this.el.querySelector<HTMLElement>('.cm-note');
    if (!n) return;
    n.textContent = text;
    n.dataset.kind = kind;
  }

  private async work(text: string, job: () => Promise<string | void>): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.el.classList.add('is-busy');
    this.note(text);
    try {
      const done = await job();
      if (done) this.note(done, 'ok');
      else if (this.el.querySelector('.cm-note')?.textContent === text) this.note('');
    } catch (e) {
      this.note(e instanceof AuthError ? e.message : 'Algo salió mal. Prueba otra vez.', 'error');
    } finally {
      this.busy = false;
      this.el.classList.remove('is-busy');
    }
  }

  private async renderBody(): Promise<void> {
    const tab = this.tab;
    if (tab !== 'archivo' && !this.auth.configured) {
      this.body().innerHTML = `<div class="cm-empty"><b>La comunidad no está configurada en esta versión.</b><p>Igual puedes pasar artes y lugares en archivos ${PACK_EXT} (pestaña Archivo), sin internet.</p></div>`;
      return;
    }
    if (tab === 'explorar') return this.renderExplore();
    if (tab === 'paredes' || tab === 'preguntas') return this.renderPosts(tab === 'paredes' ? 'pared' : 'pregunta');
    if (tab === 'publicar') return this.renderPublish();
    if (tab === 'mio') return this.renderMine();
    if (tab === 'revisar') return this.renderReview();
    return this.renderFile();
  }

  // ─── Explorar ───

  private async renderExplore(): Promise<void> {
    const chips: [CommunityMedia | null, string][] = [[null, 'Todo'], ...(Object.entries(MEDIA_NAME) as [CommunityMedia, string][])];
    this.body().innerHTML = `
      <div class="cm-tools">
        <div class="cm-chips" role="group" aria-label="Tipo">${chips
          .map(([m, name]) => `<button type="button" class="cm-chip${m === this.media ? ' is-on' : ''}" data-media="${m ?? ''}" aria-pressed="${m === this.media}">${name}</button>`)
          .join('')}</div>
        <input type="search" class="cm-search" data-testid="community-search" placeholder="Buscar por nombre o autor" aria-label="Buscar" maxlength="40" value="${esc(this.query)}">
      </div>
      <ul class="cm-grid" data-testid="community-grid" aria-busy="true">${'<li class="cm-card is-ghost" aria-hidden="true"><span class="cm-thumb"></span><span class="cm-meta"><b></b><span></span></span></li>'.repeat(4)}</ul>`;
    for (const c of this.body().querySelectorAll<HTMLElement>('[data-media]'))
      c.addEventListener('click', () => {
        this.media = (c.dataset.media || null) as CommunityMedia | null;
        void this.renderExplore();
      });
    const search = this.body().querySelector<HTMLInputElement>('.cm-search')!;
    search.addEventListener('input', () => {
      clearTimeout(this.searchTimer);
      this.searchTimer = window.setTimeout(() => {
        this.query = search.value;
        void this.fillGrid();
      }, 350);
    });
    await this.fillGrid();
  }

  private async fillGrid(): Promise<void> {
    const grid = this.body().querySelector<HTMLElement>('.cm-grid');
    if (!grid) return;
    try {
      this.items = await this.cloud.list({ media: this.media, q: this.query });
      this.previews = await this.cloud.previews(this.items).catch(() => new Map());
    } catch (e) {
      grid.outerHTML = `<div class="cm-empty"><b>No se pudo cargar la comunidad.</b><p>${esc(e instanceof AuthError ? e.message : 'Prueba otra vez en un rato.')}</p></div>`;
      return;
    }
    if (this.tab !== 'explorar' || !grid.isConnected) return;
    grid.removeAttribute('aria-busy');
    if (!this.items.length) {
      grid.outerHTML = `<div class="cm-empty" data-testid="community-empty"><b>${this.query || this.media ? 'Nada con ese filtro.' : 'Todavía no hay nada publicado.'}</b><p>${
        this.query || this.media ? 'Prueba con otro tipo o con otra palabra.' : 'Sé el primero: en Publicar eliges un arte de tu Estudio y lo compartes.'
      }</p></div>`;
      return;
    }
    grid.innerHTML = this.items.map((it, i) => this.cardHtml(it, i)).join('');
    for (const b of grid.querySelectorAll<HTMLElement>('[data-open]')) b.addEventListener('click', () => this.openDetail(this.items.find((x) => x.id === b.dataset.open)!));
  }

  private thumbHtml(it: CommunityItem, cls = 'cm-thumb'): string {
    const url = it.previewPath ? this.previews.get(it.previewPath) : undefined;
    return `<span class="${cls}">${url ? `<img src="${esc(url)}" alt="" loading="lazy" decoding="async">` : `<span class="cm-thumb-none">${esc(MEDIA_NAME[it.media])}</span>`}</span>`;
  }

  private cardHtml(it: CommunityItem, i: number): string {
    return `<li class="cm-card" style="--i:${Math.min(i, 12)}">
      <button type="button" class="cm-card-btn" data-open="${esc(it.id)}" data-testid="community-card">
        ${this.thumbHtml(it)}
        <span class="cm-meta">
          <b class="cm-title">${esc(it.title)}</b>
          <span class="cm-by">${esc(it.author)}</span>
          <span class="cm-tags"><span class="cm-badge">${esc(MEDIA_NAME[it.media])}</span><span class="cm-count">${it.downloads} ${it.downloads === 1 ? 'bajada' : 'bajadas'}</span></span>
        </span>
      </button>
    </li>`;
  }

  private openDetail(it: CommunityItem): void {
    this.detail = it;
    this.body().innerHTML = `<article class="cm-detail" data-testid="community-detail">
      ${this.thumbHtml(it, 'cm-detail-media')}
      <div class="cm-detail-info">
        <span class="cm-badge">${esc(MEDIA_NAME[it.media])}</span>
        <h3>${esc(it.title)}</h3>
        <p class="cm-by">por ${esc(it.author)}</p>
        ${it.description ? `<p class="cm-desc">${esc(it.description)}</p>` : ''}
        <dl class="cm-facts">
          <dt>Licencia</dt><dd>${esc(LICENSE_NAME[it.license])}</dd>
          <dt>Peso</dt><dd>${size(it.bytes)}</dd>
          <dt>Bajadas</dt><dd>${it.downloads}</dd>
          ${it.createdAt ? `<dt>Subido</dt><dd>${when(it.createdAt)}</dd>` : ''}
        </dl>
        <div class="cm-actions">
          <button type="button" class="cm-btn cm-btn-main" data-act="bring">Traer a mi RASTER</button>
          <button type="button" class="cm-btn" data-act="back">Volver</button>
        </div>
        <p class="cm-fine">Llega al Estudio de este equipo. Desde el panel del operador lo proyectas o lo cambias.</p>
      </div>
    </article>`;
    this.body().querySelector<HTMLElement>('[data-act="back"]')!.addEventListener('click', () => this.back());
    const bring = this.body().querySelector<HTMLElement>('[data-act="bring"]')!;
    bring.addEventListener('click', () =>
      this.work('Bajando…', async () => {
        const bytes = await this.cloud.download(it);
        const r = await this.openOnServer(bytes, false);
        it.downloads++;
        return `Listo: "${r}" ya está en el Estudio de este equipo.`;
      }),
    );
    bring.focus();
    void this.playDetail(it);
  }

  /** Cambia la vista previa quieta del detalle por el video o la imagen de verdad del .raster. */
  private async playDetail(it: CommunityItem): Promise<void> {
    const box = this.body().querySelector<HTMLElement>('.cm-detail .cm-detail-media');
    if (!box) return;
    box.classList.add('is-loading');
    const m = await this.cloud
      .fetchFile(it)
      .then(packMedia)
      .catch(() => null);
    box.classList.remove('is-loading');
    // Si mientras bajaba se cerró o se abrió otra creación, no tocar nada.
    if (!m || this.detail !== it || !box.isConnected) return;
    const src = URL.createObjectURL(new Blob([m.bytes as Uint8Array<ArrayBuffer>], { type: m.mime }));
    let el: HTMLVideoElement | HTMLImageElement;
    if (m.mime.startsWith('video/')) {
      const v = document.createElement('video');
      Object.assign(v, { src, autoplay: true, loop: true, muted: true, playsInline: true });
      v.setAttribute('playsinline', '');
      v.addEventListener('click', () => (v.paused ? void v.play().catch(() => undefined) : v.pause()));
      void v.play().catch(() => undefined);
      el = v;
    } else {
      el = new Image();
      el.src = src;
      el.alt = it.title;
    }
    el.className = 'cm-full';
    el.dataset.testid = 'community-detail-full';
    el.addEventListener('click', () => this.openViewer(src, m.mime));
    box.replaceChildren(el);
    box.classList.add('is-full');
    // Verlo en grande, solo, a toda la pantalla (en el PC y en el celular).
    const big = document.createElement('button');
    big.type = 'button';
    big.className = 'cm-btn';
    big.dataset.act = 'full';
    big.dataset.testid = 'community-view-full';
    big.textContent = 'Ver en grande';
    big.addEventListener('click', () => this.openViewer(src, m.mime));
    this.body().querySelector('.cm-detail .cm-actions [data-act="back"]')?.before(big);
    // Soltar el archivo cuando se deje el detalle.
    const drop = new MutationObserver(() => {
      if (!el.isConnected) {
        URL.revokeObjectURL(src);
        drop.disconnect();
      }
    });
    drop.observe(this.body(), { childList: true, subtree: true });
  }

  /** La creación sola, a toda la pantalla, sobre todo lo demás. B, Esc o tocar: cerrar. */
  private viewer: HTMLElement | null = null;
  private openViewer(src: string, mime: string): void {
    this.closeViewer();
    const back = document.activeElement as HTMLElement | null;
    const v = document.createElement('div');
    v.className = 'cm-viewer';
    v.dataset.testid = 'community-viewer';
    v.setAttribute('role', 'dialog');
    v.setAttribute('aria-label', 'Vista en grande');
    let media: HTMLVideoElement | HTMLImageElement;
    if (mime.startsWith('video/')) {
      media = document.createElement('video');
      Object.assign(media, { src, autoplay: true, loop: true, muted: true, playsInline: true });
      media.setAttribute('playsinline', '');
    } else {
      media = new Image();
      media.src = src;
      media.alt = '';
    }
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'cm-btn cm-viewer-close';
    close.textContent = 'Cerrar · B o Esc';
    close.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeViewer();
    });
    v.addEventListener('click', () => this.closeViewer());
    v.append(media, close);
    this.el.append(v);
    this.viewer = v;
    this.viewerBack = back;
    if (media instanceof HTMLVideoElement) void media.play().catch(() => undefined);
    close.focus();
  }
  private viewerBack: HTMLElement | null = null;

  private closeViewer(): void {
    if (!this.viewer) return;
    const v = this.viewer.querySelector('video');
    v?.pause();
    v?.removeAttribute('src');
    this.viewer.remove();
    this.viewer = null;
    if (this.viewerBack?.isConnected) this.viewerBack.focus();
    this.viewerBack = null;
  }

  private back(): void {
    const post = this.postDetail;
    this.detail = null;
    this.postDetail = null;
    // Volver de una entrada deja la lista como estaba, con el foco en la misma.
    if (post) return this.renderPostList(post.kind, post.id);
    void this.renderBody();
  }

  // ─── Paredes y Preguntas (D-102): para leer en la pared; se publica desde el celular ───

  private publishHint(kind: PostKind): string {
    const site = (this.bridge.siteUrl ?? '').trim().replace(/\/+$/, '');
    const what = kind === 'pared' ? 'una foto de tu pared' : 'una pregunta';
    if (site && this.bridge.qr) {
      const url = `${site}/comunidad/${kind === 'pared' ? 'paredes' : 'preguntas'}/#forum-compose`;
      return `<aside class="cm-post-qr" data-testid="community-post-qr">${this.bridge.qr(url)}<p><b>Publica ${what} desde el celular.</b> Escanea y entra con tu cuenta.</p></aside>`;
    }
    return `<p class="cm-fine" data-testid="community-post-hint">Para publicar ${what}: en la web de RASTER, Comunidad &gt; + Publicar, con tu cuenta.</p>`;
  }

  private async renderPosts(kind: PostKind): Promise<void> {
    const tab = this.tab;
    this.body().innerHTML = `<div class="cm-posts-wrap">${this.publishHint(kind)}<p class="cm-loading">Cargando…</p></div>`;
    try {
      this.posts = await this.cloud.posts(kind);
      this.photoUrls = await this.cloud.photos(this.posts.flatMap((p) => p.photos)).catch(() => new Map());
    } catch (e) {
      if (this.tab !== tab) return;
      this.body().innerHTML = `<div class="cm-empty"><b>No se pudo cargar.</b><p>${esc(e instanceof AuthError ? e.message : 'Prueba otra vez en un rato.')}</p></div>`;
      return;
    }
    if (this.tab !== tab || this.postDetail) return;
    this.renderPostList(kind);
  }

  private renderPostList(kind: PostKind, focusId?: string): void {
    const empty = kind === 'pared' ? 'Todavía no hay paredes.' : 'Todavía no hay preguntas.';
    const list = this.posts.length
      ? `<ul class="cm-posts" data-testid="community-posts">${this.posts
          .map((p) => {
            const photo = p.photos[0] ? this.photoUrls.get(p.photos[0]) : undefined;
            const meta = [p.author, p.game, when(p.publishedAt), `${p.comments} ${p.comments === 1 ? 'comentario' : 'comentarios'}`].filter(Boolean).join(' · ');
            return `<li><button type="button" class="cm-post${photo ? ' has-photo' : ''}" data-post="${esc(p.id)}" data-testid="community-post">
              ${photo ? `<span class="cm-row-thumb"><img src="${esc(photo)}" alt="" loading="lazy" decoding="async"></span>` : ''}
              <span class="cm-row-info"><b>${esc(p.title)}</b><small>${esc(meta)}</small>${p.body ? `<span class="cm-post-snippet">${esc(p.body.slice(0, 160))}${p.body.length > 160 ? '…' : ''}</span>` : ''}</span>
            </button></li>`;
          })
          .join('')}</ul>`
      : `<div class="cm-empty" data-testid="community-empty"><b>${empty}</b><p>Sé el primero.</p></div>`;
    this.body().innerHTML = `<div class="cm-posts-wrap">${this.publishHint(kind)}${list}</div>`;
    for (const b of this.body().querySelectorAll<HTMLElement>('[data-post]')) b.addEventListener('click', () => this.openPost(this.posts.find((p) => p.id === b.dataset.post)!));
    if (focusId) this.body().querySelector<HTMLElement>(`[data-post="${CSS.escape(focusId)}"]`)?.focus();
  }

  private openPost(p: CommunityPost): void {
    this.postDetail = p;
    const photos = p.photos.map((path) => this.photoUrls.get(path)).filter((u): u is string => !!u);
    this.body().innerHTML = `<article class="cm-post-detail" data-testid="community-post-detail">
      ${photos.length ? `<div class="cm-post-photos">${photos.map((u) => `<span class="cm-detail-media"><img src="${esc(u)}" alt="" decoding="async"></span>`).join('')}</div>` : ''}
      <div class="cm-detail-info">
        <span class="cm-badge">${p.kind === 'pared' ? 'Pared' : 'Pregunta'}</span>
        <h3>${esc(p.title)}</h3>
        <p class="cm-by">por ${esc(p.author)}${p.game ? ` · ${esc(p.game)}` : ''}${p.publishedAt ? ` · ${when(p.publishedAt)}` : ''}</p>
        ${p.body ? `<p class="cm-desc cm-post-body">${esc(p.body)}</p>` : ''}
        <p class="cm-fine">${p.comments} ${p.comments === 1 ? 'comentario' : 'comentarios'}. Se leen y se escriben en la web de RASTER, con tu cuenta.</p>
        <div class="cm-actions"><button type="button" class="cm-btn" data-act="back">Volver</button></div>
      </div>
    </article>`;
    const back = this.body().querySelector<HTMLElement>('[data-act="back"]')!;
    back.addEventListener('click', () => this.back());
    back.focus();
  }

  // ─── Publicar ───

  private async gate(): Promise<string | null> {
    if (!this.auth.session) return 'login';
    const p = await this.auth.profile();
    return p.plan === 'pro' ? null : 'pro';
  }

  private gateHtml(why: string, what: string): string {
    return why === 'login'
      ? `<div class="cm-empty"><b>Entra a tu cuenta para ${what}.</b><p>Explorar y traer no necesitan cuenta.</p><div class="cm-actions"><button type="button" class="cm-btn cm-btn-main" data-act="account">Ir a Cuenta</button></div></div>`
      : `<div class="cm-empty"><b>Publicar es de Pro.</b><p>Con Gratis puedes explorar y traer lo que quieras. Con Pro compartes tus artes con todos los RASTER.</p></div>`;
  }

  private wireGate(): void {
    this.body()
      .querySelector<HTMLElement>('[data-act="account"]')
      ?.addEventListener('click', () => {
        this.close();
        this.bridge.openAccount();
      });
  }

  private async renderPublish(): Promise<void> {
    this.body().innerHTML = '<p class="cm-loading">Cargando…</p>';
    const why = await this.gate();
    if (this.tab !== 'publicar') return;
    if (why) {
      this.body().innerHTML = this.gateHtml(why, 'publicar');
      return this.wireGate();
    }
    const st = this.bridge.studio();
    if (!st?.arts.length) {
      this.body().innerHTML = `<div class="cm-empty"><b>Tu Estudio está vacío.</b><p>Crea un arte en el panel del operador (sección Estudio): sube tu logo, un video o escribe un cartel. Después vuelve aquí para compartirlo.</p></div>`;
      return;
    }
    if (!this.pick || !st.arts.some((a) => a.id === this.pick)) this.pick = st.arts[0]!.id;
    const art = st.arts.find((a) => a.id === this.pick)!;
    const asset = art.asset ? (st.assets.find((x) => x.id === art.asset) ?? null) : null;
    const author = localStorage.getItem(AUTHOR_KEY) ?? '';
    const licenses = Object.entries(LICENSE_NAME) as [CommunityLicense, string][];
    this.body().innerHTML = `<p class="cm-section-lead"><b>Publicar en la comunidad.</b> Elige un arte de tu Estudio, ponle nombre y envíalo. Un moderador lo revisa antes de que salga.</p>
      <div class="cm-publish">
      <div class="cm-pick">
        <p class="cm-label">1 · Elige un arte de tu Estudio</p>
        <ul class="cm-picklist" data-testid="community-arts">${st.arts
          .map((a) => {
            const as = a.asset ? (st.assets.find((x) => x.id === a.asset) ?? null) : null;
            return `<li><button type="button" class="cm-pickbtn${a.id === art.id ? ' is-on' : ''}" data-art="${esc(a.id)}" aria-pressed="${a.id === art.id}"><b>${esc(a.name)}</b><small>${esc(MEDIA_NAME[artMedia(a, as)])}${a.texto ? ` · "${esc(a.texto)}"` : ''}</small></button></li>`;
          })
          .join('')}</ul>
        <p class="cm-label cm-label-gap">2 · Así se va a ver</p>
        <div class="cm-preview" data-testid="community-preview"><span class="cm-thumb-none">Preparando la vista previa…</span></div>
      </div>
      <form class="cm-form" data-testid="community-form" novalidate>
        <p class="cm-label">3 · Cómo se publica</p>
        <label>Nombre<input name="title" maxlength="${TITLE_MAX}" required value="${esc(art.name)}"></label>
        <label>Firma<input name="author" maxlength="${AUTHOR_MAX}" required placeholder="Tu nombre o el del bar" value="${esc(author)}"></label>
        <label><span>Descripción <span class="cm-opt">(opcional)</span></span><textarea name="description" maxlength="${DESCRIPTION_MAX}" rows="2" placeholder="Para qué sirve, cómo se ve mejor…"></textarea></label>
        <fieldset class="cm-licenses"><legend>Licencia</legend>${licenses
          .map(([id, name], i) => `<label class="cm-radio"><input type="radio" name="license" value="${id}"${i === 0 ? ' checked' : ''}><span>${esc(name)}</span></label>`)
          .join('')}</fieldset>
        <label class="cm-check"><input type="checkbox" name="mine" required><span>Es mío, o tengo permiso para compartirlo</span></label>
        <div class="cm-actions"><button type="submit" class="cm-btn cm-btn-main">Publicar</button></div>
        <p class="cm-fine">Queda en revisión y sale a la comunidad cuando un moderador lo aprueba. El horario del arte no se comparte.</p>
      </form>
    </div>`;
    for (const b of this.body().querySelectorAll<HTMLElement>('[data-art]'))
      b.addEventListener('click', () => {
        this.pick = b.dataset.art!;
        void this.renderPublish();
      });
    const preview = this.body().querySelector<HTMLElement>('.cm-preview')!;
    let thumb: Blob | null = null;
    const key = JSON.stringify(art);
    const cached = this.thumbs.get(key);
    const ready = (async () => {
      thumb = cached ? await fetch(cached).then((r) => r.blob()) : await artThumb(art, asset, this.bridge.serverBase);
      if (thumb && !cached) this.thumbs.set(key, URL.createObjectURL(thumb));
      const url = this.thumbs.get(key);
      if (preview.isConnected) preview.innerHTML = url ? `<img src="${url}" alt="Vista previa de ${esc(art.name)}">` : '<span class="cm-thumb-none">Sin vista previa</span>';
    })();
    const form = this.body().querySelector<HTMLFormElement>('.cm-form')!;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(form);
      if (!f.get('mine')) return this.note('Marca que es tuyo o que tienes permiso para compartirlo.', 'error');
      const title = String(f.get('title') ?? ''), sign = String(f.get('author') ?? '');
      if (!title.trim()) return this.note('Ponle un nombre.', 'error');
      if (!sign.trim()) return this.note('Pon cómo quieres firmar.', 'error');
      localStorage.setItem(AUTHOR_KEY, sign.trim());
      void this.work('Publicando…', async () => {
        await ready;
        const res = await fetch(`${this.bridge.serverBase}/paquete/arte/${encodeURIComponent(art.id)}`).catch(() => null);
        if (!res?.ok) throw new AuthError('No se pudo armar el archivo del arte en este equipo.');
        await this.cloud.publish({
          title,
          author: sign,
          description: String(f.get('description') ?? ''),
          license: String(f.get('license') ?? 'raster') as CommunityLicense,
          media: artMedia(art, asset),
          pack: new Uint8Array(await res.arrayBuffer()),
          preview: thumb,
        });
        this.show('mio');
        return `"${title.trim()}" quedó en revisión. Te avisamos aquí cuando salga.`;
      });
    });
  }

  // ─── Lo mío ───

  private async renderMine(): Promise<void> {
    this.body().innerHTML = '<p class="cm-loading">Cargando…</p>';
    if (!this.auth.session) {
      this.body().innerHTML = this.gateHtml('login', 'ver lo que publicaste');
      return this.wireGate();
    }
    let mine: CommunityItem[];
    try {
      mine = await this.cloud.mine();
      this.previews = await this.cloud.previews(mine).catch(() => new Map());
    } catch (e) {
      this.body().innerHTML = `<div class="cm-empty"><b>No se pudo cargar.</b><p>${esc(e instanceof AuthError ? e.message : 'Prueba otra vez.')}</p></div>`;
      return;
    }
    if (this.tab !== 'mio') return;
    if (!mine.length) {
      this.body().innerHTML = `<div class="cm-empty"><b>Todavía no publicaste nada.</b><p>Elige un arte de tu Estudio y compártelo con la comunidad.</p><div class="cm-actions"><button type="button" class="cm-btn cm-btn-main" data-act="publish-now">+ Publicar</button></div></div>`;
      this.body().querySelector<HTMLElement>('[data-act="publish-now"]')!.addEventListener('click', () => this.show('publicar'));
      return;
    }
    this.body().innerHTML = `<ul class="cm-rows" data-testid="community-mine">${mine
      .map(
        (it) => `<li class="cm-row">
        ${this.thumbHtml(it, 'cm-row-thumb')}
        <div class="cm-row-info">
          <b>${esc(it.title)}</b>
          <span class="cm-status cm-status-${it.status}">${STATUS_NAME[it.status]}</span>
          <small>${esc(MEDIA_NAME[it.media])} · ${size(it.bytes)} · ${it.downloads} ${it.downloads === 1 ? 'bajada' : 'bajadas'}</small>
          ${it.reviewNote ? `<small class="cm-review-note">Moderación: ${esc(it.reviewNote)}</small>` : ''}
        </div>
        <button type="button" class="cm-btn" data-del="${esc(it.id)}">Quitar</button>
      </li>`,
      )
      .join('')}</ul>`;
    for (const b of this.body().querySelectorAll<HTMLElement>('[data-del]'))
      b.addEventListener('click', () => {
        if (!b.classList.contains('is-sure')) {
          b.classList.add('is-sure');
          b.textContent = '¿Seguro?';
          return;
        }
        const it = mine.find((x) => x.id === b.dataset.del)!;
        void this.work('Quitando…', async () => {
          await this.cloud.remove(it);
          void this.renderMine();
          return `"${it.title}" ya no está en la comunidad.`;
        });
      });
  }

  // ─── Por revisar (moderación) ───

  private async renderReview(): Promise<void> {
    this.body().innerHTML = '<p class="cm-loading">Cargando…</p>';
    let list: CommunityItem[];
    let posts: CommunityPost[];
    let photos = new Map<string, string>();
    try {
      [list, posts] = await Promise.all([this.cloud.pending(), this.cloud.pendingPosts()]);
      this.previews = await this.cloud.previews(list).catch(() => new Map());
      photos = await this.cloud.photos(posts.flatMap((p) => p.photos.slice(0, 1))).catch(() => new Map());
    } catch (e) {
      this.body().innerHTML = `<div class="cm-empty"><b>No se pudo cargar.</b><p>${esc(e instanceof AuthError ? e.message : 'Prueba otra vez.')}</p></div>`;
      return;
    }
    if (this.tab !== 'revisar') return;
    if (!list.length && !posts.length) {
      this.body().innerHTML = `<div class="cm-empty"><b>Nada por revisar.</b><p>Cuando alguien publique, aparece aquí.</p></div>`;
      return;
    }
    const reason = '<input class="cm-reason" maxlength="200" placeholder="Motivo si no se aprueba (lo ve quien lo subió)" aria-label="Motivo">';
    const acts = '<div class="cm-row-acts"><button type="button" class="cm-btn cm-btn-main" data-ok>Aprobar</button><button type="button" class="cm-btn" data-no>No aprobar</button></div>';
    const items = list.length
      ? `<h3 class="cm-review-head">Artes</h3><ul class="cm-rows" data-testid="community-pending">${list
          .map(
            (it) => `<li class="cm-row cm-row-review" data-id="${esc(it.id)}">
        ${this.thumbHtml(it, 'cm-row-thumb')}
        <div class="cm-row-info">
          <b>${esc(it.title)}</b>
          <small>${esc(it.author)} · ${esc(MEDIA_NAME[it.media])} · ${size(it.bytes)} · ${esc(LICENSE_NAME[it.license])}</small>
          ${it.description ? `<small>${esc(it.description)}</small>` : ''}
          ${reason}
        </div>
        ${acts}
      </li>`,
          )
          .join('')}</ul>`
      : '';
    // Paredes y preguntas (D-103): se lee todo el texto antes de aprobar; la foto, en miniatura.
    const postRows = posts.length
      ? `<h3 class="cm-review-head">Paredes y preguntas</h3><ul class="cm-rows" data-testid="community-pending-posts">${posts
          .map((p) => {
            const photo = p.photos[0] ? photos.get(p.photos[0]) : undefined;
            const meta = [p.kind === 'pared' ? `Pared, ${p.photos.length} ${p.photos.length === 1 ? 'foto' : 'fotos'}` : 'Pregunta', p.author, p.game].filter(Boolean).join(' · ');
            return `<li class="cm-row cm-row-review" data-post="${esc(p.id)}" data-testid="community-pending-post">
        ${photo ? `<span class="cm-row-thumb"><img src="${esc(photo)}" alt="" decoding="async"></span>` : `<span class="cm-row-thumb"><span class="cm-thumb-none">${p.kind === 'pared' ? 'Sin foto' : '?'}</span></span>`}
        <div class="cm-row-info">
          <b>${esc(p.title)}</b>
          <small>${esc(meta)}</small>
          ${p.body ? `<span class="cm-post-snippet cm-post-body">${esc(p.body)}</span>` : ''}
          ${reason}
        </div>
        ${acts}
      </li>`;
          })
          .join('')}</ul>`
      : '';
    this.body().innerHTML = `<div class="cm-review">${items}${postRows}</div>`;
    for (const li of this.body().querySelectorAll<HTMLElement>('.cm-row-review[data-id]')) {
      const it = list.find((x) => x.id === li.dataset.id)!;
      li.querySelector<HTMLElement>('[data-ok]')!.addEventListener('click', () =>
        this.work('Aprobando…', async () => {
          await this.cloud.review(it, 'publicado');
          void this.renderReview();
          return `"${it.title}" ya está en la comunidad.`;
        }),
      );
      li.querySelector<HTMLElement>('[data-no]')!.addEventListener('click', () =>
        this.work('Guardando…', async () => {
          await this.cloud.review(it, 'rechazado', li.querySelector<HTMLInputElement>('.cm-reason')!.value);
          void this.renderReview();
          return `"${it.title}" no se aprobó.`;
        }),
      );
    }
    for (const li of this.body().querySelectorAll<HTMLElement>('.cm-row-review[data-post]')) {
      const p = posts.find((x) => x.id === li.dataset.post)!;
      li.querySelector<HTMLElement>('[data-ok]')!.addEventListener('click', () =>
        this.work('Aprobando…', async () => {
          await this.cloud.reviewPost(p, 'publicado');
          void this.renderReview();
          return `"${p.title}" ya está en ${p.kind === 'pared' ? 'Paredes' : 'Preguntas'}.`;
        }),
      );
      li.querySelector<HTMLElement>('[data-no]')!.addEventListener('click', () =>
        this.work('Guardando…', async () => {
          await this.cloud.reviewPost(p, 'rechazado', li.querySelector<HTMLInputElement>('.cm-reason')!.value);
          void this.renderReview();
          return `"${p.title}" no se aprobó.`;
        }),
      );
    }
  }

  // ─── Archivo .raster (sin internet) ───

  private renderFile(): void {
    const st = this.bridge.studio();
    const base = this.bridge.serverBase;
    this.body().innerHTML = `<p class="cm-section-lead"><b>Pasar a otro RASTER por archivo.</b> Por USB o por mensaje, sin internet. Nada de esto se publica en la comunidad.</p>
      <div class="cm-file">
      <section class="cm-panel">
        <h3>Abrir un archivo ${PACK_EXT}</h3>
        <p>Un arte llega al Estudio de este equipo; un lugar reemplaza su calibración (se pide confirmar).</p>
        <input type="file" accept="${PACK_EXT},application/x-raster,application/octet-stream" hidden data-testid="community-file-input">
        <div class="cm-actions"><button type="button" class="cm-btn cm-btn-main" data-act="pick">Elegir archivo</button></div>
        <div class="cm-confirm" hidden></div>
      </section>
      <section class="cm-panel">
        <h3>Guardar en un archivo</h3>
        <p>Para pasarlo por USB o por mensaje a otro RASTER, o tener una copia.</p>
        <ul class="cm-savelist">
          <li><a class="cm-btn" href="${esc(base)}/paquete/lugar" download data-testid="community-save-venue">Este lugar (calibración)</a></li>
          ${(st?.arts ?? []).map((a) => `<li><a class="cm-btn" href="${esc(base)}/paquete/arte/${esc(a.id)}" download>${esc(a.name)}</a></li>`).join('')}
        </ul>
      </section>
    </div>`;
    const input = this.body().querySelector<HTMLInputElement>('input[type="file"]')!;
    const confirm = this.body().querySelector<HTMLElement>('.cm-confirm')!;
    this.body().querySelector<HTMLElement>('[data-act="pick"]')!.addEventListener('click', () => input.click());
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      input.value = '';
      if (!file) return;
      const bytes = new Uint8Array(await file.arrayBuffer());
      const p = decodePack(bytes);
      if (typeof p === 'string') return this.note(p, 'error');
      confirm.hidden = false;
      confirm.innerHTML = `<p><b>${esc(p.name)}</b> · ${esc(PACK_KIND_NAME[p.kind])}${p.author ? ` · de ${esc(p.author)}` : ''} · ${size(bytes.length)}</p>
        ${p.kind === 'lugar' ? '<p class="cm-warn">Reemplaza la calibración de este equipo (todos sus montajes).</p>' : ''}
        <div class="cm-actions"><button type="button" class="cm-btn cm-btn-main${p.kind === 'lugar' ? ' is-danger' : ''}" data-act="open">${p.kind === 'lugar' ? 'Reemplazar el lugar' : 'Abrir en el Estudio'}</button><button type="button" class="cm-btn" data-act="cancel">Cancelar</button></div>`;
      confirm.querySelector<HTMLElement>('[data-act="cancel"]')!.addEventListener('click', () => (confirm.hidden = true));
      const go = confirm.querySelector<HTMLElement>('[data-act="open"]')!;
      go.focus();
      go.addEventListener('click', () =>
        this.work('Abriendo…', async () => {
          const name = await this.openOnServer(bytes, p.kind === 'lugar');
          confirm.hidden = true;
          return p.kind === 'lugar' ? `Listo: el lugar "${name}" quedó en este equipo.` : `Listo: "${name}" ya está en el Estudio.`;
        }),
      );
    });
  }

  /** Abre un .raster en el servidor de este equipo. Devuelve el nombre de lo abierto. */
  private async openOnServer(bytes: Uint8Array, replaceVenue: boolean): Promise<string> {
    const token = this.bridge.packToken();
    if (!token) throw new AuthError('La pantalla todavía no se conectó con RASTER: espera un momento.');
    let res: Response;
    try {
      res = await fetch(`${this.bridge.serverBase}/paquete/abrir`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-raster', 'x-raster-pantalla': token, ...(replaceVenue ? { 'x-reemplazar': 'si' } : {}) },
        body: bytes as BodyInit,
      });
    } catch {
      throw new AuthError('No se pudo hablar con RASTER en este equipo.');
    }
    const r = (await res.json().catch(() => null)) as { ok?: boolean; name?: string; error?: string } | null;
    if (!r?.ok) throw new AuthError(r?.error ?? 'No se pudo abrir el archivo.');
    return r.name ?? '';
  }
}
