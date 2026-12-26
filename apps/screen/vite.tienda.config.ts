// Juegos de la tienda que se escriben en este repositorio (D-140). Hoy, DAKART.
// Compila la página del juego sola, con rutas relativas, en dist/juegos/derrape/; de ahí la empaca `pnpm tienda`.
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: here('./invitados/derrape'),
  base: './',
  // De .env.local solo entran las direcciones públicas de las salas y de la web, nunca las de la cuenta.
  envDir: here('../..'),
  envPrefix: ['VITE_SALA_URL', 'VITE_SITE_URL'],
  // raster.json e icono.svg quedan en la raíz del paquete.
  publicDir: here('./public/invitados/derrape'),
  build: { outDir: here('../../dist/juegos/derrape'), emptyOutDir: true, target: 'es2022' },
  plugins: [{ name: 'icono-propio', transformIndexHtml: { order: 'pre', handler: (html) => html.replace('/invitados/derrape/icono.svg', './icono.svg') } }],
});
