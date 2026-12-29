import { beforeAll, describe, expect, it } from 'vitest';
import { brakeOrDrift, noInput, type CarInput } from '../../../../packages/games/derrape/physics.ts';
import { newRace, tickRace, type Race } from '../../../../packages/games/derrape/race.ts';
import type { Track } from '../../../../packages/games/derrape/track.ts';
import { buildTrek, TREK } from '../../../../packages/games/derrape/trek.ts';
import { Lesson, sheetOf, STEPS, type Hands, type Seen } from './lesson.ts';

const hands = (o: Partial<Hands> = {}): Hands => ({ device: 'teclado', btn: (b) => b, manual: false, triggers: false, ...o });
let track: Track;
beforeAll(() => { track = buildTrek(); }, 120_000);

/** Lo que haría alguien que lee el letrero y lo cumple. */
function obey(id: string, r: Race, t: number): Partial<Seen> & { input: CarInput } {
  const input = noInput(), c = r.racers[0]!.car;
  if (id === 'gas') input.gas = 1;
  if (id === 'freno') input.brake = c.speed > 0.5 ? 1 : 0;
  if (id === 'giro') { input.gas = 0.6; input.steer = Math.sin(t * 1.5); }
  if (id === 'curva') { input.gas = 1; if (c.speed > 11) { input.gas = 0; input.steer = 0.9; input.brake = 1; brakeOrDrift(c, input); } }
  if (id === 'derrape') { input.gas = 1; if (c.speed > 9) { input.steer = 0.8; input.hand = true; } }
  if (id === 'nitro') { input.gas = 1; input.nitro = true; }
  if (id === 'hito') { const h = r.track.world!.hitos[0]!, off = Math.atan2(h.x - c.x, h.z - c.z) - Math.atan2(2 * (c.qx * c.qz + c.qw * c.qy), 1 - 2 * (c.qx * c.qx + c.qy * c.qy)); input.gas = 0.7; input.steer = Math.max(-1, Math.min(1, Math.atan2(Math.sin(off), Math.cos(off)) * 2)); }
  if (id === 'taller') { input.brake = c.speed > 0.5 ? 1 : 0; (input as unknown as { fix: boolean }).fix = true; }
  return { input, lever: id === 'derrape' && input.hand, view: id === 'camara' && t > 0.5 ? 1 : 0, aim: id === 'atras' ? Math.PI : 0, sheet: id === 'carta' && t < 0.8 };
}
describe('Escuela de manejo', () => {
  it('siguiendo lo que dice cada letrero se llega hasta el final, en orden', () => {
    const r = newRace({ map: TREK.id, car: 'colibri', level: 'normal', seed: 5, rivals: 0, track }), l = new Lesson(hands()), dt = 1 / 60, order: string[] = [];
    r.time = 0;
    let t = 0;
    for (let i = 0; i < 60 * 240 && !l.over; i++) {
      const id = l.step.id;
      if (order.at(-1) !== id) { order.push(id); t = 0; }
      const e = { lever: false, view: 0, aim: 0, sheet: false, ...obey(id, r, (t += dt)) };
      tickRace(r, e.input, dt);
      r.events.length = 0;
      l.tick(r, e, dt);
    }
    expect(order).toEqual(STEPS.filter((s) => s.id !== 'cambios').map((s) => s.id));
    expect(l.over).toBe(true);
    expect(r.racers[0]!.health).toBeGreaterThan(99);
  }, 60_000);
  it('sin hacer nada no se pasa de ningún paso, y saltar sí avanza', () => {
    const r = newRace({ map: TREK.id, car: 'colibri', level: 'normal', seed: 5, rivals: 0, track }), l = new Lesson(hands());
    r.time = 0;
    while (!l.over) {
      const at = l.at;
      for (let i = 0; i < 120; i++) { tickRace(r, noInput(), 1 / 60); l.tick(r, { input: noInput(), lever: false, view: 0, aim: 0, sheet: false }, 1 / 60); }
      expect(l.at).toBe(at);
      l.skip();
    }
  });
  it('nombra el botón de lo que se tiene en la mano, y con el celular se quita lo que no puede', () => {
    expect(new Lesson(hands({ device: 'celular' })).count).toBe(8);
    expect(new Lesson(hands({ manual: true })).count).toBe(STEPS.length);
    for (const device of ['teclado', 'mando', 'celular'] as const) for (const s of STEPS) if (!s.not?.(hands({ device }))) expect(s.text(hands({ device }))).not.toContain('<b></b>');
    for (const device of ['teclado', 'mando', 'celular'] as const) for (const [, how] of sheetOf(hands({ device }))) expect(how).not.toMatch(/^(<b><\/b>)?$/);
  });
  it('cambiar de teclado a control a mitad no pierde el paso', () => {
    const l = new Lesson(hands({ manual: true }));
    for (let i = 0; i < 5; i++) l.skip();
    const id = l.step.id;
    l.hands(hands({ device: 'celular' }));
    expect(l.step.id).toBe(id);
  });
});
