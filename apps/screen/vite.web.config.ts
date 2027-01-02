// Versión web (Etapa 6, opción A, D-044): la pantalla con el servidor de RASTER adentro, para
// publicar como sitio estático. `pnpm build:web` deja todo en dist/web/.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { defineConfig } from 'vite';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const shim = (f: string) => here(`./web/shims/${f}`);
let outDir = here('../../dist/web');
/** Lo que un celular lee para instalarla. El iPhone no mira el manifiesto para todo: pide sus propias etiquetas. */
const APP = `
  <link rel="manifest" href="./manifest.webmanifest">
  <link rel="apple-touch-icon" href="./icono-180.png">
  <meta name="theme-color" content="#000000">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="RASTER">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`;

export default defineConfig({
  base: './',
  // Sin .env: la versión web no lleva la cuenta (Supabase) ni ningún otro dato del dueño.
  envDir: here('./web'),
  resolve: {
    alias: [
      { find: /^socket\.io-client$/, replacement: shim('socket-io-client.ts') },
      { find: /^socket\.io$/, replacement: shim('socket-io-server.ts') },
      { find: /^.*\/update\/update\.ts$/, replacement: shim('update.ts') },
      { find: /^.*\/derrape\/rooms\.ts$/, replacement: shim('derrape-rooms.ts') },
      { find: /^.*\/apagon\/rooms\.ts$/, replacement: shim('apagon-rooms.ts') },
      { find: /^node:fs\/promises$/, replacement: shim('fs-promises.ts') },
      { find: /^node:fs$/, replacement: shim('fs.ts') },
      { find: /^node:path$/, replacement: shim('path.ts') },
      { find: /^node:(url|os|crypto|http|zlib)$/, replacement: shim('misc.ts') },
    ],
  },
  build: {
    outDir: here('../../dist/web'),
    emptyOutDir: true,
    target: 'es2022',
    rollupOptions: { input: { main: here('./index.html'), risco: here('./invitados/risco/index.html'), derrape: here('./invitados/derrape/index.html'), apagon: here('./invitados/apagon/index.html') } },
  },
  plugins: [
    {
      name: 'raster-web',
      // La landing la compila en dist/landing/jugar/ (--outDir): PULSO va donde quede la página.
      configResolved(config) {
        outDir = config.build.outDir;
      },
      // La misma página de la pantalla, arrancando por web/boot.ts.
      // `pre`: antes de que Vite lea los scripts de la página (si no, compila main.ts sin el servidor). Solo esa: APAGÓN también se llama main.ts.
      transformIndexHtml: { order: 'pre', handler: (html, { path }) => (path === '/index.html' ? html.replace('./main.ts', './web/boot.ts').replace('<link rel="icon" id="favicon">', `$&${APP}`) : html) },
      // PULSO viene en la tienda (D-032); en la web va incluido como juego invitado.
      writeBundle(_, bundle) {
        const pulso = here('../../store/juegos/pulso');
        if (existsSync(pulso)) cpSync(pulso, join(outDir, 'invitados', 'pulso'), { recursive: true });
        // Los invitados que van solo en la web (web/invitados/, ej. Paseo de noche).
        cpSync(here('./web/invitados'), join(outDir, 'invitados'), { recursive: true });
        // La aplicación instalable (D-180): el ícono, el manifiesto y quien la abre sin internet, con la lista de lo compilado.
        cpSync(here('./web/app'), outDir, { recursive: true });
        const files = Object.keys(bundle).filter((f) => /^assets\/.*\.(js|css|woff2)$/.test(f)).sort();
        const version = createHash('sha1').update(files.join()).update(readFileSync(join(outDir, 'index.html'))).digest('hex').slice(0, 12);
        const sw = readFileSync(here('./web/app/sw.js'), 'utf8');
        writeFileSync(join(outDir, 'sw.js'), sw.replace("'__VERSION__'", JSON.stringify(version)).replaceAll('__FILES__', JSON.stringify(['./', 'manifest.webmanifest', 'icono-192.png', ...files])));
      },
    },
  ],
});
