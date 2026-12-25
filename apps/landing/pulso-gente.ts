// La gente de PULSO (D-122): publicaciones, "Mi espacio" y el perfil público. Todo con la cuenta de RASTER, gratis.
// Reglas en la base: supabase/migrations/20261224_pulso_cuenta.sql. Lo que escribe la gente entra como texto, nunca
// como HTML. Los comentarios, las reacciones y los reportes son los mismos de la comunidad de RASTER (foro.ts).

import { checkPost, excerpt, failed, isOwner, loadReactions, mountComments, reactionBar, sendReport, timeAgo, toJpeg, type Reactions } from './foro.ts';
import { mineRow, parseMine, type Mine } from './mio.ts';
import { activeSession, el, env, headers, loadSession, loginForm, rememberSignature, saveSession, signPaths, signature, type Session } from './nube.ts';
import { sing } from './pulso-anim.ts';
import { AVATARS, SEALS, avatarSvg, playerLevel } from './pulso-logros.ts';
import { levelFileName, loadLevelsWhere, row, type Level } from './pulso.ts';

const NO_CLOUD = 'La comunidad de PULSO todavía no está conectada en esta página. Muy pronto.';
const LATER = 'No se pudo cargar ahora. Prueba otra vez en un rato.';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PHOTO = /^[0-9a-f-]{36}\/pulso\/[0-9a-f-]{36}\.jpg$/i;
export const FEED_PAGE = 20;
export const NAME_MAX = 16;

const uuid = (v: unknown): string | null => (typeof v === 'string' && UUID.test(v) ? v : null);
const count = (v: unknown): number => Math.max(0, Math.floor(Number(v) || 0));
const line = (v: unknown, max: number): string => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const json = (key: string, token: string) => ({ ...headers(key, token), 'Content-Type': 'application/json' });

// ─── Publicaciones ───

export interface Note {
  id: string;
  author: string;
  title: string;
  body: string;
  photo: string | null;
  profile: string | null;
  level: string | null;
  comments: number;
  publishedAt: string | null;
}

const NOTE_COLUMNS = 'id,author,title,body,photos,profile,level_id,comments,published_at';

/** Limpia lo que llega de la base; lo raro se salta. */
export function parseNotes(v: unknown): Note[] {
  if (!Array.isArray(v)) return [];
  const out: Note[] = [];
  for (const raw of v) {
    const r = (raw ?? {}) as Record<string, unknown>;
    const id = uuid(r.id);
    if (!id || typeof r.title !== 'string') continue;
    const photo: unknown = Array.isArray(r.photos) ? r.photos[0] : null;
    out.push({
      id,
      author: line(r.author, 40),
      title: line(r.title, 80),
      body: String(r.body ?? '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 1000),
      photo: typeof photo === 'string' && PHOTO.test(photo) ? photo : null,
      profile: uuid(r.profile),
      level: uuid(r.level_id),
      comments: count(r.comments),
      publishedAt: typeof r.published_at === 'string' ? r.published_at : null,
    });
  }
  return out;
}

/** Las publicadas, lo más nuevo primero: todas, una sola o las de un perfil. */
export function notesQuery(by: { id?: string; profile?: string } = {}, offset = 0): string {
  const one = by.id ? `&id=eq.${by.id}` : by.profile ? `&profile=eq.${by.profile}` : '';
  return `/rest/v1/community_posts?select=${NOTE_COLUMNS}&status=eq.publicado&kind=eq.pulso${one}&order=published_at.desc&limit=${FEED_PAGE}&offset=${count(offset)}`;
}

export async function loadNotes(url: string, key: string, by: { id?: string; profile?: string } = {}, offset = 0, http: typeof fetch = fetch): Promise<Note[]> {
  if ((by.id !== undefined && !uuid(by.id)) || (by.profile !== undefined && !uuid(by.profile))) return [];
  const res = await http(url + notesQuery(by, offset), { headers: headers(key) });
  if (!res.ok) throw new Error(`publicaciones ${res.status}`);
  return parseNotes(await res.json());
}

/** Manda una publicación. Con texto o un nivel sale al instante; con imagen espera revisión. */
export async function sendNote(
  url: string,
  key: string,
  s: Session,
  n: { title: string; body: string; author: string; level?: string | null; image?: Blob | null },
  http: typeof fetch = fetch,
): Promise<{ id: string; waiting: boolean } | { error: string }> {
  const bad = checkPost({ kind: 'pregunta', title: n.title, body: n.body, author: n.author });
  if (bad) return { error: bad };
  const no = 'No se pudo: llegaste a 5 publicaciones en la última hora, o el texto tiene una palabra que no se permite.';
  const photos: string[] = [];
  if (n.image) {
    const path = `${s.uid}/pulso/${crypto.randomUUID()}.jpg`;
    const up = await http(`${url}/storage/v1/object/comunidad/${path}`, { method: 'POST', headers: { ...headers(key, s.token), 'Content-Type': 'image/jpeg', 'x-upsert': 'false' }, body: n.image }).catch(() => null);
    if (!up?.ok) return failed(up, 'No se pudo subir la imagen. Prueba otra vez.', no);
    photos.push(path);
  }
  const res = await http(`${url}/rest/v1/community_posts?select=id`, {
    method: 'POST',
    headers: { ...json(key, s.token), Prefer: 'return=representation' },
    body: JSON.stringify({ kind: 'pulso', title: line(n.title, 80), body: n.body.trim().slice(0, 1000), author: line(n.author, 40), photos, level_id: uuid(n.level), status: photos.length ? 'revision' : 'publicado' }),
  }).catch(() => null);
  const rows = res?.ok ? ((await res.json().catch(() => null)) as { id?: string }[] | null) : null;
  if (rows?.[0]?.id) return { id: rows[0].id, waiting: photos.length > 0 };
  return failed(res, 'No se pudo publicar ahora. Prueba otra vez.', no);
}

// ─── Perfil ───

export interface Profile {
  id: string;
  name: string;
  avatar: number;
  score: number;
  games: number;
  lit: number;
  bosses: number;
  seals: string[];
  since: string;
}

export function parseProfile(v: unknown): Profile | null {
  const r = ((Array.isArray(v) ? v[0] : v) ?? {}) as Record<string, unknown>;
  const id = uuid(r.id);
  const name = line(r.name, NAME_MAX);
  if (!id || !name) return null;
  const has = new Set(Array.isArray(r.seals) ? r.seals : []);
  return {
    id,
    name,
    avatar: count(r.avatar) % AVATARS.length,
    score: count(r.score),
    games: count(r.games),
    lit: count(r.lit),
    bosses: count(r.bosses),
    seals: SEALS.map((s) => s[0]).filter((s) => has.has(s)),
    since: typeof r.created_at === 'string' ? r.created_at : '',
  };
}

/** El perfil que ve cualquiera. */
export async function loadProfile(url: string, key: string, id: string, http: typeof fetch = fetch): Promise<Profile | null> {
  if (!uuid(id)) return null;
  const res = await http(`${url}/rest/v1/rpc/pulso_perfil`, { method: 'POST', headers: json(key, key), body: JSON.stringify({ perfil: id }) });
  if (!res.ok) throw new Error(`perfil ${res.status}`);
  return parseProfile(await res.json());
}

/** El de la cuenta que tiene la sesión. null si todavía no lo creó. */
export async function myProfile(url: string, key: string, s: Session, http: typeof fetch = fetch): Promise<Profile | null> {
  const res = await http(`${url}/rest/v1/pulso_profiles?select=id,name,avatar,score,games,lit,bosses,seals,created_at&owner=eq.${s.uid}`, { headers: headers(key, s.token) });
  if (!res.ok) throw new Error(`perfil ${res.status}`);
  return parseProfile(await res.json());
}

/** Crea el perfil o le cambia el nombre y el dibujo. Los puntos no se tocan: esos los pone el juego. */
export async function saveProfile(url: string, key: string, s: Session, p: { name: string; avatar: number }, http: typeof fetch = fetch): Promise<{ profile: Profile } | { error: string }> {
  const name = line(p.name, NAME_MAX);
  if (!name) return { error: 'Escribe tu nombre.' };
  const res = await http(`${url}/rest/v1/pulso_profiles?on_conflict=owner&select=id,name,avatar,score,games,lit,bosses,seals,created_at`, {
    method: 'POST',
    headers: { ...json(key, s.token), Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify({ owner: s.uid, name, avatar: count(p.avatar) % AVATARS.length }),
  }).catch(() => null);
  const profile = res?.ok ? parseProfile(await res.json().catch(() => null)) : null;
  return profile ? { profile } : failed(res, 'No se pudo guardar ahora. Prueba otra vez.', 'Ese nombre no se puede usar. Prueba con otro.');
}

export interface Draft {
  id: string;
  title: string;
  artist: string;
  updatedAt: string;
}

export function parseDrafts(v: unknown): Draft[] {
  if (!Array.isArray(v)) return [];
  return (v as Record<string, unknown>[]).flatMap((r) => {
    const id = uuid(r?.id);
    return id ? [{ id, title: line(r.title, 60) || 'Sin nombre', artist: line(r.artist, 60), updatedAt: typeof r.updated_at === 'string' ? r.updated_at : '' }] : [];
  });
}

/** Borra algo propio. La base contesta con lo que de verdad borró. */
export async function removeMine(url: string, key: string, s: Session, table: 'pulso_drafts' | 'community_posts', id: string, http: typeof fetch = fetch): Promise<boolean> {
  if (!uuid(id)) return false;
  const res = await http(`${url}/rest/v1/${table}?id=eq.${id}&owner=eq.${s.uid}&select=id`, { method: 'DELETE', headers: { ...headers(key, s.token), Prefer: 'return=representation' } }).catch(() => null);
  const rows: unknown = res?.ok ? await res.json().catch(() => null) : null;
  return Array.isArray(rows) && rows.length === 1;
}

// ─── Piezas de la página ───

const say = (text: string) => {
  const p = el('p', 'community-state', text);
  p.setAttribute('role', 'status');
  return p;
};
const button = (cls: string, text: string, id = '') => {
  const b = el('button', cls, text);
  b.type = 'button';
  if (id) b.dataset.testid = id;
  return b;
};
const link = (cls: string, text: string, href: string) => {
  const a = el('a', cls, text);
  a.href = href;
  return a;
};
const queryId = () => new URLSearchParams(location.search).get('id') ?? '';

function face(avatar: number, cls = 'face'): HTMLSpanElement {
  const f = el('span', cls);
  f.innerHTML = avatarSvg(avatar);
  return f;
}

function byline(n: Note): HTMLParagraphElement {
  const p = el('p', 'nt-by');
  p.append(n.profile ? link('who', n.author, `../perfil/?id=${n.profile}`) : el('b', '', n.author), el('span', '', timeAgo(n.publishedAt)));
  return p;
}

function picture(src: string, title: string): HTMLImageElement {
  const img = el('img', 'nt-pic');
  Object.assign(img, { src, alt: `Imagen de ${title}`, loading: 'lazy' });
  return img;
}

function levelCard(l: Level): HTMLUListElement {
  const { url, key } = env();
  const ul = el('ul', 'lvls nt-level');
  ul.append(row(l, url, key, '../nivel/'));
  return ul;
}

function noteCard(n: Note, level: Level | undefined, rx: Reactions | undefined, photo: string | undefined): HTMLLIElement {
  const li = el('li', 'nt');
  li.dataset.testid = 'note';
  const href = `../publicacion/?id=${n.id}`;
  const h = el('h2', 'nt-title');
  h.append(link('', n.title, href));
  li.append(byline(n), h);
  if (n.body) li.append(el('p', 'nt-body', excerpt(n.body, 320)));
  if (photo) {
    const a = link('nt-shot', '', href);
    a.append(picture(photo, n.title));
    li.append(a);
  }
  if (level) li.append(levelCard(level));
  const foot = el('div', 'nt-foot');
  foot.append(link('nt-talk', n.comments === 1 ? '1 comentario' : `${n.comments || 'Sin'} comentarios`, href));
  if (rx && rx.r + rx.g + rx.b > 0) foot.append(reactionBar('post', n.id, rx, false));
  li.append(foot);
  return li;
}

/** Lo que acompaña a las publicaciones: el nivel de cada una, sus reacciones y su imagen firmada. */
async function dress(notes: Note[]): Promise<HTMLLIElement[]> {
  const { url, key } = env();
  const [levels, rx, photos] = await Promise.all([
    loadLevelsWhere(url, key, { ids: [...new Set(notes.map((n) => n.level).filter((x): x is string => !!x))] }).catch(() => [] as Level[]),
    loadReactions(url, key, 'post', notes.map((n) => n.id), loadSession()?.token),
    signPaths(url, key, notes.map((n) => n.photo).filter((x): x is string => !!x)),
  ]);
  return notes.map((n) => noteCard(n, levels.find((l) => l.id === n.level), rx.get(n.id), n.photo ? photos.get(n.photo) : undefined));
}

function mountFeed(host: HTMLElement): { reload: () => void } {
  const { url, key } = env();
  const list = el('ul', 'nts');
  const state = say('Cargando');
  state.classList.add('is-loading');
  const more = button('pbtn', 'Ver más', 'feed-more');
  more.hidden = true;
  const line2 = el('p', 'more-row');
  line2.append(more);
  host.replaceChildren(state, list, line2);
  let offset = 0;
  let turn = 0;
  const load = (fresh: boolean) => {
    const mine = ++turn;
    if (fresh) offset = 0;
    more.disabled = true;
    void loadNotes(url, key, {}, offset)
      .then(async (notes) => {
        const items = await dress(notes);
        if (mine !== turn) return;
        if (fresh) list.replaceChildren(...items);
        else list.append(...items);
        offset += notes.length;
        more.hidden = notes.length < FEED_PAGE;
        state.hidden = !!list.childElementCount;
        state.textContent = 'Todavía no hay publicaciones. Haz la primera.';
      })
      .catch(() => {
        if (mine !== turn) return;
        state.hidden = false;
        state.textContent = LATER;
      })
      .finally(() => {
        state.classList.remove('is-loading');
        more.disabled = false;
      });
  };
  more.addEventListener('click', () => load(false));
  load(true);
  return { reload: () => load(true) };
}

/** Escribir una publicación. Se abre con el botón, o sola si se llega desde un nivel (?nivel=). */
function mountComposer(host: HTMLElement, onSent: () => void): void {
  const { url, key } = env();
  const wanted = uuid(new URLSearchParams(location.search).get('nivel'));
  const open = button('btn btn-red', 'Escribir una publicación', 'note-open');
  const box = el('div', 'compose');
  box.hidden = !wanted;
  open.hidden = !!wanted;
  const done = el('p', 'nt-done');
  done.setAttribute('role', 'status');
  host.replaceChildren(open, box, done);
  open.addEventListener('click', () => {
    done.textContent = '';
    box.hidden = false;
    open.hidden = true;
    void build();
  });

  const build = async () => {
    const s = await activeSession(url, key);
    if (!s) {
      box.replaceChildren(loginForm('Entra con tu cuenta de RASTER para publicar.', () => undefined));
      return;
    }
    const me = await myProfile(url, key, s).catch(() => null);
    const levels: Level[] = me ? await loadLevelsWhere(url, key, { profile: me.id }).catch(() => []) : [];
    if (wanted && !levels.some((l) => l.id === wanted)) levels.unshift(...(await loadLevelsWhere(url, key, { ids: [wanted] }).catch(() => [])));

    const f = el('form', 'pub-form');
    f.dataset.testid = 'note-form';
    const field = <T extends HTMLElement>(name: string, input: T): T => {
      const l = el('label', '', name);
      l.append(input);
      f.append(l);
      return input;
    };
    const title = field('Título', Object.assign(el('input'), { name: 'title', maxLength: 80, required: true, placeholder: 'Terminé mi primer nivel' }));
    const body = field('Cuéntalo (si quieres)', Object.assign(el('textarea'), { name: 'body', maxLength: 1000, rows: 4 }));
    let pick: HTMLSelectElement | null = null;
    if (levels.length) {
      pick = field('Nivel que acompaña', Object.assign(el('select'), { name: 'level' }));
      pick.append(Object.assign(el('option', '', 'Ninguno'), { value: '' }), ...levels.map((l) => Object.assign(el('option', '', `${l.title}, de ${l.author}`), { value: l.id })));
      if (wanted) pick.value = wanted;
    }
    const file = field('Imagen (si quieres)', Object.assign(el('input'), { type: 'file', name: 'image', accept: 'image/jpeg,image/png,image/webp' }));
    const author = me ? null : field('Tu nombre', Object.assign(el('input'), { name: 'author', maxLength: 40, required: true, value: signature(), placeholder: 'Cómo te llamas en la comunidad' }));
    const send = el('button', 'btn btn-red', 'Publicar');
    send.type = 'submit';
    send.dataset.testid = 'note-send';
    const cancel = button('btn', 'Cancelar');
    cancel.addEventListener('click', () => {
      box.hidden = true;
      open.hidden = false;
    });
    const acts = el('div', 'pub-actions');
    acts.append(send, cancel);
    const msg = el('p', 'pub-hint', 'Sale al instante. Con imagen, alguien del equipo la mira antes.');
    msg.setAttribute('role', 'status');
    f.append(acts, msg);
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      send.disabled = true;
      msg.textContent = 'Publicando…';
      void (async () => {
        const now = await activeSession(url, key);
        if (!now) return 'La sesión se cerró: entra otra vez.';
        const img = file.files?.[0];
        if (img && img.size > 25_000_000) return 'La imagen pesa más de 25 MB.';
        const jpeg = img ? await toJpeg(img).catch(() => null) : null;
        if (img && !jpeg) return 'No se pudo leer la imagen. Prueba con JPG o PNG.';
        const name = me?.name ?? author?.value ?? '';
        const r = await sendNote(url, key, now, { title: title.value, body: body.value, author: name, level: pick?.value, image: jpeg });
        if ('error' in r) return r.error;
        if (author) rememberSignature(author.value);
        box.hidden = true;
        open.hidden = false;
        done.textContent = r.waiting ? '¡Listo! Con imagen pasa primero por revisión. La encuentras en "Mi espacio".' : '¡Listo! Ya está publicada.';
        if (!r.waiting) onSent();
        return '';
      })()
        .catch(() => 'No se pudo publicar ahora. Prueba otra vez.')
        .then((text) => {
          msg.textContent = text;
          send.disabled = false;
        });
    });
    box.replaceChildren(f);
  };
  document.addEventListener('raster-sesion', () => {
    if (!box.hidden) void build();
  });
  if (wanted) void build();
}

function mountNote(host: HTMLElement): void {
  const { url, key } = env();
  void (async () => {
    const [n] = await loadNotes(url, key, { id: queryId() });
    if (!n) return host.replaceChildren(say('Esta publicación no existe o ya no se ve.'));
    document.title = `${n.title} · PULSO`;
    const s = await activeSession(url, key);
    const [levels, rx, photos, owner] = await Promise.all([
      loadLevelsWhere(url, key, { ids: n.level ? [n.level] : [] }).catch(() => [] as Level[]),
      loadReactions(url, key, 'post', [n.id], s?.token),
      signPaths(url, key, n.photo ? [n.photo] : []),
      s ? isOwner(url, key, s, n.id) : false,
    ]);
    const art = el('article', 'nt is-full');
    const h = el('h1', 'nt-title', n.title);
    art.append(byline(n), h);
    if (n.body) art.append(el('p', 'nt-body', n.body));
    const src = n.photo && photos.get(n.photo);
    if (src) art.append(picture(src, n.title));
    if (levels[0]) art.append(levelCard(levels[0]));
    const note = el('p', 'pub-hint');
    note.setAttribute('role', 'status');
    const acts = el('div', 'nt-foot');
    acts.append(reactionBar('post', n.id, rx.get(n.id) ?? { r: 0, g: 0, b: 0, mine: null }, true, note));
    if (s && !owner) {
      const rep = button('link-btn', 'Reportar');
      rep.addEventListener('click', async () => {
        if (!confirm('¿Reportar esta publicación? Con 3 reportes se oculta hasta que alguien del equipo la mire.')) return;
        const now = await activeSession(url, key);
        note.textContent = now && (await sendReport(url, key, now.token, 'post', n.id)) ? 'Gracias: la vamos a mirar.' : 'No se pudo reportar ahora.';
      });
      acts.append(rep);
    }
    art.append(acts, note);
    const talk = el('section', 'comments');
    host.replaceChildren(art, talk);
    mountComments(talk, 'post', n.id);
  })().catch(() => host.replaceChildren(say(LATER)));
}

/** La cabecera de un perfil: dibujo, nombre, nivel y lo que ha hecho. */
function profileHead(p: Profile, h: 'h1' | 'h2'): HTMLElement {
  const lv = playerLevel(p.score);
  const box = el('section', 'pf-head');
  const info = el('div', 'pf-info');
  const name = el(h, 'pf-name', p.name);
  sing(name);
  const bar = el('div', 'pf-bar');
  const fill = el('i');
  fill.style.transform = `scaleX(${lv.k})`;
  bar.append(fill);
  bar.setAttribute('role', 'img');
  bar.setAttribute('aria-label', `Nivel ${lv.n}, ${Math.round(lv.k * 100)} % hacia el siguiente`);
  info.append(name, el('p', 'pf-level', `Nivel ${lv.n}`), bar, el('p', 'pf-left', `Faltan ${lv.left.toLocaleString('es')} puntos para el nivel ${lv.n + 1}`));
  const stats = el('dl', 'lv-stats');
  for (const [k, v] of [['Puntos', p.score], ['Partidas', p.games], ['Palabras', p.lit], ['Jefes', p.bosses]] as const) {
    const d = el('div');
    d.append(el('dt', '', k), el('dd', '', v.toLocaleString('es')));
    stats.append(d);
  }
  box.append(face(p.avatar, 'face is-big'), info, stats);
  return box;
}

function sealsBox(p: Profile): HTMLElement {
  const box = el('section', 'pf-sec');
  box.append(el('h2', '', `Logros · ${p.seals.length} de ${SEALS.length}`));
  const ul = el('ul', 'seals');
  for (const [id, name, how] of SEALS) {
    const on = p.seals.includes(id);
    const li = el('li', on ? 'is-on' : '');
    li.append(el('b', '', name), el('span', '', how), el('span', 'sr-only', on ? 'Conseguido' : 'Sin conseguir'));
    ul.append(li);
  }
  box.append(ul);
  return box;
}

const section = (title: string, ...inside: (Node | string)[]) => {
  const s = el('section', 'pf-sec');
  s.append(el('h2', '', title), ...inside);
  return s;
};

function mountProfile(host: HTMLElement): void {
  const { url, key } = env();
  void (async () => {
    const p = await loadProfile(url, key, queryId());
    if (!p) return host.replaceChildren(say('Este perfil no existe.'));
    document.title = `${p.name} · PULSO`;
    const [levels, notes] = await Promise.all([loadLevelsWhere(url, key, { profile: p.id }), loadNotes(url, key, { profile: p.id }).then(dress)]);
    host.replaceChildren(profileHead(p, 'h1'), sealsBox(p));
    if (levels.length) {
      const ul = el('ul', 'lvls');
      ul.append(...levels.map((l, i) => row(l, url, key, '../nivel/', i)));
      host.append(section('Sus niveles', ul));
    }
    if (notes.length) {
      const ul = el('ul', 'nts');
      ul.append(...notes);
      host.append(section('Sus publicaciones', ul));
    }
  })().catch(() => host.replaceChildren(say(LATER)));
}

/** Nombre y dibujo: para crear el perfil o cambiarlo. */
function profileForm(p: Profile | null, onSaved: (p: Profile) => void): HTMLFormElement {
  const { url, key } = env();
  const f = el('form', 'pub-form pf-form');
  f.dataset.testid = 'profile-form';
  const name = Object.assign(el('input'), { name: 'name', maxLength: NAME_MAX, required: true, value: p?.name ?? '', placeholder: 'Cómo te llamas en PULSO', autocomplete: 'nickname' });
  const l = el('label', '', 'Tu nombre');
  l.append(name);
  let avatar = p?.avatar ?? 0;
  const faces = el('div', 'faces');
  faces.setAttribute('role', 'group');
  faces.setAttribute('aria-label', 'Tu dibujo');
  AVATARS.forEach((_, i) => {
    const b = button('face', '');
    b.innerHTML = avatarSvg(i);
    b.setAttribute('aria-label', `Dibujo ${i + 1}`);
    b.setAttribute('aria-pressed', String(i === avatar));
    b.addEventListener('click', () => {
      avatar = i;
      [...faces.children].forEach((x, j) => x.setAttribute('aria-pressed', String(j === i)));
    });
    faces.append(b);
  });
  const go = el('button', 'btn btn-red', p ? 'Guardar' : 'Crear mi perfil');
  go.type = 'submit';
  const msg = el('p', 'pub-hint');
  msg.setAttribute('role', 'status');
  f.append(l, faces, go, msg);
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    go.disabled = true;
    msg.textContent = 'Guardando…';
    void activeSession(url, key)
      .then((s) => (s ? saveProfile(url, key, s, { name: name.value, avatar }) : { error: 'La sesión se cerró: entra otra vez.' }))
      .then((r) => {
        go.disabled = false;
        if ('error' in r) msg.textContent = r.error;
        else onSaved(r.profile);
      });
  });
  return f;
}

/** Un renglón con sus botones; borrar pregunta antes y dice si de verdad se borró. */
function withDelete(li: HTMLLIElement, table: 'pulso_drafts' | 'community_posts', id: string, ask: string): HTMLLIElement {
  const { url, key } = env();
  const b = button('link-btn', 'Borrar');
  b.addEventListener('click', async () => {
    if (!confirm(ask)) return;
    b.disabled = true;
    const s = await activeSession(url, key);
    if (s && (await removeMine(url, key, s, table, id))) {
      li.remove();
      return;
    }
    b.disabled = false;
    b.textContent = 'No se pudo. Otra vez';
  });
  li.append(b);
  return li;
}

function draftRow(d: Draft): HTMLLIElement {
  const { url, key } = env();
  const li = el('li', 'mine-row');
  li.dataset.testid = 'draft-row';
  const info = el('div', 'mine-info');
  info.append(el('b', 'mine-title', d.title), el('small', 'mine-meta', [d.artist, `guardado ${timeAgo(d.updatedAt)}`].filter(Boolean).join(' · ')));
  const get = button('link-btn', 'Bajar');
  get.addEventListener('click', async () => {
    get.disabled = true;
    const s = await activeSession(url, key);
    const res = s && (await fetch(`${url}/rest/v1/pulso_drafts?select=data&id=eq.${d.id}`, { headers: headers(key, s.token) }).catch(() => null));
    const rows = res && res.ok ? ((await res.json().catch(() => null)) as { data?: unknown }[] | null) : null;
    get.disabled = false;
    if (!rows?.[0]?.data) {
      get.textContent = 'No se pudo. Otra vez';
      return;
    }
    const a = link('', '', URL.createObjectURL(new Blob([JSON.stringify(rows[0].data)], { type: 'application/json' })));
    a.download = levelFileName(d.title);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
  });
  li.append(info, get);
  return withDelete(li, 'pulso_drafts', d.id, `¿Borrar "${d.title}" de tu cuenta? No se puede deshacer.`);
}

const rows = (items: HTMLLIElement[], empty: string): HTMLElement => {
  if (!items.length) return el('p', 'pub-hint', empty);
  const ul = el('ul', 'mine-list');
  ul.append(...items);
  return ul;
};

function mountMine(host: HTMLElement): void {
  const { url, key } = env();
  let turn = 0;
  const show = async () => {
    const mine = ++turn;
    const s = await activeSession(url, key);
    if (!s) {
      const lead = el('p', 'lead', 'Con tu cuenta de RASTER, que es gratis, guardas tu perfil, tus logros y los niveles que haces en el editor. La misma cuenta sirve dentro del juego.');
      host.replaceChildren(lead, loginForm('Entra o crea tu cuenta.', () => undefined));
      return;
    }
    host.replaceChildren(say('Cargando'));
    const own = `owner=eq.${s.uid}`;
    const get = async (path: string): Promise<unknown> => {
      const res = await fetch(`${url}/rest/v1/${path}`, { headers: headers(key, s.token) });
      if (!res.ok) throw new Error(`mi espacio ${res.status}`);
      return res.json();
    };
    try {
      const [me, levels, drafts, notes] = await Promise.all([
        myProfile(url, key, s),
        get(`pulso_levels?select=id,title,status,review_note,downloads,created_at&${own}&order=created_at.desc&limit=100`).then((v) => parseMine(v, 'nivel')),
        get(`pulso_drafts?select=id,title,artist,updated_at&${own}&order=updated_at.desc&limit=60`).then(parseDrafts),
        get(`community_posts?select=id,kind,title,status,review_note,created_at&kind=eq.pulso&${own}&order=created_at.desc&limit=100`).then((v) => parseMine(v, null)),
      ]);
      if (mine !== turn) return;
      const top = el('div');
      const head = (p: Profile | null) => {
        if (!p) {
          top.replaceChildren(section('Tu perfil', el('p', 'pub-hint', 'Ponte un nombre y un dibujo. Los puntos y los logros llegan solos cuando juegas con tu cuenta.'), profileForm(null, head)));
          return;
        }
        const edit = button('btn', 'Cambiar nombre o dibujo', 'profile-edit');
        const acts = el('div', 'pub-actions');
        acts.append(link('btn', 'Ver mi perfil público', `../perfil/?id=${p.id}`), edit);
        edit.addEventListener('click', () => acts.replaceWith(profileForm(p, head)));
        top.replaceChildren(profileHead(p, 'h2'), acts, sealsBox(p));
      };
      head(me);
      const noteRow = (m: Mine) => withDelete(mineRow(m, '../../'), 'community_posts', m.id, `¿Borrar "${m.title}"? No se puede deshacer.`);
      const editor = el('p', 'cta');
      editor.append(link('pbtn', 'Abrir el editor de niveles', '../../jugar/invitados/pulso/?editor'));
      const out = button('btn mine-out', 'Salir de la cuenta', 'mine-out');
      out.addEventListener('click', () => saveSession(null));
      host.replaceChildren(
        top,
        section('Niveles que mandaste', rows(levels.map((m) => mineRow(m, '../../')), 'Todavía no has mandado ningún nivel.')),
        section('Guardados en tu cuenta', el('p', 'pub-hint', 'Solo los ves tú. Los guarda el editor de PULSO y los abres desde ahí, en cualquier computador.'), rows(drafts.map(draftRow), 'Todavía no hay ninguno.'), editor),
        section('Tus publicaciones', rows(notes.map(noteRow), 'Todavía no has publicado nada.')),
        out,
      );
    } catch {
      if (mine === turn) host.replaceChildren(say(LATER));
    }
  };
  document.addEventListener('raster-sesion', () => void show());
  void show();
}

if (typeof document !== 'undefined') {
  const ready = !!env().url && !!env().key;
  const at = (id: string, run: (host: HTMLElement) => void) => {
    const host = document.getElementById(id);
    if (host) (ready ? run : (h: HTMLElement) => h.replaceChildren(say(NO_CLOUD)))(host);
  };
  at('pulso-feed', (host) => {
    const feed = mountFeed(host);
    const compose = document.getElementById('pulso-compose');
    if (compose) mountComposer(compose, feed.reload);
  });
  at('pulso-post', mountNote);
  at('pulso-mine', mountMine);
  at('pulso-profile', mountProfile);
}
