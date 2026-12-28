import { describe, expect, it } from 'vitest';
import { noticesFor, parseNotices, type Notice, type Where } from './notices.ts';

const row = { id: 'a', kind: 'aviso', app: 'raster', place: 'todas', title: 'Hola', body: '', link: '', up_to: '', ends_at: null };
const one = (o: object): Notice[] => parseNotices([{ ...row, ...o }]);
const at: Where = { app: 'raster', web: false, version: '0.6.4', now: 1000 };

describe('avisos a las aplicaciones (D-181)', () => {
  it('descarta lo que viene raro, para no cerrar nada por accidente', () => {
    expect(parseNotices(null)).toEqual([]);
    expect(parseNotices([null, 3, {}])).toEqual([]);
    expect(one({ kind: 'otra' })).toEqual([]);
    expect(one({ kind: 'cierre', up_to: 'nueva' })).toEqual([]);
    expect(one({ kind: 'cierre', ends_at: 'mañana' })).toEqual([]);
    expect(one({ link: 'javascript:alert(1)' })[0]!.link).toBe('');
    expect(one({ link: 'http://x.co' })[0]!.link).toBe('');
    expect(one({ link: 'https://x.co/a' })[0]!.link).toBe('https://x.co/a');
  });
  it('le llega a quien le toca: aplicación, lugar y fecha', () => {
    expect(noticesFor(one({}), at)).toHaveLength(1);
    expect(noticesFor(one({ app: 'derrape' }), at)).toEqual([]);
    expect(noticesFor(one({ place: 'web' }), at)).toEqual([]);
    expect(noticesFor(one({ place: 'instalada' }), { ...at, web: true })).toEqual([]);
    expect(noticesFor(one({ ends_at: '1970-01-01T00:00:01Z' }), at)).toEqual([]);
    expect(noticesFor(one({ ends_at: '1970-01-01T00:00:02Z' }), at)).toHaveLength(1);
  });
  it('"hasta la versión X" incluye esa, compara números y no toca a quien no se le sabe la versión', () => {
    const n = one({ kind: 'cierre', up_to: '0.6.4' });
    const hit = (version: string | null, web = false): number => noticesFor(n, { ...at, version, web }).length;
    expect([hit('0.6.3'), hit('0.6.4'), hit('0.6.5'), hit('0.6.10'), hit('1.0.0')]).toEqual([1, 1, 0, 0, 0]);
    expect([hit(null), hit(''), hit('0.6.3', true)]).toEqual([0, 0, 0]);
  });
  it('el cierre va antes que los avisos', () => {
    expect(noticesFor([...one({ id: 'a' }), ...one({ id: 'b', kind: 'cierre' })], at).map((n) => n.id)).toEqual(['b', 'a']);
  });
});
