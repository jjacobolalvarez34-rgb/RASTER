// Archivo .raster (D-063): una creación de RASTER entera en un solo archivo, para guardarla,
// pasarla por USB o por mensaje y abrirla en otro RASTER, con o sin internet. También es lo que
// se sube a la comunidad.
//
// Lleva solo datos, nunca código (D-035): un manifiesto JSON y los archivos que usa (la imagen, el
// video o la animación de un arte). Quien lo abre revisa todo otra vez: el tipo real de cada
// archivo por sus primeros bytes (como al subirlo al Estudio) y los datos con las mismas reglas de
// siempre (cleanArt, importVenue).
//
// Forma, en bytes:
//   "RASTERPK" (8) · versión (1) · largo del manifiesto (4, little endian) · manifiesto (UTF-8)
//   · los archivos uno detrás del otro, en el orden y con el largo que dice el manifiesto.

import { utf8Decode } from './gltf.ts';

export type PackKind = 'arte' | 'lugar';
export const PACK_KINDS: readonly PackKind[] = ['arte', 'lugar'];
export const PACK_KIND_NAME: Record<PackKind, string> = { arte: 'Arte del Estudio', lugar: 'Lugar (calibración)' };

export const PACK_EXT = '.raster';
export const PACK_MIME = 'application/x-raster';
export const PACK_VERSION = 1;
/** Un video del Estudio (40 MB) y lo demás, con margen. */
export const PACK_MAX_BYTES = 45 * 1024 * 1024;
const MANIFEST_MAX = 2 * 1024 * 1024;
const MAX_FILES = 4;
const MAGIC = [0x52, 0x41, 0x53, 0x54, 0x45, 0x52, 0x50, 0x4b]; // RASTERPK

export interface Pack {
  kind: PackKind;
  /** Nombre de la creación (lo que se ve al abrirla). */
  name: string;
  /** Quién la hizo (opcional). */
  author: string;
  /** Cuándo se armó el archivo (ISO). */
  created: string;
  /** Los datos propios del tipo: el arte (StudioArt) o el lugar (VenueData). */
  data: unknown;
  /** Archivos que usa (un arte: su imagen, video o animación). */
  files: Uint8Array[];
}

/** Texto a UTF-8 sin TextEncoder (el paquete compartido no trae los tipos del navegador ni de Node). */
export function utf8Encode(s: string): Uint8Array {
  const out: number[] = [];
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return Uint8Array.from(out);
}

const cleanText = (v: unknown, max: number): string =>
  // eslint-disable-next-line no-control-regex
  typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max).trim() : '';

/** Nombre de archivo para guardar: "Mi logo.raster" (sin caracteres que Windows no acepta). */
export function packFileName(name: string): string {
  // eslint-disable-next-line no-control-regex
  const base = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').trim().slice(0, 60) || 'raster';
  return base + PACK_EXT;
}

/** Arma el archivo. */
export function encodePack(p: Pack): Uint8Array {
  const manifest = utf8Encode(
    JSON.stringify({
      formato: 'raster',
      version: PACK_VERSION,
      tipo: p.kind,
      nombre: cleanText(p.name, 60),
      autor: cleanText(p.author, 40),
      creado: p.created,
      datos: p.data,
      archivos: p.files.map((f) => f.length),
    }),
  );
  const total = 13 + manifest.length + p.files.reduce((n, f) => n + f.length, 0);
  const out = new Uint8Array(total);
  out.set(MAGIC, 0);
  out[8] = PACK_VERSION;
  const n = manifest.length;
  out[9] = n & 255;
  out[10] = (n >>> 8) & 255;
  out[11] = (n >>> 16) & 255;
  out[12] = (n >>> 24) & 255;
  out.set(manifest, 13);
  let at = 13 + n;
  for (const f of p.files) {
    out.set(f, at);
    at += f.length;
  }
  return out;
}

/** Lee el archivo. Devuelve el paquete o, si no sirve, el motivo en palabras de la gente. */
export function decodePack(b: Uint8Array): Pack | string {
  const notRaster = 'Este archivo no es de RASTER (o está dañado).';
  if (b.length < 13 || !MAGIC.every((x, i) => b[i] === x)) return notRaster;
  if (b.length > PACK_MAX_BYTES) return 'El archivo pesa más de 45 MB.';
  if (b[8] !== PACK_VERSION) return 'Este archivo es de una versión más nueva de RASTER: actualiza RASTER para abrirlo.';
  const n = b[9]! | (b[10]! << 8) | (b[11]! << 16) | (b[12]! * 0x1000000);
  if (n <= 0 || n > MANIFEST_MAX || 13 + n > b.length) return notRaster;
  let m: Record<string, unknown>;
  try {
    m = JSON.parse(utf8Decode(b.subarray(13, 13 + n))) as Record<string, unknown>;
  } catch {
    return notRaster;
  }
  if (!m || m.formato !== 'raster' || !PACK_KINDS.includes(m.tipo as PackKind)) return notRaster;
  const sizes = m.archivos;
  if (!Array.isArray(sizes) || sizes.length > MAX_FILES || !sizes.every((s) => Number.isInteger(s) && s >= 0)) return notRaster;
  const files: Uint8Array[] = [];
  let at = 13 + n;
  for (const s of sizes as number[]) {
    if (at + s > b.length) return 'El archivo está incompleto (se cortó al bajarlo o al copiarlo).';
    files.push(b.slice(at, at + s));
    at += s;
  }
  if (at !== b.length) return notRaster;
  const created = typeof m.creado === 'string' && !Number.isNaN(Date.parse(m.creado)) ? m.creado : '';
  return { kind: m.tipo as PackKind, name: cleanText(m.nombre, 60) || 'Sin nombre', author: cleanText(m.autor, 40), created, data: m.datos ?? null, files };
}
