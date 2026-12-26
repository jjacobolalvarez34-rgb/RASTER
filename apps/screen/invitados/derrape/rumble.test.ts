import { describe, expect, it, vi } from 'vitest';
import { newRace, tickRace } from '../../../../packages/games/derrape/race.ts';
import { noInput } from '../../../../packages/games/derrape/physics.ts';
import { LOOSE, Motors, report, Touch, triggers, wireless, zones } from './rumble.ts';

const car = (): ReturnType<typeof newRace>['racers'][0]['car'] => newRace({ map: 'costa', car: 'colibri', level: 'normal', seed: 1 }).racers[0]!.car;
describe('vibración', () => {
  it('quieto no vibra, y un golpe fuerte pega más que uno suave y se apaga solo', () => {
    const c = car(), t = new Touch();
    c.gear = 1; for (let i = 0; i < 60; i++) t.feel(c, noInput(), 1 / 60);
    expect(t.feel(c, noInput(), 1 / 60)).toEqual({ strong: 0, weak: expect.closeTo(0, 2), left: 0, right: expect.closeTo(0, 2) });
    const hit = (hard: number): number => { const q = new Touch(); q.on({ type: 'choque', who: 0, hard, x: 0, y: 0, z: 0, part: 0 }); return q.feel(c, noInput(), 1 / 60).strong; };
    expect(hit(14)).toBeGreaterThan(hit(5) * 2);
    t.on({ type: 'choque', who: 0, hard: 14, x: 0, y: 0, z: 0, part: 0 });
    for (let i = 0; i < 60; i++) t.feel(c, noInput(), 1 / 60);
    expect(t.feel(c, noInput(), 1 / 60).strong).toBeLessThan(0.02);
  });
  it('el golpe de un rival no se siente', () => {
    const t = new Touch(); t.on({ type: 'choque', who: 3, hard: 20, x: 0, y: 0, z: 0, part: 0 });
    expect(t.feel(car(), noInput(), 1 / 60).strong).toBe(0);
  });
  it('en una carrera de verdad se mueve, y nunca se queda pegada al máximo', () => {
    const r = newRace({ map: 'costa', car: 'colibri', level: 'normal', seed: 1 }), t = new Touch(), inp = { ...noInput(), gas: 1 };
    let top = 0, sum = 0, n = 0;
    for (let i = 0; i < 60 * 14; i++) { tickRace(r, inp, 1 / 60); for (const e of r.events) t.on(e); r.events.length = 0; const f = t.feel(r.racers[0]!.car, inp, 1 / 60); for (const v of Object.values(f)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); } if (r.time > 1) { top = Math.max(top, f.strong, f.weak); sum += f.strong; n++; } }
    expect(top).toBeGreaterThan(0.2); expect(sum / n).toBeLessThan(0.45);
  });
  it('usa los motores de los gatillos solo si el control los trae, y se apaga una sola vez', () => {
    const play = vi.fn(() => Promise.resolve('complete')), reset = vi.fn(() => Promise.resolve('complete')), pad = (effects: string[]): Gamepad => ({ vibrationActuator: { effects, playEffect: play, reset } }) as unknown as Gamepad;
    const f = { strong: 1, weak: 0.5, left: 0, right: 0.8 }, m = new Motors(), xbox = pad(['dual-rumble', 'trigger-rumble']);
    m.send(xbox, f, 1, 1000); m.send(xbox, f, 1, 1020);
    expect(play).toHaveBeenCalledTimes(1); expect(play).toHaveBeenLastCalledWith('trigger-rumble', expect.objectContaining({ strongMagnitude: 1, rightTrigger: 0.8 }));
    m.stop(); m.stop(); expect(reset).toHaveBeenCalledTimes(1);
    new Motors().send(pad(['dual-rumble']), f, 0.5, 1000); expect(play).toHaveBeenLastCalledWith('dual-rumble', expect.objectContaining({ strongMagnitude: 0.5, weakMagnitude: 0.26 }));
    new Motors().send(pad(['dual-rumble']), f, 0, 1000); expect(play).toHaveBeenCalledTimes(2);
    new Motors().send({ vibrationActuator: null } as unknown as Gamepad, f, 1, 1000);
  });
});
describe('gatillos de PS5', () => {
  it('arma los bytes como la referencia publicada', () => {
    // Resistencia desde la zona 2 con fuerza 5: el ejemplo del gist de Nielk1.
    expect(zones([0, 0, 5, 5, 5, 5, 5, 5, 5, 5])).toEqual([0x21, 0xfc, 0x03, 0x00, 0x49, 0x92, 0x24, 0, 0, 0, 0]);
    expect(zones(Array<number>(10).fill(8)).slice(1, 7)).toEqual([0xff, 0x03, 0xff, 0xff, 0xff, 0x3f]);
    expect(zones(Array<number>(10).fill(0))).toEqual(LOOSE);
    expect(zones([0, 4, 4], 28)[9]).toBe(28);
  });
  it('en primera el acelerador pesa más que en cada marcha siguiente, y se suelta al cambiar', () => {
    const c = car(), inp = { ...noInput(), gas: 1 }, weight = (g: number): number => { c.gear = g; const e = triggers(c, inp, false)[1]; return (e[3]! >> 3) & 7; };
    c.shift = 0; c.rpm = 3000;
    const all = [1, 2, 3, 4, 5, 6].map(weight);
    expect(all).toEqual([...all].sort((a, b) => b - a)); expect(all[0]).toBeGreaterThan(all[5]!);
    c.shift = 0.1; expect(triggers(c, inp, false)[1]).toEqual(LOOSE);
  });
  it('el informe solo da permiso a los gatillos', () => {
    const d = report([zones([1, 1]), zones([8, 8])]);
    expect(d.length).toBe(47); expect([d[0], d[1]]).toEqual([0x0c, 0]); expect([d[10], d[21]]).toEqual([0x21, 0x21]); expect([...d.slice(2, 10), ...d.slice(32)].every((v) => v === 0)).toBe(true);
  });
  it('reconoce el control por Bluetooth para no tocarlo', () => {
    expect(wireless({ collections: [{ outputReports: [{ reportId: 0x31 }] }] })).toBe(true);
    expect(wireless({ collections: [{ outputReports: [{ reportId: 0x02 }] }] })).toBe(false);
  });
});
