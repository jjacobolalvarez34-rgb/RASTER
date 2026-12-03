import { mkdtempSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { NormQuad } from '@raster/shared';
import { CalibrationStore, isValidCorners, venueSlug } from './store.ts';

const tilted: NormQuad = [
  { x: 0.08, y: 0.05 },
  { x: 0.9, y: 0.1 },
  { x: 0.85, y: 0.95 },
  { x: 0.05, y: 0.88 },
];

describe('calibración del lugar', () => {
  it('nombre de archivo seguro para el lugar', () => {
    expect(venueSlug('Bar La Cúpula #2')).toBe('bar-la-cupula-2');
    expect(venueSlug('../../etc')).toBe('etc');
    expect(venueSlug('')).toBe('principal');
  });

  it('valida las esquinas: 4 puntos, sin cruzarse, sin salirse demasiado', () => {
    expect(isValidCorners(tilted)).toBe(true);
    expect(isValidCorners([tilted[0], tilted[2], tilted[1], tilted[3]])).toBe(false); // cruzadas
    expect(isValidCorners(tilted.slice(0, 3))).toBe(false);
    expect(isValidCorners([{ x: 0, y: 0 }, { x: 9, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }])).toBe(false);
    expect(isValidCorners([{ x: 0, y: 0 }, { x: 'a', y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }])).toBe(false);
    expect(isValidCorners(null)).toBe(false);
  });

  it('empieza sin calibrar; rechaza esquinas inválidas sin cambiar nada', () => {
    const store = new CalibrationStore(null);
    expect(store.get()).toEqual({ venue: 'principal', corners: null, pattern: false, editing: false, effects: true });
    expect(store.setCorners([tilted[0], tilted[2], tilted[1], tilted[3]])).toBe(false);
    expect(store.get().corners).toBeNull();
    expect(store.setCorners(tilted)).toBe(true);
    expect(store.get().corners).toEqual(tilted);
  });

  it('al calibrar se enciende el patrón de prueba', () => {
    const store = new CalibrationStore(null);
    store.setEditing(true);
    expect(store.get()).toMatchObject({ editing: true, pattern: true });
    store.setPattern(false);
    store.setEditing(false);
    expect(store.get()).toMatchObject({ editing: false, pattern: false });
  });

  it('se guarda por lugar y sobrevive a un reinicio; el patrón no se guarda', () => {
    const dir = mkdtempSync(join('.tmp', 'lugares-'));
    const a = new CalibrationStore(dir, 'Bar Uno');
    a.setCorners(tilted);
    a.setPattern(true);
    expect(readdirSync(dir)).toEqual(['bar-uno.json']);
    const again = new CalibrationStore(dir, 'Bar Uno');
    expect(again.get()).toMatchObject({ corners: tilted, pattern: false });
    expect(new CalibrationStore(dir, 'Otro bar').get().corners).toBeNull();
    again.reset();
    expect(new CalibrationStore(dir, 'Bar Uno').get().corners).toBeNull();
  });
});
