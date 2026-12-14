import { describe, expect, it } from 'vitest';
import { Auth, AuthError } from './auth.ts';
import { VenueCloud } from './venues.ts';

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
    const c: Call = {
      method: init?.method ?? 'GET',
      path: String(url).replace('https://x.supabase.co', ''),
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    };
    calls.push(c);
    const r = reply(c);
    return new Response(r.body === undefined ? null : JSON.stringify(r.body), { status: r.status });
  }) as typeof fetch;
  const auth = new Auth('https://x.supabase.co', 'k', store, () => 0, http);
  return { cloud: new VenueCloud(auth), calls };
}

describe('lugar en la nube (D-060)', () => {
  it('guarda con la sesión, reemplazando el del mismo nombre', async () => {
    const { cloud, calls } = setup(() => ({ status: 201 }));
    await cloud.save('  Bar Uno ', { montajes: [{ id: 'm1' }] });
    const c = calls[0]!;
    expect(c.method).toBe('POST');
    expect(c.path).toBe('/rest/v1/venues?on_conflict=owner,name');
    expect(c.headers.Authorization).toBe('Bearer A');
    expect(c.headers.Prefer).toContain('merge-duplicates');
    expect(c.body).toMatchObject({ owner: 'u1', name: 'Bar Uno', data: { montajes: [{ id: 'm1' }] } });
  });

  it('lista y trae lo guardado', async () => {
    const { cloud, calls } = setup((c) =>
      c.path.includes('select=name')
        ? { status: 200, body: [{ name: 'Bar Uno', updated_at: '2026-12-14T02:00:00Z' }, { nada: 1 }] }
        : { status: 200, body: [{ data: { montajes: [] } }] },
    );
    expect(await cloud.list()).toEqual([{ name: 'Bar Uno', updatedAt: '2026-12-14T02:00:00Z' }]);
    expect(await cloud.load('Bar Uno & Co')).toEqual({ montajes: [] });
    expect(calls[1]!.path).toContain('name=eq.Bar%20Uno%20%26%20Co');
  });

  it('sin sesión, sin Pro o sin la tabla, avisa en palabras claras', async () => {
    await expect(setup(() => ({ status: 200 }), false).cloud.list()).rejects.toThrow('Entra a tu cuenta');
    const rls = setup(() => ({ status: 403, body: { code: '42501', message: 'new row violates row-level security policy for table "venues"' } }));
    await expect(rls.cloud.save('Bar', {})).rejects.toThrow('Esto es de Pro');
    const missing = setup(() => ({ status: 404, body: { code: 'PGRST205', message: "Could not find the table 'public.venues'" } }));
    await expect(missing.cloud.list()).rejects.toThrow('todavía no está lista');
    const err = await setup(() => ({ status: 201 })).cloud.save('   ', {}).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AuthError);
    await expect(setup(() => ({ status: 201 })).cloud.save('Bar', { x: 'a'.repeat(1_000_001) })).rejects.toThrow('demasiado grande');
  });
});
