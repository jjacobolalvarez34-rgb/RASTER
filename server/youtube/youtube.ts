// Convertidor de YouTube para PULSO (decisión del dueño, 2026-12-13): buscar una canción y bajar
// su audio para jugarla. **Temporal:** se quita cuando RASTER se empiece a cobrar y se reemplaza
// por un catálogo propio de música. Está aparte para poder apagarlo o borrarlo sin tocar nada más:
//   - apagarlo: variable de entorno RASTER_YOUTUBE=no (o YOUTUBE_ON = false abajo);
//   - quitarlo: borrar esta carpeta, su línea en server/index.ts y el bloque <youtube-descarga> de PULSO.
//
// Cómo funciona: un servidor público de Invidious (sin clave) da los formatos de audio del video;
// el servidor de RASTER baja el audio de YouTube y se lo pasa a PULSO (el navegador no puede
// bajarlo directo: YouTube no permite leerlo desde otra página). Sale en M4A (o WebM), la calidad
// original sin recomprimir; PULSO lo juega igual que un MP3.
//
// Respaldo (2026-12-24): esos servidores públicos fallan seguido. Si ninguno contesta en unos segundos,
// o YouTube rechaza su enlace, el audio y la búsqueda se piden a Sonora web, que ya viene con RASTER.
//
// Seguridad: solo recibe un id de video (11 letras) o un texto para buscar; nunca una dirección. Solo baja de
// *.googlevideo.com, con tope de tamaño y una descarga a la vez.

import type { IncomingMessage, ServerResponse } from 'node:http';

export const YOUTUBE_ON = process.env.RASTER_YOUTUBE !== 'no';

/** Servidores de respaldo; se suma la lista viva de api.invidious.io. */
const INSTANCES = ['https://yt.chocolatemoo53.com', 'https://inv.nadeko.net', 'https://invidious.nerdvpn.de', 'https://yewtu.be'];
const MAX_BYTES = 60 * 1024 * 1024;
/** Lo que se espera a los servidores públicos antes de pasar a Sonora. */
const PATIENCE_MS = 5000;

/** Sonora web (server/music/web.ts): contesta `/api/stream/<id>` y `/api/yt/search`. */
export type Backup = (path: string, init?: RequestInit) => Promise<Response | null>;
let backup: Backup | null = null;
export function setYoutubeBackup(b: Backup | null): void {
  backup = b;
}

export interface AudioFormat {
  itag: number;
  mime: string;
  bitrate: number;
  size: number;
  url: string;
}

export const isVideoId = (id: unknown): id is string => typeof id === 'string' && /^[\w-]{11}$/.test(id);

/** Solo se baja de los servidores de video de YouTube. */
export function isYoutubeMedia(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && (u.hostname === 'googlevideo.com' || u.hostname.endsWith('.googlevideo.com'));
  } catch {
    return false;
  }
}

/** De los formatos de Invidious, el mejor audio: M4A (lo decodifica cualquier navegador), y si no, WebM. */
export function pickAudio(formats: unknown): AudioFormat | null {
  if (!Array.isArray(formats)) return null;
  const audio: AudioFormat[] = [];
  for (const f of formats as Record<string, unknown>[]) {
    const mime = String(f?.type ?? '').split(';')[0]!.trim();
    const url = String(f?.url ?? '');
    if (!mime.startsWith('audio/') || !isYoutubeMedia(url)) continue;
    audio.push({ itag: Number(f.itag) || 0, mime, bitrate: Number(f.bitrate) || 0, size: Number(f.clen) || 0, url });
  }
  const best = (list: AudioFormat[]) => list.filter((f) => !f.size || f.size <= MAX_BYTES).sort((a, b) => b.bitrate - a.bitrate)[0] ?? null;
  return best(audio.filter((f) => f.mime === 'audio/mp4')) ?? best(audio);
}

/** Nombre de archivo seguro: "Artista - Canción.m4a". */
export function fileName(title: string, mime: string): string {
  // eslint-disable-next-line no-control-regex -- los caracteres de control no van en un nombre de archivo
  const clean = title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'cancion';
  return `${clean}.${mime === 'audio/webm' ? 'webm' : 'm4a'}`;
}

export interface FoundVideo {
  type: 'video';
  videoId: string;
  title: string;
  author: string;
  lengthSeconds: number;
}

/** De la búsqueda de canciones de YouTube Music a la lista corta que entiende PULSO (la forma de Invidious). */
export function readSongs(raw: unknown): FoundVideo[] {
  type Runs = { text?: unknown }[];
  const rows: Record<string, unknown>[] = [];
  const walk = (x: unknown, depth: number) => {
    if (!x || typeof x !== 'object' || depth > 40) return;
    const row = (x as Record<string, unknown>).musicResponsiveListItemRenderer;
    if (row && typeof row === 'object') rows.push(row as Record<string, unknown>);
    else for (const v of Object.values(x)) walk(v, depth + 1);
  };
  walk(raw, 0);
  const out: FoundVideo[] = [];
  for (const row of rows) {
    const videoId = (row.playlistItemData as { videoId?: unknown } | undefined)?.videoId;
    if (!isVideoId(videoId) || out.some((v) => v.videoId === videoId)) continue;
    const columns = Array.isArray(row.flexColumns) ? (row.flexColumns as { musicResponsiveListItemFlexColumnRenderer?: { text?: { runs?: Runs } } }[]) : [];
    const text = (i: number) => {
      const runs = columns[i]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs;
      return Array.isArray(runs) ? runs.map((r) => (typeof r?.text === 'string' ? r.text : '')).join('') : '';
    };
    // La segunda columna es "Artista • Álbum • 4:09".
    const parts = text(1).split(' • ');
    const time = /^(?:(\d+):)?(\d+):(\d\d)$/.exec(parts.at(-1) ?? '');
    out.push({
      type: 'video',
      videoId,
      title: text(0).slice(0, 200),
      author: parts[0]!.slice(0, 200),
      lengthSeconds: time ? Number(time[1] ?? 0) * 3600 + Number(time[2]) * 60 + Number(time[3]) : 0,
    });
    if (out.length === 8) break;
  }
  return out;
}

async function getJson(url: string, ms: number): Promise<unknown> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error(`http ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

let bases: { list: string[]; at: number } | null = null;
let lastGood: string | null = null;
async function instances(): Promise<string[]> {
  if (bases && Date.now() - bases.at < 3600_000) return bases.list;
  let found: string[] = [];
  try {
    const list = (await getJson('https://api.invidious.io/instances.json?sort_by=health', 5000)) as [string, Record<string, unknown>][];
    found = list.map((x) => x?.[1]).filter((x) => x && x.api && x.type === 'https' && typeof x.uri === 'string').map((x) => String(x.uri).replace(/\/$/, ''));
  } catch {
    /* sin lista viva: los de respaldo */
  }
  bases = { list: [...new Set([...found, ...INSTANCES])].filter((b) => /^https:\/\/[\w.-]+$/.test(b)), at: Date.now() };
  return bases.list;
}

interface Found {
  format: AudioFormat;
  title: string;
}

/** Busca el audio del video en los servidores de Invidious, el último que anduvo primero. */
async function findAudio(id: string): Promise<Found | null> {
  const list = await instances();
  for (const base of lastGood ? [lastGood, ...list.filter((b) => b !== lastGood)] : list) {
    try {
      const v = (await getJson(`${base}/api/v1/videos/${id}`, 9000)) as { adaptiveFormats?: unknown; title?: unknown; author?: unknown };
      const format = pickAudio(v.adaptiveFormats);
      if (!format) continue;
      lastGood = base;
      return { format, title: String(v.title ?? id) };
    } catch {
      /* el siguiente */
    }
  }
  return null;
}

let busy = false;

/** Atiende /youtube/*. Devuelve false si la dirección no es suya. */
export function handleYoutube(req: IncomingMessage, res: ServerResponse): boolean {
  const url = new URL(req.url ?? '/', 'http://x');
  if (!url.pathname.startsWith('/youtube/')) return false;
  const json = (status: number, body: unknown) => {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  if (req.method !== 'GET') {
    json(405, { error: 'Solo GET' });
    return true;
  }
  if (url.pathname === '/youtube/estado') {
    json(200, { on: YOUTUBE_ON });
    return true;
  }
  if (url.pathname !== '/youtube/audio' && url.pathname !== '/youtube/buscar') {
    json(404, { error: 'No existe' });
    return true;
  }
  if (!YOUTUBE_ON) {
    json(403, { error: 'El convertidor está apagado' });
    return true;
  }
  if (url.pathname === '/youtube/buscar') {
    const q = (url.searchParams.get('q') ?? '').trim().slice(0, 120);
    if (!q) json(400, { error: 'Falta qué buscar' });
    else void search(q, json);
    return true;
  }
  const id = url.searchParams.get('id');
  if (!isVideoId(id)) {
    json(400, { error: 'Id de video inválido' });
    return true;
  }
  if (busy) {
    json(429, { error: 'Ya se está bajando otra canción; espera a que termine' });
    return true;
  }
  busy = true;
  void download(id, res, json).finally(() => {
    busy = false;
  });
  return true;
}

/** Canciones de YouTube Music, por Sonora. La usa PULSO cuando su buscador público no contesta. */
async function search(q: string, json: (status: number, body: unknown) => void): Promise<void> {
  try {
    const r = await backup?.('/api/yt/search', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query: q, params: 'EgWKAQIIAWoMEA4QChADEAQQCRAF' }), // solo canciones
      signal: AbortSignal.timeout(12_000),
    });
    if (r?.ok) return json(200, readSongs(await r.json()));
  } catch {
    /* sin internet o YouTube no contestó */
  }
  json(502, { error: 'El buscador no responde ahora' });
}

// Con el enlace de los servidores públicos, YouTube corta las descargas largas: se baja en pedazos con rangos.
const CHUNK = 1024 * 1024;
const range = (from: number) => ({ range: `bytes=${from}-${from + CHUNK - 1}` });

const totalOf = (r: Response): number => Number(/\/(\d+)$/.exec(r.headers.get('content-range') ?? '')?.[1]) || 0;
/** De dónde sale el audio: `part` baja un pedazo y `first` es el primero, ya abierto. */
interface Source {
  mime: string;
  size: number;
  title: string;
  first: Response;
  part: (from: number) => Promise<Response>;
}

const good = (r: Response | null): boolean => !!r && (r.status === 206 || r.status === 200) && !!r.body;

async function fromPublic(found: Found | null, signal: AbortSignal): Promise<Source | null> {
  if (!found) return null;
  const part = async (from: number): Promise<Response> => {
    const r = await fetch(found.format.url, { signal, redirect: 'follow', headers: range(from) });
    if (!good(r) || !isYoutubeMedia(r.url)) throw new Error(`http ${r.status}`);
    return r;
  };
  return { mime: found.format.mime, size: found.format.size, title: found.title, first: await part(0), part };
}

/** Sonora la pide entera, igual que cuando la reproduce: a pedazos, YouTube a veces entrega solo el primero. */
async function fromSonora(id: string, signal: AbortSignal): Promise<Source | null> {
  if (!backup) return null;
  const part = async (from: number): Promise<Response> => {
    const r = await backup!(`/api/stream/${id}`, { signal, headers: { range: `bytes=${from}-` } });
    if (!r || !good(r)) throw new Error(`http ${r?.status}`);
    return r;
  };
  const first = await part(0);
  const mime = first.headers.get('content-type') ?? '';
  if (mime !== 'audio/mp4' && mime !== 'audio/webm') throw new Error('no es audio');
  return { mime, size: 0, title: id, first, part };
}

/** Primero los servidores públicos, con paciencia corta; si no, Sonora; y si tampoco, lo que alcancen a contestar. */
async function open(id: string, signal: AbortSignal): Promise<Source | null> {
  const none = () => null;
  const found = findAudio(id).catch(none);
  const soon = backup ? Promise.race([found, new Promise<null>((ok) => setTimeout(ok, PATIENCE_MS, null))]) : found;
  const early = await soon;
  return (
    (await fromPublic(early, signal).catch(none)) ??
    (await fromSonora(id, signal).catch(none)) ??
    (early ? null : await fromPublic(await found, signal).catch(none))
  );
}

async function download(id: string, res: ServerResponse, json: (status: number, body: unknown) => void): Promise<void> {
  const ctl = new AbortController();
  res.on('close', () => ctl.abort()); // PULSO canceló o se cerró
  const src = await open(id, ctl.signal);
  if (!src) {
    json(502, { error: 'YouTube no dejó bajar el audio. Prueba con otro video, o más tarde, o carga el audio a mano.' });
    return;
  }
  const { first, part } = src;
  const total = totalOf(first) || src.size || Number(first.headers.get('content-length')) || 0;
  if (total > MAX_BYTES) {
    ctl.abort();
    json(413, { error: 'El audio es demasiado largo' });
    return;
  }
  res.writeHead(200, {
    'content-type': src.mime,
    ...(total ? { 'content-length': String(total) } : {}),
    'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(fileName(src.title, src.mime))}`,
    'x-raster-title': encodeURIComponent(src.title.slice(0, 120)),
    'cache-control': 'no-store',
  });
  let sent = 0;
  try {
    let r: Response | null = first;
    while (r) {
      for await (const chunk of r.body as unknown as AsyncIterable<Uint8Array>) {
        sent += chunk.length;
        if (sent > MAX_BYTES) throw new Error('demasiado grande');
        if (!res.write(chunk)) await new Promise((ok) => res.once('drain', ok));
      }
      // Si no vino entero, lo que falta.
      r = r.status === 206 && total && sent < total ? await part(sent) : null;
      if (r && totalOf(r) !== total) throw new Error('cambió el archivo'); // nunca se pegan dos distintos
    }
    res.end();
  } catch {
    ctl.abort();
    res.destroy();
  }
}
