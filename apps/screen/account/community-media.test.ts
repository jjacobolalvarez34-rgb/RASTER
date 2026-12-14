import { describe, expect, it } from 'vitest';
import { newArt, type StudioAsset } from '@raster/shared';
import { artMedia } from './community-panel.ts';

const asset = (mime: string) => ({ id: 'a1', name: 'x', mime, bytes: 10 }) as unknown as StudioAsset;

describe('comunidad: tipo de un arte al publicar', () => {
  it('por lo que se ve en la pared: una imagen con su efecto prendido es una animación', () => {
    const art = newArt('a', 'a1', 'Ondas');
    expect(art.intensity).toBeGreaterThan(0);
    expect(artMedia(art, asset('image/png'))).toBe('animacion');
    expect(artMedia({ ...art, intensity: 0 }, asset('image/png'))).toBe('imagen');
  });

  it('video, GIF y Lottie según el archivo; sin archivo es un cartel', () => {
    const art = newArt('a', 'a1', 'X');
    expect(artMedia(art, asset('video/mp4'))).toBe('video');
    expect(artMedia({ ...art, intensity: 0 }, asset('image/gif'))).toBe('animacion');
    expect(artMedia({ ...art, intensity: 0 }, asset('application/json'))).toBe('animacion');
    expect(artMedia(art, null)).toBe('cartel');
  });
});
