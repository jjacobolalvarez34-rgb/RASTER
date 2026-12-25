import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { activeSession, sayAuth, signUp } from './nube.ts';
import { linkOf, parseMine } from './mio.ts';
import { loadNotes, loadProfile, notesQuery, parseDrafts, parseNotes, parseProfile, removeMine, saveProfile, sendNote } from './pulso-gente.ts';
import { AVATARS, SEALS, avatarSvg, levelNeed, playerLevel } from './pulso-logros.ts';
import { fromGame } from './pulso-subir.ts';
import { loadLevelsWhere } from './pulso.ts';
import { loadPending } from './revisar.ts';

const ID = '11111111-2222-4333-8444-555555555555';
const UID = '99999999-2222-4333-8444-555555555555';
const S = { token: 'tok', refresh: 'ref', expires: Date.now() + 3_600_000, uid: UID };
const fake = (reply: (url: string, init?: RequestInit) => Response) => {
  const calls: { url: string; init?: RequestInit }[] = [];
  const http = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return reply(url, init);
  }) as typeof fetch;
  return { http, calls };
};
const res = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status });
const body = (c: { init?: RequestInit }) => JSON.parse(String(c.init?.body)) as Record<string, unknown>;

afterEach(() => vi.unstubAllGlobals());

describe('la página y el juego dicen lo mismo', () => {
  const game = readFileSync(new URL('../../store/juegos/pulso/index.html', import.meta.url), 'utf8');
  it('logros, dibujos y niveles del perfil', () => {
    const at = game.indexOf('const SEALS=');
    const seals = [...game.slice(at, game.indexOf('const sealsOf', at)).matchAll(/\['([^']+)','([^']+)','([^']+)',/g)].map((m) => [m[1], m[2], m[3]]);
    expect(SEALS).toEqual(seals);
    for (const a of AVATARS) expect(game).toContain(a);
    expect(game).toContain('levelNeed=n=>Math.round(6000*Math.pow(Math.max(0,n-1),1.6))');
  });
  it('la cuenta del nivel', () => {
    expect(playerLevel(0)).toEqual({ n: 1, k: 0, left: 6000 });
    expect(playerLevel(levelNeed(5)).n).toBe(5);
    expect(playerLevel(levelNeed(5) - 1).n).toBe(4);
    expect(avatarSvg(-1)).toContain('<svg');
    expect(avatarSvg(NaN)).toBe(avatarSvg(0));
  });
});

describe('cuenta', () => {
  it('crear: con sesión, por confirmar o con el motivo en palabras', async () => {
    const ok = fake(() => res({ access_token: 'a', refresh_token: 'b', user: { id: 'u' } }));
    expect(await signUp('https://x/', 'k', ' a@b.co ', 'secreto', ok.http)).toMatchObject({ session: { uid: 'u' } });
    expect(ok.calls[0]!.url).toBe('https://x/auth/v1/signup');
    expect(body(ok.calls[0]!)).toEqual({ email: 'a@b.co', password: 'secreto' });
    expect(await signUp('https://x', 'k', 'a@b.co', 'x', fake(() => res({ id: 'u' })).http)).toEqual({ confirm: true });
    expect(await signUp('https://x', 'k', 'a@b.co', 'x', fake(() => res({ error_code: 'user_already_exists' }, 422)).http)).toMatchObject({ error: expect.stringMatching(/Ya hay una cuenta/) });
    expect(sayAuth(400, { error_code: 'email_not_confirmed' })).toMatch(/confirmar/);
    expect(sayAuth(429, null)).toMatch(/Espera/);
  });

  it('sin internet no se cierra la sesión, y si el juego ya la renovó se usa esa', async () => {
    const mem = new Map<string, string>([['raster-web-sesion', JSON.stringify({ ...S, expires: 1000 })]]);
    vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v), removeItem: (k: string) => mem.delete(k) });
    const down = (async () => {
      throw new Error('red');
    }) as typeof fetch;
    expect(await activeSession('https://x', 'k', down, 2000)).toBeNull();
    expect(mem.has('raster-web-sesion')).toBe(true);
    const raced = fake(() => {
      mem.set('raster-web-sesion', JSON.stringify({ ...S, token: 'del juego' }));
      return res({}, 400);
    });
    expect(await activeSession('https://x', 'k', raced.http, 2000)).toMatchObject({ token: 'del juego' });
    expect(mem.has('raster-web-sesion')).toBe(true);
  });
});

describe('publicaciones', () => {
  it('lee con cuidado y pide solo las publicadas de PULSO', async () => {
    const [n, ...rest] = parseNotes([{ id: ID, title: ' Hola  ya ', author: 'Ana', body: 'a\r\n\r\n\r\n\r\nb', photos: ['https://malo.test/x.jpg'], profile: 'x', level_id: ID, comments: -2 }, { id: 'raro', title: 'T' }, null]);
    expect(rest).toHaveLength(0);
    expect(n).toMatchObject({ title: 'Hola ya', body: 'a\n\nb', photo: null, profile: null, level: ID, comments: 0 });
    expect(notesQuery()).toMatch(/status=eq\.publicado&kind=eq\.pulso&/);
    const none = fake(() => res([]));
    expect(await loadNotes('https://x', 'k', { id: "1'; borrar" }, 0, none.http)).toEqual([]);
    expect(none.calls).toHaveLength(0);
  });

  it('con texto sale al instante; con imagen va a su carpeta y espera revisión', async () => {
    const t = fake(() => res([{ id: ID }], 201));
    expect(await sendNote('https://x', 'k', S, { title: 'Mi nivel', body: 'hola', author: 'Ana', level: ID }, t.http)).toEqual({ id: ID, waiting: false });
    expect(body(t.calls[0]!)).toMatchObject({ kind: 'pulso', status: 'publicado', photos: [], level_id: ID });
    const p = fake(() => res([{ id: ID }], 201));
    expect(await sendNote('https://x', 'k', S, { title: 'Mi nivel', body: '', author: 'Ana', image: new Blob(['x']) }, p.http)).toEqual({ id: ID, waiting: true });
    expect(p.calls[0]!.url).toMatch(new RegExp(`/storage/v1/object/comunidad/${UID}/pulso/[0-9a-f-]{36}\\.jpg$`));
    expect(body(p.calls[1]!)).toMatchObject({ status: 'revision', level_id: null });
    expect(p.calls[1]!.url).toContain('/community_posts');
  });

  it('dice por qué no: título corto, tope por hora, imagen que no subió', async () => {
    const no = fake(() => res({ message: 'new row violates row-level security policy' }, 403));
    expect(await sendNote('https://x', 'k', S, { title: 'a', body: '', author: 'Ana' }, no.http)).toMatchObject({ error: expect.stringMatching(/3 letras/) });
    expect(no.calls).toHaveLength(0);
    expect(await sendNote('https://x', 'k', S, { title: 'Hola', body: '', author: 'Ana' }, no.http)).toMatchObject({ error: expect.stringMatching(/5 publicaciones/) });
    expect(await sendNote('https://x', 'k', S, { title: 'Hola', body: '', author: 'Ana', image: new Blob(['x']) }, no.http)).toHaveProperty('error');
    expect(no.calls).toHaveLength(2);
  });

  it('en lo mío y por revisar salen con su nombre y su enlace', async () => {
    const [m] = parseMine([{ id: ID, kind: 'pulso', title: 'Hola', status: 'publicado', created_at: 'x' }], null);
    expect(linkOf(m!, '../../')).toBe(`../../pulso/publicacion/?id=${ID}`);
    const q = fake((u) => res(u.includes('community_posts') ? [{ id: ID, kind: 'pulso', title: 'Hola', photos: [], status: 'revision' }] : []));
    const list = await loadPending('https://x', 'k', S, q.http, ['pulso_levels', 'community_posts'], true);
    expect(list[0]!.label).toBe('Publicación de PULSO');
    expect(q.calls.find((c) => c.url.includes('community_posts'))!.url).toContain('&kind=eq.pulso');
    expect(q.calls.find((c) => c.url.includes('pulso_levels'))!.url).not.toContain('kind=eq');
  });
});

describe('perfil', () => {
  it('solo logros y dibujos conocidos', async () => {
    const p = parseProfile([{ id: ID, name: 'Un nombre larguísimo de verdad', avatar: 99, score: -5, seals: ['jefe', '<b>', 'luz'] }]);
    expect(p).toMatchObject({ score: 0, seals: ['luz', 'jefe'] });
    expect(p!.name).toHaveLength(16);
    expect(p!.avatar).toBeLessThan(AVATARS.length);
    expect(parseProfile([])).toBeNull();
    expect(await loadProfile('https://x', 'k', 'x', fake(() => res([])).http)).toBeNull();
  });

  it('guardar cambia el nombre y el dibujo, nunca los puntos', async () => {
    const h = fake(() => res([{ id: ID, name: 'Ana', avatar: 2, score: 900 }], 201));
    expect(await saveProfile('https://x', 'k', S, { name: '  Ana ', avatar: 2 }, h.http)).toMatchObject({ profile: { name: 'Ana', score: 900 } });
    expect(body(h.calls[0]!)).toEqual({ owner: UID, name: 'Ana', avatar: 2 });
    expect(await saveProfile('https://x', 'k', S, { name: ' ', avatar: 0 }, h.http)).toHaveProperty('error');
  });

  it('borrar pide solo lo propio y cree lo que contesta la base', async () => {
    const h = fake(() => res([{ id: ID }]));
    expect(await removeMine('https://x', 'k', S, 'pulso_drafts', ID, h.http)).toBe(true);
    expect(h.calls[0]!.url).toContain(`id=eq.${ID}&owner=eq.${UID}`);
    expect(await removeMine('https://x', 'k', S, 'pulso_drafts', ID, fake(() => res([])).http)).toBe(false);
    expect(await removeMine('https://x', 'k', S, 'pulso_drafts', '*', h.http)).toBe(false);
    expect(parseDrafts([{ id: ID, title: '' }, { id: 'x' }])).toEqual([{ id: ID, title: 'Sin nombre', artist: '', updatedAt: '' }]);
  });

  it('los niveles de un perfil: solo publicados', async () => {
    const h = fake(() => res([]));
    await loadLevelsWhere('https://x', 'k', { profile: ID }, h.http);
    expect(h.calls[0]!.url).toContain(`status=eq.publicado&profile=eq.${ID}`);
    await loadLevelsWhere('https://x', 'k', { ids: ['*'] }, h.http);
    expect(h.calls).toHaveLength(1);
  });
});

it('lo que manda el juego al publicar: solo el texto de un nivel', () => {
  expect(fromGame({ pulso: '{}', nombre: 'mi-nivel.pulso' })).toEqual({ text: '{}', name: 'mi-nivel.pulso' });
  expect(fromGame({ pulso: '{}', nombre: 'cosa.mp3' })).toEqual({ text: '{}', name: 'nivel.pulso' });
  for (const v of [null, 'hola', { pulso: '' }, { pulso: 5 }]) expect(fromGame(v)).toBeNull();
});
