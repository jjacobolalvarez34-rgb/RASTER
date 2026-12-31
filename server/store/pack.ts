// Arma la tienda para publicar (D-032): `pnpm tienda`.
// Lee cada juego de store/juegos/<id>/ (su raster.json y un tienda.json con versión, descripción y
// jugadores), lo empaca en un .zip y escribe dist/tienda/catalogo.json con el tamaño y la huella.
// Los que se escriben en este repositorio (DAKART y APAGÓN, D-140) solo tienen ahí su tienda.json: `pnpm tienda` los
// compila primero en dist/juegos/<id>/ y de ahí salen.
// Lo que queda en dist/tienda/ se sube tal cual a la versión "juegos" de GitHub.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { StoreGame } from '@raster/shared';
import { parseGuest } from '../guests/catalog.ts';
import { writeZip, type ZipFile } from './zip.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = process.env.RASTER_STORE_SRC ?? join(ROOT, 'store', 'juegos');
const BUILT = join(ROOT, 'dist', 'juegos');
const OUT = process.env.RASTER_STORE_OUT ?? join(ROOT, 'dist', 'tienda');

function walk(dir: string, base = dir): ZipFile[] {
  const out: ZipFile[] = [];
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full, base));
    else if (name !== 'tienda.json') out.push({ name: relative(base, full).split(sep).join('/'), data: readFileSync(full) });
  }
  return out;
}

if (!existsSync(SRC)) {
  console.error(`No está la carpeta de juegos de la tienda: ${SRC}`);
  process.exit(1);
}
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const games: StoreGame[] = [];
for (const id of readdirSync(SRC).sort()) {
  const own = join(SRC, id);
  if (!statSync(own).isDirectory()) continue;
  const dir = existsSync(join(own, 'raster.json')) ? own : join(BUILT, id);
  if (!existsSync(join(dir, 'raster.json'))) throw new Error(`${id}: falta compilarlo. Corre "pnpm tienda" desde la raíz`);
  const guest = parseGuest(id, JSON.parse(readFileSync(join(dir, 'raster.json'), 'utf8')));
  if (typeof guest === 'string') throw new Error(`${id}: raster.json: ${guest}`);
  const info = JSON.parse(readFileSync(join(own, 'tienda.json'), 'utf8')) as { version: string; file?: string; description: string; players: string };
  if (!info.version) throw new Error(`${id}: tienda.json sin "version"`);
  const zip = writeZip(walk(dir));
  const file = `${info.file ?? id}-${info.version}.zip`;
  writeFileSync(join(OUT, file), zip);
  games.push({
    id,
    name: guest.name,
    ...(guest.author ? { author: guest.author } : {}),
    version: info.version,
    description: info.description ?? '',
    players: info.players ?? '',
    size: zip.length,
    sha256: createHash('sha256').update(zip).digest('hex'),
    file,
  });
  console.log(`${guest.name} ${info.version}: ${file} (${(zip.length / 1048576).toFixed(2)} MB)`);
}
writeFileSync(join(OUT, 'catalogo.json'), JSON.stringify({ version: 1, generated: new Date().toISOString(), games }, null, 2));
console.log(`Listo: ${games.length} juego(s) en ${OUT}. Súbelo a la versión "juegos" de GitHub.`);
// Pedido del dueño (2026-12-24): que se avise siempre, hasta que se quite. Mientras se prueba, el nivel se queda.
const pulso = join(SRC, 'pulso', 'index.html');
if (existsSync(pulso) && readFileSync(pulso, 'utf8').includes('"title":"Find Your Flame"')) {
  console.warn('RECORDATORIO: antes de hacer público PULSO hay que quitar Find Your Flame. La canción no es nuestra y no hay permiso.');
}
