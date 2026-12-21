// La comunidad de RASTER (D-063): la gente publica sus artes como archivos .raster y otros los
// traen a su RASTER. Habla directo con Supabase, como la cuenta (D-027): la tabla community_items
// y el depósito privado "comunidad". Las reglas de la base deciden quién ve y quién publica
// (supabase/migrations/20261214_comunidad.sql); aquí solo se arma y se muestra.

import { decodePack, sniffImage } from '@raster/shared';
import { AuthError, type Auth } from './auth.ts';

export type CommunityMedia = 'imagen' | 'video' | 'animacion' | 'cartel';
export type CommunityLicense = 'cc-by' | 'cc0' | 'raster';
export type CommunityStatus = 'revision' | 'publicado' | 'rechazado';

export const MEDIA_NAME: Record<CommunityMedia, string> = { imagen: 'Imagen', video: 'Video', animacion: 'Animación', cartel: 'Cartel' };
export const LICENSE_NAME: Record<CommunityLicense, string> = {
  'cc-by': 'Libre, citando al autor (CC BY)',
  cc0: 'Libre, sin condiciones (CC0)',
  raster: 'Solo para usar en RASTER',
};
export const STATUS_NAME: Record<CommunityStatus, string> = { revision: 'En revisión', publicado: 'Publicado', rechazado: 'No aprobado' };

export interface CommunityItem {
  id: string;
  owner: string;
  title: string;
  description: string;
  author: string;
  media: CommunityMedia;
  license: CommunityLicense;
  filePath: string;
  previewPath: string | null;
  bytes: number;
  status: CommunityStatus;
  reviewNote: string;
  downloads: number;
  createdAt: string;
}

export interface Publication {
  title: string;
  description: string;
  author: string;
  media: CommunityMedia;
  license: CommunityLicense;
  /** El archivo .raster. */
  pack: Uint8Array;
  /** Vista previa en JPEG (opcional). */
  preview: Blob | null;
}

export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 280;
export const AUTHOR_MAX = 40;
const BUCKET = 'comunidad';
const COLUMNS = 'id,owner,title,description,author,media,license,file_path,preview_path,bytes,status,review_note,downloads,created_at';

const one = (s: string, max: number) => s.replace(/\s+/g, ' ').trim().slice(0, max).trim();

function toItem(r: Record<string, unknown>): CommunityItem | null {
  if (typeof r.id !== 'string' || typeof r.file_path !== 'string') return null;
  return {
    id: r.id,
    owner: String(r.owner ?? ''),
    title: String(r.title ?? ''),
    description: String(r.description ?? ''),
    author: String(r.author ?? ''),
    media: (['imagen', 'video', 'animacion', 'cartel'].includes(String(r.media)) ? r.media : 'imagen') as CommunityMedia,
    license: (['cc-by', 'cc0', 'raster'].includes(String(r.license)) ? r.license : 'raster') as CommunityLicense,
    filePath: r.file_path,
    previewPath: typeof r.preview_path === 'string' ? r.preview_path : null,
    bytes: Number(r.bytes) || 0,
    status: (['revision', 'publicado', 'rechazado'].includes(String(r.status)) ? r.status : 'revision') as CommunityStatus,
    reviewNote: String(r.review_note ?? ''),
    downloads: Number(r.downloads) || 0,
    createdAt: String(r.created_at ?? ''),
  };
}

/** Una entrada de Paredes o Preguntas (D-090), para leerla en la pared (D-102). */
export type PostKind = 'pared' | 'pregunta';
export interface CommunityPost {
  id: string;
  kind: PostKind;
  title: string;
  author: string;
  body: string;
  /** Rutas de las fotos en el depósito (solo Paredes, hasta 4). */
  photos: string[];
  game: string;
  comments: number;
  publishedAt: string;
}

const POST_COLUMNS = 'id,kind,author,title,body,photos,game,comments,published_at';
const POST_ID = /^[0-9a-f-]{36}$/i;
const PHOTO_PATH = /^[0-9a-f-]{36}\/paredes\/[\w.-]{1,80}\.jpg$/i;

/** Limpia las entradas que llegan de la base: lo raro se salta y los textos se cortan. */
export function parsePosts(v: unknown): CommunityPost[] {
  if (!Array.isArray(v)) return [];
  const out: CommunityPost[] = [];
  for (const r of v as Record<string, unknown>[]) {
    if (!r || typeof r.id !== 'string' || !POST_ID.test(r.id) || (r.kind !== 'pared' && r.kind !== 'pregunta') || typeof r.title !== 'string') continue;
    out.push({
      id: r.id,
      kind: r.kind,
      title: one(r.title, 80),
      author: one(String(r.author ?? ''), AUTHOR_MAX),
      body: String(r.body ?? '').slice(0, 1000),
      photos: Array.isArray(r.photos) ? r.photos.filter((p): p is string => typeof p === 'string' && PHOTO_PATH.test(p)).slice(0, 4) : [],
      game: one(String(r.game ?? ''), 40),
      comments: Math.max(0, Number(r.comments) || 0),
      publishedAt: String(r.published_at ?? ''),
    });
  }
  return out;
}

const rows = (v: unknown): CommunityItem[] => (Array.isArray(v) ? v.map((r) => toItem(r as Record<string, unknown>)).filter((x): x is CommunityItem => !!x) : []);

const uuid = (): string =>
  typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

export class CommunityCloud {
  constructor(private readonly auth: Auth) {}

  /** Lo publicado, lo más nuevo primero (también sin cuenta). `media` filtra por tipo; `q` busca en título y autor. */
  async list(opts: { media?: CommunityMedia | null; q?: string } = {}): Promise<CommunityItem[]> {
    let path = `/rest/v1/community_items?select=${COLUMNS}&status=eq.publicado&order=published_at.desc&limit=60`;
    if (opts.media) path += `&media=eq.${opts.media}`;
    const q = (opts.q ?? '').replace(/[%*,()."'\\]/g, ' ').trim().slice(0, 40);
    if (q) path += `&or=(title.ilike.*${encodeURIComponent(q)}*,author.ilike.*${encodeURIComponent(q)}*)`;
    return rows(await this.auth.api(path));
  }

  /** Paredes o Preguntas publicadas, lo más nuevo primero (también sin cuenta). */
  async posts(kind: PostKind): Promise<CommunityPost[]> {
    return parsePosts(await this.auth.api(`/rest/v1/community_posts?select=${POST_COLUMNS}&status=eq.publicado&kind=eq.${kind}&order=published_at.desc&limit=30`));
  }

  /** Paredes y preguntas que esperan revisión (solo las ven los moderadores, D-103). */
  async pendingPosts(): Promise<CommunityPost[]> {
    return parsePosts(await this.auth.rest(`/rest/v1/community_posts?select=${POST_COLUMNS}&status=eq.revision&kind=in.(pared,pregunta)&order=created_at.asc&limit=50`));
  }

  /** Moderación de una pared o pregunta: aprobar o no (con un motivo corto que ve quien la subió). */
  async reviewPost(post: CommunityPost, status: 'publicado' | 'rechazado', note = ''): Promise<void> {
    await this.auth.rest(`/rest/v1/community_posts?id=eq.${encodeURIComponent(post.id)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: { status, review_note: one(note, 200) },
    });
  }

  /** Firma las fotos de las paredes (el depósito es privado: una hora). */
  async photos(paths: string[]): Promise<Map<string, string>> {
    return this.sign(paths);
  }

  /** Lo que publicó esta cuenta (en revisión, publicado o no aprobado). */
  async mine(): Promise<CommunityItem[]> {
    const s = await this.auth.fresh();
    if (!s) return [];
    return rows(await this.auth.rest(`/rest/v1/community_items?select=${COLUMNS}&owner=eq.${encodeURIComponent(s.userId)}&order=created_at.desc`));
  }

  /** Lo que espera revisión (solo lo ven los moderadores). */
  async pending(): Promise<CommunityItem[]> {
    return rows(await this.auth.rest(`/rest/v1/community_items?select=${COLUMNS}&status=eq.revision&order=created_at.asc`));
  }

  /** Si esta cuenta modera la comunidad (lo dice la base; la app no lo puede cambiar). */
  async isModerator(): Promise<boolean> {
    const s = await this.auth.fresh();
    if (!s) return false;
    try {
      const r = await this.auth.rest(`/rest/v1/profiles?select=moderador&id=eq.${encodeURIComponent(s.userId)}`);
      return Array.isArray(r) && (r[0] as { moderador?: unknown } | undefined)?.moderador === true;
    } catch {
      return false;
    }
  }

  /** Publica: sube el archivo y la vista previa a la carpeta de la cuenta y deja la publicación en revisión. */
  async publish(p: Publication): Promise<void> {
    const s = await this.auth.fresh();
    if (!s) throw new AuthError('Entra a tu cuenta primero.');
    const title = one(p.title, TITLE_MAX), author = one(p.author, AUTHOR_MAX);
    if (!title) throw new AuthError('Ponle un nombre.');
    if (!author) throw new AuthError('Pon cómo quieres firmar (tu nombre o el del bar).');
    const base = `${s.userId}/${uuid()}`;
    const filePath = `${base}.raster`;
    const previewPath = p.preview ? `${base}.jpg` : null;
    const up = (path: string, body: Blob | Uint8Array, type: string) =>
      this.auth.raw(`/storage/v1/object/${BUCKET}/${path}`, { method: 'POST', body: body as BodyInit, headers: { 'Content-Type': type, 'x-upsert': 'false' } });
    await up(filePath, p.pack, 'application/x-raster');
    try {
      if (p.preview && previewPath) await up(previewPath, p.preview, 'image/jpeg');
      await this.auth.rest('/rest/v1/community_items', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: {
          owner: s.userId,
          kind: 'arte',
          title,
          description: one(p.description, DESCRIPTION_MAX),
          author,
          media: p.media,
          license: p.license,
          file_path: filePath,
          preview_path: previewPath,
          bytes: p.pack.length,
        },
      });
    } catch (e) {
      // No dejar archivos sueltos si la publicación no se pudo anotar.
      await this.removeFiles([filePath, ...(previewPath ? [previewPath] : [])]).catch(() => undefined);
      throw e;
    }
  }

  /** Baja el archivo .raster de una publicación y cuenta la descarga. */
  async download(item: CommunityItem): Promise<Uint8Array> {
    const bytes = await this.fetchFile(item);
    if (item.status === 'publicado') void this.auth.api('/rest/v1/rpc/comunidad_bajada', { method: 'POST', body: { item: item.id } }).catch(() => undefined);
    return bytes;
  }

  /** Baja el archivo .raster sin contar la descarga (para verlo en movimiento en el detalle). */
  async fetchFile(item: CommunityItem): Promise<Uint8Array> {
    const res = await this.auth.raw(`/storage/v1/object/authenticated/${BUCKET}/${item.filePath}`);
    return new Uint8Array(await res.arrayBuffer());
  }

  /** Direcciones de las vistas previas (firmadas por una hora: el depósito es privado). */
  async previews(items: CommunityItem[]): Promise<Map<string, string>> {
    return this.sign(items.map((i) => i.previewPath).filter((p): p is string => !!p));
  }

  private async sign(paths: string[]): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    if (!paths.length) return out;
    const signed = await this.auth.api(`/storage/v1/object/sign/${BUCKET}`, { method: 'POST', body: { expiresIn: 3600, paths } });
    if (!Array.isArray(signed)) return out;
    const root = this.auth.baseUrl + '/storage/v1';
    for (const s of signed as { path?: string; signedURL?: string; error?: string | null }[]) {
      if (s.path && s.signedURL && !s.error) out.set(s.path, root + s.signedURL);
    }
    return out;
  }

  /** Moderación: aprobar o rechazar (con un motivo corto). */
  async review(item: CommunityItem, status: 'publicado' | 'rechazado', note = ''): Promise<void> {
    await this.auth.rest(`/rest/v1/community_items?id=eq.${encodeURIComponent(item.id)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: { status, review_note: one(note, 200) },
    });
  }

  /** Quita una publicación propia (o, si modera, cualquiera) con sus archivos. */
  async remove(item: CommunityItem): Promise<void> {
    await this.auth.rest(`/rest/v1/community_items?id=eq.${encodeURIComponent(item.id)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    await this.removeFiles([item.filePath, ...(item.previewPath ? [item.previewPath] : [])]).catch(() => undefined);
  }

  private async removeFiles(paths: string[]): Promise<void> {
    await this.auth.raw(`/storage/v1/object/${BUCKET}`, { method: 'DELETE', body: JSON.stringify({ prefixes: paths }), headers: { 'Content-Type': 'application/json' } });
  }
}

/** El video o la imagen de verdad que trae un .raster, para mostrarlo en movimiento y nítido
 * en el detalle (la vista previa es un muro de LED quieto de 160 × 90). Null si no trae ninguno. */
export function packMedia(b: Uint8Array): { mime: string; bytes: Uint8Array } | null {
  const p = decodePack(b);
  if (typeof p === 'string') return null;
  for (const f of p.files) {
    const mime = sniffImage(f);
    if (mime) return { mime, bytes: f };
  }
  return null;
}
