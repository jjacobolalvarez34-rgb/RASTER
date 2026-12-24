import { describe, expect, it } from 'vitest';
import { isModerator, loadPending, parsePending, review } from './revisar.ts';

const id = '11111111-2222-4333-8444-555555555555';
const LRC = '[00:01.00] uno dos\n[00:05.00] tres cuatro\n[00:09.00] cinco seis\n[00:13.00] siete ocho';
const s = { token: 'tok', refresh: 'r', uid: id, expires: 0 };
const reply = (body: unknown, status = 200) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('por revisar (D-115)', () => {
  it('lee niveles, paredes y artes, y salta lo raro', () => {
    const [l] = parsePending([{ id, title: 'Mía', author: 'Yo', lyrics: LRC, duration_s: 90, lines: 4, difficulty: 'facil', audio_path: `${id}/${id}.mp3`, permission: 'La Banda' }, { id: 'x', title: 'mal' }, null], 'pulso_levels');
    expect(l).toMatchObject({ label: 'Nivel de PULSO', title: 'Mía', text: LRC, facts: ['Sin artista', '1:30 · Fácil · 4 líneas', 'Con música. Permiso de: La Banda'] });
    const [p] = parsePending([{ id, kind: 'pared', title: 'Bar', author: 'Yo', body: 'hola', photos: ['a.jpg', 5], status: 'oculto' }], 'community_posts');
    expect(p).toMatchObject({ label: 'Pared', images: ['a.jpg'], facts: [expect.stringMatching(/reportes/)] });
    expect(parsePending([{ id, title: 'Arte', author: 'Yo', preview_path: 'p.jpg' }], 'community_items')[0]).toMatchObject({ label: 'Arte', images: ['p.jpg'] });
    expect(parsePending({ message: 'no' }, 'pulso_levels')).toEqual([]);
  });

  it('pide con el token de la persona solo lo pendiente, lo más viejo primero', async () => {
    const urls: string[] = [];
    const http = (async (url: string, init?: RequestInit) => {
      urls.push(url);
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer tok');
      const day = url.includes('community_posts') ? '2026-12-01' : '2026-12-20';
      return new Response(JSON.stringify([{ id, title: 'T', author: 'A', kind: 'pared', lyrics: LRC, created_at: day }]));
    }) as typeof fetch;
    const list = await loadPending('https://x', 'k', s, http);
    expect(list.map((p) => p.table)[0]).toBe('community_posts');
    expect(urls).toHaveLength(3);
    expect(urls.every((u) => /status=(eq\.revision|in\.\(revision,oculto\))/.test(u))).toBe(true);
    await expect(loadPending('https://x', 'k', s, reply({}, 500))).rejects.toThrow();
  });

  it('solo dice "listo" si la base cambió la fila', async () => {
    const p = { id, table: 'pulso_levels' as const };
    expect(await review('https://x', 'k', s, p, 'publicado', '', reply([{ id, status: 'publicado' }]))).toBe(true);
    // Sin permiso, la base contesta bien pero no cambia nada.
    expect(await review('https://x', 'k', s, p, 'publicado', '', reply([]))).toBe(false);
    expect(await review('https://x', 'k', s, p, 'publicado', '', reply({}, 403))).toBe(false);
    let sent: RequestInit | undefined;
    await review('https://x', 'k', s, p, 'rechazado', `  la letra\n${'x'.repeat(300)}`, (async (_: string, init?: RequestInit) => ((sent = init), new Response('[]'))) as typeof fetch);
    const body = JSON.parse(String(sent!.body)) as { status: string; review_note: string };
    expect([sent!.method, body.status, body.review_note.length, body.review_note.slice(0, 10)]).toEqual(['PATCH', 'rechazado', 200, 'la letra x']);
  });

  it('moderador solo si la base dice que sí', async () => {
    expect(await isModerator('https://x', 'k', s, reply(true))).toBe(true);
    expect(await isModerator('https://x', 'k', s, reply(false))).toBe(false);
  });
});
