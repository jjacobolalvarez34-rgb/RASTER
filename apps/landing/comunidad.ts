// Página "Comunidad" de la web: lo publicado en la comunidad de RASTER (D-063), leído de la nube con
// la clave pública, como visitante. Las reglas de la base solo dejan ver lo aprobado y sus archivos
// (supabase/migrations/20261214_comunidad.sql). Es la comunidad sencilla (2026-12-15, el dueño):
// buscar, filtrar, ordenar, ver cada creación y bajar su archivo .raster para abrirlo en RASTER.
//
// Configuración (variables de Cloudflare Pages o apps/landing/.env):
//   VITE_SUPABASE_URL               dirección del proyecto de Supabase
//   VITE_SUPABASE_PUBLISHABLE_KEY   clave pública (la misma de la app; no es secreta, pero no se sube a git)
// Sin ellas, la página dice que la comunidad se ve dentro de RASTER.
//
// Todo lo que escribe la gente (título, autor, descripción) entra como texto, nunca como HTML.

import { mountComments } from './foro.ts';
import { env, headers, signPaths } from './nube.ts';

export type Media = 'imagen' | 'video' | 'animacion' | 'cartel';

export interface PublicItem {
  id: string;
  title: string;
  author: string;
  description: string;
  media: Media;
  license: 'cc-by' | 'cc0' | 'raster';
  previewPath: string | null;
  filePath: string | null;
  bytes: number;
  downloads: number;
  publishedAt: string | null;
}

export const MEDIA_LABEL: Record<Media, string> = { imagen: 'Imagen', video: 'Video', animacion: 'Animación', cartel: 'Cartel' };
export const LICENSE_LABEL: Record<PublicItem['license'], string> = { 'cc-by': 'CC BY', cc0: 'CC0', raster: 'Solo en RASTER' };
export const LICENSE_HELP: Record<PublicItem['license'], string> = {
  'cc-by': 'Se puede usar y cambiar, nombrando a quien lo hizo.',
  cc0: 'Libre: se puede usar como quieras.',
  raster: 'Se puede proyectar con RASTER; no se puede vender ni usar fuera.',
};

const COLUMNS = 'id,title,author,description,media,license,preview_path,file_path,bytes,downloads,published_at';
export const PAGE = 24;
/** En la portada, solo lo último. */
export const HOME_LIMIT = 6;

export type Order = 'recientes' | 'bajados' | 'titulo';
export interface Filters {
  q: string;
  media: Media | '';
  order: Order;
}
export const ORDER_LABEL: Record<Order, string> = { recientes: 'Lo más nuevo', bajados: 'Lo más bajado', titulo: 'Por nombre' };

/** Filas de la base a lo que se muestra; descarta lo que no tenga forma. */
export function parseItems(v: unknown): PublicItem[] {
  if (!Array.isArray(v)) return [];
  const out: PublicItem[] = [];
  for (const raw of v) {
    const r = (raw ?? {}) as Record<string, unknown>;
    if (typeof r.id !== 'string' || typeof r.title !== 'string') continue;
    const media = String(r.media);
    const license = String(r.license);
    out.push({
      id: r.id,
      title: r.title.slice(0, 60),
      author: String(r.author ?? '').slice(0, 40),
      description: String(r.description ?? '').slice(0, 280),
      media: (media in MEDIA_LABEL ? media : 'imagen') as Media,
      license: (license in LICENSE_LABEL ? license : 'raster') as PublicItem['license'],
      previewPath: typeof r.preview_path === 'string' ? r.preview_path : null,
      filePath: typeof r.file_path === 'string' ? r.file_path : null,
      bytes: Math.max(0, Number(r.bytes) || 0),
      downloads: Math.max(0, Number(r.downloads) || 0),
      publishedAt: typeof r.published_at === 'string' ? r.published_at : null,
    });
  }
  return out;
}

/** Filtros de la dirección de la página (?q=&tipo=&orden=), con lo raro corregido. */
export function readFilters(search: string): Filters {
  const p = new URLSearchParams(search);
  const media = p.get('tipo') ?? '';
  const order = p.get('orden') ?? '';
  return {
    q: (p.get('q') ?? '').trim().slice(0, 60),
    media: (media in MEDIA_LABEL ? media : '') as Filters['media'],
    order: (order in ORDER_LABEL ? order : 'recientes') as Order,
  };
}

/** Los filtros de vuelta a la dirección (solo lo que no es lo de siempre). */
export function writeFilters(f: Filters): string {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.media) p.set('tipo', f.media);
  if (f.order !== 'recientes') p.set('orden', f.order);
  const s = p.toString();
  return s ? `?${s}` : '';
}

/**
 * La consulta a la base: solo lo publicado, con la búsqueda en título o autor. Los caracteres que
 * la consulta usa para separar (coma, paréntesis, asterisco…) se quitan de la búsqueda.
 */
export function listQuery(f: Filters, limit: number, offset = 0): string {
  const parts = [`select=${COLUMNS}`, 'status=eq.publicado'];
  if (f.media) parts.push(`media=eq.${f.media}`);
  const q = f.q.replace(/[*,()%\\:."'`]/g, ' ').trim().replace(/\s+/g, ' ');
  if (q) parts.push(`or=${encodeURIComponent(`(title.ilike.*${q}*,author.ilike.*${q}*)`)}`);
  const order = f.order === 'bajados' ? 'downloads.desc,published_at.desc' : f.order === 'titulo' ? 'title.asc' : 'published_at.desc';
  parts.push(`order=${order}`, `limit=${Math.max(1, Math.min(48, Math.floor(limit)))}`, `offset=${Math.max(0, Math.floor(offset))}`);
  return `/rest/v1/community_items?${parts.join('&')}`;
}


const sign = signPaths;

/** Lee una página de lo publicado y firma sus vistas previas. */
export async function loadCommunity(
  url: string,
  key: string,
  http: typeof fetch = fetch,
  limit = PAGE,
  filters: Filters = { q: '', media: '', order: 'recientes' },
  offset = 0,
): Promise<{ items: PublicItem[]; previews: Map<string, string> }> {
  const base = url.replace(/\/+$/, '');
  const res = await http(base + listQuery(filters, limit, offset), { headers: headers(key) });
  if (!res.ok) throw new Error(`comunidad ${res.status}`);
  const items = parseItems(await res.json());
  const previews = await sign(base, key, items.map((i) => i.previewPath).filter((p): p is string => !!p), http);
  return { items, previews };
}

/** Una sola creación publicada (la página de cada una). null si no existe o no está publicada. */
export async function loadItem(url: string, key: string, id: string, http: typeof fetch = fetch): Promise<{ item: PublicItem; preview: string | undefined } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const base = url.replace(/\/+$/, '');
  const res = await http(`${base}/rest/v1/community_items?select=${COLUMNS}&status=eq.publicado&id=eq.${id}&limit=1`, { headers: headers(key) });
  if (!res.ok) throw new Error(`comunidad ${res.status}`);
  const item = parseItems(await res.json())[0];
  if (!item) return null;
  const previews = await sign(base, key, item.previewPath ? [item.previewPath] : [], http);
  return { item, preview: item.previewPath ? previews.get(item.previewPath) : undefined };
}

/** Nombre del archivo que se baja: el título sin caracteres raros, con .raster. */
export function fileName(title: string): string {
  const clean = title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\w\- ]+/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 40);
  return `${clean || 'creacion'}.raster`;
}

/** Baja el archivo de una creación y cuenta la descarga. Devuelve el archivo (o null si no se pudo). */
export async function fetchRaster(url: string, key: string, item: PublicItem, http: typeof fetch = fetch): Promise<Blob | null> {
  if (!item.filePath) return null;
  const base = url.replace(/\/+$/, '');
  const link = (await sign(base, key, [item.filePath], http)).get(item.filePath);
  if (!link) return null;
  const res = await http(link).catch(() => null);
  if (!res?.ok) return null;
  const blob = await res.blob();
  // Contar la descarga (la base solo suma en lo publicado); si falla, igual se baja.
  void http(`${base}/rest/v1/rpc/comunidad_bajada`, {
    method: 'POST',
    headers: { ...headers(key), 'Content-Type': 'application/json' },
    body: JSON.stringify({ item: item.id }),
  }).catch(() => null);
  return blob;
}

/**
 * Lo que se ve de un archivo .raster (formato en packages/shared/pack.ts): el primer archivo que
 * sea video, GIF o imagen, con su tipo real leído de los primeros bytes. null si no hay nada que mostrar.
 */
export function packMedia(b: Uint8Array): { mime: string; bytes: Uint8Array } | null {
  const magic = [0x52, 0x41, 0x53, 0x54, 0x45, 0x52, 0x50, 0x4b]; // RASTERPK
  if (b.length < 13 || !magic.every((x, i) => b[i] === x)) return null;
  const n = b[9]! | (b[10]! << 8) | (b[11]! << 16) | (b[12]! * 0x1000000);
  if (n <= 0 || 13 + n > b.length) return null;
  let sizes: unknown;
  try {
    sizes = (JSON.parse(new TextDecoder().decode(b.subarray(13, 13 + n))) as { archivos?: unknown }).archivos;
  } catch {
    return null;
  }
  if (!Array.isArray(sizes)) return null;
  let at = 13 + n;
  for (const size of sizes) {
    if (!Number.isInteger(size) || size < 0 || at + size > b.length) return null;
    const f = b.subarray(at, at + size);
    at += size;
    const mime = mediaMime(f);
    if (mime) return { mime, bytes: f };
  }
  return null;
}

function mediaMime(f: Uint8Array): string | null {
  const at = (o: number, bytes: number[]) => bytes.every((x, i) => f[o + i] === x);
  if (f.length >= 12 && at(4, [0x66, 0x74, 0x79, 0x70])) return 'video/mp4'; // ....ftyp
  if (at(0, [0x1a, 0x45, 0xdf, 0xa3])) return 'video/webm';
  if (at(0, [0x47, 0x49, 0x46, 0x38])) return 'image/gif';
  if (at(0, [0x89, 0x50, 0x4e, 0x47])) return 'image/png';
  if (at(0, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (at(0, [0x52, 0x49, 0x46, 0x46]) && at(8, [0x57, 0x45, 0x42, 0x50])) return 'image/webp';
  return null;
}

/** Baja el archivo de una creación solo para verla en la página (no cuenta como descarga). */
export async function fetchMedia(url: string, key: string, item: PublicItem, http: typeof fetch = fetch): Promise<{ mime: string; bytes: Uint8Array } | null> {
  if (!item.filePath) return null;
  const link = (await sign(url.replace(/\/+$/, ''), key, [item.filePath], http)).get(item.filePath);
  if (!link) return null;
  const res = await http(link).catch(() => null);
  if (!res?.ok) return null;
  return packMedia(new Uint8Array(await res.arrayBuffer()));
}

/** En la página de una creación: el video o la animación de verdad, en movimiento, en vez de la vista previa quieta. */
function playMedia(fig: HTMLElement, item: PublicItem, url: string, key: string): void {
  if (item.media !== 'video' && item.media !== 'animacion' && item.media !== 'imagen') return;
  fig.classList.add('is-loading');
  fetchMedia(url, key, item)
    .then((m) => {
      if (!m) return;
      const src = URL.createObjectURL(new Blob([m.bytes as Uint8Array<ArrayBuffer>], { type: m.mime }));
      let el: HTMLElement;
      if (m.mime.startsWith('video/')) {
        const v = document.createElement('video');
        Object.assign(v, { src, autoplay: true, loop: true, muted: true, playsInline: true });
        v.setAttribute('playsinline', '');
        v.addEventListener('click', () => (v.paused ? v.play() : v.pause()));
        el = v;
      } else {
        el = Object.assign(document.createElement('img'), { src, alt: '' });
      }
      el.classList.add('art-full');
      fig.querySelector('img, .art-poster')?.replaceWith(el);
      if (el instanceof HTMLVideoElement) void el.play().catch(() => undefined);
      fig.after(mediaTools(fig, el, src, item.title));
    })
    .catch(() => undefined)
    .finally(() => fig.classList.remove('is-loading'));
}

/** Ver la creación sola: en pantalla completa o en una pestaña aparte (solo el video o la imagen). */
function mediaTools(fig: HTMLElement, media: HTMLElement, src: string, title: string): HTMLDivElement {
  const bar = document.createElement('div');
  bar.className = 'art-tools';
  const full = Object.assign(document.createElement('button'), { type: 'button', className: 'btn', textContent: 'Pantalla completa' });
  full.dataset.testid = 'art-fullscreen';
  full.addEventListener('click', () => {
    const v = media as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
    if (fig.requestFullscreen) void fig.requestFullscreen().catch(() => v.webkitEnterFullscreen?.());
    else v.webkitEnterFullscreen?.(); // iPhone: solo el video entra en pantalla completa
  });
  const alone = Object.assign(document.createElement('a'), { className: 'btn', textContent: 'Abrir aparte', href: src, target: '_blank', rel: 'noopener' });
  alone.dataset.testid = 'art-alone';
  alone.title = `Abrir "${title}" solo, en otra pestaña`;
  bar.append(full, alone);
  return bar;
}

export function sizeLabel(bytes: number): string {
  if (bytes >= 1e6) return `${(bytes / 1e6).toLocaleString('es', { maximumFractionDigits: 1 })} MB`;
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}

export function downloadsLabel(n: number): string {
  return n ? `${n.toLocaleString('es')} ${n === 1 ? 'descarga' : 'descargas'}` : 'Sin descargas todavía';
}

// ─── Página ───

const NO_CLOUD = 'La comunidad se ve dentro de RASTER: Inicio > Comunidad. Muy pronto también aquí.';

function preview(item: PublicItem, src: string | undefined, big = false): HTMLDivElement {
  const fig = document.createElement('div');
  fig.className = big ? 'art-preview art-preview-big' : 'art-preview';
  if (src) {
    const img = document.createElement('img');
    img.src = src;
    img.alt = '';
    img.loading = big ? 'eager' : 'lazy';
    img.decoding = 'async';
    fig.append(img);
  } else {
    // Sin vista previa (por ejemplo un cartel): el título grande, como se vería en la pared.
    const t = document.createElement('span');
    t.className = 'art-poster';
    t.textContent = item.title;
    fig.append(t);
  }
  const tag = document.createElement('span');
  tag.className = 'art-tag';
  tag.textContent = MEDIA_LABEL[item.media];
  fig.append(tag);
  return fig;
}

function card(item: PublicItem, src: string | undefined, detail: string): HTMLLIElement {
  const li = document.createElement('li');
  li.className = `art art-${item.media}`;
  const a = document.createElement('a');
  a.className = 'art-link';
  a.href = `${detail}?id=${encodeURIComponent(item.id)}`;
  const h = document.createElement('h3');
  h.textContent = item.title;
  const by = document.createElement('p');
  by.className = 'art-by';
  by.textContent = `por ${item.author}`;
  const meta = document.createElement('p');
  meta.className = 'art-meta';
  meta.textContent = `${LICENSE_LABEL[item.license]} · ${downloadsLabel(item.downloads)}`;
  a.append(preview(item, src), h, by, meta);
  li.append(a);
  // Bajar de un clic, sin entrar a la ficha (desde un PC es a lo que se viene).
  const get = Object.assign(document.createElement('button'), { type: 'button', className: 'btn art-get', textContent: 'Bajar' });
  get.dataset.testid = 'art-download';
  get.setAttribute('aria-label', `Bajar ${item.title}`);
  get.addEventListener('click', () => {
    get.disabled = true;
    get.textContent = 'Bajando…';
    void downloadPiece(item).then((name) => {
      get.disabled = false;
      get.textContent = name ? 'Listo' : 'No se pudo';
      setTimeout(() => (get.textContent = 'Bajar'), 3000);
    });
  });
  li.append(get);
  return li;
}

/** Baja el archivo .raster de un arte. Devuelve el nombre del archivo, o null si no se pudo. */
export async function downloadPiece(item: PublicItem): Promise<string | null> {
  const { url, key } = env();
  if (!url || !key) return null;
  const blob = await fetchRaster(url, key, item).catch(() => null);
  if (!blob) return null;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fileName(item.title);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
  return a.download;
}

/** Llena una lista de la comunidad (la portada: solo lo último, sin filtros). */
export function mountCommunity(list: HTMLElement, state: HTMLElement, limit = PAGE, detail = 'ver/'): void {
  const { url, key } = env();
  if (!url || !key) {
    state.textContent = NO_CLOUD;
    return;
  }
  loadCommunity(url, key, fetch, limit)
    .then(({ items, previews }) => {
      if (!items.length) {
        state.textContent = 'Todavía no hay artes publicados. Sé el primero: publica el tuyo desde RASTER.';
        return;
      }
      state.hidden = true;
      list.replaceChildren(...items.map((i) => card(i, i.previewPath ? previews.get(i.previewPath) : undefined, detail)));
    })
    .catch(() => {
      state.textContent = 'No se pudo cargar la comunidad ahora. Prueba otra vez en un rato.';
    });
}

/** La página /comunidad/: buscar, filtrar por tipo, ordenar y "Ver más". */
function mountBrowser(form: HTMLFormElement, list: HTMLElement, state: HTMLElement, more: HTMLButtonElement): void {
  const { url, key } = env();
  if (!url || !key) {
    state.textContent = NO_CLOUD;
    form.hidden = true;
    more.hidden = true;
    return;
  }
  let filters = readFilters(location.search);
  let offset = 0;
  let ticket = 0;
  const q = form.elements.namedItem('q') as HTMLInputElement;
  const order = form.elements.namedItem('orden') as HTMLSelectElement;
  const sync = () => {
    q.value = filters.q;
    order.value = filters.order;
    form.querySelectorAll<HTMLButtonElement>('[data-tipo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tipo === filters.media)));
  };
  const load = (append: boolean) => {
    const mine = ++ticket;
    if (!append) {
      offset = 0;
      state.hidden = false;
      state.textContent = 'Cargando…';
    }
    more.disabled = true;
    loadCommunity(url, key, fetch, PAGE, filters, offset)
      .then(({ items, previews }) => {
        if (mine !== ticket) return;
        const cards = items.map((i) => card(i, i.previewPath ? previews.get(i.previewPath) : undefined, 'ver/'));
        if (append) list.append(...cards);
        else list.replaceChildren(...cards);
        offset += items.length;
        more.hidden = items.length < PAGE;
        more.disabled = false;
        if (!list.childElementCount) {
          state.hidden = false;
          state.textContent = filters.q || filters.media ? 'No hay nada con esa búsqueda. Prueba con otra palabra o quita el filtro.' : 'Todavía no hay artes publicados. Sé el primero: publica el tuyo desde RASTER.';
        } else state.hidden = true;
      })
      .catch(() => {
        if (mine !== ticket) return;
        state.hidden = false;
        state.textContent = 'No se pudo cargar la comunidad ahora. Prueba otra vez en un rato.';
        more.disabled = false;
      });
  };
  const apply = (next: Partial<Filters>) => {
    filters = { ...filters, ...next };
    history.replaceState(null, '', location.pathname + writeFilters(filters));
    sync();
    load(false);
  };
  let typing = 0;
  q.addEventListener('input', () => {
    clearTimeout(typing);
    typing = window.setTimeout(() => apply({ q: q.value.trim().slice(0, 60) }), 300);
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(typing);
    apply({ q: q.value.trim().slice(0, 60) });
  });
  order.addEventListener('change', () => apply({ order: order.value as Order }));
  form.querySelectorAll<HTMLButtonElement>('[data-tipo]').forEach((b) => b.addEventListener('click', () => apply({ media: (b.dataset.tipo ?? '') as Filters['media'] })));
  more.addEventListener('click', () => load(true));
  sync();
  load(false);
}

/** La página de una creación: /comunidad/ver/?id=… */
function mountDetail(host: HTMLElement): void {
  const { url, key } = env();
  const say = (text: string) => {
    host.replaceChildren(Object.assign(document.createElement('p'), { className: 'community-state', textContent: text }));
  };
  const id = new URLSearchParams(location.search).get('id') ?? '';
  if (!url || !key) return say(NO_CLOUD);
  loadItem(url, key, id)
    .then((r) => {
      if (!r) return say('Esta creación no existe o ya no está publicada.');
      const { item, preview: src } = r;
      document.title = `${item.title} · Comunidad de RASTER`;
      const info = document.createElement('div');
      info.className = 'piece-info';
      const kicker = Object.assign(document.createElement('p'), { className: 'kicker', textContent: MEDIA_LABEL[item.media] });
      const h = Object.assign(document.createElement('h1'), { className: 'piece-title', textContent: item.title });
      const by = Object.assign(document.createElement('p'), { className: 'art-by', textContent: `por ${item.author}` });
      info.append(kicker, h, by);
      if (item.description) info.append(Object.assign(document.createElement('p'), { className: 'piece-desc', textContent: item.description }));
      const facts = document.createElement('dl');
      facts.className = 'piece-facts';
      const fact = (k: string, v: string) => facts.append(Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v }));
      fact('Licencia', `${LICENSE_LABEL[item.license]}. ${LICENSE_HELP[item.license]}`);
      fact('Descargas', downloadsLabel(item.downloads));
      if (item.bytes) fact('Tamaño', sizeLabel(item.bytes));
      if (item.publishedAt) fact('Publicado', new Date(item.publishedAt).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }));
      const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-red btn-big', textContent: 'Descargar para RASTER' });
      btn.dataset.testid = 'piece-download';
      const note = Object.assign(document.createElement('p'), { className: 'piece-note' });
      note.setAttribute('role', 'status');
      btn.addEventListener('click', () => {
        btn.disabled = true;
        note.textContent = 'Bajando…';
        downloadPiece(item)
          .then((name) => {
            note.textContent = name ? `Listo: ${name}. Ábrelo en RASTER (pasos abajo).` : 'No se pudo bajar ahora. Prueba otra vez en un rato.';
          })
          .finally(() => {
            btn.disabled = false;
          });
      });
      info.append(facts, btn, note);
      const steps = document.createElement('ol');
      for (const s of ['Abre RASTER en el computador o en el Android de la pared.', 'Inicio > Comunidad > Sin internet > Elegir archivo.', 'Elige el archivo que bajaste: queda en tu Arte, listo para proyectar.'])
        steps.append(Object.assign(document.createElement('li'), { textContent: s }));
      const how = document.createElement('section');
      how.className = 'howto piece-how';
      how.append(Object.assign(document.createElement('h2'), { textContent: 'Cómo ponerlo en tu pared' }), steps);
      const wrap = document.createElement('article');
      wrap.className = 'piece';
      const fig = preview(item, src, true);
      // La figura va en su columna: debajo salen "Pantalla completa" y "Abrir aparte".
      const col = document.createElement('div');
      col.className = 'art-col';
      col.append(fig);
      wrap.append(col, info);
      playMedia(fig, item, url, key);
      const talk = document.createElement('section');
      talk.className = 'comments';
      host.replaceChildren(wrap, how, talk);
      mountComments(talk, 'item', item.id);
    })
    .catch(() => say('No se pudo cargar ahora. Prueba otra vez en un rato.'));
}

// Solo en el navegador (las pruebas importan las funciones de arriba sin página).
if (typeof document !== 'undefined') {
  const form = document.getElementById('community-search') as HTMLFormElement | null;
  const list = document.getElementById('community');
  const state = document.getElementById('community-state');
  const more = document.getElementById('community-more') as HTMLButtonElement | null;
  if (form && list && state && more) mountBrowser(form, list, state, more);
  const home = document.getElementById('community-home');
  const homeState = document.getElementById('community-home-state');
  if (home && homeState) mountCommunity(home, homeState, HOME_LIMIT, 'comunidad/ver/');
  const piece = document.getElementById('piece');
  if (piece) mountDetail(piece);
}
