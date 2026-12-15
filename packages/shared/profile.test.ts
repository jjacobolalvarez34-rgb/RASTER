import { describe, expect, it } from 'vitest';
import { AVATAR_SIZE, avatarCells, BADGES, cardOptions, choosePiece, DEFAULT_CARD, encodeAvatar, isAvatar, paintAvatar, SAMPLE_AVATARS, sameCard, validateCard } from './profile.ts';

describe('tarjeta del jugador', () => {
  it('los avatares de muestra son de 12×12 y tienen el color del jugador', () => {
    for (const s of SAMPLE_AVATARS) {
      expect(s.avatar).toHaveLength(AVATAR_SIZE * AVATAR_SIZE);
      expect(isAvatar(s.avatar)).toBe(true);
      expect(s.avatar).toContain('1');
    }
    expect(new Set(SAMPLE_AVATARS.map((s) => s.avatar)).size).toBe(SAMPLE_AVATARS.length);
  });

  it('lo que llega de un celular se limpia contra el catálogo', () => {
    const raw = { avatar: '9'.repeat(144), frame: 'neon', font: 'pixel', banner: 'barrido', entrance: 'explosión', badges: ['cumbre', 'cumbre', 'inventada', 'pionero', 5] };
    expect(validateCard(raw, ['cumbre'])).toEqual({ ...DEFAULT_CARD, font: 'pixel', banner: 'barrido', badges: ['cumbre'] });
    expect(validateCard(null)).toEqual(DEFAULT_CARD);
    expect(validateCard('x')).toEqual(DEFAULT_CARD);
    // Un avatar vacío (todo 0) tampoco sirve: no se vería nada en la pared.
    expect(validateCard({ avatar: '0'.repeat(144) }).avatar).toBe(DEFAULT_CARD.avatar);
    expect(validateCard({ avatar: '1'.repeat(143) }).avatar).toBe(DEFAULT_CARD.avatar);
  });

  it('hasta 3 insignias a la vista, solo las que se tienen', () => {
    const all = BADGES.map((b) => b.id);
    expect(validateCard({ badges: all }, all).badges).toEqual(all.slice(0, 3));
    let c = choosePiece(DEFAULT_CARD, 'badges', 'cumbre', ['cumbre']);
    expect(c.badges).toEqual(['cumbre']);
    c = choosePiece(c, 'badges', 'cumbre', ['cumbre']);
    expect(c.badges).toEqual([]);
    expect(choosePiece(DEFAULT_CARD, 'badges', 'pionero', []).badges).toEqual([]);
  });

  it('pintar el avatar celda por celda', () => {
    const blank = encodeAvatar([1]);
    expect(blank).toBe(`1${'0'.repeat(143)}`);
    const a = paintAvatar(blank, 11, 11, 3);
    expect(avatarCells(a)[143]).toBe(3);
    expect(paintAvatar(a, 12, 0, 2)).toBe(a);
    expect(paintAvatar(a, -1, 0, 2)).toBe(a);
    expect(encodeAvatar([7, -1, 2.5, 4])).toBe(`0004${'0'.repeat(140)}`);
  });

  it('el editor dice qué se tiene y cómo se consigue lo que no', () => {
    const secs = cardOptions({ ...DEFAULT_CARD, frame: 'doble' }, ['cumbre']);
    expect(secs.map((s) => s.key)).toEqual(['frame', 'font', 'banner', 'entrance', 'badges']);
    expect(secs[0]!.options.find((o) => o.selected)!.id).toBe('doble');
    const badges = secs.at(-1)!.options;
    expect(badges.find((o) => o.id === 'cumbre')!.owned).toBe(true);
    expect(badges.find((o) => o.id === 'pionero')).toMatchObject({ owned: false, how: expect.stringMatching(/1\.0/) });
    expect(choosePiece(DEFAULT_CARD, 'frame', 'escalera').frame).toBe('escalera');
    expect(choosePiece(DEFAULT_CARD, 'frame', 'inventado').frame).toBe('liso');
    expect(sameCard(DEFAULT_CARD, { ...DEFAULT_CARD })).toBe(true);
    expect(sameCard(DEFAULT_CARD, { ...DEFAULT_CARD, font: 'pixel' })).toBe(false);
  });
});
