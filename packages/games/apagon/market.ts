// APAGÓN: el mercado de la región. Lo que cuatro ciudades sobran o les falta mueve un solo precio.
import { BASE_PRICE, RES } from './catalog.ts';
import { between, clamp } from './rng.ts';
import { DT, winter, type World } from './world.ts';

const WEIGHT = { food: 0.45, energy: 0.25, goods: 0.2, water: 0.1, material: 0 } as const;
export function stepMarket(w: World): void {
  const m = w.market;
  // El mercado aguanta más mientras más gente hay comprando.
  const people = w.cities.reduce((a, c) => a + c.people, 0);
  let basket = 0;
  for (const r of RES) {
    const depth = (people * 0.075 + 14) * DT * (r === 'energy' ? 1.4 : 1);
    const season = r === 'food' ? 1 + 0.35 * winter(w) : r === 'energy' ? 1 + 0.3 * winter(w) : 1;
    const base = BASE_PRICE[r] * season * (1 + 0.004 * w.tension * (r === 'energy' || r === 'material' ? 1 : 0.3));
    const p = m.price[r];
    const push = clamp(-m.flow[r] / depth, -1.4, 1.4) * 0.13;
    const back = Math.log(base / p) * 0.1;
    m.price[r] = clamp(p * Math.exp((push + back) * DT * 1.6 + between(w.rng, -0.012, 0.012)), BASE_PRICE[r] * 0.3, BASE_PRICE[r] * 4);
    m.flow[r] = 0;
    basket += (m.price[r] / BASE_PRICE[r]) * WEIGHT[r];
  }
  m.inflation += (basket - 1 - m.inflation) * 0.12;
}
