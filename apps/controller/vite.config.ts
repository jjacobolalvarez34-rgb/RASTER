import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { CONTROLLER_PORT } from '@raster/shared';

export default defineConfig(({ command }) => ({
  // En RASTER ONE el control vive en /c/ del mismo puerto que la pantalla (D-017).
  base: command === 'build' ? '/c/' : '/',
  // host: true para que los celulares de la red local puedan abrirlo.
  server: { host: true, port: CONTROLLER_PORT, strictPort: true },
  preview: { host: true, port: CONTROLLER_PORT, strictPort: true },
  // Dos páginas: el control (/) y el panel del operador (/operador/), mismo puerto (D-013).
  build: {
    rollupOptions: {
      input: {
        control: resolve(import.meta.dirname, 'index.html'),
        operador: resolve(import.meta.dirname, 'operador/index.html'),
        imprimir: resolve(import.meta.dirname, 'operador/imprimir.html'),
      },
    },
  },
}));
