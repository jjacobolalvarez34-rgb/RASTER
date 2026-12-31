// APAGÓN, la guerra de prueba: se compila aparte, en dist/apagon-guerra. No va en la web ni en la Tienda.
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  root: here('./invitados/apagon'), base: './', envDir: here('./web'), publicDir: here('./public/invitados/apagon'),
  build: { outDir: here('../../dist/apagon-guerra'), emptyOutDir: true, target: 'es2022', assetsInlineLimit: 2048, rollupOptions: { input: here('./invitados/apagon/guerra.html') } },
});
