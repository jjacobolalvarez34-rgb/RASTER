import { describe, expect, it } from 'vitest';
import { board, bonus, mend, newCareer, readCareer, settle, standing, swap, table } from './career.ts';
import { DAYS, RALLY_IDS } from './maps.ts';
import { noInput, putCar, setCar } from './physics.ts';
import { autopilot, newRace, RIVALS, stepRace, type Race } from './race.ts';
import { campOf, rallies, rallyOf, STAGES, talksOf, taleOf, VOICES } from './rally.ts';
import { END } from './rally-acts.ts';
import { HELP, storm, tickTale } from './tale.ts';
import { GRID, PACE, SIDE, worldY } from './world.ts';
import { buildTrek, trekById, TREKS } from './trek.ts';

const HALF = SIDE / 2, NAMES = new Set([...RIVALS.map((v) => v.name), ...Object.keys(VOICES)]);
const start = (n: number, flags: string[] = []): { c: ReturnType<typeof newCareer>; r: Race } => {
  const c = newCareer('colibri'); c.stage = n; c.flags = flags;
  const map = STAGES[n]!.map, r = newRace({ map, car: c.car, level: 'normal', seed: 4, track: buildTrek(map), tale: taleOf(c) });
  board(c, r);
  return { c, r };
};

describe('DAKART: el guion del rally', () => {
  it.each(rallies().map((r) => [r.year, r] as const))('Rally %i: cada voz, rival y marca del guion existe', (year, rally) => {
    const all = rally.stages;
    expect(all.map((s) => s.map)).toEqual([...RALLY_IDS[year]]);
    for (const s of all) {
      expect(rallyOf(s.map)).toBe(rally);
      expect(trekById(s.map)).toBeDefined();
      expect(TREKS.some((t) => t.id === s.map)).toBe(false);
      expect(new Set(s.cues.map((q) => q.id)).size).toBe(s.cues.length);
      for (const name of Object.keys(s.roles)) expect(NAMES).toContain(name);
      const made = new Set([...s.cues.flatMap((q) => (q.acts ?? []).flatMap((a) => ('flag' in a ? [a.flag] : 'stuck' in a ? [`varado ${a.stuck}`, `ayudó ${a.stuck}`] : [])))]), past = all.slice(0, all.indexOf(s)).flatMap((q) => q.cues.flatMap((k) => (k.acts ?? []).flatMap((a) => ('flag' in a ? [a.flag] : 'stuck' in a ? [`ayudó ${a.stuck}`] : []))));
      for (const q of s.cues) {
        for (const [who, text] of q.say ?? []) { expect(NAMES).toContain(who); expect(text.length, text).toBeLessThan(160); }
        for (const f of [q.after, q.only?.replace('!', '')]) if (f) expect([...made, ...past], `${s.map} ${q.id}`).toContain(f);
      }
    }
    for (const t of [...all.flatMap((s) => s.talks), ...rally.end.talks]) { expect(NAMES).toContain(t.who); for (const text of t.lines) expect(text.length, text).toBeLessThan(260); }
  });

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

  it('en plena ruta se repara con dos repuestos y sin gasolina; con uno solo, no', () => {
    const { r } = start(1), me = r.racers[0]!, fixing = { ...noInput(), fix: true }, run = (secs: number, fix: boolean): void => { for (let i = 0; i < secs * 120; i++) { stepRace(r, fix ? { ...fixing } : noInput()); r.events.length = 0; } };
    r.time = 5; putCar(me.car, r.track, 900, 0, 0); r.trek!.next = 0;
    me.health = 40; me.parts[0] = 0.6; me.fuel = 0.4; me.car.wheels[1]!.flat = true;
    r.tale!.kits = 1;
    run(2, true);
    expect([r.trek!.near, r.trek!.stop, me.health]).toEqual([false, 0, 40]);
    r.tale!.kits = 3;
    run(1, false);
    expect([r.trek!.field, r.trek!.stop]).toEqual([true, 0]);
    run(14, true);
    expect([me.health, me.parts[0], me.car.wheels[1]!.flat, r.tale!.kits, r.trek!.near]).toEqual([100, 0, false, 1, false]);
    expect(me.fuel).toBeLessThan(0.41);
  }, 60_000);

  it('el cielo se cierra y se abre a su tiempo, y sin señal no hay carta', () => {
    const { r } = start(12), k = r.tale!, seen = { dark: 0, blind: false, back: false };
    for (let f = 0.02; f < 0.99; f += 0.04) {
      r.racers[0]!.car.s = r.finishS * f; r.time += 40;
      for (let i = 0; i < 12; i++) { r.steps++; tickTale(r, k); }
      if (k.blind) seen.blind = true; else if (seen.blind) seen.back = true;
      seen.dark = Math.max(seen.dark, storm(k, r.time));
    }
    expect(seen.dark).toBeGreaterThan(0.4);
    expect(seen.blind && seen.back).toBe(true);
    expect(k.blind).toBe(false);
  }, 60_000);
  it('con la misma semilla se cuenta igual', () => {
    const run = (): string => { const { r } = start(0), out: string[] = []; for (let i = 0; i < 120 * 24; i++) { stepRace(r, autopilot(r, 0.8)); for (const e of r.events) if (e.type === 'voz') out.push(`${r.steps} ${e.lines[0]![1]}`); r.events.length = 0; } return `${out.join('|')} ${r.racers.map((a) => a.car.x.toFixed(4))}`; };
    expect(run()).toBe(run());
  }, 90_000);
});

describe('DAKART: el calor de la lava', () => {
  /** El carro quieto sobre lava o sobre ceniza. */
  const on = (hot: boolean): { r: Race; run: (secs: number) => void } => {
    const { r } = start(7), w = r.track.world!, me = r.racers[0]!;
    r.time = 1;
    let at = -1;
    for (let z = 300; z < GRID - 300 && at < 0; z += 3) for (let x = 300; x < GRID - 300; x += 3) { let ok = true; for (const dx of [-2, 0, 2]) for (const dz of [-2, 0, 2]) { const k = w.kind[((z + dz) * GRID + x + dx) * 4 + 1]!; if (hot ? k < 230 : k > 0) ok = false; } if (ok) { at = z * GRID + x; break; } }
    const x = (at % GRID) * PACE - HALF, z = Math.floor(at / GRID) * PACE - HALF;
    return { r, run: (secs) => { for (let i = 0; i < secs * 120; i++) { setCar(me.car, x, worldY(w, x, z), z, 0, 0, 0); stepRace(r, { ...noInput(), hand: true }); } } };
  };
  it('primero avisan las llantas, después se pinchan, y el centro daña de a poco', () => {
    const { r, run } = on(true), me = r.racers[0]!, car = me.car;
    run(1.5);
    expect(Math.max(...car.wheels.map((q) => q.heat))).toBeGreaterThan(0.4);
    expect(car.wheels.some((q) => q.flat)).toBe(false);
    expect(me.health).toBe(100);
    run(2);
    expect(car.wheels.some((q) => q.flat)).toBe(true);
    expect(r.events.some((e) => e.type === 'pincha')).toBe(true);
    run(1.5);
    const a = me.health;
    run(2);
    expect(a).toBeLessThan(100);
    expect(a).toBeGreaterThan(80);
    expect(me.health).toBeLessThan(a - 2);
  }, 60_000);
  it('fuera de la lava se enfría y deja de dañar', () => {
    const { r, run } = on(false), me = r.racers[0]!;
    me.core = 0.9; for (const q of me.car.wheels) q.heat = 0.9;
    run(12);
    expect(me.core).toBeLessThan(0.5);
    expect(me.car.wheels.every((q) => q.heat < 0.5 && !q.flat)).toBe(true);
    const a = me.health;
    run(3);
    expect(a).toBeGreaterThan(60);
    expect(me.health).toBe(a);
  }, 60_000);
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
    // Cambiar de carro: el que se deja conserva sus golpes y el nuevo sale entero.
    c.body.health = 40; c.body.parts[0] = 0.5;
    swap(c, 'sapo');
    expect([c.car, c.body.health, c.parked['avispa']!.health]).toEqual(['sapo', 100, 40]);
    expect(readCareer(JSON.stringify(c))).toEqual(c);
    swap(c, 'avispa');
    expect([c.body.parts[0], Object.keys(c.parked)]).toEqual([0.5, ['sapo']]);
    for (const bad of [null, '', '{', '[]', '{"v":2}', '{"v":1,"car":"ninguno"}']) expect(readCareer(bad)).toBeNull();
    const odd = readCareer('{"v":1,"car":"mula","stage":99,"kits":-4,"body":{"health":"x","parts":[9]},"clock":{"yo":-1,"otro":5},"flags":[1,"a"],"extras":["b",2]}')!;
    expect(odd.stage).toBe(DAYS[2026]);
    expect([odd.kits, odd.body.health, odd.body.parts[0], odd.clock.yo, 'otro' in odd.clock]).toEqual([0, 100, 1, 0, false]);
    expect([odd.flags, odd.extras]).toEqual([['a'], [2]]);
  });
  it('en el campamento cada quien habla según lo que pasó', () => {
    const c = newCareer('mula'); c.stage = 2;
    const cold = talksOf(c).find((t) => t.who === 'Don Cemento')!.lines.join();
    c.flags = ['ayudó Don Cemento'];
    expect(talksOf(c).find((t) => t.who === 'Don Cemento')!.lines.join()).not.toBe(cold);
    // Después de la última etapa, la playa: cuenta cómo le fue.
    c.stage = DAYS[2026]; c.places = [1, 4, 1];
    expect(campOf(c).camp).toBe(END.camp);
    expect(campOf(c).brief).toContain('2 ganadas');
    expect(talksOf(c).length).toBeGreaterThan(0);
  });
});
