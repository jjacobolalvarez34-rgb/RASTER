import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { SCREEN_PORT, SERVER_PORT } from '@raster/shared';

export default defineConfig({
  // .env.local vive en la raíz del repositorio (datos públicos de Supabase para la cuenta, D-027).
  envDir: fileURLToPath(new URL('../..', import.meta.url)),
  // host: true para que se pueda abrir desde otro equipo de la red (ej. un TV con navegador).
  // /juegos/: los juegos bajados de la tienda (D-032) los sirve el servidor; mismo origen que la pantalla.
  server: { host: true, port: SCREEN_PORT, strictPort: true, proxy: { '/juegos/': `http://localhost:${SERVER_PORT}`, '/espacio': `http://localhost:${SERVER_PORT}`, '/youtube/': `http://localhost:${SERVER_PORT}`, '/sala/': { target: `http://localhost:${SERVER_PORT}`, ws: true }, '/ciudades/': { target: `http://localhost:${SERVER_PORT}`, ws: true } } },
  preview: { host: true, port: SCREEN_PORT, strictPort: true },
  // Juegos invitados que vienen con RASTER y se escriben en TypeScript (RISCO, beta): una página más.
  // DAKART y APAGÓN se bajan de la tienda (D-140 y D-205). En desarrollo se sigue abriendo desde aquí.
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        risco: fileURLToPath(new URL('./invitados/risco/index.html', import.meta.url)),
      },
    },
  },
  plugins: [
    {
      name: 'sin-los-de-la-tienda',
      apply: 'build',
      writeBundle: ({ dir }) => { if (dir) for (const id of ['derrape', 'apagon']) rmSync(join(dir, 'invitados', id), { recursive: true, force: true }); },
    },
  ],
});
