// Comunidad de PULSO en la web (D-089): niveles como los mapas de osu!. Un nivel es el título, el
// artista y la letra sincronizada (LRC), sin audio. Se lee de la nube como visitante (solo lo
// publicado); publicar pide entrar con la cuenta de RASTER y todo pasa por revisión.
// Diseño: docs/juegos/PULSO-COMUNIDAD.md. Tabla: supabase/migrations/20261215_pulso_niveles.sql.
//
// Lo que escribe la gente entra como texto, nunca como HTML.

export type Difficulty = 'facil' | 'normal' | 'dificil' | 'extremo';
export const DIFF_LABEL: Record<Difficulty, string> = { facil: 'Fácil', normal: 'Normal', dificil: 'Difícil', extremo: 'Extremo' };

export interface LevelFile {
  title: string;
  artist: string;
  author: string;
  lyrics: string;
  duration: number;
}

export interface LevelStats {
  lines: number;
  words: number;
  first: number;
  last: number;
  duration: number;
  difficulty: Difficulty;
}

export interface Level extends LevelStats {
  id: string;
  title: string;
  artist: string;
  author: string;
  lyrics: string;
  downloads: number;
  publishedAt: string | null;
}

export const LEVEL_EXT = '.pulso';
const MAX_FILE = 40_000;
const MAX_LYRICS = 20_000;

/** Las líneas con tiempo de una letra LRC (como las lee PULSO: también [offset:…] y varias marcas por línea). */
export function parseLrc(txt: string): { t: number; text: string }[] {
  const out: { t: number; text: string }[] = [];
  const offset = (Number((/\[offset\s*:\s*([+-]?\d+)\]/i.exec(txt) ?? [])[1]) || 0) / 1000;
  for (const raw of txt.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const tags = [...raw.matchAll(/\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g)];
    if (!tags.length) continue;
    const text = raw.replace(/\[[^\]]*\]/g, '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    for (const m of tags) out.push({ t: Math.max(0, Number(m[1]) * 60 + Number(m[2]) + (m[3] ? Number(`0.${m[3]}`) : 0) + offset), text });
  }
  return out.sort((a, b) => a.t - b.t);
}

/** Dificultad por palabras por segundo entre la primera y la última línea. */
export function difficultyOf(words: number, span: number): Difficulty {
  const wps = words / Math.max(1, span);
  return wps < 1.2 ? 'facil' : wps < 1.8 ? 'normal' : wps < 2.5 ? 'dificil' : 'extremo';
}

/** Cuentas de un nivel. null si la letra no tiene tiempos suficientes para ser un mapa. */
export function levelStats(lyrics: string, duration = 0): LevelStats | null {
  const lines = parseLrc(lyrics);
  if (lines.length < 4) return null;
  const words = lines.reduce((n, l) => n + l.text.split(' ').filter(Boolean).length, 0);
  const first = lines[0]!.t;
  const last = lines.at(-1)!.t;
  const dur = Math.round(Math.max(duration, last + 4));
  return { lines: lines.length, words, first, last, duration: dur, difficulty: difficultyOf(words, last - first) };
}

// eslint-disable-next-line no-control-regex -- quitar caracteres de control es justo lo que se busca
const clean = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/**
 * Lee un archivo de nivel: el `.pulso` que exporta PULSO, o un `.lrc` (el título sale del nombre del
 * archivo o de [ti:], el artista de [ar:]). Devuelve el nivel o el motivo por el que no sirve.
 */
export function parseLevelFile(text: string, fileName = ''): { ok: true; level: LevelFile } | { ok: false; reason: string } {
  if (text.length > MAX_FILE) return { ok: false, reason: 'El archivo es muy grande para ser un nivel (más de 40 KB).' };
  let level: LevelFile;
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (trimmed.startsWith('{')) {
    let j: Record<string, unknown>;
    try {
      j = JSON.parse(trimmed) as Record<string, unknown>;
    } catch {
      return { ok: false, reason: 'No se pudo leer el archivo: no es un nivel de PULSO.' };
    }
    if (j.formato !== 'pulso-nivel') return { ok: false, reason: 'Ese archivo no es un nivel de PULSO.' };
    if (typeof j.letra !== 'string') return { ok: false, reason: 'El nivel no trae la letra.' };
    level = { title: clean(j.titulo, 60), artist: clean(j.artista, 60), author: clean(j.autor, 40), lyrics: j.letra.slice(0, MAX_LYRICS), duration: Math.max(0, Math.min(900, Number(j.duracion) || 0)) };
  } else {
    const tag = (k: string) => clean((new RegExp(`\\[${k}\\s*:([^\\]]*)\\]`, 'i').exec(trimmed) ?? [])[1], 60);
    level = { title: tag('ti') || clean(fileName.replace(/\.[^.]+$/, ''), 60), artist: tag('ar'), author: tag('by'), lyrics: trimmed.slice(0, MAX_LYRICS), duration: 0 };
  }
  if (!levelStats(level.lyrics, level.duration)) return { ok: false, reason: 'La letra necesita tiempos (formato LRC, por ejemplo "[00:12.50] una línea"), al menos 4 líneas.' };
  return { ok: true, level };
}

/** El archivo `.pulso` de un nivel (lo mismo que exporta PULSO). */
export function levelFile(l: Pick<Level, 'title' | 'artist' | 'author' | 'lyrics' | 'duration'>): string {
  return JSON.stringify({ formato: 'pulso-nivel', version: 1, titulo: l.title, artista: l.artist, autor: l.author, letra: l.lyrics, duracion: l.duration });
}

export function levelFileName(title: string): string {
  const c = title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\w\- ]+/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 40);
  return `${c || 'nivel'}${LEVEL_EXT}`;
}

export function clock(s: number): string {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

// ─── Nube ───

const COLUMNS = 'id,title,artist,author,lyrics,lines,words,duration_s,difficulty,downloads,published_at';
export const PAGE = 20;
export type Order = 'recientes' | 'bajados' | 'titulo' | 'duracion';
export const ORDER_LABEL: Record<Order, string> = { recientes: 'Lo más nuevo', bajados: 'Lo más bajado', titulo: 'Por canción', duracion: 'Más cortos primero' };
export interface Filters {
  q: string;
  diff: Difficulty | '';
  order: Order;
}

export function parseLevels(v: unknown): Level[] {
  if (!Array.isArray(v)) return [];
  const out: Level[] = [];
  for (const raw of v) {
    const r = (raw ?? {}) as Record<string, unknown>;
    if (typeof r.id !== 'string' || typeof r.title !== 'string' || typeof r.lyrics !== 'string') continue;
    const d = String(r.difficulty);
    out.push({
      id: r.id,
      title: clean(r.title, 60),
      artist: clean(r.artist, 60),
      author: clean(r.author, 40),
      lyrics: r.lyrics.slice(0, MAX_LYRICS),
      lines: Math.max(0, Number(r.lines) || 0),
      words: Math.max(0, Number(r.words) || 0),
      first: 0,
      last: 0,
      duration: Math.max(0, Number(r.duration_s) || 0),
      difficulty: (d in DIFF_LABEL ? d : 'normal') as Difficulty,
      downloads: Math.max(0, Number(r.downloads) || 0),
      publishedAt: typeof r.published_at === 'string' ? r.published_at : null,
    });
  }
  return out;
}

export function readFilters(search: string): Filters {
  const p = new URLSearchParams(search);
  const diff = p.get('dificultad') ?? '';
  const order = p.get('orden') ?? '';
  return { q: (p.get('q') ?? '').trim().slice(0, 60), diff: (diff in DIFF_LABEL ? diff : '') as Filters['diff'], order: (order in ORDER_LABEL ? order : 'recientes') as Order };
}

export function writeFilters(f: Filters): string {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.diff) p.set('dificultad', f.diff);
  if (f.order !== 'recientes') p.set('orden', f.order);
  const s = p.toString();
  return s ? `?${s}` : '';
}

export function listQuery(f: Filters, limit: number, offset = 0): string {
  const parts = [`select=${COLUMNS}`, 'status=eq.publicado'];
  if (f.diff) parts.push(`difficulty=eq.${f.diff}`);
  const q = f.q.replace(/[*,()%\\:."'`]/g, ' ').trim().replace(/\s+/g, ' ');
  if (q) parts.push(`or=${encodeURIComponent(`(title.ilike.*${q}*,artist.ilike.*${q}*,author.ilike.*${q}*)`)}`);
  const order = { recientes: 'published_at.desc', bajados: 'downloads.desc,published_at.desc', titulo: 'title.asc', duracion: 'duration_s.asc' }[f.order];
  parts.push(`order=${order}`, `limit=${Math.max(1, Math.min(40, Math.floor(limit)))}`, `offset=${Math.max(0, Math.floor(offset))}`);
  return `/rest/v1/pulso_levels?${parts.join('&')}`;
}

const headers = (key: string, token = key) => ({ apikey: key, Authorization: `Bearer ${token}` });

export async function loadLevels(url: string, key: string, f: Filters, offset = 0, http: typeof fetch = fetch, limit = PAGE): Promise<Level[]> {
  const res = await http(url.replace(/\/+$/, '') + listQuery(f, limit, offset), { headers: headers(key) });
  if (!res.ok) throw new Error(`pulso ${res.status}`);
  return parseLevels(await res.json());
}

export async function loadLevel(url: string, key: string, id: string, http: typeof fetch = fetch): Promise<Level | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const res = await http(`${url.replace(/\/+$/, '')}/rest/v1/pulso_levels?select=${COLUMNS}&status=eq.publicado&id=eq.${id}&limit=1`, { headers: headers(key) });
  if (!res.ok) throw new Error(`pulso ${res.status}`);
  return parseLevels(await res.json())[0] ?? null;
}

/** Suma una descarga (si falla, igual se baja). */
export function countDownload(url: string, key: string, id: string, http: typeof fetch = fetch): void {
  void http(`${url.replace(/\/+$/, '')}/rest/v1/rpc/pulso_bajada`, {
    method: 'POST',
    headers: { ...headers(key), 'Content-Type': 'application/json' },
    body: JSON.stringify({ nivel: id }),
  }).catch(() => null);
}

/** Entrar con la cuenta de RASTER (correo y contraseña). */
export async function signIn(url: string, key: string, email: string, password: string, http: typeof fetch = fetch): Promise<{ token: string } | { error: string }> {
  const res = await http(`${url.replace(/\/+$/, '')}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  }).catch(() => null);
  if (!res) return { error: 'No hay conexión. Prueba otra vez.' };
  const j = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || typeof j.access_token !== 'string') return { error: res.status === 400 ? 'Correo o contraseña incorrectos (o falta confirmar el correo).' : 'No se pudo entrar ahora.' };
  return { token: j.access_token };
}

/** Manda un nivel a revisión. */
export async function publishLevel(url: string, key: string, token: string, l: LevelFile, http: typeof fetch = fetch): Promise<{ ok: true } | { error: string }> {
  const st = levelStats(l.lyrics, l.duration);
  if (!st) return { error: 'La letra necesita tiempos (LRC).' };
  if (!l.title.trim()) return { error: 'Falta el nombre de la canción.' };
  if (!l.author.trim()) return { error: 'Falta tu firma (cómo te llamas en la comunidad).' };
  const res = await http(`${url.replace(/\/+$/, '')}/rest/v1/pulso_levels`, {
    method: 'POST',
    headers: { ...headers(key, token), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({
      title: l.title.trim().slice(0, 60),
      artist: l.artist.trim().slice(0, 60),
      author: l.author.trim().slice(0, 40),
      lyrics: l.lyrics.slice(0, MAX_LYRICS),
      lines: Math.min(400, st.lines),
      words: Math.min(6000, st.words),
      duration_s: Math.min(900, Math.max(10, st.duration)),
      difficulty: st.difficulty,
    }),
  }).catch(() => null);
  if (!res) return { error: 'No hay conexión. Prueba otra vez.' };
  if (res.ok) return { ok: true };
  const j = (await res.json().catch(() => ({}))) as { message?: string };
  if (/row-level security/.test(j.message ?? '')) return { error: 'Ya tienes 10 niveles en revisión: espera a que los revisen.' };
  return { error: 'No se pudo publicar. Revisa la letra (hasta 400 líneas) y prueba otra vez.' };
}

// ─── Página ───

const env = () => ({ url: String(import.meta.env.VITE_SUPABASE_URL ?? '').trim(), key: String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim() });
const NO_CLOUD = 'La comunidad de PULSO todavía no está conectada en esta página. Muy pronto.';
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

/** Portada hecha del título: un ecualizador con alturas que salen de las letras (sin imágenes). */
export function coverBars(title: string, n = 24): number[] {
  let h = 2166136261;
  for (const ch of title) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  return Array.from({ length: n }, (_, i) => {
    h = Math.imul(h ^ (h >>> 13), 1274126177) + i;
    return 18 + (((h >>> 0) % 1000) / 1000) * 82;
  });
}

function cover(l: Level, big = false): HTMLDivElement {
  const c = el('div', `lvl-cover diff-${l.difficulty}${big ? ' is-big' : ''}`);
  c.setAttribute('aria-hidden', 'true');
  for (const v of coverBars(l.title)) {
    const b = el('i');
    b.style.height = `${v.toFixed(0)}%`;
    c.append(b);
  }
  return c;
}

function download(url: string, key: string, l: Level, note?: HTMLElement): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([levelFile(l)], { type: 'application/json' }));
  a.download = levelFileName(l.title);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
  countDownload(url, key, l.id);
  if (note) note.textContent = `Listo: ${levelFileName(l.title)}. Ábrelo en PULSO (pasos abajo).`;
}

function row(l: Level, url: string, key: string, detail: string): HTMLLIElement {
  const li = el('li', `lvl diff-${l.difficulty}`);
  const a = el('a', 'lvl-link');
  a.href = `${detail}?id=${encodeURIComponent(l.id)}`;
  const text = el('div', 'lvl-text');
  text.append(el('h3', 'lvl-title', l.title), el('p', 'lvl-artist', l.artist || 'Artista sin nombre'), el('p', 'lvl-by', `nivel de ${l.author}`));
  const stats = el('div', 'lvl-stats');
  stats.append(el('span', `lvl-diff diff-${l.difficulty}`, DIFF_LABEL[l.difficulty]), el('span', '', clock(l.duration)), el('span', '', `${l.lines} líneas`), el('span', '', `${l.downloads.toLocaleString('es')} ${l.downloads === 1 ? 'descarga' : 'descargas'}`));
  text.append(stats);
  a.append(cover(l), text);
  const btn = el('button', 'btn lvl-get', 'Descargar');
  btn.type = 'button';
  btn.setAttribute('aria-label', `Descargar el nivel ${l.title}`);
  btn.addEventListener('click', () => download(url, key, l));
  li.append(a, btn);
  return li;
}

function mountList(form: HTMLFormElement, list: HTMLElement, state: HTMLElement, more: HTMLButtonElement): void {
  const { url, key } = env();
  if (!url || !key) {
    state.textContent = NO_CLOUD;
    form.hidden = true;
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
    form.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.diff === filters.diff)));
  };
  const load = (append: boolean) => {
    const mine = ++ticket;
    if (!append) {
      offset = 0;
      state.hidden = false;
      state.textContent = 'Cargando…';
    }
    more.disabled = true;
    loadLevels(url, key, filters, offset)
      .then((levels) => {
        if (mine !== ticket) return;
        const rows = levels.map((l) => row(l, url, key, 'nivel/'));
        if (append) list.append(...rows);
        else list.replaceChildren(...rows);
        offset += levels.length;
        more.hidden = levels.length < PAGE;
        more.disabled = false;
        state.hidden = !!list.childElementCount;
        if (!list.childElementCount)
          state.textContent = filters.q || filters.diff ? 'No hay niveles con esa búsqueda. Prueba con otra palabra o quita el filtro.' : 'Todavía no hay niveles publicados. Sé el primero: publica el tuyo.';
      })
      .catch(() => {
        if (mine !== ticket) return;
        state.hidden = false;
        state.textContent = 'No se pudo cargar ahora. Prueba otra vez en un rato.';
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
    apply({ q: q.value.trim().slice(0, 60) });
  });
  order.addEventListener('change', () => apply({ order: order.value as Order }));
  form.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach((b) => b.addEventListener('click', () => apply({ diff: (b.dataset.diff ?? '') as Filters['diff'] })));
  more.addEventListener('click', () => load(true));
  sync();
  load(false);
}

function mountLevel(host: HTMLElement): void {
  const { url, key } = env();
  const say = (text: string) => host.replaceChildren(el('p', 'community-state', text));
  if (!url || !key) return say(NO_CLOUD);
  loadLevel(url, key, new URLSearchParams(location.search).get('id') ?? '')
    .then((l) => {
      if (!l) return say('Este nivel no existe o ya no está publicado.');
      document.title = `${l.title} · Niveles de PULSO`;
      const head = el('header', `lvl-head diff-${l.difficulty}`);
      const info = el('div', 'lvl-head-info');
      info.append(el('p', 'kicker', `Nivel de PULSO · ${DIFF_LABEL[l.difficulty]}`), el('h1', 'piece-title', l.title), el('p', 'lvl-artist', l.artist || 'Artista sin nombre'), el('p', 'lvl-by', `nivel de ${l.author}`));
      const stats = el('div', 'lvl-stats');
      stats.append(el('span', `lvl-diff diff-${l.difficulty}`, DIFF_LABEL[l.difficulty]), el('span', '', clock(l.duration)), el('span', '', `${l.lines} líneas`), el('span', '', `${l.words} palabras`), el('span', '', `${l.downloads.toLocaleString('es')} ${l.downloads === 1 ? 'descarga' : 'descargas'}`));
      const btn = el('button', 'btn btn-red btn-big', 'Descargar nivel');
      btn.type = 'button';
      btn.dataset.testid = 'level-download';
      const note = el('p', 'piece-note');
      note.setAttribute('role', 'status');
      btn.addEventListener('click', () => download(url, key, l, note));
      info.append(stats, btn, note);
      head.append(cover(l, true), info);
      const lyr = el('section', 'lvl-lyrics');
      lyr.append(el('h2', '', 'Así empieza'));
      const ol = el('ol');
      for (const ln of parseLrc(l.lyrics).slice(0, 10)) {
        const li = el('li');
        li.append(el('time', '', clock(ln.t)), el('span', '', ln.text));
        ol.append(li);
      }
      lyr.append(ol);
      const how = el('section', 'howto');
      how.append(el('h2', '', 'Cómo jugarlo'));
      const steps = el('ol');
      for (const s of ['En PULSO (en RASTER o en su página): + Tu canción.', 'Cargar .LRC / .TXT / .PULSO y elige el archivo que bajaste: se llenan el título y la letra.', 'Si tienes el audio de la canción, cárgalo; si no, juega con la base que arma PULSO.', 'Guardar y jugar.'])
        steps.append(el('li', '', s));
      how.append(steps);
      host.replaceChildren(head, lyr, how);
    })
    .catch(() => say('No se pudo cargar ahora. Prueba otra vez en un rato.'));
}

const TOKEN_KEY = 'pulso-sesion';

function mountPublish(host: HTMLElement): void {
  const { url, key } = env();
  if (!url || !key) {
    host.replaceChildren(el('p', 'community-state', NO_CLOUD));
    return;
  }
  const login = host.querySelector<HTMLFormElement>('#pub-login')!;
  const form = host.querySelector<HTMLFormElement>('#pub-form')!;
  const msg = host.querySelector<HTMLElement>('#pub-msg')!;
  const preview = host.querySelector<HTMLElement>('#pub-preview')!;
  let token = sessionStorage.getItem(TOKEN_KEY) ?? '';
  let level: LevelFile | null = null;
  const show = () => {
    login.hidden = !!token;
    form.hidden = !token;
  };
  login.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = (login.elements.namedItem('email') as HTMLInputElement).value.trim();
    const pass = (login.elements.namedItem('pass') as HTMLInputElement).value;
    msg.textContent = 'Entrando…';
    void signIn(url, key, email, pass).then((r) => {
      if ('error' in r) {
        msg.textContent = r.error;
        return;
      }
      token = r.token;
      sessionStorage.setItem(TOKEN_KEY, token);
      msg.textContent = '';
      show();
    });
  });
  const fields = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const refresh = () => {
    preview.replaceChildren();
    if (!level) return;
    level = { ...level, title: fields('title').value.trim().slice(0, 60), artist: fields('artist').value.trim().slice(0, 60), author: fields('author').value.trim().slice(0, 40) };
    const st = levelStats(level.lyrics, level.duration);
    if (!st) return;
    const l: Level = { ...level, ...st, id: '', downloads: 0, publishedAt: null };
    const ul = el('ul', 'lvls');
    const li = row(l, url, key, '#');
    li.querySelector('button')?.remove();
    ul.append(li);
    preview.append(el('p', 'pub-label', 'Así se va a ver:'), ul);
  };
  fields('file').addEventListener('change', () => {
    const f = fields('file').files?.[0];
    if (!f) return;
    if (f.size > MAX_FILE) {
      msg.textContent = 'El archivo es muy grande para ser un nivel.';
      return;
    }
    void f.text().then((txt) => {
      const r = parseLevelFile(txt, f.name);
      if (!r.ok) {
        level = null;
        msg.textContent = r.reason;
        preview.replaceChildren();
        return;
      }
      level = r.level;
      fields('title').value = level.title;
      fields('artist').value = level.artist;
      if (level.author) fields('author').value = level.author;
      msg.textContent = '';
      refresh();
    });
  });
  for (const n of ['title', 'artist', 'author']) fields(n).addEventListener('input', refresh);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!level) {
      msg.textContent = 'Elige primero el archivo del nivel (.pulso o .lrc).';
      return;
    }
    refresh();
    msg.textContent = 'Mandando…';
    void publishLevel(url, key, token, level).then((r) => {
      if ('error' in r) {
        msg.textContent = r.error;
        if (/conexión/.test(r.error)) return;
        return;
      }
      msg.textContent = '¡Listo! Tu nivel quedó en revisión. Cuando lo aprueben, sale en la lista.';
      form.reset();
      level = null;
      preview.replaceChildren();
    });
  });
  form.querySelector('[data-act="logout"]')?.addEventListener('click', () => {
    token = '';
    sessionStorage.removeItem(TOKEN_KEY);
    show();
  });
  show();
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('pulso-search') as HTMLFormElement | null;
  const list = document.getElementById('pulso-list');
  const state = document.getElementById('pulso-state');
  const more = document.getElementById('pulso-more') as HTMLButtonElement | null;
  if (form && list && state && more) mountList(form, list, state, more);
  const lvl = document.getElementById('pulso-level');
  if (lvl) mountLevel(lvl);
  const pub = document.getElementById('pulso-publish');
  if (pub) mountPublish(pub);
}
