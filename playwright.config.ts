import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

// Los perfiles temporales del navegador van dentro del repo (.tmp/, ignorado por git),
// no en la carpeta temporal del sistema. Los procesos hijos heredan estas variables.
const root = dirname(fileURLToPath(import.meta.url));
const tmp = join(root, '.tmp', 'playwright');
mkdirSync(tmp, { recursive: true });
process.env.TEMP = tmp;
process.env.TMP = tmp;
process.env.TMPDIR = tmp;

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: '.tmp/test-results',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    // Chrome instalado en el equipo: no hace falta descargar navegadores.
    channel: 'chrome',
    headless: true,
  },
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:5174',
    reuseExistingServer: true,
    timeout: 60_000,
    // Playwright pasa su propio cargador de TypeScript en NODE_OPTIONS; heredado, cuelga el
    // arranque de Vite (--configLoader runner). Los procesos de pnpm dev no lo necesitan.
    env: { NODE_OPTIONS: '' },
  },
});
