// Comunidad de PULSO en la web (D-089): niveles como los mapas de osu!. Un nivel es el título, el
// artista y la letra sincronizada (LRC), el mapa hecho con el editor (D-106) o los dos. La música viaja adentro
// solo si la subió una cuenta autorizada y con permiso (D-114, pulso-musica.ts). Se lee de la nube como visitante (solo lo
// publicado); publicar pide entrar con la cuenta de RASTER y todo pasa por revisión.
// Diseño: docs/juegos/PULSO-COMUNIDAD.md. Tabla: supabase/migrations/20261215_pulso_niveles.sql.
//
// Lo que escribe la gente entra como texto, nunca como HTML.

import { activeSession, el, env, headers, loadSession, saveSession, signIn } from './nube.ts';
import { mountComments } from './foro.ts';
import { MIN_PIECES, cleanLook, cleanMap, mapBars, mapDuration, mapPace, type LevelLook, type LevelMap } from './pulso-mapa.ts';
import { MAX_SONG, canShareMusic, cleanSong, deleteSong, fetchSong, songPath, songSize, uploadSong, type Song } from './pulso-musica.ts';

export type Difficulty = 'facil' | 'normal' | 'dificil' | 'extremo';
export const DIFF_LABEL: Record<Difficulty, string> = { facil: 'Fácil', normal: 'Normal', dificil: 'Difícil', extremo: 'Extremo' };

export interface LevelFile {
  title: string;
  artist: string;
  author: string;
  lyrics: string;
  duration: number;
  /** El mapa hecho con el editor; sin él, PULSO arma el nivel con la letra. */
  map?: LevelMap | null;
  /** La canción de PULSO con la que se hizo, si no es de un audio propio. */
  base?: string;
  /** Luces y escenas hechas a mano (el piso sigue siendo la letra). */
  look?: LevelLook | null;
  /** La música, si viene adentro. */
  song?: Song | null;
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
  /** Piezas del mapa; 0 si el nivel es solo letra. */
  pieces: number;
  map?: LevelMap | null;
  base?: string;
  look?: LevelLook | null;
  /** Dónde está su música en el depósito y quién dio el permiso; vacíos si no trae. */
  audioPath?: string;
  permission?: string;
}

export const LEVEL_EXT = '.pulso';
/** Lo que pesa un nivel sin contar la música, y el archivo entero con ella (en base64 pesa un tercio más). */
const MAX_FILE = 720_000;
const MAX_WITH_SONG = MAX_FILE + Math.ceil(MAX_SONG * 1.34);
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

/** Las cuentas de un nivel con o sin mapa. Con mapa, la dificultad sale de lo que pide hacer y la letra es opcional. */
export function fileStats(l: Pick<LevelFile, 'lyrics' | 'duration' | 'map'>): LevelStats | null {
  const words = levelStats(l.lyrics, l.duration);
  if (!l.map) return words;
  const { difficulty } = mapPace(l.map);
  if (words) return { ...words, difficulty };
  return { lines: 0, words: 0, first: 0, last: 0, duration: Math.round(Math.max(l.duration, mapDuration(l.map))), difficulty };
}

const BASE_ID = /^[a-z0-9-]{1,24}$/;

// eslint-disable-next-line no-control-regex -- quitar caracteres de control es justo lo que se busca
const clean = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/** Pasa con los niveles que se guardaron sin letra: PULSO la busca al cargarlos, y al exportar ya sale adentro. */
export const NO_LYRICS = 'Este archivo no trae la letra. Cárgalo en PULSO (+ Tu canción), espera a que la encuentre, guárdalo y toca Exportar: ese archivo nuevo sí la trae.';
const NO_FILE = 'Elige primero el archivo del nivel (.pulso o .lrc).';
const TOO_BIG = `El archivo es muy grande: la música puede pesar hasta ${songSize(MAX_SONG)}. En MP3 pesa mucho menos que en WAV.`;

/**
 * Lee un archivo de nivel: el `.pulso` que exporta PULSO, o un `.lrc` (el título sale del nombre del
 * archivo o de [ti:], el artista de [ar:]). Devuelve el nivel o el motivo por el que no sirve.
 */
export function parseLevelFile(text: string, fileName = ''): { ok: true; level: LevelFile } | { ok: false; reason: string } {
  if (text.length > MAX_WITH_SONG) return { ok: false, reason: TOO_BIG };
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
    const song = j.audio === undefined ? null : cleanSong(j.audio);
    if (j.audio !== undefined && !song) return { ok: false, reason: 'No se pudo leer la música del nivel: tiene que ser MP3, M4A, OGG o WEBM.' };
    if (text.length - (song?.data.length ?? 0) > MAX_FILE) return { ok: false, reason: 'El nivel es muy grande (sin contar la música, hasta 700 KB).' };
    const look = cleanLook(j.luces);
    const map = j.nivel === undefined ? null : cleanMap(j.nivel);
    if (j.nivel !== undefined && !map) return { ok: false, reason: 'El mapa del nivel está dañado: expórtalo otra vez desde PULSO.' };
    if (map && map.objs.length < MIN_PIECES) return { ok: false, reason: `El nivel tiene muy pocas piezas (mínimo ${MIN_PIECES}).` };
    if (typeof j.letra !== 'string' && !map) return { ok: false, reason: 'El nivel no trae la letra.' };
    level = { title: clean(j.titulo, 60), artist: clean(j.artista, 60), author: clean(j.autor, 40), lyrics: String(j.letra ?? '').slice(0, MAX_LYRICS), duration: Math.max(0, Math.min(900, Number(j.duracion) || 0)) };
    if (map) {
      level.map = map;
      if (typeof j.base === 'string' && BASE_ID.test(j.base)) level.base = j.base;
    }
    if (look) level.look = look;
    if (song) level.song = song;
  } else {
    if (text.length > MAX_FILE) return { ok: false, reason: 'El archivo es muy grande para ser una letra.' };
    const tag = (k: string) => clean((new RegExp(`\\[${k}\\s*:([^\\]]*)\\]`, 'i').exec(trimmed) ?? [])[1], 60);
    level = { title: tag('ti') || clean(fileName.replace(/\.[^.]+$/, ''), 60), artist: tag('ar'), author: tag('by'), lyrics: trimmed.slice(0, MAX_LYRICS), duration: 0 };
  }
  if (!fileStats(level) && !level.lyrics.trim()) return { ok: false, reason: NO_LYRICS };
  if (!fileStats(level)) return { ok: false, reason: 'La letra necesita tiempos (formato LRC, por ejemplo "[00:12.50] una línea"), al menos 4 líneas.' };
  return { ok: true, level };
}

/** El archivo `.pulso` de un nivel (lo mismo que exporta PULSO). */
export function levelFile(l: LevelFile): string {
  return JSON.stringify({
    formato: 'pulso-nivel',
    version: l.song || l.look ? 3 : l.map ? 2 : 1,
    titulo: l.title,
    artista: l.artist,
    autor: l.author,
    letra: l.lyrics,
    duracion: l.duration,
    ...(l.look ? { luces: l.look } : {}),
    ...(l.map ? { ...(l.base ? { base: l.base } : {}), nivel: l.map } : {}),
    ...(l.song ? { audio: { tipo: l.song.type, nombre: l.song.name, datos: l.song.data } } : {}),
  });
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

const COLUMNS = 'id,title,artist,author,lyrics,lines,words,duration_s,difficulty,downloads,published_at,pieces,audio_path,permission';
/** El mapa pesa: se pide solo en la página del nivel o al descargar, no en la lista. */
const FULL = `${COLUMNS},map,base,look`;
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
      pieces: Math.max(0, Number(r.pieces) || 0),
      map: r.map ? cleanMap(r.map) : null,
      ...(typeof r.base === 'string' && BASE_ID.test(r.base) ? { base: r.base } : {}),
      ...(r.look ? { look: cleanLook(r.look) } : {}),
      ...(songPath(r.audio_path) ? { audioPath: songPath(r.audio_path)!, permission: clean(r.permission, 120) } : {}),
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

export async function loadLevels(url: string, key: string, f: Filters, offset = 0, http: typeof fetch = fetch, limit = PAGE): Promise<Level[]> {
  const res = await http(url.replace(/\/+$/, '') + listQuery(f, limit, offset), { headers: headers(key) });
  if (!res.ok) throw new Error(`pulso ${res.status}`);
  return parseLevels(await res.json());
}

export async function loadLevel(url: string, key: string, id: string, http: typeof fetch = fetch): Promise<Level | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const res = await http(`${url.replace(/\/+$/, '')}/rest/v1/pulso_levels?select=${FULL}&status=eq.publicado&id=eq.${id}&limit=1`, { headers: headers(key) });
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

/** Como en otros editores de niveles: se publica lo que su autor ya terminó. */
export const NOT_PASSED = 'Primero pasa tu nivel completo en PULSO (Probar, desde el principio) y expórtalo otra vez: así se sabe que se puede terminar.';

/** La música que se sube con un nivel: de quién es la cuenta y quién dio el permiso. */
export interface Permit {
  uid: string;
  permission: string;
}
export const NO_PERMISSION = 'Falta decir quién dio el permiso para compartir la música.';

/** Manda un nivel a revisión. Sin `permit`, va sin música aunque el archivo la traiga. */
export async function publishLevel(url: string, key: string, token: string, l: LevelFile, http: typeof fetch = fetch, permit: Permit | null = null): Promise<{ ok: true } | { error: string }> {
  const st = fileStats(l);
  if (!st) return { error: 'La letra necesita tiempos (LRC).' };
  if (l.map && !l.map.pasado) return { error: NOT_PASSED };
  if (!l.title.trim()) return { error: 'Falta el nombre de la canción.' };
  if (!l.author.trim()) return { error: 'Falta tu firma (cómo te llamas en la comunidad).' };
  const permission = clean(permit?.permission, 120);
  let audio = '';
  if (l.song && permit) {
    if (permission.length < 3) return { error: NO_PERMISSION };
    const up = await uploadSong(url, key, token, permit.uid, l.song, http);
    if ('error' in up) return up;
    audio = up.path;
  }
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
      ...(l.map ? { map: l.map, pieces: l.map.objs.length, ...(l.base ? { base: l.base } : {}) } : {}),
      ...(l.look ? { look: l.look } : {}),
      ...(audio ? { audio_path: audio, permission } : {}),
    }),
  }).catch(() => null);
  // Si el nivel no quedó, su música tampoco se queda ocupando espacio.
  if (audio && !res?.ok) await deleteSong(url, key, token, audio, http);
  if (!res) return { error: 'No hay conexión. Prueba otra vez.' };
  if (res.ok) return { ok: true };
  const j = (await res.json().catch(() => ({}))) as { message?: string };
  if (/row-level security/.test(j.message ?? '')) return { error: 'Ya tienes 10 niveles en revisión: espera a que los revisen.' };
  return { error: 'No se pudo publicar. Revisa la letra (hasta 400 líneas) y prueba otra vez.' };
}

// ─── Página ───

const NO_CLOUD = 'La comunidad de PULSO todavía no está conectada en esta página. Muy pronto.';

/** Portada hecha del título: un ecualizador con alturas que salen de las letras (sin imágenes). */
export function coverBars(title: string, n = 24): number[] {
  let h = 2166136261;
  for (const ch of title) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  return Array.from({ length: n }, (_, i) => {
    h = Math.imul(h ^ (h >>> 13), 1274126177) + i;
    return 18 + (((h >>> 0) % 1000) / 1000) * 82;
  });
}

/**
 * Portada con el ritmo de verdad del nivel: cuántas palabras se cantan en cada tramo de la canción
 * (de la primera a la última línea). "La letra es el mapa": se ve si es tranquila o apretada.
 * Si la letra no alcanza, sale la de `coverBars`.
 */
export function levelBars(lyrics: string, title: string, n = 24): number[] {
  const lines = parseLrc(lyrics);
  if (lines.length < 4) return coverBars(title, n);
  const first = lines[0]!.t;
  const span = Math.max(1, lines.at(-1)!.t - first);
  const bins = new Array<number>(n).fill(0);
  for (const ln of lines) bins[Math.min(n - 1, Math.floor(((ln.t - first) / span) * n))]! += ln.text.split(' ').filter(Boolean).length;
  // Suavizar un poco: una línea larga reparte su peso con las vecinas, como se oye.
  const soft = bins.map((v, i) => v * 0.6 + ((bins[i - 1] ?? v) + (bins[i + 1] ?? v)) * 0.2);
  const max = Math.max(...soft, 1);
  return soft.map((v) => 14 + (v / max) * 86);
}

const BAR_DELAYS = coverBars('pulso', 48).map((v) => -(v / 100) * 0.5);

function bars(host: HTMLElement, l: Pick<Level, 'lyrics' | 'title' | 'map'>, n: number): void {
  (l.map ? mapBars(l.map, n) : levelBars(l.lyrics, l.title, n)).forEach((v, i) => {
    const b = el('i');
    b.style.setProperty('--h', `${v.toFixed(0)}%`);
    b.style.setProperty('--dl', `${BAR_DELAYS[i % BAR_DELAYS.length]!.toFixed(2)}s`);
    host.append(b);
  });
}

function cover(l: Level, big = false): HTMLSpanElement {
  const c = el('span', `cover diff-${l.difficulty}${big ? ' is-big' : ''}`);
  c.setAttribute('aria-hidden', 'true');
  bars(c, l, big ? 32 : 16);
  c.append(el('b'));
  return c;
}

/** El fondo borroso de la tarjeta (en osu! es la imagen del mapa estirada). */
function blurBg(l: Level): HTMLSpanElement {
  const g = el('span', 'pc-bg');
  g.setAttribute('aria-hidden', 'true');
  bars(g, l, 12);
  return g;
}

function meter(): HTMLSpanElement {
  const m = el('span', 'meter');
  m.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 4; i++) m.append(el('i'));
  return m;
}

const DOWN_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v12m-6-6 6 6 6-6M5 20h14"/></svg>';

async function download(url: string, key: string, l: Level, note?: HTMLElement, full = false): Promise<void> {
  // La lista no trae ni el mapa ni las luces: se pide el nivel entero.
  if (!full) {
    const all = await loadLevel(url, key, l.id).catch(() => null);
    if (!all || (l.pieces && !all.map)) throw new Error('sin nivel');
    l = all;
  }
  let song: Song | null = null;
  if (l.audioPath) {
    if (note) note.textContent = 'Bajando el nivel con su música…';
    song = await fetchSong(url, key, l.audioPath, [l.artist, l.title].filter(Boolean).join(' - '));
    if (!song) throw new Error('sin música');
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([levelFile({ ...l, song })], { type: 'application/json' }));
  a.download = levelFileName(l.title);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
  countDownload(url, key, l.id);
  if (note) note.textContent = `Listo: ${levelFileName(l.title)}. Ábrelo en PULSO (pasos abajo).`;
}

/** Una tarjeta como las de la lista de mapas de osu!: portada, fondo borroso, datos y descargar al pasar. */
function row(l: Level, url: string, key: string, detail: string, i = 0): HTMLLIElement {
  const li = el('li', `pc diff-${l.difficulty}`);
  li.style.setProperty('--i', String(Math.min(i, 19)));
  const a = el('a', 'pc-link');
  a.href = `${detail}?id=${encodeURIComponent(l.id)}`;
  const body = el('span', 'pc-body');
  const by = el('span', 'pc-by', 'nivel de ');
  by.append(el('b', '', l.author));
  const foot = el('span', 'pc-foot');
  foot.append(el('span', 'chip', DIFF_LABEL[l.difficulty]), meter());
  if (l.pieces) foot.append(el('span', 'made', 'A mano'));
  if (l.audioPath) foot.append(el('span', 'made', 'Con música'));
  body.append(el('span', 'pc-title', l.title), el('span', 'pc-artist', `de ${l.artist || 'artista sin nombre'}`), by, foot);
  const side = el('span', 'pc-side');
  const dl = el('span');
  dl.append(el('b', '', l.downloads.toLocaleString('es')), document.createTextNode(l.downloads === 1 ? ' bajada' : ' bajadas'));
  side.append(dl, el('span', '', clock(l.duration)));
  a.append(blurBg(l), cover(l), body, side);
  const btn = el('button', 'pc-get');
  btn.type = 'button';
  btn.innerHTML = DOWN_ICON;
  btn.setAttribute('aria-label', `Descargar el nivel ${l.title}`);
  btn.title = 'Descargar';
  btn.addEventListener('click', () => {
    btn.disabled = true;
    download(url, key, l)
      .then(() => (btn.title = 'Descargado'))
      .catch(() => (btn.title = 'No se pudo bajar. Prueba otra vez.'))
      .finally(() => (btn.disabled = false));
  });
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
  const sync = () => {
    q.value = filters.q;
    form.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.diff === filters.diff)));
    form.querySelectorAll<HTMLButtonElement>('[data-order]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.order === filters.order)));
  };
  const load = (append: boolean) => {
    const mine = ++ticket;
    if (!append) {
      offset = 0;
      state.hidden = false;
      state.classList.add('is-loading');
      state.textContent = 'Cargando';
    }
    more.disabled = true;
    loadLevels(url, key, filters, offset)
      .then((levels) => {
        if (mine !== ticket) return;
        state.classList.remove('is-loading');
        const rows = levels.map((l, i) => row(l, url, key, 'nivel/', i));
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
        state.classList.remove('is-loading');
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
  form.querySelectorAll<HTMLButtonElement>('[data-order]').forEach((b) => b.addEventListener('click', () => apply({ order: (b.dataset.order ?? 'recientes') as Order })));
  form.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach((b) => b.addEventListener('click', () => apply({ diff: (b.dataset.diff ?? '') as Filters['diff'] })));
  more.addEventListener('click', () => load(true));
  // Como en osu!: al llegar al final se cargan más solos (el botón queda por si acaso).
  if ('IntersectionObserver' in window)
    new IntersectionObserver((seen) => {
      if (seen.some((e) => e.isIntersecting) && !more.hidden && !more.disabled) load(true);
    }, { rootMargin: '400px' }).observe(more);
  sync();
  load(false);
}

/** La letra se enciende línea por línea a su tiempo (de verdad), como el menú de PULSO. Vuelve a empezar. */
function karaoke(ol: HTMLOListElement, times: number[]): void {
  const items = [...ol.children] as HTMLElement[];
  if (!items.length) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    ol.classList.add('is-still');
    return;
  }
  let at = 0;
  const step = () => {
    if (!ol.isConnected) return;
    items.forEach((li, i) => li.classList.toggle('on', i === at));
    const gap = at + 1 < times.length ? times[at + 1]! - times[at]! : 2.4;
    at = (at + 1) % items.length;
    setTimeout(step, Math.min(4200, Math.max(900, gap * 1000)));
  };
  setTimeout(step, 600);
}

function mountLevel(host: HTMLElement): void {
  const { url, key } = env();
  const say = (text: string) => host.replaceChildren(el('p', 'community-state', text));
  if (!url || !key) return say(NO_CLOUD);
  loadLevel(url, key, new URLSearchParams(location.search).get('id') ?? '')
    .then((l) => {
      if (!l) return say('Este nivel no existe o ya no está publicado.');
      document.title = `${l.title} · Niveles de PULSO`;
      const head = el('header', `lv-head diff-${l.difficulty}`);
      const info = el('div', 'lv-info');
      const kick = el('p', 'lv-kicker');
      kick.append(el('span', 'chip', DIFF_LABEL[l.difficulty]), meter());
      if (l.pieces) kick.append(el('span', 'made', 'Hecho a mano'));
      if (l.audioPath) kick.append(el('span', 'made', 'Con música'));
      const by = el('p', 'lv-by', 'nivel de ');
      by.append(el('b', '', l.author));
      if (l.publishedAt) by.append(document.createTextNode(` · ${new Date(l.publishedAt).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })}`));
      const btn = el('button', 'btn btn-red btn-big', 'Descargar nivel');
      btn.type = 'button';
      btn.dataset.testid = 'level-download';
      const note = el('p', 'note');
      note.setAttribute('role', 'status');
      btn.addEventListener('click', () => void download(url, key, l, note, true).catch(() => (note.textContent = 'No se pudo bajar. Prueba otra vez.')));
      info.append(kick, el('h1', 'lv-title', l.title), el('p', 'lv-artist', l.artist || 'Artista sin nombre'), by);
      if (l.audioPath && l.permission) info.append(el('p', 'lv-by lv-permit', `Música compartida con permiso de ${l.permission}`));
      info.append(btn, note);
      const stats = el('dl', 'lv-stats');
      const span = parseLrc(l.lyrics);
      const wps = span.length > 1 ? l.words / Math.max(1, span.at(-1)!.t - span[0]!.t) : 0;
      const one = (v: number) => v.toLocaleString('es', { maximumFractionDigits: 1 });
      const counts = l.map
        ? [['Piezas', String(l.pieces)], ['Compás', `${one(l.map.bpm)} BPM`], ['Acciones/s', one(mapPace(l.map).pace)]]
        : [['Líneas', String(l.lines)], ['Palabras/s', one(wps)]];
      for (const [k, v] of [
        ['Duración', clock(l.duration)],
        ...counts,
        ['Bajadas', l.downloads.toLocaleString('es')],
      ]) {
        const d = el('div');
        d.append(el('dt', '', k!), el('dd', '', v!));
        stats.append(d);
      }
      head.append(blurBg(l), cover(l, true), info, stats);
      const lyr = el('section', 'lv-sec');
      lyr.append(el('h2', '', 'Así empieza'));
      const ol = el('ol', 'karaoke');
      const first = span.slice(0, 10);
      for (const ln of first) {
        const li = el('li');
        li.append(el('time', '', clock(ln.t)), el('span', '', ln.text));
        ol.append(li);
      }
      ol.classList.add(`diff-${l.difficulty}`);
      lyr.append(ol);
      lyr.hidden = !first.length;
      const how = el('section', 'howto');
      how.append(el('h2', '', 'Cómo jugarlo'));
      const steps = el('ol');
      const audio = l.audioPath
        ? 'La música y la letra ya vienen en el archivo: no hace falta buscar nada.'
        : l.base
          ? 'La música ya viene en PULSO: no hace falta cargar audio.'
          : l.map
            ? 'Carga tu archivo de la canción: el nivel se cuadra solo con el primer golpe. Sin él suena la base que arma PULSO.'
            : 'Si tienes el audio de la canción, cárgalo; si no, juega con la base que arma PULSO.';
      for (const s of ['En PULSO (en RASTER o en su página): + Tu canción.', 'Cargar .LRC / .TXT / .PULSO y elige el archivo que bajaste: se llena todo solo.', audio, 'Guardar y jugar.'])
        steps.append(el('li', '', s));
      how.append(steps);
      const talk = el('section', 'comments');
      host.replaceChildren(head, lyr, how, talk);
      karaoke(ol, first.map((x) => x.t));
      mountComments(talk, 'nivel', l.id);
    })
    .catch(() => say('No se pudo cargar ahora. Prueba otra vez en un rato.'));
}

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
  const music = host.querySelector<HTMLElement>('#pub-music')!;
  const musicNote = host.querySelector<HTMLElement>('#pub-music-note')!;
  const fileNote = host.querySelector<HTMLElement>('#pub-file-note')!;
  let level: LevelFile | null = null;
  /** Por qué no hay nivel para mandar: se dice junto al archivo y otra vez al intentar mandarlo. */
  let why = NO_FILE;
  const reject = (reason: string) => {
    level = null;
    why = fileNote.textContent = reason;
    fileNote.classList.add('is-bad');
    preview.replaceChildren();
    showMusic();
  };
  /** Si esta cuenta puede subir música; null mientras no se sabe. */
  let allowed: boolean | null = null;
  const showMusic = () => {
    const song = level?.song;
    music.hidden = !song || allowed !== true;
    fields('permission').required = fields('owned').required = !music.hidden;
    musicNote.hidden = !song;
    if (!song) return;
    musicNote.textContent =
      allowed === null
        ? 'Revisando si tu cuenta puede subir música…'
        : allowed
          ? `El nivel se publica con su música (${songSize(song.bytes)}).`
          : 'Tu cuenta no está autorizada para subir música: el nivel se publica sin ella. Quien lo baje carga su propio audio.';
  };
  const show = () => {
    const s = loadSession();
    login.hidden = !!s;
    form.hidden = !s;
    allowed = null;
    if (s)
      void activeSession(url, key)
        .then((a) => (a ? canShareMusic(url, key, a.token) : false))
        .then((ok) => {
          allowed = ok;
          showMusic();
        });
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
      saveSession(r.session);
      msg.textContent = '';
      show();
    });
  });
  const fields = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const refresh = () => {
    preview.replaceChildren();
    if (!level) return;
    level = { ...level, title: fields('title').value.trim().slice(0, 60), artist: fields('artist').value.trim().slice(0, 60), author: fields('author').value.trim().slice(0, 40) };
    const st = fileStats(level);
    if (!st) return;
    const l: Level = { ...level, ...st, id: '', downloads: 0, publishedAt: null, pieces: level.map?.objs.length ?? 0, ...(level.song && allowed ? { audioPath: 'nuevo' } : {}) };
    const ul = el('ul', 'lvls');
    const li = row(l, url, key, '#');
    li.querySelector('.pc-get')?.remove();
    ul.append(li);
    preview.append(el('p', 'pub-label', 'Así se va a ver:'), ul);
  };
  fields('file').addEventListener('change', () => {
    const f = fields('file').files?.[0];
    msg.textContent = '';
    // Abrir la ventana y cancelar deja la casilla vacía.
    if (!f) return reject(NO_FILE);
    if (f.size > MAX_WITH_SONG) return reject(TOO_BIG);
    fileNote.textContent = 'Leyendo el archivo…';
    void f.text().then((txt) => {
      const r = parseLevelFile(txt, f.name);
      if (!r.ok) {
        reject(r.reason);
        return;
      }
      level = r.level;
      fileNote.classList.remove('is-bad');
      fileNote.textContent = `Archivo leído: ${f.name}`;
      fields('title').value = level.title;
      fields('artist').value = level.artist;
      if (level.author) fields('author').value = level.author;
      msg.textContent = level.map && !level.map.pasado ? NOT_PASSED : '';
      showMusic();
      refresh();
    }).catch(() => reject('No se pudo leer el archivo. Elígelo otra vez.'));
  });
  for (const n of ['title', 'artist', 'author']) fields(n).addEventListener('input', refresh);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!level) {
      msg.textContent = why;
      return;
    }
    if (level.song && allowed === null) {
      msg.textContent = 'Espera un momento: se está revisando si tu cuenta puede subir música.';
      return;
    }
    refresh();
    const lv = level;
    const send = form.querySelector<HTMLButtonElement>('[type="submit"]')!;
    msg.textContent = lv.song && allowed ? 'Subiendo el nivel con su música…' : 'Mandando…';
    send.disabled = true;
    void activeSession(url, key).then(async (s) => {
      if (!s) {
        msg.textContent = 'La sesión se cerró: entra otra vez.';
        show();
        return;
      }
      const r = await publishLevel(url, key, s.token, lv, fetch, allowed ? { uid: s.uid, permission: fields('permission').value } : null);
      if ('error' in r) {
        msg.textContent = r.error;
        return;
      }
      msg.textContent = '¡Listo! Tu nivel quedó en revisión. Cuando lo aprueben, sale en la lista.';
      form.reset();
      level = null;
      why = NO_FILE;
      fileNote.textContent = '';
      preview.replaceChildren();
      showMusic();
    }).finally(() => (send.disabled = false));
  });
  form.querySelector('[data-act="logout"]')?.addEventListener('click', () => {
    saveSession(null);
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
