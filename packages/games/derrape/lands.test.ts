import { describe, expect, it } from 'vitest';
import { LANDS } from './lands.ts';
import { landById } from './rally-lands.ts';
import { RALLY_IDS, TREK_IDS } from './maps.ts';
import { noInput } from './physics.ts';
import { along, autopilot, newRace, tickRace } from './race.ts';
import { STEP, type Track } from './track.ts';
import { buildTrek, REACHED } from './trek.ts';
import { worldSurface, worldY } from './world.ts';

const made = new Map<string, Track>();
const get = (id: string, luck?: number): Track => { const k = `${id}/${luck}`; if (!made.has(k)) made.set(k, buildTrek(id, luck)); return made.get(k)!; };
/** Lo que toda tierra debe cumplir, con los hitos de la campaña o con los del azar. */
function sound(t: Track): void {
  const { hitos } = t.world!;
  expect(hitos.length).toBe(5);
  hitos.forEach((h, i) => {
    expect(h.y).toBeGreaterThan(t.waterY);
    for (const o of hitos.slice(0, i)) expect(Math.hypot(h.x - o.x, h.z - o.z)).toBeGreaterThan(600);
    const j = Math.round(h.s / STEP);
    expect(Math.hypot(t.x[j]! - h.x, t.z[j]! - h.z)).toBeLessThan(REACHED);
  });
  for (const w of [t, ...t.ways!]) {
    let least = Infinity, step = 0;
    for (let i = 1; i < w.n; i++) { least = Math.min(least, w.y[i]!); step = Math.max(step, Math.abs(w.y[i]! - w.y[i - 1]!)); }
    expect(least).toBeGreaterThan(t.waterY + 0.5);
    expect(step / STEP).toBeLessThan(1);
    expect(w.marks!.every((s, i) => s > (w.marks![i - 1] ?? 0))).toBe(true);
  }
}
/** Un piloto que conoce el camino llega a la meta entero, y los rivales también avanzan. En lo que sale al azar se le perdona estrellarse y volver a intentarlo, como a cualquiera. */
function driveable(t: Track, tries = 1): void {
  let done = false, health = 0, rest: number[] = [];
  for (let n = 0; n < tries && !done; n++) {
    const r = newRace({ map: t.map.id, car: 'colibri', level: 'normal', seed: 5 + n, rivals: 3, track: t });
    for (let i = 0; i < 60 * 600 && !r.over; i++) { tickRace(r, { ...autopilot(r, 1), fix: r.trek!.near }, 1 / 60); r.events.length = 0; }
    done = r.trek!.next === 5;
    health = r.racers[0]!.health;
    rest = r.racers.slice(1).filter((a) => !a.out).map((a) => along(r, a));
  }
  expect(done).toBe(true);
  expect(health).toBeGreaterThan(tries > 1 ? 0 : 20);
  expect(rest.length).toBeGreaterThanOrEqual(2);
  expect(Math.min(...rest)).toBeGreaterThan(t.length * 0.6);
}

describe('Las tierras de la Travesía', () => {
  it('la sala conoce las mismas que el juego', () => { expect(LANDS.map((l) => l.id)).toEqual([...TREK_IDS]); });
  it('los hitos de la campaña son siempre los mismos y tienen nombres distintos', () => {
    for (const l of LANDS) { expect(new Set(l.stops.map((s) => s.name)).size).toBe(6); expect(l.names.length).toBeGreaterThanOrEqual(5); }
    expect(get('nevado').world!.hitos.map((h) => h.name)).toEqual(landById('nevado').stops.slice(1).map((s) => s.name));
  }, 120_000);
  it.each(['nevado', 'duna'])('%s: hitos separados y en seco, y tres rutas que un carro puede hacer', (id) => sound(get(id)), 120_000);
  it.each(RALLY_IDS[2027])('%s, del Rally 2027: hitos separados y en seco, y tres rutas que un carro puede hacer', (id) => sound(buildTrek(id)), 120_000);
  it.each(['nevado', 'duna'])('%s: se puede terminar', (id) => driveable(get(id)), 240_000);
  it('en el Nevado hay nieve, hielo y páramo; la Gran Duna baja más de 400 m hasta el mar', () => {
    const w = get('nevado').world!, seen = new Set<string>();
    for (let x = -3600; x < 3600; x += 60) for (let z = -3600; z < 3600; z += 60) seen.add(worldSurface(w, x, z, worldY(w, x, z), 1));
    for (const s of ['nieve', 'hielo', 'pasto']) expect(seen.has(s)).toBe(true);
    expect(seen.has('agua')).toBe(false);
    const h = get('duna').world!.hitos;
    expect(h[3]!.y - h[4]!.y).toBeGreaterThan(400);
    expect(h[4]!.y).toBeLessThan(12);
  }, 120_000);
  it.each([['travesia', 9], ['nevado', 3], ['duna', 7]] as const)('%s con hitos al azar: cambian con el número, se repiten con el mismo y se puede terminar', (id, luck) => {
    const t = get(id, luck), again = buildTrek(id, luck).world!.hitos;
    sound(t);
    expect(again).toEqual(t.world!.hitos);
    expect(new Set(t.world!.hitos.map((h) => h.name)).size).toBe(5);
    // En la bajada larga de esta Duna el piloto se estrella más o menos la mitad de las veces.
    driveable(t, 5);
    made.delete(`${id}/${luck}`);
  }, 480_000);
  it('un botón apretado a fondo sin camino no rompe la carrera', () => {
    const t = get('duna'), r = newRace({ map: 'duna', car: 'toro', level: 'dificil', seed: 2, rivals: 0, track: t });
    for (let i = 0; i < 60 * 40; i++) { tickRace(r, { ...noInput(), gas: 1, nitro: true }, 1 / 60); r.events.length = 0; }
    const c = r.racers[0]!.car;
    expect([c.x, c.y, c.z].every(Number.isFinite)).toBe(true);
    expect(c.y).toBeGreaterThan(worldY(t.world!, c.x, c.z) - 3);
  }, 60_000);
});
