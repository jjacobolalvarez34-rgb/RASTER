import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { KEEP_NIGHTS, phoneMark, VenueStats } from './stats.ts';

/** Reloj de prueba: `at('2026-12-12 22:30')`. */
function clock(start: string) {
  let t = new Date(start.replace(' ', 'T')).getTime();
  return { now: () => new Date(t), set: (s: string) => (t = new Date(s.replace(' ', 'T')).getTime()) };
}

describe('Datos del lugar', () => {
  it('cuenta partidas por juego y por hora, y celulares distintos por noche', () => {
    const c = clock('2026-12-12 21:10');
    const s = new VenueStats(null, c.now);
    s.join('a');
    s.join('b');
    s.join('a'); // el mismo celular otra vez no cuenta doble
    s.match('estela');
    c.set('2026-12-12 23:40');
    s.match('estela');
    s.match('trazo');
    c.set('2026-12-13 01:15'); // la 1 a. m. sigue siendo la noche del 12
    s.match('risco');
    const sum = s.summary(7);
    expect(sum.nights).toEqual([{ night: '2026-12-12', matches: 4, players: 2 }]);
    expect(sum.matches).toBe(4);
    expect(sum.players).toBe(2);
    expect(sum.byGame).toEqual([
      { game: 'estela', matches: 2 },
      { game: 'risco', matches: 1 },
      { game: 'trazo', matches: 1 },
    ]);
    expect(sum.hours[21]).toBe(1);
    expect(sum.hours[23]).toBe(2);
    expect(sum.hours[1]).toBe(1);
    expect(sum.peakHour).toBe(23);
  });

  it('sabe quién vuelve: otra noche dentro del período o antes de él', () => {
    const c = clock('2026-12-01 22:00');
    const s = new VenueStats(null, c.now);
    s.join('viejo'); // vino hace dos semanas
    c.set('2026-12-10 22:00');
    s.join('viejo');
    s.join('dos-noches');
    s.join('una-vez');
    c.set('2026-12-12 22:00');
    s.join('dos-noches');
    const sum = s.summary(7);
    expect(sum.players).toBe(3);
    expect(sum.returning).toBe(2);
    expect(sum.nights.map((n) => n.night)).toEqual(['2026-12-10', '2026-12-12']);
    // Lo de hace dos semanas no entra en los últimos 7 días.
    expect(s.summary(30).nights).toHaveLength(3);
  });

  it('se guarda en un archivo sin nombres ni ids, y lo lee al volver a abrir', () => {
    const dir = mkdtempSync(join(tmpdir(), 'raster-stats-'));
    const c = clock('2026-12-12 22:00');
    const a = new VenueStats(dir, c.now);
    a.join('celular-de-ana-1234');
    a.match('oruga');
    const raw = readFileSync(join(dir, 'estadisticas.json'), 'utf8');
    expect(raw).not.toContain('celular-de-ana');
    expect(raw).toContain(phoneMark('celular-de-ana-1234'));
    const b = new VenueStats(dir, c.now);
    expect(b.summary().matches).toBe(1);
    expect(b.summary().players).toBe(1);
    b.clear();
    expect(new VenueStats(dir, c.now).summary().matches).toBe(0);
  });

  it('ignora juegos con nombres raros y guarda como mucho unos tres meses', () => {
    const c = clock('2026-01-01 22:00');
    const s = new VenueStats(null, c.now);
    s.match('../../etc');
    s.match('');
    expect(s.summary().matches).toBe(0);
    for (let d = 0; d < KEEP_NIGHTS + 10; d++) {
      c.set(new Date(Date.UTC(2026, 0, 1 + d, 22)).toISOString().slice(0, 16).replace('T', ' '));
      s.match('estela');
    }
    expect(s.summary(365).nights.length).toBe(KEEP_NIGHTS);
  });

  it('sin nada: sin hora pico', () => {
    expect(new VenueStats(null).summary()).toMatchObject({ matches: 0, players: 0, returning: 0, peakHour: null, nights: [] });
  });
});
