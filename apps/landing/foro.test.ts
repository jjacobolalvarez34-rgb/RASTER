import { afterEach, describe, expect, it, vi } from 'vitest';
import { answersLabel, checkComment, checkPost, commentsQuery, excerpt, isOwner, loadReactions, markAnswer, parseComments, parsePosts, photoPath, postsQuery, sendComment, sendPost, sendReport, setReaction, timeAgo, uploadPhoto } from './foro.ts';
import { activeSession, parseSession, signIn } from './nube.ts';

const ID = '11111111-2222-3333-4444-555555555555';
const S = { token: 'tok', refresh: 'ref', expires: Date.now() + 3_600_000, uid: 'u-1' };
type Call = { url: string; init?: RequestInit };
const fake = (reply: (url: string, init?: RequestInit) => Response) => {
  const calls: Call[] = [];
  const http = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return reply(url, init);
  }) as typeof fetch;
  return { http, calls };
};
const body = (c: Call) => JSON.parse(String(c.init?.body)) as Record<string, unknown>;
const auth = (c: Call) => (c.init?.headers as Record<string, string>).Authorization;

describe('posts: lectura', () => {
  it('toma solo filas con forma y corrige lo raro', () => {
    const p = parsePosts([
      { id: 'a', kind: 'pared', title: '  Mi   bar ', author: 'Ana', body: 'uno\r\n\r\n\r\n\r\ndos', photos: ['u/paredes/a.jpg', 5, 'b', 'c', 'd', 'e'], comments: -3, answer_id: null },
      { id: 'b', kind: 'raro', title: 'T' },
      { title: 'sin id' },
      null,
    ]);
    expect(p).toHaveLength(2);
    expect(p[0]).toMatchObject({ kind: 'pared', title: 'Mi bar', body: 'uno\n\ndos', photos: ['u/paredes/a.jpg', 'b', 'c', 'd'], comments: 0, answerId: null });
    expect(p[1]!.kind).toBe('pregunta');
    expect(parseComments([{ id: 'c', author: 'Beto', body: 'hola', created_at: 'x' }, { id: 'd' }])).toEqual([{ id: 'c', author: 'Beto', body: 'hola', createdAt: 'x' }]);
  });

  it('las consultas piden solo lo publicado', () => {
    const q = postsQuery('pared', 99, -1);
    expect(q).toContain('status=eq.publicado');
    expect(q).toContain('kind=eq.pared');
    expect(q).toContain('limit=40');
    expect(q).toContain('offset=0');
    expect(commentsQuery('nivel', ID)).toContain(`status=eq.publicado&target_kind=eq.nivel&target_id=eq.${ID}`);
  });

  it('textos de tiempo y extractos', () => {
    const now = Date.parse('2026-12-15T12:00:00Z');
    expect(timeAgo('2026-12-15T11:59:50Z', now)).toBe('ahora');
    expect(timeAgo('2026-12-15T11:45:00Z', now)).toBe('hace 15 min');
    expect(timeAgo('2026-12-15T09:00:00Z', now)).toBe('hace 3 h');
    expect(timeAgo('2026-12-14T10:00:00Z', now)).toBe('ayer');
    expect(timeAgo('2026-12-10T12:00:00Z', now)).toBe('hace 5 días');
    expect(timeAgo(null, now)).toBe('');
    expect(excerpt('uno dos tres cuatro', 12)).toBe('uno dos…');
    expect(excerpt('corto')).toBe('corto');
    expect(answersLabel(0)).toMatch(/Sin respuestas/);
    expect(answersLabel(1)).toBe('1 respuesta');
  });
});

describe('posts: lo que revisa la base, antes de mandar', () => {
  it('posts', () => {
    const ok = { kind: 'pregunta' as const, title: '¿Cómo calzo?', body: '', author: 'Ana' };
    expect(checkPost(ok)).toBeNull();
    expect(checkPost({ ...ok, title: 'ab' })).toMatch(/3 letras/);
    expect(checkPost({ ...ok, body: 'https://a.co y www.b.co' })).toMatch(/un solo vínculo/);
    expect(checkPost({ ...ok, body: 'mira https://a.co' })).toBeNull();
    expect(checkPost({ ...ok, author: ' ' })).toMatch(/firma/);
    expect(checkPost({ ...ok, kind: 'pared', photos: 0 })).toMatch(/1 a 4 fotos/);
    expect(checkPost({ ...ok, kind: 'pared', photos: 5 })).toMatch(/1 a 4 fotos/);
    expect(checkPost({ ...ok, kind: 'pared', photos: 2 })).toBeNull();
  });

  it('comentarios', () => {
    expect(checkComment('hola', 'Ana')).toBeNull();
    expect(checkComment('  ', 'Ana')).toMatch(/Escribe/);
    expect(checkComment('x'.repeat(281), 'Ana')).toMatch(/280/);
    expect(checkComment('mira www.x.com', 'Ana')).toMatch(/vínculos/);
  });
});

describe('posts: escribir con la sesión', () => {
  it('comentar manda el token de la persona y devuelve el comentario', async () => {
    const { http, calls } = fake(() => new Response(JSON.stringify([{ id: 'c1', author: 'Beto', body: 'hola', created_at: 'x' }]), { status: 201 }));
    expect(await sendComment('https://x', 'k', 'tok', 'item', ID, ' Beto ', ' hola ', http)).toEqual({ comment: { id: 'c1', author: 'Beto', body: 'hola', createdAt: 'x' } });
    expect(auth(calls[0]!)).toBe('Bearer tok');
    expect(body(calls[0]!)).toEqual({ target_kind: 'item', target_id: ID, author: 'Beto', body: 'hola' });
    const { http: none, calls: c2 } = fake(() => new Response('[]'));
    expect(await sendComment('https://x', 'k', 'tok', 'item', ID, 'Beto', 'www.x.com', none)).toMatchObject({ error: expect.stringMatching(/vínculos/) });
    expect(c2).toHaveLength(0);
  });

  it('los rechazos de la base se explican', async () => {
    const rls = fake(() => new Response(JSON.stringify({ message: 'new row violates row-level security policy' }), { status: 403 }));
    expect(await sendComment('https://x', 'k', 't', 'post', ID, 'A', 'hola', rls.http)).toMatchObject({ error: expect.stringMatching(/20 comentarios/) });
    expect(await sendPost('https://x', 'k', 't', { kind: 'pared', title: 'Mi bar', body: '', author: 'A', photos: ['p'] }, rls.http)).toMatchObject({ error: expect.stringMatching(/Pro/) });
    const gone = fake(() => new Response('{}', { status: 401 }));
    expect(await sendPost('https://x', 'k', 't', { kind: 'pregunta', title: 'Hola hola', body: '', author: 'A' }, gone.http)).toMatchObject({ error: expect.stringMatching(/sesión/) });
  });

  it('una pregunta sale publicada; una pared, en revisión y con sus fotos', async () => {
    const { http, calls } = fake(() => new Response(JSON.stringify([{ id: ID }]), { status: 201 }));
    expect(await sendPost('https://x', 'k', 't', { kind: 'pregunta', title: ' ¿Columna? ', body: 'texto', author: 'Ana', photos: ['no'] }, http)).toEqual({ id: ID });
    expect(body(calls[0]!)).toMatchObject({ kind: 'pregunta', title: '¿Columna?', status: 'publicado', photos: [] });
    await sendPost('https://x', 'k', 't', { kind: 'pared', title: 'Mi bar', body: '', author: 'Ana', photos: ['u/paredes/a.jpg'], game: 'RISCO' }, http);
    expect(body(calls[1]!)).toMatchObject({ kind: 'pared', status: 'revision', photos: ['u/paredes/a.jpg'], game: 'RISCO' });
  });

  it('reacciones: poner cambia la propia, quitar borra solo la propia', async () => {
    const { http, calls } = fake(() => new Response(null, { status: 201 }));
    expect(await setReaction('https://x', 'k', S, 'post', ID, 'g', http)).toBe(true);
    expect(calls[0]!.init?.method).toBe('POST');
    expect((calls[0]!.init?.headers as Record<string, string>).Prefer).toContain('merge-duplicates');
    expect(body(calls[0]!)).toEqual({ target_kind: 'post', target_id: ID, owner: 'u-1', color: 'g' });
    await setReaction('https://x', 'k', S, 'post', ID, null, http);
    expect(calls[1]!.init?.method).toBe('DELETE');
    expect(calls[1]!.url).toContain('owner=eq.u-1');
  });

  it('conteos: ids raros ni se piden', async () => {
    const { http, calls } = fake(() => new Response(JSON.stringify([{ target_id: ID, r: 1, g: 2, b: 0, mine: 'g' }, { target_id: 5 }])));
    const m = await loadReactions('https://x', 'k', 'post', [ID, 'x;drop'], undefined, http);
    expect(body(calls[0]!)).toEqual({ k: 'post', ids: [ID] });
    expect(m.get(ID)).toEqual({ r: 1, g: 2, b: 0, mine: 'g' });
    expect((await loadReactions('https://x', 'k', 'post', ['x'], undefined, http)).size).toBe(0);
    expect(calls).toHaveLength(1);
  });

  it('reportar dos veces cuenta como hecho; marcar la respuesta usa la función de la base', async () => {
    expect(await sendReport('https://x', 'k', 't', 'comentario', ID, 'x', fake(() => new Response(null, { status: 409 })).http)).toBe(true);
    const { http, calls } = fake(() => new Response('true'));
    expect(await markAnswer('https://x', 'k', 't', ID, null, http)).toBe(true);
    expect(calls[0]!.url).toBe('https://x/rest/v1/rpc/comunidad_respuesta');
    expect(body(calls[0]!)).toEqual({ post: ID, comentario: null });
    expect(await markAnswer('https://x', 'k', 't', ID, ID, fake(() => new Response('false')).http)).toBe(false);
    expect(await isOwner('https://x', 'k', S, ID, fake(() => new Response(JSON.stringify([{ id: ID }]))).http)).toBe(true);
    expect(await isOwner('https://x', 'k', S, ID, fake(() => new Response('[]')).http)).toBe(false);
  });

  it('las fotos van a la carpeta de la cuenta; sin Pro se dice', async () => {
    expect(photoPath('u-1', 'f')).toBe('u-1/paredes/f.jpg');
    const { http, calls } = fake(() => new Response('{}'));
    expect(await uploadPhoto('https://x', 'k', S, new Blob(['x']), 'f', http)).toBe('u-1/paredes/f.jpg');
    expect(calls[0]!.url).toBe('https://x/storage/v1/object/comunidad/u-1/paredes/f.jpg');
    expect((calls[0]!.init?.headers as Record<string, string>)['Content-Type']).toBe('image/jpeg');
    expect(await uploadPhoto('https://x', 'k', S, new Blob(['x']), 'f', fake(() => new Response(JSON.stringify({ message: 'new row violates row-level security policy' }), { status: 400 })).http)).toBe('pro');
    expect(await uploadPhoto('https://x', 'k', S, new Blob(['x']), 'f', fake(() => new Response('', { status: 500 })).http)).toBeNull();
  });
});

describe('sesión de la web', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('entrar: sesión completa si sale bien, mensaje claro si no', async () => {
    const ok = fake(() => new Response(JSON.stringify({ access_token: 'a', refresh_token: 'r', expires_in: 3600, user: { id: 'u' } })));
    const r = await signIn('https://x', 'k', ' a@b.co ', 'p', ok.http);
    expect(r).toMatchObject({ session: { token: 'a', refresh: 'r', uid: 'u' } });
    expect(body(ok.calls[0]!)).toEqual({ email: 'a@b.co', password: 'p' });
    expect(await signIn('https://x', 'k', 'a', 'p', fake(() => new Response('{}', { status: 400 })).http)).toMatchObject({ error: expect.stringMatching(/incorrectos/) });
    const off = (async () => {
      throw new Error('red');
    }) as unknown as typeof fetch;
    expect(await signIn('https://x', 'k', 'a', 'p', off)).toMatchObject({ error: expect.stringMatching(/conexión/) });
    expect(parseSession({ access_token: 'a' })).toBeNull();
    expect(parseSession({ access_token: 'a', refresh_token: 'r', user: { id: 'u' }, expires_in: 5 }, 0)!.expires).toBe(60_000);
  });

  it('renueva la sesión cuando está por vencer, y la borra si no se puede', async () => {
    const mem = new Map<string, string>();
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v), removeItem: (k: string) => mem.delete(k) });
    expect(await activeSession('https://x', 'k')).toBeNull();
    mem.set('raster-web-sesion', JSON.stringify({ ...S, expires: 1000 }));
    const ok = fake(() => new Response(JSON.stringify({ access_token: 'nuevo', refresh_token: 'r2', expires_in: 3600, user: { id: 'u-1' } })));
    const s = await activeSession('https://x', 'k', ok.http, 2000);
    expect(s).toMatchObject({ token: 'nuevo', refresh: 'r2' });
    expect(body(ok.calls[0]!)).toEqual({ refresh_token: 'ref' });
    expect(JSON.parse(mem.get('raster-web-sesion')!).token).toBe('nuevo');
    const fresh = fake(() => new Response('{}'));
    expect(await activeSession('https://x', 'k', fresh.http, 3000)).toMatchObject({ token: 'nuevo' });
    expect(fresh.calls).toHaveLength(0);
    mem.set('raster-web-sesion', JSON.stringify({ ...S, expires: 1000 }));
    expect(await activeSession('https://x', 'k', fake(() => new Response('{}', { status: 400 })).http, 2000)).toBeNull();
    expect(mem.has('raster-web-sesion')).toBe(false);
  });
});
