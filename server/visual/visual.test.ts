import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { VisualControl } from './visual.ts';

const at = (h: number, m: number) => new Date(2026, 11, 5, h, m, 0);

describe('RASTER VISUAL en el servidor', () => {
  it('empieza apagado; prender y elegir escena', () => {
    const v = new VisualControl(null);
    expect(v.view().on).toBe(false);
    expect(v.set({ on: true, scene: 'marea' })).toBe(true);
    expect(v.view()).toMatchObject({ on: true, scene: 'marea' });
    expect(v.set({ scene: 'disco' })).toBe(false);
    expect(v.view().scene).toBe('marea');
  });

  it('rota sola: cambia de escena cada tantos minutos y avisa', () => {
    const v = new VisualControl(null);
    const t0 = at(20, 0).getTime();
    v.set({ on: true, scene: 'latido', rotate: true, rotateMin: 2 }, t0);
    expect(v.tick(at(20, 1))).toBe(false);
    expect(v.tick(at(20, 2))).toBe(true);
    expect(v.view(at(20, 2).getTime()).scene).toBe('ecualizador');
    v.set({ rotate: false }, at(20, 3).getTime());
    expect(v.view(at(20, 30).getTime()).scene).toBe('latido');
  });

  it('horario: a las 23:00 prende, a las 03:00 apaga, cruzando la medianoche', () => {
    const v = new VisualControl(null);
    v.set({ schedule: { visualDesde: '23:00', juegosDesde: '03:00' }, rotate: false });
    v.tick(at(22, 58));
    v.tick(at(22, 59));
    expect(v.view().on).toBe(false);
    expect(v.tick(at(23, 0))).toBe(true);
    expect(v.view().on).toBe(true);
    v.tick(new Date(2026, 11, 6, 0, 30));
    expect(v.view().on).toBe(true);
    expect(v.tick(new Date(2026, 11, 6, 3, 0))).toBe(true);
    expect(v.view().on).toBe(false);
  });

  it('si el operador lo cambia a mano, se respeta hasta la próxima hora del horario', () => {
    const v = new VisualControl(null);
    v.set({ schedule: { visualDesde: '23:00', juegosDesde: '03:00' } });
    v.tick(at(22, 59));
    v.tick(at(23, 0));
    expect(v.view().on).toBe(true);
    v.set({ on: false }); // el operador quiere un torneo más
    v.tick(at(23, 1));
    v.tick(at(23, 30));
    expect(v.view().on).toBe(false);
  });

  it('se guarda y se relee; un archivo dañado no rompe nada', () => {
    const dir = mkdtempSync(join('.tmp', 'visual-'));
    const a = new VisualControl(dir);
    a.set({ scene: 'ecualizador', rotate: false, schedule: { visualDesde: '22:00', juegosDesde: '02:00' } });
    const b = new VisualControl(dir);
    expect(b.view()).toMatchObject({ scene: 'ecualizador', rotate: false, schedule: { visualDesde: '22:00', juegosDesde: '02:00' } });
    writeFileSync(join(dir, 'visual.json'), '{no es json');
    expect(new VisualControl(dir).view().scene).toBe('latido');
  });
});
