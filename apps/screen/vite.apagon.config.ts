// APAGÓN en el catálogo (D-205): en la web va incluido y en el programa se baja de la Tienda, como DAKART.
// Compila la página sola, con rutas relativas, en dist/juegos/apagon/. De ahí la empaca `pnpm tienda`, y
// `pnpm apagon` la abre suelta.
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: here('./invitados/apagon'),
  base: './',
  // De .env.local solo entran las direcciones públicas de las salas y de la web, nunca las de la cuenta.
  envDir: here('../..'),
  envPrefix: ['VITE_SALA_URL', 'VITE_SITE_URL'],
  // raster.json queda en la raíz del paquete.
  publicDir: here('./public/invitados/apagon'),
  build: { outDir: here('../../dist/juegos/apagon'), emptyOutDir: true, target: 'es2022', assetsInlineLimit: 2048 },
});
