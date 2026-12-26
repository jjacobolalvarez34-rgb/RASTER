// Compila RASTER para producción / RASTER ONE (D-017): todo en dist/raster/.
//
//   dist/raster/server.mjs        servidor en un solo archivo (corre con node, sin instalar nada)
//   dist/raster/public/screen/    pantalla (se sirve en /)
//   dist/raster/public/c/         control y panel del operador (se sirven en /c/)
//
// Uso: pnpm build    →    pnpm start   (o las apps de escritorio y Android, que llevan esta carpeta)

import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist', 'raster');
const step = (msg) => console.log(`\n▸ ${msg}`);

// Cuando compila Cloudflare (WORKERS_CI=1) solo hace falta la web, no el programa de PC (D-155).
if (process.env.WORKERS_CI === '1') {
  step('Compilando la web (Cloudflare)');
  execSync('pnpm --filter @raster/landing run build', { cwd: root, stdio: 'inherit' });
  process.exit(0);
}

step('Compilando pantalla y control (Vite)');
execSync('pnpm -r --filter "./apps/*" run build', { cwd: root, stdio: 'inherit' });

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
  // La versión que corre, para saber si hay una más nueva (D-119).
  define: { 'process.env.RASTER_BUILD_VERSION': JSON.stringify(JSON.parse(readFileSync(join(root, 'apps', 'desktop', 'package.json'), 'utf8')).version) },
  // Socket.IO tiene dependencias opcionales nativas que no hacen falta.
  external: ['bufferutil', 'utf-8-validate'],
  // Algunas dependencias usan require(): en un módulo ESM hay que crearlo.
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  logLevel: 'warning',
});

// Candado: el Node de Android (nodejs-mobile) viene sin los datos de Unicode y allí
// \p{...} en una expresión regular ni siquiera compila: el servidor no arranca y la app se
// cerraba sin decir por qué (pasó el 2026-12-03). Mejor que falle aquí.
const bundled = readFileSync(join(out, 'server.mjs'), 'utf8');
const unicodeProps = bundled.match(/.{0,60}\\[pP]\{[A-Za-z_=]+\}.{0,20}/g);
if (unicodeProps) {
  console.error('\nEl servidor usa categorías Unicode (\\p{...}), que no funcionan en Android:');
  for (const m of unicodeProps) console.error('  ' + m);
  console.error('Cámbialas por rangos explícitos (ver packages/shared/names.ts).');
  process.exit(1);
}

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
// Música (D-096): sonora.exe para el instalador de Windows. Se busca en SONORA_EXE o en el repo
// de Sonora al lado de este; si no está, el instalador sale sin música (la carpeta queda vacía).
step('Sonora (música)');
const sonoraOut = join(root, 'dist', 'sonora');
rmSync(sonoraOut, { recursive: true, force: true });
mkdirSync(sonoraOut, { recursive: true });
const sonoraExe = process.env.SONORA_EXE ?? join(root, '..', 'sonora', 'target', 'release', 'sonora.exe');
if (existsSync(sonoraExe)) {
  cpSync(sonoraExe, join(sonoraOut, 'sonora.exe'));
  console.log(`Sonora: ${sonoraExe}`);
} else {
  writeFileSync(join(sonoraOut, 'LEEME.txt'), 'Sin Sonora: compílalo en el repo de Sonora o indica SONORA_EXE.\n');
  console.log('Sonora no está: el instalador sale sin música.');
}
// Sonora web (D-108): la que usa RASTER por dentro, en Windows y en Android. Se compila en su repo
// (`pnpm build:web`). El servidor va como .mjs: el Node 18 de Android no adivina los módulos.
step('Sonora web (música dentro de RASTER)');
const sonoraWeb = process.env.SONORA_WEB ?? join(root, '..', 'sonora', 'dist-web');
if (existsSync(join(sonoraWeb, 'index.html')) && existsSync(join(sonoraWeb, '_worker.js'))) {
  const to = join(out, 'sonora');
  cpSync(sonoraWeb, to, { recursive: true, filter: (f) => !/[\\/](_worker\.js|_routes\.json|\.vite)$/.test(f) });
  cpSync(join(sonoraWeb, '_worker.js'), join(to, '_worker.mjs'));
  if (/\\[pP]\{/.test(readFileSync(join(to, '_worker.mjs'), 'utf8'))) throw new Error('Sonora web usa \\p{...}: no arranca en Android');
  console.log(`Sonora web: ${sonoraWeb}`);
} else console.log('Sonora web no está: RASTER sale sin música por dentro.');
console.log(`\nListo: ${out}`);
