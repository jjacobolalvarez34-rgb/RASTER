// Posts de la comunidad en la web (D-090, docs/diseno/COMUNIDAD-POSTS.md): preguntas, "Mi pared"
// (fotos de cómo quedó RASTER en un lugar) y avisos de Mamut Herd; comentarios en posts, creaciones
// y niveles de PULSO; reacciones (un pixel rojo, verde o azul) y reportes.
// Reglas en la base: supabase/migrations/20261215_comunidad_posts.sql.
//
// Todo lo que escribe la gente entra como texto (textContent), nunca como HTML, y los vínculos no
// se vuelven enlaces.

import { activeSession, el, env, headers, loadSession, loginForm, rememberSignature, saveSession, signature, signPaths, type Session } from './nube.ts';

export type PostKind = 'pregunta' | 'pared' | 'aviso';
export type TargetKind = 'post' | 'item' | 'nivel';
export type Color = 'r' | 'g' | 'b';

export const KIND_LABEL: Record<PostKind, string> = { pregunta: 'Pregunta', pared: 'Mi pared', aviso: 'Aviso de Mamut Herd' };
export const COLOR_LABEL: Record<Color, string> = { r: 'rojo', g: 'verde', b: 'azul' };
export const GAMES = ['SLATER.IO', 'STICKBRAWL', 'TANKS TANKS', 'RISCO', 'DAKART', 'PULSO', 'APAGÓN', 'Arte'];

export interface Post {
  id: string;
  kind: PostKind;
  author: string;
  title: string;
  body: string;
  photos: string[];
  game: string;
  answerId: string | null;
  comments: number;
  publishedAt: string | null;
}

export interface Comment {
  id: string;
  author: string;
  body: string;
  createdAt: string;
}

export interface Reactions {
  r: number;
  g: number;
  b: number;
  mine: Color | null;
}

const POST_COLUMNS = 'id,kind,author,title,body,photos,game,answer_id,comments,published_at';
export const POST_PAGE = 20;
export const LINK = /(https?:\/\/|www\.)/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const line = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const text = (v: unknown, max: number) =>
  String(v ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);

export function parsePosts(v: unknown): Post[] {
  if (!Array.isArray(v)) return [];
  const out: Post[] = [];
  for (const raw of v) {
    const r = (raw ?? {}) as Record<string, unknown>;
    if (typeof r.id !== 'string' || typeof r.title !== 'string') continue;
    const kind = r.kind === 'pared' || r.kind === 'aviso' ? r.kind : 'pregunta';
    out.push({
      id: r.id,
      kind,
      author: line(r.author, 40),
      title: line(r.title, 80),
      body: text(r.body, 1000),
      photos: Array.isArray(r.photos) ? r.photos.filter((p): p is string => typeof p === 'string').slice(0, 4) : [],
      game: line(r.game, 40),
      answerId: typeof r.answer_id === 'string' ? r.answer_id : null,
      comments: Math.max(0, Number(r.comments) || 0),
      publishedAt: typeof r.published_at === 'string' ? r.published_at : null,
    });
  }
  return out;
}

export function parseComments(v: unknown): Comment[] {
  if (!Array.isArray(v)) return [];
  const out: Comment[] = [];
  for (const raw of v) {
    const r = (raw ?? {}) as Record<string, unknown>;
    if (typeof r.id !== 'string' || typeof r.body !== 'string') continue;
    out.push({ id: r.id, author: line(r.author, 40), body: text(r.body, 280), createdAt: typeof r.created_at === 'string' ? r.created_at : '' });
  }
  return out;
}

export function postsQuery(kind: PostKind, limit: number, offset = 0): string {
  const n = Math.max(1, Math.min(40, Math.floor(limit)));
  return `/rest/v1/community_posts?select=${POST_COLUMNS}&status=eq.publicado&kind=eq.${kind}&order=published_at.desc&limit=${n}&offset=${Math.max(0, Math.floor(offset))}`;
}

export function commentsQuery(kind: TargetKind, id: string): string {
  return `/rest/v1/community_comments?select=id,author,body,created_at&status=eq.publicado&target_kind=eq.${kind}&target_id=eq.${id}&order=created_at.asc&limit=200`;
}

/** Lo mismo que revisa la base, dicho en palabras. null si está bien. */
export function checkPost(p: { kind: PostKind; title: string; body: string; author: string; photos?: number }): string | null {
  if (p.title.trim().length < 3) return 'El título necesita al menos 3 letras.';
  if (p.title.trim().length > 80) return 'El título puede tener hasta 80 caracteres.';
  if (p.body.length > 1000) return 'El texto puede tener hasta 1000 caracteres.';
  if ((p.body.match(/(https?:\/\/|www\.)/gi) ?? []).length > 1) return 'Puedes poner un solo vínculo.';
  if (!p.author.trim()) return 'Falta tu firma (cómo te llamas en la comunidad).';
  if (p.kind === 'pared' && !(p.photos && p.photos >= 1 && p.photos <= 4)) return 'Elige de 1 a 4 fotos de tu pared.';
  return null;
}

export function checkComment(body: string, author: string): string | null {
  if (!body.trim()) return 'Escribe algo primero.';
  if (body.trim().length > 280) return 'El comentario puede tener hasta 280 caracteres.';
  if (LINK.test(body)) return 'Los comentarios no llevan vínculos.';
  if (!author.trim()) return 'Falta tu firma (cómo te llamas en la comunidad).';
  return null;
}

export function timeAgo(iso: string | null, now = Date.now()): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return '';
  const m = Math.max(0, Math.round((now - t) / 60_000));
  if (m < 1) return 'ahora';
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  if (d < 30) return d === 1 ? 'ayer' : `hace ${d} días`;
  return new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function excerpt(s: string, n = 180): string {
  const one = s.replace(/\s+/g, ' ').trim();
  return one.length <= n ? one : `${one.slice(0, n - 1).replace(/\s+\S*$/, '')}…`;
}

export function answersLabel(n: number): string {
  return n === 0 ? 'Sin respuestas todavía' : n === 1 ? '1 respuesta' : `${n} respuestas`;
}

// ─── Nube ───

const json = (key: string, token = key) => ({ ...headers(key, token), 'Content-Type': 'application/json' });

export async function loadPosts(url: string, key: string, kind: PostKind, offset = 0, http: typeof fetch = fetch, limit = POST_PAGE): Promise<Post[]> {
  const res = await http(url + postsQuery(kind, limit, offset), { headers: headers(key) });
  if (!res.ok) throw new Error(`posts ${res.status}`);
  return parsePosts(await res.json());
}

export async function loadPost(url: string, key: string, id: string, http: typeof fetch = fetch): Promise<Post | null> {
  if (!UUID.test(id)) return null;
  const res = await http(`${url}/rest/v1/community_posts?select=${POST_COLUMNS}&status=eq.publicado&id=eq.${id}&limit=1`, { headers: headers(key) });
  if (!res.ok) throw new Error(`post ${res.status}`);
  return parsePosts(await res.json())[0] ?? null;
}

export async function loadComments(url: string, key: string, kind: TargetKind, id: string, http: typeof fetch = fetch): Promise<Comment[]> {
  if (!UUID.test(id)) return [];
  const res = await http(url + commentsQuery(kind, id), { headers: headers(key) });
  if (!res.ok) throw new Error(`comentarios ${res.status}`);
  return parseComments(await res.json());
}

/** Conteos de reacciones (con la sesión, también cuál puso la persona). */
export async function loadReactions(url: string, key: string, kind: TargetKind, ids: string[], token?: string, http: typeof fetch = fetch): Promise<Map<string, Reactions>> {
  const out = new Map<string, Reactions>();
  const list = ids.filter((i) => UUID.test(i)).slice(0, 60);
  if (!list.length) return out;
  const res = await http(`${url}/rest/v1/rpc/comunidad_reacciones`, { method: 'POST', headers: json(key, token), body: JSON.stringify({ k: kind, ids: list }) }).catch(() => null);
  const rows: unknown = res?.ok ? await res.json().catch(() => null) : null;
  if (Array.isArray(rows)) {
    for (const r of rows as Record<string, unknown>[]) {
      if (typeof r.target_id !== 'string') continue;
      const mine = r.mine === 'r' || r.mine === 'g' || r.mine === 'b' ? r.mine : null;
      out.set(r.target_id, { r: Number(r.r) || 0, g: Number(r.g) || 0, b: Number(r.b) || 0, mine });
    }
  }
  return out;
}

const RLS = /row-level security/;
export const failed = async (res: Response | null, fallback: string, rls: string): Promise<{ error: string }> => {
  if (!res) return { error: 'No hay conexión. Prueba otra vez.' };
  if (res.status === 401) return { error: 'La sesión se cerró: entra otra vez.' };
  const j = (await res.json().catch(() => ({}))) as { message?: string };
  return { error: RLS.test(j.message ?? '') ? rls : fallback };
};

export async function sendComment(url: string, key: string, token: string, kind: TargetKind, id: string, author: string, body: string, http: typeof fetch = fetch): Promise<{ comment: Comment } | { error: string }> {
  const bad = checkComment(body, author);
  if (bad) return { error: bad };
  const res = await http(`${url}/rest/v1/community_comments?select=id,author,body,created_at`, {
    method: 'POST',
    headers: { ...json(key, token), Prefer: 'return=representation' },
    body: JSON.stringify({ target_kind: kind, target_id: id, author: author.trim().slice(0, 40), body: body.trim().slice(0, 280) }),
  }).catch(() => null);
  if (res?.ok) {
    const c = parseComments(await res.json().catch(() => null))[0];
    if (c) return { comment: c };
  }
  return failed(res, 'No se pudo comentar ahora. Prueba otra vez.', 'No se pudo: llegaste a 20 comentarios en la última hora, o el texto tiene una palabra que no se permite.');
}

export interface NewPost {
  kind: 'pregunta' | 'pared';
  title: string;
  body: string;
  author: string;
  photos?: string[];
  game?: string;
}

export async function sendPost(url: string, key: string, token: string, p: NewPost, http: typeof fetch = fetch): Promise<{ id: string } | { error: string }> {
  const bad = checkPost({ ...p, photos: p.photos?.length });
  if (bad) return { error: bad };
  const res = await http(`${url}/rest/v1/community_posts?select=id`, {
    method: 'POST',
    headers: { ...json(key, token), Prefer: 'return=representation' },
    body: JSON.stringify({
      kind: p.kind,
      title: line(p.title, 80),
      body: text(p.body, 1000),
      author: line(p.author, 40),
      photos: p.kind === 'pared' ? (p.photos ?? []).slice(0, 4) : [],
      game: line(p.game, 40),
      status: p.kind === 'pregunta' ? 'publicado' : 'revision',
    }),
  }).catch(() => null);
  if (res?.ok) {
    const rows = (await res.json().catch(() => null)) as { id?: string }[] | null;
    if (rows?.[0]?.id) return { id: rows[0].id };
  }
  return failed(
    res,
    'No se pudo publicar ahora. Prueba otra vez.',
    p.kind === 'pared'
      ? 'No se pudo: "Mi pared" necesita la cuenta Pro, y puedes tener hasta 5 en revisión.'
      : 'No se pudo: llegaste a 5 preguntas en la última hora, o el texto tiene una palabra que no se permite.',
  );
}

/** Pone, cambia o quita (color null) la reacción de la persona. */
export async function setReaction(url: string, key: string, s: Session, kind: TargetKind, id: string, color: Color | null, http: typeof fetch = fetch): Promise<boolean> {
  const res =
    color === null
      ? await http(`${url}/rest/v1/community_reactions?target_kind=eq.${kind}&target_id=eq.${id}&owner=eq.${s.uid}`, { method: 'DELETE', headers: headers(key, s.token) }).catch(() => null)
      : await http(`${url}/rest/v1/community_reactions`, {
          method: 'POST',
          headers: { ...json(key, s.token), Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify({ target_kind: kind, target_id: id, owner: s.uid, color }),
        }).catch(() => null);
  return !!res?.ok;
}

export async function sendReport(url: string, key: string, token: string, kind: 'post' | 'comentario', id: string, reason = '', http: typeof fetch = fetch): Promise<boolean> {
  const res = await http(`${url}/rest/v1/community_reports`, {
    method: 'POST',
    headers: { ...json(key, token), Prefer: 'return=minimal' },
    body: JSON.stringify({ target_kind: kind, target_id: id, reason: reason.slice(0, 200) }),
  }).catch(() => null);
  // 409: ya lo había reportado; cuenta como hecho.
  return !!res && (res.ok || res.status === 409);
}

export async function markAnswer(url: string, key: string, token: string, post: string, comment: string | null, http: typeof fetch = fetch): Promise<boolean> {
  const res = await http(`${url}/rest/v1/rpc/comunidad_respuesta`, { method: 'POST', headers: json(key, token), body: JSON.stringify({ post, comentario: comment }) }).catch(() => null);
  return !!res?.ok && (await res.json().catch(() => false)) === true;
}

/** ¿El post es de quien tiene la sesión? (La base solo deja ver el dueño a él mismo.) */
export async function isOwner(url: string, key: string, s: Session, post: string, http: typeof fetch = fetch): Promise<boolean> {
  const res = await http(`${url}/rest/v1/community_posts?select=id&id=eq.${post}&owner=eq.${s.uid}`, { headers: headers(key, s.token) }).catch(() => null);
  const rows: unknown = res?.ok ? await res.json().catch(() => null) : null;
  return Array.isArray(rows) && rows.length === 1;
}

/** La ruta de una foto de "Mi pared" en el depósito: la carpeta de la cuenta, como pide la base. */
export const photoPath = (uid: string, id: string) => `${uid}/paredes/${id}.jpg`;

/** Sube una foto (ya en JPEG). Devuelve su ruta, 'pro' si la cuenta no puede subir, o null. */
export async function uploadPhoto(url: string, key: string, s: Session, jpeg: Blob, id: string, http: typeof fetch = fetch): Promise<string | 'pro' | null> {
  const path = photoPath(s.uid, id);
  const res = await http(`${url}/storage/v1/object/comunidad/${path}`, {
    method: 'POST',
    headers: { ...headers(key, s.token), 'Content-Type': 'image/jpeg', 'x-upsert': 'false' },
    body: jpeg,
  }).catch(() => null);
  if (res?.ok) return path;
  if (res && (res.status === 403 || res.status === 400)) {
    const j = (await res.json().catch(() => ({}))) as { message?: string };
    if (RLS.test(j.message ?? '') || res.status === 403) return 'pro';
  }
  return null;
}

// ─── Página ───

const NO_CLOUD = 'La comunidad todavía no está conectada en esta página. Muy pronto.';

/** Pasa una foto a JPEG de hasta 1600 px (las fotos de celular pesan mucho y traen datos de ubicación). */
export async function toJpeg(file: File, max = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('jpeg'))), 'image/jpeg', 0.85));
}

/** Los tres pixeles. Con interactive, se tocan para reaccionar. */
export function reactionBar(kind: TargetKind, id: string, start: Reactions, interactive: boolean, note?: HTMLElement): HTMLElement {
  const { url, key } = env();
  const bar = el('div', 'rx-bar');
  bar.setAttribute('role', interactive ? 'group' : 'img');
  let state = { ...start };
  const draw = () => {
    bar.replaceChildren();
    if (!interactive) bar.setAttribute('aria-label', `Reacciones: ${state.r} rojo, ${state.g} verde, ${state.b} azul`);
    else bar.setAttribute('aria-label', 'Reaccionar');
    for (const c of ['r', 'g', 'b'] as Color[]) {
      const b = el(interactive ? 'button' : 'span', `rx rx-${c}`);
      b.append(el('i'), el('span', '', String(state[c])));
      if (b instanceof HTMLButtonElement) {
        b.type = 'button';
        b.setAttribute('aria-pressed', String(state.mine === c));
        b.setAttribute('aria-label', `Pixel ${COLOR_LABEL[c]}: ${state[c]}`);
        b.addEventListener('click', () => void toggle(c));
      }
      bar.append(b);
    }
  };
  const toggle = async (c: Color) => {
    const s = await activeSession(url, key);
    if (!s) {
      if (note) note.textContent = 'Para reaccionar, entra con tu cuenta (abajo, en los comentarios).';
      return;
    }
    const before = state;
    const next = { ...state };
    if (state.mine) next[state.mine] = Math.max(0, next[state.mine] - 1);
    next.mine = state.mine === c ? null : c;
    if (next.mine) next[next.mine] += 1;
    state = next;
    draw();
    if (!(await setReaction(url, key, s, kind, id, next.mine))) {
      state = before;
      draw();
      if (note) note.textContent = 'No se pudo reaccionar ahora.';
    } else if (note) note.textContent = '';
  };
  draw();
  return bar;
}

/** Comentarios de un post, una creación o un nivel. Con answer, quien preguntó marca "la que sirvió". */
export function mountComments(host: HTMLElement, kind: TargetKind, id: string, answer?: { post: Post; owner: boolean }): void {
  const { url, key } = env();
  if (!url || !key) return;
  host.classList.add('comments');
  const title = el('h2', '', 'Comentarios');
  const list = el('ol', 'cmt-list');
  list.setAttribute('aria-live', 'polite');
  const state = el('p', 'community-state', 'Cargando comentarios…');
  const area = el('div', 'cmt-area');
  host.replaceChildren(title, state, list, area);
  let comments: Comment[] = [];
  let answerId = answer?.post.answerId ?? null;
  const note = (li: HTMLElement, t: string) => {
    let p = li.querySelector<HTMLElement>('.cmt-note');
    if (!p) {
      p = el('p', 'cmt-note');
      p.setAttribute('role', 'status');
      li.append(p);
    }
    p.textContent = t;
  };
  const draw = () => {
    title.textContent = comments.length ? `Comentarios (${comments.length})` : 'Comentarios';
    state.hidden = !!comments.length;
    state.textContent = kind === 'post' && answer?.post.kind === 'pregunta' ? 'Nadie ha respondido todavía. ¿Sabes la respuesta?' : 'Todavía no hay comentarios. Sé el primero.';
    const sorted = [...comments].sort((a, b) => Number(b.id === answerId) - Number(a.id === answerId));
    const logged = !!loadSession();
    list.replaceChildren(
      ...sorted.map((c) => {
        const li = el('li', `cmt${c.id === answerId ? ' is-answer' : ''}`);
        const head = el('p', 'cmt-head');
        head.append(el('b', '', c.author), el('span', '', timeAgo(c.createdAt)));
        if (c.id === answerId) head.append(el('span', 'cmt-badge', 'La que sirvió'));
        li.append(head, el('p', 'cmt-body', c.body));
        const acts = el('div', 'cmt-acts');
        if (answer?.owner && answer.post.kind === 'pregunta') {
          const m = el('button', 'link-btn', c.id === answerId ? 'Quitar "la que sirvió"' : 'Esta fue la que sirvió');
          m.type = 'button';
          m.addEventListener('click', async () => {
            const s = await activeSession(url, key);
            const next = c.id === answerId ? null : c.id;
            if (s && (await markAnswer(url, key, s.token, answer.post.id, next))) {
              answerId = next;
              draw();
            } else note(li, 'No se pudo marcar ahora.');
          });
          acts.append(m);
        }
        if (logged) {
          const r = el('button', 'link-btn', 'Reportar');
          r.type = 'button';
          r.addEventListener('click', async () => {
            if (!confirm('¿Reportar este comentario? Con 3 reportes se oculta hasta que alguien del equipo lo mire.')) return;
            const s = await activeSession(url, key);
            note(li, s && (await sendReport(url, key, s.token, 'comentario', c.id)) ? 'Gracias: lo vamos a mirar.' : 'No se pudo reportar ahora.');
          });
          acts.append(r);
        }
        if (acts.childElementCount) li.append(acts);
        return li;
      }),
    );
  };
  const form = () => {
    const s = loadSession();
    if (!s) {
      area.replaceChildren(loginForm('Entra con tu cuenta de RASTER para comentar.', () => form()));
      return;
    }
    const f = el('form', 'pub-form cmt-form');
    f.dataset.testid = 'comment-form';
    const body = el('textarea');
    Object.assign(body, { name: 'body', maxLength: 280, rows: 3, required: true, placeholder: kind === 'post' && answer?.post.kind === 'pregunta' ? 'Tu respuesta' : 'Tu comentario' });
    const count = el('span', 'cmt-count', '0 / 280');
    body.addEventListener('input', () => (count.textContent = `${body.value.length} / 280`));
    const lb = el('label', '', 'Comentario');
    lb.append(body);
    const author = el('input');
    Object.assign(author, { name: 'author', maxLength: 40, required: true, value: signature(), placeholder: 'Cómo te llamas en la comunidad' });
    const la = el('label', '', 'Tu firma');
    la.append(author);
    const send = el('button', 'btn btn-red', 'Comentar');
    send.type = 'submit';
    const out = el('button', 'btn', 'Salir');
    out.type = 'button';
    out.addEventListener('click', () => {
      saveSession(null);
      form();
      draw();
    });
    const row = el('div', 'pub-actions');
    row.append(send, out);
    const msg = el('p', 'pub-hint', 'Sin vínculos. Sé amable: lo que se reporta 3 veces se oculta.');
    msg.setAttribute('role', 'status');
    f.append(lb, count, la, row, msg);
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const bad = checkComment(body.value, author.value);
      if (bad) {
        msg.textContent = bad;
        return;
      }
      send.disabled = true;
      msg.textContent = 'Mandando…';
      void activeSession(url, key).then(async (sess) => {
        if (!sess) {
          form();
          return;
        }
        const r = await sendComment(url, key, sess.token, kind, id, author.value, body.value);
        send.disabled = false;
        if ('error' in r) {
          msg.textContent = r.error;
          return;
        }
        rememberSignature(author.value);
        comments.push(r.comment);
        body.value = '';
        count.textContent = '0 / 280';
        msg.textContent = 'Listo.';
        draw();
      });
    });
    area.replaceChildren(f);
  };
  loadComments(url, key, kind, id)
    .then((c) => {
      comments = c;
      draw();
    })
    .catch(() => {
      state.textContent = 'No se pudieron cargar los comentarios.';
    });
  form();
  document.addEventListener('raster-sesion', () => {
    form();
    draw();
  });
}

function postCard(p: Post, detail: string, rx: Reactions | undefined, photo: string | undefined): HTMLLIElement {
  const li = el('li', `post-card is-${p.kind}${p.answerId ? ' is-answered' : ''}`);
  const a = el('a', 'post-link');
  a.href = `${detail}?id=${encodeURIComponent(p.id)}`;
  if (p.kind === 'pared') {
    const fig = el('div', 'post-photo');
    if (photo) {
      const img = el('img');
      img.src = photo;
      img.alt = '';
      img.loading = 'lazy';
      fig.append(img);
    }
    if (p.photos.length > 1) fig.append(el('span', 'post-count', `${p.photos.length} fotos`));
    a.append(fig);
  }
  const body = el('div', 'post-text');
  const meta = el('p', 'post-meta');
  meta.append(el('span', 'post-kind', KIND_LABEL[p.kind]), el('span', '', `por ${p.author}`), el('span', '', timeAgo(p.publishedAt)));
  if (p.game) meta.append(el('span', 'post-game', p.game));
  body.append(meta, el('h3', 'post-title', p.title));
  if (p.body) body.append(el('p', 'post-excerpt', excerpt(p.body, p.kind === 'aviso' ? 400 : 180)));
  const foot = el('div', 'post-foot');
  if (p.kind !== 'aviso') foot.append(el('span', '', p.kind === 'pregunta' ? answersLabel(p.comments) : `${p.comments} ${p.comments === 1 ? 'comentario' : 'comentarios'}`));
  if (p.answerId) foot.append(el('span', 'cmt-badge', 'Resuelta'));
  if (rx && rx.r + rx.g + rx.b > 0) foot.append(reactionBar('post', p.id, rx, false));
  if (foot.childElementCount) body.append(foot);
  a.append(body);
  li.append(a);
  return li;
}

/** Los avisos de Mamut Herd, fijos arriba (los dos últimos). */
function mountAvisos(host: HTMLElement): void {
  const { url, key } = env();
  if (!url || !key) return;
  const detail = host.dataset.post ?? '../post/';
  loadPosts(url, key, 'aviso', 0, fetch, 2)
    .then((avisos) => {
      host.replaceChildren(...avisos.map((p) => postCard(p, detail, undefined, undefined)));
      host.hidden = !avisos.length;
    })
    .catch(() => (host.hidden = true));
}

function composer(kind: 'pregunta' | 'pared', host: HTMLElement, detail: string): void {
  const { url, key } = env();
  const open = el('button', 'btn btn-red', kind === 'pregunta' ? 'Hacer una pregunta' : 'Mostrar mi pared');
  open.type = 'button';
  open.dataset.testid = 'compose-open';
  const box = el('div', 'compose');
  box.hidden = true;
  open.addEventListener('click', () => {
    box.hidden = !box.hidden;
    open.setAttribute('aria-expanded', String(!box.hidden));
    if (!box.hidden) build();
  });
  const build = () => {
    if (!loadSession()) {
      box.replaceChildren(loginForm(kind === 'pregunta' ? 'Entra con tu cuenta de RASTER para preguntar.' : 'Entra con tu cuenta de RASTER (Pro) para mostrar tu pared.', () => build()));
      return;
    }
    const f = el('form', 'pub-form');
    f.dataset.testid = 'compose-form';
    const field = (label: string, input: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) => {
      const l = el('label', '', label);
      l.append(input);
      f.append(l);
      return input;
    };
    const title = field('Título', Object.assign(el('input'), { name: 'title', maxLength: 80, required: true, placeholder: kind === 'pregunta' ? '¿Cómo calzo el proyector en una pared con columna?' : 'Así quedó TANKS TANKS en mi bar' })) as HTMLInputElement;
    const body = field(kind === 'pregunta' ? 'Cuéntanos más' : 'Texto (si quieres)', Object.assign(el('textarea'), { name: 'body', maxLength: 1000, rows: 5 })) as HTMLTextAreaElement;
    let game: HTMLSelectElement | null = null;
    let files: HTMLInputElement | null = null;
    if (kind === 'pared') {
      const sel = el('select');
      sel.name = 'game';
      sel.append(Object.assign(el('option', '', 'Ninguno en especial'), { value: '' }), ...GAMES.map((g) => Object.assign(el('option', '', g), { value: g })));
      game = field('Qué se ve', sel) as HTMLSelectElement;
      files = field('Fotos (de 1 a 4)', Object.assign(el('input'), { type: 'file', name: 'photos', accept: 'image/jpeg,image/png,image/webp', multiple: true })) as HTMLInputElement;
      files.dataset.testid = 'compose-photos';
    }
    const author = field('Tu firma', Object.assign(el('input'), { name: 'author', maxLength: 40, required: true, value: signature(), placeholder: 'Cómo te llamas en la comunidad' })) as HTMLInputElement;
    const send = el('button', 'btn btn-red', kind === 'pregunta' ? 'Publicar pregunta' : 'Mandar a revisión');
    send.type = 'submit';
    send.dataset.testid = 'compose-send';
    const row = el('div', 'pub-actions');
    row.append(send);
    const msg = el('p', 'pub-hint', kind === 'pregunta' ? 'Sale al instante. Un vínculo como mucho.' : 'Antes de salir, alguien del equipo lo revisa (las fotos pueden mostrar caras o el nombre del lugar).');
    msg.setAttribute('role', 'status');
    f.append(row, msg);
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const picked = files?.files ? [...files.files] : [];
      const bad = checkPost({ kind, title: title.value, body: body.value, author: author.value, photos: picked.length });
      if (bad) {
        msg.textContent = bad;
        return;
      }
      if (picked.some((p) => p.size > 25_000_000)) {
        msg.textContent = 'Alguna foto pesa más de 25 MB.';
        return;
      }
      send.disabled = true;
      msg.textContent = kind === 'pared' ? 'Subiendo fotos…' : 'Publicando…';
      void (async () => {
        const s = await activeSession(url, key);
        if (!s) {
          build();
          return;
        }
        const paths: string[] = [];
        for (const file of picked) {
          const jpeg = await toJpeg(file).catch(() => null);
          if (!jpeg) {
            msg.textContent = `No se pudo leer ${file.name}. Prueba con JPG o PNG.`;
            send.disabled = false;
            return;
          }
          const p = await uploadPhoto(url, key, s, jpeg, crypto.randomUUID());
          if (p === 'pro' || p === null) {
            msg.textContent = p === 'pro' ? '"Mi pared" necesita la cuenta Pro.' : 'No se pudo subir una foto. Prueba otra vez.';
            send.disabled = false;
            return;
          }
          paths.push(p);
        }
        const r = await sendPost(url, key, s.token, { kind, title: title.value, body: body.value, author: author.value, photos: paths, game: game?.value ?? '' });
        send.disabled = false;
        if ('error' in r) {
          msg.textContent = r.error;
          return;
        }
        rememberSignature(author.value);
        if (kind === 'pregunta') location.href = `${detail}?id=${encodeURIComponent(r.id)}`;
        else {
          f.reset();
          author.value = signature();
          msg.textContent = '¡Listo! Tu pared quedó en revisión. Cuando la aprueben, sale aquí.';
        }
      })();
    });
    box.replaceChildren(f);
  };
  host.replaceChildren(open, box);
}

function mountForum(main: HTMLElement): void {
  const { url, key } = env();
  const kind = main.dataset.forum === 'pared' ? 'pared' : 'pregunta';
  const list = main.querySelector<HTMLElement>('#forum-list')!;
  const state = main.querySelector<HTMLElement>('#forum-state')!;
  const more = main.querySelector<HTMLButtonElement>('#forum-more')!;
  const compose = main.querySelector<HTMLElement>('#forum-compose');
  const detail = '../post/';
  if (!url || !key) {
    state.textContent = NO_CLOUD;
    return;
  }
  if (compose) composer(kind, compose, detail);
  let offset = 0;
  const load = () => {
    more.disabled = true;
    loadPosts(url, key, kind, offset)
      .then(async (posts) => {
        const s = loadSession();
        const [rx, photos] = await Promise.all([
          loadReactions(url, key, 'post', posts.map((p) => p.id), s?.token),
          signPaths(url, key, posts.map((p) => p.photos[0]).filter((p): p is string => !!p)),
        ]);
        list.append(...posts.map((p) => postCard(p, detail, rx.get(p.id), p.photos[0] ? photos.get(p.photos[0]) : undefined)));
        offset += posts.length;
        more.hidden = posts.length < POST_PAGE;
        more.disabled = false;
        state.hidden = !!list.childElementCount;
        if (!list.childElementCount) state.textContent = kind === 'pregunta' ? 'Todavía no hay preguntas. Haz la primera.' : 'Todavía nadie ha mostrado su pared. Muestra la tuya.';
      })
      .catch(() => {
        state.hidden = false;
        state.textContent = 'No se pudo cargar ahora. Prueba otra vez en un rato.';
        more.disabled = false;
      });
  };
  more.addEventListener('click', load);
  load();
}

function mountPost(host: HTMLElement): void {
  const { url, key } = env();
  const say = (t: string) => host.replaceChildren(el('p', 'community-state', t));
  if (!url || !key) return say(NO_CLOUD);
  const id = new URLSearchParams(location.search).get('id') ?? '';
  loadPost(url, key, id)
    .then(async (p) => {
      if (!p) return say('Este post no existe o ya no está publicado.');
      document.title = `${p.title} · Comunidad de RASTER`;
      const s = await activeSession(url, key);
      const [rx, photos, owner] = await Promise.all([
        loadReactions(url, key, 'post', [p.id], s?.token),
        signPaths(url, key, p.photos),
        s ? isOwner(url, key, s, p.id) : Promise.resolve(false),
      ]);
      const art = el('article', `post-full is-${p.kind}`);
      const meta = el('p', 'post-meta');
      meta.append(el('span', 'post-kind', KIND_LABEL[p.kind]), el('span', '', `por ${p.author}`), el('span', '', timeAgo(p.publishedAt)));
      if (p.game) meta.append(el('span', 'post-game', p.game));
      art.append(meta, el('h1', 'piece-title', p.title));
      if (p.body) art.append(el('p', 'post-body', p.body));
      if (p.photos.length) {
        const grid = el('div', `post-photos n${p.photos.length}`);
        for (const path of p.photos) {
          const src = photos.get(path);
          if (!src) continue;
          const a = el('a');
          a.href = src;
          a.target = '_blank';
          a.rel = 'noopener';
          const img = el('img');
          img.src = src;
          img.alt = `Foto de ${p.author}`;
          img.loading = 'lazy';
          a.append(img);
          grid.append(a);
        }
        art.append(grid);
      }
      const note = el('p', 'piece-note');
      note.setAttribute('role', 'status');
      const acts = el('div', 'post-acts');
      acts.append(reactionBar('post', p.id, rx.get(p.id) ?? { r: 0, g: 0, b: 0, mine: null }, true, note));
      if (p.kind !== 'aviso' && s && !owner) {
        const rep = el('button', 'link-btn', 'Reportar');
        rep.type = 'button';
        rep.addEventListener('click', async () => {
          if (!confirm('¿Reportar este post? Con 3 reportes se oculta hasta que alguien del equipo lo mire.')) return;
          const ss = await activeSession(url, key);
          note.textContent = ss && (await sendReport(url, key, ss.token, 'post', p.id)) ? 'Gracias: lo vamos a mirar.' : 'No se pudo reportar ahora.';
        });
        acts.append(rep);
      }
      art.append(acts, note);
      const talk = el('section', 'comments');
      host.replaceChildren(art, talk);
      mountComments(talk, 'post', p.id, { post: p, owner });
    })
    .catch(() => say('No se pudo cargar ahora. Prueba otra vez en un rato.'));
}

if (typeof document !== 'undefined') {
  const forum = document.querySelector<HTMLElement>('[data-forum]');
  if (forum) mountForum(forum);
  const avisos = document.getElementById('forum-avisos');
  if (avisos) mountAvisos(avisos);
  const post = document.getElementById('post');
  if (post) mountPost(post);
}
