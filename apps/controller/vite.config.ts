import { defineConfig } from 'vite';
import { CONTROLLER_PORT } from '@raster/shared';

export default defineConfig({
  // host: true para que los celulares de la red local puedan abrirlo.
  server: { host: true, port: CONTROLLER_PORT, strictPort: true },
  preview: { host: true, port: CONTROLLER_PORT, strictPort: true },
});
