import { beforeAll, describe, expect, it } from 'vitest';
import { putCar } from '../../../../packages/games/derrape/physics.ts';
import { newRace, type Race } from '../../../../packages/games/derrape/race.ts';
import { buildTrack, gridHeight, type Track } from '../../../../packages/games/derrape/track.ts';
import { mapById } from '../../../../packages/games/derrape/maps.ts';
import { buildTrek } from '../../../../packages/games/derrape/trek.ts';
import { CUTS, LONG, reachable, Recovery } from './recovery.ts';

const at = (r: Race, s: number): Race => { putCar(r.racers[0]!.car, r.track, s, 1, 0); return r; };
// Armar un mundo tarda varios segundos: se arma uno de cada uno y cada prueba corre su propia carrera encima.
const tracks: Record<string, Track> = {};
beforeAll(() => {
  for (const map of ['canon', 'bosque', 'nieve']) tracks[map] = buildTrack(mapById(map));
  for (const map of ['travesia', 'rally3']) tracks[map] = buildTrek(map);
}, 120_000);
const race = (map: string): Race => { const trek = map === 'travesia' || map === 'rally3'; return at(newRace({ map, car: 'colibri', level: 'normal', seed: 4, track: tracks[map]!, ...(trek && { rivals: 0 }) }), trek ? 1500 : 700); };
describe('vienen por el carro', () => {
  it('nada queda enterrado ni en el aire, y la cámara siempre está sobre el suelo', () => {
    for (const map of Object.keys(tracks)) {
      const r = race(map);
      expect(reachable(r)).toBe(true);
      const k = new Recovery(r), id = r.track.map.id;
      for (let t = 0; t < LONG - 0.1; t += 0.1) {
        k.step(0.1);
        for (const v of [k.scene.truck, k.scene.pickup]) expect(Math.abs(v.p[1] - gridHeight(r.track, v.p[0], v.p[2])), `${id} ${t.toFixed(1)}`).toBeLessThan(2.2);
        expect(k.tv.eye[1] - gridHeight(r.track, k.tv.eye[0], k.tv.eye[2]), `${id} ${t.toFixed(1)}`).toBeGreaterThan(0.5);
        expect(k.scene.heli.p[1] - gridHeight(r.track, k.scene.heli.p[0], k.scene.heli.p[2]), `${id} ${t.toFixed(1)}`).toBeGreaterThan(4);
      }
    }
  }, 60000);
  it('lo enganchan y se lo llevan, y se acaba solo', () => {
    const r = race('canon'), k = new Recovery(r), c = r.racers[0]!.car, x = c.x, z = c.z;
    while (!k.done) { k.step(0.05); if (!k.done && k.scene.rope) { const [a, b] = k.scene.rope; expect(Math.hypot(a[0] - b[0], a[2] - b[2])).toBeLessThan(11); } }
    expect(k.scene.pilot).toBeNull();
    expect(Math.hypot(c.x - x, c.z - z)).toBeGreaterThan(8);
  });
  it('antes de engancharlo no lo mueven, y se puede pasar', () => {
    const r = race('bosque'), k = new Recovery(r), c = r.racers[0]!.car, x = c.x;
    for (let t = 0; t < CUTS[2] - 0.2; t += 0.1) k.step(0.1);
    expect(c.x).toBe(x);
    k.skip();
    expect(k.done).toBe(true);
  });
  it('por un carro que cayó lejos de la vía no va nadie', () => {
    const r = race('canon');
    r.racers[0]!.car.y -= 12;
    expect(reachable(r)).toBe(false);
  });
});
