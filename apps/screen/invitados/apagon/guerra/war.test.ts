import { describe, expect, it } from 'vitest';
import * as W from './war.ts';

const play = (w: W.War, each: (w: W.War) => void = () => undefined): W.War => { for (let i = 0; i < 4000 && w.phase !== 'fin'; i++) { if (w.ask) W.light(w, 'casas'); each(w); W.run(w, 0.02); } return w; };
const lead = (w: W.War, l: string): W.Unit => w.units.find((u) => u.lead === l)!;

describe('la guerra de prueba', () => {
  it('sale igual con las mismas órdenes', () => { expect(play(W.makeWar(3)).end).toEqual(play(W.makeWar(3)).end); });
  it('sin hacer nada se pierde la ciudad', () => { for (const s of [1, 2]) expect(play(W.makeWar(s)).end).toMatchObject({ how: 'caida', vein: false }); });
  it('los voluntarios llegan de a una compañía, cobran y no pasan de seis', () => {
    const w = W.makeWar(1), before = W.income(w); w.enlist = true; let most = 0; for (let i = 0; i < 140; i++) { W.run(w, 0.02); most = Math.max(most, W.mine(w).length); }
    expect(most).toBeGreaterThan(3); expect(most).toBeLessThanOrEqual(W.MOST); expect(W.income(w)).toBeLessThan(before);
  });
  it('con la ciudad cansada se une menos gente, y obligar cansa más cada vez', () => {
    const w = W.makeWar(1), eager = W.joining(w), first = W.anger(w), tired = w.tired[0]; expect(W.draft(w)).toBe(true);
    expect(w.tired[0]).toBeGreaterThan(tired); expect(W.joining(w)).toBeLessThan(eager); expect(W.anger(w)).toBeGreaterThan(first);
  });
  it('una compañía en el campo cuesta más que en el patio', () => { const w = W.makeWar(1), before = W.income(w); expect(W.send(w, lead(w, 'bruno').id, 2)).toBeNull(); expect(W.income(w)).toBe(before - (W.PAY[1] - W.PAY[0])); });
  it('tumbar el puente les quita fuerza', () => { const w = W.makeWar(1); while (w.phase === 'prepara') W.run(w, 0.02); const before = W.power(w, 1, 2); w.bridge = w.t + 3; expect(W.power(w, 1, 2)).toBeLessThan(before * 0.7); });
});
