import { describe, expect, it } from 'vitest';
import { MAX_NAME_LENGTH, MAX_PLAYERS } from './config.ts';
import { lookAt } from './looks.ts';
import { randomName, sanitizeName } from './names.ts';
import { keyForCode } from './protocol.ts';

describe('looks', () => {
  it('las combinaciones de color y forma no se repiten', () => {
    const keys = Array.from({ length: MAX_PLAYERS }, (_, i) => lookAt(i)).map((l) => `${l.color}-${l.shape}`);
    expect(new Set(keys).size).toBe(MAX_PLAYERS);
  });
});

describe('nombres', () => {
  it('quita caracteres invisibles y respeta tildes y eñes', () => {
    expect(sanitizeName('Pe​ña\u0000 Ñandú')).toBe('Peña Ñandú');
  });

  it('el nombre al azar cabe en el límite', () => {
    for (let i = 0; i < 200; i++) expect(randomName().length).toBeLessThanOrEqual(MAX_NAME_LENGTH);
  });
});

describe('teclas de los juegos invitados', () => {
  it('keyForCode da la tecla de cada código', () => {
    expect(keyForCode('Space')).toBe(' ');
    expect(keyForCode('KeyX')).toBe('x');
    expect(keyForCode('Digit3')).toBe('3');
    expect(keyForCode('ShiftLeft')).toBe('Shift');
    expect(keyForCode('ArrowDown')).toBe('ArrowDown');
  });
});
