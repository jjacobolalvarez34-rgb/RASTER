// La música de un nivel de PULSO en la nube (D-114): solo la suben cuentas autorizadas y con el permiso anotado.
// Quien manda es la base (migración 20261224_pulso_musica.sql); lo de aquí es para decirlo antes de mandar.
// En el archivo `.pulso` va en base64; en el depósito privado "pulso-musica", como el audio que es.

import { headers, signPaths } from './nube.ts';

export interface Song {
  type: string;
  name: string;
  /** El audio en base64, como viene en el `.pulso`. */
  data: string;
  bytes: number;
}

const BUCKET = 'pulso-musica';
/** Igual al tope del depósito. */
export const MAX_SONG = 15 * 1024 * 1024;
const EXT: Record<string, string> = { 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/webm': 'webm' };
const PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(mp3|m4a|ogg|webm)$/;

export const songSize = (bytes: number) => `${(bytes / 1048576).toLocaleString('es', { maximumFractionDigits: 1 })} MB`;
export const songPath = (v: unknown): string | null => (typeof v === 'string' && PATH.test(v) ? v : null);

/** La música que trae un archivo, o null si no es un audio de los que se aceptan. */
export function cleanSong(raw: unknown): Song | null {
  if (!raw || typeof raw !== 'object') return null;
  const { tipo, nombre, datos } = raw as Record<string, unknown>;
  if (typeof tipo !== 'string' || !(tipo in EXT) || typeof datos !== 'string' || datos.length < 64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(datos)) return null;
  const bytes = Math.floor((datos.replace(/=+$/, '').length * 3) / 4);
  if (bytes > MAX_SONG) return null;
  // eslint-disable-next-line no-control-regex -- quitar caracteres de control es justo lo que se busca
  const name = String(nombre ?? '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').slice(0, 90) || 'cancion';
  return { type: tipo, name, data: datos, bytes };
}

export function toBytes(data: string): Uint8Array<ArrayBuffer> {
  const s = atob(data);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 32_768) s += String.fromCharCode(...bytes.subarray(i, i + 32_768));
  return btoa(s);
}

const at = (url: string) => url.replace(/\/+$/, '');

/** ¿Esta cuenta puede subir música? Si no se sabe, no. */
export async function canShareMusic(url: string, key: string, token: string, http: typeof fetch = fetch): Promise<boolean> {
  const res = await http(`${at(url)}/rest/v1/rpc/puede_subir_musica`, { method: 'POST', headers: { ...headers(key, token), 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null);
  return !!res?.ok && (await res.json().catch(() => false)) === true;
}

export async function uploadSong(url: string, key: string, token: string, uid: string, song: Song, http: typeof fetch = fetch): Promise<{ path: string } | { error: string }> {
  const path = `${uid}/${crypto.randomUUID()}.${EXT[song.type]}`;
  const res = await http(`${at(url)}/storage/v1/object/${BUCKET}/${path}`, { method: 'POST', headers: { ...headers(key, token), 'Content-Type': song.type }, body: new Blob([toBytes(song.data)], { type: song.type }) }).catch(() => null);
  if (!res) return { error: 'Se cortó la conexión subiendo la música. Prueba otra vez.' };
  if (res.ok) return { path };
  const j = (await res.json().catch(() => ({}))) as { message?: string };
  return { error: /row-level security/.test(j.message ?? '') ? 'Tu cuenta no está autorizada para subir música.' : 'No se pudo subir la música. Prueba otra vez.' };
}

export async function deleteSong(url: string, key: string, token: string, path: string, http: typeof fetch = fetch): Promise<void> {
  await http(`${at(url)}/storage/v1/object/${BUCKET}/${path}`, { method: 'DELETE', headers: headers(key, token) }).catch(() => null);
}

/** Baja la música de un nivel (publicado, o en revisión con el token de un moderador), lista para meterla en su `.pulso`. */
export async function fetchSong(url: string, key: string, path: string, name: string, http: typeof fetch = fetch, token = key): Promise<Song | null> {
  const signed = (await signPaths(at(url), key, [path], http, BUCKET, token)).get(path);
  const res = signed ? await http(signed).catch(() => null) : null;
  if (!res?.ok) return null;
  const type = Object.keys(EXT).find((k) => path.endsWith(`.${EXT[k]}`))!;
  const bytes = new Uint8Array(await res.arrayBuffer());
  return cleanSong({ tipo: type, nombre: name, datos: toBase64(bytes) });
}
