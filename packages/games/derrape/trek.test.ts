import { beforeAll, describe, expect, it } from 'vitest';
import { noInput, putCar, setCar } from './physics.ts';
import { along, autopilot, back, newRace, PARTS, partAt, tickRace, type Race } from './race.ts';
import { STEP, type Track } from './track.ts';
import { bearing, buildTrek, REACHED, REPAIR, TREK } from './trek.ts';
import { GRID, PACE, PLOT, PLOTS, SIDE, worldY } from './world.ts';

let track: Track;
beforeAll(() => { track = buildTrek(); }, 120_000);
const race = (rivals = 0): Race => newRace({ map: TREK.id, car: 'colibri', level: 'normal', seed: 5, rivals, track });

describe('Travesía: el mundo', () => {
  it('tiene cinco hitos separados, en orden y en seco', () => {
    const { hitos } = track.world!;
    expect(hitos.map((h) => h.name)).toEqual(['La Salina', 'Ojo de Arena', 'Puerta Roja', 'El Laberinto', 'Alto del Viento']);
    hitos.forEach((h, i) => {
      expect(h.y).toBeGreaterThan(track.waterY);
      if (i) { expect(h.s).toBeGreaterThan(hitos[i - 1]!.s); expect(Math.hypot(h.x - hitos[i - 1]!.x, h.z - hitos[i - 1]!.z)).toBeGreaterThan(800); }
    });
  });
  it('siempre hay por dónde pasar: el camino no se moja ni se empina de más, y pasa junto a cada hito', () => {
    for (let i = 1; i < track.n; i++) {
      expect(track.y[i]!).toBeGreaterThan(track.waterY + 0.5);
      expect(Math.abs(track.y[i]! - track.y[i - 1]!) / STEP).toBeLessThan(0.75);
    }
    for (const h of track.world!.hitos) { const i = Math.round(h.s / STEP); expect(Math.hypot(track.x[i]! - h.x, track.z[i]! - h.z)).toBeLessThan(REACHED); }
  });
  it('lo que se pisa es la misma cuadrícula que se dibuja', () => {
    const w = track.world!, gx = 900, gz = 700, x = gx * PACE - SIDE / 2, z = gz * PACE - SIDE / 2;
    expect(worldY(w, x, z)).toBeCloseTo(w.height[gz * GRID + gx]!, 4);
    expect(worldY(w, x + PACE / 2, z)).toBeCloseTo((w.height[gz * GRID + gx]! + w.height[gz * GRID + gx + 1]!) / 2, 3);
  });
  it('cada adorno está en su cuadro (si no, se atravesaría) y ninguno estorba en el camino', () => {
    const lost = track.world!.plots.flatMap((list, n) => list.filter((p) => Math.floor((p.x + SIDE / 2) / PLOT) !== n % PLOTS || Math.floor((p.z + SIDE / 2) / PLOT) !== Math.floor(n / PLOTS)));
    expect(lost).toEqual([]);
    const tight = track.props.filter((p) => p.r > 0 && Math.abs(p.x - track.x[600]!) < 300 && Math.abs(p.z - track.z[600]!) < 300);
    let least = Infinity;
    for (const p of tight) for (let i = 400; i < 800; i++) least = Math.min(least, Math.hypot(p.x - track.x[i]!, p.z - track.z[i]!));
    expect(tight.length).toBeGreaterThan(0);
    expect(least).toBeGreaterThan(5);
  });
});

describe('Travesía: las reglas', () => {
  it('el rumbo se lee como en una brújula: norte 0, este 90, oeste 270', () => {
    expect(bearing(0, 0, 0, 100)).toEqual({ cap: 0, far: 100 });
    // En este mundo +x es el oeste.
    expect(bearing(0, 0, -100, 0).cap).toBeCloseTo(90);
    expect(bearing(0, 0, 100, 0).cap).toBeCloseTo(270);
  });
  it('los hitos solo valen en orden y al llegar de verdad', () => {
    const r = race(), c = r.racers[0]!.car, [a, b] = track.world!.hitos;
    const go = (h: { x: number; z: number }): void => { setCar(c, h.x + 12, worldY(track.world!, h.x + 12, h.z), h.z, 0, 0, 0); for (let i = 0; i < 6; i++) tickRace(r, noInput(), 1 / 60); };
    r.time = 1;
    go(b!);
    expect(r.trek!.next).toBe(0);
    go(a!);
    expect(r.trek!.next).toBe(1);
    expect(r.events.some((e) => e.type === 'hito' && e.name === 'La Salina' && e.left === 4)).toBe(true);
    expect(r.over).toBe(false);
  });
  /** Un carro golpeado, quieto junto al primer hito ya marcado. */
  const hurtAt = (): Race => {
    const r = race(), a = r.racers[0]!, h = track.world!.hitos[0]!;
    r.time = 1;
    r.trek!.next = 1;
    setCar(a.car, h.x + 12, worldY(track.world!, h.x + 12, h.z), h.z, 0, 0, 0);
    a.health = 40; a.fuel = 0.3; a.car.wear = 0.5; a.car.bent = 0.4; a.parts[0] = 0.8; a.dents[3] = 0.2;
    return r;
  };
  const run = (r: Race, seconds: number, gas = 0, fix = true): void => { for (let i = 0; i < seconds * 60; i++) tickRace(r, { ...noInput(), gas, fix }, 1 / 60); };
  it('diez segundos con el botón apretado en un hito dejan el carro como nuevo y con el tanque lleno', () => {
    const r = hurtAt(), a = r.racers[0]!;
    run(r, REPAIR - 1.5);
    expect(a.health).toBe(40);
    run(r, 3);
    expect([a.health, a.car.wear, a.car.bent, a.parts[0], a.dents[3]]).toEqual([100, 0, 0, 0, 0]);
    expect(a.fuel).toBeGreaterThan(0.99);
    expect(r.events.some((e) => e.type === 'reparado')).toBe(true);
    // Ya reparado, no vuelve a pedirlo.
    run(r, 1);
    expect(r.trek!.near).toBe(false);
  });
  it('acelerar no corta la reparación; soltar el botón la devuelve de a poco, y sin botón no empieza', () => {
    const r = hurtAt();
    run(r, 6, 1);
    const got = r.trek!.stop;
    expect(got).toBeGreaterThan(5);
    run(r, 1, 0, false);
    expect(r.trek!.stop).toBeGreaterThan(got - 2.2);
    expect(r.trek!.stop).toBeLessThan(got - 1.8);
    run(r, 5, 0, true);
    expect(r.racers[0]!.health).toBeLessThan(100);
    run(r, 2, 0, true);
    expect(r.racers[0]!.health).toBe(100);
    const w = hurtAt();
    run(w, 3, 0, false);
    expect([w.trek!.near, w.trek!.stop]).toEqual([true, 0]);
  });
  it('si llega andando, el botón frena el carro solo; en un hito sin marcar no hay taller', () => {
    const r = hurtAt(), c = r.racers[0]!.car;
    c.vx = 14;
    run(r, 5, 1);
    expect(Math.hypot(c.vx, c.vz)).toBeLessThan(0.5);
    expect(r.trek!.stop).toBeGreaterThan(1);
    const q = hurtAt(), h = track.world!.hitos[2]!;
    setCar(q.racers[0]!.car, h.x + 12, worldY(track.world!, h.x + 12, h.z), h.z, 0, 0, 0);
    run(q, 2);
    expect(q.trek!.stop).toBe(0);
  });
  it('mientras lo reparan nadie le hace daño ni lo mueve', () => {
    const r = race(1), a = r.racers[0]!, b = r.racers[1]!, h = track.world!.hitos[0]!;
    const ram = (fix: boolean): number => {
      r.time = 1; r.trek!.next = 1; r.trek!.stop = 0;
      setCar(a.car, h.x + 12, worldY(track.world!, h.x + 12, h.z), h.z, 0, 0, 0);
      a.health = 40; a.out = 0; a.sore = [-9, 0]; a.ghost = 0;
      setCar(b.car, h.x + 300, worldY(track.world!, h.x + 300, h.z), h.z, 0, 0, 0);
      run(r, 1, 0, fix);
      setCar(b.car, a.car.x, a.car.y, a.car.z - 7, 0, 0, 25);
      b.ghost = 0;
      const x = a.car.x, z = a.car.z;
      run(r, 0.6, 0, fix);
      return Math.hypot(a.car.x - x, a.car.z - z);
    };
    expect(ram(false)).toBeGreaterThan(0.5);
    expect(a.health).toBeLessThan(40);
    expect(ram(true)).toBeLessThan(0.3);
    expect(a.health).toBe(40);
  });
  it('un rival muy golpeado también para en el hito y sale entero', () => {
    const r = race(1), a = r.racers[1]!, h = track.world!.hitos[0]!;
    r.time = 1;
    const i = Math.round((h.s + 4) / STEP);
    setCar(a.car, track.x[i]!, track.y[i]!, track.z[i]!, track.h[i]!, 0, 10);
    a.car.s = h.s + 4; a.car.i = i; a.health = 30;
    run(r, 5);
    expect(a.health).toBe(30);
    expect(a.pit).toBeGreaterThan(0);
    run(r, 7);
    expect(a.health).toBe(100);
    expect(a.pit).toBeLessThanOrEqual(0);
  }, 30_000);
  it('sin gasolina el carro apenas camina, pero no se queda botado', () => {
    const r = race(), a = r.racers[0]!;
    r.time = 1; a.fuel = 0.0001;
    for (let i = 0; i < 60 * 12; i++) tickRace(r, { ...autopilot(r, 1), gas: 1, brake: 0 }, 1 / 60);
    expect(a.fuel).toBe(0);
    expect(r.events.some((e) => e.type === 'gasolina' && e.empty)).toBe(true);
    expect(a.car.speed).toBeGreaterThan(3);
    expect(a.car.speed).toBeLessThan(13);
  });
  it('cada golpe cae en su parte del plano', () => {
    const at = (x: number, z: number): string => PARTS[partAt(x, z, 1.8, 3.9)]!;
    expect([at(0, 1.9), at(0.8, 1.7), at(-0.8, 1.7), at(0.9, 0), at(-0.9, 0), at(0, -1.9), at(0, 0)]).toEqual(PARTS.slice());
  });
  it('volver deja al jugador en el último piso firme, no en el camino', () => {
    const r = race();
    r.trek!.safe = [500, -1500, 1];
    back(r, 0);
    const c = r.racers[0]!.car;
    expect(Math.hypot(c.x - 500, c.z + 1500)).toBeLessThan(1);
    expect(c.y).toBeGreaterThan(worldY(track.world!, 500, -1500));
  });
  it('hay tres rutas de verdad distintas entre los mismos hitos, en seco y sin escalones donde se cruzan', () => {
    const all = [track, ...track.ways!];
    expect(all.length).toBe(3);
    for (const w of all) {
      let least = Infinity, step = 0;
      for (let i = 1; i < w.n; i++) { least = Math.min(least, w.y[i]!); step = Math.max(step, Math.abs(w.y[i]! - w.y[i - 1]!)); }
      expect(least).toBeGreaterThan(track.waterY + 0.5);
      expect(step / STEP).toBeLessThan(0.9);
      expect(w.marks!.every((s, i) => s > (w.marks![i - 1] ?? 0))).toBe(true);
    }
    for (const w of track.ways!) {
      let far = 0, n = 0;
      for (let i = 0; i < w.n; i += 40) { let q = Infinity; for (let j = 0; j < track.n; j += 10) q = Math.min(q, Math.hypot(w.x[i]! - track.x[j]!, w.z[i]! - track.z[j]!)); far += q; n++; }
      expect(far / n).toBeGreaterThan(70);
    }
  });
  it('los rivales se reparten las rutas, y el puesto se cuenta parejo: en cada hito todos van igual', () => {
    const r = race(7), ways = new Set(r.racers.slice(1).map((a) => a.way));
    expect(ways.size).toBe(3);
    expect(r.racers[0]!.way).toBeUndefined();
    for (const a of r.racers.slice(1)) for (let i = 0; i < 5; i++) { a.car.s = (a.way ?? track).marks![i]!; expect(along(r, a)).toBeCloseTo(track.marks![i]!, 1); }
  });
  it('se puede terminar: un piloto que conoce el camino marca los cinco hitos y sigue entero', () => {
    const r = race(2);
    for (let i = 0; i < 60 * 480 && !r.over; i++) { tickRace(r, autopilot(r, 1), 1 / 60); r.events.length = 0; }
    expect(r.trek!.next).toBe(5);
    expect(r.racers[0]!.finish).toBeGreaterThan(200);
    expect(r.racers[0]!.health).toBeGreaterThan(40);
    // Todo el camino a fondo gasta menos de la mitad del tanque.
    expect(r.racers[0]!.fuel).toBeGreaterThan(0.5);
  }, 120_000);
  it('en Difícil los siete rivales avanzan parejo por su ruta, derrapan y no se quedan botados', () => {
    const r = newRace({ map: TREK.id, car: 'colibri', level: 'dificil', seed: 5, rivals: 7, track }), slid = new Set<number>();
    for (let i = 0; i < 30 * 150; i++) { tickRace(r, { ...noInput(), hand: true }, 1 / 30); r.racers.forEach((a, n) => { if (Math.abs(a.car.slide) > 0.9) slid.add(n); }); r.events.length = 0; }
    expect(slid.size).toBeGreaterThanOrEqual(6);
    // Dos minutos y medio: más de 4 km cada uno, casi 100 km/h de promedio.
    const alive = r.racers.slice(1).filter((a) => !a.out);
    expect(alive.length).toBeGreaterThanOrEqual(6);
    expect(Math.min(...alive.map((a) => along(r, a)))).toBeGreaterThan(4000);
  }, 60_000);
});

describe('DAKART: rutas que se devuelven por donde vinieron', () => {
  it('los rivales marcan el hito y siguen, sin quedarse dando vueltas', () => {
    // Con esta suerte, una ruta de Dunas llega al primer hito y vuelve por el mismo camino.
    const track = buildTrek('duna', 1), way = track.ways![0]!, mark = way.marks![0]!, i = Math.round(mark / STEP);
    expect(Math.cos(way.h[i + 6]! - way.h[i - 6]!)).toBeLessThan(-0.9);
    const r = newRace({ map: 'duna', car: 'colibri', level: 'normal', seed: 1, rivals: 5, track });
    r.racers.slice(1).forEach((a, n) => { a.way = way; putCar(a.car, way, mark - 50 - n * 16, n - 2, 20); });
    r.time = 30;
    for (let k = 0; k < 60 * 30; k++) { tickRace(r, noInput(), 1 / 60); r.events.length = 0; }
    for (const a of r.racers.slice(1)) expect(a.out > 0 || a.car.s > mark + 50, a.name).toBe(true);
  }, 60000);
});
