import { describe, expect, it } from 'vitest';
import { MAPS } from './maps.ts';
import { buildTrack, ground, heightAt, place, project, STEP, type Ground } from './track.ts';

const G = (): Ground => ({ y: 0, nx: 0, ny: 1, nz: 0, s: 0, d: 0, i: 0, surface: 'grava' });

// Se junta lo peor de cada recorrido y se compara una sola vez: miles de `expect` demoran minutos.
describe.each(MAPS.map((m) => [m.id, m] as const))('DERRAPE, pista %s', (_id, map) => {
  const t = buildTrack(map);
  it('mide entre 2 y 4,5 km y nunca se devuelve', () => {
    expect(t.length).toBeGreaterThan(2000);
    expect(t.length).toBeLessThan(4500);
    expect(Math.max(...t.h.map(Math.abs))).toBeLessThan(Math.PI * 0.6);
  });
  it('no se cruza consigo misma', () => {
    let min = Infinity;
    for (let i = 0; i < t.n; i += 4) for (let j = i + 60; j < t.n; j += 4) min = Math.min(min, Math.hypot(t.x[i]! - t.x[j]!, t.z[i]! - t.z[j]!));
    expect(min).toBeGreaterThan(map.limit * 2 + 10);
  });
  it('un punto de la vía vuelve a su sitio', () => {
    const o = { s: 0, d: 0, i: 0 };
    let along = 0, side = 0;
    for (let s = 20; s < t.length - 20; s += 17) {
      for (const d of [-map.half * 0.8, 0, map.half * 0.8]) {
        const p = place(t, s, d);
        project(t, p.x, p.z, -1, o);
        along = Math.max(along, Math.abs(o.s - s));
        side = Math.max(side, Math.abs(o.d - d));
      }
    }
    expect(along).toBeLessThan(0.9);
    expect(side).toBeLessThan(0.3);
  });
  it('la vía es continua, sin escalones fuera de los saltos', () => {
    const g = G();
    let step = 0, tilt = 1;
    for (let s = 20; s < t.length - 20; s += 1) {
      if (t.jumps.some((j) => s > j.at - 18 && s < j.at + j.gap + 6)) continue;
      const a = place(t, s, 1), b = place(t, s + 1, 1);
      step = Math.max(step, Math.abs(a.y - b.y));
      tilt = Math.min(tilt, ground(t, a.x, a.z, -1, g, false).ny);
    }
    expect(step).toBeLessThan(0.45);
    expect(tilt).toBeGreaterThan(0.85);
  });
  it('los vacíos son hondos', () => {
    for (const j of t.jumps.filter((v) => v.gap)) expect(place(t, j.at + j.gap / 2, 0).y).toBeLessThan(t.y[Math.floor(j.at / STEP)]! - 6);
  });
  it('ningún obstáculo fijo queda en la vía, y la línea de carrera cabe', () => {
    expect(Math.min(...t.props.filter((p) => p.r > 0).map((p) => Math.abs(p.d) - p.r))).toBeGreaterThan(map.half + 0.5);
    expect(Math.max(...t.line.map(Math.abs))).toBeLessThan(map.half);
    expect(heightAt(t, 100, 0, t.x[50]!, t.z[50]!)).toBeCloseTo(t.y[50]!, 3);
  });
});
