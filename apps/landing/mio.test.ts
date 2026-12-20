import { describe, expect, it } from 'vitest';
import { linkOf, loadMine, mergeMine, mineQueries, parseMine, type Mine } from './mio.ts';

const ID = '0f0e0d0c-0b0a-4908-8706-050403020100';
const UID = '11111111-2222-4333-8444-555555555555';

describe('Lo que publiqué en la web (D-101)', () => {
  it('pide solo lo de esta cuenta, en las tres tablas', () => {
    const q = mineQueries(UID);
    for (const path of [q.arte, q.posts, q.niveles]) expect(path).toContain(`owner=eq.${UID}`);
    expect(q.arte).toContain('community_items');
    expect(q.posts).toContain('community_posts');
    expect(q.niveles).toContain('pulso_levels');
  });

  it('limpia lo que llega: sin id válido, sin estado conocido o sin título, se salta', () => {
    const rows = parseMine(
      [
        { id: ID, title: 'Neón', status: 'revision', review_note: '', downloads: 3, created_at: '2026-12-19T10:00:00Z' },
        { id: 'x', title: 'Mal id', status: 'publicado' },
        { id: ID, title: 'Estado raro', status: 'borrado' },
        { id: ID, status: 'publicado' },
      ],
      'arte',
    );
    expect(rows).toEqual([{ id: ID, kind: 'arte', title: 'Neón', status: 'revision', note: '', createdAt: '2026-12-19T10:00:00Z', downloads: 3 }]);
    expect(parseMine({ no: 'lista' }, 'arte')).toEqual([]);
    // Los posts traen su tipo; uno inventado se salta.
    expect(parseMine([{ id: ID, kind: 'pared', title: 'Mi bar', status: 'oculto', created_at: '' }], null)[0]?.kind).toBe('pared');
    expect(parseMine([{ id: ID, kind: 'spam', title: 'x', status: 'publicado' }], null)).toEqual([]);
  });

  it('junta todo, lo más nuevo primero, y solo enlaza lo publicado', () => {
    const m = (kind: Mine['kind'], status: Mine['status'], createdAt: string): Mine => ({ id: ID, kind, title: 't', status, note: '', createdAt, downloads: null });
    const all = mergeMine([m('arte', 'publicado', '2026-12-01')], [m('pared', 'revision', '2026-12-10')], [m('nivel', 'publicado', '2026-12-05')]);
    expect(all.map((x) => x.kind)).toEqual(['pared', 'nivel', 'arte']);
    expect(linkOf(all[0]!, '../../')).toBeNull();
    expect(linkOf(all[1]!, '../../')).toBe(`../../pulso/nivel/?id=${ID}`);
    expect(linkOf(all[2]!, '../../')).toBe(`../../comunidad/ver/?id=${ID}`);
    expect(linkOf(m('pregunta', 'publicado', ''), '/')).toBe(`/comunidad/post/?id=${ID}`);
  });

  it('carga con el token de la cuenta y falla claro si la base no responde', async () => {
    const seen: { url: string; auth: string }[] = [];
    const ok = (async (url: string, init: { headers: Record<string, string> }) => {
      seen.push({ url, auth: init.headers.Authorization ?? '' });
      return new Response(JSON.stringify([{ id: ID, kind: 'pregunta', title: 'Hola', status: 'publicado', created_at: '2026-12-02' }]), { status: 200 });
    }) as unknown as typeof fetch;
    const s = { token: 'tok', refresh: 'r', expires: Date.now() + 3_600_000, uid: UID };
    const list = await loadMine('https://base', 'pk', s, ok);
    expect(list).toHaveLength(3);
    expect(seen.every((x) => x.auth === 'Bearer tok')).toBe(true);
    const bad = (async () => new Response('', { status: 500 })) as unknown as typeof fetch;
    await expect(loadMine('https://base', 'pk', s, bad)).rejects.toThrow();
  });
});
