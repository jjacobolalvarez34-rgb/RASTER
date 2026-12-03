// Servir los archivos ya compilados (producción / RASTER ONE, D-017): un solo puerto
// para la pantalla (/), el control (/c/) y el panel (/c/operador/).

import { existsSync, readFileSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
};

/** Rutas públicas: prefijo de URL → carpeta. El más largo gana. */
export interface StaticMount {
  prefix: string;
  dir: string;
}

/** Resuelve una URL a un archivo dentro de su carpeta (nunca fuera: sin "..", sin rutas absolutas). */
export function resolveStatic(mounts: StaticMount[], url: string): string | null {
  const path = decodeURIComponent((url.split('?')[0] ?? '/').split('#')[0] ?? '/');
  const mount = [...mounts].sort((a, b) => b.prefix.length - a.prefix.length).find((m) => path === m.prefix.slice(0, -1) || path.startsWith(m.prefix));
  if (!mount) return null;
  const rel = normalize(path.slice(mount.prefix.length - 1)).replace(/^([/\\])+/, '');
  if (rel.split(/[/\\]/).includes('..')) return null;
  const root = normalize(mount.dir + sep);
  let file = normalize(join(mount.dir, rel));
  if (!file.startsWith(root) && file !== normalize(mount.dir)) return null;
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  return existsSync(file) ? file : null;
}

/** Atiende la petición si es un archivo público. Devuelve false si no le corresponde. */
export function serveStatic(mounts: StaticMount[], req: IncomingMessage, res: ServerResponse): boolean {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  const url = req.url ?? '/';
  // "/c" sin barra → "/c/" (para que las rutas relativas funcionen).
  const bare = mounts.find((m) => url.split('?')[0] === m.prefix.slice(0, -1) && m.prefix !== '/');
  if (bare) {
    res.writeHead(301, { location: bare.prefix + (url.includes('?') ? url.slice(url.indexOf('?')) : '') });
    res.end();
    return true;
  }
  const file = resolveStatic(mounts, url);
  if (!file) return false;
  const type = TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream';
  // Los archivos con huella en el nombre (assets/…-abc123.js) no cambian: se guardan en caché.
  const cache = /[\\/]assets[\\/]/.test(file) ? 'public, max-age=31536000, immutable' : 'no-cache';
  res.writeHead(200, { 'content-type': type, 'cache-control': cache });
  res.end(req.method === 'HEAD' ? undefined : readFileSync(file));
  return true;
}
