import { describe, expect, it } from 'vitest';
import { Auth, AuthError, friendlyError, isEmail } from './auth.ts';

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

type Reply = { status: number; body: unknown } | 'offline';
function fakeHttp(replies: Record<string, Reply>, calls: string[] = []) {
  return (async (url: string | URL | Request, init?: RequestInit) => {
    const path = String(url).replace('https://x.supabase.co', '');
    calls.push(`${init?.method ?? 'GET'} ${path}`);
    const key = Object.keys(replies).find((k) => path.startsWith(k));
    const r = key ? replies[key]! : { status: 404, body: {} };
    if (r === 'offline') throw new TypeError('Failed to fetch');
    return new Response(JSON.stringify(r.body), { status: r.status });
  }) as typeof fetch;
}

const tokens = (exp = 10_000) => ({ access_token: 'A', refresh_token: 'R', expires_at: exp, user: { id: 'u1', email: 'a@b.co' } });

describe('cuenta (Supabase Auth)', () => {
  it('inicia sesión, guarda la sesión y la recuerda al volver a abrir', async () => {
    const store = new Mem();
    const auth = new Auth('https://x.supabase.co/', 'k', store, () => 0, fakeHttp({ '/auth/v1/token?grant_type=password': { status: 200, body: tokens() } }));
    const s = await auth.signIn(' a@b.co ', 'secreta');
    expect(s.email).toBe('a@b.co');
    expect(new Auth('https://x.supabase.co', 'k', store).session?.userId).toBe('u1');
  });

  it('crear cuenta con confirmación de correo no deja sesión todavía', async () => {
    const auth = new Auth('https://x.supabase.co', 'k', new Mem(), () => 0, fakeHttp({ '/auth/v1/signup': { status: 200, body: { id: 'u1', email: 'a@b.co' } } }));
    expect((await auth.signUp('a@b.co', 'secreta')).session).toBeNull();
    expect(auth.session).toBeNull();
  });

  it('errores en español', async () => {
    const auth = new Auth('https://x.supabase.co', 'k', new Mem(), () => 0, fakeHttp({ '/auth/v1/token': { status: 400, body: { error_code: 'invalid_credentials', msg: 'Invalid login credentials' } } }));
    await expect(auth.signIn('a@b.co', 'mal')).rejects.toThrow('Correo o contraseña incorrectos.');
    expect(friendlyError(400, { error_code: 'email_not_confirmed' })).toMatch(/confirmar el correo/);
    expect(friendlyError(422, { msg: 'Password should be at least 6 characters' })).toMatch(/al menos 6/);
    expect(friendlyError(429, null)).toMatch(/Espera un minuto/);
  });

  it('sin internet avisa sin romper nada', async () => {
    const auth = new Auth('https://x.supabase.co', 'k', new Mem(), () => 0, fakeHttp({ '/auth/v1/token': 'offline' }));
    await expect(auth.signIn('a@b.co', 'x')).rejects.toBeInstanceOf(AuthError);
    await expect(auth.signIn('a@b.co', 'x')).rejects.toThrow(/Sin conexión/);
  });

  it('renueva la sesión vencida; sin internet conserva la guardada', async () => {
    const store = new Mem();
    const calls: string[] = [];
    const auth = new Auth('https://x.supabase.co', 'k', store, () => 5000, fakeHttp({ '/auth/v1/token?grant_type=password': { status: 200, body: tokens(5030) }, '/auth/v1/token?grant_type=refresh_token': { status: 200, body: tokens(9000) } }, calls));
    await auth.signIn('a@b.co', 'x');
    expect((await auth.fresh())?.expiresAt).toBe(9000);
    expect(calls.at(-1)).toContain('refresh_token');
    const offline = new Auth('https://x.supabase.co', 'k', store, () => 9999, fakeHttp({ '/auth/v1/token': 'offline' }));
    expect((await offline.fresh())?.userId).toBe('u1');
  });

  it('el plan sale del perfil; sin tabla de perfiles es gratis', async () => {
    const store = new Mem();
    const pro = new Auth('https://x.supabase.co', 'k', store, () => 0, fakeHttp({ '/auth/v1/token': { status: 200, body: tokens() }, '/rest/v1/profiles': { status: 200, body: [{ plan: 'pro', account_type: 'lugar' }] } }));
    await pro.signIn('a@b.co', 'x');
    expect(await pro.profile()).toEqual({ plan: 'pro', accountType: 'lugar', fromServer: true });
    const noTable = new Auth('https://x.supabase.co', 'k', store, () => 0, fakeHttp({ '/rest/v1/profiles': { status: 404, body: { code: 'PGRST205' } } }));
    expect(await noTable.profile()).toEqual({ plan: 'gratis', accountType: 'personal', fromServer: false });
  });

  it('cerrar sesión borra la sesión guardada', async () => {
    const store = new Mem();
    const auth = new Auth('https://x.supabase.co', 'k', store, () => 0, fakeHttp({ '/auth/v1/token': { status: 200, body: tokens() }, '/auth/v1/logout': { status: 204, body: {} } }));
    await auth.signIn('a@b.co', 'x');
    await auth.signOut();
    expect(auth.session).toBeNull();
    expect(store.data.size).toBe(0);
  });

  it('valida el correo', () => {
    expect(isEmail('a@b.co')).toBe(true);
    expect(isEmail('a@b')).toBe(false);
    expect(isEmail('')).toBe(false);
  });
});
