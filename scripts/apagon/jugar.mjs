// Abre APAGÓN en el navegador, ya compilado y sin internet: node scripts/apagon/jugar.mjs [--guerra] [--no-abrir]
// Con --guerra abre la guerra de prueba, que va aparte del juego.
// Si falta compilar o el código cambió, lo hace primero. Se cierra con Ctrl+C o cerrando la ventana.
import { spawn, spawnSync } from 'node:child_process';
import { createReadStream, existsSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../', import.meta.url)), war = process.argv.includes('--guerra'), name = war ? 'La guerra de prueba' : 'APAGÓN';
const root = war ? join(repo, 'dist', 'apagon-guerra') : join(repo, 'dist', 'juegos', 'apagon'), page = war ? 'guerra.html' : 'index.html', port = war ? 4191 : 4190, home = `http://localhost:${port}/${war ? page : ''}`;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp4': 'video/mp4' };
const show = () => { if (!process.argv.includes('--no-abrir')) spawn(process.platform === 'win32' ? 'cmd' : 'xdg-open', process.platform === 'win32' ? ['/c', 'start', '', home] : [home], { detached: true, stdio: 'ignore' }); };

const newest = (dir) => readdirSync(dir, { withFileTypes: true }).reduce((t, e) => Math.max(t, e.isDirectory() ? newest(join(dir, e.name)) : statSync(join(dir, e.name)).mtimeMs), 0);
const made = existsSync(join(root, page)) ? statSync(join(root, page)).mtimeMs : 0;
if (made < Math.max(newest(join(repo, 'apps', 'screen', 'invitados', 'apagon')), newest(join(repo, 'packages', 'games', 'apagon')))) {
  console.log(`Compilando ${name}, son unos segundos...`);
  const r = spawnSync('node', [join(repo, 'apps', 'screen', 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--config', war ? 'vite.guerra.config.ts' : 'vite.apagon.config.ts', '--configLoader', 'runner', '--logLevel', 'warn'], { cwd: join(repo, 'apps', 'screen'), stdio: 'inherit' });
  if (r.status !== 0) process.exit(1);
}
createServer((req, res) => {
  let path; try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  const file = normalize(join(root, path === '/' ? page : path)); if (!file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
  if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }).end('404'); return; }
  const size = statSync(file).size, type = TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream', m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (m && (m[1] || m[2])) { const a = m[1] ? Number(m[1]) : size - Number(m[2]), b = m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1; if (a > b || a < 0) { res.writeHead(416, { 'content-range': `bytes */${size}` }).end(); return; } res.writeHead(206, { 'content-type': type, 'content-length': b - a + 1, 'content-range': `bytes ${a}-${b}/${size}`, 'accept-ranges': 'bytes' }); createReadStream(file, { start: a, end: b }).pipe(res); return; }
  res.writeHead(200, { 'content-type': type, 'content-length': size, 'accept-ranges': 'bytes' }); createReadStream(file).pipe(res);
}).on('error', (e) => { if (e.code === 'EADDRINUSE') { console.log(`Ya estaba abierto: ${home}`); show(); } else throw e; }).listen(port, '127.0.0.1', () => { console.log(`${name} está en ${home}  (cierra esta ventana para apagarlo)`); show(); });
