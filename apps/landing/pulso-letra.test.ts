import { describe, expect, it } from 'vitest';
import { pickLyrics, searchLyrics } from './pulso-letra.ts';

const r = (trackName: string, duration: number, synced: string | null, plain: string | null = 'uno\ndos') => ({ trackName, artistName: 'Banda', duration, syncedLyrics: synced, plainLyrics: plain });

describe('buscar letra', () => {
  it('prefiere la que trae tiempos y la que dura parecido', () => {
    const got = pickLyrics([r('sin tiempos', 100, null), r('otra', 200, '[00:01.00]uno'), r('la buena', 101, '[00:02.00]uno')], 100);
    expect(got.map((g) => g.title)).toEqual(['la buena', 'otra', 'sin tiempos']);
    expect(got.map((g) => g.timed)).toEqual([true, true, false]);
  });
  it('salta las vacías, las repetidas y lo que no se entiende', () => {
    expect(pickLyrics([null, 3, r('vacía', 1, null, ''), r('a', 1, null, 'x'), r('b', 1, null, 'x')])).toHaveLength(1);
    expect(pickLyrics({ error: 'no' })).toEqual([]);
  });
  it('manda solo el nombre y el artista', async () => {
    let asked = '';
    await searchLyrics('Canción & más', '', 0, (async (u: string) => {
      asked = u;
      return Response.json([]);
    }) as typeof fetch);
    expect(asked).toBe('https://lrclib.net/api/search?track_name=Canci%C3%B3n+%26+m%C3%A1s');
  });
});
