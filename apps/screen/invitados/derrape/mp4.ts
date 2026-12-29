// DAKART: arma un archivo MP4 con lo que entregan los codificadores del navegador (D-194). Todo va en memoria, con el
// índice al principio, para que el video empiece a verse de una en un celular o en una red social. Sin dependencias.

/** Un pedazo ya codificado: un cuadro de video o un paquete de sonido. */
export interface Piece { data: Uint8Array; key: boolean }
export interface VideoTrack { kind: 'avc1' | 'vp09'; width: number; height: number; fps: number; /** `avcC` en H.264. */ setup: Uint8Array; pieces: Piece[] }
export interface AudioTrack { kind: 'mp4a' | 'Opus'; rate: number; /** Muestras por paquete. */ span: number; /** `AudioSpecificConfig` en AAC. */ setup: Uint8Array; pieces: Piece[] }

type Part = Uint8Array | number[] | string;
const u16 = (v: number): number[] => [(v >> 8) & 255, v & 255];
const u32 = (v: number): number[] => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
function join(parts: readonly Part[]): Uint8Array {
  const all = parts.map((p) => (typeof p === 'string' ? Uint8Array.from(p, (c) => c.charCodeAt(0)) : p instanceof Uint8Array ? p : Uint8Array.from(p)));
  const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of all) { out.set(p, at); at += p.length; }
  return out;
}
const box = (name: string, ...parts: Part[]): Uint8Array => { const body = join(parts); return join([u32(body.length + 8), name, body]); };
/** Una caja con versión y banderas. */
const full = (name: string, flags: number, ...parts: Part[]): Uint8Array => box(name, u32(flags), ...parts);
const zeros = (n: number): number[] => Array.from({ length: n }, () => 0);
const MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32);
/** Milésimas: en eso va el reloj del archivo completo. */
const SCALE = 1000;

interface Laid { /** Cuántos pedazos lleva cada tanda y dónde empieza, contando desde el principio de los datos. */ runs: { count: number; at: number }[] }
/** Una caja `esds`: cuenta qué AAC es. */
function esds(setup: Uint8Array): Uint8Array {
  const tag = (id: number, ...parts: Part[]): Uint8Array => { const b = join(parts); return join([[id, 0x80, 0x80, 0x80, b.length], b]); };
  return full('esds', 0, tag(3, [0, 1, 0], tag(4, [0x40, 0x15, 0, 0, 0], u32(192_000), u32(192_000), tag(5, setup)), tag(6, [2])));
}
function videoEntry(v: VideoTrack): Uint8Array {
  // En VP9 no hay ficha del codificador: perfil 0, nivel 4, ocho bits, color de televisión.
  const info = v.kind === 'avc1' ? box('avcC', v.setup) : full('vpcC', 0x01000000, [0, 40, 0x82, 1, 1, 1, 0, 0]);
  return box(v.kind, zeros(6), u16(1), zeros(16), u16(v.width), u16(v.height), u32(0x480000), u32(0x480000), zeros(4), u16(1), zeros(32), u16(24), [255, 255], info);
}
function audioEntry(a: AudioTrack): Uint8Array {
  const info = a.kind === 'mp4a' ? esds(a.setup) : box('dOps', [0, 2], u16(312), u32(a.rate), [0, 0, 0]);
  return box(a.kind, zeros(6), u16(1), zeros(8), u16(2), u16(16), zeros(4), u16(a.rate), u16(0), info);
}
/** La pista. `scale`: en qué unidad va su reloj; `span`: cuánto dura cada pedazo en esa unidad. */
function track(id: number, pieces: readonly Piece[], laid: Laid, base: number, scale: number, span: number, media: Uint8Array, entry: Uint8Array, size: [number, number] | null): Uint8Array {
  const long = pieces.length * span, seconds = Math.round((long / scale) * SCALE), runs: number[][] = [];
  laid.runs.forEach((q, n) => { if (!n || laid.runs[n - 1]!.count !== q.count) runs.push([n + 1, q.count, 1]); });
  const keys = pieces.flatMap((p, n) => (p.key ? [n + 1] : []));
  const table = box('stbl', full('stsd', 0, u32(1), entry), full('stts', 0, u32(1), u32(pieces.length), u32(span)),
    ...(size && keys.length < pieces.length ? [full('stss', 0, u32(keys.length), keys.flatMap(u32))] : []),
    full('stsc', 0, u32(runs.length), runs.flatMap((r) => r.flatMap(u32))),
    full('stsz', 0, u32(0), u32(pieces.length), pieces.flatMap((p) => u32(p.data.length))),
    full('stco', 0, u32(laid.runs.length), laid.runs.flatMap((r) => u32(base + r.at))));
  return box('trak',
    full('tkhd', 3, u32(0), u32(0), u32(id), u32(0), u32(seconds), zeros(8), u16(0), u16(0), u16(size ? 0 : 0x100), u16(0), MATRIX, u32((size?.[0] ?? 0) * 65536), u32((size?.[1] ?? 0) * 65536)),
    box('mdia', full('mdhd', 0, u32(0), u32(0), u32(scale), u32(long), u16(0x55c4), u16(0)), full('hdlr', 0, u32(0), size ? 'vide' : 'soun', zeros(12), 'DAKART\0'),
      box('minf', media, box('dinf', full('dref', 0, u32(1), full('url ', 1))), table)));
}

/** El archivo completo. El video y el sonido van intercalados cada medio segundo. */
export function mp4(v: VideoTrack, a: AudioTrack | null): Blob {
  const each = Math.max(1, Math.round(v.fps / 2)), body: Uint8Array[] = [], lv: Laid = { runs: [] }, la: Laid = { runs: [] };
  let at = 0, heard = 0;
  const lay = (to: Laid, list: readonly Piece[]): void => { if (!list.length) return; to.runs.push({ count: list.length, at }); for (const p of list) { body.push(p.data); at += p.data.length; } };
  for (let n = 0; n < v.pieces.length; n += each) {
    lay(lv, v.pieces.slice(n, n + each));
    if (!a) continue;
    const last = n + each >= v.pieces.length, upTo = last ? a.pieces.length : Math.min(a.pieces.length, Math.ceil(((n + each) / v.fps) * a.rate / a.span));
    lay(la, a.pieces.slice(heard, upTo));
    heard = upTo;
  }
  const long = Math.round((v.pieces.length / v.fps) * SCALE), brand = box('ftyp', 'isom', u32(512), 'isom', 'iso2', ...(v.kind === 'avc1' ? ['avc1'] : []), 'mp41');
  const index = (base: number): Uint8Array => box('moov',
    full('mvhd', 0, u32(0), u32(0), u32(SCALE), u32(long), u32(0x10000), u16(0x100), zeros(10), MATRIX, zeros(24), u32(a ? 3 : 2)),
    track(1, v.pieces, lv, base, v.fps * 512, 512, full('vmhd', 1, zeros(8)), videoEntry(v), [v.width, v.height]),
    ...(a ? [track(2, a.pieces, la, base, a.rate, a.span, full('smhd', 0, zeros(4)), audioEntry(a), null)] : []));
  // El tamaño del índice no depende de los números que lleva: se arma una vez para medirlo y otra con los lugares de verdad.
  const base = brand.length + index(0).length + 8;
  return new Blob([brand, index(base), Uint8Array.from(u32(at + 8)), Uint8Array.from('mdat', (c) => c.charCodeAt(0)), ...body] as BlobPart[], { type: 'video/mp4' });
}
