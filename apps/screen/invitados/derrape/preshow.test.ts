// La previa de un evento (D-151): qué sale, en qué orden, y que ninguna vuelta falle si llega o se va gente.
import { describe, expect, it } from 'vitest';
import { DOORS, type DakartEvent } from '../../../../packages/games/derrape/event.ts';
import { newRace } from '../../../../packages/games/derrape/race.ts';
import { buildTrek, TREKS } from '../../../../packages/games/derrape/trek.ts';
import type { Mate } from '../../../../packages/games/derrape/wire.ts';
import { shoot, teamAt } from './opening.ts';
import { camp, countOf, isOpen, round, span, whenOf, type Pre } from './preshow.ts';

const AT = new Date(2026, 11, 26, 20, 0).getTime(), MIN = 60_000;
const event: DakartEvent = { code: 'ACDEF', name: 'Copa del Polvo', map: 'duna', level: 'normal', at: AT, note: 'Veinte cupos.', sponsors: ['Mamut Herd'] };
const mates = (n: number): Mate[] => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `P${i}`, car: 'toro', paint: 1, land: 'peru', on: true, racing: false, ready: false, finish: 0, out: false }));
const pre = (n: number, e = event): Pre => ({ event: e, left: () => 0, crew: () => mates(n), gather: () => null, eyes: () => 0, me: 1 });

describe('la previa de un evento', () => {
  it('dice cuándo es sin confundir hoy con mañana', () => {
    expect([whenOf(AT, AT - 12 * MIN), whenOf(AT, AT + 1)]).toEqual(['en 12 min', 'en vivo']);
    expect(whenOf(AT, AT - 5 * 60 * MIN)).toMatch(/^hoy, 8:00/);
    expect(whenOf(AT, new Date(2026, 11, 25, 23, 50).getTime())).toMatch(/^mañana, 8:00/);
    expect(whenOf(AT, new Date(2026, 11, 20).getTime())).toMatch(/26/);
    expect([countOf(3_909_000), countOf(754_000), countOf(6_100), countOf(-5)]).toEqual(['1:05:09', '12:34', '0:07', '0:00']);
    expect([isOpen(event, AT - DOORS - 1), isOpen(event, AT - DOORS)]).toEqual([false, true]);
  });
  // Una por tierra: armarlas todas en una sola prueba se pasaba del minuto en un PC cargado.
  it.each(TREKS.map((t) => [t.id, t] as const))('en %s hay cámara para todo en cada vuelta, con sala vacía o llena', (_, t) => {
    const track = buildTrek(t.id);
    // El campamento puede tener menos carros que la sala: los recién llegados entran en la vuelta siguiente.
    for (const [here, room] of [[1, 0], [1, 20], [20, 20], [8, 2]] as const) {
      const r = newRace({ map: t.id, car: 'colibri', level: 'normal', seed: 4, track, crew: mates(here), me: 1 });
      for (let lap = 0; lap < 4; lap++) {
        const cuts = round(r, pre(room), lap);
        expect(cuts.some((c) => c.scene === 'equipos')).toBe(room > 0);
        for (const c of cuts) {
          if (c.scene === 'equipos') expect(r.racers[teamAt(r, c.shot)]).toBeDefined();
          const v = shoot(r, c, c.seconds / 2);
          expect([...v.eye, ...v.look].every(Number.isFinite), `${t.id} ${c.scene} ${c.shot}`).toBe(true);
        }
      }
    }
  }, 60_000);
  it('la primera vuelta presenta el evento, y las charlas cambian de una a otra', () => {
    const r = newRace({ map: 'duna', car: 'colibri', level: 'normal', seed: 4, track: buildTrek('duna'), crew: mates(2), me: 1 });
    const talk = (lap: number, e = event): string[] => round(r, pre(2, e), lap).flatMap((c) => c.lines?.map((l) => l.text) ?? []);
    expect(talk(0).join(' ')).toMatch(/Copa del Polvo.*8:00.*Veinte cupos/);
    expect(talk(0)).toContain(camp(2));
    expect(new Set([0, 1, 2].map((n) => talk(n).join())).size).toBe(3);
    expect(round(r, pre(2, { ...event, sponsors: [] }), 0).some((c) => c.scene === 'apoyo')).toBe(false);
    expect(span({ who: 1, text: 'Sí.' })).toBe(3);
  }, 60_000);
});
