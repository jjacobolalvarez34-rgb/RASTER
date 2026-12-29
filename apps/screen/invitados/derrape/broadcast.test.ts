import { beforeAll, describe, expect, it } from 'vitest';
import { COUNTRIES, countryById, FLAG_H, FLAG_W } from '../../../../packages/games/derrape/flags.ts';
import { axes, DT, noInput } from '../../../../packages/games/derrape/physics.ts';
import { autopilot, newRace, tickRace, type Race, type RaceEvent } from '../../../../packages/games/derrape/race.ts';
import type { Track } from '../../../../packages/games/derrape/track.ts';
import { buildTrek, TREK } from '../../../../packages/games/derrape/trek.ts';
import { booth, COVER, Director, Heli } from './broadcast.ts';
import { CLIPS } from './narrator.ts';
import { LIVE } from './script.ts';
import { Talk } from './talk.ts';

let track: Track;
beforeAll(() => { track = buildTrek(); }, 120_000);
const start = (rivals: number, seed = 5): Race => newRace({ map: TREK.id, car: 'colibri', level: 'normal', seed, rivals, track });

/** Transmite `seconds` de carrera y devuelve lo que salió al aire. */
function air(r: Race, seconds: number, seed = 1, drive = false, wake?: (t: number, r: Race) => RaceEvent[], voiced = false): { shots: { cam: string; who: number; at: number }[]; lines: string[]; wild: number } {
  const d = new Director(seed), h = new Heli(), k = new Talk(seed), shots: { cam: string; who: number; at: number }[] = [], lines: string[] = [];
  k.voiced = voiced;
  let cuts = -1, last = '', wild = 0;
  k.open(r);
  for (let t = 0; t < seconds; t += 0.05) {
    const news: RaceEvent[] = [];
    for (let i = 0; i < 6; i++) { tickRace(r, drive ? autopilot(r) : noInput(), DT); news.push(...r.events); r.events.length = 0; }
    for (const e of [...news, ...(wake?.(t, r) ?? [])]) k.on(e, r);
    if (k.hot) { d.hot(r, k.hot); k.hot = null; }
    h.step(r, r.racers[d.tv.who]!.car, 0.05);
    const v = d.step(r, h, 0.05);
    if (![...v.eye, ...v.look, v.fov].every(Number.isFinite)) wild++;
    if (d.cuts !== cuts) { cuts = d.cuts; shots.push({ cam: v.cam, who: v.who, at: t }); k.cut(r, v.cam, v.who); }
    k.step(r, v.who, 0.05);
    if (voiced && k.now && !k.now.who && !k.now.clips) throw new Error(`sin voz: ${k.now.text}`);
    const now = k.now?.text ?? '';
    if (now && now !== last) lines.push(now);
    last = now;
  }
  return { shots, lines, wild };
}

describe('DAKART: las cámaras que lleva alguien de la sala', () => {
  it('se queda en la toma que puso hasta que ponga otra, aunque la cámara pierda al carro o pase algo', () => {
    const r = start(3), d = new Director(4), h = new Heli();
    r.time = 0;
    d.lead(r, 'poste', 2);
    for (let t = 0; t < 40; t += 0.05) {
      for (let i = 0; i < 6; i++) { tickRace(r, autopilot(r), DT); r.events.length = 0; }
      d.hot(r, { who: 0, why: 'golpe' });
      h.step(r, r.racers[d.tv.who]!.car, 0.05);
      const v = d.step(r, h, 0.05);
      expect(v.who).toBe(2);
      // Si no hay dónde poner una cámara quieta, sale el dron.
      expect(['poste', 'dron']).toContain(v.cam);
    }
    d.lead(r, 'abordo', 1); d.step(r, h, 0.05);
    expect([d.tv.cam, d.tv.who]).toEqual(['abordo', 1]);
    d.follow(r, 1); d.step(r, h, 0.05);
    expect([d.led, d.tv.who]).toEqual([false, 2]);
  });
});

describe('DAKART: salida', () => {
  it('todos en fila, uno al lado del otro y mirando al mismo lado, cada quien con su carpa atrás y la cabina de última', () => {
    const r = start(7), m = new Float64Array(9), way = r.racers.map((a) => { axes(a.car, m); return Math.atan2(m[6]!, m[8]!); });
    for (const w of way) expect(Math.abs(w - way[0]!)).toBeLessThan(0.03);
    const fx = Math.sin(way[0]!), fz = Math.cos(way[0]!), ahead = r.racers.map((a) => a.car.x * fx + a.car.z * fz);
    expect(Math.max(...ahead) - Math.min(...ahead)).toBeLessThan(0.6);
    expect(r.camp.length).toBe(9);
    r.racers.forEach((a, n) => {
      const t = r.camp[n]!;
      expect((t.x - a.car.x) * fx + (t.z - a.car.z) * fz).toBeLessThan(-5);
      expect(Math.hypot(t.x - a.car.x, t.z - a.car.z)).toBeLessThan(20);
    });
    expect(booth(r)).toBe(r.camp.at(-1));
  });
  it('cada país trae su bandera completa y uno desconocido no daña nada', () => {
    expect(new Set(COUNTRIES.map((c) => c.id)).size).toBe(COUNTRIES.length);
    for (const c of COUNTRIES) { expect(c.cells).toHaveLength(FLAG_W * FLAG_H); for (const q of c.cells) expect(q).toMatch(/^#[0-9a-f]{6}$/i); }
    expect(countryById('noexiste')).toBe(COUNTRIES[0]);
  });
});

describe('DAKART: transmisión', () => {
  it('varía cámaras, carros y frases, y ninguna cámara se pierde', () => {
    const r = start(4);
    const { shots, lines, wild } = air(r, 60, 1, true);
    expect(wild).toBe(0);
    expect(new Set(shots.map((s) => s.cam)).size).toBeGreaterThan(3);
    expect(new Set(shots.map((s) => s.who)).size).toBeGreaterThan(2);
    expect(lines.length).toBeGreaterThan(10);
    for (let i = 1; i < lines.length; i++) expect(lines[i]).not.toBe(lines[i - 1]);
    expect(lines.join(' ')).not.toMatch(/undefined|NaN|null/);
  }, 60_000);
  it('el logo tapa solo al pasar de la cabina a la carrera o al revés, y el cambio queda debajo', () => {
    const r = start(3), heli = new Heli(), d = new Director(5);
    d.cutTo(r, 'estudio', 0, 2);
    expect(d.veil).toBe(-1);
    let veils = 0, topics = 0, last = d.tv.cam, was = -1;
    for (let i = 0; i < 900; i++) {
      heli.step(r, r.racers[d.tv.who]!.car, 1 / 30); d.step(r, heli, 1 / 30);
      if (d.veil >= 0 && was < 0) veils++;
      if ((d.tv.cam === 'estudio') !== (last === 'estudio')) { topics++; expect(d.veil).toBeGreaterThanOrEqual(COVER); }
      last = d.tv.cam; was = d.veil;
    }
    expect(topics).toBe(1); expect(veils).toBe(1); expect(d.cuts).toBeGreaterThan(3);
  });
  it('no cuenta siempre lo mismo', () => {
    const a = start(3), b = start(3);
    expect(air(a, 15, 1).lines).not.toEqual(air(b, 15, 2).lines);
  }, 60_000);
  it('si alguien se estrella, la cámara va para allá', () => {
    const r = start(4);
    let hit = -1;
    // A los 21 s hay otro golpe de verdad, y entre dos golpes la cámara espera 2,5 s.
    const { shots, lines } = air(r, 33, 3, true, (t) => { if (hit >= 0 || t < 25) return []; hit = 3; return [{ type: 'choque', who: 3, hard: 12 } as RaceEvent]; });
    expect(shots.some((s) => s.who === 3 && s.at >= 25 && s.at < 27)).toBe(true);
    expect(lines.some((l) => l.includes(r.racers[3]!.name))).toBe(true);
  }, 60_000);
  it('con la grabación, todo lo que dice quien relata se puede oír, y cada tanto se vuelve a la cabina', () => {
    const { shots, lines } = air(start(4), 130, 4, true, undefined, true), desk = shots.filter((s) => s.cam === 'estudio' && s.at > 30);
    expect(desk.length).toBeGreaterThan(0);
    for (let i = 1; i < desk.length; i++) expect(desk[i]!.at - desk[i - 1]!.at).toBeGreaterThan(50);
    // Allá se conversa, y a lo que dice uno le contesta el otro.
    const at = lines.findIndex((l) => LIVE.mesa!.some((c) => c[0] === l));
    expect(at).toBeGreaterThan(-1);
    expect(lines[at + 1]).toBe(LIVE.mesa!.find((c) => c[0] === lines[at])![1]);
    expect(lines.length).toBeGreaterThan(20);
  }, 90_000);
  it('nadie queda con la palabra en la boca, salvo por la salida, la meta o alguien que queda fuera', () => {
    const r = start(4), d = new Director(4), h = new Heli(), k = new Talk(4), cut: string[] = [];
    let cuts = -1, last = k.now, left = 0, turns = 0, answers = 0;
    k.voiced = true; k.open(r);
    for (let t = 0; t < 110; t += 0.05) {
      for (let i = 0; i < 6; i++) { tickRace(r, autopilot(r), DT); for (const e of r.events) k.on(e, r); r.events.length = 0; }
      if (k.hot) { d.hot(r, k.hot); k.hot = null; }
      h.step(r, r.racers[d.tv.who]!.car, 0.05); const v = d.step(r, h, 0.05);
      if (d.cuts !== cuts) { cuts = d.cuts; k.cut(r, v.cam, v.who); }
      k.step(r, v.who, 0.05);
      const now = k.now;
      if (now !== last) {
        if (last && left > 0.2) cut.push(`${last.text} -> ${now?.text}`);
        if (now) { turns++; if (now.who) answers++; left = now.clips!.reduce((n, c) => n + c[2] + 0.06, 0); }
      } else if (now) left -= 0.05;
      last = now;
    }
    expect(cut.length, cut.join('\n')).toBeLessThan(3);
    // Es de los dos: ella tiene al menos una de cada tres.
    expect(answers / turns).toBeGreaterThan(0.33);
  }, 90_000);
  it('las frases de la grabación están en orden, sin pisarse y dentro del archivo', () => {
    const all = Object.values(CLIPS).flat().sort((a, b) => a[1] - b[1]);
    all.forEach((c, i) => { expect(c[2]).toBeGreaterThan(0.3); if (i) expect(c[1]).toBeGreaterThanOrEqual(all[i - 1]![1] + all[i - 1]![2]); });
    expect(all.at(-1)![1] + all.at(-1)![2]).toBeLessThan(171);
  });
  it('quedarse con las ruedas al aire no es un salto', () => {
    const r = start(0), c = r.racers[0]!.car;
    r.time = 5;
    for (let k = 0; k < 6 / DT; k++) { c.qx = 0; c.qy = 0; c.qz = 1; c.qw = 0; c.vx = 0; c.vz = 0; tickRace(r, noInput(), DT); }
    c.qz = 0; c.qw = 1;
    for (let k = 0; k < 3 / DT; k++) tickRace(r, noInput(), DT);
    expect(r.tally.bestJump).toBeLessThan(2);
    expect(r.events.some((e) => e.type === 'salto' && e.time > 2)).toBe(false);
  }, 60_000);
});
