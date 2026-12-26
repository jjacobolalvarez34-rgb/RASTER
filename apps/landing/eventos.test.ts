import { describe, expect, it } from 'vitest';
import { cancelEvent, createEvent, linksOf, listEvents, problem, type Draft } from './eventos.ts';

const s = { token: 'tok', refresh: 'r', uid: 'u', expires: 0 }, NOW = Date.parse('2026-12-26T12:00:00Z');
const d: Draft = { name: ' Copa del Polvo ', map: 'duna', level: 'normal', at: NOW + 3_600_000, note: '', sponsors: ['Mamut Herd'] };
const row = { id: 'abc', code: 'ACDEF', name: 'Copa del Polvo', map: 'duna', level: 'normal', starts_at: '2026-12-26T13:00:00+00:00', note: '', sponsors: ['Mamut Herd'], status: 'programado' };
const reply = (...all: [unknown, number][]) => { const sent: { url: string; init?: RequestInit }[] = []; return { sent, http: (async (url: string, init?: RequestInit) => { sent.push({ url, init }); const [b, status] = all[Math.min(sent.length, all.length) - 1]!; return new Response(JSON.stringify(b), { status }); }) as typeof fetch }; };

describe('eventos de DAKART en la web (D-151)', () => {
  it('revisa el nombre y la hora antes de mandar', () => {
    expect(problem(d, NOW)).toBe('');
    expect(problem({ ...d, name: ' a ' }, NOW)).toMatch(/nombre/);
    expect(problem({ ...d, at: NaN }, NOW)).toMatch(/hora/);
    expect(problem({ ...d, at: NOW + 60_000 }, NOW)).toMatch(/cinco minutos/);
  });
  it('crea con el token de la persona, y si el código ya existe prueba con otro', async () => {
    const { sent, http } = reply([{}, 409], [[row], 201]);
    expect(await createEvent('https://x', 'k', s, d, http)).toMatchObject({ id: 'abc', code: 'ACDEF', at: NOW + 3_600_000 });
    const [a, b] = sent.map((q) => JSON.parse(String(q.init!.body)) as Record<string, unknown>);
    expect(a!.code).not.toBe(b!.code);
    expect(b).toMatchObject({ name: 'Copa del Polvo', starts_at: '2026-12-26T13:00:00.000Z' });
    expect((sent[0]!.init!.headers as Record<string, string>).Authorization).toBe('Bearer tok');
  });
  it('dice qué pasó cuando la base no deja', async () => {
    await expect(createEvent('https://x', 'k', s, d, reply([{}, 403]).http)).rejects.toThrow(/no puede crear/);
    await expect(listEvents('https://x', 'k', s, reply([{}, 404]).http)).rejects.toThrow(/tabla/);
    // Sin permiso, la base contesta bien pero no cambia nada.
    expect(await cancelEvent('https://x', 'k', s, 'abc', reply([[], 200]).http)).toBe(false);
    expect(await cancelEvent('https://x', 'k', s, 'abc', reply([[{ id: 'abc', status: 'cancelado' }], 200]).http)).toBe(true);
  });
  it('los enlaces llevan al juego', () => expect(linksOf('ACDEF', 'https://r.dev')).toEqual({ run: 'https://r.dev/jugar/invitados/derrape/?sala=ACDEF', watch: 'https://r.dev/jugar/invitados/derrape/?ver=ACDEF' }));
});
