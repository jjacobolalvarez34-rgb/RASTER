import { describe, expect, it } from 'vitest';
import { board, mend } from './career.ts';
import { briefWith, convoyOf, openWith, stow } from './convoy.ts';
import { newRace, RIVALS } from './race.ts';
import { STAGES, taleWith } from './rally.ts';
import type { Mate } from './wire.ts';

const mate = (id: number, finish: number): Mate => ({ id, name: `p${id}`, car: 'toro', paint: 0, land: 'co', on: true, racing: true, ready: true, finish, out: !finish });
const ride = (kits: number) => { const r = newRace({ map: 'costa', car: 'toro', level: 'normal', seed: 1, rivals: 0, tale: taleWith(0, ['p1', 'p2'])! }); r.tale!.kits = kits; return r; };
const hurt = (r: ReturnType<typeof ride>): void => { r.racers[0]!.health = 40; r.racers[0]!.parts[0] = 0.8; };

describe('DAKART: el rally con amigos', () => {
  it('el carro golpeado y los repuestos pasan a la otra etapa, y en el taller se arregla', () => {
    const v = convoyOf(null, 'ACDEF', { stage: 0, ran: 0 }, 'toro'), r = ride(1);
    expect(v.own.kits).toBe(3);
    hurt(r);
    stow(v, r, [mate(1, 200), mate(2, 210)], 2, { stage: 1, ran: 1 });
    expect(v.own).toMatchObject({ stage: 1, kits: 4, body: { health: 40 } });
    expect(v.last).toEqual({ won: 3, towed: false });
    const back = convoyOf(JSON.stringify(v), 'ACDEF', { stage: 1, ran: 1 }, 'toro'), next = ride(back.own.kits);
    board(back.own, next);
    expect(next.racers[0]!.health).toBe(40);
    expect(next.racers[0]!.parts[0]).toBeCloseTo(0.8);
    expect(mend(back.own, 0)).toBe(true);
    expect(back.own.kits).toBe(3);
    expect(back.own.body.parts[0]).toBeLessThan(0.5);
  });
  it('quien no llega vuelve remolcado: a medio arreglar y con repuestos', () => {
    const v = convoyOf(null, 'ACDEF', { stage: 0, ran: 0 }, 'toro'), r = ride(0);
    hurt(r); r.racers[0]!.health = 0;
    stow(v, r, [mate(1, 200), mate(2, 0)], 2, { stage: 1, ran: 1 });
    expect(v.own.body.health).toBe(45);
    expect(v.own.body.parts[0]).toBeCloseTo(0.48);
    expect(v.last).toEqual({ won: 3, towed: true });
  });
  it('otra sala, un rally que empieza de nuevo o algo dañado: carro entero', () => {
    const v = convoyOf(null, 'ACDEF', { stage: 0, ran: 0 }, 'toro'), r = ride(0);
    hurt(r);
    stow(v, r, [mate(1, 200)], 1, { stage: 1, ran: 1 });
    const raw = JSON.stringify(v), whole = (x: ReturnType<typeof convoyOf>): void => { expect(x.own.body.health).toBe(100); expect(x.own.kits).toBe(3); };
    whole(convoyOf(raw, 'HHHHH', { stage: 1, ran: 1 }, 'toro'));
    whole(convoyOf(raw, 'ACDEF', { stage: 0, ran: 0 }, 'toro'));
    whole(convoyOf('{"code":"ACDEF","ran":1,"own":7}', 'ACDEF', { stage: 1, ran: 1 }, 'toro'));
    whole(convoyOf('{', 'ACDEF', { stage: 1, ran: 1 }, 'toro'));
  });
  it('cada carro conserva sus golpes: cambiarlo no lo arregla', () => {
    const v = convoyOf(null, 'ACDEF', { stage: 0, ran: 0 }, 'toro'), r = ride(0), at = { stage: 1, ran: 1 };
    hurt(r);
    stow(v, r, [mate(1, 200)], 1, at);
    const other = convoyOf(JSON.stringify(v), 'ACDEF', at, 'colibri'), same = convoyOf(JSON.stringify(other), 'ACDEF', at, 'toro');
    expect(other.own.body.health).toBe(100);
    expect(same.own.body.health).toBe(40);
  });
  it('la presentación y el campamento no nombran a quien no corre ni cuentan carros que no hay', () => {
    const all = RIVALS.map((v) => v.name);
    STAGES.forEach((s, i) => {
      const few = [...openWith(i, ['Ana', 'Beto']).map((l) => l[1]), briefWith(i, ['Ana', 'Beto'])];
      expect(openWith(i, ['Ana', 'Beto']).length, s.map).toBeGreaterThan(1);
      for (const t of few) { expect(t).not.toMatch(/ocho (carros|motores)/i); for (const n of all) expect(t).not.toContain(n); }
      expect(few.at(-1)).toContain(`Etapa ${i + 1} de 14.`);
      expect(openWith(i, ['Ana', ...all])).toEqual(s.open);
      expect(briefWith(i, ['Ana', ...all])).toBe(s.brief);
    });
  });
});
