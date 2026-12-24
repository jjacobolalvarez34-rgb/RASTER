// Los tiempos de una letra, marcados a mano mientras suena la canción (D-117). Lo que sale es LRC, lo mismo que lee PULSO.

import { parseLrc } from './pulso.ts';

/** Lo que tarda la gente en tocar el botón después de oír la palabra. */
const REACTION = 0.12;
export const MAX_LINES = 400;

/** Los versos de una letra pegada tal cual: sin marcas de tiempo, sin renglones vacíos y sin títulos como "[Coro]". */
export function plainLines(text: string): string[] {
  const timed = parseLrc(text);
  if (timed.length) return timed.map((l) => l.text);
  return text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/** El tiempo de un verso cuando se toca el botón: un poco antes del toque y siempre después del verso anterior. */
export function markAt(now: number, prev: number | null, rate = 1): number {
  const t = Math.max(0, now - REACTION * rate);
  return Math.round((prev === null ? t : Math.max(prev + 0.1, t)) * 100) / 100;
}

export function stamp(t: number): string {
  const c = Math.max(0, Math.round(t * 100));
  const two = (n: number) => String(n).padStart(2, '0');
  return `[${two(Math.floor(c / 6000))}:${two(Math.floor(c / 100) % 60)}.${two(c % 100)}]`;
}

/** La letra con sus tiempos, o '' si falta marcar algún verso. */
export function toLrc(lines: string[], times: (number | null)[]): string {
  if (!lines.length || lines.some((_, i) => times[i] == null)) return '';
  return lines.map((l, i) => stamp(times[i]!) + l).join('\n');
}

/** "Artista - Canción (Official Video).mp3": lo más común al guardar una canción. */
export function guessSong(fileName: string): { title: string; artist: string } {
  const base = fileName
    .replace(/\.[^.]+$/, '')
    .replace(/_+/g, ' ')
    .replace(/\s*[([][^)\]]*(official|oficial|lyrics?|letra|audio|video)[^)\]]*[)\]]/gi, '')
    .trim();
  const m = /^(.+?)\s+[-–—]\s+(.+)$/.exec(base);
  return m ? { artist: m[1]!.trim().slice(0, 60), title: m[2]!.trim().slice(0, 60) } : { artist: '', title: base.slice(0, 60) };
}

const TYPES: Record<string, string> = { mp3: 'audio/mpeg', m4a: 'audio/mp4', mp4: 'audio/mp4', ogg: 'audio/ogg', oga: 'audio/ogg', webm: 'audio/webm' };
/** El tipo de audio por la terminación del archivo; null si no es un audio de los que se aceptan. */
export const audioType = (fileName: string): string | null => TYPES[(/\.(\w+)$/.exec(fileName)?.[1] ?? '').toLowerCase()] ?? null;
