import { describe, expect, it } from 'vitest';
import type { MusicState } from '@raster/shared';
import { musicLine } from './music.ts';

const base: MusicState = { available: true, title: 'A', artists: 'Ana', cover: null, playing: true, positionMs: 0, durationMs: 1000, volume: 1, muted: false, hasNext: true, hasPrevious: false };

describe('Música en el panel del operador (D-100)', () => {
  it('la línea de estado dice lo que pasa con Sonora', () => {
    expect(musicLine(null, false)).toMatch(/viene con RASTER/);
    expect(musicLine(null, true)).toMatch(/Abriendo/);
    expect(musicLine({ ...base, available: false, missing: true }, false)).toMatch(/no tiene Sonora/);
    expect(musicLine({ ...base, available: false }, false)).toMatch(/No se pudo/);
    expect(musicLine({ ...base, title: null }, false)).toMatch(/Nada sonando/);
    expect(musicLine(base, false)).toBe('Sonando');
    expect(musicLine({ ...base, playing: false }, false)).toBe('En pausa');
  });
});
