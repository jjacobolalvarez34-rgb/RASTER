import { describe, expect, it } from 'vitest';
import { crewModel, faceAt, familyOf, hostModel, type Face, type Family } from './cast.ts';

describe('DAKART: personajes de la transmisión', () => {
  it('salen de las dos familias, parejo, y la misma semilla da siempre lo mismo', () => {
    for (const who of [0, 1, 10, 11, 12]) {
      const n = Array.from({ length: 2000 }, (_, seed) => familyOf(seed, who)).filter((f) => f === 1).length;
      expect(n).toBeGreaterThan(900);
      expect(n).toBeLessThan(1100);
    }
    expect(familyOf(123456, 1)).toBe(familyOf(123456, 1));
    // Las cuatro mezclas de la cabina se dan casi igual de seguido.
    const mix = [0, 0, 0, 0];
    for (let s = 0; s < 2000; s++) mix[familyOf(s, 0) * 2 + familyOf(s, 1)]!++;
    for (const m of mix) expect(m).toBeGreaterThan(400);
  });
  it('la boca solo se abre al hablar', () => {
    const faces = (talks: boolean): Face[] => Array.from({ length: 1200 }, (_, i) => faceAt(i / 60, 1, talks));
    expect(faces(false)).not.toContain(1);
    expect(faces(false)).toContain(2);
    const open = faces(true).filter((f) => f === 1).length / 1200;
    expect(open).toBeGreaterThan(0.3);
    expect(open).toBeLessThan(0.7);
  });
  it('cada gesto cambia la figura y ninguna pesa demasiado', () => {
    for (const family of [0, 1] as Family[]) {
      for (const n of [0, 1]) {
        const idle = hostModel(n, family, 0), talk = hostModel(n, family, 1);
        expect(new Uint8Array(talk.verts)).not.toEqual(new Uint8Array(idle.verts));
        expect(idle.index.length / 3).toBeLessThan(16000);
        expect(crewModel(n, family).index.length / 3).toBeLessThan(16000);
      }
    }
  });
});
