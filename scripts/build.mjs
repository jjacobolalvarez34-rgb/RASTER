// Compila RASTER para producción / RASTER ONE (D-017): todo en dist/raster/.
//
//   dist/raster/server.mjs        servidor en un solo archivo (corre con node, sin instalar nada)
//   dist/raster/public/screen/    pantalla (se sirve en /)
//   dist/raster/public/c/         control y panel del operador (se sirven en /c/)
//
// Uso: pnpm build    →    pnpm start   (o las apps de escritorio y Android, que llevan esta carpeta)

import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist', 'raster');
const step = (msg) => console.log(`\n▸ ${msg}`);

step('Compilando pantalla y control (Vite)');
execSync('pnpm -r --filter ./apps/* run build', { cwd: root, stdio: 'inherit' });

step('Juntando el servidor en un solo archivo (esbuild)');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
await build({
  entryPoints: [join(root, 'server', 'index.ts')],
  outfile: join(out, 'server.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  // Node 18: es lo que corre dentro de la app de Android (nodejs-mobile).
  target: 'node18',
  // Socket.IO tiene dependencias opcionales nativas que no hacen falta.
  external: ['bufferutil', 'utf-8-validate'],
  // Algunas dependencias usan require(): en un módulo ESM hay que crearlo.
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  logLevel: 'warning',
});

step('Copiando lo compilado');
cpSync(join(root, 'apps', 'screen', 'dist'), join(out, 'public', 'screen'), { recursive: true });
cpSync(join(root, 'apps', 'controller', 'dist'), join(out, 'public', 'c'), { recursive: true });
writeFileSync(
  join(out, 'LEEME.txt'),
  [
    'RASTER — listo para correr (RASTER ONE, D-017)',
    '',
    'Requiere Node 18 o más nuevo. Desde esta carpeta:',
    '  node server.mjs',
    '',
    'Pantalla: http://localhost:3001/  (pantalla completa en el aparato conectado al proyector)',
    'Controles: los celulares escanean el QR de la pantalla (misma red wifi).',
    'Panel del operador: la dirección y la clave salen en la consola.',
    '',
    'Variables opcionales: RASTER_PORT (puerto), RASTER_DATA_DIR (dónde guardar datos), RASTER_VENUE (lugar).',
    '',
  ].join('\n'),
);
if (!existsSync(join(out, 'public', 'screen', 'index.html')) || !existsSync(join(out, 'public', 'c', 'operador', 'index.html'))) {
  throw new Error('Falta algún archivo compilado');
}
console.log(`\nListo: ${out}`);
