import { statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CARS } from '../../../../packages/games/derrape/cars.ts';
import { COUNTRIES } from '../../../../packages/games/derrape/flags.ts';
import { newRace } from '../../../../packages/games/derrape/race.ts';
import type { Track } from '../../../../packages/games/derrape/track.ts';
import { buildTrek, TREK } from '../../../../packages/games/derrape/trek.ts';
import { STAGES } from '../../../../packages/games/derrape/rally.ts';
import { END } from '../../../../packages/games/derrape/rally-acts.ts';
import { take, told } from './narrator.ts';
import { ABOUT, carName, common, GUESTS, HERS, LIVE, NAMES, PLACE, PODIUM } from './script.ts';
import { chapter } from './opening.ts';
import { TAKES as TOLD } from './rally-takes.ts';
import { TAKES } from './takes.ts';
import { Talk } from './talk.ts';

describe('DAKART: guion de la transmisión', () => {
  it('cada frase del guion tiene su grabación, en la voz que le toca', () => {
    const all = Object.values(LIVE).flat(), his = [...all.flatMap((c) => (c[2] ? [c[0], c[2]] : [c[0]])), ...PLACE, ...PODIUM], hers = [...all.map((c) => c[1]), ...Object.values(ABOUT), ...Object.values(HERS).flat()];
    expect(his.filter((t) => !take(0, t))).toEqual([]);
    expect(hers.filter((t) => !take(1, t))).toEqual([]);
  });
  it('los nombres, los países y los carros están gritados y dichos en calma', () => {
    const call = [...NAMES, ...COUNTRIES.map((c) => c.name), ...CARS.map((c) => carName(c.name))];
    expect(call.flatMap((n) => [`¡${n}!`, `${n}.`]).filter((t) => !take(0, t))).toEqual([]);
  });
  it('las grabaciones van una tras otra, sin huecos, y llenan el archivo justo', () => {
    for (const [name, takes, top] of [['envivo', TAKES, 9], ['rally', TOLD, 15]] as const) {
      let at = 0;
      for (const [, text, from, size, seconds] of takes) { expect(from, text).toBe(at); expect(seconds, text).toBeGreaterThan(0.3); expect(seconds, text).toBeLessThan(top); at += size; }
      expect(statSync(`apps/screen/public/invitados/derrape/${name}.mp3`).size).toBe(at);
    }
  });
  it('en el rally, todo lo que se dice en la ruta, en la presentación y en el campamento está grabado en la voz de quien habla', () => {
    const said = [...STAGES.flatMap((s) => [...s.open, ...s.cues.flatMap((c) => c.say ?? [])]), ...[...STAGES, END].flatMap((s) => s.talks.flatMap((t) => t.lines.map((l) => [t.who, l] as const)))];
    expect(said.length).toBeGreaterThan(400);
    // El silencio de Berta va solo en letras.
    expect(said.filter(([who, text]) => /\p{L}/u.test(text) && !told(who, text))).toEqual([]);
  });
  it('la presentación de una etapa deja terminar cada frase', () => {
    for (const s of STAGES) {
      const cuts = chapter({ track: { world: {} }, racers: Array(8) } as unknown as Parameters<typeof chapter>[0], { open: s.open, first: false, locked: false }), sum = (scene: string): number => cuts.filter((c) => c.scene === scene).reduce((n, c) => n + c.seconds, 0), long = (l: typeof s.open): number => l.reduce((n, [who, text]) => n + told(who, text)![2], 0);
      expect(sum('tierra'), s.map).toBeGreaterThan(long(s.open.slice(0, 1)));
      expect(sum('mapa'), s.map).toBeGreaterThan(long(s.open.slice(1)));
    }
  });
  it('mientras alguien habla por el radio, la cabina se calla, y después sigue', () => {
    const r = newRace({ map: TREK.id, car: 'colibri', level: 'normal', seed: 5, rivals: 3, track: buildTrek() }), k = new Talk(1);
    k.open(r);
    for (let i = 0; i < 60; i++) k.step(r, 0, 0.05);
    k.hush = true; k.step(r, 0, 0.05);
    for (let i = 0; i < 100; i++) { expect(k.now).toBeNull(); k.step(r, 0, 0.05); }
    k.hush = false;
    let back = false;
    for (let i = 0; i < 400; i++) { k.step(r, 0, 0.05); back ||= !!k.now; }
    expect(back).toBe(true);
  }, 120_000);
  it('a cada quien lo llaman por su nombre; si no está grabado, por su país, y a nadie igual que a otro', () => {
    expect([common('juan123'), common('SOFIA_x'), common('xXdarkXx')]).toEqual(['Juan', 'Sofía', null]);
    const track: Track = buildTrek(), r = newRace({ map: TREK.id, car: 'colibri', level: 'normal', seed: 5, rivals: 4, track }), k = new Talk(1);
    [['juan123', 'colombia'], ['xXdarkXx', 'mexico'], ['zzz9', 'mexico'], ['Kilo', 'peru'], ['qwerty', 'japon']].forEach(([name, land], n) => { r.racers[n]!.name = name!; r.racers[n]!.land = land!; });
    k.voiced = true;
    const said = r.racers.map((_, n) => k.name(r, n));
    expect(said[0]).toBe('Juan'); expect(said[1]).toBe('México'); expect(said[3]).toBe('Kilo'); expect(said[4]).toBe('Japón');
    expect(new Set(said).size).toBe(5);
    k.voiced = false;
    expect(k.name(r, 1)).toBe('xXdarkXx');
  }, 120_000);
});
it('quien maneja el carro cuando nadie juega tiene el nombre grabado', () => { for (const n of GUESTS) expect(common(n), n).toBe(n); });
