import { describe, expect, it } from 'vitest';
import { glyph, textMask, textWidth } from './pixelfont.ts';

describe('letra de píxeles 5 × 7 (Estudio)', () => {
  it('mide 5 por letra más 1 de espacio', () => {
    expect(textWidth('')).toBe(0);
    expect(textWidth('A')).toBe(5);
    expect(textWidth('2X1')).toBe(17);
    expect(textMask('AB', 2)).toMatchObject({ w: 22, h: 14 });
  });

  it('minúsculas como mayúsculas; tildes sin tilde; la Ñ es Ñ; lo desconocido es ?', () => {
    expect(glyph('a')).toBe(glyph('A'));
    expect(glyph('É')).toBe(glyph('E'));
    expect(glyph('ñ')).not.toBe(glyph('N'));
    expect(glyph('€')).toBe(glyph('?'));
    expect(glyph(' ')).not.toContain('#');
  });

  it('prende las casillas de la letra en su lugar', () => {
    const { w, mask } = textMask('I');
    expect(mask[0 * w + 2]).toBe(1); // la I tiene la barra arriba al medio
    expect(mask[3 * w + 0]).toBe(0);
  });
});
