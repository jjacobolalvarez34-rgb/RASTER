import { describe, expect, it } from 'vitest';
import { levelStats, parseLevelFile, parseLrc } from './pulso.ts';
import { audioType, guessSong, markAt, plainLines, stamp, toLrc } from './pulso-tiempos.ts';

describe('subir una canción: los tiempos', () => {
  it('saca los versos de una letra pegada', () => {
    expect(plainLines('[Coro]\n  Uno   dos \r\n\n Tres')).toEqual(['Uno dos', 'Tres']);
    expect(plainLines('[00:01.00]Uno\n[00:02.00]Dos')).toEqual(['Uno', 'Dos']);
  });
  it('marca un poco antes del toque y nunca antes del verso anterior', () => {
    expect(markAt(10, null)).toBe(9.88);
    expect(markAt(10, 9.95)).toBe(10.05);
    expect(markAt(0.05, null)).toBe(0);
    expect(markAt(10, null, 0.75)).toBe(9.91);
  });
  it('escribe los tiempos como los lee PULSO', () => {
    expect([stamp(0), stamp(61.5), stamp(59.999), stamp(600)]).toEqual(['[00:00.00]', '[01:01.50]', '[01:00.00]', '[10:00.00]']);
    const times = [1.25, 3, 62.07, 90];
    const lrc = toLrc(['a', 'b', 'c', 'd'], times);
    expect(parseLrc(lrc).map((l) => l.t)).toEqual(times);
    expect(levelStats(lrc)?.lines).toBe(4);
  });
  it('sin todos los versos marcados todavía no hay nivel', () => {
    expect(toLrc(['a', 'b'], [1, null])).toBe('');
    expect(toLrc([], [])).toBe('');
  });
  it('adivina la canción por el nombre del archivo', () => {
    expect(guessSong('La Banda - Mi canción (Official Video).mp3')).toEqual({ artist: 'La Banda', title: 'Mi canción' });
    expect(guessSong('demo_final.mp3')).toEqual({ artist: '', title: 'demo final' });
    expect([audioType('a.MP3'), audioType('a.wav'), audioType('a.pulso')]).toEqual(['audio/mpeg', null, null]);
  });
  it('un nivel sin letra se puede completar aquí, pero no publicarse así', () => {
    const file = JSON.stringify({ formato: 'pulso-nivel', version: 3, titulo: 'X', letra: '' });
    expect(parseLevelFile(file).ok).toBe(false);
    expect(parseLevelFile(file, '', true).ok).toBe(true);
    expect(parseLevelFile('{"formato":"otro"}', '', true).ok).toBe(false);
  });
});
