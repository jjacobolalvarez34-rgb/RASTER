import { describe, expect, it } from 'vitest';
import { applyVisualRequest, crossed, DEFAULT_VISUAL, parseHHMM, rotatedScene, scheduleWants } from './visual.ts';

describe('RASTER VISUAL: horario y pedidos', () => {
  it('lee horas "HH:MM"', () => {
    expect(parseHHMM('00:00')).toBe(0);
    expect(parseHHMM('23:30')).toBe(1410);
    expect(parseHHMM('24:00')).toBeNull();
    expect(parseHHMM('9:00')).toBeNull();
    expect(parseHHMM(null)).toBeNull();
  });

  it('sabe cuándo se pasa por una hora, también a medianoche', () => {
    expect(crossed(1379, 1380, 1380)).toBe(true); // 22:59 → 23:00
    expect(crossed(1380, 1381, 1380)).toBe(false);
    expect(crossed(1439, 0, 0)).toBe(true); // 23:59 → 00:00
    expect(crossed(1435, 5, 2)).toBe(true); // el aparato durmió un rato
    expect(crossed(600, 600, 600)).toBe(false);
  });

  it('franja de visuales: de 23:00 a 03:00 cruza la medianoche', () => {
    const s = { visualDesde: '23:00', juegosDesde: '03:00' };
    expect(scheduleWants(s, 22 * 60)).toBe('juegos');
    expect(scheduleWants(s, 23 * 60)).toBe('visual');
    expect(scheduleWants(s, 1 * 60)).toBe('visual');
    expect(scheduleWants(s, 3 * 60)).toBe('juegos');
    expect(scheduleWants({ visualDesde: '18:00', juegosDesde: '20:00' }, 19 * 60)).toBe('visual');
    expect(scheduleWants({ visualDesde: null, juegosDesde: '20:00' }, 19 * 60)).toBeNull();
  });

  it('aplica solo lo que viene y rechaza lo raro', () => {
    const on = applyVisualRequest(DEFAULT_VISUAL, { on: true, scene: 'marea' })!;
    expect(on).toMatchObject({ on: true, scene: 'marea', rotate: true });
    expect(applyVisualRequest(on, { schedule: { visualDesde: '23:00' } })!.schedule).toEqual({ visualDesde: '23:00', juegosDesde: null });
    expect(applyVisualRequest(on, { scene: 'disco' })).toBeNull();
    expect(applyVisualRequest(on, { on: 'si' })).toBeNull();
    expect(applyVisualRequest(on, { rotateMin: 0 })).toBeNull();
    expect(applyVisualRequest(on, { schedule: { juegosDesde: '25:00' } })).toBeNull();
    expect(applyVisualRequest(on, null)).toBeNull();
    // No cambia el original.
    expect(DEFAULT_VISUAL.on).toBe(false);
  });

  it('rota las escenas cada tantos minutos', () => {
    expect(rotatedScene('latido', 0, 4)).toBe('latido');
    expect(rotatedScene('latido', 4, 4)).toBe('ecualizador');
    expect(rotatedScene('latido', 9, 4)).toBe('marea');
    expect(rotatedScene('latido', 12, 4)).toBe('latido');
    expect(rotatedScene('marea', 4, 4)).toBe('latido');
  });
});
