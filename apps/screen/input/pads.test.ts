import { describe, expect, it } from 'vitest';
import { hatDirections, padKind, readPad, trazoPadAction } from './pads.ts';

const pad = (mapping: string, pressed: number[], axes: number[] = [0, 0, 0, 0]) => ({
  mapping: mapping as GamepadMappingType,
  axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i), touched: false, value: 0 })),
});

describe('mandos', () => {
  it('reconoce Xbox, PlayStation, Nintendo y genéricos por su nombre', () => {
    expect(padKind('Xbox 360 Controller (XInput STANDARD GAMEPAD)')).toBe('Xbox');
    expect(padKind('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')).toBe('PlayStation');
    expect(padKind('Pro Controller (STANDARD GAMEPAD Vendor: 057e)')).toBe('Nintendo');
    expect(padKind('USB Gamepad (Vendor: 0079 Product: 0006)')).toBe('Mando');
  });

  it('mando estándar: Y, bumpers y gatillos (analógicos, desde la mitad)', () => {
    const gp = pad('standard', [3, 4, 5]);
    gp.buttons[6] = { pressed: false, touched: false, value: 0.7 };
    gp.buttons[7] = { pressed: false, touched: false, value: 0.2 };
    expect(readPad(gp)).toMatchObject({ y: true, lb: true, rb: true, lt: true, rt: false });
  });

  it('mando estándar: cruz, palanca, A, B, Start y Select', () => {
    expect(readPad(pad('standard', [12, 0]))).toMatchObject({ up: true, a: true, b: false });
    expect(readPad(pad('standard', [], [0.9, 0]))).toMatchObject({ right: true, left: false });
    expect(readPad(pad('standard', [1, 9, 8]))).toMatchObject({ b: true, start: true, select: true });
    // Palanca apenas movida (zona muerta): nada.
    expect(readPad(pad('standard', [], [0.2, -0.3]))).toMatchObject({ up: false, down: false, left: false, right: false });
  });

  it('genérico: cruz como sombrero en el eje 9 y cualquier botón principal como A', () => {
    const axes = (hat: number) => [0, 0, 0, 0, 0, 0, 0, 0, 0, hat];
    expect(readPad(pad('', [2], axes(-1)))).toMatchObject({ up: true, a: true });
    expect(readPad(pad('', [], axes(1.28)))).toMatchObject({ up: false, down: false, left: false, right: false });
    expect(hatDirections(-1 + 2 / 7)).toMatchObject({ up: true, right: true });
    expect(hatDirections(1 / 7)).toMatchObject({ down: true, up: false });
  });

  it('genérico: cruz como ejes 6 y 7', () => {
    expect(readPad(pad('', [], [0, 0, 0, 0, 0, 0, -1, 0]))).toMatchObject({ left: true });
    expect(readPad(pad('', [], [0, 0, 0, 0, 0, 0, 0, 1]))).toMatchObject({ down: true });
  });
});

describe('mandos en TRAZO', () => {
  it('X es el botón de la izquierda (Cuadrado en PlayStation) solo en los mandos estándar', () => {
    expect(readPad(pad('standard', [2]))).toMatchObject({ x: true, a: false });
    expect(readPad(pad('', [2]))).toMatchObject({ x: false, a: true }); // genéricos: sigue siendo A
  });

  it('A salta, X o B atacan, y el stick o la cruz solo mueven', () => {
    expect(trazoPadAction('a')).toBe('up');
    expect(trazoPadAction('x')).toBe('a');
    expect(trazoPadAction('b')).toBe('a');
    expect(trazoPadAction('left')).toBe('left');
    expect(trazoPadAction('right')).toBe('right');
    expect(trazoPadAction('down')).toBe('down');
    expect(trazoPadAction('up')).toBeNull();
    expect(trazoPadAction('start')).toBeNull();
  });
});
