/**
 * Sonora web dentro de RASTER (D-108): la versión de navegador de Sonora, servida por este mismo
 * equipo en un puerto aparte y solo para él (127.0.0.1). La pantalla la abre en un marco oculto y la
 * maneja con mensajes: así hay música en Windows, en Android y desde el repo, sin instalar nada.
 *
 * - Puerto aparte, para que sea otro origen: lo de Sonora (su biblioteca) no se mezcla con RASTER.
 *   Se intenta siempre el mismo puerto, porque el navegador guarda la biblioteca por origen.
 * - `/api/*` lo contesta el `_worker.js` que trae Sonora (busca en YouTube Music y pasa el audio).
 *   Solo a su propia página: nada de otras páginas abiertas en este navegador.
 * - Necesita internet. Sin internet no hay música y el resto de RASTER sigue igual.
 * - Se apaga con `RASTER_MUSICA=0`, igual que la app (para cuando RASTER se cobre).
 */
import { existsSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import type { ReadableStream as WebStream } from 'node:stream/web';
import { pathToFileURL } from 'node:url';
import { resolveStatic, serveStatic } from '../static.ts';

export const SONORA_WEB_PORT = 3087;
/** Cuántos puertos seguidos se prueban si el primero está ocupado. */
const TRIES = 5;
/** Lo más largo que se acepta de una pregunta a la API. */
const MAX_BODY = 64 * 1024;
const FORWARD = ['content-type', 'range', 'x-goog-visitor-id'];

interface Worker {
  fetch: (req: Request, env: unknown) => Promise<Response>;
}

/** La carpeta de Sonora web: la primera que la tenga completa. */
export function findSonoraWeb(dirs: (string | undefined)[]): string | null {
  return dirs.find((d): d is string => !!d && existsSync(join(d, 'index.html')) && !!workerFile(d)) ?? null;
}

function workerFile(dir: string): string | null {
  // Compilado para RASTER va como .mjs: el Node de Android no adivina que un .js es un módulo.
  return ['_worker.mjs', '_worker.js'].map((f) => join(dir, f)).find((f) => existsSync(f)) ?? null;
}

/** ¿La petición viene de la propia página (o de quien la abre), y no de otra web? */
export function ownRequest(headers: IncomingMessage['headers'], port: number, api: boolean): boolean {
  const own = [`localhost:${port}`, `127.0.0.1:${port}`];
  if (!own.includes(headers.host ?? '')) return false; // nombre ajeno apuntando a este equipo
  if (!api) return true;
  const origin = headers.origin;
  if (origin && !own.some((h) => origin === `http://${h}`)) return false;
  const site = headers['sec-fetch-site'];
  return site === undefined || site === 'same-origin';
}

export class SonoraWeb {
  private server: Server | null = null;
  private starting: Promise<string | null> | null = null;
  private url: string | null = null;
  private worker: Promise<Worker | null> | null = null;

  constructor(
    private readonly dir: string | null,
    private readonly firstPort = SONORA_WEB_PORT,
  ) {}

  get installed(): boolean {
    return !!this.dir && process.env.RASTER_MUSICA !== '0';
  }

  /** La enciende (una vez) y da su dirección; null si no está o no hay puerto. */
  start(): Promise<string | null> {
    if (this.url) return Promise.resolve(this.url);
    if (!this.installed) return Promise.resolve(null);
    this.starting ??= this.launch().finally(() => (this.starting = null));
    return this.starting;
  }

  private load(): Promise<Worker | null> {
    this.worker ??= import(/* @vite-ignore */ pathToFileURL(workerFile(this.dir!)!).href)
      .then((m) => (m as { default: Worker }).default)
      .catch((err: unknown) => {
        console.error('Música: no se pudo cargar Sonora web:', err);
        this.worker = null;
        return null;
      });
    return this.worker;
  }

  /** Le pregunta algo a la API de Sonora desde el servidor, sin abrir puerto (respaldo del convertidor de PULSO). */
  async ask(path: string, init?: RequestInit): Promise<Response | null> {
    const worker = this.installed ? await this.load() : null;
    return worker ? worker.fetch(new Request(`http://localhost${path}`, init), {}) : null;
  }

  private async launch(): Promise<string | null> {
    const dir = this.dir!;
    const worker = await this.load();
    if (!worker) return null;
    for (let i = 0; i < TRIES; i++) {
      const port = this.firstPort ? this.firstPort + i : 0;
      const server = createServer((req, res) => void this.answer(dir, worker, req, res));
      const ok = await new Promise<boolean>((done) => {
        server.once('error', () => done(false));
        server.listen(port, '127.0.0.1', () => done(true));
      });
      if (!ok) continue;
      const at = server.address();
      this.server = server;
      this.url = `http://localhost:${typeof at === 'object' && at ? at.port : port}/`;
      return this.url;
    }
    return null;
  }

  private async answer(dir: string, worker: Worker, req: IncomingMessage, res: ServerResponse): Promise<void> {
    const at = this.server?.address();
    const port = typeof at === 'object' && at ? at.port : 0;
    const url = req.url ?? '/';
    const api = url.startsWith('/api/');
    try {
      if (!ownRequest(req.headers, port, api)) {
        res.writeHead(403).end();
        return;
      }
      if (!api) {
        if (/^\/_worker\./.test(url)) return void res.writeHead(404).end();
        const mounts = [{ prefix: '/', dir }];
        // Las rutas de la app (/search, /album/…) son la misma página.
        if (!resolveStatic(mounts, url)) req.url = '/';
        if (!serveStatic(mounts, req, res)) res.writeHead(405).end();
        return;
      }
      let body: string | undefined;
      if (req.method === 'POST') {
        const parts: Buffer[] = [];
        let size = 0;
        for await (const c of req as AsyncIterable<Buffer>) {
          size += c.length;
          if (size > MAX_BODY) return void res.writeHead(413).end();
          parts.push(c);
        }
        body = Buffer.concat(parts).toString('utf8'); // siempre JSON
      }
      const headers: Record<string, string> = {};
      for (const h of FORWARD) {
        const v = req.headers[h];
        if (typeof v === 'string') headers[h] = v;
      }
      const answer = await worker.fetch(new Request(`http://localhost:${port}${url}`, { method: req.method ?? 'GET', headers, ...(body ? { body } : {}) }), {});
      res.writeHead(answer.status, Object.fromEntries(answer.headers));
      if (!answer.body) return void res.end();
      const stream = Readable.fromWeb(answer.body as WebStream);
      stream.on('error', () => res.destroy());
      res.on('close', () => stream.destroy()); // cambió de canción: no se sigue bajando
      stream.pipe(res);
    } catch {
      if (!res.headersSent) res.writeHead(502);
      res.end();
    }
  }

  async close(): Promise<void> {
    const s = this.server;
    this.server = null;
    this.url = null;
    if (!s) return;
    s.closeAllConnections?.();
    await new Promise<void>((ok) => s.close(() => ok()));
  }
}
