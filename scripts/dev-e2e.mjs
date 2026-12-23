// Lanzador de `pnpm dev` para las pruebas e2e (lo usa playwright.config.ts).
// Lanzado directo por Playwright, Vite a veces se queda cargando su configuración y no abre el puerto;
// pasando por este proceso intermedio (entrada cerrada, salida por tubería) arranca siempre (2026-12-04).
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// RASTER_DEMOS=1: la demo "Salto" (solo para pruebas) aparece en el catálogo.
// RASTER_SONORA_WEB: una Sonora de mentira, para probar la música sin internet (D-108).
const sonora = fileURLToPath(new URL('../tests/e2e/fixtures/sonora', import.meta.url));
const env = { ...process.env, NODE_OPTIONS: '', NODE_PATH: '', RASTER_DEMOS: '1', RASTER_SONORA_WEB: sonora };
const child = spawn('pnpm dev', { shell: true, env, stdio: ['ignore', 'pipe', 'pipe'] });
child.stdout.on('data', (d) => process.stdout.write(d));
child.stderr.on('data', (d) => process.stderr.write(d));
child.on('exit', (code) => process.exit(code ?? 0));

// Al cerrar, cerrar también todo lo que levantó (en Windows hay que matar el árbol).
function stop() {
  if (process.platform === 'win32') spawn('taskkill', ['/F', '/T', '/PID', String(child.pid)], { stdio: 'ignore' });
  else child.kill('SIGTERM');
}
for (const sig of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(sig, () => { stop(); setTimeout(() => process.exit(0), 1500); });
