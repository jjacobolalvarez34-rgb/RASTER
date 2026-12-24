import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { UpdateState } from '@raster/shared';
import { DOWNLOADS, isNewer, pickUpdate, Updater, type UpdateKind } from './update.ts';

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const data = Buffer.from('instalador de mentira'.repeat(500));
const sha = createHash('sha256').update(data).digest('hex');
const release = (tag: string, over: object = {}, asset: object = {}) => ({
  tag_name: tag,
  draft: false,
  prerelease: false,
  assets: ['instalador.exe', 'celular-64bits.apk', 'linux-x64.tar.gz'].map((f) => ({
    name: `RASTER-${tag}-${f}`,
    size: data.length,
    digest: `sha256:${sha}`,
    browser_download_url: `${DOWNLOADS}${tag}/RASTER-${tag}-${f}`,
    ...asset,
  })),
  ...over,
});

describe('versión nueva', () => {
  it('compara números, no letras', () => {
    expect(isNewer('0.10.0', '0.9.9')).toBe(true);
    expect(isNewer('0.6.1', '0.6.1')).toBe(false);
    expect(isNewer('0.6.0', '0.6.1')).toBe(false);
    expect(isNewer('juegos', '0.6.1')).toBe(false);
  });

  it('elige la más nueva y el archivo de cada aparato, sin confundirse con "juegos"', () => {
    const list = [release('juegos'), release('0.6.2'), release('0.7.0'), release('0.6.1')];
    expect(pickUpdate(list, '0.6.1', 'instalador')?.file).toBe('RASTER-0.7.0-instalador.exe');
    expect(pickUpdate(list, '0.6.1', 'android-64')?.file).toBe('RASTER-0.7.0-celular-64bits.apk');
    expect(pickUpdate(list, '0.7.0', 'instalador')).toBeNull();
  });

  it('no ofrece borradores, versiones de prueba, sin huella, ni archivos de otra parte', () => {
    const no = [
      release('0.7.0', { draft: true }),
      release('0.7.0', { prerelease: true }),
      release('0.7.0', {}, { digest: null }),
      release('0.7.0', {}, { browser_download_url: 'https://otra.parte/RASTER.exe' }),
      release('0.7.0', { assets: [] }),
    ];
    for (const r of no) expect(pickUpdate([r], '0.6.1', 'instalador')).toBeNull();
    expect(pickUpdate({ message: 'rate limit' }, '0.6.1', 'instalador')).toBeNull();
  });
});

function updater(body: Buffer, kind: UpdateKind | null = 'instalador') {
  const dir = mkdtempSync(join('.tmp', 'actualizar-'));
  dirs.push(dir);
  const seen: UpdateState[] = [];
  let asked = 0;
  const u = new Updater({
    current: '0.6.1',
    kind,
    dir,
    onChange: (s) => seen.push(s),
    fetchImpl: (async (url: string) => {
      asked++;
      return String(url).startsWith(DOWNLOADS) ? new Response(new Uint8Array(body)) : Response.json([release('0.6.2')]);
    }) as typeof fetch,
  });
  return { u, dir, seen, asked: () => asked };
}

describe('bajar la versión nueva', () => {
  it('avisa, baja, comprueba y queda lista', async () => {
    const { u, dir, seen } = updater(data);
    await u.check();
    expect(u.view()).toMatchObject({ phase: 'hay', version: '0.6.2', current: '0.6.1' });
    expect(u.ready()).toBeNull();
    await u.download();
    expect(seen.at(-1)).toMatchObject({ phase: 'lista', pct: 100 });
    expect(u.ready()).toEqual({ file: join(dir, 'RASTER-0.6.2-instalador.exe'), version: '0.6.2', kind: 'instalador' });
    expect(readFileSync(u.ready()!.file).equals(data)).toBe(true);
  });

  it('un archivo cambiado o incompleto no se instala, y se puede volver a intentar', async () => {
    const changed = Buffer.from(data);
    changed[10] = 0;
    for (const bad of [changed, data.subarray(0, 100)]) {
      const { u, dir } = updater(bad);
      await u.check();
      await u.download();
      expect(u.view().phase).toBe('error');
      expect(u.ready()).toBeNull();
      expect(existsSync(join(dir, 'RASTER-0.6.2-instalador.exe'))).toBe(false);
      expect(existsSync(join(dir, 'RASTER-0.6.2-instalador.exe.parte'))).toBe(false);
    }
  });

  it('si ya estaba bajada no la baja otra vez, y borra las viejas', async () => {
    const { u, dir } = updater(data);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'RASTER-0.6.2-instalador.exe'), data);
    writeFileSync(join(dir, 'RASTER-0.6.0-instalador.exe'), 'vieja');
    await u.check();
    expect(u.view().phase).toBe('lista');
    expect(existsSync(join(dir, 'RASTER-0.6.0-instalador.exe'))).toBe(false);
  });

  it('en desarrollo no pregunta nada', async () => {
    const { u, asked } = updater(data, null);
    await u.check();
    expect(asked()).toBe(0);
    expect(u.view().phase).toBe('nada');
  });
});
