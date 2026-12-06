import { defineConfig } from 'vitest/config';

// pnpm test:paredes: el simulador de paredes (D-034), aparte porque es lento (unos 2 minutos).
// Prueba con la física de verdad que cada nivel generado se puede pasar.
export default defineConfig({
  test: {
    include: ['packages/**/*.paredes.ts'],
    testTimeout: 300_000,
  },
});
