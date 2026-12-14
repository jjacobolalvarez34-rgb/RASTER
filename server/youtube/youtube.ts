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
// Seguridad: solo recibe un id de video (11 letras); nunca una dirección. Solo baja de
// *.googlevideo.com, con tope de tamaño y una descarga a la vez.

import type { IncomingMessage, ServerResponse } from 'node:http';

export const YOUTUBE_ON = process.env.RASTER_YOUTUBE !== 'no';

/** Servidores de respaldo; se suma la lista viva de api.invidious.io. */
const INSTANCES = ['https://yt.chocolatemoo53.com', 'https://inv.nadeko.net', 'https://invidious.nerdvpn.de', 'https://yewtu.be'];
const MAX_BYTES = 60 * 1024 * 1024;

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

/** Busca el audio del video en los servidores de Invidious, el último que anduvo primero. */
async function findAudio(id: string): Promise<{ format: AudioFormat; title: string } | null> {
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
  if (url.pathname !== '/youtube/audio') {
    json(404, { error: 'No existe' });
    return true;
  }
  if (!YOUTUBE_ON) {
    json(403, { error: 'El convertidor está apagado' });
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

async function download(id: string, res: ServerResponse, json: (status: number, body: unknown) => void): Promise<void> {
  const found = await findAudio(id).catch(() => null);
  if (!found) {
    json(502, { error: 'Ningún servidor de YouTube respondió. Prueba más tarde o carga el audio a mano.' });
    return;
  }
  const ctl = new AbortController();
  res.on('close', () => ctl.abort()); // PULSO canceló o se cerró
  // YouTube corta las descargas largas de un tirón: se baja en pedazos con rangos.
  const CHUNK = 1024 * 1024;
  const part = async (from: number): Promise<Response> => {
    const r = await fetch(found.format.url, { signal: ctl.signal, redirect: 'follow', headers: { range: `bytes=${from}-${from + CHUNK - 1}` } });
    if (!(r.status === 206 || r.status === 200) || !r.body || !isYoutubeMedia(r.url)) throw new Error(`http ${r.status}`);
    return r;
  };
  let first: Response;
  try {
    first = await part(0);
  } catch {
    json(502, { error: 'YouTube no dejó bajar el audio de ese video. Prueba con otro.' });
    return;
  }
  const total = Number(/\/(\d+)$/.exec(first.headers.get('content-range') ?? '')?.[1]) || found.format.size || Number(first.headers.get('content-length')) || 0;
  if (total > MAX_BYTES) {
    ctl.abort();
    json(413, { error: 'El audio es demasiado largo' });
    return;
  }
  res.writeHead(200, {
    'content-type': found.format.mime,
    ...(total ? { 'content-length': String(total) } : {}),
    'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(fileName(found.title, found.format.mime))}`,
    'x-raster-title': encodeURIComponent(found.title.slice(0, 120)),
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
      // 200 = vino entero; si no, el pedazo siguiente hasta completar.
      r = r.status === 206 && total && sent < total ? await part(sent) : null;
    }
    res.end();
  } catch {
    ctl.abort();
    res.destroy();
  }
}
