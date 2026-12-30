import { describe, expect, it } from 'vitest';
import { CALM_MONTHS, LOAD_LIMIT, TICKS, act, kind, loadOf, makeWorld, monthOf, riskOf, spareOf, step, stepGrid, type Building, type City, type World } from './index.ts';
import { play } from './sim.ts';

const you = (w: World): City => w.cities[0]!;
const fresh = (seed = 5): World => { const w = makeWorld({ seed, name: 'Vela' }); act(w, 0, { t: 'doctrine', id: 'campo' }); for (let i = 0; i < 4; i++) { w.pending = null; step(w); } return w; };
const plant = (c: City): Building => c.buildings.find((b) => kind(b.kind).gives?.energy)!;

describe('APAGÓN: la red', () => {
  it('una planta descuidada o una red llena fallan más', () => {
    const w = fresh(), c = you(w), b = plant(c), calm = riskOf(c, b);
    b.wear = 0.8; expect(riskOf(c, b)).toBeGreaterThan(calm * 4); b.wear = 0;
    c.rep.flow.energy.need = c.rep.flow.energy.made; expect(loadOf(c)).toBeGreaterThan(LOAD_LIMIT); expect(riskOf(c, b)).toBeGreaterThan(calm * 3);
  });
  it('al principio no falla nada, y después sí puede', () => {
    const w = fresh(), c = you(w); plant(c).wear = 1;
    for (let i = 0; i < 200; i++) expect(stepGrid(w, c)).toBe(0);
    w.tick = CALM_MONTHS * TICKS; let down = 0; for (let i = 0; i < 200 && !down; i++) down = stepGrid(w, c);
    expect(down).toBe(1); expect(plant(c).hurt).toBeGreaterThan(0); expect(w.news.at(-1)!.title).toContain('Se disparó');
  });
  it('sin margen la falla arrastra a otras; con baterías llenas, no', () => {
    const run = (charge: number): number => {
      let most = 0;
      for (let seed = 1; seed < 30; seed++) {
        const w = fresh(seed), c = you(w), p = plant(c); w.tick = CALM_MONTHS * TICKS;
        for (let i = 0; i < 3; i++) c.buildings.push({ ...p, id: 900 + i, wear: 1 }); c.charge = charge; c.rep.flow.energy.made = c.rep.flow.energy.need = 60;
        most = Math.max(most, stepGrid(w, c));
      }
      return most;
    };
    expect(run(0)).toBeGreaterThan(1); expect(run(500)).toBe(1);
  });
  it('se sabe cuánto aguanta si cae la más grande', () => { const c = you(fresh()); expect(spareOf(c)).toBeLessThan(loadOf(c) > 0 ? 1 / loadOf(c) : 1); });
  it('una ciudad sin carbón se puede levantar: el combustible se compra antes que la energía', () => {
    let longest = 0;
    for (const seed of [15, 19]) { let run = 0; play(seed, 'normal', 0.9, (w) => { const c = you(w); run = c.rep.dark > c.buildings.length * 0.05 ? run + 1 : 0; longest = Math.max(longest, run); expect(monthOf(w)).toBeLessThanOrEqual(120); }); }
    expect(longest).toBeLessThan(6);
  }, 40000);
});
