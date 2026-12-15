import { describe, expect, it } from 'vitest';
import { frameStats } from './lag-test.ts';

describe('prueba de retraso: lo que RASTER mide por su lado', () => {
  it('promedio, peor cuadro y cuadros por segundo', () => {
    const s = frameStats([16, 17, 17, 50]);
    expect(s.avg).toBe(25);
    expect(s.worst).toBe(50);
    expect(s.fps).toBe(40);
  });

  it('sin cuadros todavía, todo en cero', () => {
    expect(frameStats([])).toEqual({ avg: 0, worst: 0, fps: 0 });
  });
});
