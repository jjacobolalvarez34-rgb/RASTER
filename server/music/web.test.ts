import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findSonoraWeb, ownRequest, SonoraWeb } from './web.ts';

const dir = mkdtempSync(join(tmpdir(), 'raster-sonora-'));
beforeAll(() => {
  mkdirSync(join(dir, 'assets'));
  writeFileSync(join(dir, 'index.html'), '<title>Sonora</title>');
  writeFileSync(join(dir, 'assets', 'a.js'), 'let a');
  writeFileSync(join(dir, '_worker.mjs'), "export default { fetch: async (r) => new Response(new URL(r.url).pathname + ' ' + r.method + ' ' + (await r.text()), { status: 206, headers: { 'x-range': r.headers.get('range') ?? '', 'x-cookie': r.headers.get('cookie') ?? '' } }) };");
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** fetch no deja cambiar el Host: se pide a mano. */
function raw(url: string, headers: Record<string, string>): Promise<number> {
  return new Promise((ok, fail) => {
    request(url, { headers }, (r) => {
      r.resume();
      ok(r.statusCode ?? 0);
    })
      .on('error', fail)
      .end();
  });
}

describe('Sonora web dentro de RASTER (D-108)', () => {
  it('solo cuenta si está completa', () => {
    expect(findSonoraWeb([undefined, join(dir, 'assets'), dir])).toBe(dir);
    expect(findSonoraWeb([join(dir, 'nada')])).toBeNull();
  });

  it('contesta desde el servidor sin abrir puerto, y apagada no contesta', async () => {
    const web = new SonoraWeb(dir, 0);
    const r = await web.ask('/api/stream/x', { headers: { range: 'bytes=0-9' } });
    expect(await r!.text()).toContain('/api/stream/x GET');
    expect(r!.headers.get('x-range')).toBe('bytes=0-9');
    expect(await new SonoraWeb(null).ask('/api/stream/x')).toBeNull();
  });

  it('sirve la página, sus rutas y la API; y a nadie más', async () => {
    const web = new SonoraWeb(dir, 0);
    const url = (await web.start())!;
    expect(await web.start()).toBe(url); // la segunda vez es la misma
    expect(await (await fetch(url)).text()).toContain('Sonora');
    expect(await (await fetch(`${url}search?q=x`)).text()).toContain('Sonora');
    expect(await (await fetch(`${url}assets/a.js`)).text()).toBe('let a');
    expect((await fetch(`${url}_worker.mjs`)).status).toBe(404);
    const api = await fetch(`${url}api/yt/search`, { method: 'POST', body: '{"q":1}', headers: { range: 'bytes=0-9', cookie: 'secreto=1' } });
    expect(api.status).toBe(206);
    expect(await api.text()).toBe('/api/yt/search POST {"q":1}');
    expect(api.headers.get('x-range')).toBe('bytes=0-9');
    expect(api.headers.get('x-cookie')).toBe('');
    expect((await fetch(`${url}api/yt/search`, { method: 'POST', body: 'x'.repeat(70_000) }).catch(() => ({ status: 413 }))).status).toBe(413);
    expect((await fetch(`${url}api/stream/x`, { headers: { origin: 'https://otra.com' } })).status).toBe(403);
    expect(await raw(`${url}api/stream/x`, { 'sec-fetch-site': 'cross-site' })).toBe(403);
    expect(await raw(url, { host: 'otra.com' })).toBe(403);
    await web.close();
    await expect(fetch(url)).rejects.toThrow();
  });

  it('se apaga con RASTER_MUSICA=0', async () => {
    process.env.RASTER_MUSICA = '0';
    expect(await new SonoraWeb(dir, 0).start()).toBeNull();
    delete process.env.RASTER_MUSICA;
    expect(await new SonoraWeb(null, 0).start()).toBeNull();
  });

  it('la página propia puede llamar a su API', () => {
    expect(ownRequest({ host: 'localhost:3087', origin: 'http://localhost:3087', 'sec-fetch-site': 'same-origin' }, 3087, true)).toBe(true);
  });
});
