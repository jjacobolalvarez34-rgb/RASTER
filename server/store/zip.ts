// .zip mínimo para la tienda de juegos (D-032): leer los paquetes que se bajan y armarlos al
// publicar. Sin dependencias: Node trae zlib (deflate). Solo lo que hace falta para juegos web:
// archivos guardados o comprimidos con deflate, sin cifrado y sin zip64.

import { deflateRawSync, inflateRawSync } from 'node:zlib';

export interface ZipFile {
  /** Ruta dentro del paquete, con "/" (ej. "assets/juego.js"). */
  name: string;
  data: Buffer;
}

/** Límites al leer: un paquete roto o malicioso no llena el disco. */
export const ZIP_MAX_FILES = 5000;
export const ZIP_MAX_BYTES = 600 * 1024 * 1024;

let table: Uint32Array | null = null;
export function crc32(buf: Buffer): number {
  if (!table) {
    table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * ¿Es una ruta segura dentro de la carpeta del juego? Sin "..", sin rutas absolutas ni de unidad,
 * sin barras invertidas raras. Devuelve la ruta limpia o null.
 */
export function safeZipPath(name: string): string | null {
  const clean = name.replace(/\\/g, '/').replace(/^\.\/+/, '');
  if (!clean || clean.startsWith('/') || /^[a-zA-Z]:/.test(clean) || clean.includes('\0')) return null;
  const parts = clean.split('/').filter((p) => p !== '' && p !== '.');
  if (parts.some((p) => p === '..')) return null;
  return parts.join('/');
}

/** Lee todos los archivos de un .zip. Lanza un error legible si algo no está bien. */
export function readZip(buf: Buffer): ZipFile[] {
  // Fin del directorio central: firma 0x06054b50, buscándola desde el final (hay un comentario opcional).
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('no es un archivo .zip');
  const count = buf.readUInt16LE(eocd + 10);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  if (count === 0xffff || cdOffset === 0xffffffff) throw new Error('paquete demasiado grande (zip64 no se usa)');
  if (count > ZIP_MAX_FILES) throw new Error(`demasiados archivos (máximo ${ZIP_MAX_FILES})`);
  const files: ZipFile[] = [];
  let total = 0;
  let p = cdOffset;
  for (let n = 0; n < count; n++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new Error('paquete dañado (directorio)');
    const flags = buf.readUInt16LE(p + 8);
    const method = buf.readUInt16LE(p + 10);
    const crc = buf.readUInt32LE(p + 16);
    const compSize = buf.readUInt32LE(p + 20);
    const size = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const rawName = buf.subarray(p + 46, p + 46 + nameLen).toString('utf8');
    p += 46 + nameLen + extraLen + commentLen;
    if (rawName.endsWith('/')) continue; // carpeta
    if (flags & 1) throw new Error('paquete cifrado');
    const name = safeZipPath(rawName);
    if (!name) throw new Error(`ruta no permitida en el paquete: ${rawName}`);
    total += size;
    if (total > ZIP_MAX_BYTES) throw new Error('paquete demasiado grande');
    if (local + 30 > buf.length || buf.readUInt32LE(local) !== 0x04034b50) throw new Error('paquete dañado (archivo)');
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + compSize);
    let data: Buffer;
    if (method === 0) data = Buffer.from(raw);
    else if (method === 8) data = inflateRawSync(raw, { maxOutputLength: Math.max(size, 1) });
    else throw new Error(`compresión no soportada (${method})`);
    if (data.length !== size || crc32(data) !== crc) throw new Error(`archivo dañado en el paquete: ${name}`);
    files.push({ name, data });
  }
  return files;
}

/** Arma un .zip (deflate; guarda tal cual lo que no se achica). */
export function writeZip(files: ZipFile[]): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, 'utf8');
    const crc = crc32(f.data);
    const deflated = deflateRawSync(f.data, { level: 9 });
    const store = deflated.length >= f.data.length;
    const body = store ? f.data : deflated;
    const method = store ? 0 : 8;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // nombres en UTF-8
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(0x00210000, 10); // fecha fija: el mismo juego da el mismo paquete
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(f.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, body);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(0x00210000, 12);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(f.data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);
    offset += 30 + name.length + body.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}
