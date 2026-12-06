import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { StoreProgress } from '@raster/shared';
import { GameStore, parseCatalog } from './store.ts';
import { readZip, safeZipPath, writeZip, type ZipFile } from './zip.ts';

const RASTER_JSON = JSON.stringify({ name: 'Salto', author: 'Ana', entry: 'index.html', players: 1, buttons: [{ action: 'a', code: 'Space', key: ' ', label: 'Saltar' }] });

function gameFiles(extra: ZipFile[] = []): ZipFile[] {
  return [
    { name: 'raster.json', data: Buffer.from(RASTER_JSON) },
    { name: 'index.html', data: Buffer.from('<!doctype html><title>Salto</title><p>hola</p>'.repeat(20)) },
    { name: 'assets/juego.js', data: Buffer.from('console.log(1)') },
    ...extra,
  ];
}

/** Una tienda de prueba en una carpeta: catálogo + paquetes. */
function shop(zips: Record<string, Buffer>, override: (g: Record<string, unknown>) => void = () => undefined) {
  const root = resolve(mkdtempSync(join('.tmp', 'tienda-')));
  const pub = join(root, 'publicado');
  mkdirSync(pub, { recursive: true });
  const games = Object.entries(zips).map(([id, zip]) => {
    writeFileSync(join(pub, `${id}-1.0.0.zip`), zip);
    const g: Record<string, unknown> = { id, name: id.toUpperCase(), version: '1.0.0', file: `${id}-1.0.0.zip`, size: zip.length, sha256: createHash('sha256').update(zip).digest('hex'), description: 'Prueba', players: '1 jugador' };
    override(g);
    return g;
  });
  writeFileSync(join(pub, 'catalogo.json'), JSON.stringify({ version: 1, games }));
  const store = new GameStore(join(root, 'datos', 'juegos'), pathToFileURL(join(pub, 'catalogo.json')).href);
  return { root, pub, store };
}

describe('tienda de juegos (D-032)', () => {
  it('el .zip va y vuelve igual (guardado y comprimido)', () => {
    const files = gameFiles();
    const back = readZip(writeZip(files));
    expect(back.map((f) => f.name)).toEqual(files.map((f) => f.name));
    back.forEach((f, i) => expect(f.data.equals(files[i]!.data)).toBe(true));
  });

  it('rechaza rutas que se salen de la carpeta del juego', () => {
    expect(safeZipPath('../../Windows/x.dll')).toBeNull();
    expect(safeZipPath('/etc/passwd')).toBeNull();
    expect(safeZipPath('C:/x')).toBeNull();
    expect(safeZipPath('a\\..\\..\\b')).toBeNull();
    expect(safeZipPath('./assets/a.js')).toBe('assets/a.js');
    expect(() => readZip(writeZip([{ name: '../fuera.txt', data: Buffer.from('x') }]))).toThrow(/ruta no permitida/);
    expect(() => readZip(Buffer.from('no soy un zip'))).toThrow(/no es un archivo .zip/);
  });

  it('el catálogo se limpia: lo inválido se salta', () => {
    const ok = { id: 'salto', name: 'Salto', version: '1.0.0', file: 'salto.zip', size: 10, sha256: 'a'.repeat(64) };
    const games = parseCatalog({ games: [ok, { ...ok, id: '../x' }, { ...ok, id: 'b', file: '../b.zip' }, { ...ok, id: 'c', sha256: 'zz' }, { ...ok }] });
    expect(games.map((g) => g.id)).toEqual(['salto']);
    expect(() => parseCatalog({})).toThrow();
  });

  it('baja, revisa e instala; queda la versión; se quita', async () => {
    const { store } = shop({ salto: writeZip(gameFiles()) });
    const list = await store.list();
    expect(list.games).toHaveLength(1);
    expect(list.games[0]!.installed).toBeNull();
    const steps: StoreProgress[] = [];
    const game = await store.install('salto', (p) => steps.push(p));
    expect(game).toMatchObject({ id: 'salto', name: 'Salto', source: 'tienda' });
    expect(steps.at(-1)!.state).toBe('listo');
    expect(existsSync(join(store.dir, 'salto', 'assets', 'juego.js'))).toBe(true);
    expect(store.versionOf('salto')).toBe('1.0.0');
    expect(store.installed().map((g) => g.id)).toEqual(['salto']);
    expect((await store.list()).games[0]!.installed).toBe('1.0.0');
    expect(await store.remove('salto')).toBe(true);
    expect(store.installed()).toHaveLength(0);
    expect(await store.remove('../..')).toBe(false);
  });

  it('un paquete con una carpeta arriba (pulso/index.html) también sirve', async () => {
    const files = gameFiles().map((f) => ({ ...f, name: `salto/${f.name}` }));
    const { store } = shop({ salto: writeZip(files) });
    await store.install('salto');
    expect(existsSync(join(store.dir, 'salto', 'index.html'))).toBe(true);
  });

  it('si la huella no coincide no instala nada y el juego de antes sigue igual', async () => {
    const good = shop({ salto: writeZip(gameFiles()) });
    await good.store.install('salto');
    const before = readFileSync(join(good.store.dir, 'salto', 'index.html'));
    // Ahora el catálogo dice otra huella para el mismo archivo.
    const cat = JSON.parse(readFileSync(join(good.pub, 'catalogo.json'), 'utf8'));
    cat.games[0].sha256 = 'b'.repeat(64);
    writeFileSync(join(good.pub, 'catalogo.json'), JSON.stringify(cat));
    const fresh = new GameStore(good.store.dir, good.store.catalogUrl);
    const steps: StoreProgress[] = [];
    await expect(fresh.install('salto', (p) => steps.push(p))).rejects.toThrow(/huella/);
    expect(steps.at(-1)).toMatchObject({ state: 'error' });
    expect(readFileSync(join(good.store.dir, 'salto', 'index.html')).equals(before)).toBe(true);
  });

  it('sin raster.json válido no se instala', async () => {
    const bad = gameFiles().filter((f) => f.name !== 'raster.json');
    const { store } = shop({ salto: writeZip(bad) });
    await expect(store.install('salto')).rejects.toThrow(/raster.json/);
    expect(store.installed()).toHaveLength(0);
  });

  it('sin internet: la lista dice por qué y muestra lo que ya está bajado', async () => {
    const offline = (() => Promise.reject(new TypeError('fetch failed'))) as unknown as typeof fetch;
    const store = new GameStore(resolve(mkdtempSync(join('.tmp', 'tienda-'))), 'https://ejemplo.invalid/catalogo.json', offline);
    const list = await store.list();
    expect(list).toMatchObject({ games: [], installed: [], offline: true, error: 'Sin conexión a internet' });
  });

  it('catálogo sin publicar (404): lo dice en palabras simples, sin el número', async () => {
    const missing = (() => Promise.resolve(new Response('no', { status: 404 }))) as unknown as typeof fetch;
    const store = new GameStore(resolve(mkdtempSync(join('.tmp', 'tienda-'))), 'https://ejemplo.invalid/catalogo.json', missing);
    const list = await store.list();
    expect(list.offline).toBeFalsy();
    expect(list.error).toBe('Tienda: todavía no hay juegos publicados. Vuelve a intentarlo más tarde');
  });
});
