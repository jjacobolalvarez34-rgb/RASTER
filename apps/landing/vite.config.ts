// Sitio web de RASTER (D-018): estático, se compila y se sube tal cual a cualquier hosting.
//
//   pnpm --filter @raster/landing build   →   dist/landing/
//
// Configuración (en apps/landing/.env, ver .env.example):
//   VITE_SITE_URL     dirección del sitio (metadatos y al compartir). Vacía: no se inventa.
//   VITE_WHATSAPP     número de WhatsApp con código de país (solo dígitos): "Escríbenos" abre el chat.
//   VITE_CONTACT_URL  si no hay WhatsApp, a dónde lleva "Escríbenos". Sin ninguna: el botón dice "Muy pronto".
//   VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY  la página /comunidad/ muestra lo publicado.
//                     Sin ellas dice que la comunidad se ve dentro de RASTER. También /pulso/
//                     (niveles de PULSO, D-089).
//
// Descargas: si existen los instaladores en dist/desktop y dist/android, se copian a
// dist/landing/descargas/archivos/ y la página de descargas los lista con su tamaño.

import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { factsFor, GAMES, pageAt, robots, shareImage, sitemap } from './games.ts';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..');
const outDir = join(root, 'dist', 'landing');
const version = (JSON.parse(readFileSync(join(root, 'apps', 'desktop', 'package.json'), 'utf8')) as { version: string }).version;

export interface DownloadItem {
  id: string;
  platform: 'windows' | 'android';
  title: string;
  detail: string;
  file: string;
  /** Tamaño en MB (0 si el archivo no estaba al compilar). */
  mb: number;
}

const ITEMS: Omit<DownloadItem, 'mb'>[] = [
  { id: 'win-instalador', platform: 'windows', title: 'Windows · instalador', detail: 'Se instala y queda en el menú de inicio. Windows 10 u 11, 64 bits.', file: `RASTER-${version}-instalador.exe` },
  { id: 'win-portable', platform: 'windows', title: 'Windows · portable', detail: 'Sin instalar: se abre directo, sirve desde una memoria USB.', file: `RASTER-${version}-portable.exe` },
  { id: 'android-celular', platform: 'android', title: 'Android · celular', detail: 'Celulares de los últimos años (64 bits). Android 7 o más nuevo.', file: `RASTER-${version}-celular-64bits.apk` },
  { id: 'android-proyector', platform: 'android', title: 'Android · proyector o TV box', detail: 'Proyectores con Android, Android TV y TV box (32 bits).', file: `RASTER-${version}-proyector-32bits.apk` },
  { id: 'android-universal', platform: 'android', title: 'Android · universal', detail: 'Si no sabes cuál: funciona en todos, pesa más.', file: `RASTER-${version}-universal.apk` },
];

function sourceOf(item: Omit<DownloadItem, 'mb'>): string {
  return join(root, 'dist', item.platform === 'windows' ? 'desktop' : 'android', item.file);
}

const downloads: DownloadItem[] = ITEMS.map((item) => {
  const src = sourceOf(item);
  return { ...item, mb: existsSync(src) ? Math.round(statSync(src).size / 1e5) / 10 : 0 };
});

/** Metadatos con la dirección del sitio (solo si existe) y copia de los instaladores. */
function site(env: Record<string, string>): Plugin {
  const siteUrl = (env.VITE_SITE_URL ?? '').trim().replace(/\/+$/, '');
  return {
    name: 'raster-site',
    // Antes que Vite: así las imágenes y los estilos de DAKART y APAGÓN se tratan como los de las demás.
    transformIndexHtml: { order: 'pre', handler(page, ctx) {
      const path = ctx.path.replace(/index\.html$/, ''), html = pageAt(ctx.path) ?? page;
      if (!siteUrl || path === '/404.html') return html;
      const url = siteUrl + path;
      const tags = [
        `<link rel="canonical" href="${url}">`,
        `<meta property="og:url" content="${url}">`,
        `<meta property="og:image" content="${siteUrl}/${shareImage(path)}">`,
        `<meta name="twitter:image" content="${siteUrl}/${shareImage(path)}">`,
      ], facts = factsFor(path, siteUrl);
      if (facts) tags.push(`<script type="application/ld+json">${JSON.stringify(facts).replace(/</g, '\\u003c')}</script>`);
      return html.replace('</head>', () => `    ${tags.join('\n    ')}\n  </head>`);
    } },
    closeBundle() {
      // Para Google: qué páginas hay. El mapa necesita la dirección completa; sin ella no se inventa.
      writeFileSync(join(outDir, 'robots.txt'), robots(siteUrl));
      if (siteUrl) writeFileSync(join(outDir, 'sitemap.xml'), sitemap(siteUrl));
      // La página de error sale en cualquier dirección: lo suyo se pide desde la raíz.
      const lost = join(outDir, '404.html'); writeFileSync(lost, readFileSync(lost, 'utf8').replace(/((?:src|href)=")\.\//g, '$1/'));
      // PULSO lista la comunidad dentro del juego (D-116). Lee de aquí dónde está la nube: la misma dirección y la misma
      // clave pública que ya van en las páginas. Así no quedan escritas en el juego ni en su repo.
      const cloud = { url: (env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, ''), key: (env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim() };
      if (cloud.url && cloud.key && !cloud.key.startsWith('sb_secret_')) writeFileSync(join(outDir, 'pulso', 'nube.json'), JSON.stringify(cloud));
      const dest = join(outDir, 'descargas', 'archivos');
      mkdirSync(dest, { recursive: true });
      for (const item of ITEMS) {
        const src = sourceOf(item);
        if (existsSync(src)) copyFileSync(src, join(dest, item.file));
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, here, 'VITE_');
  return {
    base: './', // funciona en la raíz del dominio o en una subcarpeta
    plugins: [site(env)],
    define: {
      __DOWNLOADS__: JSON.stringify(downloads),
      __VERSION__: JSON.stringify(version),
    },
    server: { host: true, port: 5180 },
    build: {
      outDir,
      emptyOutDir: true,
      rollupOptions: {
        input: {
          index: join(here, 'index.html'),
          error: join(here, '404.html'),
          ...Object.fromEntries(GAMES.map((g) => [g.id, join(here, g.id, 'index.html')])),
          descargas: join(here, 'descargas', 'index.html'),
          comunidad: join(here, 'comunidad', 'index.html'),
          'comunidad-ver': join(here, 'comunidad', 'ver', 'index.html'),
          'comunidad-preguntas': join(here, 'comunidad', 'preguntas', 'index.html'),
          'comunidad-paredes': join(here, 'comunidad', 'paredes', 'index.html'),
          'comunidad-post': join(here, 'comunidad', 'post', 'index.html'),
          'comunidad-mio': join(here, 'comunidad', 'mio', 'index.html'),
          'comunidad-revisar': join(here, 'comunidad', 'revisar', 'index.html'),
          'comunidad-eventos': join(here, 'comunidad', 'eventos', 'index.html'),
          'comunidad-avisos': join(here, 'comunidad', 'avisos', 'index.html'),
          pulso: join(here, 'pulso', 'index.html'),
          'pulso-nivel': join(here, 'pulso', 'nivel', 'index.html'),
          'pulso-publicar': join(here, 'pulso', 'publicar', 'index.html'),
          'pulso-revisar': join(here, 'pulso', 'revisar', 'index.html'),
          'pulso-publicaciones': join(here, 'pulso', 'publicaciones', 'index.html'),
          'pulso-publicacion': join(here, 'pulso', 'publicacion', 'index.html'),
          'pulso-mi-espacio': join(here, 'pulso', 'mi-espacio', 'index.html'),
          'pulso-perfil': join(here, 'pulso', 'perfil', 'index.html'),
        },
      },
    },
  };
});
