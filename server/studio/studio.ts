// RASTER Estudio v0 (Etapa 8, D-049): imágenes subidas y artes. Todo queda en los datos de RASTER
// (.raster/estudio/): las imágenes como archivos (<id>.<ext>) y la lista en estudio.json.
//
// Seguridad: la imagen se reconoce por sus primeros bytes (solo PNG, JPEG, GIF y WebP; nada de
// SVG ni HTML), tiene tamaño máximo, el nombre del archivo lo pone el servidor y se sirve con su
// tipo verdadero y `nosniff`. Subir y cambiar solo lo puede el panel del operador (con su clave).

import { randomInt } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  cleanArt,
  cleanStudioName,
  MAX_ARTS,
  isVideo,
  MAX_ASSET_BYTES,
  MAX_ASSETS,
  MAX_VIDEO_BYTES,
  MIME_EXT,
  sniffAsset,
  STUDIO_ID,
  type StudioArt,
  type StudioAsset,
  type StudioMime,
  type StudioState,
} from '@raster/shared';

const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';

export class StudioStore {
  private assets: StudioAsset[] = [];
  private arts: StudioArt[] = [];
  /** Imágenes en memoria cuando no hay carpeta (pruebas). */
  private readonly mem = new Map<string, Buffer>();

  /** `dir`: carpeta de datos de RASTER (null = solo en memoria, para pruebas). */
  constructor(private readonly dir: string | null) {
    this.load();
  }

  private folder(): string | null {
    return this.dir ? join(this.dir, 'estudio') : null;
  }

  private load(): void {
    const f = this.folder();
    if (!f || !existsSync(join(f, 'estudio.json'))) return;
    try {
      const saved = JSON.parse(readFileSync(join(f, 'estudio.json'), 'utf8')) as Record<string, unknown>;
      const assets = Array.isArray(saved.assets) ? saved.assets : [];
      for (const a of assets.slice(0, MAX_ASSETS) as Record<string, unknown>[]) {
        const id = a?.id, mime = a?.mime as StudioMime;
        if (typeof id !== 'string' || !STUDIO_ID.test(id) || !(mime in MIME_EXT)) continue;
        if (!existsSync(join(f, `${id}.${MIME_EXT[mime]}`))) continue; // el archivo se perdió
        this.assets.push({ id, name: cleanStudioName(a.name, 'Imagen'), mime, bytes: Number(a.bytes) || 0 });
      }
      const arts = Array.isArray(saved.arts) ? saved.arts : [];
      for (const raw of arts.slice(0, MAX_ARTS)) {
        const art = cleanArt(raw);
        if (art && (art.asset === null || this.hasAsset(art.asset)) && !this.arts.some((x) => x.id === art.id)) this.arts.push(art);
      }
    } catch {
      /* archivo dañado: Estudio vacío (las imágenes siguen en la carpeta) */
    }
  }

  private save(): void {
    const f = this.folder();
    if (!f) return;
    mkdirSync(f, { recursive: true });
    writeFileSync(join(f, 'estudio.json'), JSON.stringify({ assets: this.assets, arts: this.arts }, null, 2));
  }

  private newId(taken: (id: string) => boolean): string {
    for (;;) {
      const id = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
      if (!taken(id)) return id;
    }
  }

  get(): StudioState {
    return structuredClone({ assets: this.assets, arts: this.arts });
  }

  hasAsset(id: string): boolean {
    return this.assets.some((a) => a.id === id);
  }

  hasArt(id: string): boolean {
    return this.arts.some((a) => a.id === id);
  }

  /** Guarda una imagen subida. Devuelve la imagen o el motivo (en español) por el que no se guardó. */
  addAsset(name: unknown, data: Uint8Array): StudioAsset | string {
    if (this.assets.length >= MAX_ASSETS) return `Ya hay ${MAX_ASSETS} imágenes: borra alguna antes`;
    if (!data.length) return 'El archivo está vacío';
    const mime = sniffAsset(data);
    if (!mime) return data.length > MAX_ASSET_BYTES && data[0] === 0x7b ? 'La animación pesa más de 3 MB' : 'Solo se aceptan imágenes PNG, JPG, GIF o WebP, videos MP4 o WebM, o animaciones Lottie (JSON)';
    if (isVideo(mime) ? data.length > MAX_VIDEO_BYTES : data.length > MAX_ASSET_BYTES)
      return isVideo(mime) ? 'El video pesa más de 40 MB: usa uno más corto' : 'La imagen pesa más de 3 MB: achícala antes de subirla';
    const id = this.newId((x) => this.hasAsset(x));
    const asset: StudioAsset = { id, name: cleanStudioName(name, 'Imagen'), mime, bytes: data.length };
    const f = this.folder();
    if (f) {
      mkdirSync(f, { recursive: true });
      writeFileSync(join(f, `${id}.${MIME_EXT[mime]}`), data);
    } else this.mem.set(id, Buffer.from(data));
    this.assets.push(asset);
    this.save();
    return asset;
  }

  /** La imagen para servirla (tipo y bytes), o null si no existe. */
  readAsset(id: string): { mime: StudioMime; data: Buffer } | null {
    const a = STUDIO_ID.test(id) ? this.assets.find((x) => x.id === id) : undefined;
    if (!a) return null;
    const f = this.folder();
    if (!f) {
      const data = this.mem.get(id);
      return data ? { mime: a.mime, data } : null;
    }
    const file = join(f, `${a.id}.${MIME_EXT[a.mime]}`);
    return existsSync(file) ? { mime: a.mime, data: readFileSync(file) } : null;
  }

  /** Crea o cambia un arte. false si no es válido o su imagen no existe. */
  saveArt(raw: unknown): boolean {
    const art = cleanArt(raw);
    if (!art || (art.asset !== null && !this.hasAsset(art.asset))) return false;
    const i = this.arts.findIndex((a) => a.id === art.id);
    if (i >= 0) this.arts[i] = art;
    else if (this.arts.length >= MAX_ARTS) return false;
    else this.arts.push(art);
    this.save();
    return true;
  }

  /**
   * Un arte que llega en un archivo .raster (D-063): su imagen, video o animación (si trae) y el
   * arte, con ids nuevos de este equipo. Se revisa igual que lo que sube el panel. El horario
   * ("sale a las") no se copia: es de otro lugar. Devuelve el arte o el motivo en español.
   */
  importArt(raw: unknown, file: Uint8Array | null): StudioArt | string {
    if (!raw || typeof raw !== 'object') return 'El archivo no trae un arte que sirva.';
    if (this.arts.length >= MAX_ARTS) return `Ya hay ${MAX_ARTS} artes: borra alguno antes`;
    let asset: StudioAsset | null = null;
    const r = raw as Record<string, unknown>;
    if (file) {
      const added = this.addAsset(r.name, file);
      if (typeof added === 'string') return added;
      asset = added;
    }
    const art = cleanArt({ ...r, id: this.newId((x) => this.hasArt(x)), asset: asset?.id ?? null, desde: null, hasta: null });
    if (!art) {
      if (asset) this.deleteAsset(asset.id);
      return 'El archivo no trae un arte que sirva.';
    }
    this.arts.push(art);
    this.save();
    return art;
  }

  deleteArt(id: unknown): boolean {
    const n = this.arts.length;
    this.arts = this.arts.filter((a) => a.id !== id);
    if (this.arts.length === n) return false;
    this.save();
    return true;
  }

  /** Borra la imagen y los artes que la usan. */
  deleteAsset(id: unknown): boolean {
    const a = this.assets.find((x) => x.id === id);
    if (!a) return false;
    this.assets = this.assets.filter((x) => x !== a);
    this.arts = this.arts.filter((x) => x.asset !== a.id);
    const f = this.folder();
    if (f) rmSync(join(f, `${a.id}.${MIME_EXT[a.mime]}`), { force: true });
    else this.mem.delete(a.id);
    this.save();
    return true;
  }
}

/**
 * Qué parte del archivo pide el navegador (encabezado Range: "bytes=0-99", "bytes=100-",
 * "bytes=-50"). null = el archivo entero; 'fuera' = pidió algo que no está (416).
 */
export function byteRange(header: string | undefined, total: number): { start: number; end: number } | 'fuera' | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header ?? '');
  if (!m || (!m[1] && !m[2])) return null;
  const start = Math.max(0, m[1] ? Number(m[1]) : total - Number(m[2]));
  const end = Math.min(total - 1, m[1] && m[2] ? Number(m[2]) : total - 1);
  return start > end ? 'fuera' : { start, end };
}
