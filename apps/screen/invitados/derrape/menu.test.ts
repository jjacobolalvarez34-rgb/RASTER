import { describe, expect, it } from 'vitest';
import { near, type Box } from './menu.ts';

const at = (left: number, top: number, w: number, h: number): Box => ({ left, top, right: left + w, bottom: top + h });
// Una grande a la izquierda y cuatro chicas en dos columnas, como en Solo; abajo, volver.
const SOLO = [at(0, 0, 400, 300), at(410, 0, 190, 145), at(610, 0, 190, 145), at(410, 155, 190, 145), at(610, 155, 190, 145), at(0, 320, 120, 30)];
describe('DAKART: moverse entre tarjetas', () => {
  it('va a la de al lado, no a la siguiente de la lista', () => {
    expect(near(SOLO, 0, 'right')).toBe(1);
    expect(near(SOLO, 1, 'right')).toBe(2);
    expect(near(SOLO, 1, 'down')).toBe(3);
    expect(near(SOLO, 4, 'up')).toBe(2);
    expect(near(SOLO, 4, 'left')).toBe(3);
    expect(near(SOLO, 3, 'left')).toBe(0);
    expect(near(SOLO, 0, 'down')).toBe(5);
    expect(near(SOLO, 5, 'up')).toBe(0);
  });
  it('en el borde no hay a dónde ir, y lo que no se ve no cuenta', () => {
    expect(near(SOLO, 2, 'right')).toBe(-1);
    expect(near(SOLO, 0, 'left')).toBe(-1);
    expect(near([SOLO[0]!, null], 0, 'right')).toBe(-1);
  });
});
