import { describe, expect, it } from 'vitest';
import { imageFilter, nextLight, SIM_LIGHTS, SIM_PRESETS, simFromQuery } from './projection.ts';

describe('simulador de proyección', () => {
  it('la V recorre las luces y al final se apaga', () => {
    const seen: (string | null)[] = [];
    let l = nextLight(null);
    while (l) {
      seen.push(l);
      l = nextLight(l);
    }
    expect(seen).toEqual(['oscuro', 'luces', 'dia']);
  });

  it('lee la dirección: luz y pared', () => {
    expect(simFromQuery('')).toEqual({ light: null, wall: 'pintura' });
    expect(simFromQuery('?simulador')).toEqual({ light: 'luces', wall: 'pintura' });
    expect(simFromQuery('?simulador=dia&pared=ladrillo')).toEqual({ light: 'dia', wall: 'ladrillo' });
    expect(simFromQuery('?simulador=cualquiera')).toEqual({ light: 'luces', wall: 'pintura' });
  });

  it('a más luz del lugar, más grises los negros y menos contraste', () => {
    const [a, b, c] = SIM_LIGHTS.map((l) => SIM_PRESETS[l]);
    expect(a!.ambient).toBeLessThan(b!.ambient);
    expect(b!.ambient).toBeLessThan(c!.ambient);
    expect(a!.contrast).toBeGreaterThan(c!.contrast);
    expect(imageFilter(a!)).toBe('contrast(0.92) saturate(0.92) hue-rotate(3deg)');
  });
});
