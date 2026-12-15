// Página "Comunidad" de la web (2026-12-14): muestra lo publicado en la comunidad de RASTER
// (D-063), leído de la nube con la clave pública, como visitante. Las reglas de la base solo dejan
// ver lo aprobado y sus vistas previas (supabase/migrations/20261214_comunidad.sql).
//
// Configuración (variables de Cloudflare Pages o apps/landing/.env):
//   VITE_SUPABASE_URL               dirección del proyecto de Supabase
//   VITE_SUPABASE_PUBLISHABLE_KEY   clave pública (la misma de la app; no es secreta, pero no se sube a git)
// Sin ellas, la página dice que la comunidad se ve dentro de RASTER.
//
// Todo lo que escribe la gente (título, autor, descripción) entra como texto, nunca como HTML.

export type Media = 'imagen' | 'video' | 'animacion' | 'cartel';

export interface PublicItem {
  id: string;
  title: string;
  author: string;
  description: string;
  media: Media;
  license: 'cc-by' | 'cc0' | 'raster';
  previewPath: string | null;
  downloads: number;
}

export const MEDIA_LABEL: Record<Media, string> = { imagen: 'Imagen', video: 'Video', animacion: 'Animación', cartel: 'Cartel' };
export const LICENSE_LABEL: Record<PublicItem['license'], string> = { 'cc-by': 'CC BY', cc0: 'CC0', raster: 'Solo en RASTER' };

const COLUMNS = 'id,title,author,description,media,license,preview_path,downloads';
const LIMIT = 48;
/** En la portada, solo lo último. */
export const HOME_LIMIT = 6;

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
      downloads: Math.max(0, Number(r.downloads) || 0),
    });
  }
  return out;
}

/** Lee lo publicado y firma sus vistas previas (el depósito es privado: firmas de una hora). */
export async function loadCommunity(url: string, key: string, http: typeof fetch = fetch, limit = LIMIT): Promise<{ items: PublicItem[]; previews: Map<string, string> }> {
  const base = url.replace(/\/+$/, '');
  const res = await http(`${base}/rest/v1/community_items?select=${COLUMNS}&status=eq.publicado&order=published_at.desc&limit=${Math.max(1, Math.min(LIMIT, Math.floor(limit)))}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  if (!res.ok) throw new Error(`comunidad ${res.status}`);
  const items = parseItems(await res.json());
  const previews = new Map<string, string>();
  const paths = items.map((i) => i.previewPath).filter((p): p is string => !!p);
  if (paths.length) {
    const s = await http(`${base}/storage/v1/object/sign/comunidad`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresIn: 3600, paths }),
    }).catch(() => null);
    const signed: unknown = s?.ok ? await s.json().catch(() => null) : null;
    if (Array.isArray(signed)) {
      for (const x of signed as { path?: string; signedURL?: string; error?: string | null }[]) {
        if (x.path && x.signedURL && !x.error) previews.set(x.path, `${base}/storage/v1${x.signedURL}`);
      }
    }
  }
  return { items, previews };
}

function card(item: PublicItem, preview: string | undefined): HTMLLIElement {
  const li = document.createElement('li');
  li.className = `art art-${item.media}`;
  const fig = document.createElement('div');
  fig.className = 'art-preview';
  if (preview) {
    const img = document.createElement('img');
    img.src = preview;
    img.alt = '';
    img.loading = 'lazy';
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
  const h = document.createElement('h3');
  h.textContent = item.title;
  const by = document.createElement('p');
  by.className = 'art-by';
  by.textContent = `por ${item.author}`;
  const meta = document.createElement('p');
  meta.className = 'art-meta';
  meta.textContent = `${LICENSE_LABEL[item.license]}${item.downloads ? ` · ${item.downloads.toLocaleString('es')} ${item.downloads === 1 ? 'vez traído' : 'veces traído'}` : ''}`;
  li.append(fig, h, by);
  if (item.description) {
    const d = document.createElement('p');
    d.className = 'art-desc';
    d.textContent = item.description;
    li.append(d);
  }
  li.append(meta);
  return li;
}

/** Llena una lista de la comunidad (la página entera o la portada). */
export function mountCommunity(list: HTMLElement, state: HTMLElement, limit = LIMIT): void {
  const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
  const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim();
  if (!url || !key) {
    state.textContent = 'La comunidad se ve dentro de RASTER: Inicio > Comunidad. Muy pronto también aquí.';
  } else {
    loadCommunity(url, key, fetch, limit)
      .then(({ items, previews }) => {
        if (!items.length) {
          state.textContent = 'Todavía no hay artes publicados. Sé el primero: publica el tuyo desde RASTER.';
          return;
        }
        state.hidden = true;
        list.replaceChildren(...items.map((i) => card(i, i.previewPath ? previews.get(i.previewPath) : undefined)));
      })
      .catch(() => {
        state.textContent = 'No se pudo cargar la comunidad ahora. Prueba otra vez en un rato.';
      });
  }
}

// Solo en el navegador (las pruebas importan las funciones de arriba sin página).
if (typeof document !== 'undefined') {
  const list = document.getElementById('community');
  const state = document.getElementById('community-state');
  if (list && state) mountCommunity(list, state);
  const home = document.getElementById('community-home');
  const homeState = document.getElementById('community-home-state');
  if (home && homeState) mountCommunity(home, homeState, HOME_LIMIT);
}
