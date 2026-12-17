import { describe, expect, it } from 'vitest';
import type { MusicState } from '@raster/shared';
import { clock, songChanged } from './panel.ts';

const base: MusicState = { available: true, title: 'A', artists: 'Ana', cover: null, playing: true, positionMs: 0, durationMs: 1000, volume: 1, muted: false, hasNext: true, hasPrevious: false };

describe('Panel de música (D-096)', () => {
  it('el reloj se lee como minutos y segundos', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(187_400)).toBe('3:07');
    expect(clock(-5)).toBe('0:00');
  });

  it('el aviso sale solo cuando cambia la canción', () => {
    expect(songChanged(null, base)).toBe(true);
    expect(songChanged(base, { ...base, positionMs: 500, volume: 0.3 })).toBe(false);
    expect(songChanged(base, { ...base, title: 'B' })).toBe(true);
    expect(songChanged(base, { ...base, title: null })).toBe(false);
    expect(songChanged(base, { ...base, available: false, title: 'B' })).toBe(false);
  });
});
