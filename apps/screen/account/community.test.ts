import { describe, expect, it } from 'vitest';
import { Auth, AuthError } from './auth.ts';
import { encodePack } from '@raster/shared';
import { CommunityCloud, packMedia } from './community.ts';

class Mem {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

interface Call {
  method: string;
  path: string;
  headers: Record<string, string>;
  body: unknown;
}

/** Una base de mentira: responde según la ruta y anota cada llamada. */
function setup(reply: (c: Call) => { status: number; body?: unknown }, session = true) {
  const store = new Mem();
  if (session) store.setItem('raster.sesion', JSON.stringify({ accessToken: 'A', refreshToken: 'R', expiresAt: 10_000, userId: 'u1', email: 'a@b.co' }));
  const calls: Call[] = [];
  const http = (async (url: string | URL | Request, init?: RequestInit) => {
    let body: unknown = init?.body;
    if (typeof body === 'string') body = JSON.parse(body);
    const c: Call = { method: init?.method ?? 'GET', path: String(url).replace('https://x.supabase.co', ''), headers: (init?.headers ?? {}) as Record<string, string>, body };
    calls.push(c);
    const r = reply(c);
    return new Response(r.body === undefined ? null : JSON.stringify(r.body), { status: r.status });
  }) as typeof fetch;
  const auth = new Auth('https://x.supabase.co', 'k', store, () => 0, http);
  return { cloud: new CommunityCloud(auth), calls };
}

const row = { id: 'i1', owner: 'u2', title: 'Logo', description: '', author: 'Bar', media: 'video', license: 'cc0', file_path: 'u2/a.raster', preview_path: 'u2/a.jpg', bytes: 2048, status: 'publicado', review_note: '', downloads: 3, created_at: '2026-12-14T00:00:00Z' };

describe('comunidad (D-063)', () => {
  it('lo publicado se ve sin cuenta, con filtro de tipo y búsqueda limpia', async () => {
    const { cloud, calls } = setup(() => ({ status: 200, body: [row, { bad: true }] }), false);
    const items = await cloud.list({ media: 'video', q: 'logo*,(x)' });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ id: 'i1', media: 'video', license: 'cc0', filePath: 'u2/a.raster', downloads: 3 });
    const c = calls[0]!;
    expect(c.path).toContain('status=eq.publicado');
    expect(c.path).toContain('media=eq.video');
    expect(c.path).toContain('title.ilike.*logo%20%20%20x*');
    // Sin sesión va como visitante (la clave pública).
    expect(c.headers.Authorization).toBe('Bearer k');
  });

  it('publicar sube el archivo y la vista previa a la carpeta propia y queda en revisión', async () => {
    const { cloud, calls } = setup(() => ({ status: 200, body: {} }));
    await cloud.publish({ title: '  Mi   logo ', description: 'x', author: 'Ana', media: 'imagen', license: 'cc-by', pack: new Uint8Array([1, 2, 3]), preview: new Blob(['j']) });
    const [file, preview, insert] = calls;
    expect(file!.path).toMatch(/^\/storage\/v1\/object\/comunidad\/u1\/[0-9a-f-]+\.raster$/);
    expect(file!.headers['Content-Type']).toBe('application/x-raster');
    expect(preview!.path).toMatch(/^\/storage\/v1\/object\/comunidad\/u1\/[0-9a-f-]+\.jpg$/);
    expect(preview!.headers['Content-Type']).toBe('image/jpeg');
    expect(insert!.path).toBe('/rest/v1/community_items');
    expect(insert!.body).toMatchObject({ owner: 'u1', kind: 'arte', title: 'Mi logo', author: 'Ana', media: 'imagen', license: 'cc-by', bytes: 3 });
    expect((insert!.body as { file_path: string }).file_path).toBe(file!.path.replace('/storage/v1/object/comunidad/', ''));
  });

  it('si la base no deja anotarla (sin Pro), borra los archivos que subió y avisa', async () => {
    const { cloud, calls } = setup((c) => (c.path === '/rest/v1/community_items' ? { status: 403, body: { code: '42501', message: 'new row violates row-level security policy' } } : { status: 200, body: {} }));
    await expect(cloud.publish({ title: 'a', description: '', author: 'b', media: 'cartel', license: 'raster', pack: new Uint8Array([1]), preview: null })).rejects.toThrow(/Pro/);
    const del = calls.at(-1)!;
    expect(del.method).toBe('DELETE');
    expect(del.path).toBe('/storage/v1/object/comunidad');
    expect((del.body as { prefixes: string[] }).prefixes).toHaveLength(1);
  });

  it('publicar pide nombre y firma', async () => {
    const { cloud, calls } = setup(() => ({ status: 200 }));
    await expect(cloud.publish({ title: ' ', description: '', author: 'b', media: 'cartel', license: 'raster', pack: new Uint8Array([1]), preview: null })).rejects.toBeInstanceOf(AuthError);
    await expect(cloud.publish({ title: 'a', description: '', author: '  ', media: 'cartel', license: 'raster', pack: new Uint8Array([1]), preview: null })).rejects.toThrow(/firmar/);
    expect(calls).toHaveLength(0);
  });

  it('las vistas previas salen firmadas (el depósito es privado)', async () => {
    const { cloud, calls } = setup((c) =>
      c.path.startsWith('/storage/v1/object/sign/') ? { status: 200, body: [{ path: 'u2/a.jpg', signedURL: '/object/sign/comunidad/u2/a.jpg?token=t', error: null }] } : { status: 200, body: [row] },
    );
    const map = await cloud.previews(await cloud.list());
    expect(map.get('u2/a.jpg')).toBe('https://x.supabase.co/storage/v1/object/sign/comunidad/u2/a.jpg?token=t');
    expect(calls[1]).toMatchObject({ method: 'POST', path: '/storage/v1/object/sign/comunidad', body: { expiresIn: 3600, paths: ['u2/a.jpg'] } });
  });

  it('bajar cuenta la descarga y moderar cambia el estado', async () => {
    const { cloud, calls } = setup(() => ({ status: 200, body: {} }));
    const item = (await setup(() => ({ status: 200, body: [row] })).cloud.list())[0]!;
    await cloud.download(item);
    expect(calls[0]!.path).toBe('/storage/v1/object/authenticated/comunidad/u2/a.raster');
    await Promise.resolve();
    expect(calls[1]).toMatchObject({ method: 'POST', path: '/rest/v1/rpc/comunidad_bajada', body: { item: 'i1' } });
    await cloud.review(item, 'rechazado', ' No es tuyo ');
    expect(calls.at(-1)).toMatchObject({ method: 'PATCH', path: '/rest/v1/community_items?id=eq.i1', body: { status: 'rechazado', review_note: 'No es tuyo' } });
  });

  it('saca el video de verdad de un .raster para verlo en movimiento en el detalle', () => {
    const mp4 = Uint8Array.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 1, 2, 3]);
    const pack = encodePack({ kind: 'arte', name: 'Ramo', author: 'Ana', created: '2026-12-21T00:00:00Z', data: {}, files: [mp4] });
    expect(packMedia(pack)).toEqual({ mime: 'video/mp4', bytes: mp4 });
    expect(packMedia(encodePack({ kind: 'arte', name: 'Vacío', author: '', created: '', data: {}, files: [] }))).toBeNull();
    expect(packMedia(Uint8Array.from([1, 2, 3]))).toBeNull();
  });
});
