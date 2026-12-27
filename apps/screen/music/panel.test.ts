import { describe, expect, it } from 'vitest';
import type { MusicState } from '@raster/shared';
import { readMessage } from './embed.ts';
import { clock, MusicPanel, songChanged } from './panel.ts';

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

describe('LB + RB en el mando', () => {
  const press = (playing: boolean): number => {
    let opened = 0;
    const panel = { isOpen: false, isFull: false, shoulder: null, open: () => opened++ };
    for (const b of ['lb', 'rb']) MusicPanel.prototype.onPad.call(panel as unknown as MusicPanel, b, true, playing);
    return opened;
  };
  it('juntos abren la música, menos con un juego invitado corriendo: ahí son sus cambios', () => {
    expect(press(false)).toBe(1);
    expect(press(true)).toBe(0);
  });
});

describe('Mensajes de Sonora web (D-108)', () => {
  it('lee el estado y lo deja en su sitio', () => {
    const m = readMessage({ sonora: 'estado', estado: { title: 'A', artists: 'Ana', cover: 'https://x/y.jpg', playing: true, positionMs: 10.4, durationMs: 1000, volume: 3, hasNext: true } });
    expect(m).toMatchObject({ kind: 'estado', state: { available: true, title: 'A', cover: 'https://x/y.jpg', positionMs: 10, volume: 1, hasNext: true, hasPrevious: false } });
  });

  it('una lista con cosas raras: se queda con lo que sirve, hasta 20', () => {
    const songs = [{ title: 'A', artists: 'Ana', cover: 'javascript:x', durationMs: -1 }, null, { artists: 'sin nombre' }, ...Array.from({ length: 30 }, () => ({ title: 'B' }))];
    const m = readMessage({ sonora: 'resultados', q: 'a', canciones: songs });
    expect(m?.kind === 'resultados' && m.songs[0]).toEqual({ title: 'A', artists: 'Ana', cover: null, durationMs: null });
    expect(m?.kind === 'resultados' && m.songs.length).toBeLessThanOrEqual(20);
  });

  it('lo que no es de Sonora no se usa', () => {
    for (const x of [null, 'listo', {}, { sonora: 'otra' }, { raster: 'pausa' }]) expect(readMessage(x)).toBeNull();
  });
});
