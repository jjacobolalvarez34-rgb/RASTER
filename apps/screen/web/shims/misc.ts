// node:url, node:os, node:crypto, node:http y node:zlib para la versión web: lo mínimo que usa el
// servidor de RASTER. Sin red local (no hay celulares en la versión web) y sin tienda.

/** El servidor calcula sus carpetas desde su propio archivo: en la web vive en /raster/server. */
export const fileURLToPath = (_u: unknown): string => '/raster/server/index.ts';
export const pathToFileURL = (p: string) => new URL(`file://${p}`);

export const networkInterfaces = () => ({});

export function randomInt(a: number, b?: number): number {
  const [lo, hi] = b === undefined ? [0, a] : [a, b];
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return lo + (buf[0]! % (hi - lo));
}
export const randomUUID = (): string => crypto.randomUUID();
/** Lo justo para la ficha de archivos .raster del servidor (randomBytes(n).toString('hex')). */
export function randomBytes(n: number): { toString(enc: 'hex'): string } {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return { toString: () => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('') };
}
export function createHash(): never {
  throw new Error('La tienda de juegos no está en la versión web.');
}

export function createServer() {
  return {
    listen(_port: number, _host: string, cb?: () => void) {
      queueMicrotask(() => cb?.());
      return this;
    },
    on() {
      return this;
    },
    close(cb?: () => void) {
      cb?.();
    },
  };
}

export function deflateRawSync(): never {
  throw new Error('Sin zlib en la versión web.');
}
export const inflateRawSync = deflateRawSync;
