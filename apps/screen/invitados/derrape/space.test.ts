import { describe, expect, it } from 'vitest';
import { left, soft } from './sound.ts';
import { brush, haze, seen, shade, toward } from './space.ts';

// Mirando hacia +z, con el cielo en +y: la derecha queda en -x.
const E = seen([0, 1, 0], [0, 0, 5], [0, 1, 0]);
describe('DAKART: de dónde viene cada sonido', () => {
  it('distingue los lados, arriba, abajo, adelante y atrás', () => {
    expect(toward(E, 0, 1, 20)).toMatchObject({ front: expect.closeTo(1), right: expect.closeTo(0) });
    expect(toward(E, 0, 1, -20).front).toBeCloseTo(-1);
    expect(toward(E, -20, 1, 0).right).toBeCloseTo(1);
    expect(toward(E, 20, 1, 0).right).toBeCloseTo(-1);
    expect(toward(E, 0, 30, 0).up).toBeCloseTo(1);
    expect(toward(E, 0, -30, 0).up).toBeCloseTo(-1);
  });
  it('sigue a la cámara: si se voltea, lo de la derecha pasa a la izquierda', () => {
    const back = seen([0, 1, 0], [0, 0, -5], [0, 1, 0]);
    expect(toward(back, -20, 1, 0).right).toBeCloseTo(-1);
  });
  it('la dirección siempre mide uno, y lo que está encima de los oídos suena al frente', () => {
    for (const p of [[0, 1, 0], [0.1, 1, 0], [3, -2, 7], [-400, 90, -3]] as const) { const t = toward(E, p[0], p[1], p[2]); expect(Math.hypot(t.right, t.up, t.front)).toBeCloseTo(1); }
    expect(toward(E, 0, 1, 0).front).toBeCloseTo(1);
  });
  it('lo de atrás y lo de abajo suena más opaco que lo de adelante', () => {
    expect(shade(0, 1)).toBeCloseTo(0);
    expect(shade(0, -1)).toBeLessThan(-6);
    expect(shade(-1, 0)).toBeLessThan(-2);
    expect(shade(1, 0)).toBeGreaterThan(0);
  });
});
describe('DAKART: pausar a quien narra', () => {
  const buf = {} as AudioBuffer, words = [{ at: 10, bit: { buf, from: 5, long: 1 } }, { at: 11.06, bit: { buf, from: 40, long: 3 } }];
  it('guarda lo que falta: la palabra a medias desde donde iba y las que siguen enteras', () => {
    const l = left(words, 10.4);
    expect(l[0]!.from).toBeCloseTo(5.4); expect(l[0]!.long).toBeCloseTo(0.6);
    expect(l[1]).toEqual({ buf, from: 40, long: 3 });
  });
  it('lo ya dicho no se repite', () => {
    expect(left(words, 12.06)).toHaveLength(1);
    expect(left(words, 12.06)[0]!.from).toBeCloseTo(41);
    expect(left(words, 14.05)).toEqual([]);
  });
  it('lo lejano se apaga poco a poco y nunca del todo', () => {
    expect(haze(5)).toBeCloseTo(0);
    expect(haze(60)).toBeLessThan(haze(30));
    expect(haze(9999)).toBe(-12);
  });
  it('una pared al lado se oye pasar; lejos, o andando despacio, no', () => {
    expect(brush(2, 0, 40, 4)).toBeGreaterThan(brush(8, 0, 40, 4));
    expect(brush(2, 0, 40, 4)).toBeGreaterThan(brush(2, 0, 8, 4));
    expect(brush(80, 0, 40, 4)).toBe(0);
  });
});

describe('DAKART: la mezcla no se recorta', () => {
  it('lo normal pasa igual y lo que se pasa se dobla sin llegar a 1', () => {
    expect(soft(0.5)).toBe(0.5);
    for (let x = 0; x < 3; x += 0.01) { expect(soft(x)).toBeLessThan(1); expect(soft(x + 0.01)).toBeGreaterThanOrEqual(soft(x)); expect(soft(-x)).toBeCloseTo(-soft(x)); }
  });
});
