import { describe, expect, it } from 'vitest';
import { cleanMap, mapBars, mapDuration, mapPace } from './pulso-mapa.ts';
import {
  NOT_PASSED,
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

const LRC = ['[ti:Canción de prueba]', '[ar:Los Prueba]', '[00:10.00] una dos tres', '[00:12.50] cuatro cinco', '[00:15.00] seis siete ocho', '[00:18.00] nueve diez'].join('\n');

describe('niveles de PULSO: letra y dificultad', () => {
  it('lee la letra LRC como la lee PULSO', () => {
    const lines = parseLrc('[00:05.5]hola <00:05.80>mundo\n[00:01.00][00:03.00] eco\n\n[ar:x]\n[00:02.00]   \n[offset:+500]');
    expect(lines.map((l) => l.text)).toEqual(['eco', 'eco', 'hola mundo']);
    expect(lines[0]!.t).toBeCloseTo(1.5);
    expect(lines[2]!.t).toBeCloseTo(6);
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
    expect(no('x'.repeat(420_001))).toMatch(/muy grande/);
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
    expect(mapDuration(l.map!)).toBe(31);
    expect(fileStats(l)).toMatchObject({ lines: 0, words: 0, duration: 31, difficulty: 'dificil' });
    expect(fileStats(read(file({ letra: LRC })))).toMatchObject({ lines: 4, difficulty: 'dificil' });
    const b = mapBars(l.map!, 12);
    expect(b).toHaveLength(12);
    expect(Math.max(...b)).toBe(100);
  });

  it('quita lo que no tiene forma de pieza y rechaza mapas dañados o vacíos', () => {
    const m = cleanMap({ ...nivel, objs: [...objs, null, 5, { k: 'noise', t: 'x' }, { k: '<b>', t: 1 }, { k: 'word', t: 2, y: 9e9, txt: 'x'.repeat(99), mal: { a: 1 }, g: [1, 'a', 2.5, 4000] }] })!;
    expect(m.objs).toHaveLength(22);
    expect(m.objs.at(-1)).toEqual({ k: 'word', t: 2, y: 20_000, txt: 'x'.repeat(60), g: [1] });
    expect(cleanMap({ ...nivel, bpm: 9000 })).toBeNull();
    expect(parseLevelFile(file({ nivel: { objs: 'no' } }))).toMatchObject({ ok: false, reason: expect.stringMatching(/dañado/) as string });
    expect(parseLevelFile(file({ nivel: { ...nivel, objs: objs.slice(0, 3) } }))).toMatchObject({ ok: false, reason: expect.stringMatching(/pocas piezas/) as string });
    expect(read(file({ base: '../x' })).base).toBeUndefined();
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
