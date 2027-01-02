import { describe, expect, it } from 'vitest';
import { newRace } from '../../../../packages/games/derrape/race.ts';
import type { Car } from '../../../../packages/games/derrape/physics.ts';
import { Helm, LOCK } from './helm.ts';

const car = (): Car => { const c = newRace({ map: 'costa', car: 'colibri', level: 'normal', seed: 1 }).racers[0]!.car; c.steer = 0; c.speed = 0; c.wheels.forEach((w) => { w.comp = 0.1; w.on = true; w.surface = 'grava'; }); return c; };
const DT = 1 / 60;
const run = (h: Helm, c: Car, secs: number, each: () => void = () => {}): void => { for (let t = 0; t < secs; t += DT) { h.step(c, DT); each(); } };

describe('volante de la cabina', () => {
  it('pesa: no llega de una, pero tampoco se demora más de medio segundo', () => {
    const c = car(), h = new Helm(); h.reset(c); c.steer = c.spec.steer;
    h.step(c, DT); expect(h.angle).toBeLessThan(LOCK * 0.1);
    run(h, c, 0.5); expect(h.angle).toBeGreaterThan(LOCK * 0.95);
  });
  it('se devuelve solo, se pasa un poquito y queda derecho con las manos en su lugar', () => {
    const c = car(), h = new Helm(); h.reset(c); c.steer = c.spec.steer; run(h, c, 1); c.steer = 0;
    let low = 0; run(h, c, 2.5, () => { low = Math.min(low, h.angle); });
    expect(low).toBeLessThan(-0.03); expect(low).toBeGreaterThan(-0.6);
    expect(h.angle).toBeCloseTo(0, 1);
    for (const q of h.hands) { expect(Math.abs(q.at)).toBeLessThan(0.35); expect(q.lift).toBe(0); }
  });
  it('en un giro corto las manos no sueltan; en uno largo sí, y siempre queda una agarrada', () => {
    const c = car(), h = new Helm(); h.reset(c); let most = 0;
    c.steer = c.spec.steer * 0.25; run(h, c, 1, () => { most = Math.max(most, h.hands[0].lift, h.hands[1].lift); }); expect(most).toBe(0);
    for (const s of [1, -1, 0.6, -0.2, 1, 0]) {
      c.steer = c.spec.steer * s;
      run(h, c, 0.7, () => { most = Math.max(most, h.hands[0].lift, h.hands[1].lift); expect(Math.min(h.hands[0].lift, h.hands[1].lift)).toBe(0); for (const q of h.hands) expect(Math.abs(q.at)).toBeLessThan(1.15); });
    }
    expect(most).toBeGreaterThan(0.9);
  });
  it('tiembla con el terreno, recibe el golpe de una sola llanta y quieto no se mueve', () => {
    const c = car(), h = new Helm(); h.reset(c);
    const sway = (secs: number): number => { let top = 0; run(h, c, secs, () => { top = Math.max(top, Math.abs(h.angle)); }); return top; };
    expect(sway(1)).toBeLessThan(0.005);
    c.speed = 28; const gravel = sway(1); expect(gravel).toBeGreaterThan(0.01); expect(gravel).toBeLessThan(0.06);
    c.wheels.forEach((w) => { w.surface = 'asfalto'; }); expect(sway(1)).toBeLessThan(gravel / 4);
    c.wheels[0].comp += 0.06; expect(sway(0.3)).toBeGreaterThan(0.03);
    // Si caen las dos a la vez, no jala para ningún lado.
    run(h, c, 1); c.wheels[0].comp += 0.1; c.wheels[1].comp += 0.1; expect(sway(0.3)).toBeLessThan(0.01);
  });
  it('en pausa queda quieto, y da casi lo mismo a 30 que a 120 cuadros', () => {
    const c = car(), a = new Helm(), b = new Helm(); a.reset(c); b.reset(c); c.steer = c.spec.steer * 0.7;
    for (let i = 0; i < 6; i++) a.step(c, 1 / 30); for (let i = 0; i < 24; i++) b.step(c, 1 / 120);
    expect(Math.abs(a.angle - b.angle)).toBeLessThan(0.06);
    const at = a.angle; a.step(c, 0); expect(a.angle).toBe(at);
  });
  it('al meter un cambio la derecha va a la palanca, la jala y vuelve; la izquierda no suelta', () => {
    const c = car(), h = new Helm(); h.reset(c); let pull = 0, far = 0, left = 0;
    const watch = (): void => { pull = Math.max(pull, h.lever); far = Math.max(far, h.away); left = Math.max(left, h.hands[0].lift); };
    c.gear = 2; c.shift = 0.14; h.step(c, DT); expect(h.away).toBeGreaterThan(0);
    run(h, c, 0.2, watch); expect(far).toBe(1); expect(pull).toBeGreaterThan(0.04);
    run(h, c, 0.5, watch); expect(h.away).toBe(0); expect(Math.abs(h.lever)).toBeLessThan(0.002); expect(left).toBe(0);
    c.gear = 1; c.shift = 0.09; let push = 0; run(h, c, 0.3, () => { push = Math.min(push, h.lever); }); expect(push).toBeLessThan(-0.04);
  });
  it('girando a fondo y cambiando a la vez, siempre queda una mano en el aro', () => {
    const c = car(), h = new Helm(); h.reset(c); let t = 0;
    for (const s of [1, -1, 0.7, -0.8, 1]) { c.steer = c.spec.steer * s; run(h, c, 0.5, () => { if (++t % 13 === 0) { c.gear = c.gear === 3 ? 4 : 3; c.shift = 0.1; } expect(h.away > 0 && h.hands[0].lift > 0).toBe(false); for (const q of h.hands) expect(Math.abs(q.at)).toBeLessThan(1.15); }); }
  });
  it('volver a la vía pone otra marcha sin mover la mano', () => {
    const c = car(), h = new Helm(); h.reset(c); c.gear = 4; c.shift = 0; run(h, c, 0.3); expect(h.away).toBe(0);
  });
});
