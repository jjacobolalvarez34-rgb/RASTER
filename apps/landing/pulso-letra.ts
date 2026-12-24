// "Buscar letra" (D-120): la misma búsqueda del juego, en LRCLIB, un servicio abierto y sin clave.
// Solo sale el nombre de la canción y el artista, y solo cuando la persona toca el botón.

const API = 'https://lrclib.net/api/search';

export interface FoundLyrics {
  text: string;
  /** Ya trae los tiempos: no hay que marcarlos. */
  timed: boolean;
  title: string;
  artist: string;
  duration: number;
}

/** De lo que contesta LRCLIB: primero las que traen tiempos y, entre ellas, la de duración más parecida. */
export function pickLyrics(raw: unknown, duration = 0): FoundLyrics[] {
  if (!Array.isArray(raw)) return [];
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const found: FoundLyrics[] = [];
  for (const r of raw as Record<string, unknown>[]) {
    if (!r || typeof r !== 'object') continue;
    const synced = str(r.syncedLyrics).trim();
    const text = (synced || str(r.plainLyrics).trim()).slice(0, 20_000);
    if (!text || found.some((f) => f.text === text)) continue;
    found.push({ text, timed: !!synced, title: str(r.trackName).slice(0, 80), artist: str(r.artistName).slice(0, 80), duration: Number(r.duration) || 0 });
  }
  const off = (f: FoundLyrics) => (duration > 0 ? Math.abs(f.duration - duration) : 0);
  return found.sort((a, b) => Number(b.timed) - Number(a.timed) || off(a) - off(b)).slice(0, 10);
}

export async function searchLyrics(title: string, artist: string, duration = 0, fetchImpl: typeof fetch = fetch): Promise<FoundLyrics[]> {
  const q = new URLSearchParams({ track_name: title });
  if (artist) q.set('artist_name', artist);
  const res = await fetchImpl(`${API}?${q}`, { signal: AbortSignal.timeout(12_000), credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!res.ok) throw new Error(`letra ${res.status}`);
  return pickLyrics(await res.json(), duration);
}
