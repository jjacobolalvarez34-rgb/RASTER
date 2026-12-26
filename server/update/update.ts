// Aviso de versión nueva (D-119). RASTER instalado mira de vez en cuando las versiones publicadas
// en GitHub. Si hay una más nueva para este aparato, avisa en el Inicio y en el panel del operador;
// la persona decide cuándo bajarla y cuándo instalarla. Sin internet no pasa nada.
//
// Lo bajado solo se ofrece para instalar si viene de las versiones de RASTER y coincide con la
// huella (SHA-256) que da GitHub. Instalar lo hace la app: apps/desktop/main.mjs o MainActivity.kt.
//
// No se usa /releases/latest: en el mismo repositorio vive la publicación "juegos" (la tienda).

import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { once } from 'node:events';
import type { UpdateState } from '@raster/shared';

export const REPO = 'jjacobolalvarez34-rgb/RASTER';
export const RELEASES_URL = `https://api.github.com/repos/${REPO}/releases?per_page=20`;
export const DOWNLOADS = `https://github.com/${REPO}/releases/download/`;
export const UPDATE_EVENT = 'raster:update';
const MAX_BYTES = 500 * 1024 * 1024;

/** Qué archivo le toca a cada aparato: el final del nombre después de "RASTER-<versión>-". */
const FILES = {
  instalador: 'instalador.exe',
  portable: 'portable.exe',
  linux: 'linux-x64.tar.gz',
  'android-64': 'celular-64bits.apk',
  'android-32': 'proyector-32bits.apk',
  'android-otro': 'universal.apk',
} as const;
export type UpdateKind = keyof typeof FILES;
export const isUpdateKind = (v: unknown): v is UpdateKind => typeof v === 'string' && Object.hasOwn(FILES, v);

export interface Update {
  version: string;
  file: string;
  url: string;
  size: number;
  sha256: string;
}

const parts = (v: unknown): [number, number, number] | null => {
  const m = typeof v === 'string' ? /^v?(\d{1,4})\.(\d{1,4})\.(\d{1,4})$/.exec(v.trim()) : null;
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
};

/** ¿`a` es más nueva que `b`? Lo que no sea una versión "1.2.3" nunca es más nuevo. */
export function isNewer(a: string, b: string): boolean {
  const x = parts(a);
  const y = parts(b);
  if (!x || !y) return false;
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i]! > y[i]!;
}

/** De lo que contesta GitHub, la versión más nueva que sirve para este aparato (o null). */
export function pickUpdate(raw: unknown, current: string, kind: UpdateKind, downloads = DOWNLOADS): Update | null {
  if (!Array.isArray(raw)) return null;
  let best: Update | null = null;
  for (const r of raw as Record<string, unknown>[]) {
    if (!r || typeof r !== 'object' || r.draft !== false || r.prerelease !== false || !Array.isArray(r.assets)) continue;
    const nums = parts(r.tag_name);
    if (!nums) continue;
    const version = nums.join('.');
    if (!isNewer(version, best?.version ?? current)) continue;
    const file = `RASTER-${version}-${FILES[kind]}`;
    const a = (r.assets as Record<string, unknown>[]).find((x) => x?.name === file);
    const sha = /^sha256:([a-f0-9]{64})$/.exec(String(a?.digest ?? ''))?.[1];
    if (!a || !sha || typeof a.size !== 'number' || a.size <= 0 || a.size > MAX_BYTES) continue;
    if (typeof a.browser_download_url !== 'string' || !a.browser_download_url.startsWith(downloads)) continue;
    best = { version, file, url: a.browser_download_url, size: a.size, sha256: sha };
  }
  return best;
}

export interface UpdaterOptions {
  current: string;
  /** null: no se sabe qué archivo le toca (desarrollo, `pnpm start`): no se avisa nada. */
  kind: UpdateKind | null;
  dir: string;
  onChange: (s: UpdateState) => void;
  releasesUrl?: string;
  downloads?: string;
  fetchImpl?: typeof fetch;
}

export class Updater {
  private found: Update | null = null;
  private state: UpdateState;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly o: UpdaterOptions) {
    this.state = { current: o.current, version: null, phase: 'nada', pct: 0, mb: 0, how: o.kind === 'linux' ? 'guarda' : 'abre' };
  }

  view(): UpdateState {
    return { ...this.state };
  }

  /** El archivo listo para instalar, ya comprobado (o null). */
  ready(): { file: string; version: string; kind: UpdateKind } | null {
    if (this.state.phase !== 'lista' || !this.found || !this.o.kind) return null;
    return { file: join(this.o.dir, this.found.file), version: this.found.version, kind: this.o.kind };
  }

  /** Mira al rato de abrir (que el arranque no compita) y después cada 6 horas. */
  start(firstMs = 15_000, everyMs = 6 * 60 * 60 * 1000): void {
    if (!this.o.kind || !parts(this.o.current)) return;
    const loop = (ms: number) => {
      this.timer = setTimeout(() => void this.check().finally(() => loop(everyMs)), ms);
      this.timer.unref?.();
    };
    loop(firstMs);
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
  }

  async check(): Promise<void> {
    if (!this.o.kind || this.state.phase === 'bajando' || this.state.phase === 'lista') return;
    try {
      const res = await (this.o.fetchImpl ?? fetch)(this.o.releasesUrl ?? RELEASES_URL, {
        headers: { accept: 'application/vnd.github+json', 'user-agent': 'RASTER' },
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) return;
      const found = pickUpdate(await res.json(), this.o.current, this.o.kind, this.o.downloads);
      this.found = found;
      // Lo de versiones que ya se instalaron no se queda ocupando espacio.
      await this.clean(found?.file);
      if (!found) return;
      const has = await this.matches(join(this.o.dir, found.file), found);
      this.set({ version: found.version, mb: Math.round(found.size / 1e6), phase: has ? 'lista' : 'hay', pct: has ? 100 : 0, error: undefined });
    } catch {
      /* sin internet o GitHub no contesta: se intenta en la próxima vuelta */
    }
  }

  /** Baja la versión nueva a una carpeta aparte y comprueba tamaño y huella antes de ofrecerla. */
  async download(): Promise<void> {
    const u = this.found;
    if (!u || (this.state.phase !== 'hay' && this.state.phase !== 'error')) return;
    this.set({ phase: 'bajando', pct: 0, error: undefined });
    const target = join(this.o.dir, u.file);
    const part = `${target}.parte`;
    try {
      await mkdir(this.o.dir, { recursive: true });
      const res = await (this.o.fetchImpl ?? fetch)(u.url, { signal: AbortSignal.timeout(60 * 60 * 1000) });
      if (!res.ok || !res.body) throw new Error('No se pudo bajar. Prueba otra vez en un rato');
      await this.save(res.body, part, u);
      await rename(part, target);
      this.set({ phase: 'lista', pct: 100 });
    } catch (err) {
      await rm(part, { force: true }).catch(() => undefined);
      const code = (err as NodeJS.ErrnoException)?.code;
      const own = err instanceof Error && err.constructor === Error && !code;
      this.set({ phase: 'error', pct: 0, error: code === 'ENOSPC' ? 'No hay espacio para bajarla' : own ? err.message : 'Se cortó la conexión. Prueba otra vez' });
    }
  }

  private async save(body: ReadableStream<Uint8Array>, part: string, u: Update): Promise<void> {
    const out = createWriteStream(part);
    // Un error de disco llega como evento: se guarda para lanzarlo desde aquí.
    let failed: Error | null = null;
    out.on('error', (e) => (failed = e));
    const hash = createHash('sha256');
    const reader = body.getReader();
    let got = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (failed) throw failed;
        if (done) break;
        got += value.length;
        if (got > u.size) throw new Error('El archivo no es el que se esperaba');
        hash.update(value);
        if (!out.write(value)) await once(out, 'drain');
        const pct = Math.min(99, Math.floor((got / u.size) * 100));
        if (pct !== this.state.pct) this.set({ pct });
      }
      out.end();
      await once(out, 'close');
      if (failed) throw failed;
    } catch (err) {
      await reader.cancel().catch(() => undefined);
      out.destroy();
      if (!out.closed) await once(out, 'close').catch(() => undefined);
      throw err;
    }
    if (got !== u.size) throw new Error('La descarga llegó incompleta. Prueba otra vez');
    if (hash.digest('hex') !== u.sha256) throw new Error('El archivo llegó dañado. Prueba otra vez');
  }

  private async matches(file: string, u: Update): Promise<boolean> {
    try {
      if ((await stat(file)).size !== u.size) return false;
      const hash = createHash('sha256');
      for await (const chunk of createReadStream(file)) hash.update(chunk as Buffer);
      return hash.digest('hex') === u.sha256;
    } catch {
      return false;
    }
  }

  private async clean(keep?: string): Promise<void> {
    const files = await readdir(this.o.dir).catch(() => [] as string[]);
    for (const f of files) if (f !== keep && f.startsWith('RASTER-')) await rm(join(this.o.dir, f), { force: true }).catch(() => undefined);
  }

  private set(p: Partial<UpdateState>): void {
    this.state = { ...this.state, ...p };
    this.o.onChange(this.view());
  }
}
