// Sirve dist/landing como lo haría un alojamiento estático (sin servidor de RASTER), para probar la web
// ya compilada: `pnpm --filter ./apps/landing build` y luego `node scripts/serve-landing.mjs [puerto]`.
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = normalize(fileURLToPath(new URL('../dist/landing/', import.meta.url)));
const port = Number(process.argv[2] ?? 4180);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.wasm': 'application/wasm',
};

createServer((req, res) => {
  let path;
  try {
    path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch {
    return res.writeHead(400).end();
  }
  // Cloudflare Pages manda `carpeta/index.html` a `carpeta/`: aquí igual, para que la prueba vea lo mismo que la gente.
  if (path.endsWith('/index.html')) return res.writeHead(308, { location: path.slice(0, -'index.html'.length) + new URL(req.url, 'http://x').search }).end();
  let file = normalize(join(root, path));
  if (file !== root && !file.startsWith(root.endsWith(sep) ? root : root + sep)) return res.writeHead(403).end();
  if (existsSync(file) && statSync(file).isDirectory()) {
    if (!path.endsWith('/')) return res.writeHead(301, { location: `${path}/` }).end();
    file = join(file, 'index.html');
  }
  if (!existsSync(file)) {
    // Como Cloudflare Pages: si hay 404.html, esa es la página de error.
    const lost = join(root, '404.html');
    if (!existsSync(lost)) return res.writeHead(404, { 'content-type': 'text/plain' }).end('404');
    res.writeHead(404, { 'content-type': TYPES['.html'] });
    return createReadStream(lost).pipe(res);
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`Web compilada: http://localhost:${port}/`));
