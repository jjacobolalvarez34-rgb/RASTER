// APAGÓN va por su cuenta (D-198): es un juego de una persona en el navegador, no entra al catálogo de RASTER.
// Compila la página sola, con rutas relativas, en dist/juegos/apagon/. Se abre con `pnpm apagon`.
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: here('./invitados/apagon'),
  base: './',
  // Sin .env: no lleva ningún dato del dueño.
  envDir: here('./web'),
  publicDir: false,
  build: { outDir: here('../../dist/juegos/apagon'), emptyOutDir: true, target: 'es2022', assetsInlineLimit: 2048 },
});
