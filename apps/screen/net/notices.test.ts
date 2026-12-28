import { describe, expect, it } from 'vitest';
import { fetchNotices, findCloud } from './notices.ts';

const says = (body: unknown, status = 200) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;
const down = (async () => { throw new TypeError('sin internet'); }) as typeof fetch;
const NONE = { url: '', key: '' };

describe('traer los avisos (D-181)', () => {
  it('sin internet, sin tabla o sin configuración no sabe nada, que no es lo mismo que "no hay"', async () => {
    expect(await fetchNotices('https://x.co', 'k', down)).toBeNull();
    expect(await fetchNotices('https://x.co', 'k', says({}, 404))).toBeNull();
    expect(await fetchNotices('', '', says([]))).toBeNull();
    expect(await fetchNotices('https://x.co', 'k', says([]))).toEqual([]);
  });
  it('busca la nube: la compilada, o la de la página si es la web', async () => {
    const own = { url: 'https://a.co', key: 'k' }, site = { url: 'https://b.co', key: 'p' };
    expect(await findCloud(own, true, says(site))).toEqual(own);
    expect(await findCloud(NONE, true, says(site))).toEqual(site);
    expect(await findCloud(NONE, false, says(site))).toBeNull();
    expect(await findCloud(NONE, true, says({ url: 'http://b.co', key: 'p' }))).toBeNull();
    expect(await findCloud(NONE, true, down)).toBeNull();
  });
});
