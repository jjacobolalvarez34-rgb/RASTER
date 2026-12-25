// "Por revisar" en la web (D-115): lo que espera aprobación en la comunidad (niveles de PULSO, paredes y artes) y los
// posts ocultos por reportes. Solo para cuentas moderadoras. Quien decide es la base (RLS "revisar"): esta página solo
// muestra y manda el cambio, y comprueba que de verdad quedó hecho.

import { activeSession, el, env, headers, loginForm, saveSession, signPaths, type Session } from './nube.ts';
import { DIFF_LABEL, clock, levelFile, levelFileName, parseLevels, type Level } from './pulso.ts';
import { cleanImgs } from './pulso-mapa.ts';
import { fetchSong } from './pulso-musica.ts';

export type Table = 'pulso_levels' | 'community_posts' | 'community_items';
export interface Pending {
  id: string;
  table: Table;
  label: string;
  title: string;
  author: string;
  createdAt: string;
  /** Datos cortos para decidir, uno por renglón. */
  facts: string[];
  text: string;
  /** Imágenes en el depósito "comunidad". */
  images: string[];
  /** Las que vienen dentro del nivel, listas para mostrar. */
  inside?: string[];
  level?: Level;
}

const UUID = /^[0-9a-f-]{36}$/i;
const POST_LABEL: Record<string, string> = { pared: 'Pared', pregunta: 'Pregunta', aviso: 'Aviso', pulso: 'Publicación de PULSO' };
const LEVEL_COLUMNS = 'id,title,artist,author,lyrics,lines,words,duration_s,difficulty,downloads,published_at,pieces,audio_path,permission';

export const QUERIES: Record<Table, string> = {
  pulso_levels: `select=${LEVEL_COLUMNS},imgs:map->imgs,created_at&status=eq.revision`,
  community_posts: 'select=id,kind,title,author,body,photos,game,status,created_at&status=in.(revision,oculto)',
  community_items: 'select=id,title,author,description,license,preview_path,created_at&status=eq.revision',
};

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Limpia lo que llega de la base; lo raro se salta. */
export function parsePending(raw: unknown, table: Table): Pending[] {
  if (!Array.isArray(raw)) return [];
  const out: Pending[] = [];
  for (const r of raw as Record<string, unknown>[]) {
    if (!r || typeof r.id !== 'string' || !UUID.test(r.id) || typeof r.title !== 'string') continue;
    const base = { id: r.id, table, title: str(r.title, 80), author: str(r.author, 40), createdAt: str(r.created_at, 40), images: [] as string[] };
    if (table === 'pulso_levels') {
      const [level] = parseLevels([r]);
      if (!level) continue;
      const facts = [
        level.artist ? `Artista: ${level.artist}` : 'Sin artista',
        `${clock(level.duration)} · ${DIFF_LABEL[level.difficulty]} · ${level.lines} líneas${level.pieces ? ` · hecho a mano, ${level.pieces} piezas` : ''}`,
        level.audioPath ? `Con música. Permiso de: ${level.permission}` : 'Sin música',
      ];
      out.push({ ...base, label: 'Nivel de PULSO', facts, text: level.lyrics, level, inside: cleanImgs(r.imgs).map((i) => i.d) });
    } else if (table === 'community_posts') {
      const photos = Array.isArray(r.photos) ? r.photos.filter((p): p is string => typeof p === 'string').slice(0, 4) : [];
      const facts = [r.game ? `Juego: ${str(r.game, 40)}` : '', r.status === 'oculto' ? 'Se ocultó por reportes: aprobarlo lo vuelve a mostrar.' : ''].filter(Boolean);
      out.push({ ...base, label: POST_LABEL[String(r.kind)] ?? 'Post', facts, text: str(r.body, 1000), images: photos });
    } else {
      out.push({ ...base, label: 'Arte', facts: r.license ? [`Licencia: ${str(r.license, 40)}`] : [], text: str(r.description, 600), images: typeof r.preview_path === 'string' ? [r.preview_path] : [] });
    }
  }
  return out;
}

export async function isModerator(url: string, key: string, s: Session, http: typeof fetch = fetch): Promise<boolean> {
  const res = await http(`${url}/rest/v1/rpc/es_moderador`, { method: 'POST', headers: { ...headers(key, s.token), 'Content-Type': 'application/json' }, body: '{}' });
  if (!res.ok) throw new Error(`moderador ${res.status}`);
  return (await res.json()) === true;
}

/** Todo lo pendiente, lo más viejo primero (lleva más tiempo esperando). */
export async function loadPending(url: string, key: string, s: Session, http: typeof fetch = fetch, tables = Object.keys(QUERIES) as Table[], pulsoOnly = false): Promise<Pending[]> {
  const lists = await Promise.all(
    tables.map(async (t) => {
      const res = await http(`${url}/rest/v1/${t}?${QUERIES[t]}${pulsoOnly && t === 'community_posts' ? '&kind=eq.pulso' : ''}&order=created_at.asc&limit=50`, { headers: headers(key, s.token) });
      if (!res.ok) throw new Error(`${t} ${res.status}`);
      return parsePending(await res.json(), t);
    }),
  );
  return lists.flat().sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Aprueba o no aprueba. Si la base no deja, no da error: devuelve cero filas; por eso se piden de vuelta. */
export async function review(url: string, key: string, s: Session, p: Pick<Pending, 'id' | 'table'>, status: 'publicado' | 'rechazado', note = '', http: typeof fetch = fetch): Promise<boolean> {
  const res = await http(`${url}/rest/v1/${p.table}?id=eq.${encodeURIComponent(p.id)}&select=id,status`, {
    method: 'PATCH',
    headers: { ...headers(key, s.token), 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify({ status, review_note: note.replace(/\s+/g, ' ').trim().slice(0, 200) }),
  }).catch(() => null);
  const rows: unknown = res?.ok ? await res.json().catch(() => null) : null;
  return Array.isArray(rows) && rows.length === 1 && (rows[0] as { status?: unknown }).status === status;
}

/** El nivel entero, con mapa, luces y música, para probarlo en PULSO antes de decidir. */
async function downloadLevel(url: string, key: string, s: Session, id: string): Promise<void> {
  const res = await fetch(`${url}/rest/v1/pulso_levels?select=${LEVEL_COLUMNS},map,base,look&id=eq.${encodeURIComponent(id)}&limit=1`, { headers: headers(key, s.token) });
  const [l] = res.ok ? parseLevels(await res.json()) : [];
  if (!l) throw new Error('sin nivel');
  const song = l.audioPath ? await fetchSong(url, key, l.audioPath, [l.artist, l.title].filter(Boolean).join(' - '), fetch, s.token) : null;
  if (l.audioPath && !song) throw new Error('sin música');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([levelFile({ ...l, song })], { type: 'application/json' }));
  a.download = levelFileName(l.title);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}

const button = (cls: string, text: string, id: string) => {
  const b = el('button', cls, text);
  b.type = 'button';
  b.dataset.testid = id;
  return b;
};

function card(p: Pending, url: string, key: string, images: Map<string, string>, songs: Map<string, string>, session: () => Promise<Session | null>, done: () => void): HTMLLIElement {
  const li = el('li', 'rv-card');
  li.dataset.testid = 'review-card';
  const date = new Date(p.createdAt);
  const when = Number.isNaN(date.getTime()) ? '' : ` · ${date.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  li.append(el('p', 'rv-kind', p.label + when), el('h2', 'rv-title', p.title), el('p', 'rv-by', `De ${p.author || 'alguien sin firma'}`));
  for (const f of p.facts) li.append(el('p', 'rv-fact', f));
  const pics = [...p.images.map((i) => images.get(i)).filter((x): x is string => !!x), ...(p.inside ?? [])];
  if (pics.length) {
    const box = el('div', 'rv-pics');
    for (const src of pics) {
      const img = el('img');
      Object.assign(img, { src, alt: `Imagen de ${p.title}`, loading: 'lazy' });
      box.append(img);
    }
    li.append(box);
  }
  const msg = el('p', 'rv-msg');
  msg.setAttribute('role', 'status');
  if (p.level?.audioPath) {
    const src = songs.get(p.level.audioPath);
    if (src) {
      const audio = el('audio', 'rv-audio');
      Object.assign(audio, { controls: true, preload: 'none', src });
      audio.setAttribute('aria-label', `Música de ${p.title}`);
      li.append(audio);
    } else li.append(el('p', 'rv-fact', 'No se pudo abrir la música: descarga el nivel para revisarla.'));
  }
  if (p.text && p.level) {
    const d = el('details', 'rv-lyrics');
    d.append(el('summary', '', 'Ver la letra'), el('pre', '', p.text));
    li.append(d);
  } else if (p.text) li.append(el('p', 'rv-text', p.text));

  const ok = button('btn btn-red', 'Aprobar', 'review-ok');
  const no = button('btn', 'No aprobar', 'review-no');
  const acts = el('div', 'rv-acts');
  acts.append(ok, no);
  if (p.level) {
    const get = button('btn', 'Descargar para probar', 'review-get');
    get.addEventListener('click', () => {
      get.disabled = true;
      msg.textContent = 'Bajando…';
      void session()
        .then((s) => (s ? downloadLevel(url, key, s, p.id) : Promise.reject(new Error('sesión'))))
        .then(() => (msg.textContent = 'Listo: ábrelo en PULSO.'))
        .catch(() => (msg.textContent = 'No se pudo bajar. Prueba otra vez.'))
        .finally(() => (get.disabled = false));
    });
    acts.append(get);
  }
  // No aprobar pide el motivo: quien lo subió lo ve en "Lo que publiqué".
  const why = el('form', 'rv-why');
  why.hidden = true;
  const input = el('input');
  Object.assign(input, { type: 'text', maxLength: 200, placeholder: 'Por ejemplo: la letra está corrida' });
  const label = el('label', '', 'Motivo (lo ve quien lo subió)');
  label.append(input);
  const send = button('btn', 'Confirmar: no aprobar', 'review-no-ok');
  send.type = 'submit';
  why.append(label, send);
  no.addEventListener('click', () => {
    why.hidden = !why.hidden;
    if (!why.hidden) input.focus();
  });
  const decide = async (status: 'publicado' | 'rechazado') => {
    const all = [ok, no, send];
    all.forEach((b) => (b.disabled = true));
    msg.textContent = 'Guardando…';
    const s = await session();
    if (s && (await review(url, key, s, p, status, status === 'rechazado' ? input.value : ''))) {
      li.replaceChildren(el('p', 'rv-kind', status === 'publicado' ? 'Aprobado: ya salió en la web' : 'No aprobado'), el('h2', 'rv-title', p.title));
      li.classList.add('is-done');
      done();
      return;
    }
    msg.textContent = s ? 'No se pudo guardar. Prueba otra vez.' : 'La sesión se cerró: recarga la página y entra otra vez.';
    all.forEach((b) => (b.disabled = false));
  };
  ok.addEventListener('click', () => void decide('publicado'));
  why.addEventListener('submit', (e) => {
    e.preventDefault();
    void decide('rechazado');
  });
  li.append(acts, why, msg);
  return li;
}

export function mountReview(host: HTMLElement): void {
  const { url, key } = env();
  if (!url || !key) {
    host.replaceChildren(el('p', 'community-state', 'La comunidad todavía no está conectada en esta página.'));
    return;
  }
  // En la página de PULSO (/pulso/revisar/) salen solo sus niveles y sus publicaciones.
  const pulsoOnly = host.dataset.only === 'pulso';
  const only = (Object.keys(QUERIES) as Table[]).filter((t) => !pulsoOnly || t !== 'community_items');
  const session = () => activeSession(url, key);
  const show = async () => {
    const s = await session();
    if (!s) {
      host.replaceChildren(loginForm('Entra con tu cuenta de moderador.', () => void show()));
      return;
    }
    const state = el('p', 'community-state', 'Cargando…');
    state.setAttribute('role', 'status');
    const out = button('btn mine-out', 'Salir de la cuenta', 'review-out');
    out.addEventListener('click', () => {
      saveSession(null);
      void show();
    });
    host.replaceChildren(state);
    try {
      if (!(await isModerator(url, key, s))) {
        state.textContent = 'Esta cuenta no puede revisar la comunidad. Entra con una cuenta de moderador.';
        host.append(out);
        return;
      }
      const list = await loadPending(url, key, s, fetch, only, pulsoOnly);
      let left = list.length;
      const count = () => (state.textContent = left ? `${left} por revisar. Lo que lleva más tiempo esperando va primero.` : 'No hay nada por revisar.');
      count();
      const paths = [...new Set(list.flatMap((p) => p.images))];
      const audio = list.map((p) => p.level?.audioPath).filter((x): x is string => !!x);
      const [images, songs] = await Promise.all([signPaths(url, key, paths, fetch, 'comunidad', s.token), signPaths(url, key, audio, fetch, 'pulso-musica', s.token)]);
      const ul = el('ul', 'rv-list');
      ul.append(
        ...list.map((p) =>
          card(p, url, key, images, songs, session, () => {
            left -= 1;
            count();
          }),
        ),
      );
      host.append(ul, out);
    } catch {
      state.textContent = 'No se pudo cargar ahora. Prueba otra vez en un rato.';
      host.append(out);
    }
  };
  void show();
}

const host = typeof document === 'undefined' ? null : document.getElementById('review');
if (host) mountReview(host);
