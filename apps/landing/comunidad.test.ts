import { describe, expect, it } from 'vitest';
import { loadCommunity, parseItems } from './comunidad.ts';

describe('comunidad en la web', () => {
  it('toma solo filas con forma y corrige lo raro', () => {
    const items = parseItems([
      { id: 'a', title: 'Neón', author: 'Ana', media: 'video', license: 'cc0', preview_path: 'u/a.jpg', downloads: 3 },
      { id: 'b', title: 'x'.repeat(90), author: null, media: 'otra', license: 'nada', downloads: -2 },
      { title: 'sin id' },
      null,
    ]);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ id: 'a', media: 'video', license: 'cc0', previewPath: 'u/a.jpg', downloads: 3 });
    expect(items[1]).toMatchObject({ title: 'x'.repeat(60), author: '', media: 'imagen', license: 'raster', previewPath: null, downloads: 0 });
    expect(parseItems({ message: 'error' })).toEqual([]);
  });

  it('pide solo lo publicado y firma las vistas previas', async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const http = (async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      if (url.includes('/rest/v1/')) return new Response(JSON.stringify([{ id: 'a', title: 'Neón', author: 'Ana', media: 'imagen', license: 'cc-by', preview_path: 'u/a.jpg' }]));
      return new Response(JSON.stringify([{ path: 'u/a.jpg', signedURL: '/object/sign/comunidad/u/a.jpg?token=t', error: null }]));
    }) as typeof fetch;
    const { items, previews } = await loadCommunity('https://x.supabase.co/', 'clave', http);
    expect(items).toHaveLength(1);
    expect(calls[0]!.url).toContain('status=eq.publicado');
    expect(calls[1]!.url).toBe('https://x.supabase.co/storage/v1/object/sign/comunidad');
    expect(JSON.parse(String(calls[1]!.init?.body))).toEqual({ expiresIn: 3600, paths: ['u/a.jpg'] });
    expect(previews.get('u/a.jpg')).toBe('https://x.supabase.co/storage/v1/object/sign/comunidad/u/a.jpg?token=t');
  });
});
