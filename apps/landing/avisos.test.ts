import { describe, expect, it } from 'vitest';
import { createNotice, listNotices, problem, retireNotice, type Draft } from './avisos.ts';

const s = { token: 'tok', refresh: 'r', uid: 'u', expires: 0 }, NOW = Date.parse('2026-12-28T12:00:00Z');
const d: Draft = { kind: 'aviso', app: 'raster', place: 'todas', title: ' Hay copa ', body: '', link: '', upTo: '', ends: null };
const row = { id: 'abc', kind: 'aviso', app: 'raster', place: 'todas', title: 'Hay copa', body: '', link: '', up_to: '', ends_at: null };
const reply = (body: unknown, status: number) => { const sent: { url: string; init?: RequestInit }[] = []; return { sent, http: (async (url: string, init?: RequestInit) => { sent.push({ url, init }); return new Response(JSON.stringify(body), { status }); }) as typeof fetch }; };

describe('avisos a las aplicaciones en la web (D-181)', () => {
  it('revisa antes de mandar', () => {
    expect(problem(d, NOW)).toBe('');
    expect(problem({ ...d, title: ' a ' }, NOW)).toMatch(/título/);
    expect(problem({ ...d, kind: 'cierre' }, NOW)).toMatch(/por qué/);
    expect(problem({ ...d, link: 'http://x.co' }, NOW)).toMatch(/https/);
    expect(problem({ ...d, upTo: '0.6' }, NOW)).toMatch(/tres números/);
    expect(problem({ ...d, upTo: '0.6.4', place: 'web' }, NOW)).toMatch(/última versión/);
    expect(problem({ ...d, ends: NOW - 1 }, NOW)).toMatch(/pasó/);
    expect(problem({ ...d, ends: NaN }, NOW)).toMatch(/pasó/);
  });
  it('publica con el token de la persona y sin decir quién es', async () => {
    const { sent, http } = reply([row], 201);
    expect(await createNotice('https://x', 'k', s, { ...d, ends: NOW }, http)).toMatchObject({ id: 'abc', title: 'Hay copa' });
    expect(JSON.parse(String(sent[0]!.init!.body))).toEqual({ kind: 'aviso', app: 'raster', place: 'todas', title: 'Hay copa', body: '', link: '', up_to: '', ends_at: '2026-12-28T12:00:00.000Z' });
    expect((sent[0]!.init!.headers as Record<string, string>).Authorization).toBe('Bearer tok');
  });
  it('dice qué pasó cuando la base no deja', async () => {
    await expect(createNotice('https://x', 'k', s, d, reply({}, 403).http)).rejects.toThrow(/no puede publicar/);
    await expect(listNotices('https://x', 'k', s, reply({}, 404).http)).rejects.toThrow(/tabla/);
    // Sin permiso, la base contesta bien pero no cambia nada.
    expect(await retireNotice('https://x', 'k', s, 'abc', reply([], 200).http)).toBe(false);
    expect(await retireNotice('https://x', 'k', s, 'abc', reply([{ id: 'abc', status: 'retirado' }], 200).http)).toBe(true);
  });
});
