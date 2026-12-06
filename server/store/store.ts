// Tienda de juegos (D-032): bajar juegos al aparato para jugarlos sin internet.
//
// - El catálogo es un catalogo.json publicado en una versión de GitHub ("juegos"); cada juego es un
//   .zip al lado. La dirección del catálogo va en una sola variable (RASTER_STORE_URL).
// - Cada juego se guarda en <datos de RASTER>/juegos/<id>/ (en Windows, %APPDATA%\@raster\desktop\datos;
//   en Android, la memoria de la app). Funcionan igual que los juegos invitados (D-016): un juego
//   web con su raster.json.
// - Antes de instalar se revisa la huella (SHA-256), que el paquete no tenga rutas raras y que el
//   raster.json sea válido. Se arma en una carpeta aparte y se cambia de una vez: si algo falla, el
//   juego que estaba sigue igual.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { GuestGame, StoreGame, StoreList, StoreProgress } from '@raster/shared';
import { loadGuests, parseGuest } from '../guests/catalog.ts';
import { readZip, type ZipFile } from './zip.ts';

const SAFE_ID = /^[a-z0-9][a-z0-9-]{0,40}$/;
const SAFE_FILE = /^[\w.-]+\.zip$/;
const SHA = /^[a-f0-9]{64}$/;
/** El catálogo se vuelve a pedir pasado este tiempo. */
const CATALOG_TTL_MS = 5 * 60 * 1000;
const MAX_GAME_BYTES = 300 * 1024 * 1024;

/** Lo que se guarda junto a cada juego instalado. */
interface InstalledMeta {
  version: string;
  sha256: string;
  installedAt: string;
}

/** Limpia el catálogo que llega de internet: lo que no esté bien se salta. */
export function parseCatalog(raw: unknown): StoreGame[] {
  const list = (raw as { games?: unknown })?.games;
  if (!Array.isArray(list)) throw new Error('el catálogo no tiene juegos');
  const out: StoreGame[] = [];
  for (const g of list as Record<string, unknown>[]) {
    if (!g || typeof g !== 'object') continue;
    const { id, name, version, file, sha256, size } = g;
    if (typeof id !== 'string' || !SAFE_ID.test(id) || out.some((x) => x.id === id)) continue;
    if (typeof name !== 'string' || !name.trim() || typeof version !== 'string' || !version.trim()) continue;
    if (typeof file !== 'string' || !SAFE_FILE.test(file)) continue;
    if (typeof sha256 !== 'string' || !SHA.test(sha256)) continue;
    if (typeof size !== 'number' || !Number.isFinite(size) || size <= 0 || size > MAX_GAME_BYTES) continue;
    const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    out.push({
      id,
      name: name.trim().slice(0, 40),
      version: version.trim().slice(0, 20),
      file,
      sha256,
      size,
      author: text(g.author, 40) || undefined,
      description: text(g.description, 240),
      players: text(g.players, 30),
    });
  }
  return out;
}

/** Si todo el paquete está dentro de una sola carpeta (ej. "pulso/index.html"), se le quita. */
function stripTopFolder(files: ZipFile[]): ZipFile[] {
  if (files.some((f) => f.name === 'raster.json')) return files;
  const tops = new Set(files.map((f) => f.name.split('/')[0]));
  if (tops.size !== 1) return files;
  const top = `${[...tops][0]}/`;
  return files.map((f) => ({ name: f.name.slice(top.length), data: f.data })).filter((f) => f.name);
}

export class GameStore {
  private cache: { at: number; games: StoreGame[] } | null = null;
  private busy = new Set<string>();

  /**
   * `dir`: carpeta de los juegos bajados. `catalogUrl`: dirección del catálogo (http(s) o file:).
   * `fetchImpl`: para las pruebas.
   */
  constructor(
    readonly dir: string,
    readonly catalogUrl: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  /** Juegos ya bajados (válidos), como juegos invitados. */
  installed(warn?: (msg: string) => void): GuestGame[] {
    return loadGuests(this.dir, warn).map((g) => ({ ...g, source: 'tienda' as const }));
  }

  /** Versión instalada de un juego (null si no está). */
  versionOf(id: string): string | null {
    if (!SAFE_ID.test(id)) return null;
    try {
      const meta = JSON.parse(readFileSync(join(this.dir, id, '.tienda.json'), 'utf8')) as InstalledMeta;
      return typeof meta.version === 'string' ? meta.version : null;
    } catch {
      return existsSync(join(this.dir, id, 'raster.json')) ? '?' : null;
    }
  }

  isBusy(id: string): boolean {
    return this.busy.has(id);
  }

  private async fetchBytes(url: string, size?: number, onProgress?: (pct: number) => void): Promise<Buffer> {
    if (url.startsWith('file:')) {
      const buf = await readFile(fileURLToPath(url));
      onProgress?.(100);
      return buf;
    }
    const res = await this.fetchImpl(url, { signal: AbortSignal.timeout(10 * 60 * 1000) });
    if (!res.ok) throw new Error(`el servidor respondió ${res.status}`);
    if (!res.body) return Buffer.from(await res.arrayBuffer());
    const total = size ?? Number(res.headers.get('content-length') ?? 0);
    const chunks: Buffer[] = [];
    let got = 0;
    let lastPct = -1;
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      got += value.length;
      if (got > MAX_GAME_BYTES) throw new Error('el juego es demasiado grande');
      chunks.push(Buffer.from(value));
      const pct = total > 0 ? Math.min(99, Math.floor((got / total) * 100)) : 0;
      if (pct !== lastPct) {
        lastPct = pct;
        onProgress?.(pct);
      }
    }
    return Buffer.concat(chunks);
  }

  /** Catálogo (se guarda unos minutos). Lanza un error si no hay internet o no se puede leer. */
  async catalog(force = false): Promise<StoreGame[]> {
    if (!force && this.cache && Date.now() - this.cache.at < CATALOG_TTL_MS) return this.cache.games;
    const isFile = this.catalogUrl.startsWith('file:');
    const raw = isFile
      ? JSON.parse(await readFile(fileURLToPath(this.catalogUrl), 'utf8'))
      : await (async () => {
          const res = await this.fetchImpl(this.catalogUrl, { signal: AbortSignal.timeout(10_000) });
          // 404: la versión "juegos" todavía no está publicada en GitHub (o cambió de lugar).
          if (res.status === 404) throw new Error('todavía no hay juegos publicados');
          if (!res.ok) throw new Error(`el catálogo respondió ${res.status}`);
          return res.json();
        })();
    const games = parseCatalog(raw);
    this.cache = { at: Date.now(), games };
    return games;
  }

  /** Lo que muestra la tienda: el catálogo con lo instalado, o lo instalado y el motivo si no hay catálogo. */
  async list(force = false): Promise<StoreList> {
    const installed = this.installed().map((g) => ({ id: g.id, name: g.name, version: this.versionOf(g.id) ?? '?' }));
    try {
      const games = await this.catalog(force);
      return { games: games.map((g) => ({ ...g, installed: this.versionOf(g.id) })), installed };
    } catch (err) {
      const offline = err instanceof TypeError || (err as Error)?.name === 'TimeoutError';
      return { games: [], installed, offline, error: offline ? 'Sin conexión a internet' : `Tienda: ${(err as Error).message}. Vuelve a intentarlo más tarde` };
    }
  }

  /** Baja, revisa e instala un juego (o lo actualiza). Avisa el progreso. Devuelve el juego instalado. */
  async install(id: string, progress: (p: StoreProgress) => void = () => undefined): Promise<GuestGame> {
    if (this.busy.has(id)) throw new Error('ya se está bajando');
    const entry = (await this.catalog()).find((g) => g.id === id);
    if (!entry) throw new Error('ese juego no está en la tienda');
    this.busy.add(id);
    const tmp = join(dirname(this.dir), 'juegos-tmp', `${id}-${Date.now()}`);
    try {
      progress({ id, state: 'bajando', pct: 0 });
      const url = new URL(entry.file, this.catalogUrl).href;
      const bytes = await this.fetchBytes(url, entry.size, (pct) => progress({ id, state: 'bajando', pct }));
      progress({ id, state: 'instalando', pct: 100 });
      if (bytes.length !== entry.size) throw new Error('el archivo llegó incompleto');
      const sha = createHash('sha256').update(bytes).digest('hex');
      if (sha !== entry.sha256) throw new Error('el archivo no coincide con su huella (puede estar dañado)');
      const files = stripTopFolder(readZip(bytes));
      const manifest = files.find((f) => f.name === 'raster.json');
      if (!manifest) throw new Error('al juego le falta su raster.json');
      let raw: unknown;
      try {
        raw = JSON.parse(manifest.data.toString('utf8'));
      } catch {
        throw new Error('el raster.json del juego está mal escrito');
      }
      const game = parseGuest(id, raw);
      if (typeof game === 'string') throw new Error(`raster.json: ${game}`);
      if (!files.some((f) => f.name === game.entry)) throw new Error(`al juego le falta ${game.entry}`);
      // Se arma aparte y se cambia de una vez.
      for (const f of files) {
        const out = join(tmp, ...f.name.split('/'));
        await mkdir(dirname(out), { recursive: true });
        await writeFile(out, f.data);
      }
      const meta: InstalledMeta = { version: entry.version, sha256: sha, installedAt: new Date().toISOString() };
      await writeFile(join(tmp, '.tienda.json'), JSON.stringify(meta, null, 2));
      await mkdir(this.dir, { recursive: true });
      const target = join(this.dir, id);
      const old = `${tmp}-viejo`;
      if (existsSync(target)) await rename(target, old);
      await rename(tmp, target);
      await rm(old, { recursive: true, force: true });
      progress({ id, state: 'listo', pct: 100 });
      return { ...game, source: 'tienda' };
    } catch (err) {
      await rm(tmp, { recursive: true, force: true }).catch(() => undefined);
      const offline = err instanceof TypeError;
      const message = offline ? 'Sin conexión a internet' : (err as Error).message;
      progress({ id, state: 'error', pct: 0, error: message });
      throw new Error(message, { cause: err });
    } finally {
      this.busy.delete(id);
    }
  }

  /** Quita un juego bajado. */
  async remove(id: string): Promise<boolean> {
    if (!SAFE_ID.test(id) || this.busy.has(id) || !existsSync(join(this.dir, id))) return false;
    await rm(join(this.dir, id), { recursive: true, force: true });
    return true;
  }
}
