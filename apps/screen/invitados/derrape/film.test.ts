import { describe, expect, it } from 'vitest';
import { autopilot, newRace, tickRace } from '../../../../packages/games/derrape/race.ts';
import { ground } from '../../../../packages/games/derrape/track.ts';
import { Reel } from '../../../../packages/games/derrape/replay.ts';
import { around, Moments, MOST, Take, trim, type Look } from './film.ts';

function run(map: string, seconds: number): { reel: Reel; moments: Moments } {
  const r = newRace({ map, car: 'colibri', level: 'dificil', seed: 5, rivals: 4 }), reel = new Reel(r), moments = new Moments();
  for (let t = 0; t < seconds; t += 1 / 60) {
    const i = autopilot(r, 1);
    reel.before(i); tickRace(r, i, 1 / 60); reel.after();
    for (const e of r.events.splice(0)) moments.hear(e, r, reel.seconds);
  }
  return { reel, moments };
}

describe('La repetición: momentos y tomas', () => {
  const { reel, moments } = run('canon', 24);
  it('la salida queda marcada, y los momentos van en orden y separados', () => {
    expect(moments.list[0]!.name).toBe('Salida');
    moments.list.slice(1).forEach((m, n) => expect(m.at - moments.list[n]!.at).toBeGreaterThan(0));
    expect(moments.beside(-1, 1)).toBe(moments.list[0]);
    expect(moments.beside(0, -1)).toBeNull();
  });
  it('de dos cosas casi al tiempo queda la mejor, y un salto se marca donde despega', () => {
    const m = new Moments(), r = reel.race;
    m.hear({ type: 'choque', who: 1, hard: 13, x: 0, y: 0, z: 0, part: 0 }, r, 20);
    m.hear({ type: 'derribo', name: 'Ana' }, r, 21);
    m.hear({ type: 'salto', time: 1.5 }, r, 41.5);
    expect(m.list.map((q) => q.name)).toEqual(['Derribo: Ana', 'Salto de 1,5 s']);
    expect(m.list[1]!.at).toBeCloseTo(40);
    expect(m.best!.name).toBe('Derribo: Ana');
  });
  it('el trozo nunca queda al revés, ni muy corto, ni más largo de lo que se guarda', () => {
    for (const at of [0, 3, 50, 99, 200]) for (const side of ['from', 'to'] as const) for (const was of [{ from: 10, to: 18 }, { from: 0, to: 60 }]) {
      const r = trim(was, side, at, 100);
      expect(r.from).toBeGreaterThanOrEqual(0);
      expect(r.to).toBeLessThanOrEqual(100);
      expect(r.to - r.from).toBeGreaterThanOrEqual(1);
      expect(r.to - r.from).toBeLessThanOrEqual(MOST);
    }
    const near = around({ at: 1, name: '', who: 0, good: 1 }, 100);
    expect(near.from).toBe(0);
    expect(around(null, 3)).toEqual({ from: 0, to: 3 });
  });
  it('la misma toma sale igual dos veces, y otra tanda corta distinto', () => {
    const film = (look: Look): string[] => { const t = new Take(reel, 5, look), out: string[] = []; for (let i = 0; i < 60 * 15; i++) { t.step(1 / 60); const s = `${t.tv?.cam} ${t.tv?.who}`; if (s !== out.at(-1)) out.push(s); } return [...out, String(t.tv?.eye), String(t.race.racers[0]!.car.x)]; };
    const a = film({ lens: 'auto', who: 0, take: 0 });
    expect(film({ lens: 'auto', who: 0, take: 0 })).toEqual(a);
    expect(film({ lens: 'auto', who: 0, take: 1 })).not.toEqual(a);
    expect(a.length).toBeGreaterThan(3);
    expect(a.some((s) => s.startsWith('estudio'))).toBe(false);
  }, 30_000);
  it('las cámaras de la ruta quedan paradas sobre la vía, nunca enterradas', () => {
    for (const lens of ['bajo', 'poste', 'grua'] as const) for (let take = 0; take < 3; take++) {
      const t = new Take(reel, 3, { lens, who: 0, take });
      while (!t.end) {
        t.step(1 / 20);
        const [x, y, z] = t.tv!.eye;
        if (t.tv!.cam === lens) expect(y - ground(reel.race.track, x, z, -1, { y: 0, nx: 0, ny: 1, nz: 0, s: 0, d: 0, i: 0, surface: 'grava' }, false).y).toBeGreaterThan(0.25);
      }
    }
  }, 30_000);
  it('con cámara y carro fijos no se mueve de ahí, y la del piloto no usa las de la transmisión', () => {
    const t = new Take(reel, 4, { lens: 'dron', who: 2, take: 0 });
    for (let i = 0; i < 600; i++) { t.step(1 / 60); expect([t.tv!.cam, t.tv!.who]).toEqual(['dron', 2]); }
    t.aim({ lens: 'piloto', who: 0, take: 0 });
    expect(t.tv).toBeNull();
    expect(t.seconds).toBeCloseTo(14, 1);
  }, 30_000);
});
