import { describe, expect, it } from 'vitest';
import { feetOf, footAt, turnOf } from './thumbs.ts';

describe('DAKART: controles en la pantalla táctil', () => {
  it('el volante tiene recorrido: quieto en el centro, a fondo antes del borde', () => {
    expect(turnOf(0)).toBe(0);
    expect(turnOf(0.05)).toBe(0);
    expect(turnOf(-0.35)).toBeGreaterThan(0.2);
    expect(turnOf(-0.35)).toBeLessThan(0.7);
    expect(turnOf(-0.75)).toBeCloseTo(1);
    expect(turnOf(1)).toBeCloseTo(-1);
  });
  const spots = [{ foot: 'gas' as const, x: 100, y: 100, w: 80, h: 100 }, { foot: 'brake' as const, x: 10, y: 120, w: 80, h: 80 }];
  it('el dedo que cae en el borde cuenta para el pedal más cercano', () => {
    expect(footAt(spots, 120, 150)).toBe('gas');
    expect(footAt(spots, 93, 150)).toBe('brake');
    expect(footAt(spots, 190, 150)).toBe('gas');
    expect(footAt(spots, 300, 20)).toBeNull();
  });
  it('con un solo pulgar se acelera y se usa el nitro o el freno de mano; el freno suelta el acelerador', () => {
    expect(feetOf('gas', 'nitro')).toEqual(['gas', 'nitro']);
    expect(feetOf('gas', 'hand')).toEqual(['gas', 'hand']);
    expect(feetOf('gas', null)).toEqual(['gas']);
    expect(feetOf('brake', 'brake')).toEqual(['brake']);
    expect(feetOf('nitro', null)).toEqual([]);
  });
});
