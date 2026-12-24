import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { fileName, handleYoutube, isVideoId, isYoutubeMedia, pickAudio, readSongs, setYoutubeBackup } from './youtube.ts';

const G = 'https://rr4---sn-abc.googlevideo.com/videoplayback?x=1';

describe('convertidor de YouTube (PULSO, temporal)', () => {
  it('solo acepta ids de video de 11 letras', () => {
    expect(isVideoId('dQw4w9WgXcQ')).toBe(true);
    expect(isVideoId('dQw4w9WgXc')).toBe(false);
    expect(isVideoId('../../etc/x')).toBe(false);
    expect(isVideoId('https://x.y')).toBe(false);
    expect(isVideoId(null)).toBe(false);
  });

  it('solo baja de los servidores de video de YouTube, por https', () => {
    expect(isYoutubeMedia(G)).toBe(true);
    expect(isYoutubeMedia('http://rr4.googlevideo.com/v')).toBe(false);
    expect(isYoutubeMedia('https://googlevideo.com.malo.net/v')).toBe(false);
    expect(isYoutubeMedia('https://192.168.0.1/v')).toBe(false);
    expect(isYoutubeMedia('no es una dirección')).toBe(false);
  });

  it('elige el M4A de más calidad; sin M4A, el mejor WebM; nunca video ni otros servidores', () => {
    const formats = [
      { itag: 137, type: 'video/mp4; codecs="avc1"', bitrate: 4_000_000, url: G },
      { itag: 139, type: 'audio/mp4; codecs="mp4a.40.5"', bitrate: 50_000, clen: '1300000', url: G },
      { itag: 140, type: 'audio/mp4; codecs="mp4a.40.2"', bitrate: 130_000, clen: '3400000', url: G },
      { itag: 251, type: 'audio/webm; codecs="opus"', bitrate: 136_000, clen: '3400000', url: G },
      { itag: 999, type: 'audio/mp4', bitrate: 900_000, url: 'https://malo.net/a' },
    ];
    expect(pickAudio(formats)).toMatchObject({ itag: 140, mime: 'audio/mp4' });
    expect(pickAudio(formats.filter((f) => f.itag !== 139 && f.itag !== 140))).toMatchObject({ itag: 251, mime: 'audio/webm' });
    expect(pickAudio([formats[0]])).toBeNull();
    expect(pickAudio('nada')).toBeNull();
  });

  it('nombre de archivo sin caracteres peligrosos', () => {
    expect(fileName('Artista - Canción (Video Oficial)', 'audio/mp4')).toBe('Artista - Canción (Video Oficial).m4a');
    expect(fileName('a/b\\c:d*e?"f<g>h|i', 'audio/webm')).toBe('abcdefghi.webm');
    expect(fileName('   ', 'audio/mp4')).toBe('cancion.m4a');
  });
});

describe('respaldo con Sonora', () => {
  const row = (id: string, title: string, second: string[]) => ({
    musicResponsiveListItemRenderer: {
      playlistItemData: { videoId: id },
      flexColumns: [[title], second].map((runs) => ({ musicResponsiveListItemFlexColumnRenderer: { text: { runs: runs.map((text) => ({ text })) } } })),
    },
  });
  const ID = 'dQw4w9WgXcQ';
  let server: Server;
  let base = '';
  const real = globalThis.fetch;

  beforeAll(async () => {
    server = createServer((req, res) => void handleYoutube(req, res));
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    // Sin servidores públicos: solo pasa lo que va a esta prueba.
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => (String(url).startsWith(base) ? real(url, init) : Promise.reject(new Error('caído'))));
  });
  afterAll(async () => {
    vi.unstubAllGlobals();
    setYoutubeBackup(null);
    await new Promise((ok) => server.close(ok));
  });

  it('lee las canciones de YouTube Music y descarta lo que no sirve', () => {
    const raw = { a: [{ b: row(ID, 'Una', ['Alguien', ' y ', 'Otra', ' • ', 'Disco', ' • ', '4:09']) }, row('malo', 'x', ['y']), row(ID, 'Repetida', ['z']), row('AAAAAAAAAAA', 'Larga', ['Uno', ' • ', '1:02:03'])] };
    expect(readSongs(raw)).toEqual([
      { type: 'video', videoId: ID, title: 'Una', author: 'Alguien y Otra', lengthSeconds: 249 },
      { type: 'video', videoId: 'AAAAAAAAAAA', title: 'Larga', author: 'Uno', lengthSeconds: 3723 },
    ]);
    expect(readSongs(null)).toEqual([]);
  });

  /** Sonora de mentira: `cut` es cuánto entrega antes de cortarse, y `size` lo que dice que mide. */
  const sonora = (song: Buffer, asked: number[], cut = Infinity, size = () => song.length) => {
    setYoutubeBackup((path, init) => {
      expect(path).toBe(`/api/stream/${ID}`);
      const from = Number(/^bytes=(\d+)-$/.exec(new Headers(init?.headers).get('range') ?? '')![1]);
      asked.push(from);
      const part = song.subarray(from, from + cut);
      return Promise.resolve(new Response(part, { status: 206, headers: { 'content-type': 'audio/mp4', 'content-range': `bytes ${from}-${from + part.length - 1}/${size()}` } }));
    });
  };

  it('si los públicos no contestan, baja el audio por Sonora, de una vez', async () => {
    const song = Buffer.alloc(2_500_000, 7);
    const asked: number[] = [];
    sonora(song, asked);
    const r = await fetch(`${base}/youtube/audio?id=${ID}`);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('audio/mp4');
    expect(Buffer.from(await r.arrayBuffer()).equals(song)).toBe(true);
    expect(asked).toEqual([0]);
  });

  it('si se corta, sigue donde iba; y no pega un pedazo de otro archivo', async () => {
    const song = Buffer.alloc(1_500_000, 7);
    const asked: number[] = [];
    sonora(song, asked, 1_000_000);
    expect(Buffer.from(await (await fetch(`${base}/youtube/audio?id=${ID}`)).arrayBuffer()).equals(song)).toBe(true);
    expect(asked).toEqual([0, 1_000_000]);
    let n = 0;
    sonora(song, [], 1_000_000, () => (n++ ? 999 : song.length));
    await expect(fetch(`${base}/youtube/audio?id=${ID}`).then((r) => r.arrayBuffer())).rejects.toThrow();
  });

  it('lo que no es audio no pasa, y sin respaldo avisa', async () => {
    setYoutubeBackup(() => Promise.resolve(new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } })));
    expect((await fetch(`${base}/youtube/audio?id=${ID}`)).status).toBe(502);
    setYoutubeBackup(null);
    expect((await fetch(`${base}/youtube/audio?id=${ID}`)).status).toBe(502);
    expect((await fetch(`${base}/youtube/buscar?q=algo`)).status).toBe(502);
  });

  it('busca por Sonora', async () => {
    setYoutubeBackup((path, init) => {
      expect(path).toBe('/api/yt/search');
      expect(JSON.parse(String(init?.body))).toMatchObject({ query: 'una canción' });
      return Promise.resolve(Response.json({ x: row(ID, 'Una', ['Alguien', ' • ', '3:00']) }));
    });
    expect(await (await fetch(`${base}/youtube/buscar?q=${encodeURIComponent('una canción')}`)).json()).toHaveLength(1);
    expect((await fetch(`${base}/youtube/buscar?q=`)).status).toBe(400);
  });
});
