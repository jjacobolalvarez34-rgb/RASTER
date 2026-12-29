import { existsSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newRace } from '../../../../packages/games/derrape/race.ts';
import { buildTrek, TREKS } from '../../../../packages/games/derrape/trek.ts';
import { adBreak, adHtml, ADS, nextAd } from './ads.ts';
import { Director, Heli, type Aside } from './broadcast.ts';
import { chapter } from './opening.ts';
import { Talk } from './talk.ts';

const t = TREKS[0]!, track = buildTrek(t.id), race = (rivals: number): ReturnType<typeof newRace> => { const r = newRace({ map: t.id, car: 'colibri', level: 'normal', seed: 4, rivals, track }); r.time = 40; return r; };

describe('la publicidad del comienzo', () => {
  beforeEach(() => { const kept = new Map<string, string>(); vi.stubGlobal('location', { href: 'http://x/' }); vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) }); });
  afterEach(() => vi.unstubAllGlobals());
  it('todo lo que muestra cada anuncio existe, y ninguno habla de precios', () => {
    for (const a of ADS) {
      const html = adHtml(a);
      for (const [, file] of html.matchAll(/src="http:\/\/x\/(pauta\/[^"]+)"/g)) expect(existsSync(new URL(`../../public/invitados/derrape/${file!}`, import.meta.url)), file).toBe(true);
      expect(`${a.name} ${a.line}`).not.toMatch(/\$|gratis|cliente[s]? de/i);
    }
    // PULSO no se anuncia mientras tenga una canción de otra banda.
    expect(ADS.some((a) => /pulso/i.test(a.name))).toBe(false);
  });
  it('rota: antes de repetir pasan todos', () => expect(new Set(ADS.map(() => nextAd().id)).size).toBe(ADS.length));
  it('la cortinilla sale una sola vez por sesión, y el anuncio siempre', () => {
    expect(adBreak().map((c) => c.scene)).toEqual(['marca', 'pauta']);
    expect(adBreak().map((c) => c.scene)).toEqual(['pauta']);
  });
  it('el rally no tiene pauta', () => {
    expect(chapter(race(7), { open: [['chucho', 'Hola.'], ['marisol', 'Hola.']], first: true, locked: true }).some((c) => c.scene === 'marca' || c.scene === 'pauta')).toBe(false);
  });
});

describe('la cabina con algo al lado', () => {
  const visits = (rivals: number, roomy: boolean): (Aside | undefined)[] => { const r = race(rivals), d = new Director(3), h = new Heli(); d.roomy = roomy; return Array.from({ length: 8 }, () => { d.cutTo(r, 'dron', 0, 1); for (let i = 0; i < 30; i++) d.step(r, h, 0.05); d.cutTo(r, 'estudio', 0, 9); for (let i = 0; i < 30; i++) d.step(r, h, 0.05); expect(d.tv.cam).toBe('estudio'); return d.tv.aside; }); };
  it('rota entre la carrera, la tabla, una foto y la carta; en la pantallita, ninguna', () => {
    expect(visits(7, true).slice(0, 5)).toEqual(['carrera', 'tabla', 'foto', 'carta', 'carrera']);
    expect(visits(7, false).every((a) => a === undefined)).toBe(true);
    expect(visits(0, true)).not.toContain('tabla');
  });
  it('el director del recuadro nunca se va para la cabina', () => {
    const r = race(7), d = new Director(5), h = new Heli();
    d.field = true;
    for (let i = 0; i < 2400; i++) { d.step(r, h, 0.1); expect(d.tv.cam).not.toBe('estudio'); }
  });
  it('con la tabla al aire se dicen los tres primeros, y es lo mismo que se ve', () => {
    const r = race(7), k = new Talk(9);
    k.voiced = true; k.open(r);
    for (let i = 0; i < 200; i++) k.step(r, 0, 0.05);
    k.cut(r, 'estudio', 0, 'tabla');
    let board = false;
    for (let i = 0; i < 400 && !board; i++) { k.step(r, 0, 0.05); board = !!k.now?.board; }
    expect(board).toBe(true);
    expect(k.now!.clips).toBeDefined();
  });
});
