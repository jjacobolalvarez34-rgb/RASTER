import { describe, expect, it } from 'vitest';
import { DAYS } from '../../../../packages/games/derrape/maps.ts';
import { newCareer, type Career } from '../../../../packages/games/derrape/career.ts';
import { newRace, RIVALS } from '../../../../packages/games/derrape/race.ts';
import { gridHeight } from '../../../../packages/games/derrape/track.ts';
import { buildTrek } from '../../../../packages/games/derrape/trek.ts';
import { frameOf, lasts, longTime, program, tally, topThree } from './ceremony.ts';

const r = newRace({ map: 'rally14', car: 'colibri', level: 'normal', seed: 4, rivals: 7, track: buildTrek('rally14') });
/** Un rally terminado con el jugador en ese puesto. */
const ended = (place: number, flags: string[] = []): Career => {
  const c = newCareer('colibri');
  c.stage = DAYS[2026]; c.places = Array(DAYS[2026]).fill(place); c.flags = flags;
  RIVALS.forEach((v, i) => { c.clock[v.name] = 5000 + i * 100; });
  c.clock.yo = 5000 + (place - 1) * 100 - 50;
  return c;
};
describe('la premiación del rally', () => {
  it('sube a los tres primeros de la tabla general, del tercero al primero', () => {
    for (const place of [1, 2, 3, 6]) {
      const c = ended(place), top = topThree(r, c), up = program(r, c).filter((b) => b.scene === 'podio');
      expect(top.indexOf(0)).toBe(place <= 3 ? place - 1 : -1);
      expect(up.map((b) => b.place)).toEqual([3, 2, 1]);
      expect(up.map((b) => b.who)).toEqual([...top].reverse());
      // A quien no quedó en el podio también se le dice en qué puesto llegó.
      expect(up.at(-1)!.say.some((l) => l.text.includes(`${place}.º`))).toBe(place > 3);
    }
  });
  it('se despiden los siete rivales y Berta, con la voz ya grabada, y nadie se queda a media frase', () => {
    for (const c of [ended(1, ['el farol de Elías']), ended(5)]) {
      const beats = program(r, c), people = beats.filter((b) => b.scene === 'gente');
      expect(new Set(people.map((b) => b.who)).size).toBe(people.length);
      expect(people.length).toBe(c.flags.length ? 7 : 6);
      expect(r.racers[people.at(-1)!.who]!.name).toBe('Nadia Vela');
      for (const b of [...people, beats.find((q) => q.scene === 'berta')!]) expect(b.say.every((l) => l.clip), b.say[0]!.text).toBe(true);
      for (const b of beats) expect(b.seconds).toBeGreaterThan(b.say.reduce((n, l) => n + lasts(l), 0));
    }
  });
  it('ninguna cámara queda bajo el suelo', () => {
    for (const b of program(r, ended(4))) for (let k = 0; k <= 1; k += 0.125) {
      const v = frameOf(r, b, k * b.seconds);
      expect([...v.eye, ...v.look].every(Number.isFinite)).toBe(true);
      expect(v.eye[1] - gridHeight(r.track, v.eye[0], v.eye[2]), `${b.scene} ${b.shot}`).toBeGreaterThan(1);
    }
  });
  it('cuenta lo que pasó', () => {
    const c = ended(1, ['ayudó Kilo', 'ayudó Nadia Vela', 'el farol de Elías']);
    c.parked.toro = c.body;
    expect(tally(c)).toMatchObject({ place: 1, won: 14, helped: 2, cars: 2 });
    expect(longTime(5645)).toBe('1 h 34 min 05 s');
  });
});
