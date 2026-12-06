// `process` para el servidor de RASTER dentro de la página.
const proc = {
  env: { RASTER_DATA_DIR: '/raster/datos', RASTER_VENUE: 'web' } as Record<string, string | undefined>,
  argv: [] as string[],
  platform: 'browser',
  versions: {} as Record<string, string>,
  on: () => proc,
  exit: () => undefined,
  cwd: () => '/raster',
  memoryUsage: () => ({ rss: 0, heapUsed: 0, heapTotal: 0, external: 0, arrayBuffers: 0 }),
  uptime: () => performance.now() / 1000,
  hrtime: Object.assign(() => [0, 0], { bigint: () => BigInt(Math.round(performance.now() * 1e6)) }),
  nextTick: (fn: (...a: unknown[]) => void, ...a: unknown[]) => queueMicrotask(() => fn(...a)),
};
(globalThis as unknown as { process: typeof proc }).process ??= proc;
export default proc;
