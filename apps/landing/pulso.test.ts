import { describe, expect, it } from 'vitest';
import { cleanMap, mapBars, mapBytes, mapDuration, mapPace } from './pulso-mapa.ts';
import {
  NOT_PASSED,
  NO_LYRICS,
  NO_PERMISSION,
  clock,
  coverBars,
  levelBars,
  difficultyOf,
  fileStats,
  levelFile,
  levelFileName,
  levelStats,
  listQuery,
  loadLevel,
  loadLevels,
  parseLevelFile,
  parseLevels,
  parseLrc,
  publishLevel,
  readFilters,
  writeFilters,
} from './pulso.ts';
import { MAX_SONG, cleanSong, fetchSong, songPath, toBase64, toBytes } from './pulso-musica.ts';

const LRC = ['[ti:Canción de prueba]', '[ar:Los Prueba]', '[00:10.00] una dos tres', '[00:12.50] cuatro cinco', '[00:15.00] seis siete ocho', '[00:18.00] nueve diez'].join('\n');

describe('niveles de PULSO: letra y dificultad', () => {
  it('lee la letra LRC como la lee PULSO', () => {
    const lines = parseLrc('[00:05.5]hola <00:05.80>mundo\n[00:01.00][00:03.00] eco\n\n[ar:x]\n[00:02.00]   \n[offset:+500]');
    expect(lines.map((l) => l.text)).toEqual(['eco', 'eco', 'hola mundo']);
    expect(lines[0]!.t).toBeCloseTo(1.5);
    expect(lines[2]!.t).toBeCloseTo(6);
  });

  it('las marcas de cada palabra no repiten la línea (Enhanced LRC)', () => {
    const lines = parseLrc('[00:10.00]<00:10.00>uno <00:10.40>dos\n[00:12.00]v1: tres [00:12.50]cuatro');
    expect(lines).toEqual([
      { t: 10, text: 'uno dos' },
      { t: 12, text: 'tres cuatro' },
    ]);
  });

  it('pone la dificultad por palabras por segundo', () => {
    expect(difficultyOf(10, 10)).toBe('facil');
    expect(difficultyOf(15, 10)).toBe('normal');
    expect(difficultyOf(20, 10)).toBe('dificil');
    expect(difficultyOf(40, 10)).toBe('extremo');
    expect(difficultyOf(5, 0)).toBe('extremo');
  });

  it('cuenta líneas, palabras y duración; sin tiempos no hay nivel', () => {
    const st = levelStats(LRC)!;
    expect(st).toMatchObject({ lines: 4, words: 10, first: 10, last: 18, duration: 22, difficulty: 'normal' });
    expect(levelStats(LRC, 200)!.duration).toBe(200);
    expect(levelStats('una\ndos\ntres\ncuatro')).toBeNull();
    expect(levelStats('[00:01.00] a\n[00:02.00] b')).toBeNull();
  });
});

describe('niveles de PULSO: archivos', () => {
  it('lee un .lrc: título y artista de las etiquetas o del nombre del archivo', () => {
    const r = parseLevelFile(LRC, 'otra.lrc');
    expect(r.ok && r.level).toMatchObject({ title: 'Canción de prueba', artist: 'Los Prueba', author: '' });
    const sin = parseLevelFile(LRC.split('\n').slice(2).join('\n'), 'Mi canción.lrc');
    expect(sin.ok && sin.level.title).toBe('Mi canción');
  });

  it('ida y vuelta con el .pulso', () => {
    const txt = levelFile({ title: 'Neón', artist: 'Ana', author: 'Rayo', lyrics: LRC, duration: 95 });
    expect(JSON.parse(txt)).toMatchObject({ formato: 'pulso-nivel', version: 1, titulo: 'Neón' });
    const r = parseLevelFile(txt);
    expect(r.ok && r.level).toEqual({ title: 'Neón', artist: 'Ana', author: 'Rayo', lyrics: LRC, duration: 95 });
  });

  it('rechaza lo que no es un nivel', () => {
    const no = (t: string) => {
      const r = parseLevelFile(t);
      return r.ok ? '' : r.reason;
    };
    expect(no('{roto')).toMatch(/no es un nivel/);
    expect(no('{"formato":"otro"}')).toMatch(/no es un nivel/);
    expect(no('{"formato":"pulso-nivel"}')).toMatch(/no trae la letra/);
    expect(no('solo texto sin tiempos')).toMatch(/necesita tiempos/);
    expect(no('x'.repeat(720_001))).toMatch(/muy grande/);
  });

  it('limpia los textos del archivo y la duración', () => {
    const r = parseLevelFile(JSON.stringify({ formato: 'pulso-nivel', titulo: `  a\u0000b${'x'.repeat(80)}`, artista: 5, autor: null, letra: LRC, duracion: 99999 }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.level.title).toBe(`a b${'x'.repeat(57)}`);
    expect(r.level.artist).toBe('5');
    expect(r.level.author).toBe('');
    expect(r.level.duration).toBe(900);
  });

  it('nombra el archivo sin tildes ni símbolos', () => {
    expect(levelFileName('Canción ñoña / 2')).toBe('Cancion-nona-2.pulso');
    expect(levelFileName('???')).toBe('nivel.pulso');
    expect(clock(125)).toBe('2:05');
  });

  it('la portada sale siempre igual para el mismo título', () => {
    const a = coverBars('Neón');
    expect(a).toHaveLength(24);
    expect(a).toEqual(coverBars('Neón'));
    expect(a).not.toEqual(coverBars('Neon'));
    expect(Math.min(...a)).toBeGreaterThanOrEqual(18);
    expect(Math.max(...a)).toBeLessThanOrEqual(100);
  });
});

describe('niveles de PULSO: nube', () => {
  it('filtros en la dirección, con valores raros corregidos', () => {
    expect(readFilters('?q=%20hola%20&dificultad=extremo&orden=bajados')).toEqual({ q: 'hola', diff: 'extremo', order: 'bajados' });
    expect(readFilters('?dificultad=imposible&orden=raro')).toEqual({ q: '', diff: '', order: 'recientes' });
    expect(writeFilters({ q: 'a b', diff: 'facil', order: 'recientes' })).toBe('?q=a+b&dificultad=facil');
    expect(writeFilters({ q: '', diff: '', order: 'recientes' })).toBe('');
  });

  it('la consulta pide solo lo publicado y no deja colar operadores', () => {
    const q = listQuery({ q: 'ab,c)(.*', diff: 'dificil', order: 'duracion' }, 99, -3);
    expect(q).toContain('status=eq.publicado');
    expect(q).toContain('difficulty=eq.dificil');
    expect(q).toContain('order=duration_s.asc');
    expect(q).toContain('limit=40');
    expect(q).toContain('offset=0');
    const or = decodeURIComponent(/or=([^&]+)/.exec(q)![1]!);
    expect(or).toBe('(title.ilike.*ab c*,artist.ilike.*ab c*,author.ilike.*ab c*)');
  });

  it('toma solo filas con forma', () => {
    const l = parseLevels([{ id: 'a', title: 'T', lyrics: LRC, difficulty: 'nada', downloads: -1, duration_s: 30 }, { id: 'b' }, null]);
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ id: 'a', difficulty: 'normal', downloads: 0, duration: 30, artist: '' });
    expect(parseLevels({ message: 'x' })).toEqual([]);
  });

  it('carga la lista y un nivel; un id raro ni se pide', async () => {
    const urls: string[] = [];
    const http = (async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify([{ id: '11111111-2222-3333-4444-555555555555', title: 'T', lyrics: LRC }]));
    }) as typeof fetch;
    expect(await loadLevels('https://x.supabase.co/', 'k', { q: '', diff: '', order: 'recientes' }, 20, http)).toHaveLength(1);
    expect(urls[0]).toMatch(/^https:\/\/x\.supabase\.co\/rest\/v1\/pulso_levels\?/);
    expect(urls[0]).toContain('offset=20');
    expect(await loadLevel('https://x.supabase.co', 'k', '11111111-2222-3333-4444-555555555555', http)).not.toBeNull();
    expect(await loadLevel('https://x.supabase.co', 'k', 'x;drop', http)).toBeNull();
    expect(urls).toHaveLength(2);
  });

  it('publicar manda las cuentas del nivel con el token de la persona', async () => {
    let sent: { url: string; init?: RequestInit } | null = null;
    const http = (async (url: string, init?: RequestInit) => {
      sent = { url, init };
      return new Response(null, { status: 201 });
    }) as typeof fetch;
    const level = { title: 'Neón', artist: '', author: 'Rayo', lyrics: LRC, duration: 0 };
    expect(await publishLevel('https://x', 'k', 'tok', level, http)).toEqual({ ok: true });
    const s = sent as unknown as { url: string; init: RequestInit };
    expect(s.url).toBe('https://x/rest/v1/pulso_levels');
    expect((s.init.headers as Record<string, string>).Authorization).toBe('Bearer tok');
    expect(JSON.parse(String(s.init.body))).toEqual({ title: 'Neón', artist: '', author: 'Rayo', lyrics: LRC, lines: 4, words: 10, duration_s: 22, difficulty: 'normal' });
    expect(await publishLevel('https://x', 'k', 'tok', { ...level, author: ' ' }, http)).toMatchObject({ error: expect.stringMatching(/firma/) });
    const full = (async () => new Response(JSON.stringify({ message: 'new row violates row-level security policy' }), { status: 403 })) as unknown as typeof fetch;
    expect(await publishLevel('https://x', 'k', 'tok', level, full)).toMatchObject({ error: expect.stringMatching(/10 niveles/) });
  });

  it('la portada sale del ritmo de la letra: más palabras, barra más alta', () => {
    const lrc = ['[00:00.00] uno', '[00:10.00] dos', '[00:20.00] tres cuatro cinco seis siete ocho nueve diez', '[00:30.00] fin'].join('\n');
    const b = levelBars(lrc, 'X', 4);
    expect(b).toHaveLength(4);
    expect(Math.max(...b)).toBe(b[2]);
    expect(b.every((v) => v >= 14 && v <= 100)).toBe(true);
    expect(levelBars('sin tiempos', 'Neón', 8)).toEqual(coverBars('Neón', 8));
  });
});

describe('niveles de PULSO hechos con el editor (D-106)', () => {
  // Un nivel pequeño: piso corrido con un ruido cada dos golpes, a 120 BPM (una acción por segundo).
  const objs = [{ k: 'platform', t: 0, y: 0, len: 64 }, ...Array.from({ length: 20 }, (_, i) => ({ k: 'noise', t: 4 + i * 2, y: 0 }))];
  const nivel = { v: 2, titulo: 'Neón', artista: '', autor: 'Rayo', bpm: 120, inicio: 0.5, vel: 1, fin: 60, pasado: 1, objs };
  const file = (extra: object = {}) => JSON.stringify({ formato: 'pulso-nivel', version: 2, titulo: 'Neón', artista: '', autor: 'Rayo', letra: '', duracion: 0, base: 'neon', nivel, ...extra });
  const read = (txt: string) => {
    const r = parseLevelFile(txt);
    if (!r.ok) throw new Error(r.reason);
    return r.level;
  };
  const sending = () => {
    const out: { body?: Record<string, unknown> } = {};
    const http = (async (_: string, init?: RequestInit) => {
      out.body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(null, { status: 201 });
    }) as typeof fetch;
    return { out, http };
  };

  it('lee el mapa sin letra y vuelve a salir igual en el archivo', () => {
    const l = read(file());
    expect(l.base).toBe('neon');
    expect(l.map!.objs).toHaveLength(21);
    expect(JSON.parse(levelFile(l))).toMatchObject({ version: 2, base: 'neon', nivel });
    expect(read(levelFile(l))).toEqual(l);
  });

  it('la dificultad y la duración salen de lo que pide el mapa', () => {
    const l = read(file());
    expect(mapPace(l.map!).pace).toBeCloseTo(20 / 19);
    // La velocidad del nivel también cuenta, igual que en el editor de PULSO.
    expect(mapPace({ ...l.map!, vel: 1.6 })).toMatchObject({ pace: mapPace(l.map!).pace, difficulty: 'extremo' });
    expect(mapDuration(l.map!)).toBe(31);
    expect(fileStats(l)).toMatchObject({ lines: 0, words: 0, duration: 31, difficulty: 'dificil' });
    expect(fileStats(read(file({ letra: LRC })))).toMatchObject({ lines: 4, difficulty: 'dificil' });
    const b = mapBars(l.map!, 12);
    expect(b).toHaveLength(12);
    expect(Math.max(...b)).toBe(100);
  });

  it('las escenas cuentan en la dificultad, con la misma cuenta que PULSO', () => {
    // Los mismos números están en scripts/niveles.test.js de PULSO: si cambia una cuenta, cambian las dos.
    const verse = (i: number) => ({ k: 'verse', t: i * 16, y: 0, txt: 'una dos tres cuatro cinco seis siete ocho nueve diez once' });
    const song = (dif?: string, extra: object[] = []) =>
      cleanMap({ ...nivel, vel: 1, bpm: 120, objs: [...[0, 1, 2, 3, 4, 5].map(verse), { k: 'scene', t: 0, y: 0, len: 96, ...(dif ? { dif } : {}) }, ...extra] })!;
    for (const d of ['facil', 'normal', 'dificil', 'extremo']) expect(mapPace(song(d)).difficulty).toBe(d);
    expect(mapPace(song('paseo')).difficulty).toBe('facil');
    // El archivo no escribe lo que está de fábrica: sin dificultad, es normal.
    expect(mapPace(song()).pace).toBeCloseTo((66 * 0.6) / 47.2727, 3);
    expect(mapPace(song('normal', [{ k: 'noise', t: 20, y: 0 }, { k: 'noise', t: 40, y: 0 }])).pace).toBeCloseTo(mapPace(song()).pace);
    expect(mapPace(cleanMap({ ...nivel, vel: 1, bpm: 120, objs: [{ k: 'scene', t: 0, y: 0, len: 40 }] })!).pace).toBeCloseTo((33 * 0.6) / 19.2, 3);
  });

  it('quita lo que no tiene forma de pieza y rechaza mapas dañados o vacíos', () => {
    const m = cleanMap({ ...nivel, objs: [...objs, null, 5, { k: 'noise', t: 'x' }, { k: '<b>', t: 1 }, { k: 'word', t: 2, y: 9e9, txt: 'x'.repeat(199), mal: { a: 1 }, g: [1, 'a', 2.5, 4000] }] })!;
    expect(m.objs).toHaveLength(22);
    expect(m.objs.at(-1)).toEqual({ k: 'word', t: 2, y: 20_000, txt: 'x'.repeat(160), g: [1] });
    expect(cleanMap({ ...nivel, bpm: 9000 })).toBeNull();
    expect(parseLevelFile(file({ nivel: { objs: 'no' } }))).toMatchObject({ ok: false, reason: expect.stringMatching(/dañado/) as string });
    expect(parseLevelFile(file({ nivel: { ...nivel, objs: objs.slice(0, 3) } }))).toMatchObject({ ok: false, reason: expect.stringMatching(/pocas piezas/) as string });
    expect(read(file({ base: '../x' })).base).toBeUndefined();
  });

  it('las imágenes viajan dentro del mapa, y solo si son mapas de bits de tamaño razonable', () => {
    const ok = { id: 'i1', n: 'mi cara', w: 64, h: 40, d: `data:image/webp;base64,${'A'.repeat(400)}` };
    const m = cleanMap({
      ...nivel,
      imgs: [ok, ok, { ...ok, id: 'i2', d: 'https://otro.sitio/x.png' }, { ...ok, id: 'i3', d: 'data:image/svg+xml;base64,AAAA' }, { ...ok, id: 'i4', d: `data:image/png;base64,${'A'.repeat(90_000)}` }, { ...ok, id: '<b>' }, { ...ok, id: 'i5', w: 9000 }, null],
    })!;
    expect(m.imgs).toEqual([ok]);
    expect(cleanMap(nivel)).not.toHaveProperty('imgs');
    expect(mapBytes(m)).toBeGreaterThan(JSON.stringify(m).length);
    expect(read(file({ nivel: { ...nivel, imgs: [ok] } })).map!.imgs).toEqual([ok]);
  });

  it('publicar exige haberlo pasado y manda el mapa con su número de piezas', async () => {
    const { out, http } = sending();
    expect(await publishLevel('https://x', 'k', 't', read(file({ nivel: { ...nivel, pasado: 0 } })), http)).toEqual({ error: NOT_PASSED });
    expect(out.body).toBeUndefined();
    expect(await publishLevel('https://x', 'k', 't', read(file()), http)).toEqual({ ok: true });
    expect(out.body).toMatchObject({ pieces: 21, base: 'neon', lines: 0, difficulty: 'dificil', map: { pasado: 1 } });
    await publishLevel('https://x', 'k', 't', { title: 'T', artist: '', author: 'A', lyrics: LRC, duration: 0 }, http);
    expect(out.body).not.toHaveProperty('map');
    expect(out.body).not.toHaveProperty('pieces');
  });

  it('la lista no trae los mapas; la página del nivel sí', async () => {
    const urls: string[] = [];
    const id = '11111111-2222-3333-4444-555555555555';
    const http = (async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify([{ id, title: 'T', lyrics: '', pieces: 21, map: nivel, base: 'neon' }]));
    }) as typeof fetch;
    await loadLevels('https://x', 'k', { q: '', diff: '', order: 'recientes' }, 0, http);
    const l = await loadLevel('https://x', 'k', id, http);
    expect(urls[0]).not.toMatch(/,map/);
    expect(urls[1]).toMatch(/,map,base/);
    expect(l).toMatchObject({ pieces: 21, base: 'neon' });
    expect(l!.map!.objs).toHaveLength(21);
  });
});

describe('niveles de PULSO con la música adentro (D-114)', () => {
  const datos = Buffer.from('ID3 música de prueba '.repeat(20)).toString('base64');
  const luces = { bpm: 96, lluvias: [[8, 20, 'robot']], objs: [{ k: 'color', t: 4, y: 0, hue: 30 }] };
  const file = (extra: object = {}) =>
    JSON.stringify({ formato: 'pulso-nivel', version: 3, titulo: 'Mía', artista: 'Banda', autor: 'Yo', letra: LRC, duracion: 90, luces, audio: { tipo: 'audio/mpeg', nombre: 'Banda - Mía.mp3', datos }, ...extra });
  const read = (txt: string) => {
    const r = parseLevelFile(txt);
    if (!r.ok) throw new Error(r.reason);
    return r.level;
  };
  const uid = '11111111-2222-4333-8444-555555555555';
  /** Una nube de mentira que anota lo que le piden. */
  const cloud = (level = 201, upload = 200) => {
    const calls: { method: string; url: string; body: unknown }[] = [];
    const http = (async (url: string, init?: RequestInit) => {
      calls.push({ method: init?.method ?? 'GET', url, body: init?.body });
      if (url.includes('/storage/')) return new Response(upload === 200 ? '{}' : JSON.stringify({ message: 'new row violates row-level security policy' }), { status: upload });
      return level === 201 ? new Response(null, { status: 201 }) : new Response('{}', { status: level });
    }) as typeof fetch;
    return { calls, http };
  };

  it('lee la letra, la música y las luces, y vuelve a salir igual', () => {
    const l = read(file());
    expect(l.song).toMatchObject({ type: 'audio/mpeg', name: 'Banda - Mía.mp3', data: datos });
    expect(l.lyrics).toBe(LRC);
    expect(l.look).toEqual(luces);
    expect(JSON.parse(levelFile(l))).toEqual(JSON.parse(file()));
    expect(Buffer.from(toBase64(toBytes(datos))).toString()).toBe(datos);
  });

  it('un nivel con música pero sin letra dice qué hacer', () => {
    expect(parseLevelFile(file({ letra: '' }))).toEqual({ ok: false, reason: NO_LYRICS });
  });

  it('rechaza lo que no es música o pesa demasiado', () => {
    const no = (audio: unknown) => parseLevelFile(file({ audio }));
    for (const audio of [5, { tipo: 'text/html', datos }, { tipo: 'audio/mpeg', datos: '<script>'.repeat(20) }, { tipo: 'audio/wav', datos }]) expect(no(audio)).toMatchObject({ ok: false, reason: expect.stringMatching(/música/) as string });
    expect(cleanSong({ tipo: 'audio/mpeg', nombre: 'x', datos: 'A'.repeat(Math.ceil((MAX_SONG * 4) / 3) + 8) })).toBeNull();
    expect(songPath('../../otro.mp3')).toBeNull();
    expect(songPath(`${uid}/${uid}.mp3`)).toBe(`${uid}/${uid}.mp3`);
  });

  it('sin autorización se publica sin música; con ella, primero sube el audio y anota el permiso', async () => {
    const plain = cloud();
    expect(await publishLevel('https://x', 'k', 't', read(file()), plain.http)).toEqual({ ok: true });
    expect(plain.calls).toHaveLength(1);
    expect(JSON.parse(String(plain.calls[0]!.body))).not.toHaveProperty('audio_path');
    const ok = cloud();
    expect(await publishLevel('https://x', 'k', 't', read(file()), ok.http, { uid, permission: ' ' })).toEqual({ error: NO_PERMISSION });
    expect(ok.calls).toHaveLength(0);
    expect(await publishLevel('https://x', 'k', 't', read(file()), ok.http, { uid, permission: 'La Banda' })).toEqual({ ok: true });
    expect(ok.calls.map((c) => c.method)).toEqual(['POST', 'POST']);
    expect(ok.calls[0]!.url).toMatch(new RegExp(`/storage/v1/object/pulso-musica/${uid}/[0-9a-f-]{36}\\.mp3$`));
    expect(Buffer.from(await (ok.calls[0]!.body as Blob).arrayBuffer()).toString('base64')).toBe(datos);
    const sent = JSON.parse(String(ok.calls[1]!.body)) as Record<string, unknown>;
    expect(sent.permission).toBe('La Banda');
    expect(ok.calls[0]!.url.endsWith(String(sent.audio_path))).toBe(true);
    expect(JSON.stringify(sent)).not.toContain(datos);
  });

  it('si el nivel no queda, la música subida se borra; si la música no sube, no hay nivel', async () => {
    const bad = cloud(400);
    expect(await publishLevel('https://x', 'k', 't', read(file()), bad.http, { uid, permission: 'La Banda' })).toHaveProperty('error');
    expect(bad.calls.map((c) => c.method)).toEqual(['POST', 'POST', 'DELETE']);
    expect(bad.calls[2]!.url).toBe(bad.calls[0]!.url);
    const denied = cloud(201, 403);
    expect(await publishLevel('https://x', 'k', 't', read(file()), denied.http, { uid, permission: 'La Banda' })).toMatchObject({ error: expect.stringMatching(/no está autorizada/) as string });
    expect(denied.calls).toHaveLength(1);
  });

  it('al bajar, la música firmada vuelve a quedar dentro del nivel', async () => {
    const path = `${uid}/${uid}.mp3`;
    const http = (async (url: string) => (url.includes('/sign/') ? new Response(JSON.stringify([{ path, signedURL: '/object/x?token=1', error: null }])) : new Response(Buffer.from(datos, 'base64')))) as typeof fetch;
    expect(await fetchSong('https://x', 'k', path, 'Banda - Mía', http)).toMatchObject({ type: 'audio/mpeg', data: datos });
    expect(await fetchSong('https://x', 'k', path, 'x', (async () => new Response('', { status: 400 })) as unknown as typeof fetch)).toBeNull();
    const [l] = parseLevels([{ id: uid, title: 'Mía', lyrics: LRC, audio_path: path, permission: 'La Banda', look: luces }]);
    expect(l).toMatchObject({ audioPath: path, permission: 'La Banda', look: luces });
    expect(parseLevels([{ id: uid, title: 'Mía', lyrics: LRC, audio_path: 'https://malo/x.mp3' }])[0]).not.toHaveProperty('audioPath');
  });
});
