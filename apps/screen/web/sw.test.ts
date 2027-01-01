// El modo sin internet (web/app/sw.js): con red manda lo publicado; sin red, lo guardado.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const SOURCE = readFileSync(new URL('./app/sw.js', import.meta.url), 'utf8').replace('__FILES__', '[]');
const HOME = 'https://raster.test/jugar/';
type Answer = { ok: boolean; status: number; type: string; body: string; clone(): Answer };
const answer = (body: string, status = 200, type = 'basic'): Answer => ({ ok: status === 200, status, type, body, clone: () => answer(body, status, type) });

/** Abre `url` con PULSO viejo ya guardado y una red que contesta `net`. */
async function open(url: string, net: () => Promise<Answer>): Promise<{ got: Answer; stored: Map<string, Answer> }> {
  const stored = new Map([[`${HOME}invitados/pulso/`, answer('viejo')]]);
  const on: Record<string, (e: unknown) => void> = {};
  const cache = { match: async (k: string) => stored.get(k), put: async (k: string, v: Answer) => void stored.set(k, v) };
  const self = { location: new URL(`${HOME}sw.js`), addEventListener: (k: string, f: (e: unknown) => void) => (on[k] = f) };
  runInNewContext(SOURCE, { self, URL, Promise, setTimeout: () => 0, caches: { open: async () => cache }, fetch: net, Request: class {} });
  const waits: Promise<unknown>[] = [];
  let got: Promise<Answer> | undefined;
  on.fetch!({ request: { method: 'GET', mode: 'navigate', url, headers: new Map() }, waitUntil: (p: Promise<unknown>) => waits.push(p), respondWith: (p: Promise<Answer>) => (got = p) });
  const result = await got!;
  await Promise.all(waits);
  await new Promise((ok) => setImmediate(ok));
  return { got: result, stored };
}

describe('modo sin internet de la web', () => {
  it('la redirección de index.html se entrega, no la versión guardada', async () => {
    const { got } = await open(`${HOME}invitados/pulso/index.html`, async () => answer('', 0, 'opaqueredirect'));
    expect(got.type).toBe('opaqueredirect');
  });
  it('con red abre lo último y lo guarda', async () => {
    const { got, stored } = await open(`${HOME}invitados/pulso/`, async () => answer('nuevo'));
    expect(got.body).toBe('nuevo');
    expect(stored.get(`${HOME}invitados/pulso/`)!.body).toBe('nuevo');
  });
  it('sin red, o con la página caída, abre lo guardado', async () => {
    expect((await open(`${HOME}invitados/pulso/index.html`, () => Promise.reject(new Error('sin red')))).got.body).toBe('viejo');
    expect((await open(`${HOME}invitados/pulso/`, async () => answer('', 503))).got.body).toBe('viejo');
  });
});
