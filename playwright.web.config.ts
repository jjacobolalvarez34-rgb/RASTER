import base from './playwright.config.ts';
import { defineConfig } from '@playwright/test';

/**
 * Prueba de la web YA COMPILADA (dist/landing), tal como la sirve el alojamiento: sin servidor de
 * RASTER ni Vite. Antes hay que compilarla: `pnpm --filter ./apps/landing build`.
 */
export default defineConfig({
  ...base,
  testDir: 'tests/web',
  globalSetup: undefined,
  webServer: { command: 'node scripts/serve-landing.mjs 4180', url: 'http://localhost:4180/', reuseExistingServer: false, timeout: 20_000, env: { NODE_OPTIONS: '', NODE_PATH: '' } },
});
