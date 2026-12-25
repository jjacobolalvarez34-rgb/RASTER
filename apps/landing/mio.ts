// "Lo que publiqué" en la web (D-101): lo que esta cuenta subió a la comunidad, en cualquier estado
// (en revisión, publicado, no aprobado u oculto), como la pestaña de la app. Se entra con la cuenta
// de RASTER (correo y contraseña). La base solo deja ver lo propio (RLS "ver lo propio").

import { activeSession, el, env, headers, loginForm, saveSession, type Session } from './nube.ts';
import { isModerator } from './revisar.ts';

export type Status = 'revision' | 'publicado' | 'rechazado' | 'oculto';
export type Kind = 'arte' | 'pared' | 'pregunta' | 'aviso' | 'nivel' | 'pulso';

export interface Mine {
  id: string;
  kind: Kind;
  title: string;
  status: Status;
  note: string;
  createdAt: string;
  downloads: number | null;
}

export const STATUS_LABEL: Record<Status, string> = {
  revision: 'En revisión',
  publicado: 'Publicado',
  rechazado: 'No aprobado',
  oculto: 'Oculto por reportes',
};

export const KIND_LABEL: Record<Kind, string> = { arte: 'Arte', pared: 'Pared', pregunta: 'Pregunta', aviso: 'Aviso', nivel: 'Nivel de PULSO', pulso: 'Publicación de PULSO' };

const UUID = /^[0-9a-f-]{36}$/i;

/** Las tres consultas de lo propio (la cuenta va en el filtro; la base igual lo exige). */
export function mineQueries(uid: string): { arte: string; posts: string; niveles: string } {
  const who = `owner=eq.${encodeURIComponent(uid)}`;
  return {
    arte: `/rest/v1/community_items?select=id,title,status,review_note,downloads,created_at&${who}&order=created_at.desc&limit=100`,
    posts: `/rest/v1/community_posts?select=id,kind,title,status,review_note,created_at&${who}&order=created_at.desc&limit=100`,
    niveles: `/rest/v1/pulso_levels?select=id,title,status,review_note,downloads,created_at&${who}&order=created_at.desc&limit=100`,
  };
}

const STATUSES = Object.keys(STATUS_LABEL) as Status[];

/** Limpia lo que llega de la base; lo raro se salta. `kind`: el de la tabla (los posts traen el suyo). */
export function parseMine(raw: unknown, kind: Kind | null): Mine[] {
  if (!Array.isArray(raw)) return [];
  const out: Mine[] = [];
  for (const r of raw as Record<string, unknown>[]) {
    const k = kind ?? (r?.kind as Kind);
    if (!r || typeof r.id !== 'string' || !UUID.test(r.id) || typeof r.title !== 'string' || !(k in KIND_LABEL)) continue;
    if (!STATUSES.includes(r.status as Status)) continue;
    out.push({
      id: r.id,
      kind: k,
      title: r.title.slice(0, 80),
      status: r.status as Status,
      note: typeof r.review_note === 'string' ? r.review_note.slice(0, 200) : '',
      createdAt: typeof r.created_at === 'string' ? r.created_at : '',
      downloads: typeof r.downloads === 'number' && Number.isFinite(r.downloads) ? r.downloads : null,
    });
  }
  return out;
}

/** Todo junto, lo más nuevo primero. */
export function mergeMine(...lists: Mine[][]): Mine[] {
  return lists.flat().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** A dónde lleva cada cosa, solo si ya está publicada (lo demás no se ve en la web). */
export function linkOf(m: Mine, root: string): string | null {
  if (m.status !== 'publicado') return null;
  if (m.kind === 'arte') return `${root}comunidad/ver/?id=${m.id}`;
  if (m.kind === 'nivel') return `${root}pulso/nivel/?id=${m.id}`;
  if (m.kind === 'pulso') return `${root}pulso/publicacion/?id=${m.id}`;
  return `${root}comunidad/post/?id=${m.id}`;
}

export async function loadMine(url: string, key: string, s: Session, http: typeof fetch = fetch): Promise<Mine[]> {
  const q = mineQueries(s.uid);
  const get = async (path: string, kind: Kind | null) => {
    const res = await http(url + path, { headers: headers(key, s.token) });
    if (!res.ok) throw new Error(`mio ${res.status}`);
    return parseMine(await res.json(), kind);
  };
  const [arte, posts, niveles] = await Promise.all([get(q.arte, 'arte'), get(q.posts, null), get(q.niveles, 'nivel')]);
  return mergeMine(arte, posts, niveles);
}

const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
};

export function mineRow(m: Mine, root: string): HTMLLIElement {
  const li = el('li', 'mine-row');
  li.dataset.testid = 'mine-row';
  const info = el('div', 'mine-info');
  const link = linkOf(m, root);
  const title = link ? el('a', 'mine-title', m.title) : el('b', 'mine-title', m.title);
  if (link) (title as HTMLAnchorElement).href = link;
  const meta = [KIND_LABEL[m.kind], when(m.createdAt), m.downloads === null ? '' : `${m.downloads} ${m.downloads === 1 ? 'bajada' : 'bajadas'}`].filter(Boolean).join(' · ');
  info.append(title, el('small', 'mine-meta', meta));
  if (m.note) info.append(el('small', 'mine-note', `Moderación: ${m.note}`));
  const st = el('span', `mine-status mine-status-${m.status}`, STATUS_LABEL[m.status]);
  li.append(info, st);
  return li;
}

/** Arma la página: pide entrar si hace falta y lista lo propio. */
export function mountMine(host: HTMLElement, root = '../../'): void {
  const { url, key } = env();
  if (!url || !key) {
    host.replaceChildren(el('p', 'community-state', 'Lo que publicaste se ve dentro de RASTER: Inicio > Comunidad > Lo que publiqué.'));
    return;
  }
  const show = async () => {
    const s = await activeSession(url, key);
    if (!s) {
      host.replaceChildren(loginForm('Entra con tu cuenta de RASTER para ver lo que publicaste.', () => void show()));
      return;
    }
    const state = el('p', 'community-state', 'Cargando…');
    state.setAttribute('role', 'status');
    const out = el('button', 'btn mine-out', 'Salir de la cuenta');
    out.type = 'button';
    out.addEventListener('click', () => {
      saveSession(null);
      void show();
    });
    host.replaceChildren(state);
    // A los moderadores se les abre también lo que espera aprobación.
    void isModerator(url, key, s)
      .then((yes) => {
        if (!yes || !state.isConnected) return;
        const go = el('a', 'btn btn-red rv-go', 'Por revisar');
        go.href = `${root}comunidad/revisar/`;
        host.prepend(go);
      })
      .catch(() => undefined);
    try {
      const list = await loadMine(url, key, s);
      if (!list.length) {
        state.textContent = 'Todavía no publicaste nada. Usa "+ Publicar" arriba.';
        host.append(out);
        return;
      }
      state.textContent = `${list.length} ${list.length === 1 ? 'publicación' : 'publicaciones'}. Lo que está en revisión sale cuando alguien del equipo lo apruebe.`;
      const ul = el('ul', 'mine-list');
      ul.dataset.testid = 'mine-list';
      ul.append(...list.map((m) => mineRow(m, root)));
      host.append(ul, out);
    } catch {
      state.textContent = 'No se pudo cargar ahora. Prueba otra vez en un rato.';
      host.append(out);
    }
  };
  void show();
}

const host = typeof document === 'undefined' ? null : document.getElementById('mine');
if (host) mountMine(host);
