import { describe, expect, it } from 'vitest';
import { board, bonus, DAYS, mend, newCareer, readCareer, settle, standing, table } from './career.ts';
import { noInput, putCar } from './physics.ts';
import { autopilot, newRace, RIVALS, stepRace, type Race } from './race.ts';
import { campOf, NEXT, STAGES, talksOf, taleOf, VOICES } from './rally.ts';
import { HELP } from './tale.ts';
import { buildTrek, trekById, TREKS } from './trek.ts';

const NAMES = new Set([...RIVALS.map((v) => v.name), ...Object.keys(VOICES)]);
const start = (n: number, flags: string[] = []): { c: ReturnType<typeof newCareer>; r: Race } => {
  const c = newCareer('colibri'); c.stage = n; c.flags = flags;
  const map = STAGES[n]!.map, r = newRace({ map, car: c.car, level: 'normal', seed: 4, track: buildTrek(map), tale: taleOf(c) });
  board(c, r);
  return { c, r };
};

describe('DAKART: el guion del rally', () => {
  it('cada voz, rival y marca del guion existe', () => {
    for (const s of STAGES) {
      expect(trekById(s.map)).toBeDefined();
      expect(TREKS.some((t) => t.id === s.map)).toBe(false);
      expect(new Set(s.cues.map((q) => q.id)).size).toBe(s.cues.length);
      for (const name of Object.keys(s.roles)) expect(NAMES).toContain(name);
      const made = new Set([...s.cues.flatMap((q) => (q.acts ?? []).flatMap((a) => ('flag' in a ? [a.flag] : 'stuck' in a ? [`varado ${a.stuck}`, `ayudó ${a.stuck}`] : [])))]), past = STAGES.slice(0, STAGES.indexOf(s)).flatMap((q) => q.cues.flatMap((k) => (k.acts ?? []).flatMap((a) => ('flag' in a ? [a.flag] : 'stuck' in a ? [`ayudó ${a.stuck}`] : []))));
      for (const q of s.cues) {
        for (const [who, text] of q.say ?? []) { expect(NAMES).toContain(who); expect(text.length, text).toBeLessThan(160); }
        for (const f of [q.after, q.only?.replace('!', '')]) if (f) expect([...made, ...past], `${s.map} ${q.id}`).toContain(f);
      }
    }
    for (const t of [...STAGES.flatMap((s) => s.talks), ...NEXT.talks]) expect(NAMES).toContain(t.who);
  });

  it('las casas del pueblo no quedan encima de ninguna ruta', () => {
    for (const n of [0, 2]) {
      const t = buildTrek(STAGES[n]!.map), houses = t.props.filter((p) => p.kind === 'casa' || p.kind === 'iglesia');
      expect(houses.length).toBeGreaterThan(20);
      for (const w of [t, ...t.ways!]) for (const p of houses) {
        let gap = Infinity;
        for (let i = 0; i < w.n; i += 2) gap = Math.min(gap, Math.hypot(w.x[i]! - p.x, w.z[i]! - p.z));
        expect(gap).toBeGreaterThan(p.r + 2.5);
      }
    }
  }, 90_000);

  it('Don Cemento se vara, se le presta un repuesto y la historia lo recuerda', () => {
    const { c, r } = start(1), me = r.racers[0]!, name = 'Don Cemento';
    const said: string[] = [];
    while (r.time < 420 && !r.tale!.flags.has(`ayudó ${name}`)) {
      const him = r.racers.find((a) => a.name === name)!, inp = autopilot(r, 0.8);
      if (r.tale!.flags.has(`varado ${name}`) && him.car.speed < 0.5 && me.car.s > him.car.s - 60) {
        // Quien juega frena y se arrima: aquí se arrima de una vez.
        if (Math.hypot(him.car.x - me.car.x, him.car.z - me.car.z) > HELP.near) putCar(me.car, r.track, him.car.s - 7, him.car.d, 0);
        inp.gas = 0; inp.nitro = false; inp.steer = 0; inp.brake = 0; inp.hand = true;
      }
      stepRace(r, inp);
      me.health = 100;
      for (const e of r.events) if (e.type === 'voz') said.push(e.lines[0]![0]);
      r.events.length = 0;
    }
    expect(r.tale!.flags).toContain(`ayudó ${name}`);
    expect(r.tale!.kits).toBe(c.kits - 1);
    expect(said).toContain(name);
    expect(r.tale!.flags).not.toContain(`varado ${name}`);
  }, 90_000);

  it('con la misma semilla se cuenta igual', () => {
    const run = (): string => { const { r } = start(0), out: string[] = []; for (let i = 0; i < 120 * 24; i++) { stepRace(r, autopilot(r, 0.8)); for (const e of r.events) if (e.type === 'voz') out.push(`${r.steps} ${e.lines[0]![1]}`); r.events.length = 0; } return `${out.join('|')} ${r.racers.map((a) => a.car.x.toFixed(4))}`; };
    expect(run()).toBe(run());
  }, 90_000);
});

describe('DAKART: lo que se lleva de una etapa a otra', () => {
  const ended = (n = 0): { c: ReturnType<typeof newCareer>; r: Race } => { const q = start(n), me = q.r.racers[0]!; q.r.time = 300; me.finish = 300; me.health = 55; me.parts[0] = 0.7; q.r.tale!.kits = 1; return q; };
  it('cierra la etapa: tiempos, golpes, repuestos y tabla', () => {
    const { c, r } = ended();
    r.racers[1]!.finish = 280;
    const o = settle(c, r)!;
    expect(c.stage).toBe(1);
    expect(c.clock.yo).toBe(300);
    expect(c.clock[r.racers[1]!.name]).toBe(280);
    expect(c.body.health).toBe(55);
    expect(c.body.parts[0]).toBeCloseTo(0.7);
    expect(c.kits).toBe(1 + o.won);
    expect(table(c)).toHaveLength(8);
    expect(standing(c)).toBe(o.now);
    // Quien quedó por fuera sigue en el rally, con castigo.
    expect(Object.values(c.clock).every((v) => v > 0)).toBe(true);
    const next = newRace({ map: 'costa', car: c.car, level: 'normal', seed: 1 });
    board(c, next);
    expect(next.racers[0]!.health).toBe(55);
    expect(next.racers[0]!.parts[0]).toBeCloseTo(0.7);
  }, 60_000);
  it('si no llega, la etapa se repite y nada cambia', () => {
    const { c, r } = ended(), was = JSON.stringify(c);
    r.racers[0]!.finish = 0; r.racers[0]!.out = 200;
    expect(settle(c, r)).toBeNull();
    expect(JSON.stringify(c)).toBe(was);
  }, 60_000);
  it('reparar gasta repuestos y no arregla lo que está bien', () => {
    const c = newCareer('mula');
    c.body.parts[0] = 0.5; c.body.health = 40; c.kits = 2;
    expect(mend(c, 3)).toBe(false);
    expect(mend(c, 0)).toBe(true);
    expect(c.body.parts[0]).toBeCloseTo(0.15);
    expect(mend(c, 0)).toBe(true);
    expect(c.body.health).toBe(100);
    c.body.parts[1] = 0.4;
    expect(mend(c, 1)).toBe(false);
  });
  it('la carrera extra se corre una vez y paga según el puesto', () => {
    const c = newCareer('toro'); c.stage = 1;
    const r = newRace({ map: 'costa', car: 'toro', level: 'normal', seed: 2 });
    for (let i = 0; i < 10; i++) stepRace(r, noInput());
    r.racers[0]!.finish = 90;
    const o = bonus(c, r);
    expect(c.extras).toEqual([1]);
    expect(c.kits).toBe(3 + o.won);
    r.racers[0]!.finish = 0; r.racers[0]!.out = 80;
    expect(bonus(c, r).won).toBe(0);
    expect(c.body.health).toBeGreaterThan(0);
    expect(c.extras).toEqual([1]);
  });
  it('lee lo guardado y resiste lo dañado', () => {
    const c = newCareer('avispa'); c.stage = 2; c.flags = ['ayudó Don Cemento']; c.clock.yo = 612.5;
    expect(readCareer(JSON.stringify(c))).toEqual(c);
    for (const bad of [null, '', '{', '[]', '{"v":2}', '{"v":1,"car":"ninguno"}']) expect(readCareer(bad)).toBeNull();
    const odd = readCareer('{"v":1,"car":"mula","stage":99,"kits":-4,"body":{"health":"x","parts":[9]},"clock":{"yo":-1,"otro":5},"flags":[1,"a"],"extras":["b",2]}')!;
    expect(odd.stage).toBe(DAYS);
    expect([odd.kits, odd.body.health, odd.body.parts[0], odd.clock.yo, 'otro' in odd.clock]).toEqual([0, 100, 1, 0, false]);
    expect([odd.flags, odd.extras]).toEqual([['a'], [2]]);
  });
  it('en el campamento cada quien habla según lo que pasó', () => {
    const c = newCareer('mula'); c.stage = 2;
    const cold = talksOf(c).find((t) => t.who === 'Don Cemento')!.lines.join();
    c.flags = ['ayudó Don Cemento'];
    expect(talksOf(c).find((t) => t.who === 'Don Cemento')!.lines.join()).not.toBe(cold);
    c.stage = 3;
    expect(campOf(c)).toBe(NEXT);
    expect(talksOf(c).filter((t) => t.who === 'Nadia Vela')).toHaveLength(1);
  });
});
