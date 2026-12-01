import { defineConfig } from 'vite';
import { SCREEN_PORT } from '@raster/shared';

export default defineConfig({
  // host: true para que se pueda abrir desde otro equipo de la red (ej. un TV con navegador).
  server: { host: true, port: SCREEN_PORT, strictPort: true },
  preview: { host: true, port: SCREEN_PORT, strictPort: true },
});
