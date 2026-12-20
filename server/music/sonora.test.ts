import { mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EventEmitter } from 'node:events';
import type { ChildProcess } from 'node:child_process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanState, readBridge, Sonora, sonoraApp } from './sonora.ts';

const KEY = 'a'.repeat(32);

describe('Música: lo que llega de Sonora (D-096)', () => {
  it('el archivo del puente se revisa antes de usarlo', () => {
    expect(readBridge(JSON.stringify({ port: 51234, key: KEY, pid: 9 }))).toEqual({ port: 51234, key: KEY, pid: 9 });
    expect(readBridge('no es json')).toBeNull();
    expect(readBridge(JSON.stringify({ port: 99999, key: KEY }))).toBeNull();
    expect(readBridge(JSON.stringify({ port: 5000, key: 'corta' }))).toBeNull();
    expect(readBridge(JSON.stringify({ port: 5000, key: 'z'.repeat(32) }))).toBeNull();
  });

  it('lo que suena se limpia: textos cortos, números válidos y portada solo https', () => {
    const s = cleanState({ title: 'x'.repeat(500), artists: 'Ana', cover: 'javascript:alert(1)', playing: true, positionMs: -5, durationMs: 'mucho', volume: 3, hasNext: 1 });
    expect(s!.title!.length).toBe(200);
    expect(s!.cover).toBeNull();
    expect(s!.positionMs).toBe(0);
    expect(s!.durationMs).toBe(0);
    expect(s!.volume).toBe(1);
    expect(s!.hasNext).toBe(false);
    expect(cleanState({ cover: 'https://i.ytimg.com/a.jpg' })!.cover).toBe('https://i.ytimg.com/a.jpg');
    expect(cleanState(null)).toBeNull();
  });
});

describe('Música: abrir Sonora y hablarle', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'raster-sonora-'));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  /** Un Sonora falso: al abrirlo escribe el archivo del puente y contesta con la clave. */
  function fake(opts: { writes?: boolean } = {}) {
    const calls: { url: string; key: string | null; method: string }[] = [];
    const launched: string[][] = [];
    const http = (async (url: string, init?: RequestInit) => {
      const key = new Headers(init?.headers).get('x-raster');
      calls.push({ url, key, method: init?.method ?? 'GET' });
      if (key !== KEY) return new Response('{}', { status: 403 });
      return new Response(JSON.stringify(url.endsWith('/estado') ? { title: 'Canción', artists: 'Ana', playing: true, positionMs: 1000, durationMs: 200000, volume: 0.5 } : { ok: true }), { status: 200 });
    }) as typeof fetch;
    const run = (_exe: string, args: string[]) => {
      launched.push(args);
      const file = args[0]!.slice('--raster='.length);
      if (opts.writes !== false) writeFileSync(file, JSON.stringify({ port: 40000, key: KEY, pid: 1 }));
      const child = new EventEmitter() as ChildProcess;
      Object.defineProperty(child, 'exitCode', { value: null });
      return child;
    };
    return { calls, launched, http, run, wait: async () => undefined };
  }

  it('sin sonora.exe no hay música y no se abre nada', async () => {
    const f = fake();
    const m = new Sonora({ exe: null, dataDir: dir, ...f });
    expect(m.installed).toBe(false);
    expect(await m.ensure()).toBe(false);
    expect(f.launched).toHaveLength(0);
    expect((await m.state()).available).toBe(false);
  });

  it('se abre una sola vez, con el archivo en la carpeta de datos, y responde lo que suena', async () => {
    const f = fake();
    const m = new Sonora({ exe: 'sonora.exe', dataDir: dir, ...f });
    const [a, b] = await Promise.all([m.ensure(), m.ensure()]);
    expect(a && b).toBe(true);
    expect(f.launched).toHaveLength(1);
    expect(f.launched[0]![0]).toBe(`--raster=${join(dir, 'sonora-puente.json')}`);
    const s = await m.state();
    expect(s).toMatchObject({ available: true, title: 'Canción', artists: 'Ana', playing: true, volume: 0.5 });
    expect(f.calls.every((c) => c.url.startsWith('http://127.0.0.1:40000/') && c.key === KEY)).toBe(true);
  });

  it('las órdenes van con su clave; el volumen se limita y lo desconocido no sale', async () => {
    const f = fake();
    const m = new Sonora({ exe: 'sonora.exe', dataDir: dir, ...f });
    expect(await m.order('pausa')).toBe(true);
    expect(await m.order('volumen', 7)).toBe(true);
    expect(await m.order('volumen')).toBe(false);
    expect(await m.order('salir' as never)).toBe(false);
    const posts = f.calls.filter((c) => c.method === 'POST').map((c) => c.url.replace('http://127.0.0.1:40000', ''));
    expect(posts).toEqual(['/orden/pausa', '/orden/volumen?v=1.00']);
  });

  it('si Sonora no escribe el puente, se rinde sin colgarse', async () => {
    const f = fake({ writes: false });
    const m = new Sonora({ exe: 'sonora.exe', dataDir: dir, ...f });
    expect(await m.ensure()).toBe(false);
  });

  it('al cerrar RASTER, cierra el Sonora que abrió y borra el archivo', async () => {
    const f = fake();
    const m = new Sonora({ exe: 'sonora.exe', dataDir: dir, ...f });
    await m.ensure();
    await m.close();
    expect(f.calls.at(-1)!.url).toContain('/orden/salir');
    expect(existsSync(join(dir, 'sonora-puente.json'))).toBe(false);
  });
});

describe('Sonora en la tienda (D-097)', () => {
  it('sale como app que viene con RASTER: se abre si está, y si no lo dice', () => {
    expect(sonoraApp(true)).toMatchObject({ id: 'sonora', name: 'Sonora', ready: true });
    const missing = sonoraApp(false);
    expect(missing.ready).toBe(false);
    expect(missing.description).toMatch(/no está/);
  });
});
