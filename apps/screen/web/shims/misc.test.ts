import { createHash as nodeHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createHash } from './misc.ts';

describe('versión web: SHA-256 sin Node', () => {
  it('da lo mismo que el de Node (con esto los jugadores pueden entrar en la web)', () => {
    for (const s of ['', 'abc', 'raster-lugar:p1', 'x'.repeat(55), 'y'.repeat(56), 'z'.repeat(64), 'ñandú 🎮'.repeat(40)])
      expect(createHash('sha256').update(s).digest('hex')).toBe(nodeHash('sha256').update(s).digest('hex'));
    expect(createHash('sha256').update('raster-').update(Uint8Array.from([1, 2, 3])).digest('hex')).toBe(nodeHash('sha256').update('raster-').update(Uint8Array.from([1, 2, 3])).digest('hex'));
  });
});
