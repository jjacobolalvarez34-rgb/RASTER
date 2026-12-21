import { describe, expect, it } from 'vitest';
import { fetchRaster, fileName, packMedia, listQuery, loadCommunity, loadItem, parseItems, readFilters, writeFilters } from './comunidad.ts';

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

  it('lee y escribe los filtros de la dirección, y corrige lo raro', () => {
    expect(readFilters('?q=%20ne%C3%B3n%20&tipo=video&orden=bajados')).toEqual({ q: 'neón', media: 'video', order: 'bajados' });
    expect(readFilters('?tipo=virus&orden=x')).toEqual({ q: '', media: '', order: 'recientes' });
    expect(writeFilters({ q: '', media: '', order: 'recientes' })).toBe('');
    expect(writeFilters({ q: 'luz', media: 'cartel', order: 'titulo' })).toBe('?q=luz&tipo=cartel&orden=titulo');
  });

  it('la consulta: solo lo publicado, tipo, búsqueda sin caracteres de la consulta, orden y página', () => {
    const q = listQuery({ q: 'neón,(x)*', media: 'imagen', order: 'bajados' }, 24, 48);
    expect(q).toContain('status=eq.publicado');
    expect(q).toContain('media=eq.imagen');
    expect(decodeURIComponent(q)).toContain('or=(title.ilike.*neón x*,author.ilike.*neón x*)');
    expect(q).toContain('order=downloads.desc,published_at.desc');
    expect(q).toContain('limit=24&offset=48');
    expect(listQuery({ q: '', media: '', order: 'recientes' }, 500)).toContain('limit=48');
  });

  it('una creación por su id (y nada con un id raro)', async () => {
    const http = (async (url: string) => {
      if (url.includes('/rest/v1/')) return new Response(JSON.stringify([{ id: '11111111-2222-3333-4444-555555555555', title: 'Rayo', author: 'Ana', media: 'animacion', license: 'cc0', file_path: 'u/r.raster', bytes: 2048 }]));
      return new Response('[]');
    }) as typeof fetch;
    const r = await loadItem('https://x.supabase.co', 'k', '11111111-2222-3333-4444-555555555555', http);
    expect(r?.item).toMatchObject({ title: 'Rayo', filePath: 'u/r.raster', bytes: 2048 });
    expect(await loadItem('https://x.supabase.co', 'k', '1 or 1=1', http)).toBeNull();
  });

  it('baja el archivo firmado y cuenta la descarga', async () => {
    const calls: string[] = [];
    const http = (async (url: string, init?: RequestInit) => {
      calls.push(`${init?.method ?? 'GET'} ${url}`);
      if (url.endsWith('/object/sign/comunidad')) return new Response(JSON.stringify([{ path: 'u/r.raster', signedURL: '/object/sign/comunidad/u/r.raster?token=t', error: null }]));
      if (url.includes('token=t')) return new Response('RASTER');
      return new Response('', { status: 204 });
    }) as typeof fetch;
    const item = parseItems([{ id: 'a', title: 'Rayo', file_path: 'u/r.raster' }])[0]!;
    const blob = await fetchRaster('https://x.supabase.co', 'k', item, http);
    expect(await blob?.text()).toBe('RASTER');
    await new Promise((r) => setTimeout(r, 0));
    expect(calls.at(-1)).toBe('POST https://x.supabase.co/rest/v1/rpc/comunidad_bajada');
    expect(await fetchRaster('https://x.supabase.co', 'k', { ...item, filePath: null }, http)).toBeNull();
  });

  it('nombre del archivo: sin tildes ni caracteres raros', () => {
    expect(fileName('Año Nuevo: ¡fiesta!')).toBe('Ano-Nuevo-fiesta.raster');
    expect(fileName('***')).toBe('creacion.raster');
  });

  it('saca el video de un archivo .raster para verlo en la página', () => {
    const enc = new TextEncoder();
    const json = enc.encode(JSON.stringify({ formato: 'raster', tipo: 'arte', archivos: [3, 12] }));
    const mp4 = Uint8Array.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
    const head = Uint8Array.from([0x52, 0x41, 0x53, 0x54, 0x45, 0x52, 0x50, 0x4b, 1, json.length & 255, json.length >> 8, 0, 0]);
    const pack = new Uint8Array([...head, ...json, 1, 2, 3, ...mp4]);
    const m = packMedia(pack);
    expect(m?.mime).toBe('video/mp4');
    expect([...m!.bytes]).toEqual([...mp4]);
    expect(packMedia(new Uint8Array([1, 2, 3]))).toBeNull();
    expect(packMedia(pack.subarray(0, pack.length - 4))).toBeNull();
  });
});
